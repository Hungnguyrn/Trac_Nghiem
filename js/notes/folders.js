/* Thư mục môn học: tạo/đổi tên/xóa, kéo thả, nhập file và thư mục */
import {closeModal, openModal, progAlert} from '../core/modal.js';
import {showNotes} from '../core/router.js';
import {$, esc} from '../core/utils.js';
import {N, NU, nActive, nAdd, nCur, nFolderAdd, nFolderById, nFolderByName, nFolderEnsure, nFolderOpen, nPosSave, nSave, nTitle} from './state.js';
import {nDrawSide} from './views.js';

/* ---------- Hộp thoại nhập tên ---------- */
function nAsk(title,placeholder,value,okText,onOk){
  openModal('<h3>'+title+'</h3><input type="text" id="askIn" class="txt-in" maxlength="60" autocomplete="off" spellcheck="false" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" aria-label="'+esc(title)+'">'+
    '<p class="ask-err" id="askErr" role="alert"></p><div class="btns"><button class="btn" id="askNo">Hủy</button><button class="btn primary" id="askOk">'+okText+'</button></div>');
  var inp=$('#askIn');inp.focus();inp.select();
  function submit(){var v=inp.value.trim();if(!v){nAskErr('Hãy nhập tên.');return}onOk(v.slice(0,60))}
  $('#askNo').onclick=closeModal;$('#askOk').onclick=submit;
  inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();submit()}};
}
function nAskErr(msg){var e=$('#askErr');if(e)e.textContent=msg}
/* ---------- Thao tác thư mục ---------- */
export function nFolderNew(then){
  nAsk('Thư mục mới','Ví dụ: Mạng máy tính','','Tạo',function(name){
    if(nFolderByName(name)){nAskErr('Đã có thư mục tên này.');return}
    var f=nFolderAdd(name);closeModal();
    if(then){then(f);return}
    NU.folder=f.id;nSave();nDrawSide();
  });
}
function nFolderRename(fid){
  var f=nFolderById(fid);if(!f)return;
  nAsk('Đổi tên thư mục','Tên thư mục',f.name,'Lưu',function(name){
    var ex=nFolderByName(name);
    if(ex&&ex.id!==fid){nAskErr('Đã có thư mục tên này.');return}
    f.name=name;closeModal();nSave();nDrawSide();
  });
}
export function nFolderMenu(fid){
  var f=nFolderById(fid);if(!f)return;
  openModal('<h3>'+esc(f.name)+'</h3><div class="menu-list">'+
    '<button type="button" class="btn" id="fmNew"><i class="ph ph-note-pencil" aria-hidden="true"></i> Ghi chú mới trong thư mục</button>'+
    '<button type="button" class="btn" id="fmAdd"><i class="ph ph-file-arrow-up" aria-hidden="true"></i> Thêm file .md vào thư mục</button>'+
    '<button type="button" class="btn" id="fmRen"><i class="ph ph-pencil-simple" aria-hidden="true"></i> Đổi tên</button>'+
    '<button type="button" class="btn" id="fmDel"><i class="ph ph-trash" aria-hidden="true"></i> Xóa thư mục</button></div>'+
    '<div class="btns"><button class="btn" id="fmNo">Đóng</button></div>');
  $('#fmNo').onclick=closeModal;
  $('#fmNew').onclick=function(){closeModal();nNew(fid)};
  $('#fmAdd').onclick=function(){closeModal();NU.importTarget=fid;$('#nFile').click()};
  $('#fmRen').onclick=function(){closeModal();nFolderRename(fid)};
  $('#fmDel').onclick=function(){closeModal();nFolderDelete(fid)};
}
function nFolderDelete(fid){
  var f=nFolderById(fid);if(!f)return;
  var n=N.docs.filter(function(d){return d.folder===fid}).length;
  function remove(withDocs){
    closeModal();
    N.docs=N.docs.filter(function(d){
      if(d.folder!==fid)return true;
      if(withDocs){delete NU.pos[d.id];return false}
      delete d.folder;return true;
    });
    N.folders=N.folders.filter(function(x){return x.id!==fid});
    if(NU.folder===fid)NU.folder=null;
    if(!N.docs.some(function(d){return d.id===N.cur}))N.cur=N.docs.length?N.docs[0].id:null;
    NU.edit=false;nSave();showNotes();
  }
  if(!n){
    openModal('<h3>Xóa thư mục “'+esc(f.name)+'”?</h3><p>Thư mục này đang trống.</p><div class="btns"><button class="btn" id="fdNo">Giữ lại</button><button class="btn primary" id="fdKeep">Xóa thư mục</button></div>');
    $('#fdNo').onclick=closeModal;$('#fdKeep').onclick=function(){remove(false)};return;
  }
  openModal('<h3>Xóa thư mục “'+esc(f.name)+'”?</h3><p>Thư mục có <b>'+n+'</b> tài liệu. File .md gốc trên máy của bạn, nếu có, không bị ảnh hưởng.</p>'+
    '<div class="btns"><button class="btn" id="fdNo">Hủy</button><button class="btn" id="fdAll">Xóa cả '+n+' tài liệu</button><button class="btn primary" id="fdKeep">Chỉ xóa thư mục</button></div>'+
    '<p class="hint" style="margin-top:12px">“Chỉ xóa thư mục” giữ lại các tài liệu trong mục Chưa phân loại.</p>');
  $('#fdNo').onclick=closeModal;$('#fdAll').onclick=function(){remove(true)};$('#fdKeep').onclick=function(){remove(false)};
}
/* Chuyển tài liệu sang thư mục khác (dùng chung cho nút chuyển và kéo thả); fid rỗng = Chưa phân loại */
function nPutDoc(d,fid){
  fid=fid||'';
  if((nFolderById(d.folder)?d.folder:'')===fid)return false;
  if(fid)d.folder=fid;else delete d.folder;
  if(d.id===N.cur)NU.folder=fid||null;
  nFolderOpen(fid);nSave();nDrawSide();
  return true;
}
/* Kéo thả: kéo một tài liệu thả lên thư mục. Chỉ nhận kéo từ danh sách, không lẫn với kéo file từ máy vào trang. */
var NDRAG_TYPE='text/x-quiz-doc';
export function nDragBind(side){
  var over=null;
  function clear(){if(over){over.classList.remove('drop-over');over=null}}
  function isDocDrag(e){var t=e.dataTransfer&&e.dataTransfer.types;return !!t&&Array.prototype.indexOf.call(t,NDRAG_TYPE)>=0}
  side.addEventListener('dragstart',function(e){
    var row=e.target.closest?e.target.closest('.doc[data-docid]'):null;
    if(!row||!e.dataTransfer)return;
    e.dataTransfer.setData(NDRAG_TYPE,row.dataset.docid);
    e.dataTransfer.setData('text/plain',row.dataset.docid);
    e.dataTransfer.effectAllowed='move';
    row.classList.add('dragging');
  });
  side.addEventListener('dragend',function(){
    clear();
    Array.prototype.forEach.call(side.querySelectorAll('.dragging'),function(r){r.classList.remove('dragging')});
  });
  side.addEventListener('dragover',function(e){
    if(!isDocDrag(e))return;
    var f=e.target.closest?e.target.closest('.fld'):null;
    if(!f){clear();return}
    e.preventDefault();e.dataTransfer.dropEffect='move';
    if(over!==f){clear();over=f;f.classList.add('drop-over')}
  });
  side.addEventListener('dragleave',function(e){if(over&&!over.contains(e.relatedTarget))clear()});
  side.addEventListener('drop',function(e){
    if(!isDocDrag(e))return;
    var f=e.target.closest?e.target.closest('.fld'):null;
    clear();if(!f)return;
    e.preventDefault();
    var id=e.dataTransfer.getData(NDRAG_TYPE),d=N.docs.filter(function(x){return x.id===id})[0];
    if(d)nPutDoc(d,f.dataset.fid);
  });
}
export function nMoveDoc(id){
  var d=N.docs.filter(function(x){return x.id===id})[0];if(!d)return;
  var cur=nFolderById(d.folder)?d.folder:'';
  var items=[{id:'',name:'Chưa phân loại'}].concat(N.folders);
  openModal('<h3>Chuyển vào thư mục</h3><p class="hint">'+esc(nTitle(d))+'</p><div class="menu-list">'+
    items.map(function(f){
      return '<button type="button" class="btn'+(f.id===cur?' on':'')+'" data-to="'+f.id+'"'+(f.id===cur?' aria-current="true"':'')+'><i class="ph '+(f.id===cur?'ph-check':'ph-folder')+'" aria-hidden="true"></i> '+esc(f.name)+'</button>';
    }).join('')+
    '<button type="button" class="btn" data-to="__new"><i class="ph ph-folder-plus" aria-hidden="true"></i> Thư mục mới…</button></div>'+
    '<div class="btns"><button class="btn" id="mvNo">Hủy</button></div>');
  $('#mvNo').onclick=closeModal;
  function put(fid){closeModal();nPutDoc(d,fid)}
  Array.prototype.forEach.call(document.querySelectorAll('#modal [data-to]'),function(b){
    b.onclick=function(){
      var to=b.dataset.to;
      if(to==='__new'){closeModal();nFolderNew(function(f){put(f.id)});return}
      put(to);
    };
  });
}
/* ---------- Mở file / thư mục vào đúng thư mục ---------- */
export function nSwitch(id){
  if(NU.find&&NU.find.view==='results'){NU.find.view='doc';NU.find.hit=0;NU.find.jump=null}
  nPosSave();N.cur=id;
  var d=nCur();NU.folder=d&&nFolderById(d.folder)?d.folder:null;nFolderOpen(NU.folder);
  NU.edit=false;nSave();showNotes();
}
export function nNew(fid){
  nPosSave();
  var f=fid!==undefined?fid:nActive();
  nAdd('Ghi chú mới','# Ghi chú mới\n\n',f);
  NU.edit=true;NU.folder=nFolderById(f)?f:null;nFolderOpen(NU.folder);nSave();showNotes();
  var ta=$('#nText');if(ta){ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length)}
}
/* Chọn cả thư mục: nếu có thư mục con thì mỗi thư mục con là một thư mục môn học (bỏ tên thư mục gốc);
   nếu chỉ có file trực tiếp thì thư mục gốc chính là thư mục môn học. */
function nPathFolder(f,deep){
  var p=f.webkitRelativePath||'';if(p.indexOf('/')<0)return '';
  var dirs=p.split('/').slice(0,-1);
  return (deep&&dirs.length>1?dirs.slice(1):dirs.slice(0,1)).join(' / ').slice(0,60);
}
export function nImport(files){
  var base=NU.importTarget!==undefined?NU.importTarget:nActive();NU.importTarget=undefined;
  var list=Array.prototype.filter.call(files,function(f){
    var p=f.webkitRelativePath||'';
    if(/(^|\/)(\.[^\/]*|node_modules)(\/|$)/.test(p))return false;
    return /\.(md|markdown|txt)$/i.test(f.name)||/^text\//.test(f.type);
  });
  if(!list.length){progAlert('Không đọc được file','Hãy chọn file có đuôi .md, .markdown hoặc .txt.');return}
  var deep=list.some(function(f){return (f.webkitRelativePath||'').split('/').length>2});
  var res=new Array(list.length),left=list.length;
  function fin(){
    if(--left)return;
    var added=0,same=0,newFolders=0,last=null;
    res.forEach(function(x){
      if(!x)return;
      var fid=base;
      if(x.folder){if(!nFolderByName(x.folder))newFolders++;fid=nFolderEnsure(x.folder)}
      var ex=N.docs.filter(function(d){return (nFolderById(d.folder)?d.folder:null)===(fid||null)&&d.name===x.name&&d.text===x.text})[0];
      if(ex){same++;last=ex}else{last=nAdd(x.name,x.text,fid);added++}
    });
    if(!last){progAlert('Không đọc được file','Không đọc được file đã chọn.');return}
    nPosSave();N.cur=last.id;NU.edit=false;NU.folder=nFolderById(last.folder)?last.folder:null;nFolderOpen(NU.folder);
    nSave();showNotes();
    if(list.length>1||same){
      progAlert('Đã nhập file','Đã thêm <b>'+added+'</b> tài liệu'+(newFolders?', tạo <b>'+newFolders+'</b> thư mục mới':'')+(same?'. <b>'+same+'</b> file đã có sẵn nên được bỏ qua':'')+'.');
    }
  }
  list.forEach(function(f,k){
    var r=new FileReader();
    r.onload=function(){res[k]={name:f.name,folder:nPathFolder(f,deep),text:String(r.result||'').replace(/^\uFEFF/,'').normalize('NFC')};fin()};
    r.onerror=function(){res[k]=null;fin()};
    r.readAsText(f,'UTF-8');
  });
}
