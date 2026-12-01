# Casa Bombora Sales Admin — TODO / Roadmap

A living document for the sales proposal tool at the repo root (admin editor + public `/p` proposals). Update it after each new feature ships.

## Deferred — payments ↔ phases alignment

Context: the payment timeline chart and the phases Gantt share the same month axis but model different things — payments are **contract milestones**, phases are **work streams**. They're deliberately loosely coupled. Level 1 (visual overlay) shipped: phase ribbon on the payment chart, active phases in every month's tooltip, pre-payment phase bands.

Revisit these after ~1 week of real usage. Signal that Level 2 is needed: finding yourself manually re-aligning one-off costs after dragging phases. Level 3 is documented for completeness but was deliberately rejected.

### Level 2 — phase-anchored costs (viable next step)

Extend the `dependsOn` idea to money: one-off costs (`extraCosts[]`) get an optional anchor — e.g. "at start of phase X" — instead of a hardcoded month. Notary/legal fees anchored to *Land & Legal*, interior spend anchored to *Interior & FF&E*. Drag a phase → the anchored cost follows automatically.

- Data model: `extraCosts[].phaseId?: string` + anchor mode (`month` | `phaseStart`), sanitized + cleaned up on phase delete like `dependsOn`
- UI: dropdown on the extra-cost editor mirroring the phase "Depends on" select
- Keep hardcoded months for costs that genuinely aren't phase-triggered (e.g. tax/registration due on a fixed date)
- Open question: extend to `landPlan`/`buildPlan` installments too, or keep those month-only?

### Level 3 — fully derived payments (rejected for now)

Each phase owns a cost → drag a phase, its payment schedule moves automatically. Rejected because contract milestones don't map 1:1 to phases (a 50% land-signing payment is a legal trigger, not "the Land phase's cost"), and it would remove the flexible per-month plan editing — every deal's terms differ. Would only revisit if the plan↔phase drift turns out to be a constant maintenance burden rather than a feature.
