/* Màn hình kết quả: thống kê, chữa bài */
import {ui} from '../../core/modal.js';
import {showNotes, showStart} from '../../core/router.js';
import {bindThemeSwitch, themeSwitchHTML} from '../../core/theme.js';
import {$, esc, fmt} from '../../core/utils.js';
import {TYPE} from '../constants.js';
import {explanationHTML, isRight, nextBatchPart, startSession, tally} from '../engine.js';
import {quizState, save} from '../state.js';
import {optsHTML, qBody, stopTimer} from './test.js';

/* ---------- kết quả và chữa bài ---------- */
function agg(keyFn){var m={},ord=[];quizState.session.order.forEach(function(qi){var k=String(keyFn(quizState.data[qi]));if(!m[k]){m[k]={c:0,t:0};ord.push(k)}m[k].t++;if(isRight(qi))m[k].c++});return ord.sort().map(function(k){return {k:k,c:m[k].c,t:m[k].t}})}
function brk(rows,label){return rows.map(function(r){return '<div class="nm">'+label(r.k)+'<small>'+r.c+'/'+r.t+' câu đúng</small></div><div class="tr"><i style="width:'+(r.c/r.t*100)+'%"></i></div><div class="v">'+r.c+'/'+r.t+'</div>'}).join('')}
function sumResults(results){return results.reduce(function(a,r){if(r){a.c+=r.c;a.w+=r.w;a.u+=r.u;a.t+=r.t}return a},{c:0,w:0,u:0,t:0})}
export function showResult(auto){
  stopTimer();document.body.dataset.view='result';document.body.classList.remove('nav-open');ui.modal=false;$('#top').hidden=false;
  // When reviewing wrong answers, keep the completed batch context available for continuing.
  var returnBatchState=(!quizState.session.batch&&quizState.session.retryContext&&quizState.session.retryContext.parent&&quizState.session.retryContext.parent.batch)?quizState.session.retryContext.parent:null;
  var batchState=quizState.session.batch?quizState.session:returnBatchState;
  var batchForNav=batchState?batchState.batch:null;
  var partText=quizState.session.batch?' — Phần '+(quizState.session.batch.chunkIndex+1)+'/'+quizState.session.batch.chunks.length:(returnBatchState?' — Ôn câu sai, phần '+(batchForNav.chunkIndex+1)+'/'+batchForNav.chunks.length:'');
  $('#top').innerHTML='<div class="top-in"><button class="brand" id="home2">'+esc(quizState.title)+esc(partText)+'</button><div class="prog"></div>'+themeSwitchHTML()+'<button class="btn" id="again0">Làm bài mới</button></div>';
  bindThemeSwitch($('#top'));
  $('#home2').onclick=showStart;$('#again0').onclick=showStart;
  var r=tally(),pct=r.c/r.t*100,s10=r.c/r.t*10,used=fmt((quizState.session.submittedAt||Date.now())-quizState.session.startedAt),wrongN=r.w+r.u;
  var batchStats=batchState?sumResults(batchState.batch.results):null;
  var totalBatchQuestions=batchState?batchState.batch.chunks.reduce(function(a,chunk){return a+chunk.length},0):0;
  var batchSummary='';
  if(batchState){
    var b=batchState.batch;
    batchSummary='<section class="panel result-batch-summary"><h2>Tiến độ toàn bộ bộ đề</h2><p>Đã hoàn thành '+b.results.filter(function(x){return !!x}).length+'/'+b.chunks.length+' phần, tương ứng '+batchStats.t+'/'+totalBatchQuestions+' câu.</p><p><strong>'+batchStats.c+'/'+batchStats.t+'</strong> câu đúng trong các phần đã nộp'+(batchStats.t?' ('+(batchStats.c/batchStats.t*100).toFixed(0)+'%).':'.')+'</p></section>';
  }
  var cloTitle={};quizState.data.forEach(function(q){if(q.clo)cloTitle[q.clo]=q.cloTitle});
  var groups=agg(function(q){return q.group||'Chưa phân nhóm'});
  $('#view').className='result-view';$('#view').innerHTML='<section class="res-hero"><p class="eyebrow">Tổng kết bài làm</p><h1>'+(quizState.session.retryContext?'Kết quả làm lại câu sai':('Kết quả'+(quizState.session.batch?' phần '+(quizState.session.batch.chunkIndex+1)+'/'+quizState.session.batch.chunks.length:'')))+'</h1>'+(quizState.session.retryContext?'<p class="sub2">Đây là lượt ôn tập riêng. Điểm và tiến độ của phần đã hoàn thành được giữ nguyên.</p>':'')+(auto?'<p class="sub2">Hết giờ, bài được nộp tự động.</p>':'')+
    '<div class="big"><span id="scoreNum">'+r.c+'</span><small>/'+r.t+'</small></div><p class="sub2">'+pct.toFixed(0)+'% đúng, tương đương '+s10.toFixed(1).replace('.',',')+'/10 điểm. Thời gian làm bài '+used+'.</p></section>'+ 
    '<section class="panel result-overview"><h2><i class="ph ph-chart-donut"></i> Phân bố kết quả</h2><div class="seg" role="img" aria-label="Đúng '+r.c+', sai '+r.w+', bỏ trống '+r.u+'"><i class="s-ok" style="width:'+(r.c/r.t*100)+'%"></i><i class="s-bad" style="width:'+(r.w/r.t*100)+'%"></i><i class="s-na" style="width:'+(r.u/r.t*100)+'%"></i></div><div class="counts"><span><i class="dot ok"></i><b>'+r.c+'</b> đúng</span><span><i class="dot bad"></i><b>'+r.w+'</b> sai</span><span><i class="dot na"></i><b>'+r.u+'</b> bỏ trống</span></div></section>'+batchSummary+
    '<div class="two result-breakdown"><section class="panel"><h2>Theo mức độ</h2><div class="brk">'+brk(agg(function(q){return q.type}),function(k){return esc(TYPE[k]||'Không xác định')})+'</div></section>'+ 
    '<section class="panel"><h2>Theo chủ đề</h2><div class="brk">'+brk(groups,function(k){return esc(k)})+'</div></section></div>'+ 
    '<div class="row result-actions"><button class="btn primary" id="again">'+(quizState.session.batch?'Làm lại bộ đề từ đầu':'Làm lại toàn bộ')+'</button>'+ 
    (quizState.session.retryContext?'<button class="btn" id="returnBatch">Quay lại kết quả phần '+(quizState.session.retryContext.parent.batch?quizState.session.retryContext.parent.batch.chunkIndex+1:'đã làm')+'</button>':'')+ 
    (batchForNav&&batchForNav.chunkIndex<batchForNav.chunks.length-1?'<button class="btn primary" id="nextBatch">Làm phần tiếp theo ('+batchForNav.chunks[batchForNav.chunkIndex+1].length+' câu)</button>':'')+ 
    (wrongN?'<button class="btn" id="retry">Làm lại '+wrongN+' câu sai hoặc bỏ trống</button>':'')+'<button class="btn" id="toNotes"><i class="ph ph-book-open-text"></i> Ôn lý thuyết</button><button class="btn" id="home3">Về trang đầu</button></div>'+ 
    '<section class="review-heading"><div><h2>Rà soát câu trả lời</h2><p class="hint">Lọc câu hỏi theo trạng thái để xem lại đáp án và giải thích.</p></div></section><div class="chips" id="chips"></div><div class="revlist" id="revlist"></div>';
  animateCount($('#scoreNum'), r.c, 650);
  $('#again').onclick=function(){startSession(quizState.session.cfg)};
  if($('#nextBatch'))$('#nextBatch').onclick=function(){
    // If this is a retry result, restore the original completed batch before advancing.
    if(batchState&&quizState.session!==batchState)quizState.session=batchState;
    nextBatchPart();
  };
  if($('#returnBatch'))$('#returnBatch').onclick=function(){
    if(quizState.session.retryContext&&quizState.session.retryContext.parent){quizState.session=quizState.session.retryContext.parent;save();showResult(false)}
  };
  if($('#retry'))$('#retry').onclick=function(){
    var sub=quizState.session.order.filter(function(qi){return !isRight(qi)});
    var retryCfg={mode:quizState.session.cfg.mode,scope:'all',minutes:quizState.session.cfg.minutes,shuffleQ:quizState.session.cfg.shuffleQ,shuffleO:quizState.session.cfg.shuffleO,batch50:false};
    // Repeated retries keep pointing to the original batch instead of nesting retry sessions.
    var retryContext=quizState.session.retryContext||(quizState.session.batch?{parent:quizState.session}:null);
    startSession(retryCfg,sub,undefined,retryContext);
  };
  $('#home3').onclick=showStart;$('#toNotes').onclick=function(){showNotes()};drawReview();window.scrollTo(0,0);
}
function animateCount(el,target,ms){
  if(!el||target<=0)return;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var t0=performance.now();
  function step(now){
    var p=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-p,3);
    if(el.isConnected)el.textContent=String(Math.round(target*e));
    if(p<1&&el.isConnected)requestAnimationFrame(step);
  }
  el.textContent='0';
  requestAnimationFrame(step);
}
function drawReview(){
  var f=ui.filter,st=function(qi){var a=quizState.session.ans[qi];return a===undefined?'na':(isRight(qi)?'ok':'bad')};
  var counts={all:quizState.session.order.length,bad:0,na:0,flag:0};quizState.session.order.forEach(function(qi){var s=st(qi);if(s==='bad')counts.bad++;if(s==='na')counts.na++;if(quizState.session.flags[qi])counts.flag++});
  var defs=[['all','Tất cả'],['bad','Sai'],['na','Bỏ trống'],['flag','Đã đánh dấu']];
  $('#chips').innerHTML=defs.map(function(d){return '<button class="fchip" data-f="'+d[0]+'" aria-pressed="'+(f===d[0])+'">'+d[1]+' ('+counts[d[0]]+')</button>'}).join('');
  $('#chips').onclick=function(e){var b=e.target.closest('[data-f]');if(b){ui.filter=b.dataset.f;drawReview()}};
  var list=quizState.session.order.map(function(qi,pos){return {qi:qi,pos:pos}}).filter(function(x){var s=st(x.qi);return f==='all'||(f==='bad'&&s==='bad')||(f==='na'&&s==='na')||(f==='flag'&&quizState.session.flags[x.qi])});
  $('#revlist').innerHTML=list.length?list.map(function(x){
    var q=quizState.data[x.qi],s=st(x.qi),label=s==='ok'?'Đúng':(s==='bad'?'Sai':'Bỏ trống');
    return '<section class="review-item"><div class="quiz-context">'+esc(quizState.title)+'</div><article class="card"><div class="meta"><span class="qno">Câu '+(x.pos+1)+'</span><span class="chip st-'+s+'">'+label+'</span></div>'+ 
      (q.group&&q.group!=='Chưa phân nhóm'?'<p class="group">'+esc(q.group)+' &nbsp;(câu '+q.n+' trong file gốc)</p>':'')+qBody(q)+optsHTML(x.qi,true,false)+explanationHTML(q)+'</article></section>';
  }).join(''):'<div class="empty">Không có câu nào trong mục này.</div>';
}
