'use strict';
importScripts('./modules/offline-pdf-pack.js');
const {PACK_CACHE,OCR_FILES}=ExplAppOfflinePdfPack;
const CACHE='explapp-pdf-studio-ios-review-v5';
const MODULE_SCRIPTS=[
 './core/pdf-studio-utils.js',
 './modules/pdf-compression.js',
 './modules/pdf-excel-core.js',
 './modules/pdf-excel-dates.js',
 './modules/pdf-excel-identifiers.js',
 './ui/excel-preview.js',
 './modules/pdf-word-docx.js',
 './modules/images-to-pdf.js',
 './modules/pdf-to-html.js',
 './modules/pdf-markdown.js',
 './modules/pdf-search-advanced.js',
 './modules/pdf-ocr-advanced.js',
 './modules/pdf-tables-advanced.js',
 './modules/pdf-chapter-detection-enhanced.js',
 './modules/pdf-book-structure.js',
 './modules/pdf-boundary-previews.js',
 './modules/pdf-preview-zoom.js',
 './modules/ui-tools-refresh.js',
 './modules/pdf-watermark-numbering.js',
 './modules/pdf-session-persistence.js',
 './modules/ui-app-install.js',
 './modules/ui-ios-compat.js',
 './modules/pdf-existing-tools-enhanced.js',
 './excel-tool.js'
];

const CORE=['./explapp-reminders.js','./explapp-reminders.css','./explapp-base.v1.css','./explapp-ios.v1.css','./explapp-ui.v1.mjs','./index.html','./manifest.webmanifest','./icon.svg','./modules/offline-pdf-pack.js','./modules/pdf-visual-signature.js','./modules/pdf-merge-order.js',...MODULE_SCRIPTS,
 './vendor/pdf.min.js','./vendor/pdf.worker.min.js','./vendor/pdf-lib.min.js','./vendor/jszip.min.js',
 './vendor/xlsx.full.min.js','./vendor/tesseract.min.js'];
const scope=new URL(self.registration.scope);
const shellUrls=new Set(CORE.map(path=>new URL(path,scope).href));
const ocrUrls=new Set(OCR_FILES.map(path=>new URL(path,scope).href));
const entryPath=new URL('./index.html',scope).pathname;

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Fetch a coherent shell bundle; never mark an incomplete download as ready.
 try{
  await cache.addAll(CORE.map(path=>new Request(new URL(path,scope),{cache:'reload'})));
 }catch(error){
  await caches.delete(CACHE);
  throw error;
 }
 await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const own=(await caches.keys()).filter(key=>/^explapp-pdf-studio-ios-review-v[0-9]/.test(key)&&key!==CACHE);
 await Promise.all(own.map(key=>caches.delete(key)));
 await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==scope.origin)return;
 const key=url.origin+url.pathname;
 if(event.request.mode==='navigate'){
  if(url.pathname!==scope.pathname&&url.pathname!==entryPath)return;
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   return (await cache.match(new URL('./index.html',scope)))||fetch(event.request);
  })());
 }else if(shellUrls.has(key)||ocrUrls.has(key)){
  const name=shellUrls.has(key)?CACHE:PACK_CACHE;
  event.respondWith((async()=>{
   const cache=await caches.open(name);
   // Only the pack installer persists optional OCR binaries. On-demand online use doesn't claim the pack is complete.
   if(name===PACK_CACHE&&event.request.cache==='reload')return fetch(event.request);
   return (await cache.match(key))||fetch(event.request);
  })());
 }
});
