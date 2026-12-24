import {birthInstant, moonPadaIndex, NAKSHATRAS, siderealAscendant, siderealLongitude, SIGNS} from './engine.js';

export const MINUTE = 60_000;
export const BIRTH_DAY_LENGTH = 24 * 60 * MINUTE;

export function localTimeAtMinute(minute) {
 return [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, '0')).join(':');
}

// Traditional naming syllables, ordered by nakshatra and pada (Drik Panchang).
const syllables = [
 ['Chu चु', 'Che चे', 'Cho चो', 'Laa ला'],
 ['Lee ली', 'Loo लू', 'Le ले', 'Lo लो'],
 ['A अ', 'Ee ई', 'U उ', 'E ए'],
 ['O ओ', 'Vaa वा', 'Vee वी', 'Vu वु'],
 ['Ve वे', 'Vo वो', 'Kaa का', 'Kee की'],
 ['Ku कु', 'Gha घ', 'Ing ङ', 'Chha छ'],
 ['Ke के', 'Ko को', 'Haa हा', 'Hee ही'],
 ['Hu हु', 'He हे', 'Ho हो', 'Daa डा'],
 ['Dee डी', 'Doo डू', 'De डे', 'Do डो'],
 ['Maa मा', 'Mee मी', 'Moo मू', 'Me मे'],
 ['Mo मो', 'Taa टा', 'Tee टी', 'Too टू'],
 ['Te टे', 'To टो', 'Paa पा', 'Pee पी'],
 ['Poo पू', 'Sha ष', 'Na ण', 'Tha ठ'],
 ['Pe पे', 'Po पो', 'Raa रा', 'Ree री'],
 ['Roo रू', 'Re रे', 'Ro रो', 'Taa ता'],
 ['Tee ती', 'Too तू', 'Te ते', 'To तो'],
 ['Naa ना', 'Nee नी', 'Noo नू', 'Ne ने'],
 ['No नो', 'Yaa या', 'Yee यी', 'Yoo यू'],
 ['Ye ये', 'Yo यो', 'Bhaa भा', 'Bhee भी'],
 ['Bhoo भू', 'Dhaa धा', 'Phaa फा', 'Dha ढ'],
 ['Bhe भे', 'Bho भो', 'Jaa जा', 'Jee जी'],
 ['Khee खी', 'Khoo खू', 'Khe खे', 'Kho खो'],
 ['Gaa गा', 'Gee गी', 'Gu गु', 'Ge गे'],
 ['Go गो', 'Saa सा', 'See सी', 'Soo सू'],
 ['Se से', 'So सो', 'Daa दा', 'Dee दी'],
 ['Doo दू', 'Tha थ', 'Jha झ', 'Yna ञ'],
 ['De दे', 'Do दो', 'Cha च', 'Chee ची']
];

export function namingPada(index) {
 const nakshatra = Math.floor(index / 4);
 const pada = index % 4;
 const [syllable, devanagari] = syllables[nakshatra][pada].split(' ');
 return {name: NAKSHATRAS[nakshatra], pada: pada + 1, syllable, devanagari};
}

export function nakshatraSpans(padas) {
 const spans = [];
 for (const {name,start,end} of padas) {
  const current = spans.at(-1);
  if (current?.name === name && current.end === start) current.end = end;
  else spans.push({name,start,end});
 }
 return spans;
}

function dayWindows(indexAt, describe, step) {
 const windows = [];
 let start = 0;
 let index = indexAt(start);
 // Bracket changes first, then narrow each boundary to a millisecond.
 for (let end = step; end <= BIRTH_DAY_LENGTH; end += step) {
  const nextIndex = indexAt(end);
  if (nextIndex === index) continue;
  let before = end - step;
  let after = end;
  while (after - before > 1) {
   const middle = Math.floor((before + after) / 2);
   if (indexAt(middle) === index) before = middle;
   else after = middle;
  }
  windows.push({start, end: after, ...describe(index)});
  start = after;
  index = nextIndex;
 }
 if (start < BIRTH_DAY_LENGTH) windows.push({start, end: BIRTH_DAY_LENGTH, ...describe(index)});
 return windows;
}

export function calculateBirthDay(input, astronomy) {
 const {date, lat, lon, offset} = input;
 if ([lat, lon, offset].some(value => value == null || String(value).trim() === '')) {
  throw Error('Enter the birthplace coordinates and UTC offset.');
 }
 const latitude = Number(lat);
 const longitude = Number(lon);
 if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 65 || Math.abs(longitude) > 180) {
  throw Error('Check the latitude and longitude.');
 }
 const midnight = +birthInstant(date, '00:00', offset);
 const moons = new Map();
 function moonAt(time) {
  if (!moons.has(time)) moons.set(time, siderealLongitude('Moon', new Date(midnight + time), astronomy));
  return moons.get(time);
 }
 const sign = index => ({name: SIGNS[index]});
 return {
  lagna: dayWindows(time => Math.floor(siderealAscendant(new Date(midnight + time), latitude, longitude, astronomy) / 30), sign, MINUTE),
  rashi: dayWindows(time => Math.floor(moonAt(time) / 30), sign, 5 * MINUTE),
  nakshatra: dayWindows(time => moonPadaIndex(moonAt(time)), namingPada, 5 * MINUTE)
 };
}
