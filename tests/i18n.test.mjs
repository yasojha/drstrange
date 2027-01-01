import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translateText} from '../src/i18n.js';
import {SIGNS} from '../src/engine.js';

test('Hindi localizes navigation and generated chart copy without changing dates or places in English mode', () => {
 const subtitle = 'Example chart · 1 January 1990, 12:40 · New Delhi, Delhi, India';
 assert.equal(translateText('Birth details', 'hi'), 'जन्म की जानकारी');
 assert.equal(translateText('RISING SIGN', 'hi'), 'लग्न राशि');
 assert.equal(translateText(subtitle, 'hi'), 'उदाहरण कुंडली · 1 जनवरी 1990, 12:40 · नई दिल्ली, दिल्ली, भारत');
 assert.equal(translateText(subtitle, 'en'), subtitle);
 assert.equal(translateText('House 4 · Home & belonging · Gemini. Jupiter', 'hi'), 'भाव 4 · घर और अपनापन · मिथुन। गुरु');
});

test('Hindi dial names cover every sign and preserve pada window details', () => {
 const names = ['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'];
 assert.deepEqual(SIGNS.map(name=>translateText(name,'hi')), names);
 assert.equal(translateText('Libra, 08:32–10:50','hi'), 'तुला, 08:32–10:50');
 assert.equal(translateText('Jyeshtha · Pada 1 · No नो','hi'), 'ज्येष्ठा · चरण 1 · No नो');
});

test('timeline details and astrology terms are translated while names and numbers are preserved', () => {
 assert.equal(translateText('Saturn Mahadasha · 1 January 2027 – 3 Aug 2027', 'hi'), 'शनि महादशा · 1 जनवरी 2027 – 3 अगस्त 2027');
 assert.equal(translateText('2 matching event windows.', 'hi'), '2 घटनाएँ फ़िल्टर से मेल खाती हैं।');
 assert.equal(translateText('Age 1–2', 'hi'), 'उम्र 1–2');
 assert.equal(translateText('Yash’s kundali', 'hi'), 'Yash की कुंडली');
 assert.equal(translateText('Loaded “Marriage”. Birth details are locked.', 'hi'), '“Marriage” खुल गई। जन्म जानकारी लॉक है।');
});

test('audited hair and dental evidence localizes in Hindi', () => {
 assert.equal(translateText('Matching traditional hair passages','hi'),'मेल खाने वाले पारंपरिक केश श्लोक');
 assert.equal(translateText('Matching traditional dental passages','hi'),'मेल खाने वाले पारंपरिक दंत श्लोक');
 assert.equal(translateText('Neutral tooth outline','hi'),'दाँतों की सामान्य आकृति');
 assert.equal(translateText('Jataka Tattva 3.324','hi'),'जातक तत्त्व 3.324');
 assert.equal(translateText('Taurus rising receives a full aspect from Mars.','hi'),'वृषभ लग्न पर मंगल की पूर्ण दृष्टि है।');
});
