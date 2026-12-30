import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import '../src/vendor/astronomy.js';
import {makeBirthSky,observerFrame,horizonDirection,landRings,solarBodies,journeyStops,makeLiveSky,wholeSignSky,eclipticDirection,starDirection,dateStarDirection,zodiacAsterisms} from '../src/birth-sky-model.js';
import {birthInstant,chartAt} from '../src/engine.js';
const A=globalThis.Astronomy,input={date:'1990-01-01',time:'12:00',offset:5.5,lat:28.6139,lon:77.209,unknownTime:false};
const dot=(a,b)=>a.reduce((sum,n,i)=>sum+n*b[i],0);
const close=(actual,expected,tolerance=1e-10)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} ≈ ${expected}`);
test('birth sky uses the same UTC instant and real observer-dependent horizontal positions',()=>{
 const snapshot=makeBirthSky(input,A);
 assert.equal(snapshot.date.toISOString(),birthInstant(input.date,input.time,input.offset).toISOString());
 assert.deepEqual(snapshot.solar.map(body=>body.name),solarBodies);
 const observer=new A.Observer(input.lat,input.lon,0);
 for(const body of snapshot.sky){
  const equator=A.Equator(body.name,snapshot.date,observer,true,true);
  const horizon=A.Horizon(snapshot.date,observer,equator.ra,equator.dec,null);
  close(body.altitude,horizon.altitude);close(body.azimuth,horizon.azimuth);
  close(Math.hypot(...body.direction),1);
  close(dot(body.direction,snapshot.frame.up),Math.sin(body.altitude*Math.PI/180));
 }
 const elsewhere=makeBirthSky({...input,lat:input.lat,lon:input.lon-180},A);
 assert.ok(Math.abs(snapshot.sky[0].altitude-elsewhere.sky[0].altitude)>10);
});
test('compressed Solar System keeps astronomical direction and actual AU distance',()=>{
 const snapshot=makeBirthSky(input,A);
 for(const body of snapshot.solar){
  const real=A.HelioVector(body.name,snapshot.date),expected=[real.x,real.z,-real.y],magnitude=Math.hypot(...expected),display=Math.hypot(...body.position);
  close(body.distance,magnitude);
  for(let i=0;i<3;i++)close(body.position[i]/display,expected[i]/magnitude);
 }
 const earth=snapshot.solar.find(body=>body.name==='Earth'),neptune=snapshot.solar.find(body=>body.name==='Neptune');
 assert.ok(Math.hypot(...earth.position)<Math.hypot(...neptune.position));
});
test('local north, east and zenith remain orthogonal across hemispheres and the date line',()=>{
 for(const [lat,lon,sidereal] of [[0,0,0],[28.6,77.2,280],[-33.9,151.2,10],[65,180,170],[-65,-180,360]]){
  const frame=observerFrame(lat,lon,sidereal);
  for(const basis of Object.values(frame))close(Math.hypot(...basis),1);
  close(dot(frame.up,frame.north),0);close(dot(frame.up,frame.east),0);close(dot(frame.north,frame.east),0);
  horizonDirection(90,0,frame).forEach((n,i)=>close(n,frame.up[i]));
  horizonDirection(0,90,frame).forEach((n,i)=>close(n,frame.east[i]));
  horizonDirection(0,0,frame).forEach((n,i)=>close(n,frame.north[i]));
 }
});
test('unknown time is explicitly a noon preview, and invalid coordinates fail closed',()=>{
 const preview=makeBirthSky({...input,time:'',unknownTime:true},A);
 assert.equal(preview.unknownTime,true);assert.equal(preview.date.toISOString(),'1990-01-01T06:30:00.000Z');
 assert.throws(()=>makeBirthSky({...input,lat:NaN},A));assert.throws(()=>makeBirthSky({...input,lon:181},A));
 assert.throws(()=>makeBirthSky({...input,date:'1990-02-31'},A));
});
test('the local Earth basemap decodes to bounded coastline rings and all five journey stops exist',()=>{
 const topology=JSON.parse(readFileSync(new URL('../src/public/maps/world-110m.json',import.meta.url),'utf8'));
 const polygons=landRings(topology);assert.ok(polygons.length>20);
 for(const polygon of polygons)for(const ring of polygon)for(const [lon,lat] of ring){assert.ok(lon>=-180.01&&lon<=180.01);assert.ok(lat>=-90.01&&lat<=90.01);}
 const page=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 assert.equal(journeyStops.length,5);
 for(let i=0;i<5;i++)assert.ok(page.includes(`data-universe-stop="${i}"`));
 assert.match(page,/birth horizon cannot be determined/);
});

test('whole-sign sky meridians use the chart ascendant and Lahiri sign boundaries',()=>{
 const data=makeBirthSky(input,A),chart=chartAt(data.date,input.lat,input.lon,A);
 assert.equal(data.houses.length,12);
 assert.deepEqual(data.houses,wholeSignSky(data.date,input.lat,input.lon,A));
 for(const [i,house] of data.houses.entries()){
  assert.equal(house.house,i+1);assert.equal(house.boundary.length,49);
  for(const direction of house.boundary)close(Math.hypot(...direction),1);
  close(dot(house.boundary[0],house.boundary[48]),-1);
  const reference=eclipticDirection(((chart.ascSign+i)%12)*30+chart.ayanamsa,0,A.e_tilt(A.MakeTime(data.date)).tobl);
  house.boundary[24].forEach((n,j)=>close(n,reference[j]));
 }
 for(const body of data.sky.filter(body=>chart.planets.some(p=>p.name===body.name)))assert.equal(body.house,chart.planets.find(p=>p.name===body.name).house);
 assert.equal(data.nodes.length,2);close(dot(data.nodes[0].direction,data.nodes[1].direction),-1);
});
test('live uses an injected present instant, preserves the birth input, and moves the observer frame',()=>{
 const unknown={...input,unknownTime:true,time:''};
 const date=new Date('2026-12-31T00:00:00Z'),live=makeLiveSky(unknown,A,date),later=makeLiveSky(unknown,A,new Date(+date+3600000));
 assert.equal(live.date,date);assert.equal(live.unknownTime,false);assert.equal(unknown.unknownTime,true);
 assert.ok(Math.abs(live.sidereal-later.sidereal)>10);
 assert.ok(Math.abs(live.sky[0].altitude-later.sky[0].altitude)>1);
 assert.notDeepEqual(live.solar,later.solar);
});
test('astronomical zodiac is separate from twelve equal sidereal houses',()=>{
 assert.equal(zodiacAsterisms.length,13);assert.ok(zodiacAsterisms.some(([name])=>name==='Ophiuchus'));
 for(const [,stars] of zodiacAsterisms)for(const [ra,dec] of stars){
  close(Math.hypot(...starDirection(ra,dec)),1);close(Math.hypot(...dateStarDirection(ra,dec,new Date('2026-12-31'),A)),1);
 }
 const page=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 assert.match(page,/id="universe-live"/);assert.match(page,/gold dotted lines mark the twelve/);
});
