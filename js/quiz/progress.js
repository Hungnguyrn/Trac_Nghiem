/* Xuất/nhập tiến độ làm bài bằng file JSON */
import {closeModal, openModal, progAlert} from '../core/modal.js';
import {showStart} from '../core/router.js';
import {$, esc} from '../core/utils.js';
import {qKind} from './engine.js';
import {load, quizState, save} from './state.js';

/* ---------- lưu / nạp tiến độ bằng file JSON ---------- */
function progStatus(msg,bad){var el=$('#progStatus');if(el){el.textContent=msg;el.classList.toggle('error-text',!!bad)}}
export function exportProgress(){
  var cur=quizState.session||load();
  if(!cur||!quizState.data.length){progStatus('Chưa có bài làm nào để xuất.',true);return}
  var data={app:'quiz-progress',v:1,title:quizState.title,signature:quizState.signature,exportedAt:new Date().toISOString(),session:cur};
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download=(quizState.filename||'bo-de').replace(/\.[^.]+$/,'')+'-tien-do.json';
  document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},1500);
  progStatus('Đã xuất file tiến độ.');
}
function validSession(s,depth){
  var n=quizState.data.length;
  function isIdx(x){return Number.isInteger(x)&&x>=0&&x<n}
  if(!s||typeof s!=='object'||s.v!==2)return false;
  if(!s.cfg||typeof s.cfg!=='object'||(s.cfg.mode!=='practice'&&s.cfg.mode!=='exam'))return false;
  if(!Array.isArray(s.order)||!s.order.length||!s.order.every(isIdx)||new Set(s.order).size!==s.order.length)return false;
  if(!s.perm||typeof s.perm!=='object'||!s.ans||typeof s.ans!=='object'||!s.flags||typeof s.flags!=='object')return false;
  var inOrder={};s.order.forEach(function(q){inOrder[q]=1});
  var good=s.order.every(function(qi){
    var p=s.perm[qi],k=quizState.data[qi].opts.length;
    if(!Array.isArray(p)||p.length!==k||p.slice().sort(function(a,b){return a-b}).some(function(v,i){return v!==i}))return false;
    var a=s.ans[qi];if(a===undefined)return true;
    var kd=qKind(quizState.data[qi]);
    if(kd==='fill')return typeof a==='string';
    if(kd==='multi')return Array.isArray(a)&&a.length>0&&new Set(a).size===a.length&&a.every(function(v){return Number.isInteger(v)&&v>=0&&v<k});
    return Number.isInteger(a)&&a>=0&&a<k;
  });
  if(s.draft!=null&&typeof s.draft!=='object')return false;
  if(!good||Object.keys(s.ans).some(function(k){return !inOrder[k]}))return false;
  if(!Number.isInteger(s.i)||s.i<0||s.i>=s.order.length)return false;
  if(typeof s.submitted!=='boolean'||!Number.isFinite(s.startedAt))return false;
  if(s.endAt!=null&&!Number.isFinite(s.endAt))return false;
  if(s.submitted&&!Number.isFinite(s.submittedAt))return false;
  if(s.batch!=null){var b=s.batch;if(typeof b!=='object'||!Array.isArray(b.chunks)||!b.chunks.length||!b.chunks.every(function(c){return Array.isArray(c)&&c.every(isIdx)})||!Number.isInteger(b.chunkIndex)||b.chunkIndex<0||b.chunkIndex>=b.chunks.length||!Array.isArray(b.results))return false}
  if(s.retryContext!=null){if((depth||0)>0||typeof s.retryContext!=='object'||!validSession(s.retryContext.parent,1))return false}
  return true;
}
function sigBody(s){s=String(s||'');var i=s.indexOf('\u0000');return i<0?s:s.slice(i+1)}
function sigParts(s){return sigBody(s).split('\u0002').map(function(x){return x.normalize('NFC').replace(/\s+/g,' ').trim()})}
function compareSig(ps,cs){
  var pa=sigParts(ps),pb=sigParts(cs);
  if(pa.length!==pb.length)return {err:'Số câu không khớp: file tiến độ được lưu từ bộ đề '+pa.length+' câu, còn bộ đề đang mở có '+pb.length+' câu. Hãy mở đúng file câu hỏi đã dùng khi lưu tiến độ.'};
  var bad=[];pa.forEach(function(x,i){if(x!==pb[i])bad.push(i)});
  if(!bad.length)return {warn:''};
  if(bad.length>Math.max(5,Math.round(pa.length*0.02)))return {err:bad.length+'/'+pa.length+' câu khác nhau giữa file tiến độ và bộ đề đang mở (ví dụ câu '+(bad[0]+1)+'). Có vẻ đây là hai phiên bản khác nhau của bộ đề.'};
  return {warn:'<p>Lưu ý: có '+bad.length+' câu khác nhẹ so với lúc lưu tiến độ (câu '+bad.slice(0,5).map(function(i){return i+1}).join(', ')+(bad.length>5?'…':'')+').</p>'};
}
export function importProgress(file){
  if(!quizState.data.length){progAlert('Chưa nạp bộ câu hỏi','Hãy chọn file bộ câu hỏi (.json) ở phần trên trước, sau đó mới nạp file tiến độ.');return}
  var r=new FileReader();
  r.onerror=function(){progAlert('Không đọc được file','Không đọc được file tiến độ đã chọn.')};
  r.onload=function(){
    try{
      var o=JSON.parse(String(r.result||''));
      if(!o||o.app!=='quiz-progress'||!o.session||!Array.isArray(o.session.order))throw new Error('Đây không phải file tiến độ hợp lệ. Hãy chọn file có tên dạng ...-tien-do.json.');
      var cmp=compareSig(o.signature,quizState.signature);if(cmp.err)throw new Error(cmp.err);
      var cand=o.session;
      if(!validSession(cand,0))throw new Error('File tiến độ thiếu hoặc hỏng dữ liệu phiên làm bài. Phiên hiện tại được giữ nguyên.');
      var cur=quizState.session||load(),done=Object.keys(cand.ans||{}).length;
      var warn=(cur&&!cur.submitted)?'<p>Bài đang làm trên máy này ('+Object.keys(cur.ans||{}).length+'/'+cur.order.length+' câu) sẽ bị thay thế.</p>':'';
      openModal('<h3>Nạp tiến độ này?</h3><p>Tiến độ trong file: <b>'+done+'/'+cand.order.length+'</b> câu'+(cand.submitted?' (đã nộp bài)':'')+'.</p>'+cmp.warn+warn+'<div class="btns"><button class="btn" id="pgno">Hủy</button><button class="btn primary" id="pgyes">Dùng tiến độ này</button></div>');
      $('#pgno').onclick=closeModal;
      $('#pgyes').onclick=function(){
        closeModal();quizState.session=cand;save();showStart();
        var b=$('#resume');if(b&&b.scrollIntoView)b.scrollIntoView({block:'center',behavior:'smooth'});
      };
    }catch(e){progAlert('Không nạp được tiến độ',esc(e.message||'Lỗi không xác định.'))}
  };
  r.readAsText(file,'UTF-8');
}
