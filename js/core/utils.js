/* Hàm tiện ích dùng chung: $, esc, shuffle, fmt, hashText, chunkArray */

export function $(s,r){return (r||document).querySelector(s)}
export function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
export function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
export function fmt(ms){ms=Math.max(0,Math.round(ms/1000));var h=Math.floor(ms/3600),m=Math.floor(ms%3600/60),s=ms%60,p=function(n){return (n<10?'0':'')+n};return (h?h+':':'')+p(m)+':'+p(s)}
export function hashText(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
/* ---------- phiên làm bài và chia phần 50 câu ---------- */
export function chunkArray(array,size){var chunks=[];for(var i=0;i<array.length;i+=size)chunks.push(array.slice(i,i+size));return chunks}
