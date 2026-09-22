import './styles.css';
import { state, getCurrentModel, pushHistory, undo, redo, canUndo, canRedo, toggleComparisonMode, getSnapshotModel } from './state.js';
import { renderChart } from './chart.js';
import { renderQuickActions, renderExamScenarios, bindScenarioEvents, scenarios } from './scenarios.js';
import { exportDiagramAsPNG, copyShareLink, loadFromURL } from './export.js';
import { initTooltips } from './tooltips.js';
import { initTouchGestures, preventDefaultTouchBehaviors } from './gestures.js';

// Debounce helper for smooth slider interaction
function debounce(fn, delay) {
  let timeoutId;
  return function(...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn.apply(this, args), delay);
  };
}

// Request animation frame wrapper
let rafId = null;
function scheduleRender() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    render();
  });
}

// Main render function - called when state changes
function render() {
  const current = state.getAll();
  const model = getCurrentModel();

  document.querySelector('#app').innerHTML = `
    <div class="app-shell ${current.examMode ? 'exam-mode' : ''}">
      <header class="topbar">
        <a class="brand" href="#top" aria-label="Market Motion">
          <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
          <span>market motion</span>
        </a>
        <div class="topbar-actions">
          <button class="undo-btn" id="undoBtn" ${canUndo() ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶ Undo</button>
          <button class="redo-btn" id="redoBtn" ${canRedo() ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷ Redo</button>
          <button class="export-btn" id="exportBtn" title="Export as PNG">📥 Export</button>
          <button class="share-btn" id="shareBtn" title="Copy share link">🔗 Share</button>
          <button class="reset-button" id="resetButton">Reset market</button>
        </div>
      </header>

      <main class="workspace">
        <div class="page-heading">
          <h1>Demand &amp; Supply</h1>
          <p>Interactive market simulator for HKDSE Economics students</p>
          <div class="mode-picker">
            <button id="examMode" aria-pressed="${current.examMode}">Exam diagram</button>
            <button id="numericMode" aria-pressed="${!current.examMode}">Numerical model</button>
          </div>
          <p class="mode-help">${current.examMode ? 'Symbolic prices and quantities for exam practice' : 'Numerical values for calculations'}</p>
        </div>

        ${renderQuickActions()}

        <div class="main-content">
          <div class="chart-section">
            <div class="stage-toolbar">
              <button class="comparison-toggle ${current.comparisonMode ? 'active' : ''}" id="comparisonToggle">
                ${current.comparisonMode ? '✓ Comparison Mode' : '⇄ Compare Before/After'}
              </button>
            </div>
            ${current.comparisonMode ? renderComparisonView(model, current) : renderSingleChart(model, current)}
            <p class="diagram-tip">💡 Click equilibrium points to highlight coordinates</p>
          </div>

          <div class="controls-panel">
            <h3>Adjust market</h3>
            ${renderDemandControls(current, model)}
            ${renderSupplyControls(current, model)}
            ${renderPolicyControls(current)}
          </div>

          <div class="results-panel">
            <h3>Market outcome</h3>
            ${renderMetrics(model, current)}
          </div>
        </div>

        ${renderExamScenarios()}
      </main>
    </div>
  `;

  bindEvents();
}

function renderSingleChart(model, current) {
  return `
    <div class="chart-frame" id="chartFrame">
      ${renderChart(model, {
        ...current,
        demands: current.demands,
        supplies: current.supplies,
      })}
    </div>
  `;
}

function renderComparisonView(model, current) {
  const snapshot = getSnapshotModel();
  if (!snapshot) return renderSingleChart(model, current);

  return `
    <div class="comparison-container">
      <div class="comparison-panel">
        <div class="comparison-label">Before</div>
        <div class="chart-frame">
          ${renderChart(snapshot, {
            ...current,
            demands: current.snapshotState.demands,
            supplies: current.snapshotState.supplies,
          })}
        </div>
      </div>
      <div class="comparison-panel">
        <div class="comparison-label">After</div>
        <div class="chart-frame">
          ${renderChart(model, {
            ...current,
            demands: current.demands,
            supplies: current.supplies,
          })}
        </div>
      </div>
    </div>
  `;
}

function renderDemandControls(current, model) {
  const demand = current.demands.find(d => d.id === current.activeDemand) || current.demands[0];
  return `
    <div class="control-group demand-controls">
      <label>
        <span data-tooltip="elasticity">Demand elasticity</span>
        <output>${demand.elasticity.toFixed(1)}</output>
      </label>
      <input type="range" class="slider" id="demandElasticity"
        min="0.2" max="2.4" step="0.1" value="${demand.elasticity}"
        style="--range-progress: ${((demand.elasticity - 0.2) / (2.4 - 0.2) * 100)}%" />

      <label>
        <span data-tooltip="marginalBenefit">Demand shift</span>
        <output>${demand.shift > 0 ? '+' : ''}${demand.shift}</output>
      </label>
      <input type="range" class="slider" id="demandShift"
        min="-60" max="60" step="1" value="${demand.shift}"
        style="--range-progress: ${((demand.shift + 60) / 120 * 100)}%" />
    </div>
  `;
}

function renderSupplyControls(current, model) {
  const supply = current.supplies.find(s => s.id === current.activeSupply) || current.supplies[0];
  return `
    <div class="control-group supply-controls">
      <label>
        <span data-tooltip="elasticity">Supply elasticity</span>
        <output>${supply.elasticity.toFixed(1)}</output>
      </label>
      <input type="range" class="slider" id="supplyElasticity"
        min="0.2" max="2.4" step="0.1" value="${supply.elasticity}"
        style="--range-progress: ${((supply.elasticity - 0.2) / (2.4 - 0.2) * 100)}%" />

      <label>
        <span data-tooltip="marginalCost">Supply shift</span>
        <output>${supply.shift > 0 ? '+' : ''}${supply.shift}</output>
      </label>
      <input type="range" class="slider" id="supplyShift"
        min="-60" max="60" step="1" value="${supply.shift}"
        style="--range-progress: ${((supply.shift + 60) / 120 * 100)}%" />
    </div>
  `;
}

function renderPolicyControls(current) {
  return `
    <div class="control-group policy-controls">
      <label data-tooltip="${current.policy === 'tax' ? 'tax' : current.policy === 'subsidy' ? 'subsidy' : 'equilibrium'}">Policy type</label>
      <div class="policy-buttons">
        <button class="policy-btn ${current.policy === 'none' ? 'active' : ''}" data-policy="none">None</button>
        <button class="policy-btn ${current.policy === 'tax' ? 'active' : ''}" data-policy="tax" data-tooltip="tax">Tax</button>
        <button class="policy-btn ${current.policy === 'subsidy' ? 'active' : ''}" data-policy="subsidy" data-tooltip="subsidy">Subsidy</button>
      </div>

      ${current.policy !== 'none' ? `
        <label>
          <span data-tooltip="taxIncidence">${current.policy === 'tax' ? 'Tax' : 'Subsidy'} amount</span>
          <output>$${current.policyAmount}</output>
        </label>
        <input type="range" class="slider" id="policyAmount"
          min="0" max="30" step="1" value="${current.policyAmount}" />
      ` : ''}
    </div>
  `;
}

function renderMetrics(model, current) {
  const fmt = (v, d = 0) => v.toFixed(d);
  const money = (v) => `$${fmt(v, 2)}`;

  return `
    <div class="metrics-grid">
      <div class="metric">
        <span class="metric-label" data-tooltip="equilibrium">Price (buyers)</span>
        <strong class="metric-value">${money(model.buyerPrice)}</strong>
      </div>
      <div class="metric">
        <span class="metric-label" data-tooltip="equilibrium">Price (sellers)</span>
        <strong class="metric-value">${money(model.sellerPrice)}</strong>
      </div>
      <div class="metric">
        <span class="metric-label" data-tooltip="equilibrium">Quantity</span>
        <strong class="metric-value">${fmt(model.q, 1)}</strong>
      </div>
      <div class="metric">
        <span class="metric-label" data-tooltip="consumerSurplus">Consumer surplus</span>
        <strong class="metric-value">${money(model.cs)}</strong>
      </div>
      <div class="metric">
        <span class="metric-label" data-tooltip="producerSurplus">Producer surplus</span>
        <strong class="metric-value">${money(model.ps)}</strong>
      </div>
      <div class="metric">
        <span class="metric-label" data-tooltip="deadweightLoss">Deadweight loss</span>
        <strong class="metric-value">${money(model.dwl)}</strong>
      </div>
    </div>
  `;
}

// Debounced slider handlers
const debouncedUpdate = debounce((updates) => {
  const current = state.getAll();
  state.set(updates);
}, 16); // 60fps

function bindEvents() {
  // Mode switching
  document.querySelector('#examMode')?.addEventListener('click', () => {
    pushHistory();
    state.set({ examMode: true });
  });
  document.querySelector('#numericMode')?.addEventListener('click', () => {
    pushHistory();
    state.set({ examMode: false });
  });

  // Undo/Redo
  document.querySelector('#undoBtn')?.addEventListener('click', undo);
  document.querySelector('#redoBtn')?.addEventListener('click', redo);
  document.querySelector('#resetButton')?.addEventListener('click', () => scenarios.resetToBaseline.apply());

  // Comparison mode
  document.querySelector('#comparisonToggle')?.addEventListener('click', () => {
    toggleComparisonMode();
  });

  // Export/Share
  document.querySelector('#exportBtn')?.addEventListener('click', async () => {
    try {
      await exportDiagramAsPNG({ state: state.getAll(), watermark: true });
    } catch (err) {
      console.error('Export failed:', err);
      alert('Export failed. Please try again.');
    }
  });

  document.querySelector('#shareBtn')?.addEventListener('click', async () => {
    const success = await copyShareLink();
    const btn = document.querySelector('#shareBtn');
    if (success) {
      btn.textContent = '✓ Copied!';
      setTimeout(() => { btn.textContent = '🔗 Share'; }, 2000);
    } else {
      alert('Failed to copy link. Please copy manually: ' + window.location.href);
    }
  });

  // Sliders with debouncing
  const demandElasticity = document.querySelector('#demandElasticity');
  const demandShift = document.querySelector('#demandShift');
  const supplyElasticity = document.querySelector('#supplyElasticity');
  const supplyShift = document.querySelector('#supplyShift');
  const policyAmount = document.querySelector('#policyAmount');

  if (demandElasticity) {
    demandElasticity.addEventListener('input', (e) => {
      const current = state.getAll();
      const newDemands = current.demands.map(d =>
        d.id === current.activeDemand ? { ...d, elasticity: Number(e.target.value) } : d
      );
      debouncedUpdate({ demands: newDemands });
    });
  }

  if (demandShift) {
    demandShift.addEventListener('input', (e) => {
      const current = state.getAll();
      const newDemands = current.demands.map(d =>
        d.id === current.activeDemand ? { ...d, shift: Number(e.target.value) } : d
      );
      debouncedUpdate({ demands: newDemands });
    });
  }

  if (supplyElasticity) {
    supplyElasticity.addEventListener('input', (e) => {
      const current = state.getAll();
      const newSupplies = current.supplies.map(s =>
        s.id === current.activeSupply ? { ...s, elasticity: Number(e.target.value) } : s
      );
      debouncedUpdate({ supplies: newSupplies });
    });
  }

  if (supplyShift) {
    supplyShift.addEventListener('input', (e) => {
      const current = state.getAll();
      const newSupplies = current.supplies.map(s =>
        s.id === current.activeSupply ? { ...s, shift: Number(e.target.value) } : s
      );
      debouncedUpdate({ supplies: newSupplies });
    });
  }

  if (policyAmount) {
    policyAmount.addEventListener('input', (e) => {
      debouncedUpdate({ policyAmount: Number(e.target.value) });
    });
  }

  // Policy buttons
  document.querySelectorAll('.policy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      pushHistory();
      const policy = btn.dataset.policy;
      state.set({
        policy,
        policyAmount: policy === 'none' ? 0 : (policy === 'tax' ? 10 : 8)
      });
    });
  });

  // Scenario buttons
  bindScenarioEvents();

  // Chart interactions
  document.querySelectorAll('.eq-marker').forEach(marker => {
    marker.addEventListener('click', () => {
      const q = Number(marker.dataset.q);
      const p = Number(marker.dataset.p);
      const current = state.get('highlightedPoint');

      if (current && Math.abs(current.q - q) < 1e-7 && Math.abs(current.p - p) < 1e-7) {
        state.set({ highlightedPoint: null });
      } else {
        state.set({ highlightedPoint: { q, p } });
      }
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
    }
  });
}

// Subscribe to state changes
state.subscribe(scheduleRender);

// Initialize tooltips
initTooltips();

// Initialize touch gestures for mobile/tablet
initTouchGestures();
preventDefaultTouchBehaviors();

// Load from URL if present
const urlState = loadFromURL();
if (urlState) {
  state.set(urlState);
}

// Initial render
render();
