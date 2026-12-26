/* Makes t/*.json from the Department for Transport's traffic count file.
   Get it from https://storage.googleapis.com/dft-statistics/road-traffic/downloads/data-gov-uk/dft_traffic_counts_aadf.zip
   then run: node tools/traffic.mjs dft_traffic_counts_aadf.csv
   One file per 20 km square, on the same grid as c/. Each row: x, z (metres into the square), road, vehicles a day, length of the stretch in metres. */
import fs from 'node:fs';import readline from 'node:readline';import path from 'node:path';import{fileURLToPath}from'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),{PI,cos,sin,floor,round}=Math,G=20000;
/* must match LL in index.html */
const RE=6378137*.9996*1.0008,LL=(la,lo)=>{const p=la*PI/180,l=(lo+1.6)*PI/180,b=cos(p)*sin(l);return[RE*Math.atanh(b),-RE*(Math.atan2(Math.tan(p),cos(l))-51.8*PI/180)]};
let H=null;const last=new Map;
for await(const s of readline.createInterface({input:fs.createReadStream(process.argv[2])})){const c=[...s.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map(m=>m[2]??m[1]);if(!H){H=c;continue}
 const r=Object.fromEntries(H.map((h,i)=>[h,c[i]]));if(!/^[AMB]\d/.test(r.road_name))continue;const o=last.get(r.count_point_id);if(!o||+r.year>+o.year)last.set(r.count_point_id,r)}
const sq=new Map(JSON.parse(fs.readFileSync(root+'/c/index.json')).map(k=>[k,[]]));let n=0;
for(const r of last.values()){const y=+r.year,f=+r.all_motor_vehicles;
 /* major roads are counted or estimated every year, so an old one has usually been renumbered. Lockdown years are not typical */
 if(!(f>0)||y<(r.road_name[0]==='B'?2019:2022)||y===2020||y===2021)continue;
 const[x,z]=LL(+r.latitude,+r.longitude),i=floor(x/G),j=floor(z/G),L=sq.get(i+'_'+j);if(!L)continue;const p=10**Math.max(0,floor(Math.log10(f))-2);
 L.push([round(x-i*G),round(z-j*G),r.road_name,round(f/p)*p,round((parseFloat(r.link_length_km)||0)*1000)]);n++}
fs.mkdirSync(root+'/t',{recursive:true});for(const[k,L]of sq)fs.writeFileSync(root+'/t/'+k+'.json',JSON.stringify(L));
console.log(n+' counts in '+sq.size+' squares');
