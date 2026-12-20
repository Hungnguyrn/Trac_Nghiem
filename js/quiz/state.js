/* Trạng thái của phần trắc nghiệm (quizState) và lưu/nạp phiên, bộ đề, tùy chọn */
import {store} from '../core/storage.js';
import {hashText} from '../core/utils.js';
import {PACK_KEY, PREFS_KEY} from './constants.js';

export var quizState={
  data:[],            // danh sách câu hỏi đang nạp
  title:'',filename:'',signature:'',
  key:'quiz_session_v2_unloaded', // khóa lưu phiên, đổi theo bộ đề
  session:null        // phiên làm bài hiện tại
};
export var PREFS={mode:'practice',scope:'all',minutes:0,shuffleQ:false,shuffleO:false,batch50:false};
export function save(){try{if(quizState.session&&quizState.data.length)store.set(quizState.key,JSON.stringify(quizState.session))}catch(e){}}
export function load(){try{var r=store.get(quizState.key);if(!r)return null;var o=JSON.parse(r);if(o&&o.v===2&&Array.isArray(o.order)&&o.order.length)return o}catch(e){}return null}
export function clearSaved(){try{store.remove(quizState.key)}catch(e){}}
export function savePack(){
  try{
    if(!quizState.data.length){store.remove(PACK_KEY);return}
    store.set(PACK_KEY,JSON.stringify({
      v:1,title:quizState.title,filename:quizState.filename,signature:quizState.signature,questions:quizState.data,savedAt:new Date().toISOString()
    }));
  }catch(e){
    /* Bộ đề lớn có thể vượt quota localStorage — vẫn dùng trong phiên hiện tại */
    console.warn('Không lưu được bộ đề vào trình duyệt:',e&&e.message?e.message:e);
  }
}
export function loadPack(){
  try{
    var r=store.get(PACK_KEY);if(!r)return false;
    var o=JSON.parse(r);
    if(!o||o.v!==1||!Array.isArray(o.questions)||!o.questions.length)return false;
    quizState.data=o.questions;
    quizState.title=String(o.title||'Bộ câu hỏi');
    quizState.filename=String(o.filename||'');
    quizState.signature=String(o.signature||'');
    quizState.key='quiz_session_v2_'+hashText(quizState.signature||(quizState.title+quizState.data.length));
    document.title=quizState.title+' — Trắc nghiệm';
    return true;
  }catch(e){return false}
}
function clearPack(){try{store.remove(PACK_KEY)}catch(e){}}
export function loadPrefs(){
  try{
    var r=store.get(PREFS_KEY);if(!r)return;
    var o=JSON.parse(r);if(!o||typeof o!=='object')return;
    if(o.mode==='practice'||o.mode==='exam')PREFS.mode=o.mode;
    if(o.scope!=null)PREFS.scope=String(o.scope);
    if([0,30,60,90,120].indexOf(+o.minutes)>=0)PREFS.minutes=+o.minutes;
    PREFS.shuffleQ=!!o.shuffleQ;PREFS.shuffleO=!!o.shuffleO;PREFS.batch50=!!o.batch50;
  }catch(e){}
}
export function savePrefs(partial){
  if(partial&&typeof partial==='object'){
    if(partial.mode==='practice'||partial.mode==='exam')PREFS.mode=partial.mode;
    if(partial.scope!=null)PREFS.scope=String(partial.scope);
    if(partial.minutes!=null&&[0,30,60,90,120].indexOf(+partial.minutes)>=0)PREFS.minutes=+partial.minutes;
    if(partial.shuffleQ!=null)PREFS.shuffleQ=!!partial.shuffleQ;
    if(partial.shuffleO!=null)PREFS.shuffleO=!!partial.shuffleO;
    if(partial.batch50!=null)PREFS.batch50=!!partial.batch50;
  }
  try{store.set(PREFS_KEY,JSON.stringify(PREFS))}catch(e){}
}
