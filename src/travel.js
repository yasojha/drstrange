import { houseOf } from './engine.js';

const rulers = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const DAY = 86400000;

export const travelTypes = [
  { id: 'foreign-travel', label: 'Foreign travel' },
  { id: 'long-distance-travel', label: 'Long-distance travel' },
  { id: 'domestic-travel', label: 'Domestic travel' }
];

export function travelEvidence(chart, muntha) {
  const ascendantLord = rulers[chart.ascSign];
  const planets = chart.planets.filter(planet => planet.name !== 'Rahu' && planet.name !== 'Ketu');
  return [3, 9, 12].map(house => {
    const houseLord = rulers[(chart.ascSign + house - 1) % 12];
    const lord = planets.find(planet => planet.name === houseLord);
    const evidence = [];
    for (const planet of planets) {
      if (planet.house === house) evidence.push(`${planet.name} in house ${house}`);
    }
    if (lord && lord.name !== ascendantLord && lord.house === 1) {
      evidence.push(`${houseLord}, ruler of house ${house}, in the ascendant house`);
    }
    // Annual Rahu can corroborate a foreign-travel theme. The solar-month
    // chart must still supply independent evidence under the ordinary rules.
    if (muntha !== undefined && house === 9 &&
        chart.planets.some(planet => planet.name === 'Rahu' && planet.house === house)) {
      evidence.push('Rahu in house 9 (supporting indicator)');
    }
    if (muntha !== undefined && houseOf(muntha, chart.ascendant) === house) {
      evidence.push(`Muntha in house ${house}`);
    }
    return { house, evidence };
  });
}

export function travelSignals(annual, monthly) {
  const active = (rows, house) => rows.some(row => row.house === house && row.evidence.length);
  const a9 = active(annual, 9), a12 = active(annual, 12);
  const m9 = active(monthly, 9), m12 = active(monthly, 12);
  const international = a12 && m12 && (a9 || m9);
  const nearby = active(monthly, 3);
  const classifications = {
    'foreign-travel': [international, a9 && m9, [9, 12],
      'Both returns show the 12th-house away-from-home theme along with the 9th-house long-journey theme. International travel is one possible reading; the chart cannot identify a border crossing.'],
    'long-distance-travel': [!international && (m9 || a9 && m12), a9 && m9, [9, 12],
      'The 9th-house long-journey theme can fit a trip within your country or abroad. The destination is undetermined.'],
    'domestic-travel': [nearby, active(annual, 3), [3],
      'The 3rd-house short-journey theme can fit local, regional or other domestic trips.']
  };
  return travelTypes.flatMap(({id, label}) => {
    const [eligible, strong, houses, detail] = classifications[id];
    if (!eligible) return [];
    const evidenceFrom = (rows, prefix) => rows.filter(row => houses.includes(row.house))
      .flatMap(row => row.evidence.map(item => `${prefix}: ${item}`));
    const evidence = [...evidenceFrom(annual, 'Annual'), ...evidenceFrom(monthly, 'Solar month')];
    return [{
      type: id, label, strength: strong ? 'Strong' : 'Mild', score: evidence.length,
      evidence, title: label + ' signal', detail
    }];
  });
}

function mergeAdjacentWindows(candidates) {
  const merged = [];
  for (const event of [...candidates].sort((a, b) => +a.start - +b.start)) {
    const previous = merged.at(-1);
    if (previous && +previous.end === +event.start && previous.strength === event.strength) {
      previous.end = event.end;
      previous.score = Math.max(previous.score, event.score);
      previous.evidence = [...new Set([...previous.evidence, ...event.evidence])];
    } else {
      merged.push({ ...event });
    }
  }
  return merged;
}

export function selectTravelWindows(candidates) {
  const years = Map.groupBy(candidates, event => `${event.era}-${event.solarYear}`);
  const selected = [];
  for (const events of years.values()) {
    const windows = [...Map.groupBy(events, event => event.type).values()].flatMap(mergeAdjacentWindows);
    const chosen = [];
    for (const strength of ['Strong', 'Mild']) {
      const ranked = windows.filter(event => event.strength === strength)
        .sort((a, b) => b.score - a.score || +a.start - +b.start);
      let count = 0;
      for (const event of ranked) {
        if (count === 2) break;
        if (chosen.some(other => (other.type === event.type && other.strength === strength) ||
          Math.abs(+other.start - +event.start) < 60 * DAY)) continue;
        chosen.push(event);
        count++;
      }
    }
    selected.push(...chosen);
  }
  return selected.sort((a, b) => +a.start - +b.start);
}
