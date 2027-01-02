import './vendor/astronomy.js';
import {calculate} from './engine.js';
import {buildLifeHistory} from './history.js';
import {buildLongTermForecast} from './long-term.js';
import {buildLifeWindows} from './windows.js';
import {calendarBounds} from './timeline.js';
import {completedAge,defaultHorizon,horizonEnd} from './life-horizons.js';
import {calendarPeriods} from './calendar-periods.js';

self.onmessage=({data})=>{
 try{
  const astronomy=self.Astronomy;
  const asOf=new Date(data.asOf);
  const natal=calculate(data.input,astronomy),birth=new Date(natal.date);
  const age=completedAge(birth,asOf),horizon=defaultHorizon(age);
  const report=buildLifeHistory(data.input,astronomy,{asOf,onProgress:p=>self.postMessage({type:'progress',...p})});
  const future=buildLongTermForecast(data.input,astronomy,{
   start:new Date(data.forecastStart),marakaEnd:horizonEnd(birth,new Date(data.forecastStart),'10'),end:horizonEnd(birth,new Date(data.forecastStart),'lifetime'),location:data.location,onProgress:p=>self.postMessage({type:'future-progress',...p})
  });
  const windows=buildLifeWindows(data.input,astronomy,{
   asOf,location:data.location,unknownBirthTime:data.unknownBirthTime,onProgress:p=>self.postMessage({type:'window-progress',...p})
  });
  const bounds=calendarBounds([...report.events,...windows.events],{from:birth,to:windows.to},report.asOf);
  self.postMessage({type:'period-progress'});
  const periods=bounds?calendarPeriods(natal,bounds.first,bounds.last,astronomy):[];
  self.postMessage({type:'complete',report,future,windows,periods,age,horizon});
 }catch(error){
  self.postMessage({type:'error',message:error.message});
 }
};
