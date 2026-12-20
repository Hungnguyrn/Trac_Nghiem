/* Bộ hiển thị Markdown tự viết (mọi HTML thô đều bị escape) */
import {esc} from '../core/utils.js';

/* ---------- Markdown: bộ hiển thị tự viết, mọi HTML thô đều bị escape ---------- */
var MD_ICON={note:'ph-info',tip:'ph-lightbulb',important:'ph-star',warning:'ph-warning',caution:'ph-warning-octagon'};
var MD_LABEL={note:'Ghi chú',tip:'Mẹo',important:'Quan trọng',warning:'Cảnh báo',caution:'Nguy hiểm'};
var MD_KW='and|as|assert|async|await|bool|break|case|catch|char|class|const|continue|def|default|del|delete|do|double|elif|else|enum|except|export|extends|false|False|fi|finally|float|for|from|func|function|if|import|in|include|int|interface|is|lambda|let|long|new|None|not|null|NULL|or|pass|private|protected|public|raise|return|self|short|sizeof|static|struct|super|switch|then|this|throw|true|True|try|typedef|union|unsigned|var|void|while|with|yield|echo|done|esac|exit';
var MD_SQL='select|from|where|insert|into|values|update|set|delete|create|drop|alter|table|database|join|inner|left|right|outer|on|union|all|group|by|order|having|limit|and|or|not|null|like|in|is|as|distinct|exec|declare';
var MD_RE_STR=/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/.source;
var MD_RE_NUM=/\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b/.source;
var MD_C={block:/\/\*[\s\S]*?\*\//.source,hash:/#[^\n]*/.source,slash:/\/\/[^\n]*/.source,sql:/--[^\n]*/.source,html:/<!--[\s\S]*?-->/.source};
var MD_HASH=' py python sh bash shell zsh yaml yml rb ruby pl perl r ps1 powershell toml dockerfile makefile conf ini ';
var MD_SLASH=' c h cpp cc hpp c++ java js javascript jsx ts tsx typescript cs csharp go rust rs php swift kotlin kt scala json css dart solidity sol ';
function mdPlain(html){return String(html).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim()}
function mdSlug(text,used){
  var s=String(text).replace(/&(?:amp|lt|gt|quot|#39);/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'muc';
  var base='h-'+s,id=base,n=1;
  while(used[id]){n++;id=base+'-'+n}
  used[id]=1;return id;
}
function mdSafeUrl(u,img){
  u=String(u).trim();
  if(/^(https?:\/\/|mailto:|#)/i.test(u))return u;
  if(img&&/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+\/=]+$/i.test(u))return u;
  if(!/^[a-z][a-z0-9+.\-]*:/i.test(u))return u;
  return '';
}
/* Định dạng trong dòng: **đậm**, *nghiêng*, ~~gạch~~, ==nổi bật==, `mã`, [chữ](url), ![alt](url) */
export function mdInline(src){
  var tok=[];
  function put(h){tok.push(h);return '\u0003'+(tok.length-1)+'\u0003'}
  function emph(t){
    return t
      .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g,'<strong><em>$1</em></strong>')
      .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g,'<strong>$1</strong>')
      .replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g,'$1<strong>$2</strong>')
      .replace(/(^|[^*\w])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/g,'$1<em>$2</em>')
      .replace(/(^|[^\w])_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/g,'$1<em>$2</em>')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g,'<del>$1</del>')
      .replace(/==(?=\S)([\s\S]*?\S)==/g,'<mark>$1</mark>');
  }
  var s=String(src==null?'':src).replace(/[\u0000-\u0008]/g,'');
  s=s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g,function(m,a,c){return put('<code>'+esc(c.replace(/\n/g,' ').replace(/^ (.+) $/,'$1'))+'</code>')});
  s=s.replace(/\\([\\`*_{}\[\]()#+\-.!~=|<>])/g,function(m,c){return put(esc(c))});
  s=esc(s);
  s=s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,function(m,alt,u){var url=mdSafeUrl(u,true);return url?put('<img src="'+url+'" alt="'+alt+'" loading="lazy">'):m});
  s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,function(m,t,u){
    var url=mdSafeUrl(u);if(!url)return m;
    return put('<a href="'+url+'"'+(url.charAt(0)==='#'?'':' target="_blank" rel="noopener noreferrer"')+'>'+emph(t)+'</a>');
  });
  s=s.replace(/(^|[\s(>])(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)])/g,function(m,a,u){return a+put('<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+u+'</a>')});
  s=emph(s);
  while(/\u0003\d+\u0003/.test(s))s=s.replace(/\u0003(\d+)\u0003/g,function(m,i){return tok[+i]});
  return s;
}
/* Tô màu mã đơn sắc: chú thích mờ, chuỗi sáng vừa, từ khóa đậm */
function mdHighlight(code,lang){
  lang=String(lang||'').toLowerCase();
  if(!lang||/^(text|txt|plain|plaintext|output|log|console)$/.test(lang))return esc(code);
  var sql=/^(sql|mysql|psql|postgres|plsql)$/.test(lang),markup=/^(html|xml|svg)$/.test(lang);
  var cm=[MD_C.block];
  if(markup)cm=[MD_C.html];
  else if(sql)cm.push(MD_C.sql);
  else{
    if(MD_HASH.indexOf(' '+lang+' ')>=0||lang==='php')cm.push(MD_C.hash);
    if(MD_SLASH.indexOf(' '+lang+' ')>=0)cm.push(MD_C.slash);
  }
  var kw=markup?'':(sql?MD_SQL:MD_KW);
  var re=new RegExp('('+cm.join('|')+')|('+MD_RE_STR+')|('+(markup?'(?!)':MD_RE_NUM)+')'+(kw?'|(\\b(?:'+kw+')\\b)':''),sql?'gi':'g');
  var out='',last=0,m;
  while((m=re.exec(code))){
    if(!m[0]){re.lastIndex++;continue}
    if(m.index>last)out+=esc(code.slice(last,m.index));
    out+='<span class="tk-'+(m[1]?'c':m[2]?'s':m[3]?'n':'k')+'">'+esc(m[0])+'</span>';
    last=re.lastIndex;
  }
  return out+esc(code.slice(last));
}
function mdCode(code,lang){
  return '<figure class="md-code"><figcaption><span>'+(lang?esc(lang):'mã')+'</span><button type="button" class="md-copy" data-copy aria-label="Chép đoạn mã"><i class="ph ph-copy" aria-hidden="true"></i><span>Chép</span></button></figcaption><pre tabindex="0"><code>'+mdHighlight(code,lang)+'</code></pre></figure>';
}
/* Khối: tiêu đề, đoạn, danh sách (lồng nhau, việc cần làm), mã, trích dẫn, ghi chú [!NOTE], bảng, đường kẻ */
export function mdRender(src){
  var lines=String(src==null?'':src).replace(/\r\n?/g,'\n').split('\n');
  var used={},heads=[];
  var RE_FENCE=/^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
  var RE_H=/^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
  var RE_HR=/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
  var RE_LI=/^(\s*)([-*+]|\d{1,9}[.)])(\s+)(.*)$/;

  function isBlank(l){return !/\S/.test(l)}
  function indentOf(l){var n=0;for(var k=0;k<l.length;k++){var c=l.charAt(k);if(c===' ')n++;else if(c==='\t')n+=4-(n%4);else break}return n}
  function dedent(l,k){
    l=l.replace(/^\t+/,function(t){return new Array(t.length+1).join('    ')});
    return l.slice(Math.min(k,l.match(/^ */)[0].length));
  }
  function isSep(l){return l.indexOf('|')>=0&&/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l)}
  function isListStart(l,interrupt){
    var m=l.match(RE_LI);
    if(!m||RE_HR.test(l))return false;
    if(interrupt&&(!m[4].trim()||(/\d/.test(m[2].charAt(0))&&parseInt(m[2],10)!==1)))return false;
    return true;
  }
  function blockStart(ls,i){
    var l=ls[i];
    return RE_FENCE.test(l)||RE_H.test(l)||RE_HR.test(l)||/^ {0,3}>/.test(l)||isListStart(l,true)||(l.indexOf('|')>=0&&i+1<ls.length&&isSep(ls[i+1]));
  }
  function cells(l){
    l=l.trim();if(l.charAt(0)==='|')l=l.slice(1);
    var out=[],cur='';
    for(var k=0;k<l.length;k++){
      var c=l.charAt(k);
      if(c==='\\'&&l.charAt(k+1)==='|'){cur+='|';k++}
      else if(c==='|'){out.push(cur);cur=''}
      else cur+=c;
    }
    if(cur.trim()!==''||!out.length)out.push(cur);
    return out.map(function(x){return x.trim()});
  }
  function table(head,al,rows){
    function cell(tag,c,k){return '<'+tag+(al[k]?' style="text-align:'+al[k]+'"':'')+'>'+mdInline(c)+'</'+tag+'>'}
    return '<div class="md-table"><table><thead><tr>'+head.map(function(c,k){return cell('th',c,k)}).join('')+'</tr></thead><tbody>'+
      rows.map(function(r){var t='';for(var k=0;k<head.length;k++)t+=cell('td',r[k]||'',k);return '<tr>'+t+'</tr>'}).join('')+'</tbody></table></div>';
  }

  function list(ls,start){
    var first=ls[start].match(RE_LI),base=indentOf(ls[start]),ordered=/\d/.test(first[2].charAt(0));
    var num=ordered?parseInt(first[2],10):1,items=[],it=null,i=start,n=ls.length,loose=false;
    while(i<n){
      var l=ls[i];
      if(isBlank(l)){
        var j=i+1;while(j<n&&isBlank(ls[j]))j++;
        if(j>=n)break;
        var nl=ls[j],ni=indentOf(nl),nm=nl.match(RE_LI);
        if(ni>=base+2||(nm&&ni>=base&&!RE_HR.test(nl)&&/\d/.test(nm[2].charAt(0))===ordered)){
          loose=true;for(var k=i;k<j;k++)it.lines.push('');i=j;continue;
        }
        break;
      }
      var ind=indentOf(l),m=l.match(RE_LI);
      if(m&&!RE_HR.test(l)&&ind<base+2){
        if(ind<base||/\d/.test(m[2].charAt(0))!==ordered)break;
        it={ci:ind+m[2].length+Math.min(m[3].length,4),lines:[m[4]]};items.push(it);i++;continue;
      }
      if(ind>=base+2){it.lines.push(dedent(l,it.ci));i++;continue}
      if(blockStart(ls,i))break;
      it.lines.push(l.trim());i++;
    }
    var tag=ordered?'ol':'ul',html='<'+tag+(ordered&&num!==1?' start="'+num+'"':'')+'>';
    items.forEach(function(x){
      var body=x.lines.slice(),task=null,tm=body[0].match(/^\[( |x|X)\]\s+(.*)$/);
      if(tm){task=tm[1]!==' ';body[0]=tm[2]}
      var inner=blocks(body,!loose,true);
      if(task!==null)inner=inner.replace(/^(<p>)?/,function(m0){return (m0||'')+'<i class="ph '+(task?'ph-check-square':'ph-square')+' tk" aria-hidden="true"></i>'});
      html+='<li'+(task!==null?' class="task'+(task?' done':'')+'"':'')+'>'+inner+'</li>';
    });
    return {html:html+'</'+tag+'>',next:i};
  }

  function blocks(ls,tight,nested){
    var out=[],i=0,n=ls.length,m;
    while(i<n){
      var ln=ls[i];
      if(isBlank(ln)){i++;continue}
      if((m=ln.match(RE_FENCE))){
        var ch=m[1].charAt(0),len=m[1].length,lang=m[2],buf=[];
        var close=new RegExp('^ {0,3}'+ch+'{'+len+',}[ \\t]*$');
        i++;
        while(i<n&&!close.test(ls[i])){buf.push(ls[i]);i++}
        i++;out.push(mdCode(buf.join('\n'),lang));continue;
      }
      if((m=ln.match(RE_H))){
        var lv=m[1].length,h=mdInline(m[2]),id='';
        if(!nested){id=mdSlug(mdPlain(h),used);heads.push({lv:lv,id:id,t:mdPlain(h)})}
        out.push('<h'+lv+(id?' id="'+id+'"':'')+'>'+h+'</h'+lv+'>');i++;continue;
      }
      if(RE_HR.test(ln)){out.push('<hr>');i++;continue}
      if(/^ {0,3}>/.test(ln)){
        var q=[];
        while(i<n&&/^ {0,3}>/.test(ls[i])){q.push(ls[i].replace(/^ {0,3}> ?/,''));i++}
        var kind=null,cm=q[0].match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if(cm){kind=cm[1].toLowerCase();if(cm[2])q[0]=cm[2];else q.shift()}
        var inner=blocks(q,false,true);
        out.push(kind
          ?'<div class="callout '+kind+'"><div class="callout-t"><i class="ph '+MD_ICON[kind]+'" aria-hidden="true"></i>'+MD_LABEL[kind]+'</div>'+inner+'</div>'
          :'<blockquote>'+inner+'</blockquote>');
        continue;
      }
      if(ln.indexOf('|')>=0&&i+1<n&&isSep(ls[i+1])){
        var head=cells(ln),al=cells(ls[i+1]).map(function(c){var l=c.charAt(0)===':',r=c.charAt(c.length-1)===':';return l&&r?'center':(r?'right':(l?'left':''))});
        i+=2;var rows=[];
        while(i<n&&!isBlank(ls[i])&&ls[i].indexOf('|')>=0){rows.push(cells(ls[i]));i++}
        out.push(table(head,al,rows));continue;
      }
      if(isListStart(ln,false)){var res=list(ls,i);out.push(res.html);i=res.next;continue}
      var p=[ln.replace(/^\s+/,'')];i++;
      while(i<n&&!isBlank(ls[i])&&!blockStart(ls,i)){p.push(ls[i].replace(/^\s+/,''));i++}
      var txt=mdInline(p.join('\n').replace(/\\\n/g,'\n')).replace(/\n/g,'<br>');
      out.push(tight?txt:'<p>'+txt+'</p>');
    }
    return out.join('');
  }

  return {html:blocks(lines,false,false),heads:heads};
}
