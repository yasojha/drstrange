import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import '../src/vendor/astronomy.js';
import {makeBirthSky,observerFrame,horizonDirection,landRings,solarBodies,journeyStops} from '../src/birth-sky-model.js';
import {birthInstant} from '../src/engine.js';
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
