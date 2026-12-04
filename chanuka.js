/* Bais Shabsi — Chanuka menorah + Chanuka colour theme (J, 2026-11-28).
 *
 * Loaded after app.js / countdown.js. Uses existing globals: now (supports ?now=), todayYMD, addDays,
 * zmanim (NOAA 40.1,-74.24), chanukaFirstDayNear (Hebrew calendar, schedule.js). No hard-coded dates.
 *
 * Switches (set false to turn off; reverting = flip a flag, or remove the <script src="chanuka.js"> line):
 */
const CHANUKA_MENORAH = true;   // menorah with flickering flames behind the panels
const CHANUKA_THEME   = true;   // royal-blue / gold / silver colour scheme (body.chanuka in style.css)
const CHANUKA_MENORAH_SCALE = 0.92; // 1.0 = 1000x740 px on the 1920x1080 stage

/* Which night's candles are lit at instant ms? (0 = nothing; Chanuka window not active)
 * Night N begins at shkia on the evening before day N, EXCEPT Friday evening = Hadlakas Neiros
 * (candle lighting, shkia-18) and Motzei Shabbos = Motzei R"T (posted shkia + 72, as the screen's tzeis row).
 * Night 8 stays (8 candles) through Zos Chanuka day until shkia of day 8; then everything disappears. */
const _chanukaFirstCache={};
function _chanukaFirst(t){const k=t.y+'-'+t.m+'-'+t.d;if(!(k in _chanukaFirstCache)){for(const x in _chanukaFirstCache)delete _chanukaFirstCache[x];_chanukaFirstCache[k]=chanukaFirstDayNear(t)}return _chanukaFirstCache[k]}
function chanukaNightStart(eve){// eve = civil date {y,m,d} of the evening
 const z=zmanim(eve.y,eve.m,eve.d),dow=new Date(Date.UTC(eve.y,eve.m-1,eve.d)).getUTCDay();
 if(dow===5)return z.candle;
 if(dow===6)return Math.floor(z.sunset/60000)*60000+72*60000;
 return z.sunset}
function chanukaNightAt(ms){
 const f=_chanukaFirst(todayYMD(new Date(ms)));if(!f)return 0;
 const endD=addDays(f,7),end=zmanim(endD.y,endD.m,endD.d).sunset;
 if(ms>=end)return 0;
 let night=0;for(let k=1;k<=8;k++){if(ms>=chanukaNightStart(addDays(f,k-2)))night=k}
 return night}

(function(){
 const NS='http://www.w3.org/2000/svg';
 const SP=84;// candle spacing
 const XS=[...Array(9)].map((_,i)=>500+SP*(i-4));// candle x in menorah units, left..right; index 4 = shamash
 const TOP=250,SHTOP=180,CH=70,SCH=80;// candle-cup y of the 8 branches / of the shamash
 function candleIdx(j){return j}// j=0..8 left→right; shamash=4; night 1 = rightmost = 8
 function build(root){
  // gold menorah body as SVG (static, no animation)
  let arms='';
  for(let i=1;i<=4;i++){const w=SP*i,yb=TOP+w;
   arms+=`<path d="M500 ${yb} A ${w} ${w} 0 0 1 ${500-w} ${TOP+8}"/><path d="M500 ${yb} A ${w} ${w} 0 0 0 ${500+w} ${TOP+8}"/>`}
  let knobs='';for(let i=1;i<=4;i++)knobs+=`<ellipse cx="500" cy="${TOP+SP*i}" rx="17" ry="11"/>`;
  let cups='',cand='';
  XS.forEach((x,j)=>{const y=j===4?SHTOP:TOP,ch=j===4?SCH:CH;
   cups+=`<path d="M${x-22} ${y-16} L${x+22} ${y-16} L${x+13} ${y+10} L${x-13} ${y+10} Z"/><rect x="${x-10}" y="${y+8}" width="20" height="9" rx="3"/>`;
   cand+=`<rect class="cndl" data-j="${j}" x="${x-9}" y="${y-16-ch}" width="18" height="${ch}" rx="2.5"/><rect x="${x-1}" y="${y-16-ch-9}" width="2" height="9" rx="1" fill="#2a1d12"/>`});
  root.innerHTML=
  `<svg class="mn-svg" viewBox="0 0 1000 740" xmlns="${NS}" aria-hidden="true">
   <defs>
    <linearGradient id="mnGold" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8a6420"/><stop offset=".3" stop-color="#f6dc86"/><stop offset=".55" stop-color="#d1a23a"/><stop offset="1" stop-color="#7a5619"/></linearGradient>
    <linearGradient id="mnGoldV" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f6dc86"/><stop offset=".5" stop-color="#d1a23a"/><stop offset="1" stop-color="#8a6420"/></linearGradient>
    <linearGradient id="mnWax" x1="0" x2="1"><stop offset="0" stop-color="#b9c3dc"/><stop offset=".4" stop-color="#f4f7ff"/><stop offset="1" stop-color="#a6b2cf"/></linearGradient>
   </defs>
   <g class="mn-gold">
    <g fill="none" stroke="#6b4c16" stroke-width="22" stroke-linecap="round">${arms}</g>
    <g fill="none" stroke="url(#mnGoldV)" stroke-width="15" stroke-linecap="round">${arms}</g>
    <g fill="none" stroke="#fff1b8" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" transform="translate(-3,-2)">${arms}</g>
    <rect x="486" y="${SHTOP+8}" width="28" height="${630-SHTOP-8}" rx="6" fill="url(#mnGold)" stroke="#6b4c16" stroke-width="3"/>
    <g fill="url(#mnGold)" stroke="#6b4c16" stroke-width="3">${knobs}<ellipse cx="500" cy="${SHTOP+60}" rx="17" ry="11"/>
     <path d="M440 630 Q500 602 560 630 L600 656 L400 656 Z"/><path d="M330 656 L670 656 Q690 656 690 670 L690 684 Q690 698 670 698 L330 698 Q310 698 310 684 L310 670 Q310 656 330 656 Z"/>
     <path d="M270 698 L730 698 L760 722 L240 722 Z"/>${cups}</g>
   </g>
   <g class="mn-candles" fill="url(#mnWax)" stroke="#8d98b8" stroke-width="1">${cand}</g>
  </svg><div class="mn-fx"></div>`;
  const fx=root.querySelector('.mn-fx');
  XS.forEach((x,j)=>{const y=(j===4?SHTOP:TOP)-16-(j===4?SCH:CH)-9;
   const d=document.createElement('div');d.className='mn-f'+(j===4?' sham':'');d.dataset.j=j;
   d.style.setProperty('--x',x);d.style.setProperty('--y',y);
   // out-of-phase flicker: per-flame durations / delays
   const r=((j*7919)%97)/97;d.style.setProperty('--d1',(1.7+r*0.9).toFixed(2)+'s');d.style.setProperty('--d2',(2.9+((j*31)%11)/11*1.6).toFixed(2)+'s');
   d.style.setProperty('--d3',(0.9+((j*13)%7)/7*0.7).toFixed(2)+'s');d.style.setProperty('--dl',(-r*6).toFixed(2)+'s');
   d.innerHTML='<i class="g"></i><i class="fl"><b></b></i>';fx.appendChild(d)});
 }
 let root=null,last=-1,lastTheme=null;
 function ensure(){if(root)return root;const main=document.querySelector('main');if(!main)return null;
  root=document.createElement('div');root.id='menorah';root.setAttribute('aria-hidden','true');
  root.style.setProperty('--us',CHANUKA_MENORAH_SCALE);build(root);const pbg=document.createElement('div');pbg.id='mn-pbg';pbg.setAttribute('aria-hidden','true');pbg.innerHTML='<div></div><div></div><div></div>';
  main.insertBefore(root,main.firstChild);main.insertBefore(pbg,root);return root}
 function apply(){
  const n=(typeof P!=='undefined'&&P.get('chanuka')==='0')?0:chanukaNightAt(now().getTime());// ?chanuka=0 forces the normal look (testing / comparison)
  document.body.classList.toggle('chanuka',CHANUKA_THEME&&n>0);
  const on=CHANUKA_MENORAH&&n>0;document.body.classList.toggle('chanuka-menorah',on);
  if(on&&n!==last){const r=ensure();if(r){r.querySelectorAll('.mn-f').forEach(f=>{const j=+f.dataset.j;f.classList.toggle('lit',j===4||[8,7,6,5,3,2,1,0].indexOf(j)<n&&[8,7,6,5,3,2,1,0].indexOf(j)>=0)});
   r.querySelectorAll('.cndl').forEach(c=>{const j=+c.dataset.j;c.classList.toggle('lit',j===4||[8,7,6,5,3,2,1,0].indexOf(j)<n&&[8,7,6,5,3,2,1,0].indexOf(j)>=0)});r.dataset.night=n}}
  last=on?n:0}
 // Lightweight: the flame animations are pure CSS (transform/opacity); this just re-checks the clock twice a minute.
 apply();setInterval(apply,15000);
 window.chanukaNightAt=chanukaNightAt;
})();
