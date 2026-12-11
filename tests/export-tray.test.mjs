import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
function fixture({native=false,ios=true}={}){
  const area={hidden:true,children:[],append(a){this.children.push(a);a.parent=this}};
  const els={
    '#exportTray':area,'#exportList':area,
    '#exportCount':{},'#exportStatus':{},
  };
  const doc={createElement(tag){return {tag,children:[],append(...a){this.children.push(...a)},setAttribute(){},remove(){this.parent.children.splice(this.parent.children.indexOf(this),1)}}}};
  const made=[],revoked=[];
  const window={Capacitor:{isNativePlatform:()=>native},ExplAppIOSCompat:{isIOS:()=>ios}};
  const start=html.indexOf('const exportEntries=[];');
  assert.notEqual(start,-1,'dedicated export tray must exist');
  vm.runInNewContext(html.slice(start,html.indexOf('function setupForegroundUpdates',start)),{window,Blob,RUN:{},document:doc,$:s=>els[s],navigator:{},URL:{createObjectURL:b=>(made.push(b),'blob:'+made.length),revokeObjectURL:u=>revoked.push(u)}});
  return {window,area,made,revoked,els};
}
test('native and non-iOS paths remain unchanged',()=>{
  for(const flags of [{native:true},{ios:false}]){const {window,made}=fixture(flags);assert.equal(window.ExplAppQueueExport('file','book.pdf','application/pdf'),false);assert.equal(made.length,0)}
});
test('real result bytes survive independently of tool output; disposal revokes the exact URL',async()=>{
  const {window,area,made,revoked}=fixture();
  assert.equal(window.ExplAppQueueExport(new Uint8Array([1,2,3]),'book.pdf','application/pdf'),true);
  assert.equal(made.length,1);assert.deepEqual([...new Uint8Array(await made[0].arrayBuffer())],[1,2,3]);
  assert.equal(area.children.length,1);assert.equal(area.hidden,false);
  const links=area.children[0].children.flatMap(a=>a.children);
  const link=links.find(a=>a.tag==='a');
  assert.equal(link.download,'book.pdf');assert.equal(link.href,'blob:1');
  links.find(a=>a.tag==='button').onclick();
  assert.equal(area.hidden,true);assert.deepEqual(revoked,['blob:1']);
});
test('empty payloads never produce a download, and extra results do not silently evict earlier ones',()=>{
  const {window,area,made}=fixture();
  assert.throws(()=>window.ExplAppQueueExport(new Uint8Array(),'empty.pdf','application/pdf'),/فارغ/);
  for(let n=0;n<3;n++)window.ExplAppQueueExport('test','same.pdf','application/pdf');
  assert.throws(()=>window.ExplAppQueueExport('test','other.pdf','application/pdf'),/3/);
  assert.equal(area.children.length,3);assert.equal(made.length,3);
});
