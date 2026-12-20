/* Thao tác trên ghi chú: gắn nút bấm, tải xuống, sao chép, định dạng Markdown */
import {closeModal, openModal} from '../core/modal.js';
import {showNotes, showStart} from '../core/router.js';
import {$, esc} from '../core/utils.js';
import {nDragBind, nFolderMenu, nFolderNew, nImport, nMoveDoc, nNew, nSwitch} from './folders.js';
import {nMapAct, nMapBind} from './mindmap.js';
import {MD_SAMPLE, MD_SAMPLE_NAME} from './sample.js';
import {nFindOpen} from './search.js';
import {N, NU, nAdd, nCur, nFolderById, nPosSave, nSave, nTitle} from './state.js';
import {nDrawSide, nPane, nPreview, nReadPane, nSetTocActive} from './views.js';

/* ---------- thao tác ---------- */
export function nBind(){
  $('#nFile').onchange=function(e){var f=e.target.files;if(f&&f.length)nImport(f);e.target.value=''};
  $('#nDir').onchange=function(e){var f=e.target.files;if(f&&f.length)nImport(f);e.target.value=''};
  $('#side').onclick=function(e){
    var t=e.target,o=t.closest('[data-doc]');
    if(o){nSwitch(o.dataset.doc);return}
    var x=t.closest('[data-del]');if(x){nAskDelete(x.dataset.del);return}
    var mv=t.closest('[data-move]');if(mv){nMoveDoc(mv.dataset.move);return}
    var fm=t.closest('[data-fmenu]');if(fm){nFolderMenu(fm.dataset.fmenu);return}
    var ft=t.closest('[data-ftoggle]');
    if(ft){
      var fid=ft.dataset.ftoggle,fo=nFolderById(fid);
      if(fo)fo.open=!(fo.open!==false);else N.noneOpen=!(N.noneOpen!==false);
      NU.folder=fo?fid:null;nSave();nDrawSide();return;
    }
    if(t.closest('#nFolderNew')){nFolderNew();return}
    if(t.closest('#nOpenDir')){NU.importTarget=undefined;$('#nDir').click();return}
    var a=t.closest('a[data-h]');if(a){e.preventDefault();nGoHeading(a.dataset.h);return}
    if(t.closest('#nOpen')){NU.importTarget=undefined;$('#nFile').click();return}
    if(t.closest('#nNew')){nNew();return}
    if(t.closest('#closeNav'))document.body.classList.remove('nav-open');
  };
  nDragBind($('#side'));
  nMapBind();
  $('#nmain').onclick=function(e){
    var t=e.target,rd=t.closest('[data-rdoc]');
    if(rd){nFindOpen(rd.dataset.rdoc,+rd.dataset.rord||0);return}
    var c=t.closest('[data-copy]');
    if(c){nCopy(c);return}
    var mapAction=t.closest('[data-map-action]');if(mapAction){nMapAct(mapAction.closest('.ned-map'),mapAction.dataset.mapAction);return}
    var f=t.closest('[data-fmt]');if(f){nFormat(f.dataset.fmt);return}
    var p=t.closest('.ned-tabs [data-pane]');if(p){nPane(p.dataset.pane);return}
    var rp=t.closest('.nread-tabs [data-readpane]');if(rp){nReadPane(rp.dataset.readpane);return}
    if(t.closest('#nDl')){nDownload();return}
    if(t.closest('#eOpen')){NU.importTarget=undefined;$('#nFile').click();return}
    if(t.closest('#eNew')){nNew();return}
    if(t.closest('#eSample')){nSample();return}
    if(t.closest('#toQuiz')){nPosSave();showStart()}
  };
  $('#nmain').onkeydown=function(e){
    var wrap=e.target&&e.target.closest?e.target.closest('.ned-map'):null;if(!wrap)return;
    if(e.target.closest('button,input,textarea,select'))return;
    var key=e.key,action=null;
    if(key==='ArrowLeft')action='left';else if(key==='ArrowRight')action='right';else if(key==='ArrowUp')action='up';else if(key==='ArrowDown')action='down';
    else if(key==='+'||key==='=')action='zoom-in';else if(key==='-'||key==='_')action='zoom-out';else if(key==='0')action='fit';
    if(action){e.preventDefault();nMapAct(wrap,action)}
  };
  var v=$('#view');
  v.ondragover=function(e){
    if(document.body.dataset.view!=='notes')return;
    var ty=e.dataTransfer&&e.dataTransfer.types;
    if(ty&&Array.prototype.indexOf.call(ty,'Files')<0)return;
    e.preventDefault();v.classList.add('dropping');
  };
  v.ondragleave=function(e){if(!e.relatedTarget||!v.contains(e.relatedTarget))v.classList.remove('dropping')};
  v.ondrop=function(e){
    v.classList.remove('dropping');
    if(document.body.dataset.view!=='notes')return;
    e.preventDefault();
    if(e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length){NU.importTarget=undefined;nImport(e.dataTransfer.files)}
  };
}
function nGoHeading(id){
  document.body.classList.remove('nav-open');
  if($('#ned')){
    /* Cập nhật bản xem trước đồng bộ, tránh mục lục/ID bị trễ so với nội dung vừa sửa. */
    nPreview();nPane('preview');
  }else nReadPane('read');
  var el=document.getElementById(id);
  if(!el){
    /* Nếu người dùng vừa đổi tiêu đề và bấm mục lục trước khi debounce hoàn tất,
       dựng lại mục lục rồi thử tìm đúng ID một lần nữa. */
    nDrawSide();el=document.getElementById(id);
  }
  if(!el)return;

  /* Giữ highlight ổn định trong lúc cuộn (tránh scroll-spy nhảy về mục trước). */
  NU.suppressSpy = Date.now() + 800;
  nSetTocActive(id);

  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});

  /* Sau khi cuộn xong, ép lại highlight đúng và mở lại scroll-spy. */
  clearTimeout(NU._spyT);
  NU._spyT = setTimeout(function(){
    nSetTocActive(id);
    NU.suppressSpy = 0;
  }, reduce ? 50 : 700);
}
function nSample(){
  var ex=N.docs.filter(function(d){return d.name===MD_SAMPLE_NAME})[0];
  if(ex)N.cur=ex.id;else nAdd(MD_SAMPLE_NAME,MD_SAMPLE);
  NU.edit=false;nSave();showNotes();
}
function nAskDelete(id){
  var d=N.docs.filter(function(x){return x.id===id})[0];if(!d)return;
  openModal('<h3>Xóa tài liệu này?</h3><p><b>'+esc(nTitle(d))+'</b> sẽ bị xóa khỏi trình duyệt này. File .md gốc trên máy của bạn, nếu có, không bị ảnh hưởng.</p><div class="btns"><button class="btn" id="dno">Giữ lại</button><button class="btn primary" id="dyes">Xóa</button></div>');
  $('#dno').onclick=closeModal;
  $('#dyes').onclick=function(){
    closeModal();
    N.docs=N.docs.filter(function(x){return x.id!==id});
    delete NU.pos[id];
    if(N.cur===id)N.cur=N.docs.length?N.docs[0].id:null;
    NU.edit=false;nSave();showNotes();
  };
}
function nDownload(){
  var d=nCur();if(!d)return;
  var a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([d.text],{type:'text/markdown;charset=utf-8'}));
  a.download=(d.name||'ghi-chu').replace(/\.[^.]+$/,'')+'.md';
  document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},1500);
}
function nCopy(btn){
  var pre=btn.closest('.md-code').querySelector('pre'),text=pre.textContent,lab=btn.querySelector('span');
  function done(ok){lab.textContent=ok?'Đã chép':'Không chép được';setTimeout(function(){lab.textContent='Chép'},1400)}
  function fallback(){
    var ta=document.createElement('textarea'),ok=false;
    ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();
    try{ok=document.execCommand('copy')}catch(e){}
    ta.remove();done(ok);
  }
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(function(){done(true)},fallback);
  else fallback();
}
function nFormat(kind){
  var ta=$('#nText');if(!ta)return;
  var s=ta.selectionStart,e=ta.selectionEnd,v=ta.value,sel=v.slice(s,e),rep='',a=s,b=e;
  function wrap(l,r,ph){var t=sel||ph;rep=l+t+r;a=s+l.length;b=a+t.length}
  function line(prefix,ph){
    var ls=v.lastIndexOf('\n',s-1)+1,le=v.indexOf('\n',e);if(le<0)le=v.length;
    var out=(v.slice(ls,le)||ph).split('\n').map(function(x){return prefix+x}).join('\n');
    s=ls;e=le;rep=out;a=s+prefix.length;b=s+out.length;
  }
  if(kind==='bold')wrap('**','**','in đậm');
  else if(kind==='italic')wrap('*','*','in nghiêng');
  else if(kind==='mark')wrap('==','==','nổi bật');
  else if(kind==='code')wrap('`','`','mã');
  else if(kind==='block')wrap((s>0&&v.charAt(s-1)!=='\n'?'\n':'')+'```\n','\n```\n','mã nguồn');
  else if(kind==='h')line('## ','Tiêu đề');
  else if(kind==='ul')line('- ','Mục');
  else if(kind==='quote')line('> ','Trích dẫn');
  else return;
  ta.focus();ta.setRangeText(rep,s,e,'end');ta.setSelectionRange(a,b);
  ta.dispatchEvent(new Event('input'));
}
