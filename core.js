'use strict';
const $=i=>document.getElementById(i),KEY='spend.v1',GHK='spend.gh.v1'; // same keys as the first Spending version, so its data carries over
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const day=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const rm=c=>(c<0?'−':'')+'RM '+(Math.abs(c)/100).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
const uid=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sum=a=>a.reduce((s,t)=>s+t.a,0);
const DEF={items:{},rules:{},cfg:{u:0,name:'',cats:['Bills & Utilities','Food & Groceries','Transport','Debt Payment','Personal','Others'].map(n=>({n,b:0}))}};
const GUESS=[[['Food & Groceries','Food'],/grab\s?food|foodpanda|shopee\s?food|mcd|mcdonald|kfc|pizza|burger|starbucks|zus|kopi|coffee|cafe|café|restoran|restaurant|kitchen|bakery|tealive|subway|secret recipe|kedai makan|food ?court/i],
[['Transport'],/petronas|petron\b|shell|caltex|bhp|grab|parking|parkir|toll|touch ?n ?go|\btng\b|airasia|firefly|maswings|bolt|maxim/i],
[['Food & Groceries','Groceries'],/everrise|emart|farley|h&l|mydin|aeon|lotus|giant|servay|ta kiong|boulevard|supermarket|mart\b|speedmart|kk super|7-?eleven|family ?mart|econsave|cold storage/i],
[['Bills & Utilities','Bills'],/sesco|sarawak energy|syarikat air|water board|sains|unifi|telekom|maxis|celcom|digi|u ?mobile|hotlink|astro|coway|cuckoo|insurance|takaful|prudential|\baia\b|etiqa/i],
[['Health','Personal'],/klinik|clinic|pharmacy|farmasi|watson|guardian|hospital|dental|caring/i],
[['Fun','Entertainment','Personal'],/netflix|spotify|youtube|disney|steam|playstation|cinema|cinemax|\bgsc\b|\btgv\b|apple\.com|itunes/i],
[['Shopping','Personal'],/shopee|lazada|tiktok|zalora|uniqlo|padini|h&m|ikea|mr\.? ?diy|\bdiy\b|sephora|amazon|popular|decathlon|parkson/i]];
// Kinds of record (y): t transaction, a account, d debt, b bill, g goal. Transaction type (ty): e expense, i income, t transfer.
const norm=t=>{if(t.x)return t;t.y||='t';if(t.y==='t'){t.ty||='e';t.t||='00:00';t.m||=''}return t};
const okItem=t=>!!t&&(t.x||((t.y||'t')==='t'?/^\d{4}-\d\d-\d\d$/.test(t.d)&&Number.isFinite(t.a):typeof t.n==='string'));
let db;try{db=JSON.parse(localStorage.getItem(KEY))}catch{}
if(!db||!db.items||!db.cfg)db=structuredClone(DEF);
db.rules||={};for(const i in db.items){if(okItem(db.items[i]))norm(db.items[i]);else delete db.items[i]}
let gh=null;try{gh=JSON.parse(localStorage.getItem(GHK))}catch{}
const K=y=>Object.values(db.items).filter(t=>!t.x&&t.y===y);
function persist(){try{localStorage.setItem(KEY,JSON.stringify(db));return true}catch{toast('This device is out of storage. The last change was not saved.');return false}}
function save(){persist();render();queueSync()}
const put=o=>{o.u=Date.now();db.items[o.id]=o};
const names=()=>db.cfg.cats.map(c=>c.n);
const mkey=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\b\d{3,}\b/g,'').trim();
function guess(m){const r=db.rules[mkey(m)]?.c;if(r&&names().includes(r))return r;for(const[c,x]of GUESS)if(x.test(m)){const n=c.find(z=>names().includes(z));if(n)return n}return ''}
// Match the card name sent by Wallet to an account or debt: first what the user chose before, then by name.
function findAcc(k){if(!k)return'';const r=db.rules['@'+mkey(k)]?.c;if(r&&db.items[r]&&!db.items[r].x)return r;
  const w=mkey(k),l=[...K('a'),...K('d')],hit=l.find(o=>mkey(o.n)===w)||l.find(o=>mkey(o.n)&&(w.includes(mkey(o.n))||mkey(o.n).includes(w)));return hit?hit.id:''}

/* ---------- balances ---------- */
const moved=(id,debt)=>{let v=0;for(const t of K('t')){if(t.acc===id)v+=t.ty==='i'?t.a:-t.a;if(t.to===id)v+=t.a}return debt?-v:v};
// A loan with a yearly rate (house loan) grows by one month of interest on each payment date after the day the balance was typed (rs).
function interest(o){const y=ymd(new Date()),M=K('t').filter(t=>t.acc===o.id||t.to===o.id),dd=o.day||1;let sum=0;
  for(let i=0;i<600;i++){const d=stepMonth(o.rs.slice(0,8)+'01',i,dd);if(d>y)break;if(d<=o.rs)continue;let b=(o.open||0)+sum;for(const t of M)if(t.d<=d)b+=(t.acc===o.id?(t.ty==='i'?-t.a:t.a):0)-(t.to===o.id?t.a:0);if(b>0)sum+=Math.round(b*o.rate/1200)}
  return sum}
const balance=o=>(o.open||0)+moved(o.id,o.y==='d')+(o.rate&&o.rs?interest(o):0);
// Loans run for years, so they are not taken off the available balance. Credit cards and BNPL are.
const lname=o=>o.k==='Loan'&&o.bank&&o.bank!=='Other'?`${o.n}, ${o.bank}`:o.n;
const shortDebt=()=>K('d').filter(o=>o.k!=='Loan').reduce((s,o)=>s+balance(o),0);
const total=y=>K(y).reduce((s,o)=>s+balance(o),0);
// Instalments: a purchase on a card or BNPL with inst={n: months, first: first payment date, fee, stop?}. The debt goes up by the full amount at once;
// spending counts one share a month, from the first payment date. stop = settled early, so everything left counts on that day.
// Credit cards round each month to the nearest sen, as on the UOB statement (3,799.00 / 18 = 211.06). The last month takes the difference.
const per=(a,n,acc)=>{const r=Math.round(a/n);return db.items[acc]?.k==='Credit card'&&r*(n-1)<=a?r:Math.floor(a/n)};
// inst.v lists each month's amount when they differ (TikTok PayLater). inst.q = months already paid before the plan was added here: they are not spending and not due.
// inst.m keeps the lender's own monthly amount when it differs from the usual rounding.
const perOf=t=>t.inst.m&&t.inst.m*(t.inst.n-1)<=t.a?t.inst.m:per(t.a,t.inst.n,t.acc);
const shares=t=>{const {n,first,stop,v,q}=t.inst,b=perOf(t),S=[];for(let k=0;k<n;k++){const d=stepMonth(first,k,+first.slice(8)),a=v?.length===n?v[k]:k===n-1?t.a-b*(n-1):b;if(stop&&d>stop){S.push({k:k+1,d:stop,a:t.a-b*k,last:1});break}S.push({k:k+1,d,a,...(k<(q||0)?{q:1}:{})})}return S};
const inMonth=(p,ty)=>K('t').flatMap(t=>t.ty!==ty?[]:t.inst?shares(t).filter(s=>!s.q&&s.d.startsWith(p)&&s.d<=ymd(new Date())).map(s=>({...t,a:s.a,d:s.d,t:'00:00',iv:s.k})):t.d.startsWith(p)?[t]:[]);
const instOf=o=>K('t').filter(t=>t.inst&&t.ty==='e'&&t.acc===o.id);
// Where an instalment is now: months reached, what is not billed yet, monthly amount and end date.
// A month is also reached when its instalment was paid early: sp on a payment says how much of it was for the instalments of month p.
function instPaid(t){const o=db.items[t.acc];const y=ymd(new Date());if(!o)return[shares(t).filter(s=>s.d<=y).length,false];const P={};for(const x of K('t'))if(x.to===o.id&&x.sp)P[x.sp.p]=(P[x.sp.p]||0)+x.sp.i;let k=0,pd=false;for(const s of shares(t)){if(s.q){k++;pd=true;continue}const p=s.d.slice(0,7),c=!!P[p]&&P[p]+5>=instIn(o,p);if(!c&&s.d>y)break;k++;pd=c}return[k,pd]}
function instNow(t){const S=shares(t),[k,pd]=instPaid(t);return{k,pd,n:t.inst.n,left:S.slice(k).reduce((s,x)=>s+x.a,0),m:(S[k]||S.at(-1)).a,first:S[0].d,end:S.at(-1).d,done:k>=S.length}}
const instIn=(o,p)=>instOf(o).reduce((s,t)=>s+shares(t).filter(x=>!x.q&&x.d.startsWith(p)).reduce((s,x)=>s+x.a,0),0);
const instAfter=(o,p,by)=>instOf(o).reduce((s,t)=>t.d>by?s:s+shares(t).filter(x=>!x.q&&x.d.slice(0,7)>=p).reduce((s,x)=>s+x.a,0),0);
// What must be paid on a debt in a month: the card's own minimum (or all of the rest, if none is set) plus that month's instalments. Never more than is owed.
function dueAmt(o,p,owed=balance(o),by=ymd(new Date())){const rest=Math.max(0,owed-instAfter(o,p,by));return Math.max(0,Math.min(owed,ownMin(o,p,rest)+instIn(o,p)))}
// How a card sets its minimum: '5' = 5% of the statement, 'x' = a typed amount, 'f' = the whole bill (Atome Card). mo = the exact amount typed for one month.
const isAtome=n=>/atome/i.test(n||''),mode=o=>o.k==='Loan'?'x':o.mp||(o.k==='PayLater'?'x':isAtome(o.n)?(o.min?'x':'f'):'5');
const floorOf=o=>o.fl??(/maybank/i.test(o.n||'')?2500:5000),aprOf=o=>o.k==='Loan'||mode(o)==='f'?0:o.apr??(o.k==='PayLater'||isAtome(o.n)?0:18);
// The statement comes about 20 days before the due date. Purchases after it belong to the next bill.
const stmt=(o,p)=>{const d=day(stepMonth(p+'-01',0,o.day));d.setDate(d.getDate()-20);const s=ymd(d);return o.cr>s?o.cr:s};
const billed=(o,p,rest)=>{if(!o.day)return rest;const s=stmt(o,p);return s>=ymd(new Date())?rest:Math.max(0,owedAt(o,s)-instAfter(o,p,s))};
function ownMin(o,p,rest){const m=mode(o);if(o.mo?.p===p)return Math.min(rest,o.mo.a);if(m==='x'){if(!o.min)return rest;
    // the last loan payment clears the odd sen as well
    if(o.k==='Loan'&&o.t&&o.first&&!o.rate&&rest<o.min*1.5&&p>=stepMonth(o.first,o.t-1).slice(0,7))return rest;return Math.min(o.min,rest)}
  const b=billed(o,p,rest);return Math.min(rest,m==='f'?b:Math.min(b,Math.max(Math.round(b*.05),floorOf(o))))}
// Estimated interest for a month on the part of the statement that is not paid. Instalments are left out, because they carry no card interest.
function cardInterest(o){const r=aprOf(o);if(!r||balance(o)<=0)return null;const p=refMonth(o),t=ymd(new Date()),rest=Math.max(0,balance(o)-instAfter(o,p,t)),s=o.day?stmt(o,p):t,b=billed(o,p,rest),m=ownMin(o,p,rest);
  const P=s>=t?[]:K('t').filter(x=>x.to===o.id&&x.d>s),all=sum(P),paid=all-(P.some(x=>x.sp)?P.reduce((n,x)=>n+(x.sp?.i||0),0):Math.min(all,instIn(o,p))),left=Math.max(0,Math.min(b-Math.max(m,paid),rest));return{r,left,min:paid<=m,a:Math.round(left*r/1200)}}
const refMonth=o=>{const y=ymd(new Date()),n=instOf(o).flatMap(shares).map(s=>s.d).filter(d=>d>=y).sort()[0];return(debtDue(o)||n||y).slice(0,7)};
const stepMonth=(s,n,dd)=>{const d=day(s),y=d.getFullYear(),m=d.getMonth()+n;return ymd(new Date(y,m,Math.min(dd||d.getDate(),new Date(y,m+1,0).getDate())))};
// What was owed at the end of a given day.
const owedAt=(o,d)=>balance(o)-K('t').reduce((s,t)=>t.d<=d?s:s+(t.acc===o.id?(t.ty==='i'?-t.a:t.a):0)-(t.to===o.id?t.a:0),0);
// Next due date of a debt. Each month needs one payment: made on time, or late. The oldest month still unpaid stays due until it is paid,
// so a missed payment never disappears when a new month starts. Months when nothing was owed are skipped.
function debtDue(o){if(!o.day||balance(o)<=0)return'';const t=ymd(new Date()),m=t.slice(0,8)+'01',P=K('t').filter(p=>p.to===o.id&&p.d<=t&&!o.nx?.s?.includes(p.id)).map(p=>p.d).sort();
  // nx = the next due date copied from the bank app, with the payments the bank had already counted then
  const cr=[o.cr||'',o.k==='Loan'&&o.first||'',o.k==='Loan'&&o.nx?.d||''].sort()[2];let d=stepMonth(m,-3,o.day);while(cr?d<cr:d<t.slice(0,8))d=stepMonth(d,1,o.day);let from=stepMonth(d,-1,o.day);
  for(let n=0;n<12;n++){const next=()=>{from=d;d=stepMonth(d,1,o.day)};
    while(P.length&&P[0]<=from)P.shift();
    if(P.length&&P[0]<=d){while(P.length&&P[0]<=d)P.shift();next();continue}
    if(d>=t)break;
    const f0=mode(o)==='x'?from:stmt(o,d.slice(0,7)),by=f0<cr?cr:f0,ow=owedAt(o,by);if(ow<=0||dueAmt(o,d.slice(0,7),ow,by)<=0){next();continue}
    if(P.length){const late=P.shift(),dd=d;next();for(let i=0;i<P.length;)P[i]<=late&&P[i]>dd?P.splice(i,1):i++;continue}
    break}
  // Nothing to pay this time, for example an instalment that starts next month: move on to the first date with an amount.
  for(let n=0;n<3&&d>=t&&dueAmt(o,d.slice(0,7))<=0;n++)d=stepMonth(d,1,o.day);
  return d}
// How many payments have been missed, counting from the first unpaid date.
function missed(d,every,dd){const t=ymd(new Date());let n=0;while(d&&d<t&&n<60){n++;if(every==='Once')break;d=stepMonth(d,every==='Yearly'?12:1,dd)}return n}
// Devices paid through a telco bill: y='v', bill, n=name, m=monthly, t=months, first=first bill date. They are part of the bill until they end.
const monthsTo=(a,b)=>(+b.slice(0,4)-+a.slice(0,4))*12+(+b.slice(5,7)-+a.slice(5,7)),devs=id=>K('v').filter(v=>v.bill===id);
const devIn=(id,d)=>devs(id).reduce((s,v)=>{const k=monthsTo(v.first,d);return s+(k>=0&&k<v.t?v.m:0)},0),billOne=b=>b.a+(b.every==='Monthly'?devIn(b.id,b.next):0);
function devNow(v){const y=ymd(new Date()),dd=+v.first.slice(8);let k=Math.max(0,Math.min(v.t,monthsTo(v.first,y)+1));if(k>0&&k<=v.t&&stepMonth(v.first,k-1,dd)>y)k--;return{k,left:(v.t-k)*v.m,end:stepMonth(v.first,v.t-1,dd),done:k>=v.t}}
// A bill keeps its usual amount in a and anything left unpaid from before in owe (minus = paid extra). Both are part of what is due next.
function upcoming(){return[...K('b').filter(b=>!b.done).map(b=>({id:b.id,n:b.n,a:Math.max(0,billOne(b)+(b.owe||0)),one:billOne(b),owe:b.owe||0,est:b.vary,d:b.next,bill:1,c:b.c,every:b.every,dd:b.dd})),...K('d').map(o=>{const d=debtDue(o);return{id:o.id,n:lname(o),a:d?dueAmt(o,d.slice(0,7)):0,d,every:'Monthly',dd:o.day,max:balance(o)}})].filter(o=>o.d)
  .map(o=>{const late=missed(o.d,o.every,o.dd);return{...o,late,over:o.bill?(late?Math.max(0,o.one*late+o.owe):0):Math.min(o.a*late,o.max??Infinity)}}).sort((a,b)=>a.d.localeCompare(b.d))}
// Everything to pay from now to one month ahead, with overdue payments included.
function toPay(){const t=ymd(new Date()),e=stepMonth(t,1);let all=0,n=0,over=0,late=0;
  for(const b of upcoming()){let d=b.d,k=b.late;for(let i=0;i<b.late;i++)d=b.every==='Once'?'':stepMonth(d,b.every==='Yearly'?12:1,b.dd);if(d&&d<=e)k++;if(!k&&!(b.owe>0))continue;const v=b.bill?Math.max(0,b.one*k+b.owe):Math.min(b.a*k,b.max??Infinity);k=k||1;all+=v;n+=k;over+=b.over;late+=b.late}
  return{all,n,over,late}}
// Available balance: the money in your accounts. afterDebt: what is left of it after cards and BNPL. Instalments that are not on a bill yet are left out (laterInst).
const laterInst=()=>K('d').filter(o=>o.k!=='Loan').reduce((n,o)=>n+Math.max(0,Math.min(balance(o),sum(instOf(o).flatMap(t=>shares(t).slice(instNow(t).k)).filter(s=>!o.day||stmt(o,s.d.slice(0,7))>ymd(new Date()))))),0);
const linked=()=>K('a').length>0,afterDebt=()=>total('a')-shortDebt()+laterInst(),available=p=>linked()?total('a'):sum(inMonth(p,'i'))-sum(inMonth(p,'e'));
// Budgets: the bank's minimum payment for each credit card and BNPL, and what has been paid towards it in a month.
const cards=()=>K('d').filter(o=>o.k!=='Loan'),paidTo=(o,p)=>K('t').filter(t=>t.to===o.id&&t.d.startsWith(p)).reduce((s,t)=>s+t.a,0);
// The bill being paid now on a card that follows its statement: the one already missed, else the next due date once its statement is out, else the one just passed.
// Paid counts from the due date before it, so a payment on 25 Dec belongs to the bill due 12 Jan.
function curBill(o){const t=ymd(new Date());if(!o.day)return null;let d=stepMonth(t.slice(0,8)+'01',0,o.day);if(d<t)d=stepMonth(d,1,o.day);const late=debtDue(o);
  if(late&&late<t)d=late;else if(mode(o)!=='x'&&stmt(o,d.slice(0,7))>t)d=stepMonth(d,-1,o.day); // a PayLater already lists its next bill
  if(mode(o)==='x'&&late>d&&dueAmt(o,d.slice(0,7))<=0)d=late; // nothing due on this date: go to the first one with an amount
  const p=d.slice(0,7),from=stepMonth(d,-1,o.day),paid=K('t').filter(x=>x.to===o.id&&x.d>from&&x.d<=t&&!o.nx?.s?.includes(x.id)).reduce((s,x)=>s+x.a,0);return{p,d,paid,need:dueAmt(o,p,balance(o)+paid)}}
// Viewing this month shows the current bill; other months show what was due then.
const billOf=(o,p)=>{const b=(mode(o)!=='x'||!o.min&&instOf(o).length)&&curBill(o);return b&&(p===ymd(new Date()).slice(0,7)||p===b.p)?b:{p,d:'',paid:paidTo(o,p),need:minDue(o,p)}};
// This month's minimum is never more than what was owed. Nothing owed means nothing to pay.
const minDue=(o,p)=>mode(o)!=='x'?p===ymd(new Date()).slice(0,7)?dueAmt(o,p,balance(o)+paidTo(o,p)):(o.cr||'')>p+'-31'?0:(b=>ownMin(o,p,b)+instIn(o,p))(o.day?Math.max(0,owedAt(o,stmt(o,p))-instAfter(o,p,stmt(o,p))):balance(o)):p===ymd(new Date()).slice(0,7)?o.min?dueAmt(o,p,balance(o)+paidTo(o,p)):Math.max(0,Math.min(instIn(o,p),balance(o)+paidTo(o,p))):(o.min&&(paidTo(o,p)||(o.cr||'')<=p+'-31')?o.min:0)+instIn(o,p);
function minimums(p){let need=0,paid=0;for(const o of cards()){const b=billOf(o,p);need+=b.need;paid+=Math.min(b.need,b.paid)}return{need,paid,left:need-paid}}
function summary(){const p=ymd(new Date()).slice(0,7),i=sum(inMonth(p,'i')),e=sum(inMonth(p,'e')),ml=minimums(p).left,n=upcoming()[0];
  return`Available balance: ${rm(available(p))}. This month: income ${rm(i)}, expenses ${rm(e)}.`+(ml?` Minimum payments left: ${rm(ml)}.`:'')+(linked()&&shortDebt()?` After cards and BNPL: ${rm(afterDebt())}.`:'')+(K('d').length?` Debt: ${rm(total('d'))}.`:'')+(n?` Next bill: ${n.n}, ${rm(n.a)}, due ${day(n.d).toLocaleDateString('en-MY',{day:'numeric',month:'long'})}.`:'')}

/* ---------- reading what Shortcuts sends ---------- */
function money(s){
  let m=String(s).match(/\d[\d.,\s\u00a0]*\d|\d/);if(!m)return 0;
  let n=m[0].replace(/[\s\u00a0]/g,'');
  if(/,\d{1,2}$/.test(n))n=n.replace(/\./g,'').replace(',','.');else n=n.replace(/,/g,'');
  const v=Math.round(parseFloat(n)*100);return isFinite(v)?v:0}
const FX=/\b(SGD|USD|EUR|GBP|IDR|THB|BND|AUD|JPY|CNY|HKD|TWD|KRW|INR|PHP|VND|NZD)\b|S\$|US\$|B\$|[$€£¥฿₩]/i;
function parse(text){
  text=String(text||'').trim();
  if(!text||/\b(TAC|OTP|one[- ]time|verification code|kod pengesahan)\b/i.test(text))return null;
  let amt=0,mer='',card='',f='',ty='e';
  // "[Atome Card] You spent RM20 at ...": the name in brackets says which card or PayLater an app notification is about.
  const tag=text.match(/^\[([^\]\n]{1,40})\]\s*/);if(tag){card=tag[1].trim();text=text.slice(tag[0].length);if(!text)return null}
  if(text.includes('|')){
    if(/^(\+|income\b)/i.test(text)){ty='i';text=text.replace(/^(\+|income:?)\s*/i,'')}
    const p=text.split('|').map(s=>s.trim());amt=money(p[0]);mer=p[1]||'';card=p[2]||card;
    const fx=!/RM|MYR/i.test(p[0])&&p[0].match(FX);
    if(!amt)f='Amount missing, please fill it in';else if(fx)f='Paid in '+fx[0].toUpperCase()+', change to ringgit';
    // Instalments: "1800 | Laptop | UOB Evol | 18 months | 105" (monthly payment) or "... | 5%" (flat interest a year). The last part may be empty.
    const n=ty==='e'?+(p[3]||'').match(/^\d{1,3}/)?.[0]||0:0,x=p[4]||'',plan=n>=2&&n<=120?{n,pct:/%/.test(x)?parseFloat(x.replace(',','.').replace(/[^\d.]/g,''))||0:0,mon:/%/.test(x)?0:money(x)}:null;
    return{ty,amt,mer:mer||(ty==='i'?'Income':'Unknown'),card,f,note:'',...(plan?{plan}:{})}
  }
  // UOB: "Thank you for using your UOB Card ending 1234 @ SHOP for MYR 10.00 15/12 17:03". A known format, so it needs no checking.
  const uob=text.match(/using your UOB Card(?: ending \d+)?\s*@\s*(.+?)\s+for\s+([A-Z]{3})\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  if(uob){const my=/^(MYR|RM)$/i.test(uob[2]);return{ty:'e',amt:money(uob[3]),mer:uob[1].replace(/^(WL|SP|SQ|TST|PP)\s*\*\s*/i,'').trim().slice(0,60)||'Unknown',card:card||'UOB Card',f:my?'':'Paid in '+uob[2].toUpperCase()+', change to ringgit',note:''}}
  // UOB: "Payment of MYR 10.00 is received from NAME to your UOB A/C or Card ending 1234". A card payment lowers the debt; its purchases were already counted.
  const paid=text.match(/Payment of (?:MYR|RM)\s*(\d[\d,]*(?:\.\d{1,2})?) is received from .+? to your UOB A\/C or Card/i);
  if(paid){card=card||'UOB Card';return{ty:'t',amt:money(paid[1]),mer:card+' payment',card,f:'Choose the account you paid from',note:''}}
  // AmBank: "AmBank/-i: Purchase for MYR56.30 with card/-i **1234 on 29/12/2026 at SHOP. Call AmBank if you did not perform this." src marks it as a bank notice, see take().
  const am=text.match(/Purchase for\s+([A-Z]{3})\s*(\d[\d,]*(?:\.\d{1,2})?)\s+with card\S*\s*\**\d*(?:\s+on\s+[\d\/.-]+)?(?:\s+at\s+(.+?))?(?:\.?\s*Call AmBank[\s\S]*|\.?\s*$)/i);
  if(am){const my=/^(MYR|RM)$/i.test(am[1]),m=(am[3]||'').replace(/^(WL|SP|SQ|TST|PP)(\s*\*\s*|\s+)/i,'').trim().slice(0,60);return{ty:'e',amt:money(am[2]),mer:m||'Unknown',card:card||'AmBank',f:!my?'Paid in '+am[1].toUpperCase()+', change to ringgit':m?'':'No shop in the message, please add it',note:'',src:'am'}}
  // Bank texts often start with "RM0.00" (the SMS fee), so take the first amount above zero.
  for(const a of text.matchAll(/(?:RM|MYR)\s*(\d[\d,]*(?:\.\d{1,2})?)/gi))if(amt=money(a[1]))break;
  if(/\b(received|credited|refund|diterima|dikreditkan|reversal)\b/i.test(text))ty='i';
  const end='(?=\\s+(?:on|via|ref|using|pada|dated|with|from|to|melalui)\\b|[.,;](?:\\s|$)|\\s+\\d{1,2}[\\/-]\\d|\\n|$)';
  const b=text.match(new RegExp((ty==='i'?'\\b(?:from|daripada|dari)':'\\b(?:at|to|kepada|di|pada)')+'\\s+(?!\\d|your\\b)(.+?)'+end,'i'));
  if(b)mer=b[1].trim().slice(0,60);
  f=!amt?'Amount not found, please check':ty==='i'?'Looks like money in, please check':/\b(due|overdue|remind(?:er)?|repay(?:ment)?|statement|instal?lment|bayaran balik|tertunggak)\b/i.test(text)?'May be a bill or repayment, not a purchase. Delete it if so':'Read from a message, please check';
  return{ty,amt,mer:mer||(ty==='i'?'Money in':'Unknown'),card,f,note:text.slice(0,200)}}

/* ---------- GitHub: newest edit of each item wins ---------- */
const valid=o=>o&&typeof o.items==='object'&&o.items&&Array.isArray(o.cfg?.cats);
const newer=(a,b)=>!b||a.u>b.u||(a.u===b.u&&JSON.stringify(a)>JSON.stringify(b));
function merge(r){for(const[i,t]of Object.entries(r.items))if(okItem(t)&&newer(t,db.items[i]))db.items[i]=norm({...t,id:i});
  for(const[k,v]of Object.entries(r.rules||{}))if(newer(v,db.rules[k]))db.rules[k]=v;
  if((r.cfg.u||0)>(db.cfg.u||0))db.cfg=r.cfg}
const canon=o=>JSON.stringify([Object.entries(o.items).sort((a,b)=>a[0]<b[0]?-1:1).map(([i,t])=>[i,t.u,!!t.x]),Object.entries(o.rules||{}).sort((a,b)=>a[0]<b[0]?-1:1).map(([k,v])=>[k,v.c]),o.cfg]);
async function api(path,opt={},g=gh){let r;
  try{r=await fetch('https://api.github.com/repos/'+g.repo+path,{cache:'no-store',...opt,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+g.tok,...(opt.headers||{})}})}
  catch{throw Object.assign(Error('Offline. Changes are saved here and will sync later.'),{s:0})}
  if(!r.ok)throw Object.assign(Error({401:'GitHub did not accept the token. It may have expired.',403:'The token needs Contents and Issues set to “Read and write”.',404:'Repository not found, or the token cannot open it.',429:'GitHub is busy. Trying again later.'}[r.status]||'GitHub error '+r.status),{s:r.status});
  return r}
const b64=s=>{const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=32768)o+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(o)};
const unb64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function pull(){let j;try{j=await(await api('/contents/data.json')).json()}catch(e){if(e.s===404)return{sha:null,data:null};throw e}
  const txt=j.content&&j.encoding==='base64'?unb64(j.content):await(await api('/contents/data.json',{headers:{Accept:'application/vnd.github.raw+json'}})).text();
  let data;try{data=JSON.parse(txt)}catch{}if(!valid(data))throw Error('data.json on GitHub is damaged. Nothing was overwritten.');return{sha:j.sha,data}}
async function inbox(){const out=[];for(let p=1;p<=10;p++){const a=await(await api('/issues?state=open&per_page=100&page='+p)).json();out.push(...a.filter(i=>!i.pull_request&&i.title.trim().toLowerCase()==='spend'));if(a.length<100)break}return out}
let blank=0; // messages that arrived with nothing in them, so the user can be told what to fix
function take(i){const id='g'+i.id;if(db.items[id])return 0;const p=parse(i.body),at=new Date(i.created_at),u=Date.now();
  if(!p){if(!String(i.body||'').trim())blank++;db.items[id]={id,x:1,u};return 0}
  const t={id,y:'t',ty:p.ty,a:p.amt,m:p.mer,c:p.ty==='e'?guess(p.mer):'',d:ymd(at),t:hm(at),k:p.card,acc:p.ty==='t'?'':findAcc(p.card),to:p.ty==='t'?findAcc(p.card):'',n:p.note,f:p.f,u};
  if(p.plan){const c=db.items[t.acc],{n,pct,mon}=p.plan;
    if(c?.y==='d'&&c.k!=='Loan'){const fee=pct?Math.round(p.amt*pct/100*n/12):mon?Math.max(0,mon*n-p.amt):0;t.a=p.amt+fee;t.inst={n,first:stepMonth(t.d,1,c.day||0),fee};
      if(!t.f&&(pct>40||(mon&&(mon*n<p.amt*.97||mon*n>p.amt*2))))t.f='Check the monthly payment or interest'}
    else t.f=t.f||`Choose the card for this ${n} month instalment`}
  // A shop tap reaches MONETA twice: from Apple Pay and from the bank's notice. The first one stays, the second is dropped. sr = shop as in the notice, sm = already matched.
  if(p.src)t.sr=p.mer;
  if(p.amt&&p.ty==='e'&&t.acc&&!t.inst){const o=K('t').find(o=>o.ty==='e'&&o.a===t.a&&o.acc===t.acc&&!o.inst&&!o.sm&&!!o.sr!==!!p.src&&Math.abs(new Date(o.d+'T'+o.t)-at)<18e5);
    if(o){const own=o.sr&&o.m===o.sr;db.items[o.id]={...o,sm:1,u,...(own?{m:t.m,c:o.c||t.c,f:''}:{})};db.items[id]={id,x:1,u};return 0}}
  if(p.amt&&K('t').some(o=>o.a===t.a&&o.ty===p.ty&&Math.abs(new Date(o.d+'T'+o.t)-at)<6e5))t.f='Same amount within 10 minutes, may be a duplicate';
  db.items[id]=t;return 1}
let busy=false,again=false,qt;
function queueSync(){if(gh){$('status').textContent='Saved here, syncing soon';clearTimeout(qt);qt=setTimeout(sync,1500)}}
async function sync(){if(!gh)return;if(busy){again=true;return}busy=true;$('status').textContent='Syncing…';let got=0;blank=0;
  try{const box=await inbox();
    for(let n=0;;n++){const{sha,data}=await pull();if(data)merge(data);
      box.sort((a,b)=>a.id-b.id).forEach(i=>got+=take(i));
      if(!persist())throw Error('This device is out of storage.');render();
      if(data&&canon(data)===canon(db))break;
      try{await api('/contents/data.json',{method:'PUT',body:JSON.stringify({message:'Update MONETA',content:b64(JSON.stringify(db)),...(sha?{sha}:{})})});break}
      catch(e){if((e.s===409||e.s===422)&&n<3)continue;throw e}}
    // Close a message only once its payment is safely stored on GitHub.
    for(const i of box)await api('/issues/'+i.number,{method:'PATCH',body:JSON.stringify({state:'closed'})});
    await putSummary();$('status').textContent=blank?'Synced, but a shortcut sent an empty message. In Shortcuts, set the Input of Run Shortcut to your Text.':'Synced at '+hm(new Date());if(got)toast(got+(got===1?' new payment':' new payments')+' from Shortcuts');
  }catch(e){$('status').textContent=e.message;render()}
  busy=false;if(again){again=false;sync()}}
// A short text file that the "Check balance" shortcut reads aloud.
async function putText(file,key,mark,text){try{if(localStorage.getItem(key)===mark)return;let sha;try{sha=(await(await api('/contents/'+file)).json()).sha}catch(e){if(e.s!==404)throw e}
  await api('/contents/'+file,{method:'PUT',body:JSON.stringify({message:'Update '+file,content:b64(text),...(sha?{sha}:{})})});localStorage.setItem(key,mark)}catch{/* tried again at the next sync */}}
// cards.txt is one name on each line, for the shortcut that lets you choose a card first.
const cardList=()=>[...K('d').filter(o=>o.k!=='Loan'),...K('a')].map(o=>o.n.replace(/[|\n]/g,' ').trim()).filter(Boolean).join('\n');
async function putSummary(){const s=summary(),at=new Date().toLocaleDateString('en-MY',{day:'numeric',month:'long'})+', '+hm(new Date());
  await putText('summary.txt','spend.sum',s,s+' As of '+at+'.');const c=cardList();if(c)await putText('cards.txt','spend.cards',c,c)}
