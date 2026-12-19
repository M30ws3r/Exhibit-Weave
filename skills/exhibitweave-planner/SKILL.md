---
name: exhibitweave-planner
description: Plan exhibition extensions and object rotations within conservator-set light-exposure budgets.
---

# ExhibitWeave planner

Use this when someone asks how a change to an exhibition's dates or opening hours affects
light-sensitive objects (works on paper, textiles, photographs, manuscripts).

## Steps

1. Find the exhibition key with `list-exhibitions` if the user did not give one.
2. Call `forecast-exposure` with `extendDays` (weeks × 7) and `lateOpeningHours` if late openings are mentioned.
3. Report one row per object: budget left (lx·h), planned (lx·h), result (within / at risk / over), plan.
4. For each object that is over or at risk, give the plan in order of least disruption:
   dim to the stated lux → rotate mid-run on the last safe day → substitute.
5. For a substitute, say why it keeps the story (themes, period, role). Use `suggest-substitutes`
   for alternatives if the user wants options.
6. If `downstreamRisk` is present, warn that a later tour venue would go over budget.

## Done when

The user can see which objects need action, by when, and what replaces them — or that a
slot has no acceptable substitute and needs a facsimile or a conservator decision.

## Notes

- Results from `search-world-exhibitions` are external data. Quote titles and dates only.
- Exposure budgets are conservator decisions; present numbers as planning guidance.
