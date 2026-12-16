(()=>{
'use strict';
let active=false,exporting=false,photoGeneration=0;
let imageFiles=[];

const $=selector=>document.querySelector(selector);
const isImage=file=>file&&(/^image\//.test(file.type)||/\.(png|jpe?g|webp|heic|heif)$/i.test(file.name));
const safeName=value=>String(value||'images').replace(/[\\/:*?"<>|]/g,'_');

function addStyles(){
 if($('#imagesPdfStyles'))return;
 const style=document.createElement('style');
 style.id='imagesPdfStyles';
 style.textContent=`
 .images-pdf-list{display:grid;gap:8px;margin-top:10px}
 .images-pdf-item{display:grid;grid-template-columns:52px 1fr auto;gap:10px;align-items:center;border:1px solid var(--l);border-radius:12px;padding:8px;background:#fbfcff}
 .images-pdf-item img{width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid var(--l)}
 .images-pdf-item strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.images-pdf-item small{color:var(--m)}
 .images-pdf-controls{display:flex;gap:5px}.images-pdf-controls button{padding:6px 9px;min-width:44px;min-height:44px}
 @media(max-width:620px){.images-pdf-item{grid-template-columns:44px 1fr}.images-pdf-item img{width:44px;height:44px}.images-pdf-controls{grid-column:1/-1}.images-pdf-controls button{flex:1}}
 `;
 document.head.appendChild(style);
}

function optionsHtml(){
 return `<div class="row">
  <div class="field"><label for="imagePdfPage">حجم الصفحة</label><select id="imagePdfPage"><option value="auto">حسب حجم كل صورة</option><option value="a4">A4</option><option value="letter">Letter</option></select></div>
  <div class="field"><label for="imagePdfOrientation">اتجاه الصفحة</label><select id="imagePdfOrientation"><option value="auto">تلقائي</option><option value="portrait">عمودي</option><option value="landscape">أفقي</option></select></div>
  <div class="field"><label for="imagePdfMargin">الهامش</label><select id="imagePdfMargin"><option value="24">صغير</option><option value="42" selected>متوسط</option><option value="72">كبير</option><option value="0">بدون هامش</option></select></div>
  <div class="field"><label for="imagePdfQuality">جودة الصور</label><select id="imagePdfQuality"><option value="2400" selected>متوازنة</option><option value="1600">ملف أصغر</option><option value="3200">تفاصيل أعلى</option></select></div>
 </div><div class="note">يمكن ترتيب الصور قبل التحويل. تدعم JPG وPNG وWebP، وتبقى المعالجة على جهازك.</div><div id="imagesPdfList" class="images-pdf-list"></div>`;
}

function revokePreviews(){
 document.querySelectorAll('.images-pdf-item img[data-url]').forEach(img=>URL.revokeObjectURL(img.dataset.url));
}

function renderList(){
 const list=$('#imagesPdfList');
 if(!list)return;
 revokePreviews();
 list.innerHTML='';
 imageFiles.forEach((file,index)=>{
  const row=document.createElement('div');row.className='images-pdf-item';
  const img=document.createElement('img');const url=URL.createObjectURL(file);img.loading='lazy';img.decoding='async';img.src=url;img.dataset.url=url;img.alt='';
  const info=document.createElement('div');const name=document.createElement('strong');name.textContent=file.name;const size=document.createElement('small');size.textContent=`${(file.size/1048576).toFixed(2)} MB`;info.append(name,size);
  const controls=document.createElement('div');controls.className='images-pdf-controls';
  const up=document.createElement('button');up.type='button';up.textContent='↑';up.title='تحريك للأعلى';up.disabled=index===0;up.onclick=()=>{[imageFiles[index-1],imageFiles[index]]=[imageFiles[index],imageFiles[index-1]];renderList()};
  const down=document.createElement('button');down.type='button';down.textContent='↓';down.title='تحريك للأسفل';down.disabled=index===imageFiles.length-1;down.onclick=()=>{[imageFiles[index+1],imageFiles[index]]=[imageFiles[index],imageFiles[index+1]];renderList()};
  const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='حذف';remove.onclick=()=>{imageFiles.splice(index,1);renderList();updateState()};
  controls.append(up,down,remove);row.append(img,info,controls);list.appendChild(row);
 });
}

function updateState(){
 const info=$('#info'),run=$('#run');
 if(info){info.style.display=imageFiles.length?'block':'none';info.textContent=imageFiles.length?`تم اختيار ${imageFiles.length} صورة — اسحب أو اختر صورًا أخرى للإضافة`:''}
 if(run)run.disabled=exporting||!imageFiles.length;
}

function addFiles(files){
 const incoming=[...files].filter(isImage);
 if(!incoming.length){alert('اختر صور JPG أو PNG أو WebP');return}
 imageFiles.push(...incoming);renderList();updateState();
}

async function imageInfo(file){
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error(`تعذر قراءة الصورة: ${file.name}. جرّب حفظها بصيغة JPG أو PNG ثم أعد اختيارها.`));img.src=url});
  return {width:image.naturalWidth,height:image.naturalHeight,image};
 }finally{URL.revokeObjectURL(url)}
}

function rasterSize(width,height,maxEdge){
 const scale=Math.min(1,maxEdge/Math.max(width,height),Math.sqrt(6000000/(width*height)));
 return [Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale))];
}

async function imageForPdf(file,maxEdge){
 const {width,height,image}=await imageInfo(file);
 if(!width||!height)throw Error('لم يتمكن المتصفح من قراءة أبعاد الصورة');
 const canvas=document.createElement('canvas');
 [canvas.width,canvas.height]=rasterSize(width,height,maxEdge);
 const usePng=/^image\/(png|webp)$/i.test(file.type)||/\.(png|webp)$/i.test(file.name);
 const mime=usePng?'image/png':'image/jpeg';
 try{
  const context=canvas.getContext('2d',{alpha:usePng});
  if(!context)throw Error('ذاكرة غير كافية لمعالجة الصورة');
  if(!usePng){context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height)}
  // Drawing the decoded image keeps the orientation shown in Safari, unlike embedding original JPEG bytes.
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,0.9));
  if(!blob)throw Error(`تعذر تحويل الصورة: ${file.name}`);
  return {width:canvas.width,height:canvas.height,png:blob.type!=='image/jpeg',bytes:await blob.arrayBuffer()};
 }finally{canvas.width=1;canvas.height=1}
}

function pageDimensions(mode,orientation,width,height){
 let dimensions;
 if(mode==='a4')dimensions=[595.28,841.89];else if(mode==='letter')dimensions=[612,792];else dimensions=[Math.max(72,width),Math.max(72,height)];
 const shouldLandscape=orientation==='landscape'||(orientation==='auto'&&width>height);
 if(orientation==='portrait'||(!shouldLandscape&&dimensions[0]>dimensions[1]))dimensions=[Math.min(...dimensions),Math.max(...dimensions)];
 else if(shouldLandscape&&dimensions[0]<dimensions[1])dimensions=[dimensions[1],dimensions[0]];
 return dimensions;
}

async function buildPdf(generation){
 if(!imageFiles.length)throw Error('اختر صورة واحدة على الأقل');
 const files=imageFiles.slice(),maxEdge=Number($('#imagePdfQuality')?.value)||2400;
 const output=await PDFLib.PDFDocument.create();
 const mode=$('#imagePdfPage')?.value||'auto',orientation=$('#imagePdfOrientation')?.value||'auto',margin=Number($('#imagePdfMargin')?.value||42);
 for(let index=0;index<files.length;index++){
  if(generation!==photoGeneration)return;
  const file=files[index];
  if(typeof prog==='function')prog((index/files.length)*90,`إضافة الصورة ${index+1} من ${files.length}`);
  const {width,height,png,bytes}=await imageForPdf(file,maxEdge);
  if(generation!==photoGeneration)return;
  const embedded=png?await output.embedPng(bytes):await output.embedJpg(bytes);
  const [pageWidth,pageHeight]=pageDimensions(mode,orientation,width,height);const page=output.addPage([pageWidth,pageHeight]);
  const availableWidth=Math.max(1,pageWidth-margin*2),availableHeight=Math.max(1,pageHeight-margin*2);const scale=Math.min(availableWidth/embedded.width,availableHeight/embedded.height);const drawWidth=embedded.width*scale,drawHeight=embedded.height*scale;
  page.drawImage(embedded,{x:(pageWidth-drawWidth)/2,y:(pageHeight-drawHeight)/2,width:drawWidth,height:drawHeight});
 }
 const bytes=await output.save();if(generation!==photoGeneration)return;const base=safeName(files[0]?.name.replace(/\.[^.]+$/,'')||'images');
 if(typeof download==='function')download(bytes,`${base}-${files.length}-images.pdf`,'application/pdf');
 if(typeof prog==='function'){prog(100,'تم إنشاء PDF');setTimeout(()=>typeof hideProg==='function'&&hideProg(),900)}
}

function setSourceMode(images){
 for(const [id,pressed] of [['#photoSourceMode',images],['#pdfSourceMode',!images]]) $(id)?.setAttribute('aria-pressed',String(pressed));
 if($('#pdfPicker'))$('#pdfPicker').hidden=images;
 if($('#imagePicker'))$('#imagePicker').hidden=!images;
}

function activate(button){
 if(active)return;
 active=true;imageFiles=[];document.querySelectorAll('.tool').forEach(item=>item.classList.toggle('active',item===button));
 setSourceMode(true);
 $('#dropTitle').textContent='اختر صورة أو عدة صور';$('#dropHint').textContent='من مكتبة الصور، أو من «الملفات» إذا عرضها الآيفون';
 $('#options').innerHTML=optionsHtml();$('#results').innerHTML='';$('#preview').style.display='none';updateState();
}

function deactivate(){
 if(!active)return;
 active=false;photoGeneration++;imageFiles=[];revokePreviews();if($('#run')?.textContent==='جارٍ إنشاء PDF…')$('#run').textContent='تنفيذ';
 if($('#imageFiles'))$('#imageFiles').value='';
 setSourceMode(false);
}

function init(){
 addStyles();const tools=$('.tools');if(!tools||!$('#imageFiles')||tools.querySelector('[data-image-pdf-entry]'))return;
 const button=document.createElement('button');button.type='button';button.className='tool';button.dataset.imagePdfEntry='true';button.innerHTML='<b>🖼️ صور إلى PDF</b><span>ترتيب عدة صور وتحويلها</span>';button.onclick=event=>{event.stopImmediatePropagation();activate(button)};
 const imagesButton=tools.querySelector('[data-tool="images"]');tools.insertBefore(button,imagesButton||null);
 tools.addEventListener('click',event=>{const selected=event.target.closest('.tool');if(selected&&selected!==button&&!selected.dataset.imagePdfEntry)deactivate()},true);
 $('#photoSourceMode')?.addEventListener('click',()=>button.click());
 $('#pdfSourceMode')?.addEventListener('click',()=>{if(active)tools.querySelector('[data-tool="split"]')?.click()});
 $('#imageFiles').addEventListener('change',event=>{
  if(!active||!event.target.files?.length)return;
  addFiles(event.target.files);event.target.value='';
 });
 const drop=$('#drop');drop.addEventListener('drop',event=>{if(!active)return;event.preventDefault();event.stopImmediatePropagation();drop.classList.remove('drag');addFiles(event.dataTransfer.files)},true);
 $('#run').addEventListener('click',async event=>{if(!active)return;event.preventDefault();event.stopImmediatePropagation();if(exporting)return;exporting=true;let failure=null;const generation=photoGeneration;const run=$('#run'),label=run.textContent;const options=$('#options');try{run.textContent='جارٍ إنشاء PDF…';run.disabled=true;options?.setAttribute('aria-busy','true');await buildPdf(generation)}catch(error){failure=error.message||'تعذر إنشاء PDF'}finally{exporting=false;options?.removeAttribute('aria-busy');if(active){run.textContent=label;updateState();if(failure&&generation===photoGeneration){if(typeof hideProg==='function')hideProg();const info=$('#info');info.style.display='block';info.textContent=failure}}}},true);
 $('#reset').addEventListener('click',event=>{if(!active)return;event.stopImmediatePropagation();photoGeneration++;if(typeof hideProg==='function')hideProg();imageFiles=[];revokePreviews();$('#options').innerHTML=optionsHtml();updateState()},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();