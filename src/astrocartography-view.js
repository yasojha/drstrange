import {angles, corridorKm, goals, globeVector, lineSamples, nearestLines, planetaryLines, planets, shadeDistance} from './astrocartography.js';
import {places} from './locations.js';
import {SIGNS} from './engine.js';

const panel = document.querySelector('#astrocartography');
const find = selector => panel.querySelector(selector);
const canvas = find('canvas');
const ctx = canvas.getContext('2d');
const {width,height} = canvas;
const purpose = find('#map-purpose');
const planetFilter = find('#map-planet');
const placeField = find('#map-place');
const latitude = find('#map-lat');
const longitude = find('#map-lon');
const results = find('#map-results');
const suggestions = find('#map-suggestions');
const status = find('#map-status');
const legend = find('#map-legend');
const overlay = document.createElement('canvas');
overlay.width = 360;
overlay.height = 180;
const overlayContext = overlay.getContext('2d');
const cities = [
 ...places.map(([,name,,lat,lon])=>({name,lat,lon})),
 ...[
  ['Amsterdam',52.37,4.90], ['Athens',37.98,23.73], ['Bangkok',13.76,100.50], ['Berlin',52.52,13.41],
  ['Buenos Aires',-34.60,-58.38], ['Cairo',30.04,31.24], ['Cape Town',-33.92,18.42], ['Chicago',41.88,-87.63],
  ['Colombo',6.93,79.86], ['Dubai',25.20,55.27], ['Hong Kong',22.32,114.17], ['Istanbul',41.01,28.98],
  ['Jakarta',-6.18,106.83], ['Kathmandu',27.72,85.32], ['Lisbon',38.72,-9.14], ['London',51.51,-0.13],
  ['Los Angeles',34.05,-118.24], ['Mexico City',19.43,-99.13], ['Nairobi',-1.29,36.82], ['New York',40.71,-74.01],
  ['Paris',48.86,2.35], ['Rome',41.90,12.50], ['São Paulo',-23.55,-46.63], ['Seoul',37.57,126.98],
  ['Singapore',1.35,103.82], ['Sydney',-33.87,151.21], ['Tokyo',35.68,139.69], ['Toronto',43.65,-79.38]
 ].map(([name,lat,lon])=>({name,lat,lon}))
].sort((a,b)=>a.name.localeCompare(b.name));

let pointGrid;
function mapPoints(){
 const points=[];
 for(let y=0;y<overlay.height;y++){
  for(let x=0;x<overlay.width;x++){
   points.push(globeVector(90-(y+.5)/overlay.height*180,(x+.5)/overlay.width*360-180));
  }
 }
 return points;
}
const xAt = lon => (lon+180)/360*width;
const yAt = lat => (90-lat)/180*height;
const color = planet => `rgb(${planets[planet].color.join(' ')})`;
const dashes = {MC:[],IC:[9,4],AC:[3,3],DC:[10,3,2,3]};
let base, work, active = false, frame, chartKey, lines = [], filtered = [], shadeKey, selection, birthplace;

function text(tag, value, className) {
 const node = document.createElement(tag);
 node.textContent = value;
 if(className)node.className = className;
 return node;
}
function pathFor(points) {
 const path = new Path2D();
 let last;
 for(const [lon,lat] of points){
  if(!last||Math.abs(lon-last[0])>180)path.moveTo(xAt(lon),yAt(lat));
  else path.lineTo(xAt(lon),yAt(lat));
  last = [lon,lat];
 }
 return path;
}

async function loadBasemap() {
 const response = await fetch(import.meta.env.BASE_URL+'maps/world-110m.json');
 if(!response.ok)throw Error('Map data unavailable');
 const topology = await response.json();
 const {scale,translate} = topology.transform;
 const arcs = topology.arcs.map(arc=>{
  let x=0,y=0;
  return arc.map(([dx,dy])=>{
   x+=dx;y+=dy;
   return [x*scale[0]+translate[0],y*scale[1]+translate[1]];
  });
 });
 const land = new Path2D();
 for(const polygon of topology.objects.land.geometries[0].arcs){
  for(const ring of polygon){
   const points = ring.flatMap(index=>index<0?[...arcs[~index]].reverse():arcs[index]);
   points.forEach(([lon,lat],index)=>{
    if(index===0)land.moveTo(xAt(lon),yAt(lat));
    else land.lineTo(xAt(lon),yAt(lat));
   });
   land.closePath();
  }
 }
 const borders = new Path2D();
 for(const arc of arcs)borders.addPath(pathFor(arc));
 base = {land,borders};
}

function drawShading() {
 const key = `${chartKey}|${purpose.value}|${planetFilter.value}`;
 if(shadeKey===key)return;
 shadeKey=key;
 const pixels = overlayContext.createImageData(overlay.width,overlay.height);
 pointGrid??=mapPoints();
 pointGrid.forEach((point,index)=>{
  let nearest, distance=corridorKm;
  for(const line of filtered){
   const km=shadeDistance(line,point);
   if(km<distance){distance=km;nearest=line;}
  }
  if(!nearest)return;
  const color=planets[nearest.planet].color;
  pixels.data.set([...color,Math.round(105*(1-distance/corridorKm)+18)],index*4);
 });
 overlayContext.putImageData(pixels,0,0);
}

function draw() {
 ctx.fillStyle='#0c172b';
 ctx.fillRect(0,0,width,height);
 ctx.lineWidth=1;
 if(base){
  ctx.fillStyle='#253952';
  ctx.fill(base.land,'evenodd');
  ctx.strokeStyle='#3d5671';
  ctx.stroke(base.borders);
 }
 ctx.strokeStyle='#acc9ef25';
 ctx.beginPath();
 for(let lon=-150;lon<=150;lon+=30){ctx.moveTo(xAt(lon),0);ctx.lineTo(xAt(lon),height);}
 for(let lat=-60;lat<=60;lat+=30){ctx.moveTo(0,yAt(lat));ctx.lineTo(width,yAt(lat));}
 ctx.stroke();
 drawShading();
 ctx.drawImage(overlay,0,0,width,height);
 for(const line of filtered){
  ctx.strokeStyle=color(line.planet);
  ctx.lineWidth=2.1;
  ctx.setLineDash(dashes[line.angle]);
  ctx.stroke(line.path);
 }
 ctx.setLineDash([]);
 if(!selection)return;
 ctx.beginPath();
 ctx.arc(xAt(selection.lon),yAt(selection.lat),5,0,2*Math.PI);
 ctx.strokeStyle='#fff';
 ctx.lineWidth=2;
 ctx.fillStyle='#14233b';
 ctx.fill();
 ctx.stroke();
}
function scheduleDraw() {
 if(frame)return;
 frame=requestAnimationFrame(()=>{
  frame=null;
  draw();
 });
}

function setSelection(point, option) {
 selection=point;
 placeField.value=option;
 latitude.value=point.lat;
 longitude.value=point.lon;
 renderResults();
 scheduleDraw();
}
function lineName(line) {
 const name=text('strong',line.planet);
 const wrap=document.createElement('span');
 const symbol=text('span',planets[line.planet].symbol,'map-glyph');
 symbol.setAttribute('aria-hidden','true');
 symbol.style.color=color(line.planet);
 wrap.append(symbol,name,text('span',line.angle,'map-angle'));
 return wrap;
}

function renderResults(){
 if(!selection||!lines.length)return;
 const readings=nearestLines(filtered,selection.lat,selection.lon).slice(0,3);
 find('#map-location-title').textContent=selection.name;
 find('#map-location-coords').textContent=`${selection.lat.toFixed(2)}°, ${selection.lon.toFixed(2)}°`;
 find('#map-location-note').textContent=readings[0]?.km<=corridorKm
  ? 'Within a shaded corridor.' : 'Outside the shown corridors.';
 results.replaceChildren(...readings.map(line=>{
  const item=document.createElement('li');
  const header=document.createElement('div');
  header.append(lineName(line),text('span',`${Math.round(line.km)} km`,'mono'));
  const natal=work.chart.planets.find(planet=>planet.name===line.planet);
  const placement=text('small',SIGNS[natal.sign],'map-placement');
  placement.append(' · ',text('span',`House ${natal.house}`));
  item.append(header,text('p',angles[line.angle].theme),text('small',planets[line.planet].theme),placement);
  return item;
 }));
}

function renderSuggestions(){
 const nearest=cities.map((city,index)=>({city,index,line:nearestLines(filtered,city.lat,city.lon)[0]}))
  .filter(({line})=>line?.km<=corridorKm).sort((a,b)=>a.line.km-b.line.km).slice(0,3);
 const buttons=nearest.map(({city,index,line})=>{
  const button=text('button',city.name);
  button.type='button';
  const caption=text('span',`${Math.round(line.km)} km`,'mono');
  button.append(caption);
  button.addEventListener('click',()=>setSelection(city,String(index)));
  return button;
 });
 suggestions.replaceChildren(...(buttons.length?buttons:[text('p','No listed cities in the shown corridors. Choose another theme or try a point on the map.','small')]));
}
function updateFilters(){
 const goal=goals[purpose.value];
 const picked=planetFilter.value;
 planetFilter.replaceChildren(new Option('All shown planets',''),...goal.planets.map(name=>new Option(name,name)));
 planetFilter.value=goal.planets.includes(picked)?picked:'';
 filtered=lines.filter(line=>(!goal.angle||line.angle===goal.angle)&&
  (planetFilter.value?line.planet===planetFilter.value:goal.planets.includes(line.planet)));
 legend.replaceChildren(...[...new Set(filtered.map(line=>line.planet))].map(planet=>{
  const item=text('span',planet,'map-key');
  item.style.setProperty('--map-color',color(planet));
  return item;
 }));
 renderResults();
 renderSuggestions();
 scheduleDraw();
}

function update({chart,input}){
 birthplace={name:'Birthplace',lat:Number(input.lat),lon:Number(input.lon)};
 if(!selection||placeField.value==='birth')setSelection(birthplace,'birth');
 if(chart.date===chartKey)return;
 chartKey=chart.date;
 lines=planetaryLines(new Date(chart.date),window.Astronomy).map(line=>({...line,path:pathFor(lineSamples(line))}));
 updateFilters();
}
const observer=new IntersectionObserver(entries=>{
 if(!entries.some(entry=>entry.isIntersecting))return;
 observer.disconnect();
 active=true;
 if(work)update(work);
 loadBasemap().then(scheduleDraw).catch(()=>{
  status.textContent='The basemap could not load. Planetary lines and city comparisons are still available.';
 });
},{rootMargin:'200px'});
observer.observe(panel);

export function renderAstrocartography(chart,input){
 work={chart,input};
 if(active)update(work);
}

for(const [id,goal] of Object.entries(goals))purpose.add(new Option(goal.label,id));
for(const [index,city] of cities.entries())placeField.add(new Option(city.name,String(index)));
placeField.add(new Option('Map point','point'));
purpose.addEventListener('change',updateFilters);
planetFilter.addEventListener('change',updateFilters);
placeField.addEventListener('change',()=>{
 if(placeField.value==='birth')setSelection(birthplace,'birth');
 else if(placeField.value==='point'){
  latitude.closest('details').open=true;
  latitude.focus();
 }
 else setSelection(cities[Number(placeField.value)],placeField.value);
});
find('#map-coordinates').addEventListener('submit',event=>{
 event.preventDefault();
 setSelection({name:'Map point',lat:latitude.valueAsNumber,lon:longitude.valueAsNumber},'point');
});
canvas.addEventListener('click',event=>{
 const box=canvas.getBoundingClientRect();
 const lat=90-(event.clientY-box.top)/box.height*180;
 const lon=(event.clientX-box.left)/box.width*360-180;
 setSelection({name:'Map point',lat:Number(lat.toFixed(3)),lon:Number(lon.toFixed(3))},'point');
});
