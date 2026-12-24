import {wrap} from './engine.js';

const radians = Math.PI / 180;
const earthRadiusKm = 6371;
export const corridorKm = 250;
const cutoffSin = Math.sin(corridorKm/earthRadiusKm);
const cutoffCos = Math.cos(corridorKm/earthRadiusKm);
export const planets = {
 Sun: {symbol:'☉', color:[255,194,107], theme:'Visibility, confidence and leadership'},
 Moon: {symbol:'☽', color:[157,210,255], theme:'Belonging, emotional life and familiar routines'},
 Mercury: {symbol:'☿', color:[112,225,200], theme:'Learning, communication and connections'},
 Venus: {symbol:'♀', color:[255,161,203], theme:'Affection, creativity and ease'},
 Mars: {symbol:'♂', color:[255,126,111], theme:'Initiative, drive and friction'},
 Jupiter: {symbol:'♃', color:[208,174,255], theme:'Growth, teaching and opportunity'},
 Saturn: {symbol:'♄', color:[199,214,139], theme:'Discipline, responsibility and long-term work'}
};
export const angles = {
 MC: {label:'Midheaven', theme:'Career and public life'},
 IC: {label:'Imum Coeli', theme:'Home and private life'},
 AC: {label:'Ascendant', theme:'Identity and new beginnings'},
 DC: {label:'Descendant', theme:'Partnerships and close relationships'}
};
export const goals = {
 career: {label:'Career & visibility', angle:'MC', planets:['Sun','Mercury','Jupiter']},
 home: {label:'Home & belonging', angle:'IC', planets:['Moon','Venus','Jupiter']},
 relationships: {label:'Relationships', angle:'DC', planets:['Venus','Moon','Jupiter']},
 growth: {label:'Personal growth', angle:'AC', planets:['Sun','Mercury','Jupiter']},
 all: {label:'All themes', planets:Object.keys(planets)}
};
const signedLongitude = degrees => wrap(degrees + 180) - 180;
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const clampUnit = value => Math.min(1, Math.max(-1, value));

function cross(a, b) {
 return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}

export function globeVector(lat, lon) {
 const phi = lat * radians, lambda = lon * radians;
 return [Math.cos(phi)*Math.cos(lambda), Math.cos(phi)*Math.sin(lambda), Math.sin(phi)];
}

export function planetaryLines(date, astronomy) {
 const sidereal = astronomy.SiderealTime(date)*15;
 const rotation = astronomy.Rotation_EQJ_EQD(date);
 const axis = [0, 0, 1];
 return Object.keys(planets).flatMap(planet => {
  const vector = astronomy.RotateVector(rotation, astronomy.GeoVector(planet, date, true));
  const {ra, dec} = astronomy.EquatorFromVector(vector);
  const lon = signedLongitude(ra*15 - sidereal);
  const equator = globeVector(0, lon), east = globeVector(0, lon+90);
  const subpoint = globeVector(dec, lon);
  // A meridian and a horizon are great circles. Each angle uses one half.
  const horizonEnd = cross(subpoint, east);
  return [
   {planet, angle:'MC', normal:east, middle:equator, end:axis},
   {planet, angle:'IC', normal:east, middle:equator.map(x=>-x), end:axis},
   {planet, angle:'AC', normal:subpoint, middle:east.map(x=>-x), end:horizonEnd},
   {planet, angle:'DC', normal:subpoint, middle:east, end:horizonEnd}
  ];
 });
}

export function lineDistance(line, point) {
 // On the other half of the great circle, the nearest point is an endpoint.
 return earthRadiusKm * (dot(point,line.middle) >= 0
  ? Math.asin(clampUnit(Math.abs(dot(point,line.normal))))
  : Math.acos(clampUnit(Math.abs(dot(point,line.end)))));
}

export function nearestLines(lines, lat, lon) {
 const point = globeVector(lat,lon);
 return lines.map(line=>({...line,km:lineDistance(line,point)})).sort((a,b)=>a.km-b.km);
}

export function lineSamples({middle,end}) {
 const points = [];
 for(let i=0;i<=360;i++){
  const theta=(i/2-90)*radians;
  const [x,y,z]=middle.map((value,index)=>value*Math.cos(theta)+end[index]*Math.sin(theta));
  points.push([Math.atan2(y,x)/radians, Math.asin(clampUnit(z))/radians]);
 }
 return points;
}

export function shadeDistance(line, point) {
 if(dot(point,line.middle)>=0){
  const perpendicular = Math.abs(dot(point,line.normal));
  return perpendicular <= cutoffSin ? Math.asin(clampUnit(perpendicular))*earthRadiusKm : Infinity;
 }
 const alongEndpoint = Math.abs(dot(point,line.end));
 return alongEndpoint >= cutoffCos ? Math.acos(clampUnit(alongEndpoint))*earthRadiusKm : Infinity;
}
