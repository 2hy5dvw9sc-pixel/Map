/* Makes t/worst.json: stretches of A road and motorway with far more serious crashes than similar roads, for their traffic and length.
   Needs the folder of crash files described in causes.mjs, and the traffic count file described in traffic.mjs:
   node tools/avoid.mjs FOLDER dft_traffic_counts_aadf.csv
   Only crashes with a car or van count. Similar means the same kind of road (motorway or A road, town or country).
   A stretch is listed when it is 1 km or longer, has 5 or more fatal or serious crashes, at least twice the usual rate, and a chance below 1 in 100 of that being luck.
   B roads and lanes are left out, because their counts do not say how long a stretch they cover.
   Row: x, z (metres), road, length in metres, times worse (pulled towards 1 when there are few crashes), fatal and serious crashes, from, to */
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const out=path.join(path.dirname(fileURLToPath(import.meta.url)),'..')+'/t/worst.json',[,,dir,counts]=process.argv,{PI,cos,sin,floor,hypot,round}=Math;
/* must match LL in index.html */
const RE=6378137*.9996*1.0008,LL=(la,lo)=>{const p=la*PI/180,l=(lo+1.6)*PI/180,b=cos(p)*sin(l);return[RE*Math.atanh(b),-RE*(Math.atan2(Math.tan(p),cos(l))-51.8*PI/180)]};
function csv(f,cols,fn,quoted){const s=fs.readFileSync(f,'latin1'),cut=r=>quoted?[...r.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map(m=>m[2]??m[1]):r.split(',');let i=s.indexOf('\n')+1;const H=cut(s.slice(0,i).trim()),I=cols.map(c=>{const k=H.indexOf(c);if(k<0)throw Error(f+' has no '+c);return k});while(i<s.length){let j=s.indexOf('\n',i);if(j<0)j=s.length;const r=cut(s.slice(i,j));if(r.length>=H.length)fn(...I.map(k=>r[k].trim()));i=j+1}}
const two=(n,...a)=>['','26'].forEach(x=>csv(path.join(dir,n+x+'.csv'),...a));
const car=new Set,by=new Map,town=new Map;let d0=1e15,d1=0;
two('vehicle',['collision_index','vehicle_type'],(id,t)=>{if([8,9,10,19].includes(+t))car.add(id)});
two('collision',['collision_index','collision_severity','first_road_class','first_road_number','latitude','longitude','urban_or_rural_area','date'],(id,sv,cl,no,la,lo,ur,dt)=>{const t=Date.parse(dt.split('/').reverse().join('-'));d0=Math.min(d0,t);d1=Math.max(d1,t);if(!+la)return;const[x,z]=LL(+la,+lo),q=floor(x/2000)+'_'+floor(z/2000),u=town.get(q)||town.set(q,[0,0]).get(q);u[ur==='1'?0:1]++;if(cl>3||!+no||sv>2||!car.has(id))return;const n=cl==='1'?'M'+no:cl==='2'?'A'+no+'(M)':'A'+no;(by.get(n)||by.set(n,[]).get(n)).push([x,z])});
/* records tail off in the last two months, so they count for half */
const years=(d1-d0)/864e5/365.25-1/12,last=new Map;
csv(counts,['count_point_id','year','road_name','start_junction_road_name','end_junction_road_name','latitude','longitude','link_length_km','all_motor_vehicles'],(id,y,n,a,b,la,lo,km,f)=>{if(!/^[AM]\d/.test(n))return;const o=last.get(id);if(!o||+y>o.y)last.set(id,{y:+y,n,a,b,p:LL(+la,+lo),km:+km,f:+f})},1);
const L=[...last.values()].filter(l=>l.f>0&&l.km>=1&&l.y>=2022),road=new Map;for(const l of L){l.k=0;(road.get(l.n)||road.set(l.n,[]).get(l.n)).push(l)}
/* each crash goes to the nearest count on its road, and only when it must be within the counted stretch */
for(const[n,C]of by)for(const[x,z]of C){let b=1e9,o=null;for(const l of road.get(n)||[]){const d=hypot(l.p[0]-x,l.p[1]-z);if(d<b){b=d;o=l}}if(o&&b<o.km*500+30)o.k++}
const G={};for(const l of L){let u=0,r=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const q=town.get((floor(l.p[0]/2000)+i)+'_'+(floor(l.p[1]/2000)+j));if(q){const w=i||j?1:4;u+=q[0]*w;r+=q[1]*w}}l.g=(/M/.test(l.n)?'M':'A')+(u>r?' town':' country');l.e=l.f*365.25*years*l.km/1e9;const g=G[l.g]??={k:0,e:0,n:0,bad:0};g.k+=l.k;g.e+=l.e;g.n++}
const luck=(k,m)=>{let s=0,q=Math.exp(-m);for(let i=0;i<k;i++){s+=q;q*=m/(i+1)}return 1-s},O=[];
for(const l of L){const g=G[l.g],m=g.k/g.e*l.e;if(l.k>=5&&l.k>=2*m&&luck(l.k,m)<.01){g.bad++;O.push([round(l.p[0]),round(l.p[1]),l.n,round(l.km*1000),round((l.k+1)/(m+1)*10)/10,l.k,l.a,l.b])}}
fs.writeFileSync(out,'['+O.map(r=>JSON.stringify(r)).join(',\n')+']\n');console.log(years.toFixed(2)+' years',G,O.length+' stretches');
