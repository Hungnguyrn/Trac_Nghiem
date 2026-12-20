/* Logic làm bài: chấm đúng/sai, mở phiên, chia phần, tính điểm, nộp bài */
import {closeModal, openModal, ui} from '../core/modal.js';
import {showResult, showTest} from '../core/router.js';
import {$, chunkArray, esc, shuffle} from '../core/utils.js';
import {quizState, save} from './state.js';
import {stopTimer} from './views/test.js';

function reasonIsMissing(reason){return reason==null||String(reason).trim()===''||String(reason).trim().toLowerCase()==='none'}
export function qKind(q){return q.kind||'single'}
function correctText(q){var k=qKind(q);if(k==='fill')return q.ans.join(' / ');if(k==='multi')return q.ans.map(function(o){return q.opts[o]}).join('; ');return q.opts[q.ans]}
function fillNorm(s,cs){s=String(s==null?'':s).normalize('NFC').replace(/\s+/g,' ').trim();return cs?s:s.toLowerCase()}
/* Đúng/sai của một câu theo từng loại: 1 đáp án, nhiều đáp án (khớp đúng tập đáp án), điền đáp án */
export function isRight(qi){
  var q=quizState.data[qi],a=quizState.session.ans[qi];if(a===undefined)return false;
  var k=qKind(q);
  if(k==='multi')return Array.isArray(a)&&a.length===q.ans.length&&q.ans.every(function(o){return a.indexOf(o)>=0});
  if(k==='fill'){var u=fillNorm(a,q.cs);return q.ans.some(function(x){return fillNorm(x,q.cs)===u})}
  return a===q.ans;
}
/* Đáp án đang hiển thị: đáp án đã chốt, hoặc bản nháp (chế độ luyện tập, chưa bấm Kiểm tra) */
export function shownAns(qi){var a=quizState.session.ans[qi];if(a!==undefined)return a;return (quizState.session.draft||{})[qi]}
export function explanationHTML(q){
  if(reasonIsMissing(q.reason))return '<section class="explanation"><strong>Giải thích</strong><p>'+(qKind(q)==='multi'?'Các đáp án đúng là: ':'Đáp án đúng là: ')+esc(correctText(q))+'</p></section>';
  return '<section class="explanation"><strong>Giải thích</strong><p>'+esc(q.reason)+'</p></section>';
}
export function scopeCount(level){return quizState.data.filter(function(q){return q.type===level}).length}
export function startSession(cfg,subset,continuation,retryContext){
  var idx,perm,batch=null;
  if(continuation){
    batch=continuation.batch;perm=continuation.perm;idx=batch.chunks[batch.chunkIndex].slice();
  }else{
    idx=(subset!==undefined?subset.slice():quizState.data.map(function(_,i){return i}).filter(function(i){return cfg.batch50||cfg.scope==='all'||quizState.data[i].type===Number(cfg.scope)}));
    if(cfg.shuffleQ)idx=shuffle(idx);
    perm={};idx.forEach(function(i){perm[i]=cfg.shuffleO?shuffle(quizState.data[i].opts.map(function(_,pos){return pos})):quizState.data[i].opts.map(function(_,pos){return pos})});
    if(cfg.batch50&&subset===undefined){batch={enabled:true,chunks:chunkArray(idx,50),chunkIndex:0,results:[]};idx=batch.chunks[0].slice()}
  }
  if(!idx.length){openModal('<h3>Không có câu hỏi</h3><p>Phạm vi đã chọn không có câu hỏi nào.</p><div class="btns"><button class="btn primary" id="emptyok">Đóng</button></div>');$('#emptyok').onclick=closeModal;return}
  var now=Date.now();
  quizState.session={v:2,cfg:cfg,order:idx,perm:perm,ans:{},draft:{},flags:{},i:0,startedAt:now,endAt:cfg.minutes?now+cfg.minutes*60000:null,submitted:false,submittedAt:null,batch:batch,retryContext:retryContext||null};
  save();showTest();
}
export function nextBatchPart(){
  var nextBatch={enabled:true,chunks:quizState.session.batch.chunks,chunkIndex:quizState.session.batch.chunkIndex+1,results:quizState.session.batch.results};
  startSession(quizState.session.cfg,undefined,{batch:nextBatch,perm:quizState.session.perm});
}
export function resumeTest(){if(quizState.session.endAt&&Date.now()>=quizState.session.endAt){submit(true);return}showTest()}
export function tally(){var c=0,w=0,u=0;quizState.session.order.forEach(function(qi){var a=quizState.session.ans[qi];if(a===undefined)u++;else if(isRight(qi))c++;else w++});return {c:c,w:w,u:u,t:quizState.session.order.length}}
export function submit(auto){
  if(!quizState.session||quizState.session.submitted)return;
  stopTimer();var current=tally();if(quizState.session.batch)quizState.session.batch.results[quizState.session.batch.chunkIndex]=current;
  quizState.session.submitted=true;quizState.session.submittedAt=Date.now();save();ui.filter='all';showResult(auto);
}
