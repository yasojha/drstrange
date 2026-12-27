// Parashari varga sign mappings: BPHS 6.10, 6.12–13 and 6.15.
// Whole-sign houses are recomputed from each division's own Lagna.
import {moonPadaIndex,wrap} from './engine.js';

export const VARGAS=Object.freeze([
 {id:7,name:'D7 · Saptamsha',theme:'Children and descendants',verse:'6/10'},
 {id:9,name:'D9 · Navamsha',theme:'Marriage and partnership',verse:'6/12'},
 {id:10,name:'D10 · Dashamsha',theme:'Career and position',verse:'6/13'},
 {id:12,name:'D12 · Dwadashamsha',theme:'Parents and ancestry',verse:'6/15'}
]);

export function vargaPlacement(longitude,division){
 if(!VARGAS.some(v=>v.id===division)||!Number.isFinite(longitude))throw Error('Invalid divisional placement.');
 const angle=wrap(longitude),natalSign=Math.floor(angle/30),width=30/division;
 // Use the exact same represented boundaries as the lunar pada engine for D9.
 const boundary=part=>division===9?(natalSign*9+part)*(360/108):natalSign*30+part*width;
 let segment=division===9?moonPadaIndex(angle)-natalSign*9:
  Math.min(division-1,Math.floor((angle-natalSign*30)/width));
 if(segment>0&&angle<boundary(segment))segment--;
 if(segment<division-1&&angle>=boundary(segment+1))segment++;
 const shift=division===7?(natalSign%2)*6:division===9?[0,8,4][natalSign%3]:
  division===10?(natalSign%2)*8:0;
 return {sign:(natalSign+shift+segment)%12,segment:segment+1,natalSign};
}

export function divisionalChart(natal,division){
 const lagna=vargaPlacement(natal.ascendant,division);
 return {division,ascSign:lagna.sign,lagna,planets:natal.planets.map(p=>{
  const placement=vargaPlacement(p.longitude,division);
  // Keep natal longitude explicitly named; it is not the divisional longitude.
  return {name:p.name,natalLongitude:p.longitude,...placement,house:(placement.sign-lagna.sign+12)%12+1};
 })};
}
