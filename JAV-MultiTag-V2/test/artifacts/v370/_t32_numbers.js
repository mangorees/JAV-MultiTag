'use strict';
const fs=require('fs'),path=require('path');
const f='D:\\Software development\\Tampermonkey Userscript\\JAV-MultiTag-V2\\test\\src\\JAV-MultiTag-V2.user.js';
const s=fs.readFileSync(f,'utf8');
function L(h){h=h.replace('#','');const c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];}
function ratio(h){const a=L(h),w=L('ffffff');return ((w+0.05)/(a+0.05)).toFixed(2);}
console.log('=== 对比度 vs 白 ===');
for(const h of ['#6b6b6b','#8a919c','#888888','#8c8c8c','#d1d5db'])console.log(h+'='+ratio(h)+':1');
console.log('=== 312 原9色（改前值）vs 白 ===');
for(const h of ['#85d0a3','#64bb69','#c97b3c','#5d87c2','#d25a88','#7f7f7f','#5a7bd2','#3c8b6a','#b5651d'])console.log(h+'='+ratio(h)+':1');
console.log('=== 当前源码 menu-btn 背景色值（去重复）===');
const bgs=[...s.matchAll(/background-color:(#[0-9a-fA-F]{6})/g)].map(m=>m[1]);
const uniq=[...new Set(bgs)];
console.log('menu/background 不同色值数='+uniq.length+' :: '+uniq.join(','));
console.log('=== 可见 ** 统计（去注释/style）===');
const lines=s.split(/\r?\n/);
let tmpl='',inT=false;
const noC=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/\/\*[\s\S]*?\*\//g,'');
console.log('全文件**(去HTML注释/style/js注释)='+((noC.match(/\*\*/g)||[]).length));
console.log('=== 组标题字数（>24 去emoji+空白）===');
const byLine=lines.filter(l=>l.includes('jv-group-title'));
console.log('组标题行数='+byLine.length);
console.log('=== 13项组/重排序组局部 ===');
for(let i=21100;i<21125;i++){if(lines[i]&&lines[i].includes('jv-group-title'))console.log((i+1)+': '+lines[i].trim().slice(0,200));}
