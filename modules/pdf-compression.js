'use strict';
(function installCompression(g){
 const profiles={compact:{edge:1200,jpeg:.63},balanced:{edge:1600,jpeg:.76},clear:{edge:2000,jpeg:.86}};
 function size(width,height,profile='balanced'){
  if(!Object.prototype.hasOwnProperty.call(profiles,profile)||![width,height].every(n=>Number.isFinite(n)&&n>0))throw Error('أبعاد الصفحة أو جودة الضغط غير صالحة.');
  const {edge,jpeg}=profiles[profile],scale=Math.min(2,edge/Math.max(width,height));
  return {scale,pixelWidth:Math.max(1,Math.ceil(width*scale)),pixelHeight:Math.max(1,Math.ceil(height*scale)),jpeg};
 }
 async function compress(pdf,PDFDocument,{profile,sourceBytes,progress=()=>{},current=()=>true,canvasFactory=()=>g.document.createElement('canvas')}={}){
  if(!pdf||!Number.isInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>60||!Number.isFinite(sourceBytes)||sourceBytes>40*1024*1024||sourceBytes<=0)
   throw Error('للعمل على الآيفون اختر ملفًا لا يزيد على 60 صفحة و40 ميغابايت.');
  const check=()=>{if(!current())throw Object.assign(new Error('أُلغي ضغط الملف.'),{name:'AbortError'})};
  const out=await PDFDocument.create();
  let accumulated=0;
  for(let i=1;i<=pdf.numPages;i++){
   check();
   const page=await pdf.getPage(i), points=page.getViewport({scale:1}), dimensions=size(points.width,points.height,profile);
   const view=page.getViewport({scale:dimensions.scale}), c=canvasFactory();
   c.width=dimensions.pixelWidth;c.height=dimensions.pixelHeight;
   try{
    const ctx=c.getContext('2d',{alpha:false});
    if(!ctx)throw Error('لا يمكن تجهيز معاينة الصفحة.');
    progress(i,pdf.numPages);
    await page.render({canvasContext:ctx,viewport:view,background:'#ffffff'}).promise;
    check();
    const image=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',dimensions.jpeg));
    if(!image||image.type!=='image/jpeg')throw Error('تعذّر إنشاء صورة مضغوطة.');
    accumulated+=image.size;
    if(accumulated>=sourceBytes)return null;
    const jpg=await out.embedJpg(await image.arrayBuffer());
    out.addPage([points.width,points.height]).drawImage(jpg,{x:0,y:0,width:points.width,height:points.height});
   }finally{c.width=0;c.height=0;}
  }
  check();
  const bytes=await out.save();
  return bytes.byteLength<sourceBytes?bytes:null;
 }
 const api={size,compress};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ExplAppPdfCompression=api;
})(globalThis);
