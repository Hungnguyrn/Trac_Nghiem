/* Hộp thoại dùng chung (openModal, closeModal, progAlert) và cờ trạng thái giao diện `ui` */
import {$} from './utils.js';

export var ui={modal:false,filter:'all'};
/* ---------- hộp thoại ---------- */
export function openModal(html){ui.modal=true;var m=$('#modal');m.innerHTML='<div class="scrim2"><div class="dlg" role="dialog" aria-modal="true">'+html+'</div></div>';m.hidden=false;var b=m.querySelector('.btn.primary')||m.querySelector('.btn');if(b)b.focus()}
export function closeModal(){ui.modal=false;var m=$('#modal');m.hidden=true;m.innerHTML=''}
export function progAlert(title,msg){openModal('<h3>'+title+'</h3><p>'+msg+'</p><div class="btns"><button class="btn primary" id="pgok">Đóng</button></div>');$('#pgok').onclick=closeModal}
