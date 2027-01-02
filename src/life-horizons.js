import {addMonths} from './forecast.js';

// UI planning limits, not predictions of lifespan. The existing ephemeris
// application supports calendar years through 2100.
export const calendarHorizons = ['5','10','25','lifetime'];
export const supportedEnd = new Date('2101-01-01T00:00:00Z');
export const eventAgeRanges = Object.freeze({
 marriage:[18,70], children:[18,65], income:[18,85], job:[16,75], business:[18,75],
 education:[3,30], recognition:[6,100], 'home-property':[18,85], 'vehicle-gain':[18,85],
 'happiness-gain':[0,100], 'health-strain':[0,100], 'financial-pressure':[18,100],
 'plan-setback':[6,100], 'workload-pressure':[18,75], 'agreement-delay':[18,100],
 'domestic-travel':[0,100], 'long-distance-travel':[0,100], 'foreign-travel':[0,90],
 relocation:[0,100], promotion:[18,75], 'major-contract':[18,75], 'authority-gain':[18,100],
 comeback:[18,100],'fortune-reversal':[18,100],'spiritual-withdrawal':[18,100],'obstacle-recovery':[18,100],'solitude-reflection':[18,100],'restriction-theme':[18,100],
 'early-learning':[0,5], 'family-support':[0,12], 'retirement-transition':[55,85]
});
export function eligibleAge(type,age) {
 const range=eventAgeRanges[type];
 return Number.isFinite(age)&&age>=0&&(!range||age>=range[0]&&age<=range[1]);
}
export function completedAge(birth,at) {
 let age=at.getUTCFullYear()-birth.getUTCFullYear();
 if(addMonths(birth,age*12)>at)age--;
 return Math.max(0,age);
}
// A retrospective viewing range, not an age gate for a prediction rule.
// Inclusive ages 20–60 means the 61st birthday is the exclusive upper bound.
export function adultReviewRange(birth,asOf) {
 const from=addMonths(birth,20*12);
 const to=new Date(Math.min(+asOf,+addMonths(birth,61*12),+supportedEnd));
 return from<to?{from,to}:null;
}
export function withinReviewRange(event,range) {
 return !!range&&event.start>=range.from&&event.end<=range.to;
}
export function defaultHorizon(age) {
 return age<13?'lifetime':age<18?'25':age<60?'10':'5';
}
export function horizonEnd(birth,asOf,horizon) {
 const lifetime=new Date(Math.min(+supportedEnd,Math.max(+addMonths(birth,101*12),+addMonths(asOf,60))));
 if(horizon==='lifetime')return lifetime;
 if(!Number.isInteger(Number(horizon))||Number(horizon)<=0)throw Error('Unknown calendar horizon.');
 return new Date(Math.min(+supportedEnd,+lifetime,+addMonths(asOf,Number(horizon)*12)));
}
