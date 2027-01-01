import {validateProfile,InvalidProfileError,type BirthDetails} from '../profiles/domain.js';
export const categories=['Politics','Royalty','Sports','Science','Business','Cinema','Arts','Spirituality'] as const;
export type PublicProfile={
 id:string; name:string; category:typeof categories[number]; country:string; description:string;
 birth:BirthDetails; rating:'AA'|'A'|'B'|'C'|'DD'|'X'; ratingNote:string;
 sources:{label:string;url:string}[]; portrait:{url:string;source:string;credit:string;license:string;licenseUrl:string};
 events:{date:string;title:string;source:{label:string;url:string}}[];
};
const invalid=()=>{throw new InvalidProfileError('Invalid published profile or source metadata.');};
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return invalid();return v as Record<string,unknown>;}
function str(v:unknown,max=250):string{if(typeof v!=='string'||!v.trim()||v.length>max)return invalid();return v.trim();}
function url(v:unknown):string{const s=str(v,1000);try{if(new URL(s).protocol!=='https:')return invalid();}catch{return invalid();}return s;}
function source(v:unknown){const s=obj(v);return {label:str(s.label),url:url(s.url)};}
export function validSlug(v:unknown):string{const s=str(v,80);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))return invalid();return s;}
export function validatePublicProfile(v:unknown):PublicProfile{
 const p=obj(v),name=str(p.name,60),id=validSlug(p.id),category=str(p.category),rating=str(p.rating);
 if(!categories.includes(category as PublicProfile['category'])||!['AA','A','B','C','DD','X'].includes(rating))return invalid();
 const raw=obj(p.birth);
 if((rating==='X')!== (raw.unknownTime===true)|| (raw.unknownTime===true&&raw.time!=='')|| (rating==='DD'&&raw.unknownTime===true))return invalid();
 const birth=validateProfile({label:name,birth:{...raw,name,returnLocation:'birth'}}).birth;
 if(!Array.isArray(p.sources)||!p.sources.length||p.sources.length>12||!Array.isArray(p.events)||p.events.length>100)return invalid();
 const portrait=obj(p.portrait),imageUrl=url(portrait.url);
 if(new URL(imageUrl).hostname!=='upload.wikimedia.org')return invalid();
 const events=p.events.map(item=>{const e=obj(item),date=str(e.date,10);if(!/^\d{4}(-\d{2})?(-\d{2})?$/.test(date)||!Number.isFinite(Date.parse(date))||date<birth.date.slice(0,date.length)||date.slice(0,4)>String(new Date().getUTCFullYear()))return invalid();return {date,title:str(e.title),source:source(e.source)};});
 return {id,name,category:category as PublicProfile['category'],country:str(p.country),description:str(p.description,600),birth,rating:rating as PublicProfile['rating'],ratingNote:str(p.ratingNote,600),sources:p.sources.map(source),portrait:{url:imageUrl,source:url(portrait.source),credit:str(portrait.credit),license:str(portrait.license),licenseUrl:url(portrait.licenseUrl)},events};
}
