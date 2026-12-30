import {journeyStops,makeBirthSky} from './birth-sky-model.js';

export function setupBirthSky(){
 const panel=document.getElementById('birth-universe');
 if(!panel)return {update(){}};
 const find=selector=>panel.querySelector(selector),host=find('.universe-canvas'),fallback=find('.universe-fallback');
 const stepButtons=[...panel.querySelectorAll('[data-universe-stop]')];
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let latest,api,loading=false,stop=0,selected='Sun',playing=false,timer,orbits=false,inView=false,live=false,liveData=null;
 const planetCopy={
  Sun:'The star at the centre of our Solar System. Its direction sets the daylight side of Earth.',
  Moon:'Earth’s natural satellite. Its nearby position makes the observer’s location especially important.',
  Mercury:'A small, cratered, rocky world, closest to the Sun.',
  Venus:'A rocky world wrapped in a thick, pale cloud layer.',
  Earth:'Our ocean-covered home. The marker follows the birth coordinates, not your current device location.',
  Mars:'A rocky world with iron-rich dust and polar ice.',
  Jupiter:'A gas giant with cloud bands and a long-lived storm.',
  Saturn:'A gas giant surrounded by a broad system of icy rings.',
  Uranus:'A pale blue-green ice giant.',
  Neptune:'A distant blue ice giant, beyond Uranus.',
 };
 function showInfo(name){
  selected=name;find('#universe-body').value=name;
  find('#universe-body-title').textContent=name;find('#universe-body-copy').textContent=planetCopy[name];
  const body=(liveData??latest?.data)?.sky.find(body=>body.name===name);
  find('#universe-body-position').textContent=body?`${!live&&latest.data.unknownTime?'Noon preview · ':''}${body.altitude.toFixed(1)}° ${body.altitude>=0?'above':'below'} the ${live?'live':latest.data.unknownTime?'preview':'birth'} horizon · Azimuth ${body.azimuth.toFixed(1)}° · H${body.house} ${body.sign}`:name==='Earth'?'The observer’s home world.':'';
 }
 function snapshotLabel(){
  if(!latest)return;
  const {data,input,isExample}=latest;
  const place=input.city==='custom'?`${Number(input.lat).toFixed(2)}°, ${Number(input.lon).toFixed(2)}°`:input.city;
  find('#universe-context').textContent=`${isExample?'Example · ':''}${input.name?.trim()?input.name.trim()+' · ':''}${place} · ${input.date} · ${data.unknownTime?'12:00 preview':input.time} (UTC${Number(input.offset)>=0?'+':''}${input.offset})`;
  if(live&&liveData){find('#universe-instant').textContent='LIVE · '+liveData.date.toISOString().slice(0,19).replace('T',' ')+' UTC';find('#universe-unknown-note').hidden=true;return;}
  find('#universe-instant').textContent=data.unknownTime?'Birth time unknown · noon preview':'Birth snapshot · '+data.date.toISOString().slice(0,16).replace('T',' ')+' UTC';
  find('#universe-unknown-note').hidden=!data.unknownTime;
 }
 function renderPositions(data){
  find('#universe-positions').replaceChildren(...data.sky.map(body=>{
   const row=document.createElement('tr');
   for(const value of [body.name,body.altitude.toFixed(1)+'°',body.azimuth.toFixed(1)+'°',body.altitude>=0?'Above horizon':'Below horizon','H'+body.house+' · '+body.sign]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}
   return row;
  }));
 }
 function refreshMeasure(){
  find('#universe-measure').textContent=stop===0?(live?'Galactic orbit accelerated · schematic':'Galaxy overview · schematic'):stop===1?'Planet orbits · constellation sketches · compressed scale':stop===2?'Earth & surrounding planets · enlarged worlds':stop===3||stop===4?'Gold dotted lines: whole-sign houses · blue lines: constellations':'';
 }
 function halt(){playing=false;clearTimeout(timer);if(orbits)api?.setOrbits(false);find('#universe-play').textContent='Play journey';find('#universe-play').setAttribute('aria-pressed','false');}
 function scheduleTour(){
  clearTimeout(timer);
  if(!playing)return;
  timer=setTimeout(()=>{
   if(document.hidden||!inView){halt();return;}
   if(stop===4){halt();return;}
   goTo(stop+1,false);scheduleTour();
  },7500);
 }
 function goTo(index,manual=true){
  if(index<0||index>4)return;
  if(manual)halt();
  stop=index;const mode=journeyStops[index];
  for(const [i,button] of stepButtons.entries())button.setAttribute('aria-pressed',String(i===index));
  find('#universe-scene-title').textContent=mode.title;find('#universe-scene-copy').textContent=mode.description;
  if(index===4&&!live&&latest?.data.unknownTime){find('#universe-scene-title').textContent='A possible sky, until time is known.';find('#universe-scene-copy').textContent='This is the local sky at noon. Set a birth time in Profiles to see the actual birth horizon.';}
  find('#universe-scale').textContent=`0${index+1} / ${mode.label}`;
  find('#universe-back').disabled=index===0;find('#universe-next').disabled=index===4;
  find('#universe-orbits').hidden=index!==1||live;find('#universe-focus').hidden=index!==1&&index!==4;find('#universe-zoom-in').hidden=find('#universe-zoom-out').hidden=index===4;
  find('#universe-interaction').textContent=index===4?'Drag left or right to look around. Choose a planet to face it.':'Drag to explore. Use + and − to change the distance.';
  refreshMeasure();
  if(live) {find('#universe-scene-title').textContent=mode.label+' · live';find('#universe-scene-copy').textContent=index===0?'An accelerated schematic of the Solar System orbiting the galactic centre.':index===1?'Heliocentric planetary positions now, against sketches of the zodiac constellations.':index===2?'Earth’s current rotation, sunlight and planet directions.':'Current sky at the selected birth coordinates, with sidereal whole-sign houses.';}
  if(index===4&&selected==='Earth')selected='Sun';
  for(const option of find('#universe-body').options)option.hidden=index===4&&option.value==='Earth';
  api?.goTo(index);if(index===1&&playing&&!live)api?.setOrbits(true);showInfo(selected);
 }
 async function load(){
  if(loading||api||!latest)return;
  loading=true;find('#universe-play').disabled=true;find('#universe-load').disabled=true;find('#universe-load').textContent='Opening 3D view…';
  try{
   const {createBirthUniverse}=await import('./birth-sky-scene.js');
   const next=await createBirthUniverse(host,latest.data,{inspect:showInfo,motionChanged(value,date){
    orbits=value;find('#universe-orbits').setAttribute('aria-pressed',String(value));find('#universe-orbits').textContent=value?'Pause & return to birth':'Animate orbits';
    if(date)find('#universe-instant').textContent='Time-lapse · '+date.toISOString().slice(0,10)+' · 30 days / second';else snapshotLabel();
   },liveChanged(data){liveData=data;live=!!data;snapshotLabel();renderPositions(data??latest.data);showInfo(selected);refreshMeasure();}});
   api=next;find('#universe-play').disabled=false;find('#universe-live').disabled=false;api.update(latest.data,latest.input,latest.astronomy);api.goTo(stop,true);fallback.hidden=true;
   const canvas=host.querySelector('canvas');
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();halt();api?.dispose();api=null;live=false;liveData=null;find('#universe-live').setAttribute('aria-pressed','false');find('#universe-live').textContent='Show live';snapshotLabel();renderPositions(latest.data);fallback.hidden=false;find('#universe-load-status').textContent='The 3D view paused. Your chart and birth data are safe.';find('#universe-load').textContent='Reopen 3D view';find('#universe-load').disabled=false;},{once:true});
  }catch{
   fallback.hidden=false;find('#universe-load-status').textContent='3D needs WebGL 2 in your browser. You can still explore the birth-sky positions below.';find('#universe-load').textContent='Try 3D again';find('#universe-load').disabled=false;
  }finally{loading=false;}
 }
 find('#universe-load').addEventListener('click',load);
 find('#universe-live').addEventListener('click',async()=>{halt();await load();if(!api)return;api.setLive(!live);find('#universe-live').setAttribute('aria-pressed',String(live));find('#universe-live').textContent=live?'Return to birth':'Show live';goTo(stop,false);});
 for(const [index,button] of stepButtons.entries())button.addEventListener('click',()=>{goTo(index);load();});
 find('#universe-back').addEventListener('click',()=>goTo(stop-1));find('#universe-next').addEventListener('click',()=>{goTo(stop+1);load();});
 find('#universe-play').addEventListener('click',()=>{
  if(playing){halt();return;}
  if(reduced.matches){goTo(stop===4?0:stop+1);load();return;}
  load().then(()=>{if(!api)return;playing=true;goTo(0,false);find('#universe-play').textContent='Pause journey';find('#universe-play').setAttribute('aria-pressed','true');scheduleTour();});
 });
 find('#universe-orbits').addEventListener('click',()=>{const next=!orbits;halt();if(next)api?.goTo(1);api?.setOrbits(next);});
 find('#universe-reset').addEventListener('click',()=>{halt();api?.setOrbits(false);api?.reset();});
 find('#universe-zoom-in').addEventListener('click',()=>{halt();api?.zoom(.8);});find('#universe-zoom-out').addEventListener('click',()=>{halt();api?.zoom(1.25);});
 host.addEventListener('pointerdown',halt);
 find('#universe-focus').addEventListener('click',()=>{halt();api?.lookAt(selected);});
 find('#universe-body').addEventListener('change',event=>{halt();showInfo(event.target.value);api?.lookAt(event.target.value);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)halt();});
 reduced.addEventListener('change',()=>{halt();if(reduced.matches)api?.setOrbits(false);});
 const intersection=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)load();else halt();},{threshold:.01});intersection.observe(host);
 goTo(0);
 return {update(input,astronomy,isExample=false){
  try{
   const data=makeBirthSky(input,astronomy);latest={data,input:{...input},astronomy,isExample};halt();snapshotLabel();
   renderPositions(liveData??data);
   showInfo(selected);api?.update(data,input,astronomy);if(inView)load();
  }catch{find('#universe-context').textContent='Enter complete birth details to set this view.';}
 }};
}
