import {SIGNS} from './engine.js';
import {makeTimeMachine,localMachineDate,instantAtDay,moveMachineMonth,ringPoint,projectPoint,houseTopics,DAY} from './time-machine.js';

const $=s=>document.querySelector(s),panel=$('#time-machine'),svg=$('#machine-scene');
const range=$('#machine-dial'),dateField=$('#machine-date'),timeField=$('#machine-clock');
const colors={Sun:'#ffce83',Moon:'#d1e3ff',Mars:'#f19591',Mercury:'#a9e5bc',Jupiter:'#f7d59b',Venus:'#f3b4e2',Saturn:'#a9b9ee',Rahu:'#c2a2ff',Ketu:'#93dcd8'};
const zodiac=['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
const short={Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke'};
const NS='http://www.w3.org/2000/svg';
const monthFormat=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
let machine,natalKey,instant,frame,playTimer,queued,unknown=false;
let yaw=-.38,pitch=.56,drag;
let selectedHouse=1;
function elem(tag,text,cls){
 const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
}
function appendSvg(tag,attrs,parent,text){
 const n=document.createElementNS(NS,tag);
 for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));
 if(text!==undefined)n.textContent=text;
 parent.append(n);return n;
}
function formatLocal(at,seconds=false){
 const local=new Date(+at+machine.bounds.shift);
 const date=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(local);
 return date+' · '+local.toISOString().slice(11,seconds?19:16);
}
function rangeText(a,b,seconds=false){return formatLocal(a,seconds)+' – '+formatLocal(b,seconds);}
function renderScene(){
 if(!frame)return;
 svg.replaceChildren();
 const chart=frame.natal,ascSign=chart.ascSign;
 const objects=[];
 const point=(longitude,r,z)=>projectPoint(ringPoint(longitude,r,z,ascSign),yaw,pitch);
 function path(r,z,begin=0,end=360){
  const count=Math.max(2,Math.ceil((end-begin)/4)+1);
  return Array.from({length:count},(_,i)=>{const p=point(begin+(end-begin)*i/(count-1),r,z);return (i?'L':'M')+p.x.toFixed(1)+' '+p.y.toFixed(1);}).join(' ');
 }
 function ring(r,z,color,width=1.4,opacity=1){
  appendSvg('path',{d:path(r,z),fill:'none',stroke:color,'stroke-width':width,opacity},svg);
 }
 const outer=1.45,inner=1.03;
 // Fixed houses descend through the two zodiac planes; every sign boundary is exact.
 for(let house=0;house<12;house++){
  const left=ascSign*30+house*30,right=left+30;
  const top=Array.from({length:8},(_,i)=>point(left+(right-left)*i/7,outer,0.26));
  const bottom=Array.from({length:8},(_,i)=>point(right-(right-left)*i/7,outer,-.24));
  const points=[...top,...bottom];
  const depth=points.reduce((sum,p)=>sum+p.depth,0)/points.length;
  objects.push({depth,draw:()=>{
   const selected=house+1===selectedHouse;
   appendSvg('polygon',{points:points.map(p=>p.x+','+p.y).join(' '),fill:selected?'#335d70':'#152c46',opacity:selected?0.35:0.22,stroke:'#42617d','stroke-width':.7},svg);
  }});
  const a=point(left,outer,.26),b=point(left,outer,-.24),c=point(left,inner,-.24),d=point(left,inner,.26);
  objects.push({depth:(a.depth+b.depth)/2,draw:()=>{
   for(const [one,two] of [[a,b],[a,d],[b,c]])appendSvg('line',{x1:one.x,y1:one.y,x2:two.x,y2:two.y,stroke:'#4a6d85','stroke-width':.85,opacity:.8},svg);
  }});
  const label=point(left+15,outer+.13,-.03);
  objects.push({depth:label.depth,draw:()=>{
   appendSvg('text',{x:label.x,y:label.y,'text-anchor':'middle','font-size':14*label.scale,fill:house+1===selectedHouse?'#79e6e1':'#a4b7ce','font-weight':house+1===selectedHouse?700:500},svg,String(house+1)+' '+zodiac[(ascSign+house)%12]+'\uFE0E');
  }});
 }
 for(const item of objects.sort((a,b)=>a.depth-b.depth))item.draw();
 ring(outer,.26,'#8ffff0',1.5,.6);ring(outer,-.24,'#4f789b',1.2,.8);
 ring(inner,-.24,'#a2b5ff',1.7,.85);ring(inner,.26,'#35576c',1,.5);
 // Chronological progress arcs sit at separate heights above the two planetary rings.
 const dashaStart=ascSign*30;
 for(const [r,z,v,color] of [[.84,.80,frame.major.progress,'#c4a3ff'],[.56,.80,frame.minor.progress,'#f4c58e'],[.32,.80,frame.pratyantar.progress,'#79e6e1']]){
  ring(r,z,'#49576f',4,.65);
  if(v>0)appendSvg('path',{d:path(r,z,dashaStart,dashaStart+360*v),stroke:color,'stroke-width':6,'stroke-linecap':'round',fill:'none'},svg);
 }
 const majorCenter=point(0,0,.80);
 appendSvg('text',{x:majorCenter.x,y:majorCenter.y-3,'text-anchor':'middle','font-size':12,fill:'#e5d5ff','font-weight':700},svg,short[frame.period.maha]+' / '+short[frame.period.bhukti]);
 appendSvg('text',{x:majorCenter.x,y:majorCenter.y+11,'text-anchor':'middle','font-size':11,fill:'#79e6e1','font-weight':700},svg,short[frame.pratyantar.pratyantar]);
 // Planet positions use exact longitude; label callouts may move to avoid collisions.
 const markers=[];
 for(const [kind,planets,r,z] of [['natal',chart.planets,inner,-.24],['transit',frame.planets,outer,.26]]){
  for(const p of planets){
   const dot=point(p.longitude,r,z),target=point(p.longitude,r+(kind==='transit'?0.10:-0.13),z);
   markers.push({p,kind,dot,target});
  }
 }
 markers.sort((a,b)=>a.dot.depth-b.dot.depth);
 const placed=[];
 for(const {p,kind,dot,target} of markers){
  const color=kind==='natal'?'#b1baff':colors[p.name];
  appendSvg('circle',{cx:dot.x,cy:dot.y,r:kind==='natal'?4.5:6,fill:kind==='natal'?'#111b2d':color,stroke:color,'stroke-width':2},svg);
  let label={x:target.x,y:target.y};
  // Declutter text without changing the underlying position.
  for(let i=0;i<10&&placed.some(other=>Math.abs(other.x-label.x)<42&&Math.abs(other.y-label.y)<17);i++)label={...label,y:label.y+(i%2===0?18:-36)};
  placed.push(label);
  appendSvg('line',{x1:dot.x,y1:dot.y,x2:label.x,y2:label.y,stroke:color,opacity:.7,'stroke-width':1},svg);
  const marker=appendSvg('text',{x:label.x,y:label.y+4,'text-anchor':'middle',fill:color,'font-size':15,'font-weight':700,'paint-order':'stroke',stroke:'#0b1426','stroke-width':3},svg,(kind==='natal'?'N ':'')+short[p.name]);
  appendSvg('title',{},marker,p.name+' · '+SIGNS[p.sign]+' '+p.degree.toFixed(2)+'° · H'+p.house);
 }
 const label=point(ascSign*30+15,outer+.22,-.24);
 appendSvg('text',{x:label.x,y:label.y+18,'text-anchor':'middle',fill:'#83e8dd','font-size':12,'font-weight':700},svg,'ASC');
}
function evidence(row,kind){
 if(!row)return [];
 return [...new Set(row.evidence.filter(e=>e.kind===kind).map(e=>(e.chart==='annual'?'Annual: ':'Solar month: ')+e.reason))];
}
function renderTheme(){
 const theme=frame.theme;
 $('#machine-month').textContent=monthFormat.format(new Date(+theme.from+machine.bounds.shift));
 $('#machine-quick-month').textContent=$('#machine-month').textContent;
 $('#machine-quick-good').textContent='Supportive theme · '+(theme.good?.label??'No clear theme');
 $('#machine-quick-watch').textContent='Challenging theme · '+(theme.watch?.label??'No clear theme');
 $('#machine-age-note').hidden=!theme.limitedForChild;
 // Rank support and pressure separately rather than inventing a single decisive prediction.
 for(const [id,row,kind] of [['support',theme.good,'good'],['pressure',theme.watch,'watch']]){
  $('#machine-'+id+'-title').textContent=row?.label??'No clear theme';
  const list=$('#machine-'+id+'-evidence');
  list.replaceChildren(...evidence(row,kind).slice(0,8).map(text=>elem('li',text)));
 }
 const moonHouse=frame.saturnFromMoon;
 const saturnPhase=({12:'Shani Sade Sati · Rising phase',1:'Shani Sade Sati · Peak phase',2:'Shani Sade Sati · Setting phase',4:'Shani Dhaiya · Fourth from the Moon',8:'Shani Dhaiya · Eighth from the Moon'})[moonHouse];
 $('#machine-saturn').textContent='Saturn · '+SIGNS[frame.saturn.sign]+' · House '+frame.saturn.house;
 $('#machine-saturn-phase').textContent=saturnPhase||'Saturn from natal Moon · House '+moonHouse;
 $('#machine-jupiter').textContent='Jupiter · '+SIGNS[frame.jupiter.sign]+' · House '+frame.jupiter.house;
 $('#machine-jupiter-theme').textContent=houseTopics[frame.jupiter.house-1];
 const {period,major,minor,pratyantar}=frame;
 for(const [id,data,start,end] of [['major',major,period.start,period.end],['minor',minor,period.subStart,period.subEnd],['pratyantar',pratyantar,pratyantar.pratyantarStart,pratyantar.pratyantarEnd]]){
  $('#machine-'+id+'-name').textContent=data.planet.name;
  $('#machine-'+id+'-dates').textContent=rangeText(start,end,id==='pratyantar');
  $('#machine-'+id+'-house').textContent='Natal house '+data.planet.house+' · '+houseTopics[data.planet.house-1];
  $('#machine-'+id+'-progress').value=data.progress*100;
 }
 $('#machine-pratyantar-rows').replaceChildren(...frame.pratyantarSchedule.map(row=>{
  const active=row.pratyantar===pratyantar.pratyantar;
  const tr=elem('tr',undefined,active?'machine-active-period':'');
  if(active)tr.setAttribute('aria-current','true');
  const duration=((+row.pratyantarEnd-+row.pratyantarStart)/DAY).toFixed(1);
  for(const value of [row.pratyantar,formatLocal(row.pratyantarStart,true),formatLocal(row.pratyantarEnd,true),duration,active?'Active':'—'])tr.append(elem('td',value));
  return tr;
 }));
}
function renderHouse(){
 if(!frame)return;
 $('#machine-house-theme').textContent='House '+selectedHouse+' · '+houseTopics[selectedHouse-1]+' · '+SIGNS[(frame.natal.ascSign+selectedHouse-1)%12];
 for(const [id,planets] of [['natal',frame.natal.planets],['transit',frame.planets]]){
  const members=planets.filter(p=>p.house===selectedHouse);
  $('#machine-'+id+'-house-planets').textContent=members.map(p=>p.name).join(', ')||'None';
 }
}
function renderPositions(){
 const tbody=$('#machine-positions');
 tbody.replaceChildren(...frame.planets.map(p=>{
  const natal=frame.natal.planets.find(n=>n.name===p.name),tr=elem('tr');
  const coordinate=q=>SIGNS[q.sign]+' '+q.degree.toFixed(2)+'° · H'+q.house;
  for(const v of [p.name,coordinate(natal),coordinate(p)])tr.append(elem('td',v));
  return tr;
 }));
}
function syncInputs(){
 const selected=localMachineDate(instant,machine.bounds);
 range.value=String(selected.index);dateField.value=selected.date;timeField.value=selected.time;
 range.setAttribute('aria-valuetext',formatLocal(instant));
 $('#machine-selected').textContent=formatLocal(instant);
 $('#machine-prev').disabled=+instant<=+machine.bounds.birth;
 $('#machine-next').disabled=+instant>=+machine.bounds.until;
}
function draw(){
 queued=undefined;
 try{
  frame=machine.at(instant);syncInputs();renderScene();renderPositions();renderTheme();renderHouse();
  $('#machine-error').hidden=true;$('#machine-output').hidden=false;
 }catch(error){
  $('#machine-error').textContent=error.message;$('#machine-error').hidden=false;$('#machine-output').hidden=true;
  stopPlay();
 }
}
function requestDraw(value){
 instant=value;syncInputs();
 if(queued!==undefined)cancelAnimationFrame(queued);
 queued=requestAnimationFrame(draw);
}
function stopPlay(){
 clearInterval(playTimer);playTimer=undefined;$('#machine-play').textContent='Play months';
 $('#machine-play').setAttribute('aria-pressed','false');
}
function jumpMonth(count){
 const next=moveMachineMonth(instant,machine.bounds,count);
 if(+next===+instant){stopPlay();return;}
 requestDraw(next);
}
range.addEventListener('input',()=>{stopPlay();const i=Number(range.value);requestDraw(i===0?new Date(machine.bounds.birth):i===machine.bounds.days?new Date(machine.bounds.until):instantAtDay(i,machine.bounds,timeField.value||'12:00'));});
function readDate(){
 if(!dateField.reportValidity()||!timeField.reportValidity()||!dateField.value||!timeField.value)return;
 const index=Math.round((+new Date(dateField.value+'T00:00:00Z')-machine.bounds.startDay)/DAY);
 if(!Number.isFinite(index))return;
 stopPlay();requestDraw(instantAtDay(index,machine.bounds,timeField.value));
}
$('#machine-go').addEventListener('click',readDate);
 for(const input of [dateField,timeField])input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();readDate();}});
$('#machine-prev').addEventListener('click',()=>{stopPlay();jumpMonth(-1);});
$('#machine-next').addEventListener('click',()=>{stopPlay();jumpMonth(1);});
$('#machine-birth').addEventListener('click',()=>{stopPlay();requestDraw(new Date(machine.bounds.birth));});
$('#machine-now').addEventListener('click',()=>{stopPlay();requestDraw(new Date(Math.max(+machine.bounds.birth,Math.min(Date.now(),+machine.bounds.until))));});
$('#machine-end').addEventListener('click',()=>{stopPlay();requestDraw(new Date(machine.bounds.until));});
$('#machine-play').addEventListener('click',()=>{
 if(playTimer){stopPlay();return;}
 if(+instant>=+machine.bounds.until)requestDraw(new Date(machine.bounds.birth));
 $('#machine-play').textContent='Pause';$('#machine-play').setAttribute('aria-pressed','true');
 playTimer=setInterval(()=>jumpMonth(1),850);
});
function turn(dx,dy=0){yaw+=dx;pitch=Math.max(.18,Math.min(1.45,pitch+dy));renderScene();}
$('#machine-turn-left').addEventListener('click',()=>turn(-.25));
$('#machine-turn-right').addEventListener('click',()=>turn(.25));
$('#machine-reset-view').addEventListener('click',()=>{yaw=-.38;pitch=.56;renderScene();});
svg.addEventListener('pointerdown',event=>{drag={x:event.clientX,y:event.clientY,id:event.pointerId};svg.setPointerCapture(event.pointerId);});
svg.addEventListener('pointermove',event=>{
 if(!drag||drag.id!==event.pointerId)return;
 turn((event.clientX-drag.x)*.008,(event.clientY-drag.y)*.007);drag={x:event.clientX,y:event.clientY,id:event.pointerId};
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,()=>{drag=undefined;});
svg.addEventListener('keydown',event=>{
 const delta={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[event.key];
 if(delta){event.preventDefault();turn(...delta);}
});
const selectHouse=$('#machine-house');
for(let i=1;i<=12;i++)selectHouse.add(new Option('House '+i,String(i)));
selectHouse.addEventListener('change',()=>{selectedHouse=Number(selectHouse.value);renderHouse();renderScene();});
panel.addEventListener('click',event=>{if(event.target.closest('.widget-toggle')&&panel.classList.contains('widget-collapsed'))stopPlay();});
if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stopPlay();}).observe(panel);
panel.addEventListener('widgetchange',()=>{if(panel.classList.contains('widget-collapsed'))stopPlay();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay();});
export function setMachineUnknown(value){unknown=value;$('#machine-unknown').hidden=!unknown;}
export function renderTimeMachine(natal,input,A){
 const key=JSON.stringify([natal.date,natal.ascendant,input.lat,input.lon,input.offset]);
 if(key===natalKey)return;
 try{
  const previous=instant,old=machine;
  stopPlay();
  machine=makeTimeMachine(natal,input,A);
  natalKey=key;
  panel.hidden=false;$('#machine-controls').hidden=false;
  const {birth,until,days,startDate,endDate}=machine.bounds;
  range.min='0';range.max=String(days);dateField.min=startDate;dateField.max=endDate;
  $('#machine-start-label').textContent=startDate;$('#machine-end-label').textContent=endDate;
  // Keep the viewed date on birth-time edits, but reset to today for another birth date.
  const sameBirthDay=old?.bounds.startDate===startDate;
  const desired=sameBirthDay&&previous?+previous:Date.now();
  instant=new Date(Math.max(+birth,Math.min(+until,desired)));
  syncInputs();draw();
 }catch(error){
  panel.hidden=false;$('#machine-controls').hidden=true;$('#machine-output').hidden=true;
  $('#machine-error').textContent=error.message;$('#machine-error').hidden=false;
 }
}
