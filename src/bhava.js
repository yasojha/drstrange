// Bhava Chalit: house boundaries, not new planetary longitudes.
// Sripati Paddhati chapter I: angular madhyas at Asc/IC/Dsc/MC,
// trisect each quadrant, then place sandhis between adjacent madhyas.
// Swiss Ephemeris 6.2.6 documents the same boundaries; Vehlow 6.2.5
// uses equal 30 degree houses centred on the Ascendant.
import {wrap,lahiriAt} from './engine.js';

export function siderealMidheaven(date,longitude,A){
 const {apparent,obliquity}=lahiriAt(date,A),rad=Math.PI/180;
 const theta=(A.SiderealTime(date)*15+longitude)*rad;
 return wrap(Math.atan2(Math.sin(theta),Math.cos(theta)*Math.cos(obliquity*rad))/rad-apparent);
}

export function bhavaHouses(ascendant,midheaven,method='sripati'){
 if(!Number.isFinite(ascendant)||!Number.isFinite(midheaven)||!['sripati','equal'].includes(method))throw Error('Invalid Bhava calculation.');
 const asc=wrap(ascendant);
 const icSpan=wrap(midheaven+180-asc);
 if(method==='sripati'&&!(icSpan>0&&icSpan<180))throw Error('Invalid angular order for Sripati houses.');
 const angleOffsets=method==='equal'?[0,90,180,270,360]:[0,icSpan,180,icSpan+180,360];
 const centers=angleOffsets.slice(0,4).flatMap((start,q)=>[0,1,2].map(i=>asc+start+(angleOffsets[q+1]-start)*i/3));
 const starts=centers.map((center,i)=>wrap((center+(i?centers[i-1]:centers[11]-360))/2));
 return centers.map((center,i)=>({house:i+1,start:starts[i],center:wrap(center),end:starts[(i+1)%12]}));
}

export function bhavaOf(longitude,houses){
 const angle=wrap(longitude);
 if(!Number.isFinite(angle))throw Error('Invalid planetary longitude.');
 const entry=houses.find(({start,end})=>start<end?angle>=start&&angle<end:angle>=start||angle<end);
 if(!entry)throw Error('No Bhava contains longitude.');
 return {house:entry.house,boundaryDistance:Math.min(wrap(angle-entry.start),wrap(entry.end-angle))};
}

export function bhavaChart(natal,midheaven,method='sripati'){
 const houses=bhavaHouses(natal.ascendant,midheaven,method);
 const planets=natal.planets.map(p=>{
  const assigned=bhavaOf(p.longitude,houses);
  return {...p,natalHouse:p.house,...assigned,moved:p.house!==assigned.house};
 });
 return {method,ascSign:natal.ascSign,midheaven,houses,planets};
}
