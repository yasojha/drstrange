const paths = {
 work:'M8 7V4h8v3M3 7h18v13H3zM3 12h18m-11 0v2h4v-2',
 retreat:'M12 3C8 7 6 11 6 15a6 6 0 0 0 12 0c0-4-2-8-6-12zM9 16h6',
 cycle:'M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5m-4 8a8 8 0 0 0 14 3l3-3m0 5v-5h-5',
 restriction:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5zM12 15v2',
 crown:'M3 7l5 4 4-7 4 7 5-4-2 12H5zM5 16h14',
 promotion:'m4 10 6-6 4 4 6-6m-5 0h5v5M5 20v-5m5 5v-8m5 8v-5m5 5V9',
 contract:'M6 3h8l4 4v14H6zM14 3v5h4m-9 3h6m-6 4h6m-6 3h3',
 home:'m3 11 9-8 9 8m-2-2v12H5V9m5 12v-7h4v7',
 move:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 plane:'m3 14 7-3 1-6 2-2 2 2-1 6 7 3v3l-8-1-1 4H9l1-4-7 1z',
 road:'M8 3 3 21M16 3l5 18m-9-17v3m0 3v3m0 3v3',
 car:'m5 11 2-6h10l2 6M3 11h18v7H3zM6 18v2m12-2v2M6 14h2m8 0h2',
 rings:'M13 13a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm8-3a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
 child:'m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
 money:'M20 7H4v11h16zM4 7l13-4 1 4m-4 5.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 business:'M12 18V9m0 2C8 11 5 8 5 4c4 0 7 3 7 7Zm0-2c0-4 3-6 7-6 0 4-3 7-7 7ZM8 21h8',
 education:'m2 9 10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5m4-2v6',
 award:'M8 3h8v7a4 4 0 0 1-8 0zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v6m-4 0h8',
 heart:'M12 20S3 14 3 8a5 5 0 0 1 9-2 5 5 0 0 1 9 2c0 6-9 12-9 12Z',
 health:'M3 12h5l3-6 3 12 2-6h5',
 caution:'m12 3 10 17H2zm0 6v4m0 3h.01',
 saturn:'M15 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM6 9c-3 1-5 3-4 5s5 2 10 0 8-5 7-7c-.5-1-3-1-5 0',
 period:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5v5l3 2',
 event:'M4 6h16v14H4zM4 10h16M8 3v5m8-5v5m-4 5v4m-2-2h4'
};

const eventIcons = {
 'early-learning':'education','family-support':'home','retirement-transition':'home',
 job:'work', 'first-job':'work', 'career-leap':'promotion', 'career-reversal':'work', promotion:'promotion', 'authority-gain':'crown', comeback:'promotion','fortune-reversal':'cycle','spiritual-withdrawal':'retreat','obstacle-recovery':'award','solitude-reflection':'retreat','restriction-theme':'restriction',
 'workload-pressure':'work', 'agreement-delay':'contract', 'major-contract':'contract', 'home-property':'home', 'home-displacement':'home', relocation:'move',
 'foreign-travel':'plane', 'long-distance-travel':'move', 'domestic-travel':'road', 'vehicle-gain':'car',
 marriage:'rings', 'relationship-rupture':'heart', children:'child', 'first-child':'child',
 income:'money', 'financial-pressure':'money', 'financial-shock':'money',
 business:'business', 'venture-breakthrough':'business', education:'education', graduation:'education',
 recognition:'award', 'happiness-gain':'heart', 'health-strain':'health', 'plan-setback':'caution',
 'sade-sati':'saturn', dhaiya:'saturn', mahadasha:'period', antardasha:'period'
};

export function calendarIcon(type, caution) {
 const key = Object.hasOwn(eventIcons,type) ? eventIcons[type] : caution ? 'caution' : 'event';
 return `<span class="calendar-item-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="${paths[key]}"/></svg></span>`;
}
