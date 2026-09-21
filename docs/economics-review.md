# HKDSE economics review

Checked 21 September 2026 against the official EDB curriculum documents. This tool covers a subset of the compulsory demand/supply and efficiency topics; it is not a complete syllabus or an official HKEAA product.

## Official sources

- [EDB curriculum documents index](https://www.edb.gov.hk/en/curriculum-development/kla/pshe/curriculum-documents.html): identifies the 2015 documents as applicable to 2026/2027 HKDSE, and the 2025 updates as applicable from 2028.
- [2015 supplementary document](https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/1.Econ_supplementary_doc_Eng_20151130_clean.pdf): printed pp. 15–16 cover equilibrium and CS/PS; p. 19 covers unit tax/subsidy and incidence; p. 21 covers TSS, efficiency, and DWL.
- [2025 supplementary document](https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/Econ_supplementary_doc_Eng_with_updates_in_2025.pdf): printed pp. 15–16 cover CS/PS; pp. 17–18 cover arc elasticity; p. 19 covers tax/subsidy shares; p. 21 covers TSS and DWL.
- [2025 Curriculum and Assessment Guide](https://www.edb.gov.hk/attachment/en/curriculum-development/kla/pshe/Econ_C%26A_Guide_E_with_updates_in_2025.pdf): printed pp. 13–15 specify the relevant compulsory topics. Point elasticity is explicitly not required; arc elasticity is required. Numerical equilibrium using schedules remains part of the curriculum, so symbolic mode is a presentation choice, not a claim that numerical work is excluded from HKDSE.

The supplementary documents specify concepts and graphical skills, not this app's implementation. The formulas and polygon checks below are our implementation of the competitive market model.

## Definitions and accounting

Assume a homogeneous good, price-taking competition, no externalities, and allocation to the highest-valued buyers and lowest-cost sellers. D is marginal benefit/willingness to pay; S is marginal cost/minimum supply price. Producer surplus is revenue less variable opportunity cost, not profit after fixed cost.

- CS: area under D and above the buyer price, from zero to quantity traded.
- PS: area above the original S and below the price received by sellers (net of tax, inclusive of subsidy), from zero to quantity traded.
- Tax revenue: the rectangle (buyer price − seller price) × quantity traded. TSS = CS + PS + government revenue.
- Subsidy expenditure: the rectangle (seller price − buyer price) × quantity traded. TSS = CS + PS − government expenditure. CS and PS can overlap in a subsidy diagram; their union is not their sum and must not be presented as TSS.
- Net TSS is the signed area between D and the original S up to quantity traded. With a subsidy, the region beyond the efficient quantity where MC > MB must be subtracted.
- DWL is the loss relative to the no-policy equilibrium of the CURRENT selected curves, not the initial market. Tax DWL is foregone mutually beneficial trade; subsidy DWL is overproduction where MC > MB. A prohibitive tax loses all efficient surplus.
- Consumer tax burden: (buyer price − no-policy price) × traded quantity. Producer tax burden: (no-policy price − seller price) × traded quantity. Together these equal tax revenue; they are not the full losses in CS and PS.
- Consumer subsidy share: (no-policy price − buyer price) × traded quantity. Producer subsidy share: (seller price − no-policy price) × traded quantity. Together they equal expenditure. Changes in CS/PS are reported separately and include the gains on additional units.

Without externalities or other distortions, a positive unit tax or subsidy reduces TSS relative to the same curves without intervention. This is not a claim that all real-world taxes/subsidies are inefficient.

## Corrections and presentation

- Use exact piecewise polygons at the zero-cost supply kink; do not draw a triangle through the wrong intercept or below the axis.
- Solve equilibrium using that same piecewise supply function.
- Show government incidence rectangles and a dedicated TSS view. In subsidy component view use separate hatching for overlapping CS and PS; allow each to be isolated.
- Add the shifted supply curve S + t or S − s for a producer-side representation of policy. Original S remains the resource-cost curve.
- Use consistent comparison labels: starting E₀, current E₁, and E* for the efficient no-policy equilibrium of the currently selected curves when needed.
- Exam mode uses symbolic prices/quantities and qualitative changes. Numerical mode remains available. Curve rotation is a simulation control calibrated at a common reference point, not a claim that slope alone equals elasticity or that point elasticity is required for HKDSE.
- Do not label hypothetical reservation limits as actual prices when no trade occurs.

## Verification

Independent polygon-area tests compare CS, PS, government transfer, incidence, net TSS, and DWL against numerical integration and known textbook examples, including subsidy overlap, supply's zero floor, zero policy, no trade, and control extremes. Browser tests cover removal of active/inactive curves, retention of at least one curve of each kind, both diagram modes, and every area view.
