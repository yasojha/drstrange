import {NAKSHATRAS, SIGNS, wrap} from './engine.js';

// Mantreswara, Phaladipika 9.1–13. Only explicit, non-medical appearance cues are recorded.
const risingCues = {
 Aries: {eyes:'Rounded eyes', shape:{eyeHeight:9}},
 Taurus: {face:'Broad face', shape:{faceWidth:98}},
 Gemini: {face:'A high nose bridge', detail:'The rising-sign verse also mentions curly hair.', shape:{noseHeight:22}},
 Cancer: {build:'A fuller neck', shape:{neckWidth:35}},
 Leo: {face:'Broad face', shape:{faceWidth:98}},
 Virgo: {build:'Sloping shoulders', shape:{shoulders:157, shoulderSlope:52}},
 Libra: {build:'A tall, slender outline', shape:{shoulders:133, torso:137}},
 Scorpio: {eyes:'Wide eyes', build:'A broad chest', shape:{eyeWidth:22, shoulders:184}},
 Sagittarius: {face:'Long face', shape:{faceWidth:74, faceHeight:112}},
 Capricorn: {build:'A slimmer lower frame', shape:{hips:83}},
 Aquarius: {build:'A rounded frame', shape:{shoulders:172, hips:122}},
 Pisces: {build:'A balanced overall outline', shape:{shoulders:158, hips:108}}
};

// Varahamihira, Brihat Samhita 101 / Brihat Jataka 16. Brief paraphrases of selected themes.
const starCues = [
 {theme:'An easy manner and a taste for adornment', note:'The verse connects Ashwini with ornament and appearance.'},
 {theme:'Directness and getting things done'},
 {theme:'A vivid presence', note:'Krittika’s verse describes a striking appearance.'},
 {theme:'Gentle speech and a steady point of view', note:'Rohini’s verse includes an appearance cue without naming a specific facial feature.'},
 {theme:'Quick speech and an active manner'},
 {theme:'A quick, intense reaction'},
 {theme:'A patient, understated manner'},
 {theme:'Composure and generosity'},
 {theme:'A guarded way of engaging'},
 {theme:'Respect for ancestry and responsibility'},
 {theme:'Warm speech and generosity'},
 {theme:'Ease with people and a respect for learning'},
 {theme:'An active, resourceful manner'},
 {theme:'An eye for colour and adornment', eyes:'Expressive eyes', note:'Chitra’s verse specifically mentions the eyes and limbs.', shape:{eyeWidth:21, eyeHeight:8}},
 {theme:'A calm voice and measured reactions'},
 {theme:'Clear speech and a vivid presence', note:'Vishakha’s verse includes an appearance cue alongside speech.'},
 {theme:'An inclination to move between places'},
 {theme:'A small circle and a quick emotional response'},
 {theme:'Firm views and an assured manner'},
 {theme:'Attachment to friends and pride in one’s views'},
 {theme:'Gratitude and ease in company'},
 {theme:'A regard for learning'},
 {theme:'A taste for music and a bold manner'},
 {theme:'Plain speech and an independent streak'},
 {theme:'Direct speech and practical resourcefulness'},
 {theme:'An articulate, composed manner'},
 {theme:'A courteous, learned manner', build:'Balanced proportions', note:'Revati’s verse includes a cue about the proportions of the limbs.', shape:{shoulders:159,hips:107}}
];

// Phaladipika 16.1 uses the rising Navamsha ruler, whose form is described in 2.8–14.
const rulers = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const planetaryForms = {
 Sun:{face:'A sparse hair pattern', build:'A square-set frame', shape:{shoulders:176}},
 Moon:{face:'Fine hair', eyes:'Soft-looking eyes', shape:{eyeHeight:8}},
 Mars:{face:'Curled hair', eyes:'A sharp gaze', build:'A narrow waist', shape:{eyeHeight:5,hips:81}},
 Mercury:{eyes:'Elongated eyes', build:'Even proportions', shape:{eyeWidth:21}},
 Jupiter:{build:'A full chest and larger frame', shape:{shoulders:180,hips:118}},
 Venus:{face:'Curled hair', eyes:'Wide eyes', build:'A fuller frame', shape:{eyeWidth:22,shoulders:168,hips:114}},
 Saturn:{eyes:'Deep-set eyes', build:'A long, lean frame', shape:{eyeHeight:5,shoulders:131,torso:137}}
};

// Phaladipika 2.32 associates each planet with a region and a side.
const markRegions = {
 Sun:{side:'Right', region:'hip', view:'Front', x:34, y:49},
 Moon:{side:'Left', region:'side of the head', view:'Front', x:56, y:9},
 Mars:{side:'Right', region:'side of the back', view:'Back', x:59, y:36},
 Mercury:{side:'Right', region:'underarm', view:'Front', x:28, y:33},
 Jupiter:{side:'Right', region:'shoulder', view:'Front', x:27, y:25},
 Venus:{side:'Left', region:'side of the face', view:'Front', x:56, y:15},
 Saturn:{side:'Left', region:'lower limb', view:'Front', x:59, y:80}
};

const dentalSymbols = {
 Swati:'Swati represents the teeth in the traditional Nakshatra body map.',
 Shatabhisha:'Shatabhisha represents the smile in the traditional Nakshatra body map.'
};

// Full Parashari graha aspects, shown at whole-sign resolution.
const extraFullAspects = {Mars:[4,8], Jupiter:[5,9], Saturn:[3,10]};
const waterySign = sign => sign % 4 === 3;
const signDistance = (from, to) => (to - from + 12) % 12 + 1;

function dentalFactors(chart, navamshaRuler) {
 const planets = Object.fromEntries(chart.planets.map(planet=>[planet.name,planet]));
 const secondSign = (chart.ascSign + 1) % 12;
 const seventhSign = (chart.ascSign + 6) % 12;
 const lord = planets[rulers[secondSign]];
 const seventhLord = planets[rulers[seventhSign]];
 const {Sun, Mars, Saturn, Rahu} = planets;
 const occupants = chart.planets.filter(planet=>planet.house===2).map(planet=>planet.name);
 const aspects = chart.planets.filter(({name,sign})=>{
  const distance = signDistance(sign,secondSign);
  return name!=='Rahu' && name!=='Ketu' && (distance===7 || extraFullAspects[name]?.includes(distance));
 }).map(planet=>planet.name);

 // These entries report the selected formations AstroShastra discusses, without health outcomes.
 const formations = [];
 if (Mars.house===1 && waterySign(chart.ascSign)) formations.push(`Mars in ${SIGNS[Mars.sign]} Lagna`);
 if (Sun.sign===Saturn.sign && waterySign(Sun.sign) && [1,6].includes(Sun.house)) {
  formations.push(`Sun and Saturn share ${SIGNS[Sun.sign]} in house ${Sun.house}`);
 }
 const companions = [Saturn,Rahu].filter(planet=>planet.name!==lord.name && planet.sign===lord.sign);
 if (companions.length) formations.push(`${companions.map(planet=>planet.name).join(' and ')} in the same sign as the second-house ruler`);

 const motifs = [];
 if (signDistance(seventhLord.sign,Rahu.sign)===2) {
  motifs.push({text:'AstroShastra associates prominent teeth with Rahu in the second sign from the seventh-house ruler.',source:'AstroShastra · Dental combinations, item 16'});
 }
 if (navamshaRuler==='Saturn') {
  motifs.push({text:'The planetary description of Saturn includes larger teeth.',source:'Saturn rules the rising Navamsha · Phaladipika 2.14 & 16.1'});
 }
 const symbol = dentalSymbols[chart.nakshatra];
 if (symbol) motifs.push({text:symbol,source:`${chart.nakshatra} · Brihat Samhita 105`});

 return {
  sign:SIGNS[secondSign],
  ruler:`${lord.name} · ${SIGNS[lord.sign]} · House ${lord.house}`,
  occupants, aspects, formations, motifs
 };
}

const elements = ['Fire','Earth','Air','Water'];
const modes = ['Cardinal','Fixed','Mutable'];
const tendencyAxes = [
 {id:'energy', name:'Social energy', letters:['E','I'], labels:['Outward','Inward'], cues:['Talk it through and get involved.','Process privately and engage when ready.'], factors:['Lagna','Sun','Moon'], reads: sign=>[0,2].includes(sign%4)},
 {id:'attention', name:'Thought process', letters:['S','N'], labels:['Concrete','Pattern-seeking'], cues:['Start with what can be seen, checked or repeated.','Start with connections, themes and what could happen next.'], factors:['Mercury','Moon','Jupiter'], reads: sign=>[1,3].includes(sign%4)},
 {id:'decision', name:'Decision style', letters:['T','F'], labels:['Analysis-led','Values-led'], cues:['Check consistency, trade-offs and the strength of the reasons.','Consider personal values and how each choice affects people.'], factors:['Mercury','Venus','Mars'], reads: sign=>[0,2].includes(sign%4)},
 {id:'rhythm', name:'Working rhythm', letters:['J','P'], labels:['Structured','Flexible'], cues:['Set priorities and decide what comes next.','Keep options open and adjust as new information arrives.'], factors:['Saturn','Lagna','Mercury'], reads: sign=>sign%3!==2, modeBased:true}
];

export const personalityTypes = {
 ISTJ:['Steady Organizer','You start with facts, set a clear sequence and follow through. Your best work often comes from improving a dependable process one step at a time.'],
 ISFJ:['Quiet Supporter','You notice practical needs early and take responsibility for meeting them. You tend to build trust through reliable, personal follow-through.'],
 INFJ:['Reflective Guide','You look for the pattern behind people’s choices and give it a sense of direction. You tend to act when an idea fits a deeper value.'],
 INTJ:['Independent Strategist','You connect distant ideas, test the logic and turn the strongest option into a plan. You prefer the freedom to think through the whole system.'],
 ISTP:['Practical Troubleshooter','You learn what matters by examining the problem directly. You prefer flexible, hands-on fixes and tend to stay focused when something goes wrong.'],
 ISFP:['Observant Individualist','You take in the details quietly and choose what feels genuinely yours. You often express preferences through concrete choices and actions.'],
 INFP:['Reflective Idealist','You follow ideas that fit your personal values and leave space for alternatives. You often notice meaning in small moments or overlooked possibilities.'],
 INTP:['Systems Thinker','You pull ideas apart, look for underlying rules and test alternate explanations. You enjoy a problem that leaves room for a better model.'],
 ESTP:['Hands-on Initiator','You read the immediate situation, test the most practical move and adjust quickly. Momentum helps you learn what is worth pursuing.'],
 ESFP:['Engaging Participant','You notice what people respond to and bring energy to what is happening now. You prefer experiences with room for spontaneity.'],
 ENFP:['Curious Connector','You generate possibilities by talking with people and linking ideas across topics. You tend to follow the options that feel meaningful and alive.'],
 ENTP:['Inventive Challenger','You test an idea in conversation, find the weak assumptions and suggest other paths. You like problems with several plausible answers.'],
 ESTJ:['Practical Coordinator','You define what needs doing, set expectations and keep the work moving. You prefer clear responsibilities and visible progress.'],
 ESFJ:['Community Organizer','You notice who needs to be included and turn that into practical coordination. You build momentum by making the next step clear to everyone.'],
 ENFJ:['People-focused Guide','You connect a shared goal to what matters to the people involved. You tend to turn discussion into a plan others can act on.'],
 ENTJ:['Goal-led Strategist','You spot leverage, challenge weak reasoning and organize people around a direction. You prefer to commit once the plan has a clear purpose.']
};

const chartCue = (label, cue, source) => ({label, cue:cue || 'No specific cue in the selected passages', source});

export function buildChartProfile(chart) {
 const signs = Object.fromEntries(chart.planets.map(({name, sign}) => [name, sign]));
 signs.Lagna = chart.ascSign;
 const rising = SIGNS[chart.ascSign];
 const lagna = risingCues[rising];
 const star = starCues[NAKSHATRAS.indexOf(chart.nakshatra)];
 const navamsha = Math.floor(wrap(chart.ascendant) * 108 / 360) % 12;
 const ruler = rulers[navamsha];
 const planet = planetaryForms[ruler];
 const ascSource = rising + ' Lagna · Phaladipika 9';
 const starSource = chart.nakshatra + ' Moon · Brihat Samhita 101';
 const planetSource = ruler + ' rules the rising Navamsha · Phaladipika 2 & 16';
 const markRegion = markRegions[ruler];
 const dental = dentalFactors(chart, ruler);
 const appearance = {
  face:chartCue('Face & hair', lagna.face || planet.face, lagna.face ? ascSource : planetSource),
  eyes:chartCue('Eyes', star.eyes || lagna.eyes || planet.eyes, star.eyes ? starSource : lagna.eyes ? ascSource : planetSource),
  build:chartCue('Build', star.build || lagna.build || planet.build, star.build ? starSource : lagna.build ? ascSource : planetSource),
  teeth:chartCue('Teeth', 'Second house · ' + dental.sign, 'AstroShastra · Traditional dental astrology'),
  marks:{...chartCue('Moles & marks', markRegion.side + ' ' + markRegion.region, ruler + ' · Phaladipika 2.32'),
   detail:'The illustration marks a broad region. Vedik uses the rising Navamsha ruler to choose which traditional region to show.'}
 };
 if (lagna.detail) appearance.face.detail = lagna.detail;
 if (appearance.eyes.source === starSource || appearance.build.source === starSource) {
  const feature = appearance.eyes.source === starSource ? appearance.eyes : appearance.build;
  feature.detail = star.note;
 }

 const tendencies = tendencyAxes.map(axis => {
  const first = axis.factors.filter(name=>axis.reads(signs[name])).length >= 2;
  const side = Number(!first);
  const influences = axis.factors.map(name=>{
   const sign = signs[name];
   const quality = axis.modeBased ? modes[sign%3] : elements[sign%4];
   return name + ' in ' + SIGNS[sign] + ' · ' + quality;
  });
  return {
   id:axis.id, name:axis.name, letter:axis.letters[side], label:axis.labels[side],
   options:axis.labels, side, cue:axis.cues[side], influences
  };
 });
 const type = tendencies.map(axis=>axis.letter).join('');
 const [title, description] = personalityTypes[type];
 return {
  rising, nakshatra:chart.nakshatra, pada:chart.pada, appearance,
  shape:{...planet.shape,...lagna.shape,...star.shape}, markRegion, dental,
  tendencies, type, title, description, starTheme:star.theme, starSource
 };
}
