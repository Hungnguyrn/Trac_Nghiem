/* Màn hình làm bài: câu hỏi, điều hướng, đồng hồ, phím tắt */
import {closeModal, openModal, ui} from '../../core/modal.js';
import {showStart} from '../../core/router.js';
import {bindThemeSwitch, themeSwitchHTML} from '../../core/theme.js';
import {$, esc, fmt} from '../../core/utils.js';
import {LET, TYPE} from '../constants.js';
import {explanationHTML, isRight, qKind, shownAns, submit} from '../engine.js';
import {exportProgress} from '../progress.js';
import {quizState, save} from '../state.js';

var timerId=null, navDir='';
/* ---------- phần câu hỏi ---------- */
export function showTest(){
  document.body.dataset.view='test';document.body.classList.remove('nav-open');ui.modal=false;$('#top').hidden=false;
  var partLabel=quizState.session.batch?' — Phần '+(quizState.session.batch.chunkIndex+1)+'/'+quizState.session.batch.chunks.length:'';
  $('#top').innerHTML='<div class="top-in"><button class="brand" id="home" title="Về trang đầu (bài làm được lưu)">'+esc(quizState.title)+esc(partLabel)+'</button>'+ 
    '<div class="prog"><div class="bar"><i id="pbar"></i></div><span id="ptxt"></span></div>'+ 
    (quizState.session.endAt?'<span class="timer-w"><i class="ph ph-hourglass-high"></i><span class="timer" id="timer" role="timer"></span></span>':'')+ 
    themeSwitchHTML()+
    '<button class="btn" id="exp" title="Lưu tiến độ ra file JSON"><i class="ph ph-floppy-disk"></i> Lưu file</button><button class="btn navtoggle" id="navt"><i class="ph ph-list"></i> Danh sách</button><button class="btn primary" id="sub"><i class="ph ph-check-circle"></i> Nộp bài</button></div>';
  $('#view').className='test-view';$('#view').innerHTML='<div class="test"><section id="qwrap"></section><aside class="side" id="side" aria-label="Danh sách câu hỏi"></aside></div>'; 
  bindThemeSwitch($('#top'));
  $('#home').onclick=function(){save();showStart()};$('#exp').onclick=exportProgress;$('#sub').onclick=openSubmit;$('#navt').onclick=function(){document.body.classList.add('nav-open')};
  $('#qwrap').onclick=function(e){
    var o=e.target.closest('.opt[data-o]');if(o&&!o.hasAttribute('data-static')){choose(+o.dataset.o);return}
    var a=e.target.closest('[data-act]');if(!a)return;var act=a.dataset.act;
    if(act==='prev')go(quizState.session.i-1);else if(act==='next')go(quizState.session.i+1);else if(act==='flag')toggleFlag();else if(act==='confirm')confirmAnswer();
  };
  $('#qwrap').oninput=function(e){if(e.target&&e.target.id==='fillInput')fillInput(e.target.value)};
  $('#qwrap').onkeydown=function(e){if(e.target&&e.target.id==='fillInput'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();if(quizState.session.cfg.mode==='practice')confirmAnswer()}};
  $('#side').onclick=function(e){var b=e.target.closest('[data-go]');if(b){document.body.classList.remove('nav-open');go(+b.dataset.go);return}if(e.target.closest('#closeNav'))document.body.classList.remove('nav-open')};
  drawQuestion();drawNav();drawTop();startTimer();window.scrollTo(0,0);
}
export function qBody(q){
  var h='<p class="stem">'+esc(q.stem)+'</p>';
  q.blocks.forEach(function(b){
    if(b.k==='code')h+='<pre class="code" tabindex="0"><code>'+esc(b.v)+'</code></pre>';
    else if(b.k==='img')h+='<figure class="fig"><img src="'+esc(b.v)+'" alt="Hình minh họa cho câu '+q.n+'"></figure>';
    else h+='<p class="stem sub">'+esc(b.v)+'</p>';
  });
  h+='<p class="question-level"><strong>Mức độ:</strong> '+esc(TYPE[q.type]||TYPE[1])+'</p>';
  if(qKind(q)==='multi')h+='<p class="question-level question-kind"><strong>Nhiều đáp án:</strong> chọn tất cả ô đúng</p>';
  else if(qKind(q)==='fill')h+='<p class="question-level question-kind"><strong>Điền đáp án</strong></p>';
  return h;
}
function fillHTML(qi,reveal,interactive){
  var q=quizState.data[qi],a=shownAns(qi),val=typeof a==='string'?a:'',cls='fill-input',note='';
  if(reveal){
    if(a===undefined){cls+=' na';note='<p class="fill-key na">Bạn chưa trả lời.</p>'}
    else cls+=isRight(qi)?' ok':' bad';
    if(a===undefined||!isRight(qi))note+='<p class="fill-key"><strong>Đáp án đúng:</strong> '+esc(q.ans.join(' / '))+'</p>';
  }
  return '<div class="fillbox"><label class="fill-lab" for="fillInput">Câu trả lời của bạn</label>'+
    '<input id="fillInput" class="'+cls+'" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Nhập đáp án…" value="'+esc(val)+'"'+(interactive?'':' disabled')+'>'+note+'</div>';
}
export function optsHTML(qi,reveal,interactive){
  var q=quizState.data[qi],p=quizState.session.perm[qi],k=qKind(q);
  if(k==='fill')return fillHTML(qi,reveal,interactive);
  var chosen=shownAns(qi),multi=k==='multi';
  return '<div class="opts" role="'+(multi?'group':'radiogroup')+'" aria-label="'+(multi?'Chọn tất cả đáp án đúng':'Đáp án')+'">'+p.map(function(o,pos){
    var cls='opt'+(multi?' multi':''),sel=multi?(Array.isArray(chosen)&&chosen.indexOf(o)>=0):chosen===o,tag='',right=multi?q.ans.indexOf(o)>=0:o===q.ans;
    if(sel)cls+=' sel';
    if(reveal){if(right){cls+=' ok';tag='<span class="tag ok">Đáp án đúng</span>'}else if(sel){cls+=' bad';tag='<span class="tag bad">Bạn chọn</span>'}}
    return '<button type="button" class="'+cls+'" role="'+(multi?'checkbox':'radio')+'" aria-checked="'+sel+'" data-o="'+o+'"'+(interactive?'':' data-static aria-disabled="true" tabindex="-1"')+'>'+
      (multi?'<span class="box" aria-hidden="true"></span>':'<span class="let">'+(LET[pos]||String(pos+1))+'</span>')+'<span class="otxt">'+esc(q.opts[o])+'</span>'+tag+'</button>';
  }).join('')+'</div>';
}
function drawQuestion(){
  var qi=quizState.session.order[quizState.session.i],q=quizState.data[qi],k=qKind(q),practice=quizState.session.cfg.mode==='practice',locked=practice&&quizState.session.ans[qi]!==undefined,fb='',ctl='';
  if(locked){
    var right=isRight(qi),msg;
    if(right)msg='Chính xác.';
    else if(k==='multi'){var sel=quizState.session.ans[qi],hit=sel.filter(function(o){return q.ans.indexOf(o)>=0}).length,extra=sel.length-hit;msg='Chưa đúng. Bạn chọn đúng '+hit+'/'+q.ans.length+' đáp án'+(extra?' và chọn thừa '+extra+' đáp án':'')+'. Các đáp án đúng đã được tô xanh.'}
    else if(k==='fill')msg='Chưa đúng.';
    else{var pos=quizState.session.perm[qi].indexOf(q.ans);msg='Chưa đúng. Đáp án đúng là '+(LET[pos]||String(pos+1))+'.'}
    fb='<p class="fb '+(right?'ok':'bad')+'">'+msg+'</p>';
  }else if(practice&&k!=='single'){
    var d=shownAns(qi),ready=d!==undefined&&!(typeof d==='string'&&!d.trim());
    ctl='<div class="confirm-row"><button type="button" class="btn primary" id="confirmBtn" data-act="confirm"'+(ready?'':' disabled')+'><i class="ph ph-check-circle"></i> Kiểm tra đáp án</button><span class="hint">'+(k==='multi'?'Chọn tất cả đáp án đúng rồi bấm Kiểm tra.':'Nhập đáp án rồi bấm Kiểm tra (hoặc nhấn Enter).')+'</span></div>';
  }
  var last=quizState.session.i===quizState.session.order.length-1;
  var cardCls='card'+(ui.still?' still':(navDir?' slide-'+navDir:''));
  navDir='';
  $('#qwrap').innerHTML='<div class="quiz-context">'+esc(quizState.title)+(quizState.session.batch?' · Phần '+(quizState.session.batch.chunkIndex+1)+'/'+quizState.session.batch.chunks.length:'')+'</div><article class="'+cardCls+'">'+ 
    '<div class="meta"><span class="qno">Câu '+(quizState.session.i+1)+'<small>/'+quizState.session.order.length+'</small></span></div>'+ 
    (q.group&&q.group!=='Chưa phân nhóm'?'<p class="group">'+esc(q.group)+' &nbsp;(câu '+q.n+' trong file gốc)</p>':'')+ 
    qBody(q)+optsHTML(qi,locked,!locked)+ctl+fb+(locked?explanationHTML(q):'')+'</article>'+ 
    '<div class="actions"><button class="btn" data-act="prev"'+(quizState.session.i===0?' disabled':'')+'><i class="ph ph-arrow-left"></i> Câu trước</button>'+ 
    '<button class="btn flagbtn'+(quizState.session.flags[qi]?' on':'')+'" data-act="flag">'+'<i class="'+(quizState.session.flags[qi]?'ph-fill':'ph')+' ph-flag"></i> '+(quizState.session.flags[qi]?'Đã đánh dấu':'Đánh dấu')+'</button>'+ 
    '<button class="btn '+(last?'primary':'')+'" data-act="next">'+(last?'<i class="ph ph-check-circle"></i> Nộp bài':'Câu tiếp <i class="ph ph-arrow-right"></i>')+'</button></div>';
  if(k==='fill'&&!locked&&window.matchMedia&&window.matchMedia('(pointer:fine)').matches){
    var fi=$('#fillInput');if(fi){fi.focus({preventScroll:true});try{fi.setSelectionRange(fi.value.length,fi.value.length)}catch(e){}}
  }
}
function drawNav(){
  var practice=quizState.session.cfg.mode==='practice';
  $('#side').innerHTML='<div class="side-h"><strong>Danh sách câu'+(quizState.session.batch?' · Phần '+(quizState.session.batch.chunkIndex+1)+'/'+quizState.session.batch.chunks.length:'')+'</strong><button class="btn x" id="closeNav">Đóng</button></div><div class="grid">'+ 
  quizState.session.order.map(function(qi,pos){var cls=[],a=quizState.session.ans[qi];if(pos===quizState.session.i)cls.push('cur');if(a!==undefined)cls.push(practice?(isRight(qi)?'ok':'bad'):'done');if(quizState.session.flags[qi])cls.push('flag');return '<button class="'+cls.join(' ')+'" data-go="'+pos+'" aria-label="Câu '+(pos+1)+'">'+(pos+1)+'</button>'}).join('')+'</div><div class="legend">'+ 
  (practice?'<span><i class="l-ok"></i>Đúng</span><span><i class="l-bad"></i>Sai</span>':'<span><i class="l-done"></i>Đã trả lời</span>')+ 
  '<span><i></i>Chưa làm</span><span><i class="l-flag"></i>Đánh dấu</span></div>';
}
function drawTop(){
  var n=Object.keys(quizState.session.ans).length,t=quizState.session.order.length,doneBefore=0,total=t;
  if(quizState.session.batch){quizState.session.batch.results.forEach(function(r,i){if(i<quizState.session.batch.chunkIndex&&r)doneBefore+=r.c+r.w});total=quizState.session.batch.chunks.reduce(function(sum,chunk){return sum+chunk.length},0)}
  $('#pbar').style.width=((doneBefore+n)/total*100)+'%';$('#ptxt').textContent=quizState.session.batch?'Đã làm '+(doneBefore+n)+'/'+total:'Đã làm '+n+'/'+t;
}
function choose(o){
  if(quizState.session.submitted)return;var qi=quizState.session.order[quizState.session.i],k=qKind(quizState.data[qi]);
  if(k==='fill')return;
  if(k==='multi'){
    /* Nhiều đáp án: tích/bỏ tích tự do. Luyện tập: lưu nháp, chỉ chốt + hiện đáp án khi bấm "Kiểm tra". Thi thử: lưu thẳng. */
    var practice=quizState.session.cfg.mode==='practice';
    if(practice&&quizState.session.ans[qi]!==undefined)return;
    var store=practice?(quizState.session.draft=quizState.session.draft||{}):quizState.session.ans;
    var cur=Array.isArray(store[qi])?store[qi].slice():[],at=cur.indexOf(o);
    if(at>=0)cur.splice(at,1);else cur.push(o);
    cur.sort(function(a,b){return a-b});
    if(cur.length)store[qi]=cur;else delete store[qi];
    save();ui.still=1;drawQuestion();ui.still=0;drawNav();drawTop();return;
  }
  if(quizState.session.cfg.mode==='practice'){if(quizState.session.ans[qi]!==undefined)return;quizState.session.ans[qi]=o}else{if(quizState.session.ans[qi]===o)delete quizState.session.ans[qi];else quizState.session.ans[qi]=o}
  save();ui.still=1;drawQuestion();ui.still=0;drawNav();drawTop();
}
function fillInput(v){
  if(quizState.session.submitted)return;var qi=quizState.session.order[quizState.session.i];if(qKind(quizState.data[qi])!=='fill')return;
  var practice=quizState.session.cfg.mode==='practice';
  if(practice&&quizState.session.ans[qi]!==undefined)return;
  var store=practice?(quizState.session.draft=quizState.session.draft||{}):quizState.session.ans;
  if(v.trim())store[qi]=v;else delete store[qi];
  var b=$('#confirmBtn');if(b)b.disabled=!v.trim();
  save();drawNav();drawTop();
}
function confirmAnswer(){
  if(!quizState.session||quizState.session.submitted||quizState.session.cfg.mode!=='practice')return;var qi=quizState.session.order[quizState.session.i];
  if(quizState.session.ans[qi]!==undefined)return;
  var d=(quizState.session.draft||{})[qi];if(d===undefined||(typeof d==='string'&&!d.trim()))return;
  quizState.session.ans[qi]=typeof d==='string'?d.trim():d;delete quizState.session.draft[qi];
  save();ui.still=1;drawQuestion();ui.still=0;drawNav();drawTop();
}
function toggleFlag(){var qi=quizState.session.order[quizState.session.i];if(quizState.session.flags[qi])delete quizState.session.flags[qi];else quizState.session.flags[qi]=1;save();ui.still=1;drawQuestion();ui.still=0;drawNav()}
function go(i){if(i<0)return;if(i>=quizState.session.order.length){openSubmit();return}navDir=i>quizState.session.i?'next':(i<quizState.session.i?'prev':'');quizState.session.i=i;save();drawQuestion();drawNav();window.scrollTo(0,0)}
/* ---------- đồng hồ ---------- */
export function stopTimer(){if(timerId){clearInterval(timerId);timerId=null}}
function startTimer(){
  stopTimer();if(!quizState.session.endAt)return;
  var tick=function(){var left=quizState.session.endAt-Date.now(),el=$('#timer');if(el){el.textContent=fmt(left);el.classList.toggle('warn',left<5*60000)}if(left<=0){stopTimer();if(!quizState.session.submitted)submit(true)}};
  tick();timerId=setInterval(tick,1000);
}
function openSubmit(){
  var t=quizState.session.order.length,n=Object.keys(quizState.session.ans).length,un=t-n,fl=quizState.session.order.filter(function(qi){return quizState.session.flags[qi]}).length;
  openModal('<h3>Nộp bài?</h3><p>Đã trả lời <b>'+n+'/'+t+'</b> câu.</p>'+(un?'<p>Còn <b>'+un+'</b> câu chưa trả lời, các câu này tính là sai.</p>':'<p>Bạn đã trả lời tất cả các câu.</p>')+(fl?'<p>Có <b>'+fl+'</b> câu đang đánh dấu xem lại.</p>':'')+'<div class="btns"><button class="btn" id="mcancel">Làm tiếp</button><button class="btn primary" id="mok">Nộp bài</button></div>');
  $('#mcancel').onclick=closeModal;$('#mok').onclick=function(){closeModal();submit(false)};
}
export function initTest(){
$('#scrim').onclick=function(){document.body.classList.remove('nav-open')};
document.addEventListener('keydown',function(e){
  if(ui.modal){if(e.key==='Escape')closeModal();return}
  if(document.body.dataset.view!=='test'||e.ctrlKey||e.metaKey||e.altKey)return;
  var tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='SELECT'||tg==='TEXTAREA')return;
  var k=e.key.toLowerCase(),letters='abcd',nums='1234',pos=letters.indexOf(k);if(pos<0)pos=nums.indexOf(k);
  if(pos>=0&&quizState.session&&quizState.session.order.length){var qi=quizState.session.order[quizState.session.i];if(qKind(quizState.data[qi])==='single'&&quizState.session.perm[qi]&&pos<quizState.session.perm[qi].length)choose(quizState.session.perm[qi][pos])}
  else if(k==='arrowright'||k==='n')go(quizState.session.i+1);else if(k==='arrowleft'||k==='p')go(quizState.session.i-1);else if(k==='f')toggleFlag();
});
}
