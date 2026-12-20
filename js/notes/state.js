/* Trạng thái và lưu trữ của phần Ôn lý thuyết (N, NU, nLoad, nSave, vị trí cuộn) */
import {store} from '../core/storage.js';
import {$} from '../core/utils.js';

/* ---------- Ôn lý thuyết: thư viện ghi chú, đọc, soạn ---------- */
var NKEY='quiz_notes_v1',NPOS='quiz_notes_pos_v1';
export var N={docs:[],folders:[],cur:null,noneOpen:true},NU={edit:false,heads:[],raf:0,posT:0,editT:0,pos:{},suppressSpy:0};
export function nStatus(msg,bad){var el=$('#nSaved');if(el){el.textContent=msg;el.classList.toggle('error-text',!!bad)}}
export function nCur(){
  var d=N.docs.filter(function(x){return x.id===N.cur})[0];
  if(!d&&N.docs.length){d=N.docs[0];N.cur=d.id}
  return d||null;
}
export function nTitle(d){
  var ls=d.text.split('\n',400),fence=false;
  for(var i=0;i<ls.length;i++){
    var l=ls[i];
    if(/^ {0,3}(```|~~~)/.test(l)){fence=!fence;continue}
    if(fence)continue;
    var m=l.match(/^ {0,3}#\s+(.+?)(?:\s+#+)?\s*$/);
    if(m)return m[1].replace(/[*_`~=]/g,'').trim()||d.name;
  }
  return d.name||'Ghi chú';
}
/* ---------- Thư mục theo môn học ---------- */
export function nLoad(){
  try{
    var o=JSON.parse(store.get(NKEY)||'null');
    if(o&&Array.isArray(o.docs)){
      var seen={};
      N.folders=(Array.isArray(o.folders)?o.folders:[]).filter(function(f){
        return f&&typeof f.id==='string'&&typeof f.name==='string'&&f.name.trim()&&!seen[f.id]&&(seen[f.id]=1);
      }).map(function(f){return {id:f.id,name:f.name.trim().slice(0,60),open:f.open!==false}});
      N.noneOpen=o.noneOpen!==false;
      N.docs=o.docs.filter(function(d){return d&&typeof d.id==='string'&&typeof d.text==='string'}).map(function(d){
        var r={id:d.id,name:String(d.name||'Ghi chú'),text:d.text};
        if(typeof d.folder==='string'&&seen[d.folder])r.folder=d.folder;
        return r;
      });
      N.cur=o.cur;
    }
  }catch(e){}
  try{NU.pos=JSON.parse(store.get(NPOS)||'{}')||{}}catch(e){NU.pos={}}
}
export function nSave(){
  try{store.set(NKEY,JSON.stringify({v:2,cur:N.cur,docs:N.docs,folders:N.folders,noneOpen:N.noneOpen}));nStatus('Đã lưu trong trình duyệt');return true}
  catch(e){nStatus('Không lưu được: bộ nhớ trình duyệt đã đầy hoặc bị chặn. Hãy bấm Tải .md để giữ bản sao.',true);return false}
}
export function nFolderById(id){return id?(N.folders.filter(function(f){return f.id===id})[0]||null):null}
export function nFolderByName(name){var k=String(name).trim().toLowerCase();return N.folders.filter(function(f){return f.name.toLowerCase()===k})[0]||null}
export function nFolderAdd(name){
  var f={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:String(name).trim().slice(0,60),open:true};
  N.folders.push(f);return f;
}
export function nFolderEnsure(name){return (nFolderByName(name)||nFolderAdd(name)).id}
export function nFolderOpen(fid){var f=nFolderById(fid);if(f)f.open=true;else if(!fid)N.noneOpen=true}
/* thư mục đang chọn: nơi file mới, ghi chú mới được thêm vào (null = chưa phân loại) */
export function nActive(){
  if(NU.folder!==undefined&&(NU.folder===null||nFolderById(NU.folder)))return NU.folder;
  var d=nCur();return d&&nFolderById(d.folder)?d.folder:null;
}
export function nAdd(name,text,folder){
  var d={id:'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:name,text:text};
  if(nFolderById(folder))d.folder=folder;
  N.docs.push(d);N.cur=d.id;return d;
}
/* ---------- Tìm kiếm văn bản trong tài liệu ----------
   Không phân biệt hoa thường và dấu tiếng Việt ("mang may tinh" tìm được "Mạng máy tính").
   Hai phạm vi: tất cả tài liệu (trang kết quả có đoạn trích) và tài liệu đang đọc (tô sáng, nhảy qua lại). */
NU.find={q:'',scope:'all',view:'',hit:0,hits:0,groups:[],found:null,jump:null};
NU.idx={};
export function nPosSave(){
  var d=nCur();
  if(!d||NU.edit||document.body.dataset.view!=='notes')return;
  NU.pos[d.id]=Math.round(window.scrollY);
  try{store.set(NPOS,JSON.stringify(NU.pos))}catch(e){}
}
