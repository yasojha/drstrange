import {replayMonthLimits,makeReplaySnapshot,replayEventTypes} from './blind-replay.js';
import {isHighSignal} from './calendar-signals.js';

const FORMAT='v-dimensions-prospective-v1';
const monthNumber=key=>{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key))throw Error('Enter a valid month and year.');
 const [y,m]=key.split('-').map(Number);return y*12+m-1;
};
const monthKey=n=>String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');
const localMonth=(asOf,offset)=>{
 const d=new Date(+asOf+Number(offset)*3600000);
 if(!Number.isFinite(+d))throw Error('Choose a review interval.');
 return d.getUTCFullYear()*12+d.getUTCMonth();
};
export function prospectiveLimits(chart,type,asOf=new Date()){
 // The existing replay age gate is reused, with its upper bound evaluated at
 // the end of the supported calendar rather than at today's date.
 const eligible=replayMonthLimits(chart,type,new Date('2101-02-01T00:00:00Z'));
 if(!eligible)return null;
 const now=localMonth(asOf,chart.offset);
 const first=Math.max(now+1,monthNumber(eligible.first));
 const last=Math.min(now+12,monthNumber(eligible.last));
 return first<=last?{first:monthKey(first),last:monthKey(last),suggestedTo:monthKey(Math.min(last,first+5))}:null;
}
export function prospectiveMonths(chart,type,from,to,asOf=new Date()){
 const bounds=prospectiveLimits(chart,type,asOf),a=monthNumber(from),b=monthNumber(to);
 if(!bounds||from<bounds.first||to>bounds.last||a>b)throw Error('Choose whole future months within the next 12 months and event age range.');
 return Array.from({length:b-a+1},(_,i)=>monthKey(a+i));
}
function periodEnd(to,offset){
 const n=monthNumber(to)+1;
 return new Date(Date.UTC(Math.floor(n/12),n%12,1)-Number(offset)*3600000);
}
export function makeProspectiveSnapshot(chart,A,{type,from,to,asOf=new Date()}){
 prospectiveMonths(chart,type,from,to,asOf);
 // The ordinary evaluator clips months at asOf. Use the exact end of
 // the proposed horizon, not an observed outcome, to score full months.
 return makeReplaySnapshot(chart,A,{type,from,to,asOf:periodEnd(to,chart.offset)});
}
async function digest(payload){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function createProspectiveArchive(snapshot,asOf=new Date()){
 const frozen=JSON.parse(JSON.stringify(snapshot));
 prospectiveMonths(frozen.chart,frozen.type,frozen.from,frozen.to,asOf);
 const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const payload={format:FORMAT,createdAt:asOf.toISOString(),salt,snapshot:frozen};
 return {payload,sha256:await digest(payload)};
}
export async function readProspectiveArchive(archive,asOf=new Date(),expectedDigest=''){
 const p=archive?.payload,s=p?.snapshot;
 const invalid=()=>Error('Invalid or changed forecast file.');
 if(p?.format!==FORMAT||!s||!/^[a-f0-9]{64}$/.test(archive.sha256??'')||
    !/^[a-f0-9]{32}$/.test(p.salt??'')||typeof p.createdAt!=='string'||
    !Number.isFinite(+new Date(p.createdAt))||+new Date(p.createdAt)>+asOf||
    typeof s.version!=='string'||!s.version||s.threshold!=='Strong or Super Strong'||
    !replayEventTypes.some(e=>e.id===s.type)||!s.chart||typeof s.chart.date!=='string'||
    typeof s.chart.time!=='string'||!Number.isFinite(Number(s.chart.offset))||
    Number(s.chart.offset)<-12||Number(s.chart.offset)>14||!Number.isFinite(Number(s.chart.lat))||
    Math.abs(Number(s.chart.lat))>65||!Number.isFinite(Number(s.chart.lon))||
    Math.abs(Number(s.chart.lon))>180||!Array.isArray(s.months))throw invalid();
 if(await digest(p)!==archive.sha256)throw invalid();
 const expected=String(expectedDigest).trim().toLowerCase();
 if(expected&&expected!==archive.sha256)throw Error('Saved checksum does not match the forecast file.');

 let months;
 try{months=prospectiveMonths(s.chart,s.type,s.from,s.to,new Date(p.createdAt));}
 catch{throw invalid();}
 if(s.months.length!==months.length||s.months.some((row,i)=>row?.month!==months[i]||
    ![null,'Mid','Strong','Super Strong'].includes(row.level)||row.flagged!==isHighSignal(row.level)||
    (row.level===null?row.window!==null:
     !row.window||typeof row.window.start!=='string'||typeof row.window.end!=='string'||
     !Number.isFinite(+new Date(row.window.start))||!Number.isFinite(+new Date(row.window.end))||
     +new Date(row.window.start)>=+new Date(row.window.end)||!Array.isArray(row.window.evidence)||
     row.window.evidence.some(item=>typeof item!=='string'&&typeof item?.reason!=='string'))))throw invalid();
 // Rule changes never trigger recalculation. Stored predictions are compared
 // as recorded, with the archived rule version.
 const snapshot={...s,label:replayEventTypes.find(e=>e.id===s.type).label};
 const ready=+asOf>=+periodEnd(s.to,s.chart.offset);
 return {snapshot,ready,reviewAfter:periodEnd(s.to,s.chart.offset).toISOString(),createdAt:p.createdAt,sha256:archive.sha256,matchedSavedDigest:Boolean(expected)};
}
