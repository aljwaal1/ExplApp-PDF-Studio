import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../modules/pdf-session-persistence.js',import.meta.url),'utf8').replace('window.ExplAppSession=Object.freeze({','window.ExplAppSession=Object.freeze({saveFile,');
function load(){
 const slots=new Map(),storage=new Map();let rejectDelete=false;
 const db={close(){},transaction(){const tx={objectStore(){return {
  put(record){if(record.blob instanceof Blob)throw Error('WebKit does not persist this file');queueMicrotask(()=>{slots.set(record.id,record);tx.oncomplete?.()});},
  get(key){const req={result:slots.get(key)};queueMicrotask(()=>req.onsuccess?.());return req;},
  delete(key){queueMicrotask(()=>{if(rejectDelete){tx.error=Error('storage denied');tx.onabort?.();tx.onerror?.()}else{slots.delete(key);tx.oncomplete?.()}});}
 }} };return tx;}};
 const indexedDB={open(){const req={result:db};queueMicrotask(()=>req.onsuccess?.());return req;}};
 const fileInput={files:[],dispatchEvent(){}};const metaLine={insertAdjacentHTML(){}};
 const bar={innerHTML:'',querySelector:()=>metaLine};
 const document={readyState:'loading',addEventListener(){},querySelector(s){return {'#files':fileInput,'#sessionPersistenceStyles':{},'#sessionMemoryBar':bar}[s]||null;}};
 class DataTransfer{files=[];items={add:file=>this.files.push(file)}}
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const window={indexedDB};
 vm.runInNewContext(source,{window,indexedDB,document,File,Blob,ArrayBuffer,Uint8Array,clearTimeout,localStorage,DataTransfer,Event});
 return {api:window.ExplAppSession,slots,fileInput,bar,denyDelete(){rejectDelete=true;}};
}
const pdf=(name='document.pdf')=>new File(['%PDF-1.7\nLocal sample'],name,{type:'application/pdf',lastModified:1});
test('uses portable bytes for browser-saved PDFs and migrates legacy Blob records',async()=>{
 const {api,slots,fileInput}=load();
 await api.saveFile(pdf('مستند.pdf'));
 assert.equal(api.getMeta().fileSaved,true);
 assert.ok(slots.get('last-pdf')?.data instanceof ArrayBuffer);
 await api.restoreLastFile({force:true});
 assert.equal(fileInput.files[0]?.name,'مستند.pdf');
 assert.equal(await fileInput.files[0].text(),'%PDF-1.7\nLocal sample');
 slots.set('last-pdf',{blob:pdf('legacy.pdf'),name:'legacy.pdf'});
 await api.restoreLastFile({force:true});
 assert.equal(fileInput.files[0]?.name,'legacy.pdf');
});
test('a renamed non-PDF does not overwrite the saved PDF',async()=>{
 const {api,slots}=load();
 await api.saveFile(pdf('last-good.pdf'));
 await api.saveFile(new File(['broken'],'not-a-pdf.pdf'));
 assert.equal(slots.get('last-pdf')?.name,'last-good.pdf');
 assert.equal(api.getMeta().fileName,'last-good.pdf');
});
test('clear does not report success when the storage transaction was denied',async()=>{
 const {api,slots,bar,denyDelete}=load();
 slots.set('last-pdf',{blob:pdf()});
 denyDelete();
 await api.clearSavedSession();
 assert.ok(slots.has('last-pdf'));
 assert.doesNotMatch(bar.innerHTML,/تم مسح/);
 assert.match(bar.innerHTML,/تعذر مسح/);
});
