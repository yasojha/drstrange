// BPHS 35.7–17, seven classical planets; whole-sign houses.
// Geometry only. This is not a personality assessment or event prediction.
const classical=['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
const angular=[1,4,7,10],good=['Mercury','Jupiter','Venus'],harsh=['Sun','Mars','Saturn'];
const bphs='https://sanskritdocuments.org/doc_z_misc_sociology_astrology/horaashaastraEng34-45.html';
const row=(id,name,group,description,verse)=>({id,name,group,description,verse,url:bphs});
const ash=[
 row('rajju','Rajju (rope)','Ashraya','All seven planets in movable signs.','35.7'),
 row('musala','Musala (pestle)','Ashraya','All seven planets in fixed signs.','35.7'),
 row('nala','Nala (reed)','Ashraya','All seven planets in dual signs.','35.7')
];
const dala=[
 row('mala','Mala (garland)','Dala','Mercury, Jupiter and Venus in three distinct angles, without Sun, Mars or Saturn in an angle.','35.8'),
 row('sarpa','Sarpa (serpent)','Dala','Sun, Mars and Saturn in three distinct angles, without Mercury, Jupiter or Venus in an angle.','35.8')
];
const fixed=[
 ['gada','Gada (mace)','Two adjacent angular houses.',9,[[1,4],[4,7],[7,10],[10,1]]],
 ['shakata','Shakata (cart)','First and seventh houses.',9,[[1,7]]],
 ['vihanga','Vihanga (bird)','Fourth and tenth houses.',9,[[4,10]]],
 ['shringataka','Shringataka (triangle)','First, fifth and ninth houses.',10,[[1,5,9]]],
 ['hala','Hala (plough)','A trinal triad other than 1, 5, 9.',10,[[2,6,10],[3,7,11],[4,8,12]]],
 ['kamala','Kamala (lotus)','All four angular houses.',12,[[1,4,7,10]]],
 ['vapi','Vapi (well)','All four succedent or all four cadent houses.',12,[[2,5,8,11],[3,6,9,12]]],
 ['chakra','Chakra (wheel)','Six alternate houses starting with the first.',15,[[1,3,5,7,9,11]]],
 ['samudra','Samudra (ocean)','Six alternate houses starting with the second.',15,[[2,4,6,8,10,12]]]
];
const sequence=(start,n)=>Array.from({length:n},(_,i)=>(start-1+i)%12+1);
const spans=[
 ['yupa','Yupa (pillar)',1,4,13],['shara','Shara (arrow)',4,4,13],
 ['shakti','Shakti (spear)',7,4,13],['danda','Danda (staff)',10,4,13],
 ['nauka','Nauka (boat)',1,7,14],['kuta','Kuta (fort)',4,7,14],
 ['chhatra','Chhatra (umbrella)',7,7,14],['chapa','Chapa (bow)',10,7,14]
];
const shapes=[
 ...fixed.map(([id,name,description,verse])=>row(id,name,'Akriti',description,'35.'+verse)),
 row('vajra','Vajra (thunderbolt)','Akriti','Benefic trio in 1 and 7; harsh trio in 4 and 10; all four angles occupied.','35.11'),
 row('yava','Yava (barley)','Akriti','Benefic trio in 4 and 10; harsh trio in 1 and 7; all four angles occupied.','35.11'),
 ...spans.map(([id,name,start,n,verse])=>row(id,name,'Akriti',`${n} consecutive occupied houses starting at house ${start}.`,'35.'+verse)),
 row('ardhachandra','Ardhachandra (half moon)','Akriti','Seven consecutive occupied houses starting at a non-angular house.','35.14–15')
];
const countNames=[['gola','Gola (globe)'],['yuga','Yuga (pair)'],['shula','Shula (trident)'],['kedara','Kedara (field)'],['pasha','Pasha (loop)'],['dama','Dama (garland)'],['veena','Veena (lute)']];
const counts=countNames.map(([id,name],i)=>row(id,name,'Sankhya',`${i+1} distinct occupied signs.`,'35.16–17'));
export const nabhasaDefinitions=Object.freeze([...ash,...dala,...shapes,...counts]);
const same=(a,b)=>a.length===b.length&&b.every(h=>a.includes(h));
const occupied=planets=>[...new Set(planets.map(p=>p.house))];
export function nabhasaInventory(chart){
 const ps=classical.map(n=>chart.planets.find(p=>p.name===n));
 if(ps.some(p=>!p))throw Error('Seven classical planets required.');
 const houses=occupied(ps),gh=occupied(ps.filter(p=>good.includes(p.name))),hh=occupied(ps.filter(p=>harsh.includes(p.name)));
 const matched=new Set();
 for(let i=0;i<3;i++)if(ps.every(p=>p.sign%3===i))matched.add(ash[i].id);
 if(gh.length===3&&gh.every(h=>angular.includes(h))&&!hh.some(h=>angular.includes(h)))matched.add('mala');
 if(hh.length===3&&hh.every(h=>angular.includes(h))&&!gh.some(h=>angular.includes(h)))matched.add('sarpa');
 for(const [id,,,,sets] of fixed)if(sets.some(set=>same(houses,set)))matched.add(id);
 if(same(houses,angular)&&same(gh,[1,7])&&same(hh,[4,10]))matched.add('vajra');
 if(same(houses,angular)&&same(gh,[4,10])&&same(hh,[1,7]))matched.add('yava');
 for(const [id,,start,n] of spans)if(same(houses,sequence(start,n)))matched.add(id);
 if([2,3,5,6,8,9,11,12].some(start=>same(houses,sequence(start,7))))matched.add('ardhachandra');
 const suppressed=matched.size>0;
 const countId=countNames[houses.length-1][0];
 if(!suppressed)matched.add(countId);
 return {houses:Array.from({length:12},(_,i)=>({house:i+1,planets:ps.filter(p=>p.house===i+1).map(p=>p.name)})),
  rows:nabhasaDefinitions.map(d=>({...d,status:matched.has(d.id)?'present':suppressed&&d.id===countId?'superseded':'absent'}))};
}
