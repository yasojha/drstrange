import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeBirthSky,makeLiveSky,zodiacAsterisms,starDirection,dateStarDirection} from './birth-sky-model.js';
import {planetTexture,earthTexture,glowTexture,ringTexture,seededRandom,starTexture} from './birth-sky-textures.js';

const sizes={Sun:1.85,Mercury:.34,Venus:.65,Earth:.7,Moon:.38,Mars:.45,Jupiter:1.35,Saturn:1.15,Uranus:.88,Neptune:.85};
const V=values=>new THREE.Vector3(...values);
const solarOrigin=new THREE.Vector3(2250,35,-1460);
const earthRadius=3;
const ease=value=>value*value*(3-2*value);

export async function createBirthUniverse(host,initialData,{inspect=()=>{},motionChanged=()=>{},liveChanged=()=>{}}={}){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',logarithmicDepthBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setClearColor(0x080b0e);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','Interactive 3D journey from the Milky Way to the birth sky');canvas.setAttribute('role','img');
 host.prepend(canvas);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(46,1,.001,60000);
 const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.07;controls.enablePan=false;controls.enableZoom=false;
 const ambient=new THREE.AmbientLight(0xc9d4dc,.65);scene.add(ambient);
 const sunLight=new THREE.PointLight(0xffe4b9,210,230,2);sunLight.position.copy(solarOrigin);scene.add(sunLight);
 const localLight=new THREE.DirectionalLight(0xfff1d8,2.7);localLight.visible=false;scene.add(localLight,localLight.target);
 const glow=glowTexture(),rings=ringTexture(),starMap=starTexture(),maps=new Map();
 for(const name of Object.keys(sizes))maps.set(name,planetTexture(name));
 try{maps.get('Earth').dispose();maps.set('Earth',await earthTexture());}catch(error){renderer.dispose();controls.dispose();canvas.remove();for(const map of maps.values())map.dispose();glow.dispose();rings.dispose();starMap.dispose();throw error;}
 const sphere=new THREE.SphereGeometry(1,48,32);
 function globe(name,radius){
  const group=new THREE.Group();
  const material=name==='Sun'?new THREE.MeshBasicMaterial({map:maps.get(name),color:0xffe1a3}):new THREE.MeshStandardMaterial({map:maps.get(name),roughness:.9,metalness:0});
  const body=new THREE.Mesh(sphere,material);body.scale.setScalar(radius);body.userData.name=name;group.add(body);group.userData.body=body;group.userData.name=name;
  if(name==='Saturn'){
   const ring=new THREE.Mesh(new THREE.RingGeometry(radius*1.3,radius*2.2,96),new THREE.MeshStandardMaterial({map:rings,side:THREE.DoubleSide,transparent:true,roughness:1,depthWrite:false}));
   ring.rotation.x=-Math.PI/2;ring.rotation.z=.43;ring.userData.name=name;group.add(ring);
  }
  if(name==='Sun'){
   const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.75}));halo.scale.setScalar(radius*7);group.add(halo);
  }
  return group;
 }
 function points(positions,colors,size,opacity=1){
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  if(colors)geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const material=new THREE.PointsMaterial({size,sizeAttenuation:true,color:0xd0d7df,vertexColors:!!colors,map:starMap,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending});
  return new THREE.Points(geometry,material);
 }
 const random=seededRandom(1969),starsPositions=[];
 for(let i=0;i<2500;i++){
  const z=random()*2-1,theta=random()*Math.PI*2,r=10500+random()*3500;
  starsPositions.push(Math.sqrt(1-z*z)*Math.cos(theta)*r,z*r,Math.sqrt(1-z*z)*Math.sin(theta)*r);
 }
 const stars=points(starsPositions,null,15,.75);scene.add(stars);
 const galaxy=new THREE.Group(),galaxyPositions=[],galaxyColors=[];
 for(let i=0;i<18000;i++){
  const r=Math.pow(random(),.65)*4500,arm=i%4,angle=arm*Math.PI/2+r*.0015+(random()-.5)*(.3+1.5*(1-r/4500));
  const spread=(random()-.5)*(80+230*(1-r/4500));
  galaxyPositions.push(Math.cos(angle)*r,spread,Math.sin(angle)*r*.8);
  const warmth=1-r/4500,brightness=.45+random()*.55;
  galaxyColors.push(brightness*(.76+warmth*.24),brightness*(.78+warmth*.12),brightness*(.88-warmth*.2));
 }
 galaxy.add(points(galaxyPositions,galaxyColors,58,1));
 const core=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,transparent:true,depthWrite:false,opacity:.65,blending:THREE.AdditiveBlending}));core.scale.set(2200,1600,1);galaxy.add(core);scene.add(galaxy);
 const ourSun=new THREE.Mesh(new THREE.SphereGeometry(17,16,12),new THREE.MeshBasicMaterial({color:0xe9d7b4}));ourSun.position.copy(solarOrigin);galaxy.add(ourSun);
 const galacticOrbitRadius=Math.hypot(solarOrigin.x,solarOrigin.z);
 const galacticOrbit=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:241},(_,i)=>{const a=i/240*Math.PI*2;return new THREE.Vector3(Math.cos(a)*galacticOrbitRadius,solarOrigin.y,Math.sin(a)*galacticOrbitRadius);})),new THREE.LineDashedMaterial({color:0x88bbb4,transparent:true,opacity:.65,dashSize:65,gapSize:45}));galacticOrbit.computeLineDistances();galaxy.add(galacticOrbit);
 const solar=new THREE.Group();solar.position.copy(solarOrigin);scene.add(solar);
 const solarMeshes=new Map([['Sun',globe('Sun',sizes.Sun)]]);solar.add(solarMeshes.get('Sun'));
 for(const name of Object.keys(sizes).filter(name=>!['Sun','Moon'].includes(name))){const body=globe(name,sizes[name]);solarMeshes.set(name,body);solar.add(body);}
 const solarMoon=globe('Moon',.18);solarMeshes.set('Moon',solarMoon);solar.add(solarMoon);
 const orbitLines=[];
 for(const radius of [7.99,9.66,10.73,12.28,17.72,20.63,24.14,26.45]){
  const coordinates=[];
  for(let i=0;i<=160;i++){const a=i/160*Math.PI*2;coordinates.push(new THREE.Vector3(Math.cos(a)*radius,Math.sin(a)*radius*.3978,-Math.sin(a)*radius*.9175));}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(coordinates),new THREE.LineBasicMaterial({color:0x727d86,transparent:true,opacity:.2}));solar.add(line);orbitLines.push(line);
 }
 const solarZodiac=new THREE.Group();solar.add(solarZodiac);
 const earthGroup=new THREE.Group(),earth=globe('Earth',earthRadius);earthGroup.add(earth);scene.add(earthGroup);
 const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(earthRadius*1.022,48,32),new THREE.ShaderMaterial({
  uniforms:{tint:{value:new THREE.Color(0x7394aa)}},transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,
  vertexShader:'varying vec3 n; varying vec3 eye; void main(){vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); eye=normalize(-p.xyz); gl_Position=projectionMatrix*p;}',
  fragmentShader:'uniform vec3 tint; varying vec3 n; varying vec3 eye; void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),3.);gl_FragColor=vec4(tint,rim*.3);}',
 }));earthGroup.add(atmosphere);
 const observer=new THREE.Group();earthGroup.add(observer);
 const marker=new THREE.Mesh(new THREE.SphereGeometry(.028,16,12),new THREE.MeshBasicMaterial({color:0xe2dac8}));observer.add(marker);
 const person=new THREE.Group();
 const personMaterial=new THREE.MeshStandardMaterial({color:0xd6c8b3,roughness:1});
 function limb(radius,height,x,y){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,10),personMaterial);mesh.position.set(x,y,0);person.add(mesh);}
 const head=new THREE.Mesh(new THREE.SphereGeometry(.008,14,10),personMaterial);head.position.y=.069;person.add(head);
 limb(.011,.028,0,.043);limb(.004,.028,-.007,.014);limb(.004,.028,.007,.014);limb(.0035,.026,-.015,.044);limb(.0035,.026,.015,.044);
 observer.add(person);
 const horizon=new THREE.Group();earthGroup.add(horizon);
 const skyHorizon=new THREE.Group();scene.add(skyHorizon);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:0x30382f,roughness:1,side:THREE.DoubleSide}));scene.add(ground);
 const sky=new THREE.Group();scene.add(sky);const skyMeshes=new Map();
 for(const name of Object.keys(sizes).filter(name=>name!=='Earth')){const body=globe(name,name==='Sun'?.3:name==='Moon'?.23:name==='Saturn'?.16:.13);skyMeshes.set(name,body);sky.add(body);}
 const rays=new THREE.Group();scene.add(rays);
 const localZodiac=new THREE.Group(),houseGrid=new THREE.Group();scene.add(localZodiac,houseGrid);
 const solarStarLabels=[],localStarLabels=[],houseLabels=[],nodeLabels=[];
 function starSketch(group,positions){
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(positions),new THREE.LineBasicMaterial({color:0x91b8db,transparent:true,opacity:.55,depthWrite:false})));
  group.add(points(positions.flatMap(p=>[p.x,p.y,p.z]),null,group===solarZodiac?.6:.14,.95));
 }
 for(const [name,stars] of zodiacAsterisms){
  const positions=stars.map(([ra,dec])=>V(starDirection(ra,dec)).multiplyScalar(34));
  starSketch(solarZodiac,positions);
  solarStarLabels.push({name,position:positions.reduce((a,p)=>a.add(p),new THREE.Vector3()).divideScalar(positions.length)});
  localStarLabels.push({name,position:new THREE.Vector3(),direction:new THREE.Vector3()});
 }
 for(let i=0;i<12;i++)houseLabels.push({position:new THREE.Vector3(),direction:new THREE.Vector3()});
 for(const name of ['Rahu','Ketu'])nodeLabels.push({name,position:new THREE.Vector3(),direction:new THREE.Vector3()});
 const labels=document.createElement('div');labels.className='universe-annotations';labels.setAttribute('aria-hidden','true');host.append(labels);
 const annotations=[];
 function annotate(text,getPosition,visible,kind=''){const node=document.createElement('span');node.textContent=text;node.className=kind;labels.append(node);annotations.push({node,getPosition,visible});return node;}
 annotate('Galactic centre',()=>new THREE.Vector3(0,0,0),()=>stop===0);
 annotate('Our Sun · Orion Arm',()=>ourSun.position.clone(),()=>stop===0);
 for(const label of solarStarLabels)annotate(label.name,()=>solarOrigin.clone().add(label.position),()=>stop===1,'universe-constellation');
 for(const label of localStarLabels)annotate(label.name,()=>label.position,()=>stop>=3&&label.direction.dot(V(data.frame.up))>0,'universe-constellation');
 for(const label of houseLabels)label.node=annotate('',()=>label.position,()=>stop>=3&&label.direction.dot(V(data.frame.up))>0,'universe-house');
 for(const label of nodeLabels)label.node=annotate(label.name+' · node',()=>label.position,()=>stop>=3&&label.direction.dot(V(data.frame.up))>0,'universe-house');
 for(const [name,body] of solarMeshes)annotate(name,()=>body.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,sizes[name]+.4,0)),()=>stop===1);
 annotate('Birthplace',()=>earthGroup.position.clone().add(observer.position).add(V(data.frame.up).multiplyScalar(.16)),()=>stop===2||stop===3);
 for(const [label,azimuth] of [['N',0],['E',90],['S',180],['W',270]])annotate(label,()=>localPoint(Math.sin(azimuth*Math.PI/180)*9,Math.cos(azimuth*Math.PI/180)*9,.16),()=>stop===4);
 for(const [name,body] of skyMeshes)annotate(name,()=>body.getWorldPosition(new THREE.Vector3()).add(V(data.frame.up).multiplyScalar(.25)),()=>stop===2||stop>=3&&data.sky.find(body=>body.name===name)?.altitude>0);
 let data=initialData,input,A,stop=0,transition=null,animatingOrbits=false,previewDays=0,lastOrbitUpdate=0,birthDate=initialData.date,selected='Sun';
 let live=false,lastLiveUpdate=0,liveStart=0;
 let active=false,disposed=false,frameId=0,lastTime=0,yaw=0,pitch=.25,drag=null,needsRender=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const disposables=[];
 function clear(group){while(group.children.length){const item=group.children[0];item.geometry?.dispose();item.material?.dispose();group.remove(item);}}
 function updateData(next){
  needsRender=true;const oldCentre=earthGroup.position.clone(),oldObserver=observer.position.clone();data=next;
  for(const body of data.solar)solarMeshes.get(body.name).position.copy(V(body.position));
  if(A){const moon=A.GeoVector('Moon',data.date,true);solarMoon.position.copy(solarMeshes.get('Earth').position).add(new THREE.Vector3(moon.x,moon.z,-moon.y).normalize().multiplyScalar(1.15));}
  earthGroup.position.copy(solarOrigin).add(V(data.solar.find(body=>body.name==='Earth').position));
  earth.rotation.y=data.sidereal*Math.PI/180;
  observer.position.copy(V(data.frame.up).multiplyScalar(earthRadius+.004));
  observer.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),V(data.frame.up));
  const observerWorld=earthGroup.position.clone().add(observer.position);
  ground.position.copy(observerWorld);ground.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),V(data.frame.up));
  const skyCentre=stop===2?earthGroup.position.clone():observerWorld.clone().addScaledVector(V(data.frame.up),.069);
  for(const body of data.sky){
   skyMeshes.get(body.name).position.copy(skyCentre).add(V(body.direction).multiplyScalar(stop===2?5.3:10));
   skyMeshes.get(body.name).quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),V(data.frame.up));
  }
  const sun=data.sky.find(body=>body.name==='Sun');
  localLight.position.copy(earthGroup.position).add(V(sun.direction).multiplyScalar(100));localLight.target.position.copy(earthGroup.position);
  clear(horizon);clear(rays);clear(skyHorizon);clear(localZodiac);clear(houseGrid);
  if(A&&stop>=3){
   for(const [i,[,stars]] of zodiacAsterisms.entries()){
    const dirs=stars.map(([ra,dec])=>V(dateStarDirection(ra,dec,data.date,A)));
    const positions=dirs.map(dir=>skyCentre.clone().addScaledVector(dir,9.3));
    starSketch(localZodiac,positions);const label=localStarLabels[i];label.direction.copy(dirs.reduce((a,b)=>a.add(b),new THREE.Vector3()).normalize());label.position.copy(skyCentre).addScaledVector(label.direction,9.3);
   }
   for(const [i,house] of data.houses.entries()){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(house.boundary.map(direction=>skyCentre.clone().addScaledVector(V(direction),9))),new THREE.LineDashedMaterial({color:0xe6c78b,transparent:true,opacity:.6,dashSize:.085,gapSize:.13,depthWrite:false}));line.computeLineDistances();houseGrid.add(line);
    const label=houseLabels[i];label.direction.copy(V(house.centre));label.position.copy(skyCentre).addScaledVector(label.direction,8.8);label.node.textContent='H'+house.house+' · '+house.sign;
   }
   for(const [i,node] of data.nodes.entries()){
    const label=nodeLabels[i];label.direction.copy(V(node.direction));label.position.copy(skyCentre).addScaledVector(label.direction,9.5);label.node.textContent=node.name+' · H'+node.house;
   }
  }
  const horizonPoints=[];
  for(let i=0;i<=160;i++){const angle=i/160*Math.PI*2;horizonPoints.push(observerWorld.clone().addScaledVector(V(data.frame.up),.069).addScaledVector(V(data.frame.east),Math.sin(angle)*9).addScaledVector(V(data.frame.north),Math.cos(angle)*9));}
  skyHorizon.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(horizonPoints),new THREE.LineBasicMaterial({color:0x9aabb6,transparent:true,opacity:.35})));
  const circle=[];
  for(let i=0;i<=120;i++){const a=i/120*Math.PI*2;circle.push(V(data.frame.east).multiplyScalar(Math.sin(a)*.34).addScaledVector(V(data.frame.north),Math.cos(a)*.34).addScaledVector(V(data.frame.up),earthRadius+.018));}
  horizon.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(circle),new THREE.LineBasicMaterial({color:0xbfcbd1,transparent:true,opacity:.5})));
  for(const body of data.sky.filter(body=>['Sun','Moon','Jupiter','Saturn'].includes(body.name)&&body.altitude>0)){
   const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([observerWorld,observerWorld.clone().add(V(body.direction).multiplyScalar(9.5))]),new THREE.LineBasicMaterial({color:0xaab6c5,transparent:true,opacity:.12}));rays.add(line);
  }
  if(live&&stop>=2&&stop<=3&&!transition){const shift=earthGroup.position.clone().sub(oldCentre);if(stop===3)shift.add(observer.position.clone().sub(oldObserver));camera.position.add(shift);controls.target.add(shift);}
 }
 function localPoint(east,north,up){return earthGroup.position.clone().add(observer.position).addScaledVector(V(data.frame.east),east).addScaledVector(V(data.frame.north),north).addScaledVector(V(data.frame.up),up);}
 function destination(index){
  if(index===0)return {position:new THREE.Vector3(350,4700,6900),target:new THREE.Vector3(0,0,0),up:new THREE.Vector3(0,1,0)};
  if(index===1)return {position:solarOrigin.clone().add(new THREE.Vector3(37,27,47)),target:solarOrigin.clone(),up:new THREE.Vector3(0,1,0)};
  if(index===2)return {position:earthGroup.position.clone().addScaledVector(V(data.frame.up),8.8).addScaledVector(V(data.frame.north),3),target:earthGroup.position.clone(),up:V(data.frame.north)};
  if(index===3)return {position:localPoint(.18,-.55,.13),target:localPoint(0,.12,.17),up:V(data.frame.up)};
  return {position:localPoint(0,0,.069),target:localPoint(0,6,1.9),up:V(data.frame.up)};
 }
 function setVisibility(){
  galaxy.visible=stop===0||(stop===1&&!!transition);ourSun.visible=stop===0;solar.visible=stop===1;earthGroup.visible=stop===2||stop===3;ground.visible=stop===4;skyHorizon.visible=stop===4;horizon.visible=stop>=3;person.visible=stop===3;marker.visible=stop===2;sky.visible=stop>=2;localZodiac.visible=stop>=3;houseGrid.visible=stop>=3;rays.visible=stop===3;localLight.visible=stop>=2;sunLight.visible=stop<2;
  ambient.intensity=stop>=2?.55:.65;
  stars.material.opacity=stop===4&&data.sky.find(body=>body.name==='Sun').altitude>0?.05:.7;
  renderer.setClearColor(stop===4&&data.sky.find(body=>body.name==='Sun').altitude>0?0x354755:0x080b0e);
  controls.enabled=stop!==4;controls.minDistance=stop===0?1800:stop===1?14:stop===2?4: .15;controls.maxDistance=stop===0?15000:stop===1?110:stop===2?16:1.5;
  controls.minPolarAngle=.05;controls.maxPolarAngle=stop===3?1.35:Math.PI-.05;
 }
 function goTo(index,immediate=false){
  if(index<0||index>4||disposed)return;
  if(animatingOrbits)setOrbits(false);
  needsRender=true;stop=index;yaw=0;pitch=.25;updateData(data);
  const next=destination(index);
  camera.fov=stop===4?83:46;camera.updateProjectionMatrix();
  if(stop===4){
   const best=data.sky.find(body=>body.name===selected&&body.altitude>0)||data.sky.find(body=>body.altitude>0);
   if(best){yaw=best.azimuth*Math.PI/180;pitch=Math.max(.15,Math.min(.7,(best.altitude/2-5)*Math.PI/180));selected=best.name;inspect(best.name);}
   const direction=V(data.frame.north).multiplyScalar(Math.cos(yaw)*Math.cos(pitch)).addScaledVector(V(data.frame.east),Math.sin(yaw)*Math.cos(pitch)).addScaledVector(V(data.frame.up),Math.sin(pitch));
   next.target.copy(next.position).add(direction);
  }
  transition={from:camera.position.clone(),target:controls.target.clone(),up:camera.up.clone(),next,start:performance.now(),duration:immediate||reduced.matches?0:index<2?2400:1900};
  setVisibility();
  if(!transition.duration){camera.position.copy(next.position);camera.up.copy(next.up);controls.target.copy(next.target);camera.lookAt(next.target);transition=null;controls.update();}
 }
 function setOrbits(value){
  animatingOrbits=!!value&&stop===1&&!reduced.matches&&!live;previewDays=0;lastOrbitUpdate=performance.now();
  if(!animatingOrbits&&!live&&input&&A)updateData(makeBirthSky(input,A));
  motionChanged(animatingOrbits,null);
 }
 function setLive(value){
  if(!input||!A)return;
  if(value){setOrbits(false);live=true;liveStart=performance.now();lastLiveUpdate=0;updateData(makeLiveSky(input,A));liveChanged(data);}
  else{live=false;ourSun.position.copy(solarOrigin);updateData(makeBirthSky(input,A));liveChanged(null);}
  goTo(stop,true);
 }
 function focusWorld(name){
  needsRender=true;selected=name;inspect(name);
  if(stop===1&&solarMeshes.has(name)){
   setOrbits(false);
   const body=solarMeshes.get(name),target=body.getWorldPosition(new THREE.Vector3());
   const offset=camera.position.clone().sub(target).normalize().multiplyScalar(sizes[name]*5+2);
   controls.minDistance=sizes[name]*2.4;
   transition={from:camera.position.clone(),target:controls.target.clone(),up:camera.up.clone(),next:{position:target.clone().add(offset),target,up:new THREE.Vector3(0,1,0)},start:performance.now(),duration:reduced.matches?0:1200};
  }else if(stop===4){
   const body=data.sky.find(body=>body.name===name);
   if(body){yaw=body.azimuth*Math.PI/180;pitch=Math.max(-.05,body.altitude*Math.PI/180);transition=null;}
  }
 }
 function bind(element,event,listener,options){element.addEventListener(event,listener,options);disposables.push(()=>element.removeEventListener(event,listener,options));}
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
 bind(canvas,'pointerdown',event=>{drag={x:event.clientX,y:event.clientY,yaw,pitch,moved:false};});
 bind(canvas,'pointermove',event=>{
  if(!drag)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;
  if(stop===4){yaw=drag.yaw-dx*.006;pitch=Math.max(-.05,Math.min(1.45,drag.pitch+dy*.006));transition=null;}
 });
 function pointerUp(event){
  const click=drag&&!drag.moved;drag=null;
  if(!click||stop===0)return;
  const bounds=canvas.getBoundingClientRect();pointer.set((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1);raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(stop===1?solar.children:stop===2?[...earth.children,...sky.children]:sky.visible?sky.children:earth.children,true).find(hit=>hit.object.userData.name);
  if(hit)focusWorld(hit.object.userData.name);
 }
 bind(canvas,'pointerup',pointerUp);bind(canvas,'pointercancel',()=>{drag=null;});
 bind(controls,'start',()=>{transition=null;galaxy.visible=stop===0;needsRender=true;});bind(controls,'change',()=>{needsRender=true;});
 function resize(){needsRender=true;const bounds=host.getBoundingClientRect();if(!bounds.width||!bounds.height)return;renderer.setSize(bounds.width,bounds.height);camera.aspect=bounds.width/bounds.height;camera.updateProjectionMatrix();}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
 function tick(now){
  if(!active||disposed||document.hidden){frameId=0;return;}
  frameId=requestAnimationFrame(tick);
  if(now-lastTime<32)return;const dt=Math.min((now-lastTime)/1000,.1);lastTime=now;
  if(transition){
   needsRender=true;const t=transition.duration?Math.min(1,(now-transition.start)/transition.duration):1,k=ease(t);
   // Exponential distance interpolation keeps the galaxy-to-planet zoom readable.
   const fromOffset=transition.from.clone().sub(transition.target),toOffset=transition.next.position.clone().sub(transition.next.target);
   const direction=fromOffset.clone().normalize().lerp(toOffset.clone().normalize(),k).normalize();
   const distance=Math.exp(THREE.MathUtils.lerp(Math.log(Math.max(.001,fromOffset.length())),Math.log(Math.max(.001,toOffset.length())),k));
   controls.target.copy(transition.target).lerp(transition.next.target,k);camera.position.copy(controls.target).addScaledVector(direction,distance);camera.up.copy(transition.up).lerp(transition.next.up,k).normalize();camera.lookAt(controls.target);
   if(t===1){transition=null;galaxy.visible=stop===0;}
  }else if(stop===4){
   if(drag)needsRender=true;
   camera.position.copy(localPoint(0,0,.069));camera.up.copy(V(data.frame.up));
   const direction=V(data.frame.north).multiplyScalar(Math.cos(yaw)*Math.cos(pitch)).addScaledVector(V(data.frame.east),Math.sin(yaw)*Math.cos(pitch)).addScaledVector(V(data.frame.up),Math.sin(pitch));camera.lookAt(camera.position.clone().add(direction));
  }else controls.update();
  if(live&&input&&A){
   if(now-lastLiveUpdate>=1000){lastLiveUpdate=now;updateData(makeLiveSky(input,A));liveChanged(data);if(stop===4){const daylight=data.sky.find(body=>body.name==='Sun').altitude>0;stars.material.opacity=daylight?.05:.7;renderer.setClearColor(daylight?0x354755:0x080b0e);}}
   if(stop===0&&!reduced.matches){
    // A roughly 230-million-year orbit cannot visibly move in real time.
    // The galaxy marker uses an explicitly illustrative speed.
    const angle=Math.atan2(solarOrigin.z,solarOrigin.x)+(now-liveStart)*Math.PI*2/120000;
    ourSun.position.set(Math.cos(angle)*galacticOrbitRadius,solarOrigin.y,Math.sin(angle)*galacticOrbitRadius);needsRender=true;
   }
  }
  if(animatingOrbits&&input&&A&&now-lastOrbitUpdate>120){
   previewDays+=(now-lastOrbitUpdate)/1000*30;lastOrbitUpdate=now;
   const date=new Date(+birthDate+previewDays*86400000);
   if(date.getUTCFullYear()>2100){setOrbits(false);}else{updateData(makeBirthSky(input,A,date));motionChanged(true,date);}
  }
  if(animatingOrbits)for(const [name,body] of solarMeshes)if(name!=='Earth')body.userData.body.rotation.y+=dt*.12;
  if(!needsRender)return;
  for(const annotation of annotations){
   const visible=annotation.visible();annotation.node.hidden=!visible;
   if(!visible)continue;
   const position=annotation.getPosition().project(camera);annotation.node.hidden=position.z>1||position.z< -1||Math.abs(position.x)>1.1||Math.abs(position.y)>1.1;
   annotation.node.style.left=(position.x*.5+.5)*100+'%';annotation.node.style.top=(-position.y*.5+.5)*100+'%';
  }
  renderer.render(scene,camera);needsRender=false;
 }
 function resume(){if(active&&!document.hidden&&!frameId){lastTime=performance.now();frameId=requestAnimationFrame(tick);}}
 const intersection=new IntersectionObserver(entries=>{active=entries[0].isIntersecting;if(!active&&animatingOrbits)setOrbits(false);resume();},{threshold:.01});intersection.observe(host);
 bind(document,'visibilitychange',()=>{if(document.hidden){if(animatingOrbits)setOrbits(false);}else resume();});
 bind(reduced,'change',()=>{if(reduced.matches)setOrbits(false);});
 updateData(data);resize();goTo(0,true);
 return {
  goTo,
  update(next,birthInput,astronomy){input={...birthInput};A=astronomy;birthDate=next.date;setOrbits(false);updateData(live?makeLiveSky(input,A):next);goTo(stop,true);if(live)liveChanged(data);},
  setOrbits,setLive,
  reset(){goTo(stop,true);},
  zoom(factor){if(stop===4)return;const delta=camera.position.clone().sub(controls.target);const length=THREE.MathUtils.clamp(delta.length()*factor,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(delta.setLength(length));transition=null;controls.update();},
  lookAt:focusWorld,
  dispose(){disposed=true;cancelAnimationFrame(frameId);intersection.disconnect();resizeObserver.disconnect();for(const dispose of disposables)dispose();controls.dispose();const geometries=new Set(),materials=new Set();scene.traverse(object=>{if(object.geometry)geometries.add(object.geometry);if(object.material)materials.add(object.material);});for(const item of geometries)item.dispose();for(const item of materials)item.dispose();for(const map of maps.values())map.dispose();glow.dispose();rings.dispose();starMap.dispose();renderer.dispose();canvas.remove();labels.remove();},
 };
}
