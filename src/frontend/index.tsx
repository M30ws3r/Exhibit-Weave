import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  Textfield,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { SourceAttribution } from './SourceAttribution';

/* UI Kit renders through Atlassian's own components (no raw HTML), so remote text cannot inject markup. */

type Verdict = 'OK' | 'AT_RISK' | 'BREACH';
interface Forecast {
  slotId: string; title: string; remainingLuxHours: number; plannedLuxHours: number;
  peakUtilisation: number; verdict: Verdict; lastSafeDay?: string; maxLuxForFullRun: number;
  downstreamRisk?: { date: string; venueId: string };
}
interface Plan {
  forecast: Forecast;
  mitigation: { type: 'none' | 'dim' | 'split' | 'substitute'; reason?: string; toLux?: number };
  substitute?: { title: string; score: number; reasons: string[] };
  tasks: { kind: string; summary: string; dueDate: string; needsApproval: boolean }[];
}
interface Scenario {
  title: string; asOf: string; originalEnd: string; scenarioEnd: string;
  counts: { ok: number; atRisk: number; breach: number }; slots: Plan[]; unresolved: string[];
}
interface SafeErr { error: { message: string; ref: string } }
interface WorldResult {
  available: boolean; source: string; note?: string; kind: 'exhibitions' | 'collections';
  attribution?: { text: string; href: string };
  items: { title: string; venue: string; start?: string; end?: string; dated?: string; status?: 'current' | 'upcoming' | 'past' }[];
}

/** Typed wrapper: resolvers return either the payload or a SafeErr. */
async function call<T>(name: string, payload?: Record<string, unknown>): Promise<T | SafeErr> {
  return (await invoke(name, payload)) as T | SafeErr;
}
const isErr = (x: unknown): x is SafeErr => typeof x === 'object' && x !== null && 'error' in x;
const fmt = (n: number) => n.toLocaleString('en-US');

const verdictLozenge: Record<Verdict, { appearance: 'success' | 'moved' | 'removed'; text: string }> = {
  OK: { appearance: 'success', text: 'Within budget' },
  AT_RISK: { appearance: 'moved', text: 'At risk' },
  BREACH: { appearance: 'removed', text: 'Over budget' },
};
const actionText: Record<Plan['mitigation']['type'], string> = {
  none: '—',
  dim: 'Dim light',
  split: 'Rotate mid-run',
  substitute: 'Substitute',
};

const card = xcss({
  backgroundColor: 'elevation.surface.raised',
  boxShadow: 'elevation.shadow.raised',
  borderRadius: 'border.radius.200',
  padding: 'space.300',
});
const stat = xcss({
  backgroundColor: 'color.background.neutral.subtle',
  borderRadius: 'border.radius.100',
  padding: 'space.200',
  minWidth: '160px',
});

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'danger' | 'warning' | 'success' }) {
  return (
    <Box xcss={stat}>
      <Stack space="space.050">
        <Text size="small" color="color.text.subtlest">{label}</Text>
        <Text size="large" weight="bold" color={tone === 'danger' ? 'color.text.danger' : tone === 'warning' ? 'color.text.warning' : tone === 'success' ? 'color.text.success' : 'color.text'}>
          {value}
        </Text>
      </Stack>
    </Box>
  );
}

function Planner() {
  const [exhibitions, setExhibitions] = useState<{ label: string; value: string }[]>([]);
  const [key, setKey] = useState<string>();
  const [extend, setExtend] = useState('14');
  const [late, setLate] = useState('0');
  const [result, setResult] = useState<Scenario>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [project, setProject] = useState('');
  const [created, setCreated] = useState<string[]>();

  useEffect(() => {
    call<{ exhibitions: { key: string; title: string }[] }>('listExhibitions').then((r) => {
      if (isErr(r)) return setError(`${r.error.message} (ref ${r.error.ref})`);
      const opts = r.exhibitions.map((e: { key: string; title: string }) => ({ label: e.title, value: e.key }));
      setExhibitions(opts);
      setKey(opts[0]?.value);
    });
  }, []);

  const run = async () => {
    if (!key) return;
    setBusy(true);
    setError(undefined);
    setCreated(undefined);
    const r = await call<Scenario>('scenario', { exhibitionKey: key, extendDays: extend, lateOpeningHours: late });
    setBusy(false);
    if (isErr(r)) return setError(`${r.error.message} (ref ${r.error.ref})`);
    setResult(r);
  };

  const createJiraTasks = async () => {
    if (!key) return;
    setBusy(true);
    const r = await call<{ created: string[] }>('createTasks', { exhibitionKey: key, extendDays: extend, projectKey: project.trim().toUpperCase() });
    setBusy(false);
    if (isErr(r)) return setError(`${r.error.message} (ref ${r.error.ref})`);
    setCreated(r.created);
  };

  const head = {
    cells: ['Slot', 'Object', 'Budget left (lx·h)', 'Planned (lx·h)', 'Peak use', 'Result', 'Plan'].map((c) => ({ key: c, content: c })),
  };
  const rows = (result?.slots ?? []).map((p) => ({
    key: p.forecast.slotId,
    cells: [
      { key: 's', content: p.forecast.slotId },
      { key: 'o', content: p.forecast.title },
      { key: 'r', content: fmt(p.forecast.remainingLuxHours) },
      { key: 'p', content: fmt(p.forecast.plannedLuxHours) },
      { key: 'u', content: `${Math.round(p.forecast.peakUtilisation * 100)}%` },
      { key: 'v', content: <Lozenge appearance={verdictLozenge[p.forecast.verdict].appearance} isBold>{verdictLozenge[p.forecast.verdict].text}</Lozenge> },
      { key: 'a', content: actionText[p.mitigation.type] },
    ],
  }));
  const tasks = result?.slots.flatMap((p) => p.tasks) ?? [];

  return (
    <Stack space="space.300">
      <Box xcss={card}>
        <Stack space="space.200">
          <Heading size="small">Scenario</Heading>
          <Inline space="space.200" alignBlock="end" shouldWrap>
            <Box xcss={xcss({ minWidth: '320px' })}>
              <Label labelFor="ex">Exhibition</Label>
              <Select inputId="ex" options={exhibitions} value={exhibitions.find((o) => o.value === key)} onChange={(o: { value: string }) => setKey(o.value)} />
            </Box>
            <Box>
              <Label labelFor="ext">Extend by (days)</Label>
              <Textfield id="ext" type="number" value={extend} onChange={(e) => setExtend(e.target.value)} />
            </Box>
            <Box>
              <Label labelFor="late">Late opening (+h/day)</Label>
              <Textfield id="late" type="number" value={late} onChange={(e) => setLate(e.target.value)} />
            </Box>
            <Button appearance="primary" onClick={run} isDisabled={!key || busy}>Run forecast</Button>
          </Inline>
        </Stack>
      </Box>

      {busy && <Spinner label="Calculating" />}
      {error && <SectionMessage appearance="error" title="Could not complete">{error}</SectionMessage>}

      {result && (
        <Stack space="space.300">
          <Inline space="space.200" shouldWrap>
            <Stat label="Run" value={`${result.originalEnd} → ${result.scenarioEnd}`} />
            <Stat label="Within budget" value={String(result.counts.ok)} tone="success" />
            <Stat label="At risk" value={String(result.counts.atRisk)} tone="warning" />
            <Stat label="Over budget" value={String(result.counts.breach)} tone="danger" />
          </Inline>

          <Box xcss={card}>
            <DynamicTable head={head} rows={rows} />
          </Box>

          {result.slots.filter((p) => p.mitigation.type !== 'none').map((p) => (
            <SectionMessage key={p.forecast.slotId} appearance={p.forecast.verdict === 'BREACH' ? 'warning' : 'information'} title={`${p.forecast.slotId} · ${p.forecast.title}`}>
              <Stack space="space.100">
                <Text>{p.mitigation.reason}</Text>
                {p.forecast.downstreamRisk && <Text>Later tour leg at risk from {p.forecast.downstreamRisk.date} ({p.forecast.downstreamRisk.venueId}).</Text>}
                {p.substitute ? (
                  <Text>
                    Suggested substitute: <Text as="strong">{p.substitute.title}</Text> (fit {p.substitute.score}/100) — {p.substitute.reasons.join(' · ')}
                  </Text>
                ) : (
                  p.mitigation.type !== 'dim' && <Text>No substitute passes every constraint — consider a facsimile or closing the slot.</Text>
                )}
              </Stack>
            </SectionMessage>
          ))}

          {tasks.length > 0 && (
            <Box xcss={card}>
              <Stack space="space.200">
                <Heading size="small">Rotation work plan</Heading>
                <DynamicTable
                  head={{ cells: ['Due', 'Task', 'Approval'].map((c) => ({ key: c, content: c })) }}
                  rows={tasks.map((t, i) => ({
                    key: String(i),
                    cells: [
                      { key: 'd', content: t.dueDate },
                      { key: 't', content: t.summary },
                      { key: 'a', content: t.needsApproval ? <Lozenge appearance="new">Conservator</Lozenge> : '' },
                    ],
                  }))}
                />
                <Inline space="space.200" alignBlock="end">
                  <Box>
                    <Label labelFor="proj">Jira project key</Label>
                    <Textfield id="proj" value={project} placeholder="e.g. EXH" onChange={(e) => setProject(e.target.value)} />
                  </Box>
                  <Button onClick={createJiraTasks} isDisabled={!project || busy}>Create Jira tasks</Button>
                </Inline>
                {created && <SectionMessage appearance="success" title="Created">{created.join(', ')}</SectionMessage>}
              </Stack>
            </Box>
          )}
        </Stack>
      )}
    </Stack>
  );
}

function World() {
  const countries = [
    { label: 'United States', value: 'US' },
    { label: 'France (Paris)', value: 'FR' },
    { label: 'Korea', value: 'KR' },
    { label: 'Japan (Tokyo collections)', value: 'JP' },
    { label: 'Italy (collections)', value: 'IT' },
    { label: 'Germany (museum collections)', value: 'DE' },
    { label: 'China', value: 'CN' },
  ];
  const [country, setCountry] = useState('US');
  const [q, setQ] = useState('');
  const [res, setRes] = useState<WorldResult>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    setError(undefined);
    const r = await call<WorldResult>('searchWorld', { country, query: q });
    setBusy(false);
    if (isErr(r)) return setError(`${r.error.message} (ref ${r.error.ref})`);
    setRes(r);
  };

  return (
    <Stack space="space.300">
      <Box xcss={card}>
        <Inline space="space.200" alignBlock="end" shouldWrap>
          <Box xcss={xcss({ minWidth: '220px' })}>
            <Label labelFor="c">Country</Label>
            <Select inputId="c" options={countries} value={countries.find((c) => c.value === country)} onChange={(o: { value: string }) => setCountry(o.value)} />
          </Box>
          <Box>
            <Label labelFor="q">Keyword</Label>
            <Textfield id="q" value={q} placeholder="watercolour, textile…" onChange={(e) => setQ(e.target.value)} />
          </Box>
          <Button appearance="primary" onClick={search} isDisabled={busy}>Search live</Button>
        </Inline>
      </Box>
      {busy && <Spinner label="Searching" />}
      {error && <SectionMessage appearance="error" title="Search failed">{error}</SectionMessage>}
      {res && !res.available && <SectionMessage appearance="information" title={res.source}>{res.note ?? ''}</SectionMessage>}
      {res?.available && (
        <Box xcss={card}>
          <Stack space="space.150">
            <Inline space="space.100" alignBlock="center">
              <Text size="small" color="color.text.subtlest">Source: {res.source}</Text>
              <Lozenge>External data</Lozenge>
              <Lozenge appearance={res.kind === 'collections' ? 'new' : 'inprogress'}>{res.kind === 'collections' ? 'Collection works' : 'Exhibition schedule'}</Lozenge>
            </Inline>
            {res.note && <Text size="small" color="color.text.subtle">{res.note}</Text>}
            <SourceAttribution attribution={res.attribution} />
            <DynamicTable
              head={{
                cells: (res.kind === 'collections' ? ['Work', 'Held by', 'Date', '', ''] : ['Exhibition', 'Venue', 'From', 'To', 'Status']).map((c, i) => ({ key: String(i), content: c })),
              }}
              rows={res.items.map((it, i) => ({
                key: String(i),
                cells: [
                  { key: 't', content: it.title },
                  { key: 'v', content: it.venue },
                  { key: 's', content: (res.kind === 'collections' ? it.dated : it.start) ?? '—' },
                  { key: 'e', content: res.kind === 'collections' ? '' : it.end ?? '—' },
                  {
                    key: 'st',
                    content:
                      it.status === 'current' ? <Lozenge appearance="success">Now on</Lozenge>
                      : it.status === 'upcoming' ? <Lozenge appearance="inprogress">Upcoming</Lozenge>
                      : it.status === 'past' ? <Lozenge>Past</Lozenge>
                      : '',
                  },
                ],
              }))}
              emptyView={<Text>No results matched.</Text>}
            />
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

function App() {
  return (
    <Stack space="space.300">
      <Stack space="space.050">
        <Heading size="large">ExhibitWeave</Heading>
        <Text color="color.text.subtle">Protect the collection without losing the story.</Text>
      </Stack>
      <Tabs id="ew-tabs">
        <TabList>
          <Tab>Exposure planner</Tab>
          <Tab>Exhibitions worldwide</Tab>
        </TabList>
        <TabPanel>
          <Box xcss={xcss({ paddingBlock: 'space.300', width: '100%' })}><Planner /></Box>
        </TabPanel>
        <TabPanel>
          <Box xcss={xcss({ paddingBlock: 'space.300', width: '100%' })}><World /></Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
