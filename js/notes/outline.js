/* Dựng cây nút cho sơ đồ tư duy từ Markdown */
import {esc} from '../core/utils.js';
import {mdInline, mdRender} from './markdown.js';

/* ---------- Cây sơ đồ tư duy: tự dựng từ tiêu đề và danh sách (không cần markmap-lib) ----------
   - Tiêu đề lồng theo cấp; nhảy cấp vẫn gắn vào tiêu đề nông hơn gần nhất.
   - Gạch đầu dòng luôn thành nút con của tiêu đề đứng trước nó, kể cả khi bên dưới còn tiêu đề con.
   - Bảng và khối mã thành một nút riêng; đoạn văn, trích dẫn và khung ghi chú không đưa lên sơ đồ.
   - Mọi chữ đều đi qua mdInline nên HTML thô bị escape. */
export function mdOutline(src,title){
  var lines=String(src==null?'':src).replace(/\r\n?/g,'\n').split('\n'),n=lines.length,i=0;
  var RE_FENCE=/^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
  var RE_H=/^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
  var RE_HR=/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
  var RE_LI=/^(\s*)([-*+]|\d{1,9}[.)])(\s+)(.*)$/;
  var rootV={raw:'',children:[]},hs=[{lv:0,node:rootV}];

  function blank(l){return !/\S/.test(l)}
  function ind(l){var k=0;for(var x=0;x<l.length;x++){var c=l.charAt(x);if(c===' ')k++;else if(c==='\t')k+=4-(k%4);else break}return k}
  function isLi(l){return RE_LI.test(l)&&!RE_HR.test(l)}
  function isSep(l){return l.indexOf('|')>=0&&/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l)}
  function startsBlock(j){
    var l=lines[j],m;
    if(RE_FENCE.test(l)||RE_H.test(l)||RE_HR.test(l)||/^ {0,3}>/.test(l))return true;
    if((m=l.match(RE_LI))&&!RE_HR.test(l)&&m[4].trim()&&!(/\d/.test(m[2].charAt(0))&&parseInt(m[2],10)!==1))return true;
    return l.indexOf('|')>=0&&j+1<n&&isSep(lines[j+1]);
  }
  function cur(){return hs[hs.length-1].node}
  function fence(idx,m,lead){
    var ch=m[1].charAt(0),len=m[1].length,buf=[],j=idx+1,close=new RegExp('^'+lead+ch+'{'+len+',}[ \\t]*$'),strip=new RegExp('^ {0,'+ind(lines[idx])+'}');
    while(j<n&&!close.test(lines[j])){buf.push(lines[j].replace(strip,''));j++}
    return {code:buf.join('\n'),next:j+1};
  }
  function codeNode(code){return code.trim()?{html:'<pre><code>'+esc(code)+'</code></pre>',children:[]}:null}

  function readList(start){
    var j=start,stack=[],last=null,afterBlank=false;
    while(j<n){
      var l=lines[j];
      if(blank(l)){
        var k=j+1;while(k<n&&blank(lines[k]))k++;
        if(k>=n)break;
        if(isLi(lines[k])||ind(lines[k])>=2){j=k;afterBlank=true;continue}
        break;
      }
      var m=l.match(RE_LI),indent=ind(l),tl=l.replace(/^\s+/,'');
      if(m&&!RE_HR.test(l)){
        while(stack.length&&stack[stack.length-1].indent>=indent)stack.pop();
        var parent=stack.length?stack[stack.length-1].node:cur();
        var body=m[4],pre='',tm=body.match(/^\[( |x|X)\]\s+(.*)$/);
        if(tm){pre=tm[1]===' '?'\u2610 ':'\u2611 ';body=tm[2]}
        else if(/\d/.test(m[2].charAt(0)))pre=m[2]+' ';
        last={raw:body,pre:pre,children:[]};
        parent.children.push(last);stack.push({indent:indent,node:last});
        afterBlank=false;j++;continue;
      }
      var fm=last&&indent>=2?tl.match(RE_FENCE):null;
      if(fm){
        var f=fence(j,fm,' *'),cn=codeNode(f.code);
        if(cn)last.children.push(cn);
        afterBlank=false;j=f.next;continue;
      }
      if(indent>=2||(!afterBlank&&last&&!startsBlock(j))){
        if(last&&!afterBlank)last.raw+='\n'+tl;
        afterBlank=false;j++;continue;
      }
      break;
    }
    return j;
  }

  /* phần đầu file kiểu --- YAML --- không thuộc nội dung */
  if(n&&lines[0].trim()==='---'){
    for(var e=1;e<Math.min(n,40);e++){if(lines[e].trim()==='---'){i=e+1;break}}
  }
  while(i<n){
    var ln=lines[i],m;
    if(blank(ln)){i++;continue}
    if((m=ln.match(RE_FENCE))){
      var fr=fence(i,m,' {0,3}'),cn=codeNode(fr.code);
      if(cn)cur().children.push(cn);
      i=fr.next;continue;
    }
    if((m=ln.match(RE_H))){
      var lv=m[1].length;
      while(hs.length>1&&hs[hs.length-1].lv>=lv)hs.pop();
      var hn={raw:m[2],h:lv,children:[]};
      cur().children.push(hn);hs.push({lv:lv,node:hn});i++;continue;
    }
    if(RE_HR.test(ln)){i++;continue}
    if(/^ {0,3}>/.test(ln)){while(i<n&&/^ {0,3}>/.test(lines[i]))i++;continue}
    if(ln.indexOf('|')>=0&&i+1<n&&isSep(lines[i+1])){
      var t=[ln,lines[i+1]];i+=2;
      while(i<n&&!blank(lines[i])&&lines[i].indexOf('|')>=0){t.push(lines[i]);i++}
      cur().children.push({html:mdRender(t.join('\n')).html,children:[]});continue;
    }
    if(isLi(ln)){i=readList(i);continue}
    i++;while(i<n&&!blank(lines[i])&&!startsBlock(i))i++;
  }

  function fin(nd){
    var c=nd.html!=null?nd.html:(nd.pre?esc(nd.pre):'')+mdInline(nd.raw||'').replace(/\n/g,'<br>');
    return {content:c,children:nd.children.map(function(x){return fin(x)})};
  }
  var kids=rootV.children;
  if(!kids.length)return null;
  if(kids.length===1&&kids[0].h===1)return fin(kids[0]);
  return {content:esc(title||'Sơ đồ tư duy'),children:kids.map(function(x){return fin(x)})};
}
