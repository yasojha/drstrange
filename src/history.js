import {calculate,chartAt,wrap} from './engine.js';
import {solarReturn,munthaLongitude,chartSignals} from './forecast.js';
import {kpTimingCheck} from './kp.js';
import {adultReviewRange,withinReviewRange} from './life-horizons.js';
import {annualSignalPoint} from './dashboard.js';
const DAY=86400000;
// Editorial major-event hypotheses. These are not classical event-certainty
// rules. Eligibility requires multiple domains and distinct evidence in both
// charts; age only excludes inappropriate claims and never supplies evidence.
export const majorEventRules=[
 {id:'marriage',label:'Marriage',minAge:18,once:true,kind:'good',requires:[['relationships','good'],['commitments','good']],title:'A marriage or formal life partnership began.',detail:'A committed partnership changed your shared responsibilities and daily life.',check:'A marriage or equally formal commitment began in this window. Dating or a casual relationship does not count.'},
 {id:'graduation',label:'Major qualification',minAge:16,once:true,kind:'good',requires:[['learning','good'],['career','good']],title:'You completed a major qualification.',detail:'A degree or substantial professional qualification was awarded and opened the next stage of work.',check:'The qualification was completed in this window. Attending school, preparing for exams or ordinary learning does not count.'},
 {id:'first-job',label:'First substantial job',minAge:18,once:true,kind:'good',requires:[['career','good'],['workload','good']],title:'You began your first substantial paid role.',detail:'A sustained paid job began and changed your responsibilities and independent income.',check:'This was your first substantial paid position. An internship, small side project or later job change does not count.'},
 {id:'first-child',label:'First child',minAge:18,once:true,kind:'good',requires:[['learning','good'],['home','good']],title:'Your first child joined the family.',detail:'The birth or arrival of a first child changed your home life.',check:'Your first child was born or joined the family in this window. A relative’s child or a plan to have children does not count.'},
 {id:'career-leap',label:'Major career rise',minAge:18,kind:'good',requires:[['career','good'],['money','good']],title:'Your career and earnings took a major step up.',detail:'A role change substantially increased both your responsibility and earned income.',check:'Both changes happened together in this window and lasted. A routine annual raise, praise or a slightly larger assignment does not count.'},
 {id:'career-reversal',label:'Major career setback',minAge:18,kind:'watch',requires:[['career','watch'],['money','watch']],title:'A possible interruption to work and earned income',detail:'The work and money indicators point to a possible disruption with material consequences for income.',check:'There was an actual interruption to work and income. Deadline pressure, a delayed promotion or a voluntary break with income intact does not count.'},
 {id:'venture-breakthrough',label:'Independent success',minAge:18,kind:'good',requires:[['initiative','good'],['money','good']],title:'Something you built became a substantial source of income.',detail:'An independent venture moved beyond a trial and began making a meaningful contribution to your livelihood.',check:'It produced sustained earned income and changed your financial position. Starting a hobby, posting online or earning a small one-off payment does not count.'},
 {id:'financial-shock',label:'Major financial setback',minAge:18,kind:'watch',requires:[['money','watch'],['commitments','watch']],title:'A possible material financial setback',detail:'The money and obligation indicators point to possible pressure on spending or savings.',check:'The financial consequence materially changed your standard of living. Routine bills, tuition, a planned purchase or a brief tight month does not count.'},
 {id:'home-displacement',label:'Major home disruption',minAge:12,kind:'watch',requires:[['home','watch'],['commitments','watch']],title:'A possible disruption to the main home',detail:'The home and commitment indicators point to a possible unplanned change in the main living arrangement.',check:'It was an unplanned, consequential change to the main home. School or college moves, holidays, ordinary tenancy changes and routine family duties do not count.'},
 {id:'relationship-rupture',label:'Major relationship breakdown',minAge:18,kind:'watch',requires:[['relationships','watch'],['home','watch']],title:'A possible strain on a relationship and the home',detail:'The relationship and home indicators highlight a possible strain with lasting consequences for daily life.',check:'Both the relationship breakdown and a lasting change to daily home life occurred. Arguments, cancelled plans and a brief period of tension do not count.'}
];
function supportingEvidence(rows,rule){
 return rule.requires.flatMap(([domain,kind])=>rows.find(r=>r.id===domain).evidence.filter(e=>e.kind===kind));
}
export function majorEventMatches(annualSignals,monthlySignals,age,rules=majorEventRules){
 return rules.flatMap(rule=>{
 if(age<rule.minAge)return [];
 let score=0;
 for(const rows of [annualSignals,monthlySignals]){
  for(const [domain,kind] of rule.requires){
   const row=rows.find(r=>r.id===domain),key=kind==='good'?'positive':'negative',opposite=kind==='good'?'negative':'positive';
   if(!row||row[key]<1||row[key]-row[opposite]<1)return [];
   score+=row[key]-row[opposite];
  }
  const evidence=supportingEvidence(rows,rule);
  const reasons=new Set(evidence.map(e=>e.reason));
  const planets=new Set(evidence.flatMap(e=>e.reason.match(/Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn/g)||[]));
  // Do not count one duplicated aspect or one planet as independent confirmation.
  if(reasons.size<2||planets.size<2)return [];
 }
 if(score<8)return [];
 return [{rule,score,annualEvidence:supportingEvidence(annualSignals,rule),monthlyEvidence:supportingEvidence(monthlySignals,rule)}];
 });
}
// Broader exploratory candidates are ranked below strict two-chart matches.
// Both life areas must have net support across the two return charts; neither
// chart may strongly oppose the claim. This never uses known biographical data.
export function exploratoryMatches(annualSignals,monthlySignals,age,rules=majorEventRules){
 return rules.flatMap(rule=>{
  if(age<rule.minAge)return [];
  let score=0;
  for(const [domain,kind] of rule.requires){
   const a=annualSignals.find(r=>r.id===domain),m=monthlySignals.find(r=>r.id===domain);
   if(!a||!m)return [];
   const key=kind==='good'?'positive':'negative',other=kind==='good'?'negative':'positive';
   const aNet=a[key]-a[other],mNet=m[key]-m[other];
   if(aNet+mNet<1.5||aNet< -0.5||mNet< -0.5)return [];
   score+=aNet+mNet;
  }
  if(score<3.5)return [];
  const annualEvidence=supportingEvidence(annualSignals,rule),monthlyEvidence=supportingEvidence(monthlySignals,rule);
  if(!annualEvidence.length||!monthlyEvidence.length)return [];
  return [{rule,score,annualEvidence,monthlyEvidence}];
 });
}
export function reviewSummary(events,reviews={}){
 const summary={matches:0,misses:0,unsure:0,unreviewed:0,total:events.length};
 for(const e of events){const value=reviews[e.id]?.verdict;summary[value==='match'?'matches':value==='miss'?'misses':value==='unsure'?'unsure':'unreviewed']++;}return summary;
}
export function selectLifeEvents(candidates,limit=10){
 const sorted=[...candidates].sort((a,b)=>b.score-a.score||+a.start-+b.start||a.id.localeCompare(b.id));
 const chosen=[],typeCounts=new Map();
 // Never repeat a one-time milestone. Other event types are limited to four,
 // at least two solar years apart. Ten is a ceiling, never a target.
 while(chosen.length<limit){
 const eligible=sorted.filter(c=>!chosen.includes(c)&&(typeCounts.get(c.ruleId)||0)<(majorEventRules.find(r=>r.id===c.ruleId)?.once?1:4)&&!chosen.some(e=>(e.ruleId===c.ruleId&&Math.abs(e.annualYear-c.annualYear)<2))&&chosen.filter(e=>e.annualYear===c.annualYear).length<2);
 if(!eligible.length)break;
 const adjusted=c=>c.score+(chosen.length?Math.min(5,Math.min(...chosen.map(e=>Math.abs(+e.start-+c.start)))/(365.25636*DAY))*0.35:0);
 eligible.sort((a,b)=>adjusted(b)-adjusted(a)||b.score-a.score||+a.start-+b.start||a.id.localeCompare(b.id));
 const best=eligible[0];chosen.push(best);typeCounts.set(best.ruleId,(typeCounts.get(best.ruleId)||0)+1);
 }
 return chosen.sort((a,b)=>+a.start-+b.start||a.id.localeCompare(b.id));
}
export function buildLifeHistory(input,A,{asOf=new Date(),onProgress=()=>{}}={}){
 const birthChart=calculate(input,A),birth=new Date(birthChart.date),cutoff=new Date(asOf);
 if(!Number.isFinite(+cutoff)||cutoff<birth||cutoff.getUTCFullYear()>2100)throw Error('Past-event review needs a valid date after birth, no later than 2100.');
 const target=birthChart.planets.find(p=>p.name==='Sun').longitude,firstYear=birth.getUTCFullYear()+12,lastYear=cutoff.getUTCFullYear();
 const candidates=[],annualReturns=[],annualSeries=[];let annualCount=0;
 const returnAt=year=>{const near=new Date(birth);near.setUTCFullYear(year);return solarReturn(target,near,A);};
 let start=firstYear<=lastYear?returnAt(firstYear):null;
 for(let year=firstYear;year<=lastYear;year++){
 if(start>=cutoff)break;
 const end=returnAt(year+1),age=year-birth.getUTCFullYear();
 const annual=chartAt(start,input.lat,input.lon,A),muntha=munthaLongitude(birthChart.ascendant,age),annualSignals=chartSignals(annual,muntha);
 annualReturns.push({year,start,end,age,muntha,ascendant:annual.ascendant});annualCount++;
 annualSeries.push(annualSignalPoint(year,age,start,end,annualSignals));
 const boundaries=[start];for(let m=1;m<12;m++)boundaries.push(solarReturn(wrap(target+30*m),new Date(+start+m*365.25636/12*DAY),A));boundaries.push(end);
 const yearBest=new Map();
 for(let month=0;month<12;month++){
 // Use completed solar months only, never a prediction window extending beyond today.
 if(boundaries[month+1]>cutoff)break;
 const monthly=chartAt(boundaries[month],input.lat,input.lon,A),monthlySignals=chartSignals(monthly);
 const strict=majorEventMatches(annualSignals,monthlySignals,age);
 const exploratory=exploratoryMatches(annualSignals,monthlySignals,age);
 for(const match of [...strict,...exploratory.filter(m=>!strict.some(s=>s.rule.id===m.rule.id))]){
 const {rule,score,annualEvidence,monthlyEvidence}=match;
 const kp=kpTimingCheck(birthChart,rule.id,new Date((+boundaries[month]+ +boundaries[month+1])/2));
 const tier=strict.some(s=>s.rule.id===rule.id)?'stronger':'exploratory';
 if(tier==='exploratory'&&kp.support===0)continue;
 const candidate={id:`history-v4-${year}-${month+1}-${rule.id}`,ruleId:rule.id,domain:rule.id,label:rule.label,kind:rule.kind,title:rule.title,detail:rule.detail,check:rule.check,score:(tier==='stronger'?score+10:score)+kp.support,rawScore:score,tier,kp,age,annualYear:year,start:boundaries[month],end:boundaries[month+1],evidence:{requirements:rule.requires,annual:annualEvidence,monthly:monthlyEvidence,annualReturn:start,monthlyReturn:boundaries[month],muntha,annualAscendant:annual.ascendant,monthlyAscendant:monthly.ascendant}};
 if(!yearBest.has(rule.id)||yearBest.get(rule.id).score<candidate.score)yearBest.set(rule.id,candidate);
 }
 }
 candidates.push(...yearBest.values());start=end;onProgress({completed:year-firstYear+1,total:Math.max(1,lastYear-firstYear+1)});
 }
 const events=selectLifeEvents(candidates);
 const range=adultReviewRange(birth,cutoff);
 // Rank only candidates in the chosen generic adult review window, with
 // exactly the same selector and scores as the full retrospective report.
 const adultCandidates=range?candidates.filter(e=>withinReviewRange(e,range)):[];
 const adultReview=range?{...range,events:selectLifeEvents(adultCandidates),candidateCount:adultCandidates.length,
  annualSeries:annualSeries.filter(p=>p.from>=range.from&&p.to<=range.to)}:null;
 return {adultReview,version:'retrospective-major-4',birth,asOf:cutoff,events,annualReturns,annualCount,candidateCount:candidates.length,requestedCount:10,location:{lat:Number(input.lat),lon:Number(input.lon),assumption:'Birthplace used for every past return. Historical residences are not known.'},selection:'Up to ten distinct claims are ranked from strict annual/monthly matches first and broader exploratory matches second. Exploratory matches require partial KP stellar-period support. KP check is incomplete without Placidus cusps and KP ayanamsa.',limits:['Retrospective hypotheses, not established biography','Solar-month windows are not exact event dates','Past locations assumed; missing historical residence can change houses','Only completed solar months from age twelve onward','KP timing check is partial, not independent validation','This review is not a controlled test of predictive accuracy']};
}
