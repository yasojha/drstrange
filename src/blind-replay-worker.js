import './vendor/astronomy.js';
import {makeReplaySnapshot} from './blind-replay.js';

self.onmessage=({data:{input,options}})=>{
 try{self.postMessage({type:'complete',snapshot:makeReplaySnapshot(input,self.Astronomy,options)});}
 catch(error){self.postMessage({type:'error',message:error.message});}
};
