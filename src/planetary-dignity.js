// Traditional sign dignity and the separate Uchcha Bala component.
// Phaladipika 1.6–7 (Sastri edition); BPHS 27.1–2, Evaluation of Strengths.
// Do not collapse these into a prediction score or full Shadbala.
import {wrap} from './engine.js';
import {vargaPlacement} from './divisional.js';

const rules={
 Sun:{own:[4],peak:10,mt:[120,140]},
 Moon:{own:[3],peak:33,mt:[33,60]},
 Mars:{own:[0,7],peak:298,mt:[0,12]},
 Mercury:{own:[2,5],peak:165,mt:[165,170]},
 Jupiter:{own:[8,11],peak:95,mt:[240,250]},
 Venus:{own:[1,6],peak:357,mt:[180,185]},
 Saturn:{own:[9,10],peak:200,mt:[300,320]}
};
const ruleFor=name=>Object.hasOwn(rules,name)?rules[name]:null;
export function signDignities(name,sign){
 const rule=ruleFor(name);
 if(!rule)return [];
 const exalt=Math.floor(rule.peak/30);
 const tags=[];
 if(sign===exalt)tags.push('Exaltation sign');
 if(sign===(exalt+6)%12)tags.push('Debilitation sign');
 if(rule.own.includes(sign))tags.push('Own sign');
 return tags;
}
export function planetaryDignity(name,longitude){
 if(!Number.isFinite(longitude))throw Error('Invalid planetary longitude.');
 const angle=wrap(longitude),sign=Math.floor(angle/30);
 const navamsha=vargaPlacement(angle,9).sign;
 const rule=ruleFor(name);
 if(!rule)return {name,sign,navamsha,vargottama:sign===navamsha,signTags:[],navamshaTags:[],moolatrikona:null,uchchaBala:null,exaltationPoint:null,debilitationPoint:null};
 const debilitationPoint=wrap(rule.peak+180),delta=wrap(angle-debilitationPoint);
 const uchchaBala=Math.min(delta,360-delta)/3;
 return {name,sign,navamsha,vargottama:sign===navamsha,
  signTags:signDignities(name,sign),navamshaTags:signDignities(name,navamsha),
  moolatrikona:angle>=rule.mt[0]&&angle<rule.mt[1],
  uchchaBala,exaltationPoint:rule.peak,debilitationPoint};
}
export function chartDignities(chart){
 return chart.planets.map(p=>planetaryDignity(p.name,p.longitude));
}
