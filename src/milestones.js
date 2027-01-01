import { houseOf } from './engine.js';
import { tajikaAspects } from './forecast.js';
import { kpTimingCheck } from './kp.js';
import { eligibleAge } from './life-horizons.js';
import { isHighSignal, signalLevel } from './calendar-signals.js';

// Modern calendar themes based on traditional Tājika house topics.
// Require return-chart agreement and an event-specific secondary signal.
const rules = [
  {
    id: 'early-learning', label: 'Early learning', primary: [5], secondary: [3,4],
    significators: ['Mercury','Jupiter','Moon'], title: 'Exploration and learning themes',
    detail: 'Traditional chart themes highlight play, curiosity and learning opportunities; this does not predict developmental milestones.',
    check: 'Look for a notable change in learning activities or experiences, not a medical or developmental assessment.'
  },
  {
    id: 'family-support', label: 'Family environment', primary: [4], secondary: [2,11],
    significators: ['Moon','Jupiter','Venus'], title: 'Home and family support themes',
    detail: 'The chart highlights the child’s home environment and supportive family routines.',
    check: 'Look for a meaningful change in family activities or home routines.'
  },
  {
    id: 'retirement-transition', label: 'Later-life transition', primary: [4,9], secondary: [11,12],
    significators: ['Jupiter','Saturn'], title: 'Changing priorities and daily life',
    detail: 'Traditional chart themes emphasize home, reflection and evolving commitments, not a predicted retirement date.',
    check: 'Look for a meaningful change in priorities, responsibilities or lifestyle.'
  },
  {
    id: 'home-property', label: 'Home or property milestone',
    primary: [4], secondary: [2, 11], significators: ['Venus', 'Jupiter', 'Mars'],
    title: 'A committed home or property change',
    detail: 'A window for buying property, taking possession, or moving into a new long-term home.',
    check: 'Count a completed property purchase, possession, or moving into a new main home. Browsing listings, renovation plans and temporary stays do not count.'
  },
  {
    id: 'recognition', label: 'Recognition',
    primary: [10], secondary: [11], significators: ['Sun', 'Jupiter'],
    title: 'Visible recognition for an achievement',
    detail: 'A window for an award, formal distinction, or a public invitation that recognizes an achievement.',
    check: 'Count an official award, a published distinction, or being selected to speak or present because of your work. Routine praise, pay rises and self-published announcements do not count.'
  },
  {
    id: 'education', label: 'Education milestone',
    primary: [5, 9], secondary: [11], significators: ['Mercury', 'Jupiter'],
    title: 'A formal education milestone',
    detail: 'A window for a school admission, graduation, or a substantial qualification.',
    check: 'Count the date you received a formal admission offer, graduated, or earned a substantial credential. Routine study and ordinary course attendance do not count.'
  },
  {
    id: 'vehicle-gain', label: 'Vehicle gain',
    primary: [4], secondary: [11], significators: ['Venus'],
    title: 'A vehicle acquisition window',
    detail: 'The charts highlight transport, comfort and acquisition.',
    check: 'Count taking possession of a vehicle you bought, leased or received for regular use. A test drive or temporary rental does not count.'
  },
  {
    id: 'happiness-gain', label: 'Happiness gain',
    primary: [4, 5], secondary: [11], significators: ['Moon', 'Venus', 'Jupiter'],
    title: 'More room for joy and contentment',
    detail: 'The charts highlight enjoyment, comfort and time with people you care about.',
    check: 'For a past window, look for a meaningful celebration or a noticeable improvement in your day-to-day sense of contentment.'
  },
  {
    id: 'health-strain', label: 'Rest and routine pressure', kind: 'watch',
    primary: [1, 6], secondary: [12], significators: ['Mars', 'Saturn'],
    title: 'Less room for rest in the daily routine',
    detail: 'The charts highlight pressure on time for rest and daily routines.',
    check: 'Look for a sustained schedule change that reduced time for rest or disrupted a regular routine. A single late night does not count.'
  },
  {
    id: 'financial-pressure', label: 'Financial pressure', kind: 'watch',
    primary: [2, 11], secondary: [8, 12], significators: ['Mars', 'Saturn'],
    title: 'Unexpected costs or income pressure',
    detail: 'The charts highlight a tension between resources and obligations. Treat this as a reflection prompt before reviewing real figures.',
    check: 'For a past window, count a material unplanned expense or loss of income. Routine bills and planned purchases do not count.'
  },
  {
    id: 'plan-setback', label: 'Plan setback', kind: 'watch',
    primary: [3, 10], secondary: [8, 12], significators: ['Mars', 'Saturn'],
    title: 'A setback to an important plan',
    detail: 'The charts highlight friction around taking action or finishing a commitment.',
    check: 'For a past window, count a major cancellation, a missed deadline with consequences, or a significant delay. Routine rescheduling does not count.'
  },
  {
    id: 'workload-pressure', label: 'Workload pressure', kind: 'watch',
    primary: [6, 10], secondary: [8, 12], significators: ['Mars', 'Saturn'],
    title: 'Work responsibilities may strain capacity',
    detail: 'The return charts highlight friction around workload or delivery responsibilities.',
    check: 'Count a sustained increase in workload or a reprioritization with a clear consequence. A routine busy day does not count.'
  },
  {
    id: 'agreement-delay', label: 'Agreement delay', kind: 'watch',
    primary: [7], secondary: [8, 12], significators: ['Mars', 'Saturn'],
    title: 'A formal agreement may take longer to settle',
    detail: 'The return charts highlight friction around negotiations or shared commitments.',
    check: 'Count a material delay or renegotiation of an agreement you expected to close. Ordinary back-and-forth does not count.'
  },
  {
    id: 'relocation', label: 'Relocation',
    primary: [4], secondary: [3, 9, 12], significators: ['Moon', 'Mercury', 'Jupiter'],
    links: [[4, 3], [4, 9], [4, 12]],
    title: 'Establishing a new main residence',
    detail: 'The chart rules connect home with movement away from a familiar place.',
    check: 'Count moving your main residence to a different city or country. Use the move-in date.'
  },
  {
    id: 'promotion', label: 'Promotion',
    primary: [10], secondary: [6, 11], significators: ['Sun', 'Jupiter', 'Saturn'],
    links: [[10, 6]],
    title: 'A formal step up in responsibility',
    detail: 'The chart rules connect career authority with the duties of an existing role.',
    check: 'Count a formal promotion, leadership appointment, or substantial expansion of authority with your existing employer. Use the effective date.'
  },
  {
    id: 'major-contract', label: 'Major contract',
    primary: [7], secondary: [10, 11], significators: ['Mercury', 'Jupiter', 'Venus'],
    links: [[7, 10], [7, 11]],
    title: 'A substantial deal or business partnership',
    detail: 'The chart rules connect formal agreements with professional activity or gains.',
    check: 'Count a substantial client contract, tender award, or formal business partnership. Use the signing or award date.'
  }
];

const rulers = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];

export function milestoneEvidence(chart, muntha, topic) {
  const planets = chart.planets.filter(planet => planet.name !== 'Rahu' && planet.name !== 'Ketu');
  const aspects = tajikaAspects(chart);
  const munthaHouse = muntha === undefined ? null : houseOf(muntha, chart.ascendant);
  const rulerOf = house => rulers[(chart.ascSign + house - 1) % 12];
  return Object.fromEntries(rules.filter(rule=>!topic||rule.id===topic).map(rule => {
    const core = [], corroboration = [];
    if (rule.kind === 'watch') {
      for (const house of rule.primary) {
        const ruler = rulerOf(house);
        for (const planet of planets) {
          if (planet.house === house && rule.significators.includes(planet.name)) {
            core.push(`${planet.name} in house ${house}`);
          }
        }
        for (const {a, b, kind, angle} of aspects) {
          if (kind !== 'hard' || ![0,90,180].includes(angle)) continue;
          const partner = a === ruler ? b : b === ruler ? a : null;
          if (rule.significators.includes(partner)) {
            core.push(`Challenging aspect between ${a} and ${b} involves the ruler of house ${house}`);
          }
        }
      }
      for (const planet of planets) {
        if (rule.secondary.includes(planet.house) && rule.significators.includes(planet.name)) {
          corroboration.push(`${planet.name} in house ${planet.house}`);
        }
      }
      if (rule.secondary.includes(munthaHouse)) corroboration.push(`Muntha in house ${munthaHouse}`);
      return [rule.id, { core: [...new Set(core)], corroboration }];
    }
    // Foundational study in the annual fourth house still needs a fifth- or
    // ninth-house signal in the solar month for a formal milestone.
    if (rule.id === 'education' && muntha !== undefined) {
      for (const planet of planets) {
        if (planet.house === 4 && rule.significators.includes(planet.name)) {
          core.push(`${planet.name} in house 4 supports foundational study`);
        }
      }
    }
    for (const house of rule.primary) {
      const ruler = rulerOf(house);
      for (const planet of planets) {
        if (planet.house === house && rule.significators.includes(planet.name)) {
          core.push(`${planet.name} in house ${house}`);
        }
        else if (planet.name === ruler && [house, 11].includes(planet.house)) {
          core.push(`${ruler}, ruler of house ${house}, in house ${planet.house}`);
        }
      }
      if (house === munthaHouse && house !== 4) core.push(`Muntha in house ${house}`);
      for (const {a, b, kind} of aspects) {
        if (kind === 'friendly' && ((a === ruler && rule.significators.includes(b)) ||
            (b === ruler && rule.significators.includes(a)))) {
          core.push(`Friendly aspect between ${a} and ${b} supports the ruler of house ${house}`);
        }
      }
    }
    for (const planet of planets) {
      if (rule.secondary.includes(planet.house) &&
          (rule.significators.includes(planet.name) || ['Jupiter','Venus'].includes(planet.name))) {
        corroboration.push(`${planet.name} in house ${planet.house}`);
      }
    }
    if (rule.secondary.includes(munthaHouse)) corroboration.push(`Muntha in house ${munthaHouse}`);
    const links = rule.links?.flatMap(([first, second]) => {
      const firstRuler = rulerOf(first), secondRuler = rulerOf(second);
      const evidence = planets.flatMap(planet => {
        if (planet.name === firstRuler && planet.house === second) return [`${firstRuler}, ruler of house ${first}, in house ${second}`];
        if (planet.name === secondRuler && planet.house === first) return [`${secondRuler}, ruler of house ${second}, in house ${first}`];
        return [];
      });
      if (aspects.some(({a,b,kind}) => kind === 'friendly' && [a,b].includes(firstRuler) && [a,b].includes(secondRuler) && firstRuler !== secondRuler)) {
        evidence.push(`Friendly aspect between the rulers of houses ${first} and ${second}`);
      }
      return evidence.length ? [{ house: second, evidence }] : [];
    });
    return [rule.id, { core: [...new Set(core)], corroboration, links }];
  }));
}

export function milestoneCandidates({ natal, annual, monthly, age, start, end, solarYear, solarMonth, era, ageEligible=eligibleAge }, topic) {
  return rules.flatMap(rule => {
    if ((topic && rule.id !== topic) || !ageEligible(rule.id,age)) return [];
    const a = annual[rule.id], m = monthly[rule.id];
    const annualLinks = a.links ?? [], monthlyLinks = m.links ?? [];
    if (!(a.core.length || annualLinks.length) || !(m.core.length || monthlyLinks.length)) return [];
    if (rule.links && !annualLinks.length && !monthlyLinks.length) return [];
    const kp = kpTimingCheck(natal, rule.id, new Date((+start + +end) / 2));
    const secondaryCount = a.corroboration.length + m.corroboration.length;
    if (!rule.links && !secondaryCount && kp.support < 2) return [];
    const corroboratedInBoth = a.corroboration.length > 0 && m.corroboration.length > 0;
    const strong = corroboratedInBoth || kp.support === 2 || Boolean(kp.support && secondaryCount);
    const linkHouses = annualLinks.filter(link => monthlyLinks.some(month => month.house === link.house)).map(link => link.house);
    const level = rule.links ? signalLevel(linkHouses.length > 0, kp) : undefined;
    const evidenceFor = ({core,corroboration}, links) => [...new Set([...links.flatMap(link => link.evidence), ...core, ...corroboration])];
    const evidence = [
      ...evidenceFor(a, annualLinks).map(item => `Annual: ${item}`),
      ...evidenceFor(m, monthlyLinks).map(item => `Solar month: ${item}`)
    ];
    return [{
      id: `milestone-${rule.id}-${solarYear}-${solarMonth}`,
      type: rule.id, calendarCategory:'other', label: rule.label, title: rule.title, detail: rule.detail, check: rule.check,
      start, end, age, era, solarYear, kp, evidence, kind: rule.kind ?? 'good',
      ...(level ? { signalLevel: level, linkHouses } : {}),
      strength: level ?? (strong ? 'Strong' : 'Mild'),
      score: Math.min(a.core.length, 3) + 2 * Math.min(m.core.length, 3) +
        Math.min(secondaryCount, 2) + kp.support
    }];
  });
}

export function selectMilestones(candidates) {
  const groups = {};
  for (const {id,links} of rules) {
    const windows = [];
    for (const era of ['past', 'future']) {
      const ranked = candidates.filter(event => event.type === id && event.era === era)
        .sort((a, b) => Number(b.strength === 'Super Strong') - Number(a.strength === 'Super Strong') ||
          Number(isHighSignal(b.strength)) - Number(isHighSignal(a.strength)) ||
          b.score - a.score || +a.start - +b.start);
      const years = new Set();
      const weakerYears = new Set();
      for (const event of ranked) {
        const weaker = links && !isHighSignal(event.strength);
        const usedYears = weaker ? weakerYears : years;
        if (usedYears.size === (weaker ? 2 : 3) || usedYears.has(event.solarYear)) continue;
        windows.push(event);
        usedYears.add(event.solarYear);
      }
    }
    groups[id] = windows.sort((a, b) => +a.start - +b.start);
  }
  return groups;
}
