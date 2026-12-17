const {test}=require('node:test');const assert=require('node:assert/strict');const {size,compress}=require('../modules/pdf-compression.js');
test('compression bounds raster dimensions and never exceeds 2x',()=>{
 assert.deepEqual(size(3000,1500,'compact'),{scale:.4,pixelWidth:1200,pixelHeight:600,jpeg:.63});
 assert.equal(size(500,700,'clear').scale,2);
 assert.throws(()=>size(0,100));
});
function fixture(){
 const pages=[];
 const doc={create:async()=>({embedJpg:async()=>({}),addPage(dims){pages.push(dims);return {drawImage(){}}},save:async()=>new Uint8Array(20)})};
 const pdf={numPages:2,async getPage(i){return{getViewport:()=>({width:300+i,height:450}),render:()=>({promise:Promise.resolve()})}}};
 const canvas={getContext:()=>({}),toBlob(cb){cb({size:4,type:'image/jpeg',arrayBuffer:async()=>new Uint8Array(4).buffer})}};
 return {pdf,doc,pages,canvas,canvasFactory:()=>canvas};
}
test('exports smaller file, retains order and page aspect, and releases canvas',async()=>{
 const f=fixture();const bytes=await compress(f.pdf,f.doc,{...f,sourceBytes:100});
 assert.equal(bytes.length,20);assert.deepEqual(f.pages,[[301,450],[302,450]]);
 assert.equal(f.canvas.width,0);
});
test('does not export a larger file and cancels a stale operation',async()=>{
 const f=fixture();assert.equal(await compress(f.pdf,f.doc,{...f,sourceBytes:10}),null);
 await assert.rejects(()=>compress(f.pdf,f.doc,{...f,sourceBytes:100,current:()=>false}),{name:'AbortError'});
});
