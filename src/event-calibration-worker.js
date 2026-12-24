import './vendor/astronomy.js';
import {calibrateEvents} from './event-calibration.js';

self.onmessage=({data:{input,options}})=>{
 try{
  const report=calibrateEvents(input,self.Astronomy,{...options,onProgress:(completed,total)=>{
   self.postMessage({type:'progress',completed,total});
  }});
  self.postMessage({type:'complete',report});
 }catch(error){
  self.postMessage({type:'error',message:error.message});
 }
};
