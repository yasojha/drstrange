import {SIGNS,chartAt,houseOf,wrap} from './engine.js';
import {planetaryPeriod,pratyantardashaAt,vimshottariPratyantardashas} from './kp.js';
import {solarReturn,solarLongitude,solarMonthReturn,munthaLongitude,segmentSignals} from './forecast.js';

export const DAY=86400000;
const limit=new Date('2100-12-31T23:59:00Z');
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const midnight=date=>Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate());
const dateString=date=>date.toISOString().slice(0,10);
export const houseTopics=['Self & identity','Values & resources','Courage & communication','Home & belonging','Creativity & learning','Work & routines','Partnerships','Change & depth','Beliefs & exploration','Work & contribution','Community & aspirations','Rest & inner life'];

export function timeMachineBounds(natal,offset,now=new Date()){
 const birth=new Date(natal.date),shift=Number(offset)*3600000;
 const todayLocal=new Date(+now+shift),birthLocal=new Date(+birth+shift);
 const year=todayLocal.getUTCFullYear()+10;
 const day=Math.min(todayLocal.getUTCDate(),new Date(Date.UTC(year,todayLocal.getUTCMonth()+1,0)).getUTCDate());
 const until=new Date(Math.min(+limit,+new Date(Date.UTC(year,todayLocal.getUTCMonth(),day,todayLocal.getUTCHours(),todayLocal.getUTCMinutes()))-shift));
 if(birth>until)throw Error('Birth date is beyond the supported time-machine range.');
 const startDay=midnight(birthLocal),lastDay=midnight(new Date(+until+shift));
 return {birth,until,shift,startDay,days:Math.round((lastDay-startDay)/DAY),startDate:dateString(birthLocal),endDate:dateString(new Date(+until+shift))};
}
export function localMachineDate(instant,bounds){
 const local=new Date(+instant+bounds.shift);
 return {date:dateString(local),time:local.toISOString().slice(11,16),index:Math.round((midnight(local)-bounds.startDay)/DAY)};
}
export function instantAtDay(index,bounds,localTime='12:00'){
 if(!/^\d{2}:\d{2}$/.test(localTime))throw Error('Enter a valid time.');
 const [hour,minute]=localTime.split(':').map(Number);
 if(hour>23||minute>59)throw Error('Enter a valid time.');
 const day=clamp(Math.round(index),0,bounds.days);
 const instant=bounds.startDay+day*DAY+(hour*60+minute)*60000-bounds.shift;
 return new Date(clamp(instant,+bounds.birth,+bounds.until));
}

export function moveMachineMonth(instant,bounds,count){
 const local=new Date(+instant+bounds.shift);
 const day=local.getUTCDate();
 local.setUTCDate(1);
 local.setUTCMonth(local.getUTCMonth()+count);
 const maxDay=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,0)).getUTCDate();
 local.setUTCDate(Math.min(day,maxDay));
 return new Date(clamp(+local-bounds.shift,+bounds.birth,+bounds.until));
}

export function makeTimeMachine(natal,input,A,now=new Date()){
 const bounds=timeMachineBounds(natal,input.offset,now);
 const {birth,shift}=bounds;
 const target=natal.planets.find(p=>p.name==='Sun').longitude;
 const moon=natal.planets.find(p=>p.name==='Moon');
 const birthYear=birth.getUTCFullYear();
 const boundsByYear=new Map(),returns=new Map(),themeCache=new Map();
 function annualReturn(year){
  if(!returns.has(year)){
   if(year===birthYear)returns.set(year,birth);
   else{
    const near=new Date(birth);near.setUTCFullYear(year);
    returns.set(year,solarReturn(target,near,A));
   }
  }
  return returns.get(year);
 }
 function yearData(year){
  if(!boundsByYear.has(year)){
   const start=annualReturn(year),end=annualReturn(year+1);
   boundsByYear.set(year,{start,end,chart:chartAt(start,input.lat,input.lon,A),
    muntha:munthaLongitude(natal.ascendant,year-birthYear),segments:new Map(),boundaries:new Map([[0,start],[12,end]])});
  }
  return boundsByYear.get(year);
 }
 function monthlyThemes(at){
  const local=new Date(+at+shift),year=local.getUTCFullYear(),month=local.getUTCMonth();
  const key=year+'-'+month;
  if(themeCache.has(key))return themeCache.get(key);
  const from=new Date(Math.max(+birth,Date.UTC(year,month,1)-shift)),to=new Date(Date.UTC(year,month+1,1)-shift);
  const rows=new Map();
  for(let y=Math.max(birthYear,from.getUTCFullYear()-1);y<=to.getUTCFullYear();y++){
   const start=annualReturn(y),end=annualReturn(y+1);
   if(end<=from||start>=to)continue;
   const annual=yearData(y);
   const boundary=m=>{
    if(!annual.boundaries.has(m))annual.boundaries.set(m,solarMonthReturn(target,start,m,A));
    return annual.boundaries.get(m);
   };
   // The solar angle estimates the current return month; include its neighbor for boundary rounding.
   const firstMonth=from<=start?0:Math.max(0,Math.floor(wrap(solarLongitude(from,A)-target)/30)-1);
   for(let m=firstMonth;m<12;m++){
    const left=boundary(m);if(left>=to)break;
    const right=boundary(m+1);
    const overlap=Math.min(+right,+to)-Math.max(+left,+from);
    if(overlap<=0)continue;
    if(!annual.segments.has(m)){
     annual.segments.set(m,segmentSignals(annual,chartAt(left,input.lat,input.lon,A)));
    }
    const weight=overlap/(+to-+from);
    for(const signal of annual.segments.get(m)){
     if(!rows.has(signal.id))rows.set(signal.id,{...signal,positive:0,negative:0,evidence:[]});
     const row=rows.get(signal.id);
     row.positive+=signal.positive*weight;
     row.negative+=signal.negative*weight;
     if(signal.positive||signal.negative)row.evidence.push(...signal.evidence);
    }
   }
  }
  const age=(+from-+birth)/(365.2425*DAY);
  const allowed=[...rows.values()].filter(row=>age>=18||['home','learning','initiative'].includes(row.id));
  const choose=kind=>allowed.filter(row=>row[kind]>0).sort((a,b)=>b[kind]-a[kind]||a.id.localeCompare(b.id))[0]??null;
  const result={from,to,good:choose('positive'),watch:choose('negative'),age:Math.max(0,age),limitedForChild:age<18};
  themeCache.set(key,result);
  return result;
 }
 function at(instant){
  if(+instant<+birth||+instant>+bounds.until)throw Error('Choose a date in the time-machine range.');
  const transit=chartAt(instant,input.lat,input.lon,A);
  const planets=transit.planets.map(p=>({...p,house:houseOf(p.longitude,natal.ascendant)}));
  const period=planetaryPeriod(moon.longitude,birth,instant);
  const sub=pratyantardashaAt(period,instant);
  const natalLord=name=>natal.planets.find(p=>p.name===name);
  const progress=(a,b)=>clamp((+instant-+a)/(+b-+a),0,1);
  const saturn=planets.find(p=>p.name==='Saturn'),jupiter=planets.find(p=>p.name==='Jupiter');
  const saturnFromMoon=(saturn.sign-moon.sign+12)%12+1;
  return {instant,natal,planets,period,
   major:{planet:natalLord(period.maha),progress:progress(period.start,period.end)},
   minor:{planet:natalLord(period.bhukti),progress:progress(period.subStart,period.subEnd)},
   pratyantar:{...sub,planet:natalLord(sub.pratyantar),progress:progress(sub.pratyantarStart,sub.pratyantarEnd)},
   pratyantarSchedule:[...vimshottariPratyantardashas(period)],
   saturn,jupiter,saturnFromMoon,theme:monthlyThemes(instant),
   age:Math.floor((+instant-+birth)/(365.2425*DAY))};
 }
 return {bounds,at,monthlyThemes};
}

// 3D geometry is schematic (not heliocentric distances). Angles remain sidereal longitudes.
export function ringPoint(longitude,radius,height,ascSign){
 const angle=(longitude-ascSign*30-15)*Math.PI/180;
 return {x:-Math.cos(angle)*radius,y:-Math.sin(angle)*radius,z:height};
}
export function projectPoint(point,yaw,pitch,{cx=360,cy=245,scale=182}={}){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
 const x=point.x*c-point.y*s,y=point.x*s+point.y*c;
 const vertical=y*st-point.z*ct,depth=y*ct+point.z*st;
 const perspective=5/(5-depth);
 return {x:cx+x*scale*perspective,y:cy+vertical*scale*perspective,depth,scale:perspective};
}
