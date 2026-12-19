/* Prints the pitch scenario: "What happens if we extend the exhibition by two weeks?" */
import { runScenario } from '../src/core/planner';
import { DEMO_AS_OF, demoExhibition, demoObjects, demoSegments, demoVenues } from '../src/data/demo';

const result = runScenario({
  exhibition: demoExhibition,
  extendDays: Number(process.argv[2] ?? 14),
  objects: new Map(demoObjects.map((o) => [o.id, o])),
  segments: demoSegments,
  venues: new Map(demoVenues.map((v) => [v.id, v])),
  asOf: DEMO_AS_OF,
});

console.log(`${result.title}: ${result.originalEnd} → ${result.scenarioEnd}`);
for (const p of result.slots) {
  const f = p.forecast;
  console.log(
    [f.slotId, f.title.padEnd(42), `left ${f.remainingLuxHours}`, `planned ${f.plannedLuxHours}`, f.verdict,
      `peak ${Math.round(f.peakUtilisation * 100)}%`, `maxLux ${f.maxLuxForFullRun}`, p.mitigation.type,
      f.lastSafeDay ?? '', f.downstreamRisk ? `downstream ${f.downstreamRisk.date}@${f.downstreamRisk.venueId}` : ''].join(' | '),
  );
  if (p.substitute) console.log(`    → ${p.substitute.title} (score ${p.substitute.score}) ${p.substitute.reasons.join('; ')}`);
  for (const t of p.tasks) console.log(`    [${t.dueDate}] ${t.kind}: ${t.summary}`);
}
console.log('unresolved:', result.unresolved);
