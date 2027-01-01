import {createHash} from 'node:crypto';
import {validatePublicProfile,type PublicProfile} from './domain.js';
function portrait(file:string,credit:string,license:string,licenseUrl:string){
 const hash=createHash('md5').update(file).digest('hex');
 return {url:'https://upload.wikimedia.org/wikipedia/commons/'+hash[0]+'/'+hash.slice(0,2)+'/'+encodeURIComponent(file),source:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file),credit,license,licenseUrl};
}
const obama={label:'Hawaii birth certificate (White House archive)',url:'https://obamawhitehouse.archives.gov/sites/default/files/rss_viewer/birth-certificate-long-form.pdf'};
const obamaLife={label:'Obama Presidential Library',url:'https://www.obamalibrary.gov/obamas/president-barack-obama'};
const royal={label:'The Royal Family — early life and education',url:'https://www.royal.uk/the-queens-early-life-and-education'};
const royalLife={label:'The Royal Family — Platinum Jubilee facts',url:'https://www.royal.uk/70-facts-mark-queens-platinum-jubilee'};
const icc={label:'ICC — career and birthplace',url:'https://www.icc-cricket.com/news/tendulkar-becomes-first-to-score-100-centuries'};
const iccHof={label:'ICC Hall of Fame',url:'https://www.icc-cricket.com/hall-of-fame/hall-of-famers/hall-of-famer-sachin-tendulkar'};
export const initialProfiles:PublicProfile[]=[
 {id:'barack-obama',name:'Barack Obama',category:'Politics',country:'United States',description:'44th president of the United States.',
 birth:{gender:'male',date:'1961-08-04',time:'19:24',unknownTime:false,city:'Honolulu, Hawaii, USA',lat:21.3069,lon:-157.8583,offset:-10},rating:'AA',ratingNote:'Offplane rating: official birth certificate. City-centre coordinates.',
 sources:[obama],portrait:portrait('Barack-Obama-portrait-PD.jpeg','Pete Souza / White House (cropped by Commons contributor)','US public domain','https://commons.wikimedia.org/wiki/Template:PD-USGov-POTUS'),
 events:[{date:'2008-11-04',title:'Elected president',source:obamaLife},{date:'2009-01-20',title:'Presidential inauguration',source:obamaLife}]},
 {id:'elizabeth-ii',name:'Elizabeth II',category:'Royalty',country:'United Kingdom',description:'Queen of the United Kingdom from 1952 to 2022.',
 birth:{gender:'female',date:'1926-04-21',time:'02:40',unknownTime:false,city:'London, United Kingdom',lat:51.5074,lon:-0.1278,offset:1},rating:'A',ratingNote:'Offplane rating: official Royal Family account; historical British Summer Time. City-centre coordinates.',
 sources:[royal],portrait:portrait('Elizabeth_II_1959.jpg','Library and Archives Canada / Government of Canada (Commons crop)','CC BY 2.0','https://creativecommons.org/licenses/by/2.0/'),
 events:[{date:'1936-12',title:'Became next in line to the throne',source:royal},{date:'1953-06-02',title:'Coronation',source:royalLife}]},
 {id:'sachin-tendulkar',name:'Sachin Tendulkar',category:'Sports',country:'India',description:'Indian cricketer and ICC Hall of Fame inductee.',
 birth:{gender:'male',date:'1973-04-24',time:'',unknownTime:true,city:'Mumbai, India',lat:19.076,lon:72.8777,offset:5.5},rating:'X',ratingNote:'Offplane rating: date and city verified by ICC; reliable birth time not established.',
 sources:[icc],portrait:portrait('SachinTendulkar.jpg','Bollywood Hungama','CC BY 3.0','https://creativecommons.org/licenses/by/3.0/'),
 events:[{date:'1989-11-15',title:'International debut',source:iccHof},{date:'2012-03-16',title:'100th international century',source:icc},{date:'2019',title:'ICC Hall of Fame induction',source:iccHof}]}
].map(validatePublicProfile);
