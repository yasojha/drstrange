import {calculate,chartAt} from './engine.js';
import {solarReturn,solarMonthReturn,munthaLongitude,chartSignals} from './forecast.js';
import {kpTimingCheck} from './kp.js';
import {calendarFlag,isHighSignal,signalLevel,signalLevels} from './calendar-signals.js';
import {milestoneEvidence, milestoneCandidates, selectMilestones} from './milestones.js';
import {travelEvidence, travelSignals, selectTravelWindows, travelTypes} from './travel.js';
const DAY=86400000;
const types=[
 {id:'marriage',label:'Marriage window',minAge:21,maxAge:40,domains:['relationships','home'],title:'A formal partnership has stronger support.',detail:'This period favors a major commitment or change in a formal partnership. It does not establish that a wedding will occur.'},
 {id:'children',label:'Childbirth window',minAge:21,maxAge:50,domains:['learning','home'],title:'A child joining the family has stronger support.',detail:'This window combines family and fifth-house themes. It cannot establish pregnancy, fertility, or a birth date.'},
 {id:'income',label:'Income increase window',minAge:18,maxAge:75,domains:['career','money'],title:'A substantial increase in earned income has stronger support.',detail:'Career and money indications rise together. A routine raise does not count.'},
 {id:'job',label:'Job opportunity window',minAge:18,maxAge:75,domains:['career','workload'],title:'A job opportunity or role change has chart support.',detail:'Career and daily work signals align during this window. It can point to an interview, a new role or a substantial change in responsibilities.'},
 {id:'business',label:'Business start window',minAge:18,maxAge:75,domains:['initiative','career'],title:'Starting an independent business has stronger support.',detail:'Personal initiative and work indications rise together. This does not promise business success.'}
];
const kpRule={children:'first-child',income:'career-leap',job:'first-job',business:'venture-breakthrough',marriage:'marriage'};

const lifeWindowTypes=new Map(types.map(type=>[type.id,type]));
export function lifeWindowCandidate(id,{natal,annual,monthly,age,left,right,year,month,era,visibleEnd=right}){
 const type=lifeWindowTypes.get(id);
 if(!type)return null;
 if(age<type.minAge||age>type.maxAge)return null;
 const rows=type.domains.map(id=>[annual.find(r=>r.id===id),monthly.find(r=>r.id===id)]);
 if(rows.some(pair=>pair.some(r=>!r)||pair[0].positive+pair[1].positive<=pair[0].negative+pair[1].negative))return null;
 const evidence=rows.flatMap(pair=>pair.flatMap(r=>r.evidence.filter(e=>e.kind==='good')));
 if(new Set(evidence.map(e=>e.reason)).size<2)return null;
 const score=rows.flatMap(pair=>pair).reduce((n,r)=>n+r.positive-r.negative,0);
 const kp=kpTimingCheck(natal,kpRule[type.id],new Date((+left+ +right)/2));
 if(score<2)return null;
 const positiveNet=row=>row.positive-row.negative>=1;
 const level=signalLevel(
  rows.every(pair=>pair.every(positiveNet)),kp,
  [0,1].every(index=>rows.some(pair=>positiveNet(pair[index])))
 );
 return {signalLevel:level,strength:level,calendarCategory:'other',solarYear:year,id:`window-${type.id}-${year}-${month}`,type:type.id,label:type.label,title:type.title,detail:type.detail,age,score:score+kp.support,kp,start:left,end:visibleEnd,era,signalSummary:`Annual and monthly return signals in ${type.domains.join(' and ')}; KP timing ${kp.status}.`,evidence};
}

export function rankWindows(candidates,limit=5){
 const picked=[];
 const levelRank=event=>event.signalLevel?signalLevels.indexOf(event.signalLevel):signalLevels.length;
 for(const c of [...candidates].sort((a,b)=>levelRank(a)-levelRank(b)||b.score-a.score||+a.start-+b.start)){
  if(picked.length===limit)break;
  if(picked.some(p=>Math.abs(+p.start-+c.start)<18*30*DAY))continue;
  picked.push(c);
 }
 return picked.map((e,i)=>({...e,strength:e.signalLevel??(i===0?'Strongest':i<3?'Potential':'Lower signal'),rank:i+1})).sort((a,b)=>+a.start-+b.start);
}
export function yearlyMilestones(candidates, alreadySelected) {
 const buckets=Map.groupBy(candidates.filter(event=>isHighSignal(event.strength)),event=>event.solarYear);
 const existing=Map.groupBy(alreadySelected.filter(event=>isHighSignal(event.strength)),event=>event.solarYear);
 return [...buckets].flatMap(([year,events])=>{
  const scheduled=existing.get(year)??[];
  const types=new Set(scheduled.map(event=>event.type));
  const picks=[];
  const ranked=[...events].sort((a,b)=>signalLevels.indexOf(a.strength)-signalLevels.indexOf(b.strength)||
   b.score-a.score||+a.start-+b.start);
  for(const event of ranked){
   if(types.size>=3)break;
   if(types.has(event.type)||[...scheduled,...picks].some(other=>+other.start===+event.start&&calendarFlag(other)===calendarFlag(event)))continue;
   types.add(event.type);
   picks.push(event);
  }
  return picks;
 });
}
export function buildLifeWindows(input,A,{asOf=new Date(),location={lat:input.lat,lon:input.lon},horizonYears=10,onProgress=()=>{}}={}){
 const natal=calculate(input,A),birth=new Date(natal.date),today=new Date(asOf),to=new Date(Date.UTC(today.getUTCFullYear()+horizonYears,today.getUTCMonth(),today.getUTCDate()));
 if(!Number.isFinite(+today)||today<birth||to.getUTCFullYear()>2100)throw Error('Invalid window horizon.');
 const sun=natal.planets.find(p=>p.name==='Sun').longitude,first=Math.max(birth.getUTCFullYear(),Math.min(birth.getUTCFullYear()+12,today.getUTCFullYear()-1)),last=to.getUTCFullYear(),all=[],travel=[],milestones=[];
 const returnAt=year=>{const d=new Date(birth);d.setUTCFullYear(year);return solarReturn(sun,d,A);};
 for(let year=first;year<=last;year++){
  const start=returnAt(year),end=returnAt(year+1);if(start>=to)break;
  const age=year-birth.getUTCFullYear(),past=end<=today,lat=past?input.lat:location.lat,lon=past?input.lon:location.lon;
  const annualChart=chartAt(start,lat,lon,A),muntha=munthaLongitude(natal.ascendant,age);
  const annual=chartSignals(annualChart,muntha);
  const annualTravel=travelEvidence(annualChart,muntha);
  const sameLocation=Number(input.lat)===Number(lat)&&Number(input.lon)===Number(lon);
  const pastAnnualChart=!past&&!sameLocation&&start<today?chartAt(start,input.lat,input.lon,A):annualChart;
  const pastAnnualTravel=pastAnnualChart===annualChart?annualTravel:travelEvidence(pastAnnualChart,muntha);
  const annualMilestones=milestoneEvidence(annualChart,muntha);
  const pastAnnualMilestones=pastAnnualChart===annualChart?annualMilestones:milestoneEvidence(pastAnnualChart,muntha);
  const bounds=[start];for(let m=1;m<12;m++)bounds.push(solarMonthReturn(sun,start,m,A));bounds.push(end);
  for(let month=0;month<12;month++){
   const left=bounds[month],right=bounds[month+1];if(left<birth||left>=to||right>today&&left<today)continue;
   const future=left>=today;if(!future&&right>today)continue;
   const monthlyChart=chartAt(left,lat,lon,A);
   if(future||age>=12){
    const returnChart=!future&&!sameLocation?chartAt(left,input.lat,input.lon,A):monthlyChart;
    milestones.push(...milestoneCandidates({
     natal, annual:future?annualMilestones:pastAnnualMilestones, monthly:milestoneEvidence(returnChart),
     age, start:left, end:new Date(Math.min(+right,+to)), solarYear:year, solarMonth:month, era:future?'future':'past'
    }));
    for(const signal of travelSignals(future?annualTravel:pastAnnualTravel,travelEvidence(returnChart))){
     travel.push({...signal,id:`window-${signal.type}-${year}-${month}`,age,solarYear:year,start:left,end:new Date(Math.min(+right,+to)),era:future?'future':'past'});
    }
   }
   if(age<18)continue;
   const monthly=chartSignals(monthlyChart);
   for(const type of types){
    const candidate=lifeWindowCandidate(type.id,{natal,annual,monthly,age,left,right,year,month,era:future?'future':'past',visibleEnd:new Date(Math.min(+right,+to))});
    if(candidate)all.push(candidate);
   }
  }
  onProgress({completed:year-first+1,total:last-first+1});
 }
 const groups=Object.fromEntries(types.map(t=>[t.id,rankWindows(all.filter(e=>e.type===t.id))]));
 const selectedTravel=selectTravelWindows(travel);
 const travelGroups=Object.fromEntries(travelTypes.map(({id})=>[id,selectedTravel.filter(event=>event.type===id)]));
 const milestoneGroups=selectMilestones(milestones);
 const ranked=[...Object.values(groups).flat(),...Object.values(milestoneGroups).flat()];
 const yearly=yearlyMilestones([...all,...milestones],ranked);
 const events=[...ranked,...yearly,...selectedTravel].sort((a,b)=>+a.start-+b.start);
 return {version:'life-windows-8',asOf:today,to,groups,travelGroups,milestoneGroups,events,
  limits:['Signal strength describes chart evidence, not a probability.',
   'Each solar-return year can show up to two strong and two mild travel windows across all travel types.',
   'Calendar coverage uses additional strong life windows in years with fewer than three supported topics.',
   'Past locations use birthplace; future residence is held fixed',
   'The chart does not establish illnesses, financial losses, or lifespan']};
}
