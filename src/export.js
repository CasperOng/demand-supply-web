// Export utilities for diagram sharing and printing
import { getCurrentModel } from './state.js';
import { renderChart } from './chart.js';

export function exportDiagramAsPNG(options = {}) {
  const state = options.state || {};
  const model = getCurrentModel();

  // Create temporary container
  const container = document.createElement('div');
  container.style.position = 'absolute';
  container.style.left = '-9999px';
  container.innerHTML = renderChart(model, {
    width: 1200,
    height: 900,
    ...state,
    demands: state.demands || [],
    supplies: state.supplies || [],
  });
  document.body.appendChild(container);

  const svg = container.querySelector('svg');
  const svgData = new XMLSerializer().serializeToString(svg);

  // Create canvas
  const canvas = document.createElement('canvas');
  const scale = 2; // High DPI
  canvas.width = 1200 * scale;
  canvas.height = 900 * scale;

  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 1200, 900);

  // Add watermark if requested
  if (options.watermark) {
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.textAlign = 'right';
    ctx.fillText('Market Motion | demand-supply-web.vercel.app', 1180, 880);
  }

  const img = new Image();
  const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    img.onload = () => {
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      document.body.removeChild(container);

      canvas.toBlob(blob => {
        if (blob) {
          const link = document.createElement('a');
          link.download = `market-diagram-${Date.now()}.png`;
          link.href = URL.createObjectURL(blob);
          link.click();
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob'));
        }
      }, 'image/png');
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      document.body.removeChild(container);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

// Share state as URL
export function getShareableURL() {
  const state = getCurrentModel();
  const params = new URLSearchParams({
    de: state.demand.elasticity,
    ds: state.demand.shift,
    se: state.supply.elasticity,
    ss: state.supply.shift,
    p: state.policy,
    pa: state.policyAmount,
  });

  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

// Load state from URL
export function loadFromURL() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('de')) return null;

  return {
    demands: [{
      id: 1,
      elasticity: Number(params.get('de')) || 1.1,
      shift: Number(params.get('ds')) || 0,
    }],
    supplies: [{
      id: 1,
      elasticity: Number(params.get('se')) || 0.8,
      shift: Number(params.get('ss')) || 0,
    }],
    policy: params.get('p') || 'none',
    policyAmount: Number(params.get('pa')) || 0,
  };
}

// Copy share link to clipboard
export async function copyShareLink() {
  const url = getShareableURL();
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch (err) {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.style.position = 'absolute';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  }
}
