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
    expect(page.get_by_text('Consumer subsidy benefit', exact=True)).to_be_visible()
    expect(page.get_by_text('Producer subsidy benefit', exact=True)).to_be_visible()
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
    page.screenshot(path=str(RESULTS / 'mobile.png'), full_page=True)
    page.emulate_media(color_scheme='dark', reduced_motion='reduce')
    page.set_viewport_size({'width': 1440, 'height': 1000})
    page.get_by_role('button', name='Tax', exact=True).click()
    page.locator('#policyAmount').fill('24')
    page.screenshot(path=str(RESULTS / 'dark.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.screenshot(path=str(RESULTS / 'dark-mobile.png'), full_page=True)
    assert not errors, errors
    print('PASS: drag, keyboard, reset, curve scenarios, taxes, subsidies, overlays, edge cases, five viewport widths; no runtime errors.')
    browser.close()
