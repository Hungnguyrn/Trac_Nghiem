/* Màn hình bắt đầu: nạp đề, chọn chế độ */
import {ui} from '../../core/modal.js';
import {bindSwitch, modeSwitch, showResult} from '../../core/router.js';
import {bindThemeSwitch, themeSwitchHTML} from '../../core/theme.js';
import {$, esc, hashText} from '../../core/utils.js';
import {TYPE} from '../constants.js';
import {resumeTest, scopeCount, startSession} from '../engine.js';
import {parseQuizText} from '../parser.js';
import {exportProgress, importProgress} from '../progress.js';
import {PREFS, clearSaved, load, quizState, savePack, savePrefs} from '../state.js';
import {stopTimer} from './test.js';

function readStartCfg(){
  var modeEl=document.querySelector('input[name=mode]:checked');
  return {
    mode:modeEl?modeEl.value:PREFS.mode,
    scope:$('#scope')?$('#scope').value:PREFS.scope,
    minutes:$('#mins')?+$('#mins').value:PREFS.minutes,
    shuffleQ:$('#shq')?$('#shq').checked:PREFS.shuffleQ,
    shuffleO:$('#sho')?$('#sho').checked:PREFS.shuffleO,
    batch50:$('#batch50')?$('#batch50').checked:PREFS.batch50
  };
}
function applyPrefsToForm(){
  var mode=PREFS.mode==='exam'?'exam':'practice';
  var modeRadio=document.querySelector('input[name=mode][value="'+mode+'"]');
  if(modeRadio)modeRadio.checked=true;
  var scope=$('#scope');
  if(scope){
    var want=String(PREFS.scope);
    if([].some.call(scope.options,function(o){return o.value===want}))scope.value=want;
    else scope.value='all';
  }
  var mins=$('#mins');
  if(mins){
    var m=String(PREFS.minutes);
    if([].some.call(mins.options,function(o){return o.value===m}))mins.value=m;
    else mins.value='0';
  }
  if($('#shq'))$('#shq').checked=!!PREFS.shuffleQ;
  if($('#sho'))$('#sho').checked=!!PREFS.shuffleO;
  if($('#batch50'))$('#batch50').checked=!!PREFS.batch50;
}
function bindPrefsControls(){
  function persist(){savePrefs(readStartCfg())}
  Array.prototype.forEach.call(document.querySelectorAll('input[name=mode]'),function(el){el.onchange=persist});
  ['scope','mins','shq','sho','batch50'].forEach(function(id){
    var el=$('#'+id);if(el)el.onchange=persist;
  });
}
/* ---------- trang bắt đầu và nạp bộ đề ---------- */
export function showStart(){
  stopTimer();ui.modal=false;document.body.dataset.view='start';document.body.classList.remove('nav-open');$('#top').hidden=true;$('#view').className='start-view';
  var saved=quizState.data.length?(quizState.session||load()):null;
  var resume='';
  if(saved){
    var done=Object.keys(saved.ans||{}).length,tot=saved.order.length;
    resume='<section class="panel resume"><h2>'+(saved.submitted?'Bài làm gần nhất đã nộp':'Bạn đang làm dở một bài')+'</h2>'+
      '<p>'+(saved.submitted?'Đã nộp bài với ':'Đã trả lời ')+done+'/'+tot+' câu trong phần hiện tại.</p>'+
      '<div class="row"><button class="btn primary" id="resume">'+(saved.submitted?'Xem lại kết quả':'Tiếp tục làm bài')+'</button>'+
      (saved.submitted?'':'<button class="btn" id="discard">Bỏ bài này</button>')+'</div></section>';
  }
  var title=quizState.title||'Chưa chọn bộ câu hỏi';
  var fileLine=quizState.filename?('Đang sử dụng: '+quizState.filename+' — '+quizState.data.length+' câu hỏi.'):'Chưa có file JSON nào được chọn.';
  $('#view').innerHTML=
    '<div class="start-top-bar"><div class="start-switch">'+modeSwitch('quiz')+'</div>'+themeSwitchHTML()+'</div>'+
    '<section class="hero start-hero"><p class="eyebrow">Bộ câu hỏi trắc nghiệm</p><h1>'+esc(title)+'</h1>'+ 
    '<div class="abcd" aria-hidden="true"><span style="--d:.05s">A</span><span style="--d:.12s">B</span><span class="on" style="--d:.19s">C</span><span style="--d:.26s">D</span></div>'+
    '<p class="lede">Nạp bộ câu hỏi từ file JSON bên ngoài. Tên bộ đề, nội dung câu hỏi, đáp án, mức độ và phần giải thích sẽ được lấy từ file đã chọn.</p></section>'+resume+
    '<section class="panel start-modes"><h2><i class="ph ph-target"></i> Chế độ làm bài</h2><div class="modes">'+
      '<label class="mode"><input type="radio" name="mode" value="practice"><b>Luyện tập</b><span>Chọn xong biết đúng/sai ngay, câu đã trả lời được khóa.</span></label>'+
      '<label class="mode"><input type="radio" name="mode" value="exam"><b>Thi thử</b><span>Chỉ biết kết quả sau khi nộp bài, được đổi đáp án tự do.</span></label>'+ 
    '</div></section>'+
    '<section class="panel start-options"><h2><i class="ph ph-sliders-horizontal"></i> Tùy chọn</h2><div class="row">'+
      '<div class="field"><label for="jsonFile"><i class="ph ph-file-code"></i> File bộ câu hỏi (.json)</label><input class="file-input" type="file" id="jsonFile" accept=".json,application/json,text/plain"><span class="hint" id="fileStatus">'+esc(fileLine)+'</span></div>'+ 
      '<div class="field"><label for="scope">Phạm vi mức độ</label><select id="scope"><option value="all">Tất cả mức độ ('+quizState.data.length+' câu)</option>'+ 
        [1,2,3].map(function(level){return '<option value="'+level+'">'+TYPE[level]+' ('+scopeCount(level)+' câu)</option>'}).join('')+'</select></div>'+ 
      '<div class="field"><label for="mins">Thời gian cho mỗi lượt</label><select id="mins"><option value="0">Không giới hạn</option><option value="30">30 phút</option><option value="60">60 phút</option><option value="90">90 phút</option><option value="120">120 phút</option></select></div>'+ 
      '<div class="field"><span class="lab">Trộn</span><label class="check"><input type="checkbox" id="shq"> Thứ tự câu hỏi</label><label class="check"><input type="checkbox" id="sho"> Thứ tự đáp án</label></div>'+ 
      '<div class="field"><span class="lab">Chia lượt làm bài</span><label class="check"><input type="checkbox" id="batch50"> Làm lần lượt từng phần 50 câu</label><span class="hint">Chế độ này dùng toàn bộ câu hỏi trong file, trộn theo tùy chọn rồi chia thành các phần 50 câu; phần cuối có thể ít hơn 50.</span></div>'+ 
    '</div></section>'+
    '<section class="panel start-progress"><h2><i class="ph ph-arrows-left-right"></i> Tiến độ giữa máy tính và điện thoại</h2><div class="row"><div class="field"><label for="progFile">Nạp tiến độ từ file (.json)</label><input class="file-input" type="file" id="progFile" accept=".json,application/json"></div><button class="btn" id="expProg"'+(saved?'':' disabled')+'>Xuất tiến độ hiện tại</button></div><span class="hint" id="progStatus">Nạp file bộ câu hỏi trước, sau đó nạp file tiến độ để làm tiếp.</span></section>'+
    '<div class="start start-actions"><button class="btn primary" id="go" '+(!quizState.data.length?'disabled':'')+'>Bắt đầu làm bài</button><span class="hint">Phím tắt: A–D chọn đáp án (câu 1 đáp án), ← → chuyển câu, F đánh dấu.</span></div>';
  $('#jsonFile').onchange=handleFileSelection;$('#progFile').onchange=function(e){var f=e.target.files&&e.target.files[0];if(f)importProgress(f);e.target.value=''};$('#expProg').onclick=exportProgress;
  applyPrefsToForm();
  bindPrefsControls();
  $('#go').onclick=function(){
    if(!quizState.data.length){setFileStatus('Trước tiên hãy chọn một file JSON hợp lệ.','error');return}
    var cfg=readStartCfg();
    savePrefs(cfg);
    startSession(cfg);
  };
  if($('#resume'))$('#resume').onclick=function(){quizState.session=saved;quizState.session.submitted?showResult():resumeTest()};
  if($('#discard'))$('#discard').onclick=function(){quizState.session=null;clearSaved();showStart()};
  bindSwitch();bindThemeSwitch($('#view'));window.scrollTo(0,0);
}
function setFileStatus(message,kind){var el=$('#fileStatus');if(el){el.textContent=message;el.classList.toggle('error-text',kind==='error')}}
function handleFileSelection(event){
  var file=event.target.files&&event.target.files[0];if(!file)return;
  var reader=new FileReader();
  reader.onerror=function(){setFileStatus('Không thể đọc file đã chọn.','error')};
  reader.onload=function(){
    try{
      var parsed=parseQuizText(String(reader.result||''),file.name);
      var newKey='quiz_session_v2_'+hashText(parsed.signature);
      if(newKey!==quizState.key){quizState.session=null;clearSaved()}
      quizState.data=parsed.questions;quizState.title=parsed.title;quizState.filename=file.name;quizState.signature=parsed.signature;quizState.key=newKey;
      document.title=quizState.title+' — Trắc nghiệm';
      savePack();
      /* Giữ tùy chọn mode/thời gian/trộn đã chọn; chỉ reset phạm vi nếu mức độ cũ không còn phù hợp */
      if(PREFS.scope!=='all'&&!quizState.data.some(function(q){return String(q.type)===String(PREFS.scope)}))PREFS.scope='all';
      showStart();
    }catch(err){setFileStatus('Không tải được file: '+(err&&err.message?err.message:String(err)),'error')}
  };
  reader.readAsText(file,'UTF-8');
}
