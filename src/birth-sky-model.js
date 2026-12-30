import {birthInstant} from './engine.js';

export const solarBodies = Object.freeze(['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune']);
export const skyBodies = Object.freeze(['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune']);
export const journeyStops = Object.freeze([
 {id:'galaxy',label:'Milky Way',title:'Start a little further out.',description:'Our Solar System lives in the Orion Arm, away from the bright centre of the Milky Way.'},
 {id:'solar',label:'Solar System',title:'One star. Eight wandering worlds.',description:'The Sun becomes our reference point. Follow the planets around it, then find the small blue world we call home.'},
 {id:'earth',label:'Earth',title:'A world turning toward your moment.',description:'Day and night follow the Sun at the selected birth time. The marker locates your birthplace on the globe.'},
 {id:'place',label:'Birthplace',title:'Somewhere on that surface, you.',description:'Stand at the selected latitude and longitude. The ground beneath you defines a new horizon.'},
 {id:'sky',label:'Your sky',title:'The same worlds. Your point of view.',description:'Look outward from the birthplace at the birth time. The horizon separates the worlds above you from those below.'},
]);
const rad=Math.PI/180;
export const compressedOrbitRadius = au => 5+12*Math.log10(1+2*au);

// Right-handed Three.js coordinates: x at longitude 0, y north, z toward 90° W.
export function observerFrame(latitude,longitude,siderealDegrees=0){
 const lat=Number(latitude)*rad,lon=(Number(longitude)+siderealDegrees)*rad;
 return {
  up:[Math.cos(lat)*Math.cos(lon),Math.sin(lat),-Math.cos(lat)*Math.sin(lon)],
  north:[-Math.sin(lat)*Math.cos(lon),Math.cos(lat),Math.sin(lat)*Math.sin(lon)],
  east:[-Math.sin(lon),0,-Math.cos(lon)],
 };
}
export function horizonDirection(altitude,azimuth,frame){
 const alt=altitude*rad,az=azimuth*rad;
 return frame.up.map((value,i)=>value*Math.sin(alt)+frame.north[i]*Math.cos(alt)*Math.cos(az)+frame.east[i]*Math.cos(alt)*Math.sin(az));
}
export function makeBirthSky(input,A,dateOverride){
 const latitude=Number(input.lat),longitude=Number(input.lon);
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>65||Math.abs(longitude)>180)throw Error('Enter valid birth coordinates.');
 const date=dateOverride??birthInstant(input.date,input.unknownTime?'12:00':input.time,input.offset);
 if(!(date instanceof Date)||!Number.isFinite(+date))throw Error('Enter a valid birth time.');
 const observer=new A.Observer(latitude,longitude,0);
 const sidereal=A.SiderealTime(date)*15;
 const frame=observerFrame(latitude,longitude,sidereal);
 return {
  date,latitude,longitude,frame,sidereal,unknownTime:input.unknownTime===true,
  solar:solarBodies.map(name=>{
   const vector=A.HelioVector(name,date),distance=Math.hypot(vector.x,vector.y,vector.z);
   const radius=compressedOrbitRadius(distance);
   return {name,distance,position:[vector.x/distance*radius,vector.z/distance*radius,-vector.y/distance*radius]};
  }),
  sky:skyBodies.map(name=>{
   const eq=A.Equator(name,date,observer,true,true);
   // Geometric altitude: refraction depends on atmospheric conditions we don't know.
   const horizon=A.Horizon(date,observer,eq.ra,eq.dec,null);
   return {name,altitude:horizon.altitude,azimuth:horizon.azimuth,distance:eq.dist,direction:horizonDirection(horizon.altitude,horizon.azimuth,frame)};
  }),
 };
}

// Reuse the local, public-domain Natural Earth basemap rather than a remote texture.
export function landRings(topology){
 const {scale,translate}=topology.transform;
 const arcs=topology.arcs.map(arc=>{
  let x=0,y=0;
  return arc.map(([dx,dy])=>{x+=dx;y+=dy;return [x*scale[0]+translate[0],y*scale[1]+translate[1]];});
 });
 return topology.objects.land.geometries.flatMap(geometry=>{
  const polygons=geometry.type==='Polygon'?[geometry.arcs]:geometry.arcs;
  return polygons.map(polygon=>polygon.map(ring=>ring.flatMap(index=>index<0?[...arcs[~index]].reverse():arcs[index])));
 });
}
