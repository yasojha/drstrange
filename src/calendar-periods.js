import {SIGNS,siderealLongitude} from './engine.js';
import {vimshottariMahadashas,vimshottariAntardashas} from './kp.js';

const DAY=86_400_000;
const transitLabels={
 11:{kind:'sade-sati',phase:'Rising phase',position:'12th'},
 0:{kind:'sade-sati',phase:'Peak phase',position:'1st'},
 1:{kind:'sade-sati',phase:'Setting phase',position:'2nd'},
 3:{kind:'dhaiya',phase:'Fourth from the Moon',position:'4th'},
 7:{kind:'dhaiya',phase:'Eighth from the Moon',position:'8th'}
};

const intersects=(period,from,to)=>period.start<to&&period.end>from;

function saturnTransits(moonSign,from,to,astronomy){
 // Search beyond the displayed months so a clipped strip retains its complete dates.
 const begin=+from-10*366*DAY;
 const limit=+to+10*366*DAY;
 const signAt=instant=>Math.floor(siderealLongitude('Saturn',new Date(instant),astronomy)/30);
 const periods=[];
 let start=begin,sign=signAt(begin);
 function finish(end){
  const transit=transitLabels[(sign-moonSign+12)%12];
  if(!transit)return;
  const phase={...transit,sign:SIGNS[sign],start:new Date(start),end:new Date(end)};
  const previous=periods.at(-1);
  if(transit.kind==='sade-sati'&&previous?.kind===transit.kind&&+previous.end===start){
   previous.end=phase.end;
   previous.phases.push(phase);
   return;
  }
  periods.push({
   id:`${transit.kind}-${start}`,lane:'saturn',kind:transit.kind,
   label:transit.kind==='sade-sati'?'Shani Sade Sati':`Shani Dhaiya · ${transit.position}`,
   start:phase.start,end:phase.end,phases:[phase],moonSign:SIGNS[moonSign]
  });
 }
 for(let lower=begin;lower<limit;){
  const upper=Math.min(lower+DAY,limit);
  const nextSign=signAt(upper);
  if(nextSign!==sign){
   let lo=lower,hi=upper;
   while(hi-lo>1000){
    const mid=Math.floor((hi+lo)/2);
    if(signAt(mid)===sign)lo=mid;
    else hi=mid;
   }
   finish(hi);
   start=hi;
   sign=nextSign;
  }
  lower=upper;
 }
 finish(limit);
 return periods.filter(period=>intersects(period,from,to));
}

export function calendarPeriods(natal,from,to,astronomy){
 const moon=natal.planets.find(planet=>planet.name==='Moon');
 const majorPeriods=[],minorPeriods=[];
 for(const major of vimshottariMahadashas(moon.longitude,new Date(natal.date))){
  if(major.start>=to)break;
  if(!intersects(major,from,to))continue;
  const {maha,start,end}=major;
  majorPeriods.push({id:`mahadasha-${+start}`,kind:'mahadasha',lane:'mahadasha',label:maha,maha,start,end});
  for(const minor of vimshottariAntardashas(major)){
   const {bhukti,subStart,subEnd}=minor;
   const period={
    id:`antardasha-${+subStart}`,kind:'antardasha',lane:'antardasha',label:bhukti,
    maha,bhukti,start:subStart,end:subEnd
   };
   if(intersects(period,from,to))minorPeriods.push(period);
  }
 }
 return [...saturnTransits(moon.sign,from,to,astronomy),...majorPeriods,...minorPeriods];
}
