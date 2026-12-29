'use strict';
/* Arrange and resize cards, the same way as Folio.
   Touch: press and hold a card's edge, then every card can be moved (hold it) or resized (drag a handle). Tap Done or outside the cards to finish.
   Mouse: drag an edge to resize, drag the title to move, double-click the title to put its size back. Esc cancels.
   Each device, screen and direction keeps its own layout, saved with the data. Widths are in twelfths of the row. */
const LY={s:null,busy:false,late:false,cur:null,v:null,to:[]};
const layDev=()=>{try{let i=localStorage.getItem('spend.dev');if(!i){i=uid();localStorage.setItem('spend.dev',i)}return i}catch{return'x'}};
const layDlg=()=>!!document.getElementById('dlg')?.open;
const layPC=()=>navigator.maxTouchPoints===0&&matchMedia('(pointer:fine)').matches;
const layKind=()=>{const w=innerWidth<700?'s':'w';return layPC()?'pc-'+w:[screen.width,screen.height].sort((a,b)=>a-b).join('x')+(innerWidth>innerHeight?'-l-':'-p-')+w};
const layId=()=>'lay-'+layDev()+'-'+layKind();
function layAll(){const own=db.items[layId()];if(own&&!own.x)return structuredClone(own.p||{});
  // a new device, or one that lost its name: start from the newest layout of the same kind of screen
  const o=K('l').filter(x=>x.id.endsWith('-'+layKind())).sort((a,b)=>b.u-a.u)[0];return structuredClone(o?.p||{})}
const layPage=()=>LY.cur||layAll()[tab()]||null;
function laySave(p){const a=layAll();if(p)a[tab()]=p;else delete a[tab()];put({id:layId(),y:'l',n:'Card layout',p:a});persist();queueSync()}

/* the cards of this screen. On Debt, the cards of one kind stay together under their heading and move as one block */
function layItems(){const G=document.querySelector('#view>.grid');if(!G)return null;const t=tab(),L=[];let z='',n=0;
  for(const el of G.children){const id=el.querySelector('[data-act=editdebt],[data-act=editgoal]')?.dataset.id,card=el.matches('.card');let head=false,k='';
    if(t==='debt'){if(el.matches('.dseg')){z='G';head=true;k='seg'}else if(el.matches('.dg')){if(z!=='G')z=el.querySelector('[data-k]').dataset.k;head=true;k='hd-'+z}else if(z&&!id&&el.querySelector('h2'))z=''}
    k||=id?'i:'+id:el.matches('.cal')?'cal':el.matches('.addbig')?'add':el.matches('.tiles')?'tiles':t==='reports'?'r'+n:el.matches('.bal')?'total':el.matches('.s-in')?'in':el.matches('.s-out')?'out':el.matches('.sc')?'sc':card&&el.querySelector('h2')?'h:'+el.querySelector('h2').textContent.replace('Minimum payments','Budgets'):'x'+(z||n);
    L.push({el,k,z,head,card,n:n++})}
  return{G,L}}
const laySpan=(it,c)=>Math.max(1,Math.min(12,Math.round((it.el.offsetWidth+c.gap)/c.step)));
function layGeo(G,side){const gap=parseFloat(getComputedStyle(G).columnGap)||11,w=side?side.el.offsetLeft-G.offsetLeft-gap:G.clientWidth;return{gap,w,step:(w+gap)/12}}
const layMin=(it,c)=>Math.min(12,Math.ceil(((it.el.matches('.s-in,.s-out,.s-bal')?96:it.k==='cal'?250:150)+c.gap)/c.step));
/* something inside sticks out: the card is too narrow for it */
const layOver=el=>{if(el.scrollWidth>el.clientWidth+1)return true;const r=el.getBoundingClientRect();for(const x of el.querySelectorAll('.num,b,.btn,.sec,select'))if(x.offsetWidth&&x.getBoundingClientRect().right>r.right-6)return true;return false};
const layPut=(saved,def)=>{const o=(saved||[]).filter(k=>def.includes(k));def.forEach((k,i)=>{if(o.includes(k))return;const p=def.slice(0,i).reverse().find(x=>o.includes(x));o.splice(p?o.indexOf(p)+1:0,0,k)});return o};
const layKey=it=>it.z?'z:'+it.z:it.k;

function layApply(){const v=layItems();LY.v=v;if(!v)return;const{G,L}=v,P=layPage();
  for(const it of L){const s=it.el.style;for(const p of['order','grid-column','min-height','align-self'])s.removeProperty(p);it.el.classList.remove('lh','nar','cv','ch4');it.el.dataset.c=it.k}
  const was=G.classList.contains('cust');G.classList.toggle('cust',!!P);G.classList.remove('noside');G.style.gridTemplateColumns='';G.style.alignContent='';
  const ord=new Map(L.map(it=>[it,+getComputedStyle(it.el).order||0]));L.sort((a,b)=>ord.get(a)-ord.get(b)||a.n-b.n);
  const cal=L.find(it=>it.k==='cal'),wide=!!cal&&innerWidth>=1550;v.side=wide&&!P?.calm?cal:null;
  if(!P){if(was)G.style.gridTemplateRows='';layMark();return}
  const blocks=layPut(P.o,[...new Set(L.map(layKey))]),out=[];
  for(const b of blocks){const m=L.filter(it=>layKey(it)===b);if(b.startsWith('z:')){const z=b.slice(2),h=m.filter(i=>i.head),c=m.filter(i=>!i.head),o=layPut(P.g?.[z],c.map(i=>i.k));out.push(...h,...o.map(k=>c.find(i=>i.k===k)))}else out.push(...m)}
  out.forEach((it,i)=>it.el.style.order=i+1);v.L=out;
  if(wide&&!v.side)G.classList.add('noside');
  if(v.side&&P.side)G.style.gridTemplateColumns=`repeat(12,minmax(0,1fr)) ${Math.round(Math.max(240,Math.min(G.clientWidth*.42,P.side*G.clientWidth)))}px`;
  const c=layGeo(G,v.side);
  const setW=(it,w)=>{const e=it.el;it.w=w;e.style.setProperty('grid-column','span '+w,'important');e.classList.toggle('nar',e.offsetWidth<250);if(it.k==='cal'){e.classList.toggle('cv',e.offsetWidth<900);e.classList.toggle('ch4',e.offsetWidth>=900)}};
  const V=out.filter(it=>it!==v.side&&it.el.offsetWidth);for(const it of V)it.def=it.card?laySpan(it,c):12;
  for(const it of V){const s=P.s?.[it.k];it.fix=!!(it.card&&s?.w);if(it.fix){let w=Math.max(s.w,layMin(it,c));setW(it,w);while(w<12&&layOver(it.el))setW(it,++w)}
    if(it.card&&s?.h){it.el.classList.add('lh');it.el.style.setProperty('min-height',s.h+'px')}}
  // a space too small for any card is taken by the card beside it.
  // no empty space: a card whose width was not set by hand moves up into the gap, or the row's last such card grows over it
  let row=[],used=0;const grow=()=>{const r=12-used,small=r<Math.ceil((150+c.gap)/c.step),l=row.filter(i=>i.card&&(!i.fix||small)).pop();if(r>0&&l)setW(l,(l.w||l.def)+r)};
  for(const it of V){const w=it.w||it.def,r=12-used;if(used+w>12){if(r>0&&it.card&&!it.fix&&r>=layMin(it,c)){setW(it,r);if(!layOver(it.el)){used=12;row.push(it);continue}it.el.style.removeProperty('grid-column');it.el.classList.remove('nar','cv','ch4');it.w=0}grow();row=[];used=0}row.push(it);used+=w}grow();
  if(cal&&!v.side&&wide&&!P.s?.cal?.w)cal.el.classList.add('ch4');
  layRows(v);layMark()}
/* from 700px up the rows share the height of the window, except rows with a card whose height was set by hand */
function layRows({G,L,side}){if(innerWidth<700){G.style.gridTemplateRows='';return}
  G.style.alignContent='start';G.style.gridTemplateRows='repeat(40,auto)';const rows=new Map();
  for(const it of L)if(it!==side&&it.el.offsetWidth){const y=it.el.offsetTop;if(!rows.has(y))rows.set(y,[]);rows.get(y).push(it)}
  const R=[...rows.keys()].sort((a,b)=>a-b).map(y=>rows.get(y)),ov=G.classList.contains('ov');
  const free=(r,i)=>!r.some(it=>it.el.classList.contains('lh'))&&(ov?r.some(it=>it.el.matches('.w4,.w5,.w7,.cal')):i===R.length-1);
  G.style.gridTemplateRows=R.map((r,i)=>free(r,i)?'minmax(min-content,1fr)':'auto').join(' ')}

/* ---------- editing ---------- */
function layMark(){const on=!!LY.s;document.documentElement.classList.toggle('led',on);if(!LY.v)return;for(const it of LY.v.L){it.el.classList.toggle('cl-move',on);if(on&&it.card)layHandles(it);else if(!it.el.classList.contains('cl-hov'))it.el.querySelectorAll(':scope>.clh').forEach(x=>x.remove())}}
function layHandles(it){if(it.el.querySelector(':scope>.clh'))return;for(const k of it===LY.v.side?['l']:['l','t','r','b','lt','rt','lb','rb']){const h=document.createElement('span');h.className='clh clh-'+k;h.onpointerdown=e=>{if(e.button>0)return;layResize(layOf(h),k,e)};it.el.append(h)}}
const layOf=t=>{const el=t?.closest?.('#view>.grid>*');return el&&LY.v?.L.find(it=>it.el===el)||null};
function layStart(){if(LY.s)return;const p=layPage();LY.s={before:p?JSON.stringify(p):''};layMark();toast('Hold a card to move it, or drag a handle to resize it. Tap Done when finished.')}
function layEnd(cancel){const s=LY.s;if(!s)return;LY.s=null;$('toast').style.display='none';if(cancel){laySave(s.before?JSON.parse(s.before):null);toast('Changes cancelled')}render()}
function layFree(){LY.busy=false;document.documentElement.classList.remove('cl-dragging');if(LY.late){LY.late=false;render()}}
const layEat=()=>{const f=e=>{e.stopPropagation();e.preventDefault()};document.addEventListener('click',f,{capture:true,once:true});setTimeout(()=>document.removeEventListener('click',f,true),400)};
function layTrack(move,end){const stop=e=>{document.removeEventListener('pointermove',move,true);for(const n of['pointerup','pointercancel'])document.removeEventListener(n,stop,true);removeEventListener('blur',stop);end(e)};document.addEventListener('pointermove',move,true);for(const n of['pointerup','pointercancel'])document.addEventListener(n,stop,true);addEventListener('blur',stop)}

function layResize(it,k,e){if(!it?.card)return;e.preventDefault();e.stopPropagation();const v=LY.v,{G,side}=v,c=layGeo(G,side),r0=it.el.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,P0=layPage()||{};
  const hk=k.includes('l')?'l':k.includes('r')?'r':'',vk=k.includes('t')?'t':k.includes('b')?'b':'';
  const row=v.L.filter(i=>i!==side&&i.el.offsetWidth&&i.el.offsetTop===it.el.offsetTop).sort((a,b)=>a.el.offsetLeft-b.el.offsetLeft),at=row.indexOf(it),nb=hk==='r'?row[at+1]:hk==='l'?row[at-1]:null;
  const w0=laySpan(it,c),n0=nb?laySpan(nb,c):0,used=row.reduce((s,i)=>s+laySpan(i,c),0),mi=layMin(it,c),mn=nb?layMin(nb,c):0;let moved=false,good=null;
  LY.busy=true;document.documentElement.classList.add('cl-dragging');
  layTrack(ev=>{const dx=ev.clientX-x0,dy=ev.clientY-y0;if(!moved&&Math.hypot(dx,dy)<4)return;moved=true;const P=structuredClone(P0);P.s||={};
    if(it===side){P.side=+((r0.width-dx)/G.clientWidth).toFixed(4);good=LY.cur=P;layApply();return}
    let ask=null;if(hk){const want=w0+Math.round((hk==='r'?dx:-dx)/c.step),S=(i,w)=>P.s[i.k]={...P.s[i.k],w};
      // the edge between two cards: one grows, the other shrinks. Pulled right across, both take the whole width
      if(nb){const tot=w0+n0;if(want>tot-mn+1){S(it,tot);S(nb,tot)}else{const a=Math.max(mi,Math.min(tot-mn,want));S(it,a);S(nb,tot-a);ask=[a,tot-a]}}
      else S(it,Math.max(mi,Math.min(w0+12-used,want)))}
    // cards in one row share one height, so the one dragged last sets it
    if(vk)for(const i of row)if(i!==it&&P.s[i.k]?.h){P.s[i.k]={...P.s[i.k]};delete P.s[i.k].h}
    if(vk)P.s[it.k]={...P.s[it.k],h:Math.max(44,Math.round(r0.height+(vk==='b'?dy:-dy)))};
    LY.cur=P;layApply();const I=LY.v.L.find(i=>i.k===it.k),N=nb&&LY.v.L.find(i=>i.k===nb.k);
    if(ask&&(I.w!==ask[0]||(nb.card&&N.w!==ask[1]))&&good){for(const i of[it,nb])if(good.s?.[i.k]?.w)P.s[i.k].w=good.s[i.k].w;layApply()}
    // a wider card can only keep what fits inside it
    if(ask&&I.w)P.s[it.k].w=I.w;if(ask&&N?.w)P.s[nb.k].w=N.w;if(hk&&!nb&&I.w)P.s[it.k].w=I.w;good=P},
  ()=>{LY.cur=null;if(moved){layEat();if(good){if(good.s[it.k]?.h)good.s[it.k].h=Math.max(44,Math.min(good.s[it.k].h,3000));laySave(good)}layApply()}layFree()})}

/* pick a card up and drop it before or after another one */
function layMove(it,e){const v=LY.v,{G,side}=v,x0=e.clientX,y0=e.clientY,s0=scrollY,grp=it.head?v.L.filter(i=>i.z===it.z):[it],mine=new Set(grp);let last=e,to=null,raf=0;
  const inner=!!it.z&&!it.head,E=grp.map(i=>i.el);LY.busy=true;document.documentElement.classList.add('cl-dragging');E.forEach(x=>x.classList.add('cl-lift'));
  const noScroll=ev=>ev.preventDefault();document.addEventListener('touchmove',noScroll,{passive:false});
  // where it can go: inside its own group, or before / after a whole block
  const T=[];if(inner)for(const i of v.L){if(i.z===it.z&&!i.head&&i!==it)T.push([i])}else for(const b of new Set(v.L.map(layKey))){const m=v.L.filter(i=>layKey(i)===b&&i.el.offsetWidth);if(m.length&&!mine.has(m[0]))T.push(m)}
  const clear=()=>G.querySelectorAll('.cl-before,.cl-after').forEach(x=>x.classList.remove('cl-before','cl-after'));
  const box=m=>{const r=m.map(i=>i.el.getBoundingClientRect());return{l:Math.min(...r.map(x=>x.left)),r:Math.max(...r.map(x=>x.right)),t:Math.min(...r.map(x=>x.top)),b:Math.max(...r.map(x=>x.bottom))}};
  const move=ev=>{last=ev;E.forEach(x=>x.style.setProperty('transform',`translate(${ev.clientX-x0}px,${ev.clientY-y0+scrollY-s0}px)`,'important'));clear();to=null;let bd=Infinity,bb;const own=box([it]),ox=ev.clientX-x0,oy=ev.clientY-y0+scrollY-s0;
    if(ev.clientX>own.l-ox&&ev.clientX<own.r-ox&&ev.clientY>own.t-oy&&ev.clientY<own.b-oy)return; // still over its own place
    for(const m of T){const b=box(m),dx=Math.max(b.l-ev.clientX,0,ev.clientX-b.r),dy=Math.max(b.t-ev.clientY,0,ev.clientY-b.b),d=dx*dx+dy*dy;if(d<bd){bd=d;to=m;bb=b}}
    if(!to)return;const wide=bb.r-bb.l>layGeo(G,side).w*.7,after=ev.clientY>bb.b||(ev.clientY>=bb.t&&(wide?ev.clientY>(bb.t+bb.b)/2:ev.clientX>(bb.l+bb.r)/2));to={m:to,after};
    (after?to.m[to.m.length-1]:to.m[0]).el.classList.add(after?'cl-after':'cl-before')};
  const roll=()=>{const y=last.clientY,s=y<90?-Math.ceil((90-y)/6):y>innerHeight-90?Math.ceil((y-innerHeight+90)/6):0;if(s){const b=scrollY;scrollBy(0,s);if(scrollY!==b)move(last)}raf=requestAnimationFrame(roll)};raf=requestAnimationFrame(roll);move(e);
  const onS=()=>move(last);addEventListener('scroll',onS,{passive:true});
  layTrack(move,ev=>{cancelAnimationFrame(raf);removeEventListener('scroll',onS);document.removeEventListener('touchmove',noScroll);clear();E.forEach(x=>{x.classList.remove('cl-lift');x.style.removeProperty('transform')});layEat();
    if(to&&ev.type==='pointerup'){const P=layPage()||{},put1=(L,k,t)=>{L=L.filter(x=>x!==k);L.splice(L.indexOf(t)+(to.after?1:0),0,k);return L};
      if(inner){const ks=v.L.filter(i=>i.z===it.z&&!i.head).map(i=>i.k);P.g={...P.g,[it.z]:put1(ks,it.k,to.m[0].k)}}
      else{P.o=put1([...new Set(v.L.map(layKey))],layKey(it),layKey(to.m[0]));if(it===side){P.calm=1;if(P.s?.cal)delete P.s.cal}else if(to.m[0]===side)P.o=put1(P.o,layKey(it),P.o.filter(k=>k!=='cal'&&k!==layKey(it)).pop()||'cal')}
      laySave(P);layApply()}
    layFree()})}

function layReset(){const p=layPage();if(!p){toast('This screen already has its normal layout');return}laySave(null);render();toast('Card layout reset',()=>{laySave(p);render()})}
const layAct=()=>`<p class="soft">Hold a card's edge to arrange and resize. With a mouse, drag its edge or title.</p><div class="act"><button type="button" class="sec" data-act="layedit">Arrange cards</button><button type="button" class="sec" data-act="layreset">Reset ${NAME(tab())}</button></div>`;

/* ---------- mouse and touch ---------- */
const layBusyEl='button,a,input,select,textarea,label,summary';
function layZone(it,x,y,p){const r=it.el.getBoundingClientRect(),L=x-r.left<p,R=r.right-x<p,T=y-r.top<p,B=r.bottom-y<p;if(it.card){const c=(T?'t':B?'b':''),h=(L?'l':R?'r':'');if(it===LY.v.side)return h==='l'?'l':y<r.top+60?'title':'';if(h||c)return h+c}return it.head||it.el.matches('.stat,.bal')||y<r.top+52?'title':''}
let layHov=null;const layUnhov=()=>{if(layHov){layHov.classList.remove('cl-hov','cl-grab');delete layHov.dataset.hz;if(!LY.s)layHov.querySelectorAll(':scope>.clh').forEach(x=>x.remove());layHov=null}};
const layCan=t=>!LY.busy&&!LY.s&&!layDlg()&&!!t.closest?.('#view>.grid');
document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons||!layCan(e.target)){if(!e.buttons)layUnhov();return}const it=layOf(e.target);if(!it){layUnhov();return}
  const z=layZone(it,e.clientX,e.clientY,7),busy=e.target.closest(layBusyEl);if(it.el!==layHov)layUnhov();layHov=it.el;it.el.classList.toggle('cl-grab',z==='title'&&!busy);
  if(z&&z!=='title'){layHandles(it);it.el.classList.add('cl-hov');it.el.dataset.hz=z}else{it.el.classList.remove('cl-hov');delete it.el.dataset.hz}},true);
let layT=0,layX=0,layY=0,layFired=false;const layStop=()=>{clearTimeout(layT);layT=0};
document.addEventListener('pointerdown',e=>{layFired=false;if(e.button>0||LY.busy||!e.isPrimary)return;const it=layOf(e.target);
  if(LY.s){if(layDlg())return;if(!it){e.preventDefault();e.stopPropagation();layEat();layEnd(false);return}if(e.target.closest('.clh'))return;e.preventDefault();e.stopPropagation();
    if(e.pointerType==='mouse'){layMove(it,e);return}
    // a quick swipe scrolls, holding still for a moment picks the card up
    const x=e.clientX,y=e.clientY,off=()=>{clearTimeout(t);document.removeEventListener('pointermove',mv,true);for(const n of['pointerup','pointercancel'])document.removeEventListener(n,off,true)},mv=ev=>{if(Math.hypot(ev.clientX-x,ev.clientY-y)>8)off()},t=setTimeout(()=>{off();try{navigator.vibrate?.(10)}catch{}layMove(layOf(it.el)||it,{clientX:x,clientY:y})},220);
    document.addEventListener('pointermove',mv,true);for(const n of['pointerup','pointercancel'])document.addEventListener(n,off,true);return}
  if(!it||!layCan(e.target))return;const z=layZone(it,e.clientX,e.clientY,e.pointerType==='mouse'?7:26);
  if(e.pointerType==='mouse'){if(e.target.closest('.clh')||!z)return;if(z!=='title'){layResize(it,z,e);return}if(e.target.closest(layBusyEl))return;
    const x=e.clientX,y=e.clientY,off=()=>{document.removeEventListener('pointermove',mv,true);document.removeEventListener('pointerup',off,true)},mv=ev=>{if(Math.hypot(ev.clientX-x,ev.clientY-y)<5)return;off();layUnhov();layMove(it,ev)};
    document.addEventListener('pointermove',mv,true);document.addEventListener('pointerup',off,true);return}
  if(!z||(z==='title'&&it.card&&!it.el.matches('.stat,.bal'))||e.target.closest('input,select,textarea,summary'))return;
  layX=e.clientX;layY=e.clientY;layStop();layT=setTimeout(()=>{layT=0;layFired=true;try{navigator.vibrate?.(12)}catch{}layStart()},550)},true);
document.addEventListener('pointermove',e=>{if(layT&&Math.hypot(e.clientX-layX,e.clientY-layY)>8)layStop()},true);
for(const n of['pointerup','pointercancel'])document.addEventListener(n,layStop,true);
document.addEventListener('scroll',layStop,true);
document.addEventListener('click',e=>{if(LY.s&&e.target.id==='layok'){layEnd(false);return}if(layFired||(LY.s&&!layDlg())){layFired=false;e.stopPropagation();e.preventDefault()}},true);
document.addEventListener('contextmenu',e=>{if((layT||layFired||LY.s)&&layOf(e.target))e.preventDefault()},true);
// Safari would start selecting text or dragging a link in the middle of a move
document.addEventListener('mousedown',e=>{const it=layOf(e.target);if(e.button||!it||layDlg())return;if(LY.busy||LY.s||e.target.closest('.clh')||(layZone(it,e.clientX,e.clientY,7)&&!e.target.closest(layBusyEl)))e.preventDefault()},true);
for(const n of['dragstart','selectstart'])document.addEventListener(n,e=>{if(LY.busy||LY.s)e.preventDefault()},true);
document.addEventListener('dblclick',e=>{const it=layOf(e.target);if(!it?.card||LY.s||e.target.closest(layBusyEl)||layZone(it,e.clientX,e.clientY,7)!=='title')return;const p=layPage();if(it===LY.v.side?!p?.side:!p?.s?.[it.k])return;if(it===LY.v.side)delete p.side;else delete p.s[it.k];laySave(p);layApply();toast('Card size reset')},true);
document.addEventListener('keydown',e=>{if(LY.s&&!LY.busy&&e.key==='Escape'){e.preventDefault();layEnd(true)}},true);
addEventListener('hashchange',()=>{if(LY.s)layEnd(false)});
