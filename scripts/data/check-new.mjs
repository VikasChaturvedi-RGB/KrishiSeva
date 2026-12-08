import fs from 'fs';
const A=JSON.parse(fs.readFileSync(new URL('../../backend/src/data/crop-variety-almanac.json',import.meta.url)));
const traits=new Set(),soils=new Set();for(const c of Object.values(A.crops)){(c.soilFit||[]).forEach(x=>soils.add(x));for(const v of c.varieties)v.traits.forEach(t=>traits.add(t))}
let all={};for(const i of [1,2,3,4,5,6,7])Object.assign(all,(await import(`./new-crops-${i}.mjs`)).default);
const codes=Object.keys(all);console.log('new',codes.length,'existing',Object.keys(A.crops).length,'dup',codes.filter(c=>A.crops[c]));
for(const [k,c] of Object.entries(all)){const bad=[];for(const v of c.varieties)for(const t of v.traits)if(!traits.has(t))bad.push(t);for(const s of c.soilFit)if(!soils.has(s))bad.push('soil:'+s);
 if(!['RAINFED_OK','IRRIGATED','LIMITED_IRRIGATION'].includes(c.waterNeed))bad.push('water');if(!['LOW','MEDIUM','HIGH','VERY_HIGH'].includes(c.droughtBand))bad.push('drought');
 for(const s of c.seasons)if(!A.seasonWindows[s])bad.push('season '+s);if(!c.varieties.length)bad.push('novar');if(bad.length)console.log(k,bad.join(','))}
