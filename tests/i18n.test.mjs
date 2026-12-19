import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translateText} from '../src/i18n.js';

test('Hindi localizes navigation and generated chart copy without changing dates or places in English mode', () => {
 const subtitle = 'Example chart · 19 September 1996, 12:40 · Bikaner, Rajasthan, India';
 assert.equal(translateText('Birth details', 'hi'), 'जन्म की जानकारी');
 assert.equal(translateText('RISING SIGN', 'hi'), 'लग्न राशि');
 assert.equal(translateText(subtitle, 'hi'), 'उदाहरण कुंडली · 19 सितंबर 1996, 12:40 · बीकानेर, राजस्थान, भारत');
 assert.equal(translateText(subtitle, 'en'), subtitle);
 assert.equal(translateText('House 4 · Home & belonging · Gemini. Jupiter', 'hi'), 'भाव 4 · घर और अपनापन · मिथुन। गुरु');
});

test('timeline details and astrology terms are translated while names and numbers are preserved', () => {
 assert.equal(translateText('Saturn Mahadasha · 1 January 2027 – 3 Aug 2027', 'hi'), 'शनि महादशा · 1 जनवरी 2027 – 3 अगस्त 2027');
 assert.equal(translateText('2 matching event windows.', 'hi'), '2 घटनाएँ फ़िल्टर से मेल खाती हैं।');
 assert.equal(translateText('Yash’s kundali', 'hi'), 'Yash की कुंडली');
 assert.equal(translateText('Loaded “Marriage”. Birth details are locked.', 'hi'), '“Marriage” खुल गई। जन्म जानकारी लॉक है।');
});
