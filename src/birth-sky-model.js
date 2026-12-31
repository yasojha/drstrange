import {birthInstant,chartAt,houseOf,siderealLongitude,SIGNS} from './engine.js';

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

// Selected bright stars (rounded J2000 right ascension in hours and declination
// in degrees). These short illustrative asterisms are not IAU boundaries.
// Ophiuchus is included because the astronomical ecliptic crosses it.
export const zodiacAsterisms=Object.freeze([
 ['Aries',[[1.91,20.81],[2.12,23.46],[2.83,27.26]]],
 ['Taurus',[[3.79,24.11],[4.33,15.63],[4.60,16.51],[5.44,28.61]]],
 ['Gemini',[[6.38,22.51],[6.73,25.13],[7.58,31.89],[7.76,28.03],[7.34,21.98]]],
 ['Cancer',[[8.27,9.19],[8.74,18.15],[8.72,21.47],[8.97,11.86]]],
 ['Leo',[[10.14,11.97],[10.33,19.84],[10.28,23.42],[9.88,26.01],[9.76,23.77]]],
 ['Virgo',[[11.84,1.76],[12.69,-1.45],[13.42,-11.16],[14.03,1.54]]],
 ['Libra',[[14.85,-16.04],[15.28,-9.38],[15.59,-14.79],[15.07,-25.28]]],
 ['Scorpius',[[16.01,-22.62],[16.49,-26.43],[16.84,-34.29],[17.56,-37.10],[17.62,-42.99]]],
 ['Ophiuchus',[[16.24,-3.69],[16.62,-10.57],[17.17,-15.72],[17.58,12.56],[17.72,4.57]]],
 ['Sagittarius',[[18.10,-30.42],[18.35,-29.83],[18.47,-25.42],[18.92,-26.30],[19.04,-29.88]]],
 ['Capricornus',[[20.29,-12.51],[20.35,-14.78],[21.00,-16.72],[21.78,-16.13]]],
 ['Aquarius',[[21.53,-5.57],[22.10,-0.32],[22.36,-1.39],[22.48,-0.02]]],
 ['Pisces',[[23.29,3.28],[23.67,5.63],[0.81,7.59],[2.03,2.76],[1.52,15.35]]],
]);
export function starDirection(ra,dec){
 const a=ra*15*rad,d=dec*rad;
 return [Math.cos(d)*Math.cos(a),Math.sin(d),-Math.cos(d)*Math.sin(a)];
}
export function dateStarDirection(ra,dec,date,A){
 const [x,z,negativeY]=starDirection(ra,dec);
 const v=A.RotateVector(A.Rotation_EQJ_EQD(date),new A.Vector(x,-negativeY,z,A.MakeTime(date)));
 return [v.x,v.z,-v.y];
}
// A sidereal whole-sign boundary is a constant ecliptic longitude meridian,
// not a vertical division of the observer's horizon.
export function eclipticDirection(longitude,latitude,obliquity){
 const l=longitude*rad,b=latitude*rad,e=obliquity*rad;
 const x=Math.cos(b)*Math.cos(l),y=Math.cos(b)*Math.sin(l),z=Math.sin(b);
 return [x,y*Math.sin(e)+z*Math.cos(e),-(y*Math.cos(e)-z*Math.sin(e))];
}
export function wholeSignSky(date,latitude,longitude,A,chart=chartAt(date,latitude,longitude,A)){
 const obliquity=A.e_tilt(A.MakeTime(date)).tobl;
 return Array.from({length:12},(_,i)=>{
  const sign=(chart.ascSign+i)%12,start=sign*30+chart.ayanamsa;
  return {house:i+1,sign:SIGNS[sign],
   boundary:Array.from({length:49},(_,j)=>eclipticDirection(start,-90+j*180/48,obliquity)),
   centre:eclipticDirection(start+15,0,obliquity)};
 });
}
export function makeLiveSky(input,A,date=new Date()){
 return makeBirthSky({...input,unknownTime:false},A,date);
}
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
 const chart=chartAt(date,latitude,longitude,A);
 return {
  date,latitude,longitude,frame,sidereal,unknownTime:input.unknownTime===true,
  houses:wholeSignSky(date,latitude,longitude,A,chart),
  nodes:chart.planets.filter(body=>['Rahu','Ketu'].includes(body.name)).map(body=>({...body,direction:eclipticDirection(body.longitude+chart.meanAyanamsa,0,A.e_tilt(A.MakeTime(date)).tobl)})),
  solar:solarBodies.map(name=>{
   const vector=A.HelioVector(name,date),distance=Math.hypot(vector.x,vector.y,vector.z);
   const radius=compressedOrbitRadius(distance);
   return {name,distance,position:[vector.x/distance*radius,vector.z/distance*radius,-vector.y/distance*radius]};
  }),
  sky:skyBodies.map(name=>{
   const eq=A.Equator(name,date,observer,true,true);
   // Geometric altitude: refraction depends on atmospheric conditions we don't know.
   const horizon=A.Horizon(date,observer,eq.ra,eq.dec,null);
   const longitude=siderealLongitude(name,date,A,chart.ayanamsa),sign=SIGNS[Math.floor(longitude/30)];
   return {name,altitude:horizon.altitude,azimuth:horizon.azimuth,distance:eq.dist,direction:horizonDirection(horizon.altitude,horizon.azimuth,frame),house:houseOf(longitude,chart.ascendant),sign};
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
