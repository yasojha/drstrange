import * as THREE from 'three';
import {landRings} from './birth-sky-model.js';

export function seededRandom(seed=1){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function canvas(width=512,height=256){const element=document.createElement('canvas');element.width=width;element.height=height;return element;}
function texture(element){const map=new THREE.CanvasTexture(element);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;return map;}
const colors={Sun:[232,163,68],Mercury:[123,118,110],Venus:[197,177,132],Earth:[42,79,102],Moon:[161,158,150],Mars:[164,91,61],Jupiter:[185,160,130],Saturn:[190,178,142],Uranus:[126,174,179],Neptune:[66,98,167]};
export function planetTexture(name){
 const element=canvas(),ctx=element.getContext('2d'),random=seededRandom([...name].reduce((n,c)=>n+c.charCodeAt(0),0));
 const image=ctx.createImageData(element.width,element.height),base=colors[name];
 for(let y=0;y<element.height;y++)for(let x=0;x<element.width;x++){
  const u=x/element.width*Math.PI*2,v=y/element.height*Math.PI;
  const cloud=Math.sin(v*19+Math.sin(u*4+v*6)*.7)+Math.sin(v*43+Math.cos(u*7)*.3)*.35;
  const gas=['Jupiter','Saturn','Uranus','Neptune','Venus'].includes(name);
  const band=(gas?cloud*(name==='Jupiter'?22:name==='Saturn'?12:6):Math.sin(u*12+Math.sin(v*9))*6)+(random()-.5)*(gas?8:27);
  const pole=name==='Mars'&&Math.abs(Math.cos(v))>.985?75:0;
  const i=(y*element.width+x)*4;
  for(let c=0;c<3;c++)image.data[i+c]=Math.max(0,Math.min(255,base[c]+band+pole));
  image.data[i+3]=255;
 }
 ctx.putImageData(image,0,0);
 if(['Moon','Mercury','Mars'].includes(name))for(let i=0;i<140;i++){
  const x=random()*512,y=random()*256,r=1+random()*9;
  const gradient=ctx.createRadialGradient(x-r*.25,y-r*.25,r*.1,x,y,r);
  gradient.addColorStop(0,'#00000035');gradient.addColorStop(.75,'#00000020');gradient.addColorStop(.9,'#ffffff28');gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.ellipse(x,y,r,r*.65,0,0,Math.PI*2);ctx.fill();
 }
 if(name==='Jupiter'){
  ctx.save();ctx.translate(365,156);ctx.scale(1,.48);
  const storm=ctx.createRadialGradient(0,0,1,0,0,23);storm.addColorStop(0,'#995f49');storm.addColorStop(.65,'#af795b');storm.addColorStop(1,'#c2a48200');
  ctx.fillStyle=storm;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 return texture(element);
}
export async function earthTexture(){
 const response=await fetch(import.meta.env.BASE_URL+'maps/world-110m.json');
 if(!response.ok)throw Error('Earth map could not be loaded.');
 const topology=await response.json(),element=canvas(1536,768),ctx=element.getContext('2d');
 ctx.fillStyle='#244759';ctx.fillRect(0,0,1536,768);
 const land=canvas(1536,768),mask=land.getContext('2d');mask.fillStyle='#ffffff';
 for(const polygon of landRings(topology))for(const shift of [-1536,0,1536]){
  mask.beginPath();
  for(const ring of polygon){
   let previous;
   ring.forEach(([longitude,latitude],index)=>{
    let x=(longitude+180)/360*1536;
    if(previous!==undefined){while(x-previous>768)x-=1536;while(previous-x>768)x+=1536;}
    previous=x;
    if(index)mask.lineTo(x+shift,(90-latitude)/180*768);else mask.moveTo(x+shift,(90-latitude)/180*768);
   });mask.closePath();
  }
  mask.fill('evenodd');
 }
 const pixels=mask.getImageData(0,0,1536,768),image=ctx.getImageData(0,0,1536,768),random=seededRandom(304);
 for(let y=0;y<768;y++)for(let x=0;x<1536;x++){
  const i=(y*1536+x)*4,lat=90-y/768*180,lon=x/1536*360-180;
  const noise=(random()-.5)*13;
  if(pixels.data[i+3]){
   const desert=Math.min(1,Math.exp(-Math.pow((lat-25)/13,2))*(Math.exp(-Math.pow((lon-10)/32,2))+Math.exp(-Math.pow((lon-48)/25,2)))+.7*Math.exp(-Math.pow((lat+25)/12,2)-Math.pow((lon-135)/23,2)));
   const polar=Math.max(0,Math.min(1,(Math.abs(lat)-63)/18));
   const green=[73,98,77],sand=[154,137,100],ice=[208,212,207];
   for(let c=0;c<3;c++){const ground=green[c]*(1-desert)+sand[c]*desert;image.data[i+c]=ground*(1-polar)+ice[c]*polar+noise;}
  }else if(Math.abs(lat)>79){image.data[i]=171+noise;image.data[i+1]=188+noise;image.data[i+2]=192+noise;}
  else{image.data[i]+=noise*.3;image.data[i+1]+=noise*.4;image.data[i+2]+=noise*.5;}
 }
 ctx.putImageData(image,0,0);
 return texture(element);
}
export function glowTexture(){
 const element=canvas(128,128),ctx=element.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
 gradient.addColorStop(0,'#fff5d8cc');gradient.addColorStop(.15,'#e8be8266');gradient.addColorStop(.4,'#be906322');gradient.addColorStop(1,'#be906300');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);return texture(element);
}
export function ringTexture(){
 const element=canvas(256,256),ctx=element.getContext('2d');
 const gradient=ctx.createRadialGradient(128,128,75,128,128,128);
 gradient.addColorStop(0,'#b4a58b00');gradient.addColorStop(.08,'#b4a58b99');gradient.addColorStop(.44,'#d9c5a1bb');gradient.addColorStop(.51,'#82776522');gradient.addColorStop(.58,'#c5b79c88');gradient.addColorStop(.91,'#b4a58b77');gradient.addColorStop(1,'#b4a58b00');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);return texture(element);
}

export function starTexture(){
 const element=canvas(64,64),ctx=element.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
 gradient.addColorStop(0,'#ffffff');gradient.addColorStop(.2,'#ffffffdd');gradient.addColorStop(.55,'#ffffff44');gradient.addColorStop(1,'#ffffff00');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);return texture(element);
}
