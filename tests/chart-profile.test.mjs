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
   return {...planet, sign, longitude:sign*30+planet.degree, house:(sign-ascSign+12)%12+1};
  })
 };
}

test('personality scores follow natal placements and report the weights that moved each scale', () => {
 const primary=dentalChart(0,{Mercury:1,Jupiter:1,Rahu:7,Venus:0,Saturn:5});
 const changed=dentalChart(0,{Mercury:1,Jupiter:2,Rahu:1,Venus:1,Saturn:4});
 const first=buildChartProfile(primary).personalityScores;
 const second=buildChartProfile(changed).personalityScores;
 assert.deepEqual(first.map(score=>score.id),['trust','friends','hygiene','commitment']);
 for(const [index,score] of first.entries()){
  assert.notEqual(score.value,second[index].value,score.id);
  assert.ok(score.value>=0&&score.value<=100);
  assert.equal(score.value,Math.max(0,Math.min(100,50+score.factors.reduce((sum,factor)=>sum+factor.points,0))));
  assert.ok(score.factors.every(factor=>factor.placements.every(placement=>/ in .+ · House \d+$/.test(placement))));
 }
 assert.equal(first[0].factors.find(factor=>factor.label==='Mercury and Jupiter connection').points,20);
 assert.equal(second[0].factors.find(factor=>factor.label==='Mercury and Rahu conjunction').points,-20);
});

test('relationship commitment explains seventh-house support and the Venus–Rahu adjustment', () => {
 const score = placements=>buildChartProfile(dentalChart(0,placements)).personalityScores.find(item=>item.id==='commitment');
 const steady = score({Venus:0,Rahu:2,Jupiter:10,Saturn:9});
 const mixed = score({Venus:11,Rahu:11,Jupiter:1,Saturn:1});
 assert.deepEqual(steady.factors.map(factor=>factor.points),[20,15,15,0]);
 assert.deepEqual(mixed.factors.map(factor=>factor.points),[-20,0,0,-15]);
 assert.equal(steady.value,100);
 assert.equal(mixed.value,15);
 assert.ok(steady.factors.every(factor=>factor.reason.length>0));
});

test('dental view reads the second sign, its ruler, occupants and full aspects', () => {
 const profile = buildChartProfile(dentalChart(11,{Moon:0,Sun:6,Mars:9,Jupiter:4,Saturn:3,Rahu:6,Ketu:0}));
 assert.equal(profile.appearance.teeth.cue, 'Second house · Aries');
 assert.equal(profile.dental.ruler, 'Mars · Capricorn · House 11');
 assert.deepEqual(profile.dental.occupants, ['Moon','Ketu']);
 assert.deepEqual(profile.dental.aspects, ['Sun','Mars','Jupiter','Saturn']);
});

test('unsupported health formations are omitted and the Nakshatra map remains symbolic', () => {
 const profile = buildChartProfile(dentalChart(3,{
  Sun:3, Mars:3, Saturn:3, Moon:2, Venus:1, Jupiter:8, Rahu:4
 },'Swati'));
 assert.equal(profile.dental.formations,undefined);
 assert.ok(profile.dental.motifs.some(item=>item.symbolic&&item.source.includes('Brihat Samhita 105')));
 assert.ok(profile.dental.motifs.every(item=>!item.source.includes('AstroShastra')));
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
  const profile = buildChartProfile(dentalChart(ascSign,{Sun:opposed,Mars:ascSign,Saturn:ascSign,Rahu:ascSign,Mercury:ascSign,Moon:ascSign}));
  assert.equal(profile.dental.alignment,'uneven');
  assert.match(profile.dental.motifs[0].text,/Uneven tooth alignment/);
  assert.match(profile.dental.motifs[0].source,/Sun/);
 }
 const noAspect = buildChartProfile(dentalChart(8,{Sun:8,Mars:8,Saturn:8,Moon:8,Mercury:8}));
 const otherSign = buildChartProfile(dentalChart(5,{Sun:11,Mars:5,Saturn:5,Moon:5,Mercury:5}));
 assert.notEqual(noAspect.dental.alignment,'uneven');
 assert.notEqual(otherSign.dental.alignment,'uneven');
});

test('face and body text describe the proportions used by the illustration', () => {
 assert.equal(buildChartProfile(dentalChart(1,{})).shapeLabels.face,'Round face');
 assert.equal(buildChartProfile(dentalChart(8,{})).shapeLabels.face,'Long face');
 assert.equal(buildChartProfile(dentalChart(0,{})).shapeLabels.face,'Oval face');
 assert.match(buildChartProfile(dentalChart(7,{})).shapeLabels.build,/Broad shoulders/);
 assert.match(buildChartProfile(dentalChart(5,{})).shapeLabels.build,/Sloping shoulders/);
 assert.match(buildChartProfile(dentalChart(9,{})).shapeLabels.build,/Narrower lower frame/);
});

test('Jataka Tattva 3.324 uses the second sign counted inclusively from the seventh ruler', () => {
 for (const [ascSign,rising] of SIGNS.entries()) {
  const planetsAt=Object.fromEntries(chart.planets.map(({name})=>[name,3]));
  const profile=buildChartProfile(dentalChart(ascSign,{...planetsAt,Rahu:4}));
  assert.equal(profile.rising,rising);
  assert.equal(profile.appearance.teeth.cue,'Second house · '+SIGNS[(ascSign+1)%12]);
  assert.match(profile.dental.ruler,/Cancer/);
  assert.ok(profile.dental.motifs.some(({source})=>source==='Jataka Tattva 3.324'));
  assert.equal(profile.dental.size,'larger');
  assert.ok(profile.dental.motifs.every(({text})=>!/spacing|prominent front/i.test(text)));
  const miss=buildChartProfile(dentalChart(ascSign,{...planetsAt,Rahu:5}));
  assert.ok(miss.dental.motifs.every(({source})=>source!=='Jataka Tattva 3.324'));
 }
 const wrap=buildChartProfile(dentalChart(11,{Mercury:11,Rahu:0,Sun:11,Mars:11,Saturn:11,Moon:11}));
 assert.ok(wrap.dental.motifs.some(({source})=>source==='Jataka Tattva 3.324'));
});

test('uneven and larger cues are independent; Pisces alone does not imply spacing',()=>{
 const both=buildChartProfile(dentalChart(1,{Sun:7,Mars:1,Saturn:1,Moon:1,Mercury:1,Rahu:2}));
 assert.equal(both.dental.alignment,'uneven');
 assert.equal(both.dental.size,'larger');
 const pisces=buildChartProfile(dentalChart(11,{Sun:11,Mars:11,Saturn:11,Moon:11,Mercury:11,Rahu:11}));
 assert.equal(pisces.dental.alignment,'reference');
 assert.equal(pisces.dental.size,'reference');
});

test('Brihat Jataka 2.5 phase and association rules affect only matching full aspects',()=>{
 const base={Sun:7,Mars:0,Saturn:0,Mercury:0,Moon:6,Rahu:6};
 const waning=buildChartProfile(dentalChart(0,base));
 assert.equal(waning.dental.alignment,'uneven');
 assert.match(waning.dental.motifs[0].source,/Moon/);
 const waxing=buildChartProfile(dentalChart(0,{...base,Sun:5}));
 assert.equal(waxing.dental.alignment,'reference');
 const associated=buildChartProfile(dentalChart(0,{...base,Sun:6,Mercury:6,Moon:0}));
 assert.match(associated.dental.motifs[0].source,/Mercury/);
 const unassociated=buildChartProfile(dentalChart(0,{...base,Sun:5,Mercury:6,Moon:0}));
 assert.equal(unassociated.dental.alignment,'reference');
 const marsSpecial=buildChartProfile(dentalChart(0,{Sun:0,Mars:9,Saturn:0,Moon:0,Mercury:0}));
 assert.match(marsSpecial.dental.motifs[0].source,/Mars/);
 const saturnSpecial=buildChartProfile(dentalChart(0,{Sun:0,Mars:0,Saturn:10,Moon:0,Mercury:0}));
 assert.match(saturnSpecial.dental.motifs[0].source,/Saturn/);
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
 assert.match(gemini.hairEvidence[0].source,/Gemini Lagna · Phaladipika 9.3/);
 assert.ok(gemini.hairEvidence.length>1);
 assert.equal(gemini.appearance.face.cue,'A high nose bridge');
});

test('no chart-derived eyebrow cue or geometry is exposed across all twelve rising signs', () => {
 for(const [ascSign] of SIGNS.entries()){
  const profile=buildChartProfile(dentalChart(ascSign,{Sun:0}));
  assert.equal(profile.appearance.eyebrows,undefined);
  assert.equal(profile.brow,undefined);
 }
});
test('hair evidence is precise and the conditional coverage cue is separate from the illustration',()=>{
 const cue=buildChartProfile(dentalChart(0,{Sun:6,Mars:0,Saturn:0,Moon:0,Mercury:0}));
 assert.equal(cue.hair,'curly');
 assert.ok(cue.hairEvidence.some(item=>item.source.includes('Phaladipika 2.10 & 16.1')));
 assert.ok(cue.hairEvidence.some(item=>item.source.includes('Brihat Jataka 23.15')));
 const miss=buildChartProfile(dentalChart(2,{Sun:8,Mars:2,Saturn:2,Moon:2,Mercury:2}));
 assert.ok(miss.hairEvidence.every(item=>!item.source.includes('23.15')));
});
