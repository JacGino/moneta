'use strict';
// Colour themes. Each is a light look: page, card, main colour, light tint, accent, text. Everything else is mixed from these.
const THEMES={
  sage:{n:'Sage & Ivory',bg:'#F7F5EF',card:'#FFFDF9',main:'#64775D',light:'#A9B49B',acc:'#C98773',ink:'#303A32'},
  rose:{n:'Dusty Rose',bg:'#FAF3F2',card:'#FFFCFB',main:'#9C5F68',light:'#DDB3B5',acc:'#8E9F86',ink:'#40302F'},
  lavender:{n:'Lavender Mist',bg:'#F5F3F9',card:'#FEFDFF',main:'#74689A',light:'#BDB3D6',acc:'#D09A9F',ink:'#322F3F'},
  coast:{n:'Coastal Blue',bg:'#F1F5F7',card:'#FCFEFF',main:'#4F738A',light:'#A5C0CD',acc:'#D39A78',ink:'#29363E'},
  mocha:{n:'Mocha Latte',bg:'#F6F1EB',card:'#FFFDFA',main:'#80634F',light:'#C9AF99',acc:'#7F9288',ink:'#3A2F28'},
  apricot:{n:'Apricot Clay',bg:'#FBF4EC',card:'#FFFDFA',main:'#A25C3F',light:'#E6B694',acc:'#7C9390',ink:'#43312A'},
  plum:{n:'Berry Plum',bg:'#F8F2F5',card:'#FFFCFE',main:'#7D4C68',light:'#CBA3B8',acc:'#B99A62',ink:'#3A2B34'},
  pearl:{n:'Pearl Grey',bg:'#F4F4F2',card:'#FFFFFE',main:'#5F6467',light:'#B4B8B8',acc:'#C39A86',ink:'#2D3032'}};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{const x=rgb(a),y=rgb(b);return'#'+x.map((v,i)=>Math.round(v*p+y[i]*(1-p)).toString(16).padStart(2,'0')).join('')};
function themeVars(k){const t=THEMES[k],{bg,card,main,light,acc,ink}=t;return{bg,card,sage:main,light,ink,terra:acc,deep:mix(main,'#000000',.82),mist:mix(light,card,.32),soft:mix(ink,bg,.74),terrabg:mix('#C98773',card,.2),in:'#44704A',warn:'#D0954A',line:mix(ink,bg,.08),sh:rgb(ink).join(' '),
  g1:mix(main,'#ffffff',.98),g2:mix(main,'#000000',.87),ic:mix(light,card,.24),bar:mix(light,card,.52),track:mix(ink,bg,.09),seg:mix(ink,bg,.07),field:mix(ink,bg,.17),sub:mix(ink,bg,.05),foot:mix(light,bg,.42),nav:mix(light,card,.48)}}
let PAL=[],themeNow='';
function applyTheme(){const k=Object.hasOwn(THEMES,db.cfg.theme||'')?db.cfg.theme:'sage';if(k===themeNow)return;themeNow=k;const S=document.documentElement.style,v=themeVars(k),t=THEMES[k];
  for(const n in v)k==='sage'?S.removeProperty('--'+n):S.setProperty('--'+n,v[n]); // the default lives in style.css
  PAL=k==='sage'?['#64775D','#A9B49B','#C98773','#E2BBA9','#8A7F6C','#D2C6B0','#7F96A0','#B7A3B4']:[t.main,t.light,t.acc,mix(t.acc,t.card,.5),mix(t.ink,t.bg,.55),mix(t.ink,t.bg,.2),mix(t.main,t.acc,.5),mix(t.main,t.ink,.4)];
  document.querySelector('meta[name=theme-color]').content=t.bg}
