import {validatePublicProfile,type PublicProfile} from './domain.js';
const obama={label:'Hawaii birth certificate (White House archive)',url:'https://obamawhitehouse.archives.gov/sites/default/files/rss_viewer/birth-certificate-long-form.pdf'};
const royal={label:'The Royal Family — early life and education',url:'https://www.royal.uk/the-queens-early-life-and-education'};
const charles={label:'The Royal Family — recorded birth time',url:'https://www.royal.uk/100-coronation-facts'};
const william={label:'The Royal Family — birth announcement',url:'https://www.royal.uk/the-prince-of-wales'};
const harry={label:'The Royal Family — recorded birth time',url:'https://www.royal.uk/sussex'};
const london1948={label:'London historical time zone (1948)',url:'https://www.timeanddate.com/time/zone/uk/london?year=1948'};
const london1980s={label:'London historical time zones (1980s)',url:'https://www.timeanddate.com/time/zone/uk/london?year=1980'};
export const initialProfiles:PublicProfile[]=[
 {id:'barack-obama',name:'Barack Obama',category:'Politics',country:'United States',
 birth:{gender:'male',date:'1961-08-04',time:'19:24',unknownTime:false,city:'Honolulu, Hawaii, USA',lat:21.3069,lon:-157.8583,offset:-10},rating:'AA',ratingNote:'Offplane rating: official birth certificate. City-centre coordinates.',sources:[obama]},
 {id:'elizabeth-ii',name:'Elizabeth II',category:'Royalty',country:'United Kingdom',
 birth:{gender:'female',date:'1926-04-21',time:'02:40',unknownTime:false,city:'London, United Kingdom',lat:51.5074,lon:-0.1278,offset:1},rating:'A',ratingNote:'Offplane rating: official Royal Family account; historical British Summer Time. City-centre coordinates.',sources:[royal]},
 {id:'charles-iii',name:'Charles III',category:'Royalty',country:'United Kingdom',
 birth:{gender:'male',date:'1948-11-14',time:'21:14',unknownTime:false,city:'London, United Kingdom',lat:51.5074,lon:-0.1278,offset:0},rating:'A',ratingNote:'Offplane rating: birth time published by the Royal Family. Historical GMT; city-centre coordinates.',sources:[charles,london1948]},
 {id:'prince-william',name:'Prince William',category:'Royalty',country:'United Kingdom',
 birth:{gender:'male',date:'1982-06-21',time:'21:03',unknownTime:false,city:'London, United Kingdom',lat:51.5074,lon:-0.1278,offset:1},rating:'A',ratingNote:'Offplane rating: Royal Family account of the birth announcement. British Summer Time; city-centre coordinates.',sources:[william,london1980s]},
 {id:'prince-harry',name:'Prince Harry',category:'Royalty',country:'United Kingdom',
 birth:{gender:'male',date:'1984-09-15',time:'16:20',unknownTime:false,city:'London, United Kingdom',lat:51.5074,lon:-0.1278,offset:1},rating:'A',ratingNote:'Offplane rating: birth time published by the Royal Family. British Summer Time; city-centre coordinates.',sources:[harry,london1980s]}
].map(validatePublicProfile);
