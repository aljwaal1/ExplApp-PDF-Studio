(function(root){
 'use strict';
 const SHELL_CACHE='explapp-pdf-studio-ios-review-v3';
 const PACK_CACHE='explapp-pdf-ocr-pack-v1';
 const OCR_FILES=Object.freeze([
  './vendor/worker.min.js',
  './vendor/tesseract/core/tesseract-core-lstm.wasm.js',
  './vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js',
  './vendor/tesseract/lang/ara.traineddata.gz',
  './vendor/tesseract/lang/eng.traineddata.gz'
 ]);
 const appScope=locationLike=>new URL('.',locationLike);
 const workerOptions=(locationLike,options)=>({
  ...options,
  workerPath:new URL('./vendor/worker.min.js',appScope(locationLike)).href,
  workerBlobURL:false,
  corePath:new URL('./vendor/tesseract/core/',appScope(locationLike)).href,
  langPath:new URL('./vendor/tesseract/lang/',appScope(locationLike)).href
 });
 const native=()=>root.location?.protocol==='capacitor:'||root.Capacitor?.isNativePlatform?.()===true;
 function create({scope,open,fetcher}){
  const urls=OCR_FILES.map(path=>new URL(path,scope).href);
  let installPromise;
  const good=response=>Boolean(response?.ok&&response.status===200&&
   !/^\s*(?:text\/html|application\/xhtml\+xml)(?:\s*;|\s*$)/i.test(response.headers.get('content-type')||''));
  async function ready(){
   const cache=await open(PACK_CACHE);
   const hits=await Promise.all(urls.map(url=>cache.match(url)));
   return hits.every(good);
  }
  function install(progress=()=>{}){
   if(installPromise)return installPromise;
   installPromise=(async()=>{
    const cache=await open(PACK_CACHE);
    let finished=0;
    progress({finished,total:urls.length});
    for(const url of urls){
     if(!good(await cache.match(url))){
      const response=await fetcher(url,{redirect:'error',cache:'reload'});
      if(!good(response))throw new Error('تعذّر تنزيل ملف من حزمة OCR');
      await cache.put(url,response);
     }
     progress({finished:++finished,total:urls.length});
    }
   })().finally(()=>{installPromise=null});
   return installPromise;
  }
  return {ready,install};
 }
 function bind(){
  const panel=root.document.querySelector('#offlinePdfPack');
  if(!panel||native())return;
  const base=root.document.querySelector('#offlineBaseStatus');
  const status=root.document.querySelector('#offlineOcrStatus');
  const action=root.document.querySelector('#downloadOcrPack');
  panel.hidden=false;
  if(!root.caches||!root.navigator.serviceWorker){
   base.textContent='هذه البيئة لا تدعم تثبيت العمل دون اتصال.';
   action.disabled=true;
   return;
  }
  const controller=()=>Boolean(root.navigator.serviceWorker.controller);
  const pack=create({scope:appScope(root.location.href),open:name=>root.caches.open(name),fetcher:(...args)=>root.fetch(...args)});
  const refresh=async()=>{
   try{
    const installed=controller()&&await root.caches.has(SHELL_CACHE);
    base.textContent=installed?'أدوات PDF الأساسية جاهزة للعمل دون اتصال.':'جارٍ تجهيز الأدوات الأساسية؛ أبقِ التطبيق مفتوحًا ومتصلًا.';
    action.disabled=!installed;
    if(await pack.ready()){
     status.textContent='حزمة قراءة الصور العربية والإنجليزية محفوظة.';
     action.textContent='إعادة التحقق من حزمة OCR';
    }else{
     status.textContent='نزّل الحزمة مرة واحدة لتشغيل OCR على الصور دون اتصال.';
     action.textContent='تنزيل حزمة OCR';
    }
   }catch{status.textContent='تعذّر فحص التخزين على هذا الجهاز.'}
  };
  action.onclick=async()=>{
   action.disabled=true;
   try{
    await pack.install(({finished,total})=>{status.textContent='حزمة OCR: '+finished+' من '+total+' ملفات.'});
    await refresh();
   }catch{
    status.textContent='لم يكتمل التنزيل. تحقق من الاتصال والمساحة وأعد المحاولة؛ الملفات المكتملة محفوظة.';
    action.disabled=!controller();
   }
  };
  root.navigator.serviceWorker.addEventListener('controllerchange',refresh);
  root.addEventListener('pageshow',refresh);
  refresh();
 }
 if(typeof module==='object'&&module.exports)module.exports={PACK_CACHE,OCR_FILES,create,workerOptions};
 else{
  root.ExplAppOfflinePdfPack={SHELL_CACHE,PACK_CACHE,OCR_FILES};
  root.createStudioOcrWorker=(lang,oem,opts,config)=>{
   if(!root.Tesseract?.createWorker)throw Error('مكتبة OCR غير متوفرة');
   return root.Tesseract.createWorker(lang,oem,native()?opts:workerOptions(root.location.href,opts),config);
  };
  if(root.document)root.addEventListener('DOMContentLoaded',bind,{once:true});
 }
})(typeof self!=='undefined'?self:globalThis);
