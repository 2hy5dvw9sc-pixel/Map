# Groups police-recorded crashes into the spots in c/*.json.
# python3 tools/spots.py FOLDER_OF_CSV_FILES COPY_OF_c NEW_FOLDER   then replace c/ with NEW_FOLDER
# Crashes at one spot on the same day, or within 12 hours, count once. Spots with fewer than two are left out.
# On dual carriageways and motorways the twelfth item gives fatal, serious and slight counts for each way of travel: north, north-east and so on.
# Causes from causes.mjs are carried over from COPY_OF_c, less any crash folded away. Flag 16 marks spots whose kinds are not known.
import sys,csv,glob,json,math,os,shutil
from collections import defaultdict as D,Counter as C
R=6378137*0.9996*1.0008;L0=math.radians(-1.6);T0=math.radians(51.8)
def xy(la,lo):
    p=math.radians(la);l=math.radians(lo)-L0;b=math.cos(p)*math.sin(l);return R*math.atanh(b),-R*(math.atan2(math.tan(p),math.cos(l))-T0)
OLD,NEW=sys.argv[2:4];U=sys.argv[1].rstrip('/')+'/';V=D(int);dirs=D(list);HD=D(int)
# vehicle facts as bits: 1 bicycle 2 motorbike 4 queue; and directions of those going ahead
for v in csv.DictReader(open(glob.glob(U+'*vehicle-last-5*.csv')[0],encoding='utf-8-sig')):
    k=v['collision_index'];t=v['vehicle_type'];m=v['vehicle_manoeuvre'];h=v['vehicle_manoeuvre_historic'];b=0
    q=v['vehicle_direction_from']
    if q in '12345678' and len(q)==1:HD[k]|=1<<(int(q)+3)%8   # way it was heading: 0 north, 2 east, 4 south, 6 west
    if t=='1':b|=1
    if t in('2','3','4','5','23'):b|=2
    if m in('3','4'):b|=4
    if b:V[k]|=b
    if m in('16','17','18','19') or h in('16','17','18'):dirs[k].append((v['vehicle_direction_from'],v['vehicle_direction_to']))
import datetime as DT
def when(a):
    d=DT.datetime.strptime(a['date'],'%d/%m/%Y')
    try:h,m=map(int,a['time'].split(':')[:2])
    except:h,m=12,0
    return d.toordinal()*1440+h*60+m
def slot(a):
    # 0 weekday 6-10, 1 weekday 10-15, 2 weekday 15-19, 3 night 19-6 any day, 4 weekend day
    try:h=int(a['time'][:2]);d=int(a['day_of_week'])
    except:return -1
    return 3 if h>=19 or h<6 else 4 if d in(1,7) else 0 if h<10 else 1 if h<15 else 2
P=[];yr=C()
for f in(glob.glob(U+'*collision-last-5*.csv')[0],glob.glob(U+'*provisional-2026.csv')[0]):
    for a in csv.DictReader(open(f,encoding='utf-8-sig')):
        try:x,z=xy(float(a['latitude']),float(a['longitude']))
        except:continue
        yr[a['collision_year']]+=1;k=a['collision_index'];b=V.get(k,0);n=int(a['number_of_vehicles']);j,jh,rt=a['junction_detail'],a.get('junction_detail_historic',''),a['road_type']
        J=1 if rt=='1' or j in('1','2') or jh in('1','2') else 2 if j in('13','16','17') or jh in('3','6','7') else 0;o=0
        if J==0 and rt=='6':
            p=dirs.get(k,[]);o=int(any((q,f0) in p and f0 not in('-1','0',q) for f0,q in p))
        s=int(a['collision_severity']);s=s if s in(1,2,3) else 3;lim=int(a['speed_limit'] or 0)
        P.append((x,z,s,int(a['light_conditions'] in('4','5','6','7')),int(a['road_surface_conditions'] in('2','3','4','5')),J,o,b&1,b>>1&1,int(bool(b&4) or(n>2 and not o)),lim,rt in('3','7') and lim>=60,slot(a),when(a),k,rt=='3' or(rt=='7' and lim>=60)))
print(len(P),dict(yr))
base=C(q[12] for q in P);tb=sum(v for k,v in base.items() if k>=0);print('base',[round(base[k]/tb,4) for k in range(5)],'no time',base[-1]);P.sort(key=lambda q:q[2]);G=D(list)
for i,q in enumerate(P):G[int(q[0]//95),int(q[1]//95)].append(i)
def heads(c):
    # fatal, serious and slight for each of 8 headings, counting vehicles going within an eighth of a turn of it
    # Crashes with no heading recorded are added wherever at least one other counts. Empty when it makes no difference
    d='0123456789abcdefghijklmnopqrstuvwxyz';known=[k for k in c if HD.get(P[k][14])];o=''
    if not known:return ''
    for h in range(8):
        m=1<<h|1<<(h+1)%8|1<<(h+7)%8;a=[k for k in known if HD[P[k][14]]&m]
        if a:a+=[k for k in c if not HD.get(P[k][14])]
        o+=''.join(d[min(35,sum(P[k][2]==s for k in a))] for s in(1,2,3))
    al=''.join(d[min(35,sum(P[k][2]==s for k in c))] for s in(1,2,3));return '' if o==al*8 else o
used=bytearray(len(P));out=[];merged=[0,0];single=[0]
def nearby(x,z,r):
    cx,cz=int(x//95),int(z//95);r2=r*r
    return [i for a in(-1,0,1) for c in(-1,0,1) for i in G.get((cx+a,cz+c),()) if not used[i] and (P[i][0]-x)**2+(P[i][1]-z)**2<r2]
for i,q in enumerate(P):
    if used[i]:continue
    r=38 if 0<q[10]<=30 else 90 if q[11] else 75;x,z=q[0],q[1];c=[i]
    for _ in range(2):
        c=nearby(x,z,r)
        if i not in c:c.append(i)
        x=sum(P[k][0] for k in c)/len(c);z=sum(P[k][1] for k in c)/len(c)
    for k in c:used[k]=1
    n0=len(c);cut=[]
    # crashes here on the same day, or within 12 hours over midnight, are one event: keep the worst
    if n0>1:
        ev=[]
        for k in sorted(c,key=lambda k:P[k][13]):
            t=P[k][13]
            if ev and (t//1440==P[ev[-1][0]][13]//1440 or t-P[ev[-1][0]][13]<=720):ev[-1].append(k)
            else:ev.append([k])
        c2=[]
        for e in ev:
            b=min(e,key=lambda k:P[k][2]);c2.append(b);cut+=[k for k in e if k!=b]
        c=c2
    if cut:merged[0]+=1;merged[1]+=len(cut)
    n=len(c);key=(round(x),round(z))
    f=sum(P[k][2]==1 for k in c);g=sum(P[k][2]==2 for k in c);w=f*6+g*3+n-f-g
    if n<2:
        single[0]+=1;continue
    th=[(sum({1:3,2:2,3:1}[P[k][2]] for k in c if P[k][m]),t) for m,t in((6,'o'),(9,'q'),(7,'c'),(8,'b'))];top=max(th,key=lambda a:a[0]);tip=top[1] if top[0] else ''
    pl='R' if sum(P[k][5]==1 for k in c)>=n/3 else 'T' if sum(P[k][5]==2 for k in c)>=n/3 else ''
    dk=int(sum(P[k][3] for k in c)>=n*.4);wt=int(sum(P[k][4] for k in c)>n/2)
    ts=''.join('0123456789abcdefghijklmnopqrstuvwxyz'[min(35,sum(P[k][12]==j for k in c))] for j in range(5)) if n>=4 else '';b=sorted(c,key=lambda k:P[k][2])[:6];out.append([w,x,z,f,g,n-f-g,pl+tip,dk|wt<<1|(P[i][11] and 4 or 0),ts,[(round(P[k][0]-x),round(P[k][1]-z),P[k][2]) for k in b],[P[k][14] for k in cut],heads(c) if pl!='R' and sum(P[k][15] for k in c)>=.6*n else ''])
print('groups',len(out))
# speak only for the worst place in each neighbourhood
out.sort(key=lambda a:-a[0]);LG=D(list);loud=0
for g in out:
    if g[0]<9 or(g[3]+g[4]<2 and g[0]<14):g.append(0);continue
    a,c=int(g[1]//500),int(g[2]//500);ok=not any((q[0]-g[1])**2+(q[1]-g[2])**2<420**2 for i in(-1,0,1) for j in(-1,0,1) for q in LG[a+i,c+j]);g.append(int(ok));loud+=ok
    if ok:LG[a,c].append((g[1],g[2]))
print('spoken',loud)

print('events merged at',merged[0],'spots, crashes folded in',merged[1],'single-crash spots dropped',single[0])
S=20000;old={}
for fn in glob.glob(OLD+'/*_*.json'):
    nm=os.path.basename(fn);a,c=map(int,nm[:-5].split('_'))
    for r in json.load(open(OLD+'/'+nm)):old[a,c,r[0],r[1]]=r
# kinds of the crashes folded away, from the vehicle file, to take off the counts
need={k for g in out for k in g[10]};K=D(set);VI=D(list)
for v in csv.DictReader(open(glob.glob(U+'*vehicle-last-5*.csv')[0],encoding='utf-8-sig')):
    if v['collision_index'] in need:VI[v['collision_index']].append(v)
TT={'9':'r','10':'r','7':'l','8':'l','2':'k','11':'u','12':'u','13':'v','14':'v','15':'v'}
for k,L in VI.items():
    s=K[k];fr=bk=0
    for v in L:
        vt=v['vehicle_type'];m=v['vehicle_manoeuvre']
        if vt=='1':s.add('b')
        if vt in('2','3','4','5','23','97'):s.add('m')
        fr|=v['first_point_of_impact']=='1';bk|=v['first_point_of_impact']=='2'
        if m in TT and(len(L)>1 or m=='2'):s.add(TT[m])
        if v['skidding_and_overturning'] in('1','2','3','4'):s.add('s')
        if v['hit_object_off_carriageway'] in('8','9'):s.add('d')
        if v['vehicle_leaving_carriageway'] in tuple('12345678') and len(L)==1:s.add('x')
    if len(L)>1 and fr and bk:s.add('q')
T=D(list);carried=new=lost=0
import re
for g in out:
    a,c=int(g[1]//S),int(g[2]//S);n=g[3]+g[4]+g[5];x,z=round(g[1]-a*S),round(g[2]-c*S);o=old.get((a,c,x,z));fl=g[7]|g[12]<<3;row=[x,z,g[3],g[4],g[5],g[6],fl,[v for t in g[9] for v in t]];wy=kd=''
    if o:
        carried+=1;row[6]|=o[6]&16;wy=o[9] if len(o)>9 else '';kd=o[10] if len(o)>10 else '';off=C(t for k in g[10] for t in K[k]) if o[2]+o[3]+o[4]==n+len(g[10]) else C()
        kd=''.join(t+str(v) for t,v in((t,min(n,int(v)-off[t])) for t,v in re.findall(r'([a-z])(\d+)',kd)) if v>0)
        if wy:
            k=min(n,int(wy[1:])-off[wy[0]]);ok=k>=(2 if wy[0]=='d' else 3) and k/n>=(.25 if wy[0]=='d' else .4);lost+=not ok;wy=wy[0]+str(k) if ok else ''
    else:new+=1;row[6]|=16   # 16: kinds not known
    ext=[g[8],wy,kd,g[11]]
    while ext and not ext[-1]:ext.pop()
    T[a,c].append(row+ext)
os.makedirs(NEW,exist_ok=True);tot=0;ix=[]
for f0 in glob.glob(NEW+'/*'):os.remove(f0)
for f0 in glob.glob(OLD+'/*_*.json'):T.setdefault(tuple(map(int,os.path.basename(f0)[:-5].split('_'))),[])
for(a,c),L in T.items():
    s=json.dumps(L,separators=(',',':'),ensure_ascii=False);open(f'{NEW}/{a}_{c}.json','w').write(s);tot+=len(s);ix.append(f'{a}_{c}')
open(NEW+'/index.json','w').write(json.dumps(ix,separators=(',',':')))
print('spots',len(out),'kept causes for',carried,'new two-slight spots',new,'causes dropped',lost,'files',len(T),'MB %.1f'%(tot/1e6))
ex=sorted((g for g in out if len(g[10])>1),key=lambda g:-len(g[10]))[:3]
for g in ex:print('example',g[3]+g[4]+g[5],'events, folded',len(g[10]),g[10][:5])
