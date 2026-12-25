// Builds the weekly davening schedule from GoDaven data + shul rules.
const DAYKEYS=['sun','mon','tues','wed','thurs','fri','sat'];
function inSeason(mny,{m,d}){if(!mny.start_date||!mny.end_date)return true;
 const [,sm,sd]=mny.start_date.split('-').map(Number),[,em,ed]=mny.end_date.split('-').map(Number);
 const v=m*100+d,s=sm*100+sd,e=em*100+ed;return s<=e?(v>=s&&v<=e):(v>=s||v<=e)}// recurs yearly, wraps over new year
const EARLY_MINCHA=13*60+45;// fixed shul time
function fixedMin(t){const[h,mm]=t.split(':').map(Number);return h*60+mm}
// Chanuka extra Maariv (Standing Rule 25, J 2026-11-12).
// Menorah-lighting evenings except Friday night and Motzei Shabbos.
// Time: earliest shkia among that week's Sun–Thu lighting evenings + 50, floor to 5.
function hebMonthDay(d){
 const f=new Intl.DateTimeFormat('en-u-ca-hebrew',{month:'long',day:'numeric',timeZone:'UTC'}).formatToParts(new Date(Date.UTC(d.y,d.m-1,d.d)));
 return{m:f.find(x=>x.type==='month').value,d:+f.find(x=>x.type==='day').value}}
function isKislev25(d){const h=hebMonthDay(d);return /^K(?:is|his)lev$/i.test(h.m)&&h.d===25}
function chanukaFirstDayNear(d){
 for(let k=-80;k<=80;k++){const x=addDays(d,k);if(isKislev25(x))return x}
 return null}
function isMenorahLightingEvening(d){
 const first=chanukaFirstDayNear(d);if(!first)return false;
 const firstEve=addDays(first,-1), lastEve=addDays(firstEve,7);
 const t=Date.UTC(d.y,d.m-1,d.d);
 return t>=Date.UTC(firstEve.y,firstEve.m-1,firstEve.d)&&t<=Date.UTC(lastEve.y,lastEve.m-1,lastEve.d)}
function extraMaarivApplies(d){
 const dow=new Date(Date.UTC(d.y,d.m-1,d.d)).getUTCDay();
 return dow<=4&&isMenorahLightingEvening(d)}
function chanukaExtraMaarivForWeek(sunday){
 const days=[];
 for(let i=0;i<5;i++){const d=addDays(sunday,i);if(extraMaarivApplies(d))days.push(d)}
 if(!days.length)return null;
 const earliest=Math.min(...days.map(d=>lmins(zmanim(d.y,d.m,d.d).sunset)));
 return{min:round5(earliest+50,'down'),days}
}

// Minor fast days (J, Nov 12 2026 screen rule; times from the confirmed Oct 15 2026 fast rules, calc_fast2.js).
// Date-driven list: add a row per fast. Only fasts on Sun-Thu with the plain minor-fast pattern belong here;
// Friday fasts, Taanis Esther/Purim, Tzom Gedalya (Selichos) and Tisha B'Av need their own rules first.
const FAST_DAYS=[{y:2026,m:12,d:20,name:'עשרה בטבת'},{y:2027,m:7,d:22,name:'שבעה עשר בתמוז'},{y:2028,m:1,d:9,name:'עשרה בטבת'}];
const FAST_BLAST_MIN=14*60;// weekday fast: Shabbos panel shows the fast schedule from the 2:00 PM blast the day before
const FAST_HOLD_AFTER_MARIV_MIN=15;// fast schedule stays up this long after the last Maariv starts, then the screen is weekly again
// Fast Mincha: 1:45 + late (floor((shkia-31)/5)*5). Maariv: first :x0/:x5 strictly after shkia; last = max(shkia+50, first+15); middle = first+30 if last-first>=45. shkia = sunset, seconds dropped.
function fastInfo(d){const f=FAST_DAYS.find(x=>x.y===d.y&&x.m===d.m&&x.d===d.d);if(!f)return null;
 const z=zmanim(d.y,d.m,d.d),sh=Math.floor(lmins(z.sunset)),first=Math.floor(sh/5)*5+5,last=Math.max(sh+50,first+15);
 return{name:f.name,mincha:[EARLY_MINCHA,Math.floor((sh-31)/5)*5],mariv:[first,...(last-first>=45?[first+30]:[]),last]}}
function buildSchedule(api,today,plain){
 const g=api.groupedByDayMinyanim, dow=new Date(Date.UTC(today.y,today.m-1,today.d)).getUTCDay();
 const sunday=addDays(today,-dow), week=[...Array(7)].map((_,i)=>addDays(sunday,i));
 const Z=week.map(w=>zmanim(w.y,w.m,w.d));
 // Shul rules (weekly, Sun-Thu)
 const maxShkia=Math.max(...Z.slice(0,5).map(z=>lmins(z.sunset)));
 const lateMincha=round5(maxShkia-20,'up'), earlyMaariv=round5(maxShkia,'up');
 const candleMin=lmins(Z[5].candle), sat=Z[6];
 const notes=[];
 function clampG(mny,v){if(v==null)return v;if(mny.not_earlier_than)v=Math.max(v,fixedMin(mny.not_earlier_than));if(mny.not_later_than)v=Math.min(v,fixedMin(mny.not_later_than));return v}// GoDaven not_earlier_than / not_later_than
 function val(mny,dayIdx){return clampG(mny,val0(mny,dayIdx))}
 function val0(mny,dayIdx){
  if(mny.time_at)return fixedMin(mny.time_at);
  const zt=mny.zman_type&&mny.zman_type.name;
  if(zt==='mincha_gedolah')return EARLY_MINCHA;// shul rule: early Mincha fixed 1:45 (never trust GoDaven's display)
  if(dayIdx<5&&zt==='shkiah'&&mny.offset_minutes===-20)return lateMincha;
  if(dayIdx<5&&zt==='shkiah'&&mny.offset_minutes===0)return earlyMaariv;
  if(dayIdx<5&&zt==='shkiah'&&mny.offset_calculated_by==='latest_of_week')return round5(maxShkia+mny.offset_minutes,mny.offset_rounded_by);// e.g. 30513 shkiah+35 latest of week, capped 8:45-9:05
  if(dayIdx<5&&mny.displayTime)return fixedMin(mny.displayTime);// GoDaven's own value (e.g. 30513 shows 8:45 though tagged shkiah+35)
  if(zt==='shkiah'||zt==='candle_lighting'){const base=zt==='shkiah'?lmins(Z[dayIdx].sunset):candleMin;return round5(base+mny.offset_minutes,mny.offset_rounded_by)}
  // e.g. mincha_gedolah / unusual entries: trust GoDaven's computed displayTime
  if(mny.displayTime)return fixedMin(mny.displayTime);return null}
 // Weekday table: union of Sun-Thu (Sun shown separately for Shacharis)
 const wk={shachrisSun:[],shachris:[],mincha:[],mariv:[]};
 const add=(arr,v)=>{if(v!=null&&!arr.includes(v))arr.push(v)};
 for(let i=0;i<5;i++){const k=DAYKEYS[i],day=g[k]||{};
  for(const t of['shachris','mincha','mariv'])for(const mny of(day[t]||[])){if(!inSeason(mny,week[i]))continue;const v=val(mny,i);
   add(t==='shachris'?(i===0?wk.shachrisSun:wk.shachris):wk[t],v)}}
 for(const mny of(g.fri?.shachris||[]))add(wk.shachris,val(mny,5));
 Object.values(wk).forEach(a=>a.sort((a,b)=>a-b));
 // Fixed 30513 sanity check: GoDaven says shkiah+35 but displays a fixed-looking 8:45
 const shab={candle:Z[5].candle, friMincha:candleMin+3,
  // Shul rule (BZ 0006): Shabbos Shacharis 8:30, or sof zman Shema GRA -45 rounded down to :05 if earlier
  shachris:(()=>{const r=Math.min(510,round5(Math.floor(lmins(sat.shemaGra))-45,'down'));return [r]/* always the rule, regardless of GoDaven */})(),
  minchaGedolah:(g.sat?.mincha||[]).filter(m=>m.zman_type?.name==='mincha_gedolah').map(m=>val(m,6))[0],
  lateMincha:Math.min(round5(candleMin-30,'nearest_5'),19*60),// regular Shabbos late Mincha never after 7:00 (GoDaven 30515)
  early:earlyShabbos(week[5],Z[5]), motzei42:sat.motzei42, motzei60:sat.motzei60};
 const chanuka=chanukaExtraMaarivForWeek(sunday);
 const fast=plain?null:fastInfo(today);// fast day: its Mincha/Maariv replace the weekday rows (Shacharis stays the regular day's)
 if(fast){wk.mincha=fast.mincha.slice();wk.mariv=fast.mariv.slice();fast.shachris=(dow===0?wk.shachrisSun:wk.shachris).slice()}
 return{fast,week,Z,wk,shab,maxShkia,lateMincha,earlyMaariv,chanukaExtra:chanuka?chanuka.min:null,chanukaExtraDays:chanuka?chanuka.days:[]}}
// Early Shabbos (BZ 0002): Friday minyan at plag GRA +10, up to :05; from first Friday after Pesach until it computes before 6:00 PM; not Erev YT / YT
function pesachDate(Y){// 15 Nisan (Gauss), Gregorian
 const a=(12*Y+12)%19,b=Y%4,Q=20.0955877+1.5542418*a+0.25*b-0.003177794*Y;let M=Math.floor(Q);const m=Q-M,c=(M+3*Y+5*b+1)%7;
 if(c===2||c===4||c===6)M+=1;else if(c===1&&a>6&&m>=1367/2160)M+=2;else if(c===0&&a>11&&m>=23269/25920)M+=1;
 return new Date(Date.UTC(Y,2,M+Math.floor(Y/100)-Math.floor(Y/400)-2))}
function earlyMin(f,z){const r=lmins(z.sunrise),st=lmins(z.sunset);return round5(r+10.75*(st-r)/12+10,'up')}
function earlyShabbos(fri,zf){const D=x=>Date.UTC(x.y,x.m-1,x.d),day=86400000,P=pesachDate(fri.y).getTime(),f=D(fri);
 const skip=[P+49*day,P+50*day,P+51*day,P+162*day];// Erev Shavuos / Shavuos / Erev RH Fridays
 let t=P+7*day+((5-new Date(P+7*day).getUTCDay()+7)%7||7)*day;// first Friday after 8th day
 for(;t<=f;t+=7*day){const d=new Date(t),zz=zmanim(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate());const v=earlyMin(null,zz);
  if(v<18*60)return null;if(t===f)return skip.includes(t)?null:(t===P+48*day?19*60+5:v)}// Shabbos is Erev Shavuos: fixed 7:05
 return null}
if(typeof module!=='undefined')module.exports={fastInfo,FAST_DAYS,buildSchedule,inSeason,extraMaarivApplies,isMenorahLightingEvening,chanukaExtraMaarivForWeek,chanukaFirstDayNear};
