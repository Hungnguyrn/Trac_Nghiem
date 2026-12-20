/* Bỏ dấu tiếng Việt, tìm trong tất cả tài liệu, tô sáng, thanh tìm kiếm */
import {ui} from '../core/modal.js';
import {$, esc} from '../core/utils.js';
import {nSwitch} from './folders.js';
import {N, NU, nFolderById, nTitle} from './state.js';

var FOLD_CACHE={};
function nFoldChar(c){
  var g=FOLD_CACHE[c];
  if(g===undefined){
    g=c==='đ'||c==='Đ'?'d':c.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    FOLD_CACHE[c]=g;
  }
  return g;
}
/* bỏ dấu + hạ chữ thường, giữ nguyên độ dài để vị trí trùng với văn bản gốc (văn bản đã ở dạng NFC) */
function nFold(s){
  s=String(s);
  var f=s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
  if(f.length===s.length)return f;
  var o='';
  for(var i=0;i<s.length;i++){var g=nFoldChar(s.charAt(i));o+=g.length===1?g:(g.charAt(0)||s.charAt(i))}
  return o;
}
/* bản đầy đủ cho văn bản trên trang: gộp khoảng trắng, bỏ dấu rời, và trả về bảng đổi vị trí về văn bản gốc */
function nFoldMap(s){
  var f=[],map=[],prevSp=true;
  for(var i=0;i<s.length;i++){
    var c=s.charAt(i);
    if(/\s/.test(c)){if(!prevSp){f.push(' ');map.push(i);prevSp=true}continue}
    var g=nFoldChar(c);
    if(!g)continue;
    for(var k=0;k<g.length;k++){f.push(g.charAt(k));map.push(i)}
    prevSp=false;
  }
  return {f:f.join(''),map:map};
}
function nQuery(q){
  var f=nFold(String(q==null?'':q).normalize('NFC').replace(/\s+/g,' ').trim());
  return {f:f,toks:f?f.split(' '):[]};
}
/* văn bản thuần của một tài liệu (bỏ ký hiệu Markdown) để tìm và lấy đoạn trích */
function nPlain(src){
  var t=String(src).normalize('NFC').replace(/\r\n?/g,'\n');
  t=t.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*$/gm,'')
    .replace(/^ {0,3}#{1,6}\s+/gm,'')
    .replace(/^ {0,3}>[ \t]?(\[!\w+\][ \t]*)?/gm,'')
    .replace(/^[ \t]*([-*+]|\d{1,9}[.)])[ \t]+(\[[ xX]\][ \t]+)?/gm,'')
    .replace(/^[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*$/gm,'')
    .replace(/!\[([^\]]*)\]\([^)\s]*\)/g,'$1')
    .replace(/\[([^\]]+)\]\([^)\s]*\)/g,'$1')
    .replace(/(\*\*\*|\*\*|~~|==|`+)/g,'')
    .replace(/\*/g,'')
    .replace(/(^|[^\w])_+|_+(?=[^\w]|$)/g,'$1')
    .replace(/\|/g,' ');
  return t.replace(/\s+/g,' ').trim();
}
function nIndexOf(d){
  var c=NU.idx[d.id];
  if(c&&c.text===d.text)return c;
  var plain=nPlain(d.text),title=nTitle(d).normalize('NFC');
  c={text:d.text,plain:plain,fold:nFold(plain),titleFold:nFold(title)};
  NU.idx[d.id]=c;return c;
}
/* tìm nhiều từ rời nhau: chỉ tính khi các từ xuất hiện gần nhau (trong vòng NEAR ký tự) */
var NEAR=240;
function nHasNear(arr,i,w){
  var lo=0,hi=arr.length-1;
  while(lo<=hi){var m=(lo+hi)>>1;if(arr[m]<i-w)lo=m+1;else if(arr[m]>i+w)hi=m-1;else return true}
  return false;
}
function nAll(hay,needle,max){
  var out=[],p=0,i;
  if(!needle)return out;
  while(out.length<max&&(i=hay.indexOf(needle,p))>=0){out.push(i);p=i+needle.length}
  return out;
}
/* ---------- Tìm trong tất cả tài liệu ---------- */
function nSnippet(ix,pos,len,needles){
  var T=ix.plain,s=Math.max(0,pos-60),e=Math.min(T.length,pos+len+110);
  while(s>0&&T.charAt(s-1)!==' '&&pos-s<90)s--;
  while(e<T.length&&T.charAt(e)!==' '&&e-pos-len<140)e++;
  var seg=T.slice(s,e),fold=ix.fold.slice(s,e),rs=[];
  needles.forEach(function(nd){nAll(fold,nd,50).forEach(function(i){rs.push([i,i+nd.length])})});
  rs.sort(function(a,b){return a[0]-b[0]});
  var html='',last=0;
  rs.forEach(function(r){
    if(r[0]<last)return;
    html+=esc(seg.slice(last,r[0]))+'<mark>'+esc(seg.slice(r[0],r[1]))+'</mark>';last=r[1];
  });
  html+=esc(seg.slice(last));
  return (s>0?'… ':'')+html+(e<T.length?' …':'');
}
function nSearchAll(q){
  var out=[];
  N.docs.forEach(function(d){
    var ix=nIndexOf(d),pos=nAll(ix.fold,q.f,400),mode='phrase',needle=q.f,needles=[q.f];
    if(!pos.length&&q.toks.length>1){
      var lists=q.toks.map(function(t){return nAll(ix.fold,t,2000)});
      if(lists.every(function(l){return l.length})){
        var bi=0;lists.forEach(function(l,i){if(l.length<lists[bi].length)bi=i});
        var anchor=q.toks[bi];
        pos=lists[bi].filter(function(p){return q.toks.every(function(t,i){return i===bi||nHasNear(lists[i],p,NEAR+anchor.length)})});
        if(pos.length){mode='words';needle=anchor;needles=q.toks}
      }
    }
    var inTitle=ix.titleFold.indexOf(q.f)>=0||(q.toks.length>1&&q.toks.every(function(t){return ix.titleFold.indexOf(t)>=0}));
    if(!pos.length&&!inTitle)return;
    var snips=[],lastPos=-1e9;
    for(var k=0;k<pos.length&&snips.length<3;k++){
      if(pos[k]-lastPos<160)continue;
      snips.push({html:nSnippet(ix,pos[k],needle.length,needles),ord:mode==='phrase'?k:0});lastPos=pos[k];
    }
    var f=nFolderById(d.folder);
    out.push({d:d,t:nTitle(d),folder:f?f.name:'Chưa phân loại',count:pos.length,inTitle:inTitle,snips:snips,
      score:(inTitle?20:0)+pos.length*(mode==='phrase'?2:1)});
  });
  out.sort(function(a,b){return b.score-a.score||a.t.localeCompare(b.t,'vi',{numeric:true,sensitivity:'base'})});
  return out;
}
function nFindShowResults(){
  var F=NU.find,box=$('#nResults');if(!box)return;
  var q=nQuery(F.q);
  if(q.f.length<2){F.found=null;box.innerHTML='<div class="md-sheet"><p class="hint">Nhập ít nhất 2 ký tự để tìm trong tất cả tài liệu.</p></div>';nFindCount();return}
  var res=nSearchAll(q);F.found=res.length;
  if(!res.length){
    box.innerHTML='<div class="md-sheet res-empty"><i class="ph ph-magnifying-glass" aria-hidden="true"></i><p><b>Không tìm thấy “'+esc(F.q.trim())+'” trong tài liệu nào.</b></p><p class="hint">Tìm không phân biệt hoa thường và dấu. Thử một từ khóa ngắn hơn, hoặc dùng “Tài liệu này” để tìm trong bài đang đọc.</p></div>';
    nFindCount();return;
  }
  var shown=res.slice(0,40);
  box.innerHTML='<div class="md-sheet"><p class="res-head">Tìm thấy <b>'+res.length+'</b> tài liệu cho “'+esc(F.q.trim())+'”'+(res.length>shown.length?' (hiện '+shown.length+' tài liệu đầu)':'')+'</p><ul class="res-list">'+
    shown.map(function(r){
      return '<li class="res"><button type="button" class="res-open" data-rdoc="'+r.d.id+'" data-rord="0"><i class="ph ph-file-text" aria-hidden="true"></i>'+
        '<span class="res-main"><span class="res-path">'+esc(r.folder)+'</span><span class="res-title">'+esc(r.t)+'</span></span>'+
        '<span class="res-n" title="'+(r.count?r.count+' vị trí':'Khớp tên tài liệu')+'">'+(r.count?r.count+(r.count>=400?'+':''):'tên')+'</span></button>'+
        r.snips.map(function(s){return '<button type="button" class="res-snip" data-rdoc="'+r.d.id+'" data-rord="'+s.ord+'">'+s.html+'</button>'}).join('')+'</li>';
    }).join('')+'</ul></div>';
  nFindCount();
}
/* ---------- Tô sáng trong tài liệu đang đọc ---------- */
function nFindCollect(root){
  var segs=[],full='',lastBlock=null,n;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
  while((n=w.nextNode())){
    var p=n.parentElement;
    if(!p||p.closest('.md-copy,figcaption,script,style'))continue;
    var b=p.closest('p,li,h1,h2,h3,h4,h5,h6,td,th,pre,blockquote,div,figure,tr')||root;
    if((lastBlock!==null&&b!==lastBlock)||(n.previousSibling&&n.previousSibling.nodeName==='BR'))full+=' ';
    lastBlock=b;
    segs.push({node:n,start:full.length,end:full.length+n.nodeValue.length});
    full+=n.nodeValue;
  }
  return {full:full,segs:segs};
}
function nFindMatches(full,q){
  var fm=nFoldMap(full),f=fm.f;
  function scan(needle){
    var r=[],p=0,i;
    while(needle&&(i=f.indexOf(needle,p))>=0){r.push(i);p=i+needle.length}
    return r;
  }
  function range(i,len){return [fm.map[i],fm.map[i+len-1]+1]}
  var ph=scan(q.f);
  if(ph.length)return ph.map(function(i){return range(i,q.f.length)});
  if(q.toks.length<2)return [];
  var lists=q.toks.map(scan);
  if(!lists.every(function(l){return l.length}))return [];
  var r=[];
  q.toks.forEach(function(t,k){
    lists[k].forEach(function(i){
      if(q.toks.every(function(u,j){return j===k||nHasNear(lists[j],i,NEAR+t.length)}))r.push(range(i,t.length));
    });
  });
  r.sort(function(a,b){return a[0]-b[0]});
  var out=[],end=-1;
  r.forEach(function(x){if(x[0]>=end){out.push(x);end=x[1]}});
  return out;
}
/* bọc từng đoạn khớp bằng <mark class="find-hit">, đi từ cuối về đầu để việc tách nút văn bản không làm lệch vị trí */
function nFindWrap(segs,ranges){
  var groups=[];
  for(var h=ranges.length-1;h>=0;h--){
    var s=ranges[h][0],e=ranges[h][1],els=[];
    for(var k=segs.length-1;k>=0;k--){
      var sg=segs[k];
      if(sg.end<=s)break;
      if(sg.start>=e)continue;
      var a=Math.max(s,sg.start)-sg.start,b=Math.min(e,sg.end)-sg.start,node=sg.node;
      if(b<node.nodeValue.length)node.splitText(b);
      var mid=a>0?node.splitText(a):node;
      var m=document.createElement('mark');m.className='find-hit';
      mid.parentNode.insertBefore(m,mid);m.appendChild(mid);
      els.unshift(m);
    }
    groups[h]=els;
  }
  return groups;
}
function nFindUnwrap(root){
  var parents=[];
  Array.prototype.forEach.call(root.querySelectorAll('mark.find-hit'),function(m){
    var p=m.parentNode;
    while(m.firstChild)p.insertBefore(m.firstChild,m);
    p.removeChild(m);
    if(parents.indexOf(p)<0)parents.push(p);
  });
  parents.forEach(function(p){p.normalize()});
}
function nFindApply(scroll){
  var F=NU.find,md=$('#md');
  if(!md||NU.edit)return;
  nFindUnwrap(md);
  F.groups=[];F.hits=0;
  var q=nQuery(F.q);
  if(F.view==='doc'&&q.f){
    var c=nFindCollect(md);
    F.groups=nFindWrap(c.segs,nFindMatches(c.full,q));
    F.hits=F.groups.length;
    if(F.jump!=null){F.hit=Math.min(F.jump,Math.max(0,F.hits-1));F.jump=null}
    else if(F.hit>=F.hits)F.hit=0;
  }
  nFindGo(F.hit,scroll);
}
function nFindGo(k,scroll){
  var F=NU.find,n=F.groups?F.groups.length:0;
  Array.prototype.forEach.call(document.querySelectorAll('mark.find-hit.cur'),function(m){m.classList.remove('cur')});
  if(n){
    k=((k%n)+n)%n;F.hit=k;
    F.groups[k].forEach(function(m){m.classList.add('cur')});
    if(scroll){
      var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      F.groups[k][0].scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});
    }
  }
  nFindCount();
}
function nFindStep(dir){var F=NU.find;if(F.view==='doc'&&F.hits)nFindGo(F.hit+dir,true)}
/* ---------- Thanh tìm kiếm ---------- */
export function nFindBarHTML(){
  var F=NU.find;
  function sc(k,label){return '<button type="button" data-fscope="'+k+'" aria-pressed="'+(F.scope===k)+'">'+label+'</button>'}
  return '<div class="find" id="nFind" role="search"><i class="ph ph-magnifying-glass" aria-hidden="true"></i>'+
    '<input type="search" id="nFindIn" placeholder="Tìm kiến thức…  (phím /)" aria-label="Tìm kiếm trong tài liệu" autocomplete="off" spellcheck="false">'+
    '<button type="button" class="find-back" id="nFindBack" hidden title="Quay lại danh sách kết quả"><i class="ph ph-arrow-left" aria-hidden="true"></i><span>Kết quả</span></button>'+
    '<span class="find-count" id="nFindCount" aria-live="polite"></span>'+
    '<button type="button" class="find-btn" id="nFindPrev" aria-label="Kết quả trước" title="Kết quả trước (Shift+Enter)"><i class="ph ph-caret-up" aria-hidden="true"></i></button>'+
    '<button type="button" class="find-btn" id="nFindNext" aria-label="Kết quả sau" title="Kết quả sau (Enter)"><i class="ph ph-caret-down" aria-hidden="true"></i></button>'+
    '<button type="button" class="find-btn" id="nFindClear" aria-label="Xóa tìm kiếm" title="Xóa (Esc)"><i class="ph ph-x" aria-hidden="true"></i></button></div>'+
    '<div class="find-scope" role="group" aria-label="Phạm vi tìm kiếm">'+sc('all','Tất cả tài liệu')+sc('doc','Tài liệu này')+'</div>';
}
/* Thanh điều hướng nổi: khi thanh tìm kiếm trôi ra khỏi màn hình (do cuộn tới kết quả), vẫn còn nút lên/xuống để đi tiếp */
export function nFindFloatHTML(){
  return '<div class="find-float" id="nFindFloat" role="group" aria-label="Điều hướng kết quả tìm kiếm" hidden>'+
    '<button type="button" class="ff-q" id="nFloatEdit" title="Về ô tìm kiếm"><i class="ph ph-magnifying-glass" aria-hidden="true"></i><span id="nFloatQ"></span></button>'+
    '<button type="button" class="ff-btn" id="nFloatPrev" aria-label="Kết quả trước" title="Kết quả trước (Shift+F3)"><i class="ph ph-caret-up" aria-hidden="true"></i></button>'+
    '<span class="ff-count" id="nFloatCount" aria-live="polite"></span>'+
    '<button type="button" class="ff-btn" id="nFloatNext" aria-label="Kết quả sau" title="Kết quả sau (F3)"><i class="ph ph-caret-down" aria-hidden="true"></i></button>'+
    '<button type="button" class="ff-btn" id="nFloatClose" aria-label="Đóng tìm kiếm" title="Đóng tìm kiếm"><i class="ph ph-x" aria-hidden="true"></i></button></div>';
}
function nFindFloatUpdate(){
  var el=$('#nFindFloat');if(!el)return;
  var F=NU.find,bar=$('#nFind'),show=false;
  if(F.view==='doc'&&F.q.trim()&&F.hits>0&&bar&&!NU.edit&&document.body.dataset.view==='notes'){
    var r=bar.getBoundingClientRect(),tb=$('#top'),top=tb?tb.getBoundingClientRect().bottom:0;
    show=r.bottom<=top+2||r.top>=window.innerHeight;
  }
  el.hidden=!show;
  if(show){
    var q=$('#nFloatQ'),c=$('#nFloatCount');
    if(q)q.textContent=F.q.trim();
    if(c)c.textContent=(F.hit+1)+'/'+F.hits;
  }
}
var nFloatRaf=0;
function nFindFloatSched(){if(nFloatRaf)return;nFloatRaf=requestAnimationFrame(function(){nFloatRaf=0;nFindFloatUpdate()})}
function nFindCount(){
  var F=NU.find,el=$('#nFindCount');if(!el)return;
  var has=F.q.trim().length>0,t='';
  if(has){
    if(F.view==='results')t=F.found==null?'':(F.found?F.found+' tài liệu':'Không có kết quả');
    else if(F.view==='doc')t=F.hits?((F.hit+1)+'/'+F.hits):'Không có kết quả';
  }
  el.textContent=t;
  var prev=$('#nFindPrev'),next=$('#nFindNext'),back=$('#nFindBack'),clr=$('#nFindClear');
  if(prev)prev.disabled=!(F.view==='doc'&&F.hits>1);
  if(next)next.disabled=!(F.view==='doc'&&F.hits>1);
  if(back)back.hidden=!(has&&F.view==='doc'&&F.scope==='all');
  if(clr)clr.hidden=!has;
  nFindFloatUpdate();
}
function nFindRefresh(scroll){
  var F=NU.find,read=$('#nread');if(!read)return;
  if(!F.q.trim())F.view='';
  read.dataset.find=F.view;
  Array.prototype.forEach.call(read.querySelectorAll('[data-fscope]'),function(b){b.setAttribute('aria-pressed',String(b.dataset.fscope===F.scope))});
  if(F.view==='results')nFindShowResults();
  nFindApply(!!scroll&&F.view==='doc');
}
function nFindSet(value){
  var F=NU.find;F.q=value;F.hit=0;F.jump=null;
  F.view=F.q.trim()?(F.scope==='all'?'results':'doc'):'';
  nFindRefresh(true);
}
export function nFindOpen(id,ord){
  var F=NU.find;F.view='doc';F.jump=ord||0;F.hit=ord||0;
  if(id===N.cur){nFindRefresh(true);return}
  nSwitch(id);
}
export function nFindInit(){
  var inp=$('#nFindIn');if(!inp)return;
  var F=NU.find;
  inp.value=F.q;
  inp.oninput=function(){clearTimeout(NU.findT);NU.findT=setTimeout(function(){NU.findT=0;nFindSet(inp.value)},120)};
  function flush(){if(NU.findT){clearTimeout(NU.findT);NU.findT=0;nFindSet(inp.value)}}
  inp.onkeydown=function(e){
    if(e.key==='Enter'){
      e.preventDefault();flush();
      if(F.view==='results'){var first=$('#nResults [data-rdoc]');if(first)nFindOpen(first.dataset.rdoc,+first.dataset.rord||0)}
      else if(F.view==='doc')nFindStep(e.shiftKey?-1:1);
    }else if(e.key==='Escape'){
      if(inp.value||F.q){clearTimeout(NU.findT);NU.findT=0;inp.value='';nFindSet('')}else inp.blur();
    }else if(e.key==='ArrowDown'&&F.view==='results'){
      var f=$('#nResults [data-rdoc]');if(f){e.preventDefault();f.focus()}
    }
  };
  $('#nFindPrev').onclick=function(){nFindStep(-1)};
  $('#nFindNext').onclick=function(){nFindStep(1)};
  $('#nFindClear').onclick=function(){inp.value='';nFindSet('');inp.focus()};
  if($('#nFloatNext')){
    $('#nFloatPrev').onclick=function(){nFindStep(-1)};
    $('#nFloatNext').onclick=function(){nFindStep(1)};
    $('#nFloatClose').onclick=function(){inp.value='';nFindSet('')};
    $('#nFloatEdit').onclick=function(){window.scrollTo({top:0,behavior:'smooth'});setTimeout(function(){inp.focus();inp.select()},300)};
  }
  $('#nFindBack').onclick=function(){F.view='results';F.jump=null;nFindRefresh(false);window.scrollTo(0,0)};
  Array.prototype.forEach.call(document.querySelectorAll('[data-fscope]'),function(b){
    b.onclick=function(){
      F.scope=b.dataset.fscope;F.hit=0;F.jump=null;
      F.view=F.q.trim()?(F.scope==='all'?'results':'doc'):'';
      nFindRefresh(true);
    };
  });
  if(!F.q.trim())F.view='';
  nFindRefresh(F.view==='doc');
  nFindCount();
}
export function initSearch(){
window.addEventListener('scroll',nFindFloatSched,{passive:true});
window.addEventListener('resize',nFindFloatSched);
document.addEventListener('keydown',function(e){
  if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey)return;
  if(document.body.dataset.view!=='notes'||NU.edit||ui.modal)return;
  var tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT')return;
  var inp=$('#nFindIn');if(inp){e.preventDefault();inp.focus();inp.select()}
});
document.addEventListener('keydown',function(e){
  if(e.key!=='F3'||e.ctrlKey||e.metaKey||e.altKey)return;
  var F=NU.find;
  if(document.body.dataset.view!=='notes'||NU.edit||ui.modal||F.view!=='doc'||!F.hits)return;
  e.preventDefault();nFindStep(e.shiftKey?-1:1);
});
}
