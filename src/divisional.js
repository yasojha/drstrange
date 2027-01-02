// Parashari varga sign mappings: BPHS 6.6, 6.8–10, 6.12–13, 6.15–16 and 6.22.
// Whole-sign houses are recomputed from each division's own Lagna.
import {moonPadaIndex,wrap} from './engine.js';

export const VARGAS=Object.freeze([
 {id:2,name:'D2 · Hora',theme:'Wealth and resources (traditional theme)',verse:'6/6',mapping:'Classical Sun–Moon Hora: odd signs map 0–15° to Leo and 15–30° to Cancer; even signs reverse this. Only Cancer and Leo appear.'},
 {id:3,name:'D3 · Drekkana',theme:'Siblings and co-born relations',verse:'6/8',mapping:'Each 10° portion maps to the 1st, 5th or 9th sign from the natal sign.'},
 {id:4,name:'D4 · Chaturthamsha',theme:'Fortune and prosperity',verse:'6/9',mapping:'Each 7.5° portion maps to the 1st, 4th, 7th or 10th sign from the natal sign.'},
 {id:7,name:'D7 · Saptamsha',theme:'Children and descendants',verse:'6/10'},
 {id:9,name:'D9 · Navamsha',theme:'Marriage and partnership',verse:'6/12'},
 {id:10,name:'D10 · Dashamsha',theme:'Career and position',verse:'6/13'},
 {id:12,name:'D12 · Dwadashamsha',theme:'Parents and ancestry',verse:'6/15'},
 {id:16,name:'D16 · Shodashamsha',theme:'Vehicles and comforts (traditional theme)',verse:'6/16',mapping:'Each portion is 1°52′30″. Count forwards from Aries for movable signs, Leo for fixed signs and Sagittarius for dual signs.'},
 {id:24,name:'D24 · Chaturvimshamsha',theme:'Learning and education (traditional theme)',verse:'6/22',mapping:'Each portion is 1°15′. Count forwards from Leo for odd-numbered signs and Cancer for even-numbered signs.'}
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
 // BPHS 6.6: odd-numbered signs (zero-based even indices) start with
 // Sun Hora (Leo); even-numbered signs start with Moon Hora (Cancer).
 if(division===2)return {sign:segment===natalSign%2?4:3,segment:segment+1,natalSign};
 // D16 starts from the modality-specific sign; D24 from the parity-specific
 // sign. The assignments proceed zodiacally; deity sequences are not used.
 if(division===16)return {sign:([0,4,8][natalSign%3]+segment)%12,segment:segment+1,natalSign};
 if(division===24)return {sign:([4,3][natalSign%2]+segment)%12,segment:segment+1,natalSign};
 const shift=division===7?(natalSign%2)*6:division===9?[0,8,4][natalSign%3]:
  division===10?(natalSign%2)*8:0;
 // D3 follows the trinal signs (1st, 5th, 9th); D4 follows the
 // angular signs (1st, 4th, 7th, 10th), counted from the natal sign.
 const stride=division===3?4:division===4?3:1;
 return {sign:(natalSign+shift+segment*stride)%12,segment:segment+1,natalSign};
}

export function divisionalChart(natal,division){
 const lagna=vargaPlacement(natal.ascendant,division);
 return {division,ascSign:lagna.sign,lagna,planets:natal.planets.map(p=>{
  const placement=vargaPlacement(p.longitude,division);
  // Keep natal longitude explicitly named; it is not the divisional longitude.
  return {name:p.name,natalLongitude:p.longitude,...placement,house:(placement.sign-lagna.sign+12)%12+1};
 })};
}
