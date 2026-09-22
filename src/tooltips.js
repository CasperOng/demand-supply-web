// Educational tooltips for HKDSE Economics concepts

export const tooltips = {
  consumerSurplus: {
    title: "Consumer Surplus (CS)",
    body: "The difference between what consumers are willing to pay (shown by the demand curve) and what they actually pay (market price). Represents consumer benefit from trade."
  },
  producerSurplus: {
    title: "Producer Surplus (PS)",
    body: "The difference between the market price and the minimum price producers are willing to accept (shown by the supply curve). Represents producer benefit from trade."
  },
  deadweightLoss: {
    title: "Deadweight Loss (DWL)",
    body: "The loss in total surplus (CS + PS) when market equilibrium is distorted by taxes, subsidies, or other interventions. Represents the efficiency loss from reduced trade."
  },
  totalSocialSurplus: {
    title: "Total Social Surplus (TSS)",
    body: "The sum of consumer surplus and producer surplus, minus government expenditure on subsidies. When negative, it means government spending exceeds private benefits."
  },
  equilibrium: {
    title: "Market Equilibrium",
    body: "The point where quantity demanded equals quantity supplied. At this price and quantity, there is no shortage or surplus, and the market clears."
  },
  elasticity: {
    title: "Price Elasticity",
    body: "Measures how responsive quantity is to price changes. Higher elasticity means a flatter curve - quantity changes more when price changes."
  },
  taxIncidence: {
    title: "Tax Incidence",
    body: "How the tax burden is split between buyers and sellers. The side with less elastic (steeper) curve bears more of the tax burden."
  },
  subsidy: {
    title: "Government Subsidy",
    body: "A payment from government to producers that lowers their costs. Creates a wedge between the price buyers pay and the price sellers receive."
  },
  tax: {
    title: "Tax",
    body: "A government charge that increases the effective price. Creates a wedge between what buyers pay and what sellers receive, reducing trade volume."
  },
  arcElasticity: {
    title: "Arc Elasticity",
    body: "Elasticity calculated between two points on the curve. For HKDSE: Arc Ed = (ΔQ/ΔP) × (average P / average Q). More accurate than point elasticity for large price changes."
  },
  marginalBenefit: {
    title: "Marginal Benefit (MB)",
    body: "The additional benefit from consuming one more unit, shown by the demand curve. Consumers buy until MB = Price."
  },
  marginalCost: {
    title: "Marginal Cost (MC)",
    body: "The additional cost of producing one more unit, shown by the supply curve. Producers supply until MC = Price."
  },
  allocativeEfficiency: {
    title: "Allocative Efficiency",
    body: "Achieved at equilibrium where MB = MC. Resources are allocated to their most valued uses, maximizing total surplus (CS + PS)."
  }
};

export function initTooltips() {
  let currentTooltip = null;

  document.addEventListener('mouseover', (e) => {
    const target = e.target.closest('[data-tooltip]');
    if (!target) {
      removeTooltip();
      return;
    }

    const key = target.dataset.tooltip;
    const tip = tooltips[key];
    if (!tip) return;

    removeTooltip();

    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip visible';
    tooltip.innerHTML = `
      <div class="tooltip-title">${tip.title}</div>
      <div class="tooltip-body">${tip.body}</div>
    `;

    document.body.appendChild(tooltip);
    currentTooltip = tooltip;

    positionTooltip(tooltip, target);
  });

  document.addEventListener('mouseout', (e) => {
    if (e.target.closest('[data-tooltip]')) {
      removeTooltip();
    }
  });

  function positionTooltip(tooltip, target) {
    const rect = target.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();

    let left = rect.left + (rect.width / 2) - (tooltipRect.width / 2);
    let top = rect.bottom + 8;

    // Keep within viewport
    if (left < 8) left = 8;
    if (left + tooltipRect.width > window.innerWidth - 8) {
      left = window.innerWidth - tooltipRect.width - 8;
    }

    // Flip above if too close to bottom
    if (top + tooltipRect.height > window.innerHeight - 8) {
      top = rect.top - tooltipRect.height - 8;
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function removeTooltip() {
    if (currentTooltip) {
      currentTooltip.remove();
      currentTooltip = null;
    }
  }
}
