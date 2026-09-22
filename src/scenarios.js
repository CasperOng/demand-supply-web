import { state, pushHistory } from './state.js';

// Quick action scenarios for common HKDSE exam situations
export const scenarios = {
  imposeTax: {
    name: 'Impose tax ($10)',
    description: 'Add a $10 unit tax on producers',
    apply: () => {
      pushHistory();
      state.set({ policy: 'tax', policyAmount: 10 });
    },
  },

  removeTax: {
    name: 'Remove tax',
    description: 'Clear any existing tax',
    apply: () => {
      const current = state.getAll();
      if (current.policy === 'tax') {
        pushHistory();
        state.set({ policy: 'none', policyAmount: 0 });
      }
    },
  },

  imposeSubsidy: {
    name: 'Impose subsidy ($8)',
    description: 'Add an $8 unit subsidy',
    apply: () => {
      pushHistory();
      state.set({ policy: 'subsidy', policyAmount: 8 });
    },
  },

  removeSubsidy: {
    name: 'Remove subsidy',
    description: 'Clear any existing subsidy',
    apply: () => {
      const current = state.getAll();
      if (current.policy === 'subsidy') {
        pushHistory();
        state.set({ policy: 'none', policyAmount: 0 });
      }
    },
  },

  reduceCost: {
    name: '↓ Reduce production cost',
    description: 'Shift supply right (lower costs)',
    apply: () => {
      const current = state.getAll();
      const supply = current.supplies.find(s => s.id === current.activeSupply);
      if (supply) {
        pushHistory();
        const newSupplies = current.supplies.map(s =>
          s.id === current.activeSupply ? { ...s, shift: Math.max(-60, s.shift - 10) } : s
        );
        state.set({ supplies: newSupplies });
      }
    },
  },

  increaseDemand: {
    name: '↑ Increase demand',
    description: 'Shift demand right (higher demand)',
    apply: () => {
      const current = state.getAll();
      const demand = current.demands.find(d => d.id === current.activeDemand);
      if (demand) {
        pushHistory();
        const newDemands = current.demands.map(d =>
          d.id === current.activeDemand ? { ...d, shift: Math.min(60, d.shift + 10) } : d
        );
        state.set({ demands: newDemands });
      }
    },
  },

  resetToBaseline: {
    name: '↺ Reset to baseline',
    description: 'Return to initial market conditions',
    apply: () => {
      pushHistory();
      state.set({
        demands: [{ id: 1, elasticity: 1.1, shift: 0 }],
        supplies: [{ id: 1, elasticity: 0.8, shift: 0 }],
        activeDemand: 1,
        activeSupply: 1,
        policy: 'none',
        policyAmount: 0,
        nextDemandId: 2,
        nextSupplyId: 2,
      });
    },
  },

  // Complex exam scenarios
  taxAndCost: {
    name: 'Tax + reduced cost',
    description: 'Government imposes tax, then production costs fall',
    apply: () => {
      pushHistory();
      const current = state.getAll();
      const originalSupply = current.supplies[0];

      // Add S2 with reduced cost if not exists
      let newSupplies = [...current.supplies];
      if (newSupplies.length === 1) {
        newSupplies.push({
          ...originalSupply,
          id: current.nextSupplyId,
          shift: -15,
        });
      } else {
        newSupplies[1] = { ...newSupplies[1], shift: -15 };
      }

      state.set({
        supplies: newSupplies,
        activeSupply: newSupplies[newSupplies.length - 1].id,
        nextSupplyId: current.nextSupplyId + 1,
        policy: 'tax',
        policyAmount: 12,
        changeView: 'dwl',
      });
    },
  },

  subsidyDemand: {
    name: 'Subsidy + demand increase',
    description: 'Government subsidizes, consumer preference rises',
    apply: () => {
      pushHistory();
      const current = state.getAll();
      const demand = current.demands.find(d => d.id === current.activeDemand);
      if (demand) {
        const newDemands = current.demands.map(d =>
          d.id === current.activeDemand ? { ...d, shift: 12 } : d
        );
        state.set({
          demands: newDemands,
          policy: 'subsidy',
          policyAmount: 10,
          changeView: 'tss',
        });
      }
    },
  },

  priceFloorSurplus: {
    name: 'Price floor (surplus)',
    description: 'Government sets price floor above equilibrium',
    apply: () => {
      pushHistory();
      state.set({
        priceControl: 'floor',
        priceControlLevel: 85,
        changeView: 'dwl',
      });
    },
  },

  priceCeilingShortage: {
    name: 'Price ceiling (shortage)',
    description: 'Government sets price ceiling below equilibrium',
    apply: () => {
      pushHistory();
      state.set({
        priceControl: 'ceiling',
        priceControlLevel: 55,
        changeView: 'dwl',
      });
    },
  },
};

// Render quick actions bar
export function renderQuickActions() {
  const quickActions = ['imposeTax', 'removeTax', 'imposeSubsidy', 'removeSubsidy', 'reduceCost', 'increaseDemand', 'resetToBaseline'];

  return `
    <div class="quick-actions-bar">
      <div class="quick-actions-label">Quick actions</div>
      <div class="quick-actions-grid">
        ${quickActions.map(key => {
          const scenario = scenarios[key];
          return `<button class="quick-action-btn" data-scenario="${key}" title="${scenario.description}">${scenario.name}</button>`;
        }).join('')}
      </div>
    </div>
  `;
}

// Render exam scenarios section
export function renderExamScenarios() {
  const examScenarios = ['taxAndCost', 'subsidyDemand', 'priceFloorSurplus', 'priceCeilingShortage'];

  return `
    <div class="scenario-builder">
      <h4>Common HKDSE exam scenarios</h4>
      <div class="scenario-options">
        ${examScenarios.map(key => {
          const scenario = scenarios[key];
          return `<button class="scenario-btn" data-scenario="${key}" title="${scenario.description}">${scenario.name}</button>`;
        }).join('')}
      </div>
    </div>
  `;
}

// Bind scenario button clicks
export function bindScenarioEvents() {
  document.querySelectorAll('[data-scenario]').forEach(button => {
    button.addEventListener('click', () => {
      const scenarioKey = button.dataset.scenario;
      const scenario = scenarios[scenarioKey];
      if (scenario) {
        scenario.apply();
      }
    });
  });
}
