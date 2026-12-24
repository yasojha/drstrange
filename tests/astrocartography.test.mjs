import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {globeVector, lineDistance, lineSamples, planetaryLines, shadeDistance} from '../src/astrocartography.js';

const context={Date};
vm.createContext(context);
vm.runInContext(fs.readFileSync(new URL('../src/vendor/astronomy.js',import.meta.url),'utf8'),context);
const astronomy=context.Astronomy;
const birth=new Date('1990-01-01T06:30:00Z');
const lines=planetaryLines(birth,astronomy);

test('planetary lines agree with observed sky geometry at the birth instant',()=>{
 assert.equal(lines.length,28);
 for(const line of lines){
  const [lon,lat]=lineSamples(line)[180];
  assert.ok(lineDistance(line,globeVector(lat,lon))<1e-6);
  const observer=new astronomy.Observer(lat,lon,0);
  const {ra,dec}=astronomy.Equator(line.planet,birth,observer,true,true);
  const {altitude,azimuth}=astronomy.Horizon(birth,observer,ra,dec);
  if(line.angle==='AC'||line.angle==='DC'){
   // Observer includes parallax; this map uses geocentric positions.
   assert.ok(Math.abs(altitude)<1.1);
   assert.equal(azimuth<180,line.angle==='AC');
  }else{
   assert.equal(altitude>0,line.angle==='MC');
  }
 }
});

test('shaded distance uses the selected half of the globe and changes with birth time',()=>{
 const mc=lines.find(line=>line.planet==='Sun'&&line.angle==='MC');
 const [lon]=lineSamples(mc)[180];
 const east=offset=>globeVector(0,lon+offset);
 assert.ok(shadeDistance(mc,east(2))>220&&shadeDistance(mc,east(2))<225);
 assert.equal(shadeDistance(mc,east(3)),Infinity);
 assert.equal(shadeDistance(mc,east(180)),Infinity);
 const shifted=planetaryLines(new Date(+birth+5*60000),astronomy).find(line=>line.planet==='Sun'&&line.angle==='MC');
 assert.ok(lineDistance(shifted,east(0))>130);
});
