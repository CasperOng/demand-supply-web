"""Run against Vite at localhost:5173 using Python Playwright."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

RESULTS = Path('test-results')
RESULTS.mkdir(exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1, color_scheme='light')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.environ.get('APP_URL', 'http://localhost:5173'))
    page.wait_for_load_state('networkidle')
    expect(page.get_by_role('heading', name='Market equilibrium')).to_be_visible()
    expect(page.get_by_role('button', name='Exam diagram', exact=True)).to_have_attribute('aria-pressed', 'true')
    assert page.locator('.axis-tick').count() == 0
    assert '$' not in page.locator('main').inner_text()
    # Redesigned studio shell: topic rail, Socratic guide, signature.
    assert page.locator('.topic-rail [data-topic]').count() == 8
    expect(page.locator('#guidePanel')).to_be_visible()
    expect(page.locator('#guideQuestionZh')).to_contain_text('E₀')
    assert page.locator('img[alt="Casper Ong signature"]').evaluate('(i) => i.complete && i.naturalWidth > 0')
    page.get_by_role('button', name='Numerical model', exact=True).click()

    def metric(label):
        return page.locator('.metric-card').filter(has=page.locator('.metric-label', has_text=label)).locator('strong')

    expect(metric('Buyer price')).to_have_text('$72.00')
    expect(metric('Traded quantity')).to_have_text('50.0')
    expect(metric('Deadweight loss')).to_have_text('$0.00')
    page.screenshot(path=str(RESULTS / 'desktop.png'), full_page=True)

    # Pointer movement must preserve the native range element across updates.
    slider = page.locator('#dElasticity')
    slider.scroll_into_view_if_needed()
    box = slider.bounding_box()
    before = slider.element_handle()
    page.mouse.move(box['x'] + box['width'] * .41, box['y'] + box['height'] / 2)
    page.mouse.down()
    page.mouse.move(box['x'] + box['width'] * .8, box['y'] + box['height'] / 2, steps=15)
    page.mouse.up()
    assert float(slider.input_value()) > 1.7, 'Dragging stopped before reaching the target'
    assert before.evaluate('(node) => node === document.querySelector("#dElasticity")')
    slider.focus()
    old = float(slider.input_value())
    page.keyboard.press('ArrowLeft')
    assert abs(float(slider.input_value()) - old + .1) < .001
    expect(slider).to_be_focused()

    page.get_by_role('button', name='Reset market', exact=True).click()
    expect(page.locator('#dElasticity')).to_have_value('1.1')
    page.get_by_role('button', name='Add demand curve').click()
    assert page.locator('.curve.demand').count() == 2
    assert float(metric('Buyer price').inner_text().replace('$', '')) > 72
    assert '+$' in page.locator('.metric-card').first.inner_text()
    page.locator('[data-demand="1"]').click()
    expect(metric('Buyer price')).to_have_text('$72.00')
    assert 'active' in page.locator('.curve.demand').first.get_attribute('class')
    page.get_by_role('button', name='Add supply curve').click()
    assert page.locator('.curve.supply').count() == 2
    assert float(metric('Buyer price').inner_text().replace('$', '')) < 72

    # Check an independently known symmetric tax/subsidy example.
    page.get_by_role('button', name='Reset market', exact=True).click()
    page.locator('#dElasticity').fill('1')
    page.locator('#sElasticity').fill('1')
    page.get_by_role('button', name='Tax', exact=True).click()
    page.locator('#policyAmount').fill('24')
    expect(metric('Buyer price')).to_have_text('$84.00')
    expect(metric('Seller price')).to_have_text('$60.00')
    expect(metric('Deadweight loss')).to_have_text('$100.00')
    expect(page.get_by_text('Consumer tax burden', exact=True)).to_be_visible()
    expect(page.get_by_text('Producer tax burden', exact=True)).to_be_visible()
    assert page.locator('.dwl-area').count() == 1
    page.screenshot(path=str(RESULTS / 'tax.png'), full_page=True)
    page.get_by_role('button', name='Subsidy', exact=True).click()
    expect(metric('Buyer price')).to_have_text('$60.00')
    expect(metric('Seller price')).to_have_text('$84.00')
    expect(metric('Deadweight loss')).to_have_text('$100.00')
    expect(page.get_by_text('Consumer subsidy share', exact=True)).to_be_visible()
    expect(page.get_by_text('Producer subsidy share', exact=True)).to_be_visible()
    page.get_by_role('button', name='Surplus areas', exact=True).click()
    assert page.locator('.cs-area, .ps-area, .dwl-area').count() == 0
    page.get_by_role('button', name='Toggle chart grid').click()
    assert page.locator('.grid-line').count() == 0
    assert page.locator('.axis-tick').count() == 12

    # Curve extremes include no trade and quantities beyond the initial domain.
    page.get_by_role('button', name='Reset market', exact=True).click()
    for selector, value in [('#dElasticity', '2.4'), ('#sElasticity', '2.4'), ('#dShift', '-20'), ('#sShift', '20')]:
        page.locator(selector).fill(value)
    page.get_by_role('button', name='Tax', exact=True).click()
    page.locator('#policyAmount').fill('30')
    expect(metric('Traded quantity')).to_have_text('0.0')
    expect(page.locator('.change-sentence')).to_contain_text('prevents trade')
    page.get_by_role('button', name='Subsidy', exact=True).click()
    page.locator('#dShift').fill('20')
    page.locator('#sShift').fill('-20')
    assert float(metric('Traded quantity').inner_text()) > 100
    for width in [1440, 1024, 768, 390, 320]:
        page.set_viewport_size({'width': width, 'height': 900})
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), f'Overflow at {width}'
        assert page.locator('.market-chart').bounding_box()['width'] <= width
    page.get_by_role('button', name='Reset market', exact=True).click()
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.locator('#guideToggle').is_visible()
    page.locator('#guideToggle').click()
    assert page.locator('#guidePanel').evaluate('(el) => el.classList.contains("open")')
    assert not page.locator('#guidePanel').evaluate('(el) => el.inert')
    page.locator('#guideCloseBtn').click()
    assert page.locator('#guidePanel').evaluate('(el) => el.inert')
    page.screenshot(path=str(RESULTS / 'mobile.png'), full_page=True)
    page.emulate_media(color_scheme='dark', reduced_motion='reduce')
    page.set_viewport_size({'width': 1440, 'height': 1000})
    page.get_by_role('button', name='Tax', exact=True).click()
    page.locator('#policyAmount').fill('24')
    page.screenshot(path=str(RESULTS / 'dark.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.screenshot(path=str(RESULTS / 'dark-mobile.png'), full_page=True)
    page.get_by_role('button', name='Reset market', exact=True).click()
    # Remove active and inactive curves; preserve remaining edits and stable IDs.
    for kind, prefix in [('demand','d'),('supply','s')]:
        symbol=prefix.upper()
        expect(page.get_by_role('button',name=f'Remove {kind} curve {symbol}1',exact=True)).to_be_disabled()
        page.get_by_role('button',name=f'Add {kind} curve').click()
        page.locator(f'#{prefix}Shift').fill('13')
        page.get_by_role('button',name=f'Add {kind} curve').click()
        page.get_by_role('button',name=f'Remove {kind} curve {symbol}2',exact=True).click()
        expect(page.locator(f'[data-{kind}="3"]')).to_have_attribute('aria-pressed','true')
        page.get_by_role('button',name=f'Add {kind} curve').click()
        assert page.locator(f'[data-{kind}="4"]').count()==1
        page.get_by_role('button',name=f'Remove {kind} curve {symbol}4',exact=True).click()
        page.get_by_role('button',name=f'Remove {kind} curve {symbol}3',exact=True).click()
        expect(page.locator(f'[data-{kind}="1"]')).to_have_attribute('aria-pressed','true')
        assert page.locator(f'.curve.{kind}').count()==1
    page.get_by_role('button', name='Exam diagram', exact=True).click()
    page.get_by_role('button', name='Subsidy', exact=True).click()
    page.locator('#policyAmount').fill('24')
    assert '$' not in page.locator('main').inner_text()
    assert page.locator('.hatched-cs').count()==1
    assert page.locator('.hatched-ps').count()==1
    assert 'cs-hatch' in page.locator('.hatched-cs').evaluate('(el)=>getComputedStyle(el).fill')
    assert 'ps-hatch' in page.locator('.hatched-ps').evaluate('(el)=>getComputedStyle(el).fill')
    assert page.locator('.policy-supply-curve').count()==1
    for view, selector in [('cs','.cs-area'),('ps','.ps-area'),('tss','.tss-area'),('government','.buyer-incidence-area'),('dwl','.dwl-area')]:
        page.locator('#areaView').select_option(view)
        assert page.locator(selector).count()==1
        assert '$' not in page.locator('main').inner_text()
        if view=='tss': assert page.locator('.negative-tss-area').count()==1
    page.locator('#areaView').select_option('tss')
    page.emulate_media(color_scheme='light')
    page.set_viewport_size({'width':1440,'height':1000})
    page.screenshot(path=str(RESULTS / 'exam-tss.png'),full_page=True)
    page.locator('#areaView').select_option('components')
    page.screenshot(path=str(RESULTS / 'exam-subsidy.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path=str(RESULTS / 'exam-mobile.png'),full_page=True)
    for width in [1440,1024,768,390,320]:
        page.set_viewport_size({'width':width,'height':900})
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), f'Exam overflow at {width}'
    page.get_by_role('button',name='Numerical model',exact=True).click()
    expect(page.locator('#policyAmount')).to_have_value('24')
    # Deleting an edited active curve must preserve unrelated curve edits/policy.
    page.get_by_role('button',name='Add demand curve').click()
    page.locator('#dShift').fill('11')
    page.get_by_role('button',name='Add demand curve').click()
    page.get_by_role('button',name='Remove demand curve D6',exact=True).click()
    expect(page.locator('#dShift')).to_have_value('11')
    expect(page.locator('#policyAmount')).to_have_value('24')
    # Socratic layer, price controls, comparison mode, undo/redo, signature.
    page.set_viewport_size({'width': 1440, 'height': 900})
    page.get_by_role('button', name='Reset market', exact=True).click()
    page.locator('[data-topic="demand"]').click()
    expect(page.locator('#guideQuestionZh')).to_contain_text('需求')
    page.locator('#guideHintBtn').click()
    expect(page.locator('#guideHint')).to_be_visible()
    page.locator('#guideExplainBtn').click()
    expect(page.locator('#guideExplanation')).to_be_visible()
    page.get_by_role('button', name='Reset market', exact=True).click()
    page.locator('[data-price-control="ceiling"]').click()
    assert page.locator('.price-control-line').count() == 1
    assert page.locator('.control-gap-area').count() == 1
    expect(page.locator('#guideQuestionZh')).to_contain_text('短缺')
    page.get_by_role('button', name='Reset market', exact=True).click()
    page.locator('[data-topic="tax"]').click()
    assert page.locator('.policy-supply-curve').count() == 1
    page.locator('#undoBtn').click()
    assert page.locator('.policy-supply-curve').count() == 0
    page.locator('#redoBtn').click()
    assert page.locator('.policy-supply-curve').count() == 1
    page.locator('#comparisonToggle').click()
    assert page.locator('.comparison-panel').count() == 2
    assert page.locator('.comparison-panel .market-chart').count() == 2
    page.locator('#comparisonToggle').click()
    assert page.locator('.comparison-panel').count() == 0
    assert page.locator('img[alt="Casper Ong signature"]').evaluate('(i) => i.complete && i.naturalWidth > 0')
    assert not errors, errors
    print('PASS: drag, keyboard, reset, curves, taxes, subsidies, areas, price controls, comparison, undo/redo, Socratic guide, mobile sheet, signature, five viewport widths; no runtime errors.')
    browser.close()
