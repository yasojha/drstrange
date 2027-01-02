// A selected classical D1 inventory; not an exhaustive yoga or cancellation system.
// Timing is a conservative modern reflection heuristic, never a claim of an event.
import {signRulers,fullSignAspect} from './house-context.js';
import {planetaryDignity} from './planetary-dignity.js';
import {wrap} from './engine.js';
import {planetaryPeriod} from './kp.js';
import {eligibleAge} from './life-horizons.js';
const classical=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
const angles=[1,4,7,10],relative=(target,base)=>(target-base+12)%12+1;
const defs=[
 {id:'comeback',name:'Neecha Bhanga Raja Yoga',label:'Comeback theme',title:'Recovery and rebuilding theme',detail:'A debilitation-cancellation configuration is traditionally associated with recovery or advancement.',source:'Phaladeepika 7.26–28',url:'https://www.siva.sh/phaladeepika/7/26-30',rule:'Debilitated planet with a qualifying dispositor, exaltation-sign lord or full aspect.'},
 {id:'fortune-reversal',name:'Shakata Yoga',label:'Fortune reversal theme',title:'Changing fortunes theme',detail:'The lunar cart pattern traditionally describes alternating difficulty and recovery; not an income or investment forecast.',source:'Phaladeepika 6.14',url:'https://www.siva.sh/phaladeepika/6/14',additionalSources:[{label:'Phaladeepika 6.16',url:'https://www.siva.sh/phaladeepika/6/16'}],rule:'Moon 6th, 8th or 12th from Jupiter; cancelled if Moon is angular from the ascendant.'},
 {id:'spiritual-withdrawal',name:'Pravrajya Yoga',label:'Spiritual withdrawal theme',title:'Reflection and retreat theme',detail:'A classical clustering pattern associated with ascetic life; does not mean abandoning family, work or religion.',source:'Phaladeepika 27.1–2',url:'https://www.siva.sh/phaladeepika/27/1-5',rule:'Selected rule: four or more classical planets share one sign.'},
 {id:'obstacle-recovery',name:'Harsha Yoga',label:'Overcoming obstacles theme',title:'Resolving challenges theme',detail:'Traditionally associated with overcoming obstacles; not a prediction of victory in a dispute.',source:'Phaladeepika 6.57',url:'https://www.siva.sh/phaladeepika/6/57',additionalSources:[{label:'Phaladeepika 6.63',url:'https://www.siva.sh/phaladeepika/6/63'},{label:'Phaladeepika 1.17',url:'https://www.siva.sh/phaladeepika/1/17'}],rule:'Selected lord-placement branch: sixth lord in house 6, 8 or 12.'},
 {id:'solitude-reflection',name:'Kemadruma Yoga',label:'Solitude and reflection theme',title:'Self-directed reflection theme',detail:'A lunar-neighbour pattern; it cannot establish loneliness, social isolation, poverty or personal character.',source:'Phaladeepika 6.5',url:'https://www.siva.sh/phaladeepika/6/5',rule:'No classical planet other than Sun adjacent to the Moon; check conjunction and angular cancellation.'},
 {id:'restriction-theme',name:'Bandhana Yoga',label:'Restriction theme',title:'Reflecting on restrictions',detail:'A selected traditional confinement pattern, never a prediction of arrest, imprisonment, wrongdoing, or legal trouble.',source:'Brihat Jataka 23.16',url:'https://www.siva.sh/brihat-jataka/23/16',rule:'Selected branch: harsh classical planets occupy houses 2, 5, 9 and 12; Drekkana branch not checked.'}
];
export const classicalYogaDefinitions=Object.freeze(defs);
const unique=xs=>[...new Set(xs)];
const row=(def,status,evidence=[],lords=[])=>({...def,status,evidence,lords:unique(lords)});
export function classicalYogaInventory(chart){
 const ps=classical.map(n=>chart.planets.find(p=>p.name===n));
 if(ps.some(p=>!p))throw Error('Seven classical planets required.');
 const planet=n=>ps.find(p=>p.name===n),moon=planet('Moon'),sun=planet('Sun'),jupiter=planet('Jupiter');
 const signLord=s=>planet(signRulers[s]),lord=h=>signLord((chart.ascSign+h-1)%12);
 const results=new Map();
 function add(id,status,evidence=[],lords=[]){results.set(id,row(defs.find(d=>d.id===id),status,evidence,lords));}
 // Each candidate cancellation is justified by the actual planets; no
 // exaltation or own sign is silently treated as a cancellation.
 const cancellation=[],comebackLords=[];
 for(const p of ps){
  const dignity=planetaryDignity(p.name,p.longitude);
  if(!dignity.signTags.includes('Debilitation sign'))continue;
  const dispositor=signLord(p.sign),exaltLord=signLord(Math.floor(dignity.exaltationPoint/30));
  const angularFromMoon=q=>angles.includes(relative(q.sign,moon.sign));
  const angularFromAsc=q=>angles.includes(q.house);
  const support=[],reasons=[];
  for(const q of unique([dispositor,exaltLord])){
   if(angularFromAsc(q)){support.push(q);reasons.push(`${q.name} angular from ascendant`);}
   if(angularFromMoon(q)){support.push(q);reasons.push(`${q.name} angular from Moon`);}
  }
  if(angles.includes(relative(dispositor.sign,exaltLord.sign))){support.push(dispositor,exaltLord);reasons.push(`${dispositor.name} and ${exaltLord.name} mutually angular`);}
  if(dispositor!==p&&fullSignAspect(dispositor,p.sign)){support.push(dispositor);reasons.push(`${dispositor.name} gives a full sign aspect to ${p.name}`);}
  if(support.length){
   cancellation.push(`${p.name} debilitated; cancellation support: ${unique(support.map(q=>q.name)).join(', ')}`);
   cancellation.push(...reasons);
   comebackLords.push(p.name,...support.map(q=>q.name));
  }
 }
 add('comeback',cancellation.length?'present':'absent',cancellation,comebackLords);
 const lunarDistance=relative(moon.sign,jupiter.sign),cart=[6,8,12].includes(lunarDistance);
 add('fortune-reversal',!cart?'absent':angles.includes(moon.house)?'cancelled':'present',
  cart?[`Moon is house ${lunarDistance} from Jupiter`,...(angles.includes(moon.house)?['Cancellation: Moon angular from ascendant']:[])]:[],['Moon','Jupiter']);
 const clusters=Array.from({length:12},(_,i)=>ps.filter(p=>p.sign===i)).filter(group=>group.length>=4);
 add('spiritual-withdrawal',clusters.length?'present':'absent',clusters.map(g=>`House ${g[0].house} contains ${g.length} classical planets: ${g.map(p=>p.name).join(', ')}`),clusters.flatMap(g=>g.map(p=>p.name)));
 const sixth=lord(6);
 add('obstacle-recovery',[6,8,12].includes(sixth.house)?'present':'absent',[`${sixth.name}, ruler of house 6, in house ${sixth.house}`],[sixth.name]);
 const neighbours=ps.filter(p=>!['Sun','Moon'].includes(p.name)&&[2,12].includes(relative(p.sign,moon.sign)));
 // Sun excluded from neighbouring formation; all other classical planets
 // including Sun can supply conservative cancellation evidence in angles.
 const companions=ps.filter(p=>p.name!=='Moon'&&p.sign===moon.sign),
  angularAsc=ps.filter(p=>p.name!=='Moon'&&angles.includes(p.house)),
  angularMoon=ps.filter(p=>p.name!=='Moon'&&angles.includes(relative(p.sign,moon.sign)));
 const cancels=[...companions,...angularAsc,...angularMoon];
 add('solitude-reflection',neighbours.length?'absent':cancels.length?'cancelled':'present',
  neighbours.length?[`Moon neighbours: ${neighbours.map(p=>p.name).join(', ')}`]:['No qualifying lunar neighbours',...(cancels.length?[`Cancellation support: ${unique(cancels.map(p=>p.name)).join(', ')}`]:[])],['Moon']);
 // Explicit seven-planet natural harsh convention: Sun, Mars, Saturn,
 // waning Moon and Mercury joined to any of those. No inference about conduct.
 const harsh=ps.filter(p=>['Sun','Mars','Saturn'].includes(p.name)||(p.name==='Moon'&&wrap(moon.longitude-sun.longitude)>180));
 const mercury=planet('Mercury');if(harsh.some(p=>p.sign===mercury.sign))harsh.push(mercury);
 const restriction=[2,5,9,12].every(h=>harsh.some(p=>p.house===h));
 const restricted=harsh.filter(p=>[2,5,9,12].includes(p.house));
 add('restriction-theme',restriction?'present':'absent',restricted.map(p=>`${p.name} in house ${p.house}`),restricted.map(p=>p.name));
 return defs.map(d=>results.get(d.id));
}
export const yogaThemeTypes=defs.map(d=>d.id);
const tone={comeback:'good','fortune-reversal':'watch','spiritual-withdrawal':'neutral','obstacle-recovery':'good','solitude-reflection':'neutral','restriction-theme':'watch'};
// Only repeat the same uncancelled natal pattern within return charts, and
// require an active participating dasha lord. Midpoint timing is not a
// classical prediction of an event; no known events enter this function.
export function yogaThemeCandidates({natal,natalRows,annualRows,monthlyRows,age,start,end,solarYear,solarMonth,era,period}){
 const activated=natalRows.filter(r=>r.status==='present'&&eligibleAge(r.id,age));
 if(!activated.length)return [];
 const annual=new Map(annualRows.filter(r=>r.status==='present').map(r=>[r.id,r]));
 const monthly=new Map(monthlyRows.filter(r=>r.status==='present').map(r=>[r.id,r]));
 if(!activated.some(r=>annual.has(r.id)||monthly.has(r.id)))return [];
 period??=planetaryPeriod(natal.planets.find(p=>p.name==='Moon').longitude,new Date(natal.date),new Date((+start+ +end)/2));
 const active=unique([period.maha,period.bhukti]);
 return activated.flatMap(r=>{
  const a=annual.get(r.id),m=monthly.get(r.id),involved=active.filter(l=>r.lords.includes(l));
  if(!involved.length||(!a&&!m))return [];
  const score=2+involved.length+Number(!!a)+Number(!!m);
  const strength=a&&m?(involved.length===2?'Super Strong':'Strong'):'Mid';
  return [{id:`milestone-${r.id}-${solarYear}-${solarMonth}`,type:r.id,label:r.label,title:r.title,
   detail:r.detail+' Timing is an experimental reflection window, not a forecast.',
   start,end,age,solarYear,era,score,strength,signalLevel:strength,kind:tone[r.id],
   yogaTheme:true,evidence:[...r.evidence.map(e=>'Natal: '+e),`Vimshottari at window midpoint: ${period.maha} / ${period.bhukti}`,
    ...(a?a.evidence.map(e=>'Annual: '+e):[]),...(m?m.evidence.map(e=>'Solar month: '+e):[])],
   sources:[{label:r.source,url:r.url},...(r.additionalSources??[])]}];
 });
}
export function selectYogaThemeWindows(candidates){
 const levels=['Super Strong','Strong','Mid'],byYear=new Map();
 for(const e of [...candidates].sort((a,b)=>levels.indexOf(a.strength)-levels.indexOf(b.strength)||b.score-a.score||+a.start-+b.start)){
  const key=e.type+'-'+e.era+'-'+e.solarYear;if(!byYear.has(key))byYear.set(key,e);
 }
 return [...byYear.values()].sort((a,b)=>+a.start-+b.start);
}
