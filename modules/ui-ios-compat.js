(()=>{
'use strict';

const $=s=>document.querySelector(s);
const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent||'')||(/Macintosh/.test(navigator.userAgent||'')&&navigator.maxTouchPoints>1);
const isStandalone=()=>window.matchMedia?.('(display-mode: standalone)')?.matches===true||window.navigator.standalone===true;

function ensureStyles(){
  if($('#iosCompatStyles'))return;
  const style=document.createElement('style');
  style.id='iosCompatStyles';
  style.textContent=`
    .ios-runtime-warning{margin:10px 0;padding:10px 12px;border:1px solid #f3c97a;border-radius:12px;background:#fff8e8;color:#7a5200;font-size:12px;line-height:1.7}
    .ios-runtime-warning button{margin-top:8px;min-height:42px}
    button,.tool,.drop{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    @media(max-width:620px){.ios-file-button{width:100%}.ios-file-actions{display:block}}
  `;
  document.head.appendChild(style);
}

function showRuntimeWarning(message){
  if($('#iosRuntimeWarning'))return;
  const panel=document.querySelector('.panel');
  if(!panel)return;
  const box=document.createElement('div');
  box.id='iosRuntimeWarning';
  box.className='ios-runtime-warning';
  box.innerHTML=`<b>تعذر تجهيز محرك PDF بالكامل.</b><br>${message}<br><button type="button" class="primary" id="iosReloadApp">إعادة تحميل التطبيق</button>`;
  panel.insertAdjacentElement('afterbegin',box);
  $('#iosReloadApp')?.addEventListener('click',()=>location.reload());
}

function checkRuntime(){
  const missing=[];
  if(!window.pdfjsLib)missing.push('PDF.js');
  if(!window.PDFLib)missing.push('PDF-Lib');
  if(missing.length){
    showRuntimeWarning(`المكتبات غير الجاهزة: ${missing.join('، ')}. اتصل بالإنترنت واضغط «إعادة تحميل التطبيق» مرة واحدة.`);
    return false;
  }
  return true;
}

function hardenClicks(){
  document.addEventListener('touchstart',event=>{
    const target=event.target.closest('button,.tool,.drop,input,select');
    if(target)target.classList.add('ios-touching');
  },{passive:true});
  document.addEventListener('touchend',event=>{
    const target=event.target.closest('button,.tool,.drop,input,select');
    if(target)setTimeout(()=>target.classList.remove('ios-touching'),80);
  },{passive:true});
}

function markEnvironment(){
  document.documentElement.dataset.ios=isIOS()?'1':'0';
  document.documentElement.dataset.standalone=isStandalone()?'1':'0';
}

function init(){
  ensureStyles();
  markEnvironment();
  hardenClicks();
  setTimeout(checkRuntime,900);
}

window.ExplAppIOSCompat=Object.freeze({isIOS,isStandalone,checkRuntime});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
