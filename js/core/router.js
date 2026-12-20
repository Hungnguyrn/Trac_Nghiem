/* Điều hướng giữa các màn hình: view đăng ký vào router, nơi khác gọi qua router để không import vòng tròn. Gồm cả thanh chuyển Ôn lý thuyết ⇄ Trắc nghiệm */
import {nPosSave} from '../notes/state.js';

var views={};
export function register(map){Object.assign(views,map)}
export function showStart(){return views.start.apply(null,arguments)}
export function showTest(){return views.test.apply(null,arguments)}
export function showResult(){return views.result.apply(null,arguments)}
export function showNotes(){return views.notes.apply(null,arguments)}
/* thanh chuyển giữa ôn lý thuyết và làm trắc nghiệm */
export function modeSwitch(active){
  function b(k,icon,label){return '<button type="button" role="tab" data-sw="'+k+'" aria-selected="'+(active===k)+'"><i class="ph '+icon+'" aria-hidden="true"></i><span>'+label+'</span></button>'}
  return '<div class="modeswitch" role="tablist" aria-label="Chế độ học">'+b('notes','ph-book-open-text','Ôn lý thuyết')+b('quiz','ph-list-checks','Làm trắc nghiệm')+'</div>';
}
export function bindSwitch(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-sw]'),function(b){
    b.onclick=function(){
      var inNotes=document.body.dataset.view==='notes';
      if(b.dataset.sw==='notes'){if(!inNotes)showNotes()}
      else if(document.body.dataset.view!=='start'){nPosSave();showStart()}
    };
  });
}
