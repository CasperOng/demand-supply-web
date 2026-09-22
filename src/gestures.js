// Touch gesture handlers for mobile/tablet interactions

export function initTouchGestures() {
  let touchStartX = 0;
  let touchStartY = 0;
  let isDragging = false;

  // Collapsible sections on mobile
  if (window.innerWidth <= 768) {
    initCollapsibleSections();
  }

  // Swipe gestures for undo/redo
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      isDragging = false;
    }
  }, { passive: true });

  document.addEventListener('touchmove', () => {
    isDragging = true;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (isDragging || e.changedTouches.length !== 1) return;

    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    // Ignore if vertical swipe dominates
    if (Math.abs(deltaY) > Math.abs(deltaX)) return;

    // Three-finger swipe for undo/redo (future enhancement)
    // For now, use buttons only to avoid conflicts with scrolling
  });

  // Pinch-to-zoom prevention on chart (use CSS touch-action instead)
  const chartFrames = document.querySelectorAll('.chart-frame');
  chartFrames.forEach(frame => {
    frame.style.touchAction = 'pan-y';
  });

  // Re-init on window resize
  window.addEventListener('resize', debounce(() => {
    if (window.innerWidth <= 768) {
      initCollapsibleSections();
    } else {
      removeCollapsibleSections();
    }
  }, 250));
}

function initCollapsibleSections() {
  document.querySelectorAll('.control-section').forEach(section => {
    const title = section.querySelector('.section-title, h3');
    if (!title) return;

    // Add click handler if not already present
    if (!title.dataset.collapsible) {
      title.dataset.collapsible = 'true';
      title.style.cursor = 'pointer';

      title.addEventListener('click', (e) => {
        // Don't collapse if clicking on interactive elements
        if (e.target.closest('button, input, select')) return;

        section.classList.toggle('collapsed');

        // Save state to localStorage
        const sectionId = section.className.split(' ').find(c => c.endsWith('-section'));
        if (sectionId) {
          localStorage.setItem(`collapse-${sectionId}`, section.classList.contains('collapsed'));
        }
      });

      // Restore collapse state
      const sectionId = section.className.split(' ').find(c => c.endsWith('-section'));
      if (sectionId) {
        const wasCollapsed = localStorage.getItem(`collapse-${sectionId}`) === 'true';
        if (wasCollapsed) {
          section.classList.add('collapsed');
        }
      }
    }
  });
}

function removeCollapsibleSections() {
  document.querySelectorAll('.control-section').forEach(section => {
    section.classList.remove('collapsed');
    const title = section.querySelector('[data-collapsible]');
    if (title) {
      title.style.cursor = '';
      delete title.dataset.collapsible;
    }
  });
}

function debounce(fn, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

// Prevent default touch behaviors that conflict with app
export function preventDefaultTouchBehaviors() {
  // Prevent double-tap zoom on buttons
  document.addEventListener('touchend', (e) => {
    if (e.target.closest('button, a, .quick-action-btn, .policy-btn')) {
      e.preventDefault();
      e.target.click();
    }
  });

  // Prevent pull-to-refresh when scrolled to top
  let lastY = 0;
  document.addEventListener('touchstart', (e) => {
    lastY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;

    // Pulling down when already at top
    if (scrollTop === 0 && y > lastY) {
      e.preventDefault();
    }

    lastY = y;
  }, { passive: false });
}
