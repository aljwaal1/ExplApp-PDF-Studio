(function(root){
'use strict';
const corners=new Set(['left-top','right-top','left-bottom','right-bottom']);
function placement(view,inkWidth,inkHeight,corner){
 if(!corners.has(corner)||![view.width,view.height,inkWidth,inkHeight].every(x=>Number.isFinite(x)&&x>0))throw Error('موضع أو أبعاد التوقيع غير صالحة.');
 const margin=Math.min(view.width,view.height)*.045;
 const w=Math.min(view.width*.37,view.height*.16*inkWidth/inkHeight),h=w*inkHeight/inkWidth;
 const left=corner.startsWith('left')?margin:view.width-margin-w;
 const top=corner.endsWith('top')?margin:view.height-margin-h;
 const [x,y]=view.convertToPdfPoint(left,top+h);
 const [rx,ry]=view.convertToPdfPoint(left+w,top+h);
 const [tx,ty]=view.convertToPdfPoint(left,top);
 return {left,top,w,h,x,y,width:Math.hypot(rx-x,ry-y),height:Math.hypot(tx-x,ty-y),angle:Math.atan2(ry-y,rx-x)*180/Math.PI};
}
async function sign(lib,input,number,png,p){
 if(!Number.isSafeInteger(number)||number<1||typeof png!=='string'||!png.startsWith('data:image/png;base64,')||
    ![p.x,p.y,p.width,p.height,p.angle].every(Number.isFinite)||p.width<=0||p.height<=0)throw Error('إعدادات التوقيع غير صالحة.');
 const dst=await lib.PDFDocument.load(input.slice());
 if(number>dst.getPageCount())throw Error('رقم الصفحة غير صالح.');
 const ink=await dst.embedPng(png);
 dst.getPage(number-1).drawImage(ink,{x:p.x,y:p.y,width:p.width,height:p.height,rotate:lib.degrees(p.angle)});
 return dst.save();
}
function mount({getSource,queue,lib}){
 const $=id=>document.getElementById(id);
 const opener=$('openVisualSignature'),dlg=$('visualSignature'),pad=$('signaturePad'),preview=$('signaturePreview'),
   page=$('signaturePage'),corner=$('signatureCorner'),status=$('signatureStatus'),save=$('signatureSave');
 const ctx=pad.getContext('2d',{willReadFrequently:true});
 let source=null,pointer=null,last=null,drew=false,generation=0,ready=null,busy=false;
 function invalidate(){generation++;ready=null;save.disabled=true;}
 function clear(){ctx.clearRect(0,0,pad.width,pad.height);pointer=null;last=null;drew=false;invalidate();preview.hidden=true;}
 function point(e){const r=pad.getBoundingClientRect();return [Math.min(pad.width,Math.max(0,(e.clientX-r.left)*pad.width/r.width)),Math.min(pad.height,Math.max(0,(e.clientY-r.top)*pad.height/r.height))];}
 function stroke(a,b){ctx.lineWidth=6;ctx.strokeStyle='#112143';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 pad.addEventListener('pointerdown',e=>{
  if(pointer!==null||busy||e.button>0)return;e.preventDefault();pointer=e.pointerId;last=point(e);pad.setPointerCapture(pointer);invalidate();preview.hidden=true;
 });
 pad.addEventListener('pointermove',e=>{
  if(e.pointerId!==pointer)return;
  const next=point(e);
  if(Math.hypot(next[0]-last[0],next[1]-last[1])<1)return;
  stroke(last,next);last=next;drew=true;
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(e.pointerId===pointer){pointer=null;last=null;}});
 function crop(){
  if(!drew)return null;
  const data=ctx.getImageData(0,0,pad.width,pad.height).data;
  let x0=pad.width,y0=pad.height,x1=-1,y1=-1;
  for(let y=0;y<pad.height;y++)for(let x=0;x<pad.width;x++)if(data[(y*pad.width+x)*4+3]>24){
   x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1);
  }
  if(x1-x0<7&&y1-y0<7)return null;
  x0=Math.max(0,x0-3);y0=Math.max(0,y0-3);x1=Math.min(pad.width-1,x1+3);y1=Math.min(pad.height-1,y1+3);
  const img=document.createElement('canvas');img.width=x1-x0+1;img.height=y1-y0+1;
  img.getContext('2d').drawImage(pad,x0,y0,img.width,img.height,0,0,img.width,img.height);
  return img;
 }
 const current=()=>Boolean(source&&dlg.open&&getSource()?.file===source.file&&getSource()?.pdf===source.pdf);
 opener.addEventListener('click',()=>{
  if(dlg.open)return; source=getSource();
  if(!source){$('signatureEntryStatus').textContent='اختر ملف PDF واحدًا صالحًا أولًا.';return;}
  $('signatureEntryStatus').textContent='';clear();page.max=source.pdf.numPages;page.value=1;corner.value='right-bottom';status.textContent='ارسم توقيعك ثم اعرض المعاينة.';busy=false;page.disabled=corner.disabled=false;dlg.showModal();
 });
 $('signatureClear').addEventListener('click',()=>{if(!busy){clear();status.textContent='مُسح الرسم.';}});
 $('signatureClose').addEventListener('click',()=>dlg.close());
 dlg.addEventListener('close',()=>{clear();source=null;busy=false;opener.focus();});
 for(const el of [page,corner])el.addEventListener('input',()=>{invalidate();preview.hidden=true;});
 $('signatureShow').addEventListener('click',async()=>{
  if(busy)return;
  invalidate();preview.hidden=true;const seq=generation;
  if(!current()){status.textContent='تغيّر الملف. أغلق أداة التوقيع وافتحها مجددًا.';return;}
  const img=crop(),num=page.valueAsNumber,pos=corner.value;
  if(!img){status.textContent='ارسم توقيعًا واضحًا أولًا.';return;}
  if(!Number.isInteger(num)||num<1||num>source.pdf.numPages){status.textContent='اختر رقم صفحة صالحًا.';page.focus();return;}
  status.textContent='جارٍ تجهيز المعاينة…';
  try {
   const target=await source.pdf.getPage(num),original=target.getViewport({scale:1});
   const view=target.getViewport({scale:Math.min(560/original.width,700/original.height)});
   const thumb=document.createElement('canvas');thumb.width=Math.ceil(view.width);thumb.height=Math.ceil(view.height);
   const paint=thumb.getContext('2d');
   await target.render({canvasContext:paint,viewport:view}).promise;
   if(seq!==generation||!current())return;
   const p=placement(view,img.width,img.height,pos);
   paint.drawImage(img,p.left,p.top,p.w,p.h);
   preview.width=thumb.width;preview.height=thumb.height;preview.getContext('2d').drawImage(thumb,0,0);
   preview.hidden=false;ready={p,num,png:img.toDataURL('image/png')};save.disabled=false;status.textContent='راجع موضع التوقيع قبل إنشاء النسخة.';
  }catch(e){if(seq===generation&&current())status.textContent='تعذّرت معاينة الصفحة.';}
 });
 save.addEventListener('click',async()=>{
  if(busy||!ready||!current())return;
  const info=ready,seq=generation,chosen=source;busy=true;save.disabled=true;page.disabled=corner.disabled=true;status.textContent='جارٍ إنشاء نسخة موقّعة بصريًا…';
  try{
   const bytes=await chosen.file.arrayBuffer();
   const result=await sign(lib,bytes,info.num,info.png,info.p);
   if(seq!==generation||!current())return;
   queue(result,chosen.file.name.replace(/\.pdf$/i,'')+'-signature.pdf','application/pdf');
   dlg.close();
  }catch(e){if(seq===generation&&current())status.textContent=e.message||'تعذّر إنشاء النسخة.';}
  finally{if(source===chosen&&dlg.open){busy=false;page.disabled=corner.disabled=false;save.disabled=!ready;}}
 });
}
const api={placement,sign,mount};
if(typeof module==='object'&&module.exports)module.exports=api;else root.ExplAppVisualSignature=api;
})(globalThis);
