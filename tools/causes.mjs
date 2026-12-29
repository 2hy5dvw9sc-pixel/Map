/* Adds the usual cause to each crash spot in c/*.json, from the Department for Transport's road casualty files.
   From https://data.dft.gov.uk/road-accidents-safety-data/ get dft-road-casualty-statistics-X-last-5-years.csv and
   dft-road-casualty-statistics-X-provisional-2026.csv for X = collision, vehicle and casualty. Save them in one folder as X.csv and X26.csv,
   then run: node tools/causes.mjs FOLDER
   The spots themselves are not changed. The tenth item of a row is the cause: a letter and how many of the crashes there had it.
   p person on foot hit, r turning right, l turning left, d left the road into a ditch or water, x one vehicle leaving the road, s skidding, k hit a parked vehicle, v overtaking, u changing lanes
   The eleventh item counts the main kinds, such as b5m2: b bicycle, m motorbike, p, r, s, x as above, and q one vehicle into the back of another. A crash can be of several kinds */
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..')+'/c/',dir=process.argv[2],G=20000,{PI,cos,sin,floor,hypot,round}=Math;
/* must match LL in index.html */
const RE=6378137*.9996*1.0008,LL=(la,lo)=>{const p=la*PI/180,l=(lo+1.6)*PI/180,b=cos(p)*sin(l);return[RE*Math.atanh(b),-RE*(Math.atan2(Math.tan(p),cos(l))-51.8*PI/180)]};
function read(name,cols,fn){for(const f of[name+'.csv',name+'26.csv']){const s=fs.readFileSync(path.join(dir,f),'latin1');let i=s.indexOf('\n')+1;const H=s.slice(0,i).trim().split(','),I=cols.map(c=>{const k=H.indexOf(c);if(k<0)throw Error(f+' has no '+c);return k});while(i<s.length){let j=s.indexOf('\n',i);if(j<0)j=s.length;const r=s.slice(i,j).split(',');if(r.length>=H.length)fn(...I.map(k=>r[k].trim()));i=j+1}}}
const C=new Map;read('collision',['collision_index','longitude','latitude','number_of_vehicles'],(id,lo,la,nv)=>{if(+la)C.set(id,{p:LL(+la,+lo),nv:+nv,t:new Set})});
read('casualty',['collision_index','casualty_class'],(id,k)=>{if(k==='3')C.get(id)?.t.add('p')});
const T={9:'r',10:'r',7:'l',8:'l',2:'k',11:'u',12:'u',13:'v',14:'v',15:'v'};
read('vehicle',['collision_index','vehicle_manoeuvre','skidding_and_overturning','vehicle_leaving_carriageway','hit_object_off_carriageway','vehicle_type','first_point_of_impact'],(id,m,sk,lv,ob,vt,fp)=>{const c=C.get(id);if(!c)return;if(vt==='1')c.t.add('b');if(['2','3','4','5','23','97'].includes(vt))c.t.add('m');if(fp==='1')c.f=1;if(fp==='2')c.bk=1;
 if(T[m]&&(c.nv>1||T[m]==='k'))c.t.add(T[m]);if(sk>=1&&sk<=4)c.t.add('s');if(ob==='8'||ob==='9')c.t.add('d');if(lv>=1&&lv<=8&&c.nv===1)c.t.add('x')});
for(const c of C.values()){if(c.t.has('p'))c.t.delete('x');if(c.nv>1&&c.f&&c.bk)c.t.add('q')}
/* where each spot's crashes are, to within a few metres, as crashes very close together share one point */
const cell=new Map,files=new Map;for(const f of fs.readdirSync(root).filter(f=>/_/.test(f))){const[a,b]=f.slice(0,-5).split('_').map(Number),L=JSON.parse(fs.readFileSync(root+f));files.set(f,L);for(const s of L){s.T={};s.m=0;for(let k=0;k<s[7].length;k+=3){const x=a*G+s[0]+s[7][k],z=b*G+s[1]+s[7][k+1],q=floor(x/4)+'_'+floor(z/4);(cell.get(q)||cell.set(q,[]).get(q)).push([x,z,s])}}}
const base={};let all=0;for(const c of C.values()){all++;for(const t of c.t)base[t]=(base[t]||0)+1;const[x,z]=c.p;let b=8,s=null;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)for(const p of cell.get((floor(x/4)+i)+'_'+(floor(z/4)+j))||[]){const d=hypot(p[0]-x,p[1]-z);if(d<b){b=d;s=p[2]}}if(s){s.m++;for(const t of c.t)s.T[t]=(s.T[t]||0)+1}}
/* chance of seeing k or more in n when the usual share is p */
const tail=(k,n,p)=>{let q=(1-p)**n,s=0;for(let i=0;i<=n;i++){if(i>=k)s+=q;q*=(n-i)/(i+1)*p/(1-p)}return s};
const n={},sum={};let short=0,tot=0;for(const[f,L]of files){for(const s of L){const N=s[2]+s[3]+s[4];tot++;if(s.m<N*.8)short++;let b=null;for(const t in s.T){if('bmq'.includes(t))continue;/* never claim more than the whole spot shows. Turning is what everyone does at a roundabout */
   const k=Math.min(s.T[t],N),M=Math.max(s.m,N),need=t==='d'?.25:.4;if((s[5][0]==='R'&&(t==='r'||t==='l'))||k<(t==='d'?2:3)||k/M<need)continue;const q=tail(k,M,base[t]/all);if(q<(k/M>=.5?.05:.01)&&(!b||q<b[2]))b=[t,k,q]}
  const way=s[11];s.length=Math.min(s.length,9);if(b){while(s.length<9)s.push('');s[9]=b[0]+b[1];n[b[0]]=(n[b[0]]||0)+1}const kinds=[...'bmprsxq'].filter(t=>s.T[t]).map(t=>t+Math.min(s.T[t],N)).join('');if(kinds){while(s.length<10)s.push('');s[10]=kinds}if(way){while(s.length<11)s.push('');s[11]=way}delete s.T;delete s.m}fs.writeFileSync(root+f,JSON.stringify(L))}
console.log('crashes',all,'share of each',Object.fromEntries(Object.entries(base).map(([k,v])=>[k,round(v/all*1000)/10+'%'])));console.log('spots',tot,'not fully matched',short,'with a cause',n);
