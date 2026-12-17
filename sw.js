const CACHE='explapp-pdf-studio-v51';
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
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg',...MODULE_SCRIPTS];
const CRITICAL_VENDOR=[
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'
];

function scriptTag(path){
 return `<script src="${path}"></script>`;
}

function closingBodyIndex(html){
 const expression=/<\/body\s*>/gi;
 let match;
 let last=-1;
 while((match=expression.exec(html)))last=match.index;
 return last;
}

function patchHtml(html){
 const tags=MODULE_SCRIPTS
  .filter(path=>!html.includes(path.replace(/^\.\//,'')))
  .map(scriptTag)
  .join('');
 if(!tags)return html;
 const index=closingBodyIndex(html);
 if(index<0)return `${html}${tags}`;
 return `${html.slice(0,index)}${tags}${html.slice(index)}`;
}

async function cacheCriticalVendor(cache){
 await Promise.allSettled(CRITICAL_VENDOR.map(async url=>{
  try{
   const response=await fetch(url,{mode:'cors',cache:'reload'});
   if(response?.ok)await cache.put(url,response.clone());
  }catch{}
 }));
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(CORE);
 await cacheCriticalVendor(cache);
 await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const ownCaches=(await caches.keys()).filter(key=>key.startsWith('explapp-pdf-studio-')&&key!==CACHE);
 await Promise.all(ownCaches.map(key=>caches.delete(key)));
 // Do not navigate client windows: an active tool can hold a chosen file or export.
 await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),scope=new URL(self.registration.scope);
 const local=url.origin===scope.origin&&url.href.startsWith(scope.href);
 if(!local&&!CRITICAL_VENDOR.includes(url.href))return;
 if(event.request.mode==='navigate'){
  const isEntry=(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html');
  if(!isEntry)return;
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE),response=await cache.match('./index.html');
   if(!response)return fetch(event.request);
   return new Response(patchHtml(await response.text()),{headers:{'Content-Type':'text/html; charset=utf-8'}});
  })());
  return;
 }
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),cached=await cache.match(event.request);
  if(cached)return cached;
  const response=await fetch(event.request);
  if(response.ok)try{await cache.put(event.request,response.clone())}catch{}
  return response;
 })());
});
