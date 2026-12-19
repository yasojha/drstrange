import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/vendor/astronomy.js';
import {buildChartProfile, personalityTypes} from '../src/chart-profile.js';
import {calculate, NAKSHATRAS, SIGNS} from '../src/engine.js';

const input = {date:'1990-01-01', time:'12:00', lat:28.6139, lon:77.209, offset:5.5};
const astronomy = globalThis.Astronomy;
const chart = calculate(input, astronomy);

test('appearance uses specific Nakshatra cues before Lagna and cites the contributing placement', () => {
 const profile = buildChartProfile({...chart, ascSign:0, ascendant:0, nakshatra:'Chitra'});
 assert.equal(profile.appearance.eyes.cue, 'Expressive eyes');
 assert.match(profile.appearance.eyes.source, /Chitra Moon/);
 assert.equal(profile.shape.eyeWidth, 21);
 const other = buildChartProfile({...chart, ascSign:0, ascendant:0, nakshatra:'Shravana'});
 assert.equal(other.appearance.eyes.cue, 'Rounded eyes');
 assert.match(other.appearance.eyes.source, /Aries Lagna/);
 assert.notEqual(other.starTheme, profile.starTheme);
});

test('each of the 27 Nakshatras and 12 rising signs has a defined profile', () => {
 for (const [index,nakshatra] of NAKSHATRAS.entries()) {
  const ascSign = index % SIGNS.length;
  const profile = buildChartProfile({...chart, ascSign, ascendant:ascSign*30 + 5, nakshatra});
  assert.equal(profile.rising, SIGNS[ascSign]);
  assert.equal(profile.nakshatra, nakshatra);
  for (const cue of Object.values(profile.appearance)) assert.ok(cue.cue);
  assert.ok(profile.tendencies.every(axis=>axis.influences.length===3 && axis.options.length===2));
 }
});

test('the four chart tendencies select one of 16 named profiles and refresh with a new chart', () => {
 const original = buildChartProfile(chart);
 const later = buildChartProfile(calculate({...input,time:'19:15'}, astronomy));
 assert.equal(Object.keys(personalityTypes).length, 16);
 assert.equal(original.type, original.tendencies.map(axis=>axis.letter).join(''));
 assert.deepEqual([original.title, original.description], personalityTypes[original.type]);
 assert.notEqual(original.type, later.type);
 assert.notEqual(original.rising, later.rising);
 assert.notEqual(original.nakshatra, later.nakshatra);
});

test('mark map uses the chart ruler and keeps the person’s left and right consistent', () => {
 const mars = buildChartProfile({...chart, ascSign:0, ascendant:0});
 const venus = buildChartProfile({...chart, ascSign:0, ascendant:4});
 const saturn = buildChartProfile({...chart, ascSign:1, ascendant:30});
 assert.equal(mars.appearance.marks.cue, 'Right side of the back');
 assert.equal(mars.markRegion.view, 'Back');
 assert.ok(mars.markRegion.x > 50);
 assert.equal(venus.appearance.marks.cue, 'Left side of the face');
 assert.equal(venus.markRegion.view, 'Front');
 assert.ok(venus.markRegion.x > 50);
 assert.equal(saturn.appearance.marks.cue, 'Left lower limb');
});

function dentalChart(ascSign, placements, nakshatra='Ashwini') {
 return {
  ...chart,ascSign,ascendant:ascSign*30,nakshatra,
  planets:chart.planets.map(planet=>{
   const sign=placements[planet.name] ?? planet.sign;
   return {...planet, sign, house:(sign-ascSign+12)%12+1};
  })
 };
}

test('dental view reads the second sign, its ruler, occupants and full aspects', () => {
 const profile = buildChartProfile(dentalChart(11,{Moon:0,Sun:6,Mars:9,Jupiter:4,Saturn:3,Rahu:6,Ketu:0}));
 assert.equal(profile.appearance.teeth.cue, 'Second house · Aries');
 assert.equal(profile.dental.ruler, 'Mars · Capricorn · House 11');
 assert.deepEqual(profile.dental.occupants, ['Moon','Ketu']);
 assert.deepEqual(profile.dental.aspects, ['Sun','Mars','Jupiter','Saturn']);
});

test('dental formations report matching chart placements without making health assessments', () => {
 const profile = buildChartProfile(dentalChart(3,{
  Sun:3, Mars:3, Saturn:3, Moon:2, Venus:1, Jupiter:8, Rahu:4
 },'Swati'));
 assert.ok(profile.dental.formations.includes('Mars in Cancer Lagna'));
 assert.ok(profile.dental.formations.includes('Sun and Saturn share Cancer in house 1'));
 assert.ok(profile.dental.formations.includes('Saturn in the same sign as the second-house ruler'));
 assert.equal(profile.dental.motifs.length,2);
 assert.match(profile.dental.motifs[0].source,/AstroShastra/);
 assert.match(profile.dental.motifs[1].text,/traditional Nakshatra body map/);
});

test('Saturn and Nakshatra descriptions remain separate from second-house placements', () => {
 const profile = buildChartProfile(dentalChart(1,{Saturn:8,Rahu:2},'Ashwini'));
 assert.equal(profile.appearance.teeth.cue, 'Second house · Gemini');
 assert.ok(profile.dental.motifs.some(({source})=>source.includes('rising Navamsha')));
 assert.equal(profile.appearance.presence, undefined);
});

test('uneven tooth illustration requires Aries, Taurus or Sagittarius rising and a full malefic aspect', () => {
 for (const ascSign of [0,1,8]) {
  const opposed = (ascSign+6)%12;
  const profile = buildChartProfile(dentalChart(ascSign,{Sun:opposed,Mars:ascSign,Saturn:ascSign,Rahu:ascSign}));
  assert.equal(profile.dental.illustration,'uneven');
  assert.match(profile.dental.motifs[0].text,/Uneven teeth/);
  assert.match(profile.dental.motifs[0].text,/Sun/);
 }
 const noAspect = buildChartProfile(dentalChart(8,{Sun:8,Mars:8,Saturn:8}));
 const otherSign = buildChartProfile(dentalChart(5,{Sun:11,Mars:5,Saturn:5}));
 assert.notEqual(noAspect.dental.illustration,'uneven');
 assert.notEqual(otherSign.dental.illustration,'uneven');
});

test('face and body text describe the proportions used by the illustration', () => {
 assert.equal(buildChartProfile(dentalChart(1,{})).shapeLabels.face,'Round face');
 assert.equal(buildChartProfile(dentalChart(8,{})).shapeLabels.face,'Long face');
 assert.equal(buildChartProfile(dentalChart(0,{})).shapeLabels.face,'Oval face');
 assert.match(buildChartProfile(dentalChart(7,{})).shapeLabels.build,/Broad shoulders/);
 assert.match(buildChartProfile(dentalChart(5,{})).shapeLabels.build,/Sloping shoulders/);
 assert.match(buildChartProfile(dentalChart(9,{})).shapeLabels.build,/Narrower lower frame/);
});

test('the second house and sign-independent dental rules apply across all rising signs', () => {
 for (const [ascSign,rising] of SIGNS.entries()) {
  const seventhLordSign=3;
  const planetsAt=Object.fromEntries(chart.planets.map(({name})=>[name,seventhLordSign]));
  const profile=buildChartProfile(dentalChart(ascSign,{...planetsAt,Rahu:4}));
  assert.equal(profile.rising,rising);
  assert.equal(profile.appearance.teeth.cue,'Second house · '+SIGNS[(ascSign+1)%12]);
  assert.match(profile.dental.ruler,/Cancer/);
  assert.ok(profile.dental.motifs.some(({source})=>source.includes('item 16')));
  assert.equal(profile.dental.motifs.some(({source})=>source.includes('Pisces rising')),rising==='Pisces');
  if(rising==='Pisces') assert.equal(profile.dental.illustration,'spaced');
 }
});

test('visual hair uses the rising-sign cue first and the Navamsha ruler otherwise', () => {
 const samples=[
  [0,0,'curly','Curly hair'],
  [0,10.5,'fine','Fine hair'],
  [0,13.5,'sparse','Sparse coverage'],
  [1,30,'stiff','Stiff strands'],
  [0,8,undefined,'No specific hair cue']
 ];
 for(const [ascSign,ascendant,texture,label] of samples){
  const profile=buildChartProfile({...chart,ascSign,ascendant});
  assert.equal(profile.hair,texture);
  assert.equal(profile.appearance.hair.cue,label);
 }
 const gemini=buildChartProfile({...chart,ascSign:2,ascendant:64});
 assert.equal(gemini.hair,'curly');
 assert.match(gemini.appearance.hair.source,/Gemini Lagna/);
 assert.equal(gemini.appearance.face.cue,'A high nose bridge');
});
