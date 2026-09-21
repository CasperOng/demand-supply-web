# Market Motion redesign

Reading: an economics teaching tool for students and teachers, presented as a calm graphing calculator.

## Audit

The original page uses a dark navy shell, mint and coral accents, Manrope display type, monospaced labels, a promotional headline, and metric cards. The oversized introduction delays the actual task. Repeated all-caps captions, a status badge, and footer slogans add visual noise. Small control labels and widely separated results make it harder to teach from the diagram.

Keep the Market Motion wordmark, curve controls, selected-pair comparison, chart shading, economic model, reset behavior, and accessible keyboard interaction. Replace the presentation around them.

## Direction

Use native CSS and semantic HTML, keeping the existing Vite application. This is a subject-specific graphing interface, not an implementation of a commercial design system. Design variance 4, motion intensity 1, visual density 6. The diagram is the principal visual; photography and decorative animation do not serve the task.

- Canvas: #f5f6f7; surface: #ffffff; text: #252b33; secondary text: #626b76.
- Demand: #346cb0; supply: #9d4f38; deadweight loss: #826018. These colors encode economic meaning, not page decoration. Supply and loss were darkened after the contrast audit.
- Type: system sans-serif throughout; tabular numerals for changing values. Mathematical symbols use conventional italic styling only where needed.
- Layout: narrow curve editor on the left, large central diagram, aligned result rows on the right. At tablet sizes, results sit below the diagram. On phones, the diagram precedes compact controls and the results.
- Surfaces: a boundary around the plotting surface separates it from controls. Results are grouped by economic meaning without individual cards. Inputs and buttons use 5px corners.
- Theme: shared semantic tokens for light and system dark appearance. No light plot inside a dark page.

```text
wordmark                                    reset
Demand & supply
one instruction
curve editor | diagram and legend | market outcome
             | comparison note    | welfare / policy
assumptions and formulas disclosure
```

Review: A cosmetic recolor would retain the template. Remove the promotional hero and rebuild the hierarchy around the graph, controls, and calculations. Avoid replacing the old design with a cream-and-serif editorial template. Use plain labels and keep every displayed number tied to the simulation.
