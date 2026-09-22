import { initialDemand, initialSupply, calculateMarket } from './economics.js';

// Reactive state management with observer pattern
class State {
  constructor(initialState) {
    this._state = initialState;
    this._listeners = new Set();
    this._computed = new Map();
  }

  get(key) {
    return this._state[key];
  }

  getAll() {
    return { ...this._state };
  }

  set(updates) {
    const changed = Object.keys(updates).some(key => this._state[key] !== updates[key]);
    if (!changed) return;

    this._state = { ...this._state, ...updates };
    this._computed.clear(); // Clear computed cache
    this._notify();
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _notify() {
    this._listeners.forEach(listener => listener(this._state));
  }

  // Computed value with memoization
  compute(key, fn) {
    if (!this._computed.has(key)) {
      this._computed.set(key, fn(this._state));
    }
    return this._computed.get(key);
  }
}

// Initial state
const baseline = calculateMarket(initialDemand, initialSupply);

export const state = new State({
  demands: [{ ...initialDemand }],
  supplies: [{ ...initialSupply }],
  activeDemand: 1,
  activeSupply: 1,
  policy: 'none',
  policyAmount: 0,
  comparisonMode: false,
  snapshotState: null,
  showSurplus: true,
  showGrid: true,
  examMode: true,
  areaView: 'components',
  changeView: 'none',
  showSidePanel: false,
  nextDemandId: 2,
  nextSupplyId: 2,
  baseline,
  highlightedPoint: null,
  history: [],
  historyIndex: -1,
});

// Computed getters
export function getActiveDemand() {
  return state.compute('activeDemand', s =>
    s.demands.find(d => d.id === s.activeDemand) || s.demands[0]
  );
}

export function getActiveSupply() {
  return state.compute('activeSupply', s =>
    s.supplies.find(s => s.id === s.activeSupply) || s.supplies[0]
  );
}

export function getCurrentModel() {
  return state.compute('currentModel', s => {
    const demand = s.demands.find(d => d.id === s.activeDemand) || s.demands[0];
    const supply = s.supplies.find(sup => sup.id === s.activeSupply) || s.supplies[0];
    return calculateMarket(demand, supply, s.policy, s.policyAmount);
  });
}

// Undo/Redo
export function pushHistory() {
  const current = state.getAll();
  const history = current.history.slice(0, current.historyIndex + 1);
  history.push({
    demands: current.demands,
    supplies: current.supplies,
    activeDemand: current.activeDemand,
    activeSupply: current.activeSupply,
    policy: current.policy,
    policyAmount: current.policyAmount,
  });
  state.set({ history, historyIndex: history.length - 1 });
}

export function undo() {
  const current = state.getAll();
  if (current.historyIndex > 0) {
    const prev = current.history[current.historyIndex - 1];
    state.set({ ...prev, historyIndex: current.historyIndex - 1 });
  }
}

export function redo() {
  const current = state.getAll();
  if (current.historyIndex < current.history.length - 1) {
    const next = current.history[current.historyIndex + 1];
    state.set({ ...next, historyIndex: current.historyIndex + 1 });
  }
}

export function canUndo() {
  return state.get('historyIndex') > 0;
}

export function canRedo() {
  const current = state.getAll();
  return current.historyIndex < current.history.length - 1;
}

export function takeSnapshot() {
  const current = state.getAll();
  state.update({
    snapshotState: {
      demands: JSON.parse(JSON.stringify(current.demands)),
      supplies: JSON.parse(JSON.stringify(current.supplies)),
      activeDemand: current.activeDemand,
      activeSupply: current.activeSupply,
      policy: current.policy,
      policyAmount: current.policyAmount,
    }
  });
}

export function toggleComparisonMode() {
  const current = state.getAll();
  if (!current.comparisonMode) {
    takeSnapshot();
    state.update({ comparisonMode: true });
  } else {
    state.update({ comparisonMode: false, snapshotState: null });
  }
}

export function getSnapshotModel() {
  const snapshot = state.get('snapshotState');
  if (!snapshot) return null;
  const demand = snapshot.demands.find(d => d.id === snapshot.activeDemand) || snapshot.demands[0];
  const supply = snapshot.supplies.find(s => s.id === snapshot.activeSupply) || snapshot.supplies[0];
  return calculateMarket(demand, supply, snapshot.policy, snapshot.policyAmount);
}

