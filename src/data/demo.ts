import type { CollectionObject, Exhibition, ExposureSegment, Venue } from '../core/types';

/**
 * Fictional demo data. All institutions, objects and people are invented.
 * Budgets are set so the "extend by two weeks" question reproduces the pitch table:
 *   19th-c. watercolour  12,000 left / 15,000 planned → BREACH
 *   Modern textile       20,000 left / 16,000 planned → OK
 *   Old manuscript        8,000 left /  9,500 planned → BREACH
 */
export const DEMO_AS_OF = '2027-01-11';

export const demoVenues: Venue[] = [
  {
    id: 'seoul-main',
    name: 'Hanbit Museum of Material Culture (Seoul, fictional)',
    country: 'KR',
    timeZone: 'Asia/Seoul',
    weeklyHours: [7, 0, 7, 7, 7, 7, 7], // closed Mondays
    extraLitHoursPerDay: 0.5,
    closures: [],
    specialEvents: [],
  },
  {
    id: 'paris-annex',
    name: 'Galerie Lumière (Paris, fictional)',
    country: 'FR',
    timeZone: 'Europe/Paris',
    weeklyHours: [8, 8, 0, 8, 8, 8, 8], // closed Tuesdays
    extraLitHoursPerDay: 0.5,
    closures: [],
    specialEvents: [],
  },
  {
    id: 'kyoto-partner',
    name: 'Kamo River Art House (Kyoto, fictional)',
    country: 'JP',
    timeZone: 'Asia/Tokyo',
    weeklyHours: [7, 0, 7, 7, 7, 7, 7],
    extraLitHoursPerDay: 0.5,
    closures: [],
    specialEvents: [],
  },
];

const base = {
  status: 'available' as const,
  minViewingLux: 50,
  budget: { windowDays: 365, limitLuxHours: 15_000 },
};

export const demoObjects: CollectionObject[] = [
  { ...base, id: 'OBJ-WC-1871', title: 'Harbour at Dusk, watercolour (1871)', medium: 'watercolor', sensitivity: 'high', yearFrom: 1871, yearTo: 1871, themes: ['port cities', 'trade', 'modernisation'], roles: ['anchor'], dims: { w: 48, h: 36, d: 3 }, status: 'on_display', budget: { windowDays: 365, limitLuxHours: 15_000 } },
  { ...base, id: 'OBJ-TX-1925', title: 'Machine-woven silk panel (1925)', medium: 'textile', sensitivity: 'high', yearFrom: 1920, yearTo: 1930, themes: ['industry', 'trade', 'everyday life'], roles: ['context'], dims: { w: 90, h: 120, d: 2 }, status: 'on_display', budget: { windowDays: 365, limitLuxHours: 30_000 } },
  { ...base, id: 'OBJ-MS-1789', title: 'Merchant guild ledger (1789)', medium: 'manuscript', sensitivity: 'high', yearFrom: 1785, yearTo: 1795, themes: ['trade', 'guilds', 'record keeping'], roles: ['evidence'], dims: { w: 30, h: 40, d: 6 }, status: 'on_display', minViewingLux: 30, budget: { windowDays: 365, limitLuxHours: 12_000 } },
  // Substitute pool
  { ...base, id: 'OBJ-WC-1868', title: 'Customs House Pier, watercolour (1868)', medium: 'watercolor', sensitivity: 'high', yearFrom: 1866, yearTo: 1870, themes: ['port cities', 'trade'], roles: ['anchor', 'context'], dims: { w: 44, h: 32, d: 3 } },
  { ...base, id: 'OBJ-PR-1880', title: 'Steamship timetable print (1880)', medium: 'print', sensitivity: 'medium', yearFrom: 1878, yearTo: 1882, themes: ['modernisation', 'trade'], roles: ['context'], dims: { w: 40, h: 55, d: 2 }, budget: { windowDays: 365, limitLuxHours: 150_000 } },
  { ...base, id: 'OBJ-DR-1950', title: 'Department store poster sketch (1950)', medium: 'drawing', sensitivity: 'high', yearFrom: 1950, yearTo: 1950, themes: ['consumer culture'], roles: ['anchor'], dims: { w: 45, h: 60, d: 2 } },
  { ...base, id: 'OBJ-MS-1792', title: 'Ship manifest, bound (1792)', medium: 'manuscript', sensitivity: 'high', yearFrom: 1790, yearTo: 1794, themes: ['trade', 'record keeping', 'port cities'], roles: ['evidence'], dims: { w: 28, h: 38, d: 5 }, minViewingLux: 30 },
  { ...base, id: 'OBJ-MS-1801', title: 'Guild membership roll (1801)', medium: 'document', sensitivity: 'high', yearFrom: 1799, yearTo: 1803, themes: ['guilds'], roles: ['evidence'], dims: { w: 35, h: 45, d: 4 }, status: 'resting' },
  { ...base, id: 'OBJ-TX-1930', title: 'Printed cotton sample book (1930)', medium: 'textile', sensitivity: 'high', yearFrom: 1928, yearTo: 1932, themes: ['industry', 'everyday life'], roles: ['context'], dims: { w: 60, h: 40, d: 8 } },
];

/**
 * Exposure history (last 12 months). Lux-hour totals were chosen so that,
 * at DEMO_AS_OF, remaining budgets match the pitch table.
 */
export const demoSegments: ExposureSegment[] = [
  // Watercolour: one earlier display at the Paris annex → 3,000 lx·h used.
  { objectId: 'OBJ-WC-1871', venueId: 'paris-annex', start: '2026-03-02', end: '2026-03-09', lux: 50, kind: 'history', damageFactor: 1 },
  // Textile: summer display at higher light → ~10,000 lx·h used.
  { objectId: 'OBJ-TX-1925', venueId: 'seoul-main', start: '2026-06-02', end: '2026-06-16', lux: 100, kind: 'history' },
  // Ledger: earlier display → ~3,800 lx·h used (ages out of the window by May 2027).
  { objectId: 'OBJ-MS-1789', venueId: 'seoul-main', start: '2026-05-05', end: '2026-05-16', lux: 50, kind: 'history' },
  // Ledger is also committed to a Kyoto tour leg later in 2027 (downstream risk).
  { objectId: 'OBJ-MS-1789', venueId: 'kyoto-partner', start: '2027-05-04', end: '2027-05-16', lux: 50, kind: 'planned', exhibitionKey: 'KYOTO-TRADE-2027' },
  // Substitute pool histories
  { objectId: 'OBJ-WC-1868', venueId: 'seoul-main', start: '2026-02-03', end: '2026-02-10', lux: 50, kind: 'history' },
  { objectId: 'OBJ-MS-1792', venueId: 'seoul-main', start: '2026-01-13', end: '2026-01-18', lux: 50, kind: 'history' },
];

export const demoExhibition: Exhibition = {
  key: 'PORTS-1780-1930',
  title: 'Ports & Ledgers: Trade Cities 1780–1930',
  venueId: 'seoul-main',
  start: '2027-01-12',
  end: '2027-02-12',
  ordering: 'chronological',
  slots: [
    { slotId: 'S1', order: 1, objectId: 'OBJ-MS-1789', lux: 30, themes: ['trade', 'record keeping'], role: 'evidence', caseDims: { w: 40, h: 50, d: 10 } },
    { slotId: 'S2', order: 2, objectId: 'OBJ-WC-1871', lux: 50, themes: ['port cities', 'trade'], role: 'anchor', caseDims: { w: 55, h: 45, d: 6 } },
    { slotId: 'S3', order: 3, objectId: 'OBJ-TX-1925', lux: 55, themes: ['industry', 'trade'], role: 'context', caseDims: { w: 100, h: 130, d: 10 } },
  ],
};
