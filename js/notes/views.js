/* Màn hình Ôn lý thuyết: cây thư mục, mục lục, trình đọc/soạn, cuộn */
import {ui} from '../core/modal.js';
import {bindSwitch, modeSwitch} from '../core/router.js';
import {bindThemeSwitch, themeSwitchHTML} from '../core/theme.js';
import {$, esc} from '../core/utils.js';
import {nBind} from './actions.js';
import {mdRender} from './markdown.js';
import {nRenderMap} from './mindmap.js';
import {nFindBarHTML, nFindFloatHTML, nFindInit} from './search.js';
import {N, NU, nActive, nCur, nFolderById, nPosSave, nSave, nStatus, nTitle} from './state.js';
import {quizState} from '../quiz/state.js';
import {stopTimer} from '../quiz/views/test.js';

/* ---------- Danh sách tài liệu theo thư mục ---------- */
function nDocRow(d,t){
  var on=d.id===N.cur,drag=N.folders.length>0;
  return '<div class="doc'+(on?' on':'')+'" role="listitem" data-docid="'+d.id+'"'+(drag?' draggable="true"':'')+'><button type="button" class="doc-open" data-doc="'+d.id+'"'+(on?' aria-current="true"':'')+'><i class="ph ph-file-text" aria-hidden="true"></i><span>'+esc(t)+'</span></button>'+
    '<button type="button" class="doc-mv" data-move="'+d.id+'" title="Chuyển vào thư mục" aria-label="Chuyển tài liệu '+esc(t)+' vào thư mục"><i class="ph ph-folder-simple" aria-hidden="true"></i></button>'+
    '<button type="button" class="doc-del" data-del="'+d.id+'" title="Xóa tài liệu" aria-label="Xóa tài liệu '+esc(t)+'"><i class="ph ph-trash" aria-hidden="true"></i></button></div>';
}
function nFolderHTML(f,title,rows,open,active){
  var fid=f?f.id:'';
  return '<section class="fld'+(open?' open':'')+(active?' on':'')+'" data-fid="'+fid+'">'+
    '<div class="fld-h"><button type="button" class="fld-toggle" data-ftoggle="'+fid+'" aria-expanded="'+open+'"><i class="ph ph-caret-right caret" aria-hidden="true"></i><i class="ph '+(open?'ph-folder-open':'ph-folder')+'" aria-hidden="true"></i><span class="fld-name">'+esc(title)+'</span><span class="fld-n">'+rows.length+'</span></button>'+
    (f?'<button type="button" class="fld-menu" data-fmenu="'+fid+'" title="Tùy chọn thư mục" aria-label="Tùy chọn thư mục '+esc(title)+'"><i class="ph ph-dots-three" aria-hidden="true"></i></button>':'')+'</div>'+
    '<div class="fld-body" role="list">'+(rows.length?rows.join(''):'<p class="hint fld-empty">Thư mục trống.</p>')+'</div></section>';
}
function nTreeHTML(){
  var groups={},none=[];
  N.docs.forEach(function(d){
    var item={d:d,t:nTitle(d)};
    if(nFolderById(d.folder))(groups[d.folder]=groups[d.folder]||[]).push(item);else none.push(item);
  });
  function rows(a){
    return a.sort(function(x,y){return x.t.localeCompare(y.t,'vi',{numeric:true,sensitivity:'base'})}).map(function(i){return nDocRow(i.d,i.t)});
  }
  if(!N.folders.length){
    return none.length?'<div class="doclist" role="list">'+rows(none).join('')+'</div>':'<p class="hint">Chưa có tài liệu nào.</p>';
  }
  var act=nActive(),h='';
  N.folders.forEach(function(f){h+=nFolderHTML(f,f.name,rows(groups[f.id]||[]),f.open!==false,act===f.id)});
  if(none.length)h+=nFolderHTML(null,'Chưa phân loại',rows(none),N.noneOpen!==false,act===null);
  return '<div class="foldertree">'+h+'</div>';
}
export function nDrawSide(){
  var old=$('#side .doctree'),st=old?old.scrollTop:0;
  var act=nActive(),af=nFolderById(act);
  $('#side').innerHTML='<div class="side-h"><strong>Tài liệu</strong><button class="btn x" id="closeNav">Đóng</button></div>'+
    '<div class="doctree">'+nTreeHTML()+'</div>'+
    '<div class="doc-actions"><button class="btn" id="nOpen"><i class="ph ph-file-arrow-up" aria-hidden="true"></i> Mở file .md</button><button class="btn" id="nNew"><i class="ph ph-note-pencil" aria-hidden="true"></i> Ghi chú mới</button>'+
      '<button class="btn" id="nFolderNew"><i class="ph ph-folder-plus" aria-hidden="true"></i> Thư mục mới</button><button class="btn" id="nOpenDir" title="Chọn cả một thư mục trên máy, mỗi thư mục con thành một thư mục môn học"><i class="ph ph-folder-open" aria-hidden="true"></i> Mở thư mục</button></div>'+
    (N.folders.length?'<p class="target-hint">Thêm vào: <b>'+esc(af?af.name:'Chưa phân loại')+'</b></p>':'')+
    '<div class="toc-h">Mục lục</div><nav class="toc" id="toc" aria-label="Mục lục">'+nTocHTML()+'</nav>';
  var nu=$('#side .doctree');if(nu)nu.scrollTop=st;
}
function nOnScroll(){
  if(document.body.dataset.view!=='notes'||NU.raf||NU.suppressSpy)return;
  /* Theo dõi mục lục cả khi đọc và khi xem trước trong chế độ soạn.
     Không đọc vị trí của bản xem trước khi nó đang bị ẩn ở tab Viết/Mind map. */
  var ned=$('#ned');
  if(NU.edit&&(!ned||ned.dataset.pane!=='preview'))return;
  NU.raf=requestAnimationFrame(function(){
    NU.raf=0;
    var max=document.documentElement.scrollHeight-window.innerHeight,p=max>0?Math.min(1,Math.max(0,window.scrollY/max)):0;
    var bar=$('#nbar'),tx=$('#npct');
    if(bar)bar.style.width=(p*100)+'%';
    if(tx)tx.textContent='Đã đọc '+Math.round(p*100)+'%';
    var top=$('#top'),marker=top?top.getBoundingClientRect().bottom+12:110,cur=null;
    NU.heads.forEach(function(h){var el=document.getElementById(h.id);if(el&&el.getBoundingClientRect().top<=marker)cur=h.id});
    if(!cur&&NU.heads.length){
      for(var i=0;i<NU.heads.length;i++){
        var first=document.getElementById(NU.heads[i].id);
        if(first&&first.getBoundingClientRect().bottom>marker){cur=NU.heads[i].id;break;}
      }
    }
    nSetTocActive(cur);
    if(!NU.edit){clearTimeout(NU.posT);NU.posT=setTimeout(nPosSave,350)}
  });
}
export function nSetTocActive(id){
  Array.prototype.forEach.call(document.querySelectorAll('#toc a'),function(a){a.classList.toggle('on',!!id&&a.dataset.h===id)});
}
/* ---------- màn hình ---------- */
export function showNotes(){
  stopTimer();ui.modal=false;document.body.dataset.view='notes';document.body.classList.remove('nav-open');
  $('#top').hidden=false;$('#view').className='notes-view';
  $('#view').innerHTML='<div class="notes"><aside class="side" id="side" aria-label="Tài liệu và mục lục"></aside><section class="nmain" id="nmain"></section></div>'+
    '<input type="file" id="nFile" accept=".md,.markdown,.txt,text/markdown,text/plain" multiple hidden>'+
    '<input type="file" id="nDir" webkitdirectory directory multiple hidden>';
  nDrawTop();nDrawMain();nDrawSide();nBind();
  var d=nCur(),y=d&&!NU.edit?(NU.pos[d.id]||0):0;
  try{window.scrollTo({top:y,left:0,behavior:'instant'})}catch(e){window.scrollTo(0,y)}
  nOnScroll();
  nFindInit();
}
function nDrawTop(){
  var d=nCur();
  $('#top').innerHTML='<div class="top-in">'+modeSwitch('notes')+
    '<button class="brand" id="nBrand" title="Về đầu trang">'+esc(d?nTitle(d):'Ôn lý thuyết')+'</button>'+
    '<div class="prog">'+(NU.edit?'':'<div class="bar"><i id="nbar"></i></div><span id="npct"></span>')+'</div>'+
    themeSwitchHTML()+
    (d?'<button class="btn" id="nEdit" aria-pressed="'+NU.edit+'" title="'+(NU.edit?'Quay lại đọc':'Soạn hoặc dán nội dung')+'"><i class="ph '+(NU.edit?'ph-eye':'ph-pencil-simple')+'" aria-hidden="true"></i><span class="lbl">'+(NU.edit?'Đọc':'Soạn')+'</span></button>':'')+
    '<button class="btn navtoggle" id="navt"><i class="ph ph-list" aria-hidden="true"></i><span class="lbl">Mục lục</span></button></div>';
  $('#nBrand').onclick=function(){window.scrollTo({top:0,behavior:'smooth'})};
  if($('#nEdit'))$('#nEdit').onclick=function(){nPosSave();NU.edit=!NU.edit;showNotes()};
  $('#navt').onclick=function(){document.body.classList.add('nav-open')};
  bindSwitch();bindThemeSwitch($('#top'));
}
function nTocHTML(){
  var hs=NU.heads;
  if(!hs.length)return '<p class="hint">Chưa có tiêu đề. Bắt đầu dòng bằng # để tạo mục lục.</p>';
  var min=Math.min.apply(null,hs.map(function(h){return h.lv}));
  return hs.map(function(h){return '<a href="#'+h.id+'" data-h="'+h.id+'" class="l'+Math.min(4,h.lv-min+1)+'">'+h.t+'</a>'}).join('');
}
function nCta(){
  var info=quizState.data.length?('Bộ đề đang mở: '+esc(quizState.title)+' ('+quizState.data.length+' câu).'):'Bạn sẽ chọn file bộ câu hỏi ở bước tiếp theo.';
  return '<section class="panel md-end"><div><h2>Ôn xong phần này?</h2><p class="hint">'+info+'</p></div><button class="btn primary" id="toQuiz"><i class="ph ph-list-checks" aria-hidden="true"></i> Làm trắc nghiệm</button></section>';
}
function nMapControls(){
  return '<div class="ned-map-controls" role="toolbar" aria-label="Điều khiển sơ đồ tư duy">'+
    '<button type="button" data-map-action="zoom-out" title="Thu nhỏ (−)" aria-label="Thu nhỏ"><i class="ph ph-minus" aria-hidden="true"></i></button>'+
    '<input type="range" min="30" max="400" step="10" value="100" data-map-zoom aria-label="Mức thu phóng" title="Kéo sang trái để thu nhỏ, sang phải để phóng to">'+
    '<button type="button" data-map-action="zoom-in" title="Phóng to (+)" aria-label="Phóng to"><i class="ph ph-plus" aria-hidden="true"></i></button>'+
    '<span class="ned-map-zoom-value" data-map-zoom-value>100%</span>'+
    '<button type="button" data-map-action="fit" title="Vừa sơ đồ vào khung (0)" aria-label="Vừa sơ đồ vào khung"><i class="ph ph-arrows-out" aria-hidden="true"></i></button></div>';
}
function nDrawMain(){
  var d=nCur(),el=$('#nmain');
  if(!d){
    NU.heads=[];
    el.innerHTML='<section class="panel md-empty"><i class="ph ph-book-open-text" aria-hidden="true"></i><h2>Chưa có tài liệu ôn lý thuyết</h2>'+
      '<p>Mở file .md để đọc, hoặc viết hay dán nội dung vào một ghi chú mới. Tài liệu được lưu trong trình duyệt này nên lần sau mở lại vẫn còn.</p>'+
      '<div class="row"><button class="btn primary" id="eOpen">Mở file .md</button><button class="btn" id="eNew">Viết ghi chú mới</button><button class="btn" id="eSample">Xem bản mẫu</button></div></section>';
    return;
  }
  if(NU.edit){
    var fm=[['bold','ph-text-b','In đậm'],['italic','ph-text-italic','In nghiêng'],['mark','ph-highlighter','Đánh dấu nổi bật'],['code','ph-code','Mã nội dòng'],['block','ph-code-block','Khối mã'],['h','ph-text-h','Tiêu đề'],['ul','ph-list-bullets','Danh sách'],['quote','ph-quotes','Trích dẫn']];
    el.innerHTML='<div class="ned" id="ned" data-pane="write">'+
      '<div class="ned-bar" role="toolbar" aria-label="Định dạng">'+fm.map(function(f){return '<button type="button" class="btn ico" data-fmt="'+f[0]+'" title="'+f[2]+'" aria-label="'+f[2]+'"><i class="ph '+f[1]+'" aria-hidden="true"></i></button>'}).join('')+
        '<span class="sp"></span><span class="hint" id="nSaved" role="status"></span><button type="button" class="btn" id="nDl"><i class="ph ph-download-simple" aria-hidden="true"></i><span class="lbl">Tải .md</span></button></div>'+
      '<div class="modeswitch ned-tabs" role="tablist" aria-label="Khung soạn"><button type="button" role="tab" data-pane="write" aria-selected="true"><i class="ph ph-pencil-simple" aria-hidden="true"></i><span>Viết</span></button><button type="button" role="tab" data-pane="preview" aria-selected="false"><i class="ph ph-eye" aria-hidden="true"></i><span>Xem trước</span></button><button type="button" role="tab" data-pane="map" aria-selected="false"><i class="ph ph-graph" aria-hidden="true"></i><span>Mind map</span></button></div>'+
      '<div class="ned-pane ned-write"><textarea id="nText" spellcheck="false" autocapitalize="off" aria-label="Nội dung Markdown" placeholder="Gõ hoặc dán nội dung Markdown vào đây…"></textarea></div>'+
      '<div class="ned-pane ned-preview"><div class="md-sheet"><article class="md" id="md"></article></div></div>'+
      '<div class="ned-map-area"><div class="ned-map" id="nMapWrap" tabindex="0" aria-label="Sơ đồ tư duy. Bấm vào sơ đồ rồi dùng phím mũi tên để di chuyển; dấu cộng/trừ để zoom; phím 0 để vừa khung">'+nMapControls()+'<svg id="nMap" role="img" aria-label="Sơ đồ tư duy tạo từ Markdown"></svg></div><div class="ned-map-hint">Bấm vào sơ đồ để chọn · ← ↑ → ↓ di chuyển · + / − thu phóng · 0 vừa khung</div></div>'+nCta()+'</div></div>';
    var ta=$('#nText');ta.value=d.text;nPreview();
    ta.oninput=function(){
      d.text=ta.value;nStatus('Đang lưu…');if($('#ned')&&$('#ned').dataset.pane==='map')nRenderMap();clearTimeout(NU.editT);
      NU.editT=setTimeout(function(){NU.editT=0;nPreview();nDrawSide();var b=$('#nBrand');if(b)b.textContent=nTitle(d);nSave()},300);
    };
    return;
  }
  var r=mdRender(d.text);
  NU.heads=r.heads.filter(function(h){return h.lv<=4});
  el.innerHTML='<div class="nread" id="nread" data-pane="read">'+
    '<div class="nread-head"><div class="modeswitch nread-tabs" role="tablist" aria-label="Chế độ xem tài liệu">'+
      '<button type="button" role="tab" data-readpane="read" aria-selected="true"><i class="ph ph-book-open-text" aria-hidden="true"></i><span>Đọc</span></button>'+
      '<button type="button" role="tab" data-readpane="map" aria-selected="false"><i class="ph ph-graph" aria-hidden="true"></i><span>Mind map</span></button></div>'+nFindBarHTML()+'</div>'+
    '<div class="nread-results" id="nResults"></div>'+nFindFloatHTML()+
    '<div class="nread-content"><div class="md-sheet"><article class="md" id="md">'+(r.html||'<p class="hint">Tài liệu đang trống. Bấm Soạn để viết nội dung.</p>')+'</article></div></div>'+
    '<div class="nread-map-area"><div class="ned-map nread-map" id="nReadMapWrap" tabindex="0" aria-label="Sơ đồ tư duy. Bấm vào sơ đồ rồi dùng phím mũi tên để di chuyển; dấu cộng/trừ để zoom; phím 0 để vừa khung">'+nMapControls()+'<svg id="nReadMap" role="img" aria-label="Sơ đồ tư duy tạo từ Markdown"></svg></div><div class="ned-map-hint">Bấm vào sơ đồ để chọn · ← ↑ → ↓ di chuyển · + / − thu phóng · 0 vừa khung</div></div>'+nCta()+'</div>';
}
export function nPreview(){
  var d=nCur(),el=$('#md');if(!d||!el)return;
  var r=mdRender(d.text);
  el.innerHTML=r.html||'<p class="hint">Phần xem trước sẽ hiện ở đây khi bạn gõ.</p>';
  NU.heads=r.heads.filter(function(h){return h.lv<=4});
}
export function nPane(p){
  var ned=$('#ned');if(!ned)return;ned.dataset.pane=p;
  Array.prototype.forEach.call(ned.querySelectorAll('[data-pane]'),function(b){b.setAttribute('aria-selected',String(b.dataset.pane===p))});
  if(p==='map')nRenderMap('#nMap','#nMapWrap');
}
export function nReadPane(p){
  var read=$('#nread');if(!read)return;read.dataset.pane=p;
  Array.prototype.forEach.call(read.querySelectorAll('[data-readpane]'),function(b){b.setAttribute('aria-selected',String(b.dataset.readpane===p))});
  if(p==='map')nRenderMap('#nReadMap','#nReadMapWrap');
}
export function initNotes(){
window.addEventListener('scroll',nOnScroll,{passive:true});
window.addEventListener('pagehide',function(){if(NU.editT){clearTimeout(NU.editT);NU.editT=0;nSave()}});
}
