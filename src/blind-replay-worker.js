import './vendor/astronomy.js';
import {makeReplaySnapshot} from './blind-replay.js';
import {makeProspectiveSnapshot} from './prospective-replay.js';

self.onmessage=({data:{input,options}})=>{
 try{self.postMessage({type:'complete',snapshot:(options.prospective?makeProspectiveSnapshot:makeReplaySnapshot)(input,self.Astronomy,options)});}
 catch(error){self.postMessage({type:'error',message:error.message});}
};
