import {validateProfile,InvalidProfileError,type BirthDetails} from '../profiles/domain.js';
export const categories=['Politics','Royalty','Sports','Science','Business','Cinema','Arts','Spirituality'] as const;
export type PublicProfile={
 id:string; name:string; category:typeof categories[number]; country:string;
 birth:BirthDetails; rating:'AA'|'A'|'B'|'DD'; disputedTime?:true; ratingNote:string;
 sources:{label:string;url:string}[];
};
const invalid=()=>{throw new InvalidProfileError('Invalid published profile or source metadata.');};
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return invalid();return v as Record<string,unknown>;}
function str(v:unknown,max=250):string{if(typeof v!=='string'||!v.trim()||v.length>max)return invalid();return v.trim();}
function url(v:unknown):string{const s=str(v,1000);try{if(new URL(s).protocol!=='https:')return invalid();}catch{return invalid();}return s;}
function source(v:unknown){const s=obj(v);return {label:str(s.label),url:url(s.url)};}
export function validSlug(v:unknown):string{const s=str(v,80);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))return invalid();return s;}
export function validatePublicProfile(v:unknown):PublicProfile{
 const p=obj(v),name=str(p.name,60),id=validSlug(p.id),category=str(p.category),rating=str(p.rating);
 const disputed=p.disputedTime===true;
 if(!categories.includes(category as PublicProfile['category'])||
    (disputed?rating!=='DD':!['AA','A','B'].includes(rating))||
    (!disputed&&p.disputedTime!==undefined))return invalid();
 const raw=obj(p.birth);
 if(raw.unknownTime!==false)return invalid();
 const birth=validateProfile({label:name,birth:{...raw,name,returnLocation:'birth'}}).birth;
 if(!Array.isArray(p.sources)||p.sources.length<(disputed?2:1)||p.sources.length>12)return invalid();
 // Explicit projection: never retain portraits, biography, events or calibration observations.
 return {id,name,category:category as PublicProfile['category'],country:str(p.country),birth,rating:rating as PublicProfile['rating'],...(disputed?{disputedTime:true as const}:{}),ratingNote:str(p.ratingNote,600),sources:p.sources.map(source)};
}
export function eligiblePublicProfiles(records:unknown[]):PublicProfile[]{
 return records.flatMap(record=>{try{return [validatePublicProfile(record)];}catch{return [];}});
}
