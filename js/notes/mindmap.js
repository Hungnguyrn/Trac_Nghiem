/* Tải Markmap khi cần, vẽ, zoom/pan */
import {getMindmapColors} from '../core/theme.js';
import {$} from '../core/utils.js';
import {mdOutline} from './outline.js';
import {NU, nCur, nTitle} from './state.js';

/* ---------- Tải Markmap khi cần: d3 + markmap-view (không còn markmap-lib) ---------- */
var MM_D3='https://cdn.jsdelivr.net/npm/d3@7.9.0',MM_VIEW='https://cdn.jsdelivr.net/npm/markmap-view@0.18.12',MM_LOADING=null;
function nHasMarkmap(){return !!(window.d3&&window.markmap&&window.markmap.Markmap)}
function nLoadScript(src){
  return new Promise(function(resolve,reject){
    var s=document.createElement('script');
    s.src=src;s.onload=function(){resolve()};
    s.onerror=function(){s.remove();reject(new Error('Không tải được '+src))};
    document.head.appendChild(s);
  });
}
function nLoadMarkmap(){
  if(nHasMarkmap())return Promise.resolve();
  if(!MM_LOADING)MM_LOADING=nLoadScript(MM_D3).then(function(){return nLoadScript(MM_VIEW)}).then(function(){
    MM_LOADING=null;
    if(!nHasMarkmap())throw new Error('Thư viện đã tải nhưng thiếu markmap');
  }).catch(function(err){MM_LOADING=null;throw err});
  return MM_LOADING;
}
export function nRenderMap(svgSelector,wrapSelector){
  /* Dùng chung hàm vẽ cho bản soạn thảo và chế độ đọc. */
  svgSelector=svgSelector||'#nMap';wrapSelector=wrapSelector||'#nMapWrap';
  var svg=$(svgSelector),ta=$('#nText'),doc=nCur();if(!svg)return;
  var wrap=$(wrapSelector),hint=wrap&&(wrap.parentElement?wrap.parentElement.querySelector('.ned-map-hint'):null);
  function say(t){if(hint)hint.textContent=t}
  function clearMap(){
    var old=svg._markmapInstance;
    if(old&&typeof old.destroy==='function'){try{old.destroy()}catch(ignore){}}
    svg._markmapInstance=null;svg.innerHTML='';
  }
  var source=(ta?ta.value:(doc?doc.text:'')).trim();
  if(!source){clearMap();say('Tài liệu đang trống. Thêm tiêu đề hoặc danh sách Markdown để tạo sơ đồ.');return}
  var root=null;
  try{root=mdOutline(source,doc?nTitle(doc):'')}catch(err){root=null}
  if(!root||!root.children.length){clearMap();say('Chưa có gì để vẽ. Sơ đồ lấy từ tiêu đề (#, ##, ###) và danh sách (-); đoạn văn không lên sơ đồ.');return}
  if(!nHasMarkmap()){
    /* Lần đầu mở Mind map: tải thư viện rồi vẽ lại một lần với nội dung mới nhất. */
    var waiting=!!NU.mmPending;
    NU.mmPending={svg:svgSelector,wrap:wrapSelector};
    say('Đang tải thư viện sơ đồ…');
    if(waiting)return;
    nLoadMarkmap().then(function(){
      var p=NU.mmPending;NU.mmPending=null;
      if(p&&$(p.svg))nRenderMap(p.svg,p.wrap);
    },function(){
      NU.mmPending=null;
      say('Không tải được Markmap. Kiểm tra kết nối Internet rồi mở lại Mind map.');
    });
    return;
  }
  say('Bấm vào sơ đồ để chọn · ← ↑ → ↓ di chuyển · + / − thu phóng · 0 vừa khung');
  try{
    clearMap();
    var palette=getMindmapColors();
    var colorFn=function(node){
      var idx=0;
      if(node&&node.state&&typeof node.state.id==='number')idx=node.state.id;
      else if(node&&node.depth)idx=node.depth;
      return palette[Math.abs(idx)%palette.length];
    };
    var instance=window.markmap.Markmap.create(svg,{autoFit:true,duration:260,zoom:true,pan:true,color:colorFn},root);
    svg._markmapInstance=instance;svg._mapZoom=100;
    if(wrap){var slider=wrap.querySelector('[data-map-zoom]'),value=wrap.querySelector('[data-map-zoom-value]');if(slider)slider.value='100';if(value)value.textContent='100%';}
  }catch(err){
    svg.innerHTML='';
    say('Chưa tạo được sơ đồ. Hãy dùng tiêu đề Markdown (#, ##, ###) và danh sách (-).');
  }
}
function nMapInstance(wrap){
  var svg=wrap&&wrap.querySelector('svg');
  return svg&&svg._markmapInstance?{svg:svg,mm:svg._markmapInstance}:null;
}
function nMapSetZoom(wrap,target){
  var pair=nMapInstance(wrap);if(!pair)return;
  var svg=pair.svg,mm=pair.mm,next=Math.max(30,Math.min(400,Math.round(Number(target)/10)*10));
  var prev=Number(svg._mapZoom||100);
  if(next!==prev&&mm.svg&&mm.zoom){
    var factor=next/prev;
    try{var sel=mm.svg;if(typeof sel.transition==='function')sel.transition().duration(110).call(mm.zoom.scaleBy,factor);else sel.call(mm.zoom.scaleBy,factor);svg._mapZoom=next;}catch(err){return;}
  }
  var slider=wrap.querySelector('[data-map-zoom]'),value=wrap.querySelector('[data-map-zoom-value]');
  if(slider)slider.value=String(next);if(value)value.textContent=next+'%';
}
export function nMapAct(wrap,action){
  var pair=nMapInstance(wrap);if(!pair)return;
  var svg=pair.svg,mm=pair.mm;
  if(action==='zoom-in')nMapSetZoom(wrap,Number(svg._mapZoom||100)+10);
  else if(action==='zoom-out')nMapSetZoom(wrap,Number(svg._mapZoom||100)-10);
  else if(action==='fit'){
    if(typeof mm.fit==='function')mm.fit();svg._mapZoom=100;
    var slider=wrap.querySelector('[data-map-zoom]'),value=wrap.querySelector('[data-map-zoom-value]');if(slider)slider.value='100';if(value)value.textContent='100%';
  }else if(action==='left'||action==='right'||action==='up'||action==='down'){
    /* Arrow keys describe the direction the map content should move on screen.
       D3's transform translation feels inverted for this interaction, so invert
       the translation signs: Left moves the map left; Up moves it up. */
    if(mm.svg&&mm.zoom){var dx=action==='left'?75:action==='right'?-75:0,dy=action==='up'?75:action==='down'?-75:0;try{mm.svg.transition().duration(100).call(mm.zoom.translateBy,dx,dy)}catch(ignore){}}
  }
}
var _mmThemeBound=false;
export function nMapBind(){
  var root=$('#nmain');if(!root)return;
  if(!_mmThemeBound){
    _mmThemeBound=true;
    document.addEventListener('app-theme-change',function(){
      if(document.body.dataset.view!=='notes')return;
      var ned=$('#ned'),read=$('#nread');
      if(ned&&ned.dataset.pane==='map'&&$('#nMap')&&$('#nMap')._markmapInstance)nRenderMap('#nMap','#nMapWrap');
      else if(read&&read.dataset.pane==='map'&&$('#nReadMap')&&$('#nReadMap')._markmapInstance)nRenderMap('#nReadMap','#nReadMapWrap');
    });
  }
  Array.prototype.forEach.call(root.querySelectorAll('.ned-map'),function(wrap){wrap.onpointerdown=function(e){if(e.target&&e.target.closest&&e.target.closest('svg')){try{wrap.focus({preventScroll:true})}catch(ignore){wrap.focus()}}};});
  Array.prototype.forEach.call(root.querySelectorAll('[data-map-zoom]'),function(slider){slider.oninput=function(){nMapSetZoom(slider.closest('.ned-map'),Number(slider.value));};});
}
