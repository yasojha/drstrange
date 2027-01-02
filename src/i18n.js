import {labels} from './hi-labels.js';
import {readings, prasnaReadings, profileReadings, timelineReadings} from './hi-readings.js';

const hindi = new Map([labels, readings, prasnaReadings, profileReadings, timelineReadings]
 .join('\n').trim().split(/\n+/).map(line => line.split('|')));
for(const [source,translation] of [
 ['Explore your kundali.','अपनी कुंडली देखें।'],['Start with your birth date, time and place, or open a saved profile.','अपनी जन्म तिथि, समय और स्थान दर्ज करें, या सहेजी गई प्रोफ़ाइल खोलें।'],
 ['Your birth chart, in perspective.','अपनी जन्म कुंडली को नए नज़रिए से देखें।'],
 ['Explore Vedic astrology through your kundali, life calendar and the sky at the moment of your birth.','अपनी कुंडली, जीवन कैलेंडर और जन्म के समय के आकाश से वैदिक ज्योतिष को समझें।'],
 ['Return to my chart','मेरी कुंडली पर लौटें'],['Guest calculations stay in this browser. Saved profiles require your account.','अतिथि गणनाएँ इसी ब्राउज़र में रहती हैं। प्रोफ़ाइल सहेजने के लिए खाता आवश्यक है।'],
 ['Have a specific question? Cast a chart for the time and place of the question, without entering birth details.','कोई विशेष प्रश्न है? जन्म विवरण के बिना प्रश्न के समय और स्थान की कुंडली बनाएँ।'],
 ['Explore Prasna Kundali','प्रश्न कुंडली देखें'],['Explore your kundali','अपनी कुंडली देखें'],
 ['Birth & divisional charts','जन्म और वर्ग कुंडलियाँ'],['North Indian kundali, planetary positions, strength, Bhav Chalit and divisional charts.','उत्तर भारतीय कुंडली, ग्रह स्थिति, बल, भाव चलित और वर्ग कुंडलियाँ।'],
 ['Life calendar & turning points','जीवन कैलेंडर और महत्वपूर्ण मोड़'],['Review past and future astrological timing windows, dashas and life signals together.','पिछली और आने वाली ज्योतिषीय समयावधियाँ, दशाएँ और जीवन संकेत एक साथ देखें।'],
 ['Sky, time & location','आकाश, समय और स्थान'],['Explore the birth sky, time machine, birth time calibration and astrocartography.','जन्म आकाश, टाइम मशीन, जन्म समय समायोजन और ज्योतिषीय मानचित्र देखें।'],
 ['Astrological interpretations are experimental, not established predictions.','ज्योतिषीय व्याख्याएँ प्रयोगात्मक हैं, प्रमाणित भविष्यवाणियाँ नहीं।'],['Learn about the methods and limitations.','विधियों और सीमाओं के बारे में जानें।'],['Home','मुखपृष्ठ'],
 ['Enter birth details','जन्म विवरण दर्ज करें'],['Name','नाम'],
 ['Technical charts','तकनीकी कुंडलियाँ'],['Locations','स्थान'],
 ['Show bottom navigation','नीचे का नेविगेशन दिखाएँ'],['Overview','सारांश'],['Show icon sidebar','आइकन साइडबार दिखाएँ'],['Expand sidebar','साइडबार फैलाएँ'],
 ['Income and health charts','आय और स्वास्थ्य चार्ट'],['Event timeline','घटनाओं की समयरेखा'],['View kundali ↗','कुंडली देखें ↗'],['View evidence','साक्ष्य देखें'],
 ['Minimise sidebar','साइडबार छोटा करें'],['Hide sidebar','साइडबार छिपाएँ'],
 ['Guest chart','अतिथि कुंडली'],['optional for guest charts','अतिथि कुंडली के लिए वैकल्पिक'],
 ['Updating chart…','कुंडली अपडेट हो रही है…'],
 ['Could not refresh this widget. Recalculate to retry.','इस अनुभाग को अपडेट नहीं कर सके। दोबारा गणना करें।']
])hindi.set(source,translation);
const monthNames = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
const dateMonth = new RegExp(String.raw`\b(\d{1,2}\s+)(${monthNames})(?=\s+\d{4}\b)`, 'g');
const patterns = [
 [new RegExp(`^(${monthNames}) (\\d{4})$`), ([name,year]) => `${fragment(name)} ${year}`],
 [new RegExp(`^(${monthNames} \\d{4}) – (${monthNames} \\d{4})$`), ([start,end]) => `${fragment(start)} – ${fragment(end)}`],
 [/^More windows \((\d+)\)$/, ([count]) => `अन्य समयावधियाँ (${count})`],
 [/^House (\d+) · Maraka (\d+) \/ (\d+)$/, ([reference,first,second]) => `भाव ${reference} · मारक ${first} / ${second}`],
 [/^(.+)’s kundali$/, ([name]) => `${name} की कुंडली`],
 [/^Saved “(.+)” on this device\.$/, ([name]) => `“${name}” इस डिवाइस पर सहेजी गई।`],
 [/^Loaded “(.+)”\. Complete the birth details below\.$/, ([name]) => `“${name}” खुल गई। नीचे जन्म जानकारी पूरी करें।`],
 [/^Loaded “(.+)”\. Birth details are locked\.$/, ([name]) => `“${name}” खुल गई। जन्म जानकारी लॉक है।`],
 [/^Deleted “(.+)” from this device\.$/, ([name]) => `“${name}” इस डिवाइस से हटाई गई।`],
 [/^Current position selected \(approximately (.+) m accuracy\)\. Use it only if this is your birthplace\. Check the UTC offset at birth; GPS does not provide historical time zones\.$/, ([meters]) => `मौजूदा स्थान चुना गया (लगभग ${meters} मीटर की सटीकता)। यही आपका जन्म स्थान हो तो इसे इस्तेमाल करें। जन्म के समय का UTC अंतर जाँचें। GPS पुराने समय क्षेत्र नहीं बताता।`],
 [/^Natal house (\d+) · (.+)$/, ([house,topic]) => `जन्म भाव ${house} · ${fragment(topic)}`],
 [/^House (\d+) · (.+?) · (.+?)\. (.+)$/, ([number, topic, sign, detail]) =>
  `भाव ${number} · ${fragment(topic)} · ${fragment(sign)}। ${fragment(detail)}`],
 [/^House (\d+)([ ·,:].*|$)$/, ([number, tail]) => `भाव ${number}${tail ? fragment(tail) : ''}`],
 [/^(\d+)(?:st|nd|rd|th) house$/, ([house]) => `भाव ${house}`],
 [/^(\d+) matching event windows?\.$/, ([count]) => `${count} घटनाएँ फ़िल्टर से मेल खाती हैं।`],
 [/^(\d+) matching calendar (?:entry|entries)\.$/, ([count]) => `कैलेंडर में ${count} परिणाम मिले।`],
 [/^(\d+) selected$/, ([count]) => `${count} चुने गए`],
 [/^Ruler of house (\d+)$/, ([house]) => `भाव ${house} का स्वामी`],
 [/^Influence on house (\d+)$/, ([house]) => `भाव ${house} पर प्रभाव`],
 [/^(.+?) (Mahadasha|Antardasha)$/, ([planet, period]) => `${fragment(planet)} ${fragment(period)}`],
 [/^(.+?) The event must fall inside the dates above\.$/, ([detail]) =>
  `${fragment(detail)} ${hindi.get('The event must fall inside the dates above.')}`],
 [/^(.+?) (Signal strength describes agreement between charts\. Evidence can come from different solar months in a combined window\.)$/, ([detail, appendix]) =>
  `${fragment(detail)} ${hindi.get(appendix)}`],
 [/^AGE (\d+)$/, ([age]) => `उम्र ${age}`],
 [/^Age (\d+(?:–\d+)?)$/, ([age]) => `उम्र ${age}`],
 [/^Rank (\d+)$/, ([rank]) => `क्रम ${rank}`],
 [/^Relative signal ([\d.]+)\.?(.*)$/, ([score, tail]) => `सापेक्ष संकेत ${score}${tail ? `। ${fragment(tail)}` : ''}`],
 [/^Rank (\d+) within (.+)$/, ([rank, category]) => `${fragment(category)} में क्रम ${rank}`],
 [/^(#[\d]+)$/, ([rank]) => rank],
 [/^(Super Strong|Strongest|Potential|Lower signal|Strong|Mid|Mild|Weak) (?:relative )?signal$/, ([level]) => `${fragment(level)} संकेत`],
 [/^(.+) (rising|Lagna)$/, ([sign]) => `${fragment(sign)} लग्न`],
 [/^Moon in (.+?)\. Highlighted: (.+?) in (.+?), house (\d+)\.$/, ([sign, planet, placement, house]) => `चंद्रमा ${fragment(sign)} में। मुख्य स्थिति ${fragment(planet)} ${fragment(placement)} राशि के भाव ${house} में है।`],
 [/^(.+?) rising receives a full aspect from (.+?)\.$/, ([sign, planets]) =>
  `${fragment(sign)} लग्न पर ${fragment(planets)} की पूर्ण दृष्टि है।`],
 [/^Sun and Saturn share (.+) in house (\d+)$/, ([sign, house]) =>
  `भाव ${house} की ${fragment(sign)} राशि में सूर्य और शनि साथ हैं`],
 [/^(.+?) in the same sign as the second-house ruler$/, ([planets]) =>
  `दूसरे भाव के स्वामी की राशि में ${fragment(planets)}`],
 [/^(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu|Lagna) in ([A-Za-z]+)(?=\s*·|$)(.*)$/, ([planet, sign, tail]) =>
  `${fragment(planet)} ${fragment(sign)} में${tail ? fragment(tail) : ''}`],
 [/^Moon in (.+?)(?= · |$)(.*)$/, ([sign, tail]) => `चंद्रमा ${fragment(sign)} में${tail ? fragment(tail) : ''}`],
 [/^Saturn in (.+?)(?= · |$)(.*)$/, ([sign, tail]) => `शनि ${fragment(sign)} में${tail ? fragment(tail) : ''}`],
 [/^Eligible future months: (.+)$/, ([range]) => `पात्र आगामी माह: ${range}`],
 [/^Forecast period: (.+)$/, ([range]) => `पूर्वानुमान अवधि: ${range}`],
 [/^Eligible completed months: (.+)$/, ([range]) => `पात्र पूर्ण माह: ${range}`],
 [/^Reviewed months: (\d+) \/ (\d+) · Unreviewed months: (\d+) · Year-only months: (\d+)$/, ([n,total,unknown,broad]) => `जाँचे गए माह: ${n} / ${total} · अजाँचे माह: ${unknown} · केवल वर्ष वाले माह: ${broad}`],
 [/^Reviewed months: (\d+) \/ (\d+)$/, ([n,total]) => `जाँचे गए माह: ${n} / ${total}`],
 [/^Unreviewed months: (\d+)$/, ([n]) => `अजाँचे माह: ${n}`],
 [/^Year-only months: (\d+)$/, ([n]) => `केवल वर्ष वाले माह: ${n}`],
 [/^(\d+) \/ 12 flagged months$/, ([n]) => `12 में से ${n} चिह्नित माह`],
 [/^Showing (\d+) of (\d+) time ranges\.$/, ([shown,total]) => `${total} में से ${shown} समय खंड दिख रहे हैं।`],
 [/^Checking birth times$/, () => 'जन्म समयों की जाँच'],
 [/^Checked (\d+) birth times$/, ([count]) => `${count} जन्म समय जाँचे गए`],
 [/^Birth time updated to (.+)\.$/, ([time]) => `जन्म समय अब ${time} है।`],
 [/^Pada (\d+)$/, ([pada]) => `चरण ${pada}`],
 [/^(\d+) matching minutes$/, ([amount]) => `मेल खाने वाले ${amount} मिनट`],
 [/^(\d+) better-fitting windows found\.$/, ([amount]) => `बेहतर मेल के ${amount} समय खंड मिले।`],
 [/^Preview kundali for (.+)$/, ([time]) => `${fragment(time)} की कुंडली देखें`],
 [/^(\d+) of (\d+) reviewed\.$/, ([count, total]) => `${total} में से ${count} का मिलान हुआ।`],
 [/^(Right|Left) (.+)$/, ([side, region]) => `${fragment(side)} ${fragment(region)}`],
 [/^(.+) rules the rising Navamsha$/, ([planet]) => `${fragment(planet)} नवांश लग्न का स्वामी है`],
 [/^(.+) is in the traditional house of gains\.$/, ([planet]) => `${fragment(planet)} पारंपरिक लाभ भाव में है।`],
 [/^The total matches \((.+)\)\. The split differs from the chart’s estimates\.$/, ([count]) => `कुल संख्या ${count} मेल खाती है। बँटवारा कुंडली के अनुमान से अलग है।`],
 [/^Your total is (.+?)\. The chart estimates (.+?)\.$/, ([actual, estimated]) => `आपकी कुल संख्या ${actual} है। कुंडली का अनुमान ${estimated} है।`],
 [/^Checking major turning points$/, () => 'बड़े बदलावों की जाँच'],
 [/^Checking the next ten years$/, () => 'अगले दस साल की जाँच'],
 [/^Ranking life windows$/, () => 'जीवन के योगों की तुलना'],
 [/^(\d+) of (\d+)$/, ([count, total]) => `${total} में से ${count}`],
 [/^Adult-life review · (\d+) past candidates, (\d+) life and travel windows\.$/, ([past, windows]) => `वयस्क जीवन समीक्षा · बीती घटनाओं के ${past} अनुमान और जीवन व यात्रा के ${windows} योग।`],
 [/^Your timeline · (\d+) past candidates, (\d+) future turning points, (\d+) life and travel windows\.$/, ([past, future, windows]) => `आपकी समयरेखा · बीती घटनाओं के ${past} अनुमान, आने वाले ${future} बड़े बदलाव और जीवन व यात्रा के ${windows} योग।`],
 [/^Saturn’s sidereal transit relative to your natal Moon in (.+?)\. Retrograde crossings can change the phase or interrupt the period\.$/, ([sign]) => `${fragment(sign)} में स्थित जन्म के चंद्रमा के सापेक्ष शनि का निरयन गोचर। वक्री चाल चरण बदल सकती है या अवधि को बीच में रोक सकती है।`],
 [/^KP timing \(partial\): (.+)$/, ([status]) => `केपी समय (आंशिक) · ${fragment(status)}`],
 [/^(.+) and (.+) have no aspect within 6° in this reading\.$/, ([one, two]) =>
  `इस कुंडली में ${fragment(one)} और ${fragment(two)} के बीच 6° के भीतर दृष्टि नहीं है।`],
 [/^(.+) represents both sides of this check\.$/, ([planet]) => `${fragment(planet)} दोनों पक्षों का प्रतिनिधित्व करता है।`],
 [/^([\d.]+)° from exact\.$/, ([orb]) => `पूर्ण दृष्टि से ${orb}° का अंतर।`],
 [/^(applying|separating|exact) (conjunction|sextile|square|trine|opposition)$/, ([phase, aspect]) =>
  `${fragment(phase)} ${fragment(aspect)}`],
 [/^(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu) and (Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)$/, ([one, two]) =>
  `${fragment(one)} और ${fragment(two)}`],
 [/^Houses with the main planets checked: ([\d, ]+)\.$/, ([houses]) => `मुख्य ग्रहों के लिए जाँचे गए भाव ${houses}।`],
 [/^The main chart connection between (.+) is moving apart\.$/, ([parties]) => `${fragment(parties)} बीच का मुख्य योग अलग हो रहा है।`],
 [/^The chart lacks a clear active connection between (.+)\.$/, ([parties]) => `${fragment(parties)} बीच कोई साफ़ सक्रिय योग नहीं है।`],
 [/^The main chart connection between (.+) is supportive\.$/, ([parties]) => `${fragment(parties)} बीच का मुख्य योग अनुकूल है।`],
 [/^The main chart connection between (.+) points to resistance\.$/, ([parties]) => `${fragment(parties)} बीच का मुख्य योग रुकावट का संकेत देता है।`],
 [/^Start where you last had it: (.+)\.$/, ([place]) => `आख़िरी बार जहाँ चीज़ आपके पास थी, वहीं से शुरू करें। ${place}`],
 [/^A near-full Moon is supported by (.+)\.$/, ([support]) => `लगभग पूर्ण चंद्रमा को ${fragment(support)} का सहारा है।`],
 [/^Muntha in house (\d+)$/, ([house]) => `भाव ${house} में मुंथा`],
 [/^Annual Muntha in house (\d+)$/, ([house]) => `भाव ${house} में वार्षिक मुंथा`],
 [/^Challenging aspect between (.+?) and (.+?) involves the ruler of house (\d+)$/, ([one, two, house]) => `${fragment(one)} और ${fragment(two)} की कठिन दृष्टि में भाव ${house} का स्वामी शामिल है।`],
 [/^Friendly aspect between (.+?) and (.+?) supports the ruler of house (\d+)$/, ([one, two, house]) => `${fragment(one)} और ${fragment(two)} की अनुकूल दृष्टि भाव ${house} के स्वामी को सहारा देती है।`],
 [/^Friendly aspect between the rulers of houses (\d+) and (\d+)$/, ([one, two]) => `भाव ${one} और ${two} के स्वामियों के बीच अनुकूल दृष्टि`],
 [/^(\d+) distinct occupied signs\.$/, ([n]) => `${n} अलग-अलग ग्रहयुक्त राशियाँ।`],
 [/^(\d+) consecutive occupied houses starting at house (\d+)\.$/, ([n,h]) => `भाव ${h} से शुरू होने वाले ${n} लगातार ग्रहयुक्त भाव।`],
 [/^Moon is house (\d+) from Jupiter$/, ([h]) => `चंद्रमा गुरु से भाव ${h} में`],
 [/^(.+?) debilitated; cancellation support: (.+)$/, ([p,others]) => `${fragment(p)} नीच; भंग का समर्थन: ${fragment(others)}`],
 [/^House (\d+) contains (\d+) classical planets: (.+)$/, ([h,n,ps]) => `भाव ${h} में ${n} शास्त्रीय ग्रह: ${fragment(ps)}`],
 [/^Cancellation support: (.+)$/, ([ps]) => `भंग का समर्थन: ${fragment(ps)}`],
 [/^Moon neighbours: (.+)$/, ([ps]) => `चंद्रमा के पड़ोसी ग्रह: ${fragment(ps)}`],
 [/^(.+?) angular from ascendant$/, ([p])=>`${fragment(p)} लग्न से केंद्र में`],
 [/^(.+?) angular from Moon$/, ([p])=>`${fragment(p)} चंद्रमा से केंद्र में`],
 [/^(.+?) and (.+?) mutually angular$/, ([a,b])=>`${fragment(a)} और ${fragment(b)} परस्पर केंद्र में`],
 [/^(.+?) gives a full sign aspect to (.+)$/, ([a,b])=>`${fragment(a)} की ${fragment(b)} पर पूर्ण राशि दृष्टि`],
 [/^House (\d+) and 10 lords exchange signs \((.+?), (.+?)\)$/, ([h,one,two]) => `भाव ${h} और 10 के स्वामियों (${fragment(one)}, ${fragment(two)}) की राशि का परिवर्तन योग`],
 [/^House 10 lord (.+?) shares a sign with house (\d+) lord (.+)$/, ([t,h,p]) => `दशम भाव के स्वामी ${fragment(t)} और भाव ${h} के स्वामी ${fragment(p)} एक ही राशि में`],
 [/^(.+?), ruler of house 10, in own or exaltation sign$/, ([p]) => `दशम भाव के स्वामी ${fragment(p)} अपनी या उच्च राशि में`],
 [/^(.+?), ruler of house (\d+), in house (\d+)$/, ([planet, from, to]) => `भाव ${from} के स्वामी ${fragment(planet)} भाव ${to} में`],
 [/^(.+) by solar return year\. Values are relative astrological signals, not actual outcomes\.$/, ([label]) => `हर सौर वर्ष के लिए ${fragment(label)}। ये सापेक्ष ज्योतिषीय संकेत हैं, वास्तविक नतीजे नहीं।`],
 [/^(\d{4}): relative signal ([\d.]+)$/, ([year, score]) => `${year} का सापेक्ष संकेत ${score}`],
 [/^Current chart · (.+) at (.+) local$/, ([date, time]) => `मौजूदा कुंडली · ${fragment(date)}, स्थानीय समय ${time}`],
 [/^Annual and monthly return signals in (.+?); KP timing (.+?)\.$/, ([topic, status]) =>
  `${fragment(topic)} में वर्ष और मास कुंडली के संकेत। केपी समय में ${fragment(status)}।`],
 [/^Siblings, 3rd from Mars: (.+?)\. The displayed estimate adds the person whose chart you’re reviewing\.$/, ([detail]) =>
  `मंगल से तीसरे भाव के भाई-बहन के संकेत · ${fragment(detail)}। अनुमान में वह व्यक्ति भी शामिल है जिसकी कुंडली देख रहे हैं।`],
 [/^Father’s siblings \((.+?) combined\), 9th from Sun: (.+?)\.$/, ([count, detail]) =>
  `पिता के भाई-बहन (कुल ${count}) सूर्य से नौवें भाव से · ${fragment(detail)}।`],
 [/^Children, 5th from Jupiter: (.+?)\. Excluded for sign dignity: (.+?)\.$/, ([detail, dignity]) =>
  `संतान, गुरु से पाँचवाँ भाव · ${fragment(detail)}। राशि बल के आधार पर हटाए गए · ${fragment(dignity)}।`],
 [/^No clear change in (.+)\.$/, ([topic]) => `${fragment(topic)} में कोई साफ़ बदलाव नहीं।`],
 [/^(.+) (?:supporting )?signal$/, ([topic]) => {
  const translated = fragment(topic);
  return translated === topic ? undefined : `${translated} का संकेत`;
 }]
];

hindi.set('Sept', 'सितंबर');
const lowercaseHindi = new Map([...hindi].map(([en, hi]) => [en.toLowerCase(), hi]));

function fragment(source) {
 const value = source.trim();
 const exact = hindi.get(value) ?? lowercaseHindi.get(value.toLowerCase());
 if (exact !== undefined) return source.replace(value, () => exact);
 for (const [pattern, translate] of patterns) {
  const match = value.match(pattern);
  if (!match) continue;
  const result = translate(match.slice(1));
  if (result !== undefined) return source.replace(value, () => result);
 }
 // Treat each section in a composed reading independently. Preserve unknown text and all values.
 // Complete sentences may be entries alongside standalone labels.
 if (/^[A-Za-z ]+\.$/.test(value) && hindi.has(value.slice(0, -1))) {
  return source.replace(value, () => hindi.get(value.slice(0, -1)) + '।');
 }
 const parts = source.split(/(\s+·\s+|\s*\/\s*(?=[A-Za-z])|,\s+|:\s+|(?<=\.)\s+(?=[A-Z])|^●\s+|^✦\s+)/);
 if (parts.length > 1 && parts.some((part, index) => index % 2 === 0 && part && part !== source)) {
  return parts.map((part, index) => index % 2 ? part : fragment(part)).join('');
 }
 return source.replace(dateMonth, (_, day, month) => day + hindi.get(month));
}

export function translateText(source, language) {
 if (language !== 'hi' || !source.trim()) return source;
 // Static HTML can wrap a sentence across lines. Keep the surrounding whitespace for inline icons/labels.
 const normalized = source.trim().replace(/\s+/g, ' ');
 return source.replace(source.trim(), () => fragment(normalized));
}

const languageKey = 'v-dimensions.language';
const attributes = ['aria-label', 'placeholder', 'title', 'label'];
const textSources = new WeakMap();
const attributeSources = new WeakMap();
const skip = 'script, style, [data-i18n-skip]';

export function sourceText(node) {
 if (node.nodeType === 3) {
  const entry = textSources.get(node);
  return entry?.rendered === node.data ? entry.source : node.data;
 }
 return Array.from(node.childNodes, sourceText).join('');
}

function readSavedLanguage() {
 try { return localStorage.getItem(languageKey) === 'hi' ? 'hi' : 'en'; } catch { return 'en'; }
}

function setupLanguage() {
 const buttons = [...document.querySelectorAll('[data-language]')];
 let language = readSavedLanguage();

 function translateNode(node) {
  if (node.nodeType === 3) {
   const parent = node.parentElement;
   if (!parent || parent.closest(`${skip}, textarea`)) return;
   if (parent.tagName === 'OPTION' && /^(saved|preset|cloud):/.test(parent.value)) return;
   const source = sourceText(node);
   const rendered = translateText(source, language);
   if (rendered !== node.data) {
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.value = parent.value;
    node.data = rendered;
   }
   textSources.set(node, {source, rendered});
   return;
  }
  if (node.nodeType !== 1 || node.closest(skip)) return;
  const tracked = attributeSources.get(node) ?? new Map();
  for (const attr of node.matches('[data-i18n-value]') ? [...attributes, 'value'] : attributes) {
   const value = node.getAttribute(attr);
   if (value === null) {
    tracked.delete(attr);
    continue;
   }
   const last = tracked.get(attr);
   const source = last?.rendered === value ? last.source : value;
   const rendered = translateText(source, language);
   if (rendered !== value) node.setAttribute(attr, rendered);
   tracked.set(attr, {source, rendered});
  }
  if (tracked.size) attributeSources.set(node, tracked);
 }

 function translateTree(root) {
  translateNode(root);
  if (root.nodeType !== 1 || root.closest(skip)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateNode(walker.currentNode);
 }

 const observer = new MutationObserver(records => {
  observer.disconnect();
  const newRoots = new Set();
  const updated = new Set();
  for (const record of records) {
   if (record.type === 'childList') {
    for (const node of record.addedNodes) if (node.isConnected) newRoots.add(node);
   } else if (record.target.isConnected) updated.add(record.target);
  }
  for (const root of newRoots) translateTree(root);
  for (const node of updated) translateNode(node);
  observe();
 });
 function observe() {
  observer.observe(document.documentElement, {
   subtree: true, childList: true, characterData: true, attributes: true,
   attributeFilter: [...attributes, 'value']
  });
 }

 function renderLanguage() {
  observer.disconnect();
  document.documentElement.lang = language;
  for (const button of buttons) {
   button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  translateTree(document.documentElement);
  observe();
 }
 for (const button of buttons) button.addEventListener('click', () => {
  language = button.dataset.language;
  try { localStorage.setItem(languageKey, language); } catch { /* Still apply the language on this page. */ }
  renderLanguage();
 });
 window.addEventListener('storage', event => {
  if (event.key === languageKey || event.key === null) {
   language = readSavedLanguage();
   renderLanguage();
  }
 });
 renderLanguage();
}

if (typeof document !== 'undefined') setupLanguage();
