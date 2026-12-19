const {test}=require('node:test');
const assert=require('node:assert/strict');
const {placement,sign}=require('./modules/pdf-visual-signature.js');
const PDFLib=require('../vendor/pdf-lib.min.js');
const viewport={width:400,height:600,convertToPdfPoint:(x,y)=>[x,600-y]};
test('keeps a signature within the page, including rotated pages',()=>{
 const p=placement(viewport,200,50,'right-bottom');
 assert.ok(p.x>200&&p.x+p.width<400&&p.y>0&&p.height>0);
 const rotated=placement({...viewport,convertToPdfPoint:(x,y)=>[y,x]},200,50,'left-top');
 assert.equal(rotated.angle,90);
 assert.ok(rotated.width>0&&rotated.height>0);
 assert.throws(()=>placement(viewport,0,50,'right-bottom'));
});
test('stamps a copy on just the chosen page and preserves the source bytes',async()=>{
 const raw=await PDFLib.PDFDocument.create();
 raw.addPage([400,600]);raw.addPage([400,600]);
 const input=await raw.save(),original=input.slice();
 const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5CkAAAAASUVORK5CYII=';
 const result=await sign(PDFLib,input,2,'data:image/png;base64,'+png,placement(viewport,10,5,'right-bottom'));
 assert.deepEqual(input,original);
 assert.notDeepEqual(input,result);
 const doc=await PDFLib.PDFDocument.load(result);
 assert.equal(doc.getPageCount(),2);
 assert.equal(doc.getPage(0).node.Contents(),undefined);
 assert.ok(doc.getPage(1).node.Contents());
 await assert.rejects(sign(PDFLib,input,3,'data:image/png;base64,'+png,placement(viewport,10,5,'right-bottom')));
});
