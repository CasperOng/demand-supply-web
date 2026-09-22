# Market Motion Complete System Redesign Plan

## Current Issues Identified

### UX Problems
1. **Cramped diagram** - Points, labels, curves overlapping despite size increases
2. **Poor discoverability** - Quick actions buried, scenarios hard to find
3. **Cognitive overload** - Too many controls visible at once
4. **Unclear hierarchy** - Equal visual weight for primary/secondary actions
5. **Slow interaction** - Full re-render on every change

### Performance Issues
1. **Full re-render on slider drag** - Causes jank
2. **No debouncing** - Recalculates on every pixel move
3. **SVG string concatenation** - Inefficient DOM updates
4. **No request animation frame** - Updates not synced to display

### Code Organization
1. **2600+ line single file** - main.js unmaintainable
2. **Mixed concerns** - Rendering, state, events all together
3. **No separation** - Chart logic embedded in UI code
4. **Duplicate patterns** - Repeated DOM building

## Redesign Strategy

### Phase 1: Core Architecture (Foundation)

**1.1 State Management**
- Extract to separate module with reactive updates
- Single source of truth with immutable updates
- Computed values cached and memoized
- Change detection to minimize re-renders

**1.2 Module Structure**
```
src/
  state.js        - State management + reactivity
  economics.js    - Already good, keep as-is
  chart.js        - Pure chart rendering logic
  controls.js     - Control panel components
  scenarios.js    - Quick actions + scenarios
  ui.js           - Layout orchestration
  main.js         - Entry point (< 100 lines)
```

**1.3 Performance**
- Debounce slider inputs (16ms for 60fps feel)
- RAF for chart updates
- Partial SVG updates (change only what changed)
- Virtual scrolling for curve lists if >10 curves

### Phase 2: UX Redesign (Interface)

**2.1 Visual Hierarchy**
```
Priority Levels:
1. Chart (largest, center stage)
2. Primary controls (demand/supply sliders)
3. Quick scenarios (1-click common tasks)
4. Secondary controls (area view, change view)
5. Advanced (multiple curves, detailed metrics)
```

**2.2 Progressive Disclosure**
- Start with ONE demand, ONE supply, simple controls
- "Add comparison curve" button reveals multi-curve UI
- "Show advanced" expands detailed metrics
- Scenarios in prominent top bar, not buried

**2.3 Interaction Model**
- **Immediate feedback**: Slider preview shows result while dragging
- **Smart defaults**: Clicking "Tax" sets reasonable $10, not $0
- **Undo/Redo**: Ctrl+Z works, visible undo button
- **Presets**: "Perfect competition", "Monopoly tax", "Subsidy abuse"

**2.4 Chart Improvements**
- **Auto-zoom**: Fit data with 20% padding, not fixed ranges
- **Collision detection**: Move labels if they overlap
- **Smart label placement**: Detect curve intersections, offset labels
- **Interactive tooltips**: Hover any region to see its value
- **Animated transitions**: Smooth curve/point movement on changes

### Phase 3: Feature Enhancements

**3.1 Scenario System**
- Redesign as **story-based flow**:
  - "Government imposes $12 tax..."
  - "Then production costs drop $15..."
  - "Compare: DWL before vs after"
- Step-through mode with explanations
- Save/load custom scenarios

**3.2 Comparison Mode**
- Split screen: before | after
- Highlight differences automatically
- Percentage changes shown inline
- Export comparison as PNG

**3.3 Education Features**
- **Quiz mode**: System poses question, student adjusts to answer
- **Explanation tooltips**: Every control has "?" button
- **HKDSE exam templates**: Pre-built common exam scenarios
- **Practice problems**: 20+ guided exercises

**3.4 Export/Share**
- PNG export with watermark toggle
- Share URL with encoded state
- Print-optimized layout
- PDF export with annotations

### Phase 4: Mobile/Responsive

**4.1 Touch Optimization**
- Larger touch targets (min 44×44px)
- Bottom sheet for controls on mobile
- Swipe between scenarios
- Pinch-zoom chart

**4.2 Responsive Layout**
```
Desktop (>1200px): 3-column (controls | chart | metrics)
Tablet (768-1199px): 2-column (chart + controls | metrics below)
Mobile (<768px): Stack (chart → controls → metrics)
```

**4.3 Progressive Enhancement**
- Works without JS (static diagram)
- Graceful degradation on old browsers
- Reduced motion mode respects prefers-reduced-motion

## Implementation Plan

### Week 1: Foundation
- Day 1-2: Extract state.js + reactivity
- Day 3-4: Modularize chart.js
- Day 5: Performance (debounce, RAF, partial updates)

### Week 2: UX Redesign
- Day 1-2: New visual hierarchy + layout
- Day 3: Progressive disclosure system
- Day 4-5: Chart improvements (auto-zoom, collision detection)

### Week 3: Features
- Day 1-2: Scenario system redesign
- Day 3: Comparison mode
- Day 4: Education features
- Day 5: Export/share

### Week 4: Polish + Mobile
- Day 1-2: Touch optimization
- Day 3: Responsive breakpoints
- Day 4: Testing + bug fixes
- Day 5: iOS app update

### Week 5: Native Apps
- Day 1-3: iOS app with new design
- Day 4-5: Android app with new design

## Key Design Decisions

### Decision 1: Modular Architecture
**Choice**: Extract separate modules
**Why**: Maintainability, testability, performance isolation
**Trade-off**: More files, but each < 500 lines

### Decision 2: Reactive State
**Choice**: Observer pattern for state changes
**Why**: Components auto-update, no manual DOM sync
**Trade-off**: Small learning curve, but cleaner code

### Decision 3: Scenario-First UX
**Choice**: Scenarios prominent, not buried
**Why**: Students want "show me tax+subsidy", not build from scratch
**Trade-off**: More screen space for scenarios, less for controls

### Decision 4: Auto-Zoom Chart
**Choice**: Dynamic axis ranges based on data
**Why**: Less cramped, better use of space
**Trade-off**: Axis scale changes, but improves readability

### Decision 5: Debounced Updates
**Choice**: 16ms debounce on sliders
**Why**: 60fps smooth interaction
**Trade-off**: Tiny lag, but imperceptible

## Success Metrics

### Performance
- First paint: < 1s
- Slider response: < 16ms
- Chart update: < 33ms (30fps minimum)
- Bundle size: < 100KB gzipped

### UX
- Task completion: Tax scenario in < 10 seconds
- Discoverability: 90%+ find scenarios without help
- Mobile usability: 4.5+ SUS score
- Accessibility: WCAG 2.1 AA compliant

### Code Quality
- Test coverage: > 80%
- Largest module: < 500 lines
- No circular dependencies
- ESLint clean

## Risks & Mitigation

**Risk 1**: Breaking existing functionality
**Mitigation**: Feature flag for new UI, A/B test

**Risk 2**: Performance regression
**Mitigation**: Benchmark before/after, lighthouse CI

**Risk 3**: iOS/Android parity delay
**Mitigation**: Shared design system, parallel development

**Risk 4**: User resistance to change
**Mitigation**: User testing, gradual rollout, feedback loop

## Next Steps

1. User approval of this plan
2. Set up feature branch
3. Begin Week 1: Foundation work
4. Daily progress updates
5. Mid-week review checkpoints
