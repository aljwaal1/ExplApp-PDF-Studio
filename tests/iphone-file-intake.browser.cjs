const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const p = require('node:path');
const http = require('node:http');
const { test } = require('node:test');
const { webkit, devices } = require('playwright');

const vendor = process.env.PDF_UX_VENDOR;
const root = p.resolve(__dirname, '..');
const getType = name => ({'.html':'text/html;charset=utf-8','.js':'application/javascript','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[p.extname(name)] || 'application/octet-stream';
let run;
test.before(async () => {
  const vendorMap = {'pdf.min.js': 'pdf.min.js','pdf.worker.min.js':'pdf.worker.min.js','pdf-lib.min.js':'pdf-lib.min.js','jszip.min.js':'jszip.min.js'};
  const server = http.createServer(async (req,res) => {
    try {
      const match = new URL(req.url,'http://127.0.0.1').pathname;
      const isVendor = match.startsWith('/vendor/');
      const file = p.resolve(isVendor ? vendor : root, isVendor ? match.split('/').at(-1) : match.slice(1) || 'index.html');
      if(!file.startsWith((isVendor ? vendor : root) + p.sep))throw Error('invalid path');
      let body = await fs.readFile(file);
      if (p.extname(file) === '.html') body = body.toString().replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/[^/]+\/[^/]+\/([^'"]+)/g, (_a, name) => vendorMap[name] ? '/vendor/' + vendorMap[name] : '/vendor/optional.js')
        .replace('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js','/vendor/optional.js');
      res.writeHead(200, {'Content-Type':getType(file),'Cache-Control':'no-store'});
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  run={server,url:'http://127.0.0.1:'+server.address().port};
});
test.after(async()=>run?.server?.close());

for (const width of [320,390]) test('iPhone UI at ' + width + ': PDF → watermark → Photos → PDF',async t=>{
  const browser=await webkit.launch(process.env.PDF_UX_WEBKIT?{executablePath:process.env.PDF_UX_WEBKIT}:{});
  t.after(()=>browser.close());
  const context=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,viewport:{width,height:720},acceptDownloads:true});
  await context.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
  // Isolate the launch test from cache state across viewports.
  await context.route('**/sw.js', route=>route.fulfill({status:200,contentType:'application/javascript',body:'// test noop'}));
  const page=await context.newPage();const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>{errors.push(dialog.message());dialog.dismiss()});
  page.setDefaultTimeout(7500);
  await page.goto(run.url);
  await page.waitForFunction(()=>!!window.ExplAppIOSCompat&&!!window.PDFLib&&!!window.pdfjsLib&&!!document.querySelector('[data-image-pdf-entry]'));
  assert.ok(await page.locator('#install').isHidden());
  assert.ok(await page.locator('.app-install-cta').count()===0);
  const position=await page.evaluate(()=>({
    pick:document.querySelector('#pdfPicker').getBoundingClientRect().bottom,
    tools:document.querySelector('#toolsToolbar').getBoundingClientRect().top,
    w:document.documentElement.scrollWidth
  }));
  assert.ok(position.pick<position.tools&&position.pick<390&&position.w<=width);
  assert.match(await page.locator('#files').getAttribute('accept'),/application\/pdf/);

  const lib=require(p.join(vendor,'pdf-lib.min.js'));
  const original=await lib.PDFDocument.create();
  original.addPage([200,280]);original.addPage([245,315]);
  const pdfChooser=page.waitForEvent('filechooser');
  await page.locator('#files').tap();
  await (await pdfChooser).setFiles({name:'اختبار.pdf',mimeType:'application/pdf',buffer:Buffer.from(await original.save())});
  await page.waitForFunction(()=>!document.querySelector('#run').disabled&&document.querySelector('#info').textContent.includes('اختبار.pdf'));
  await page.locator('#toolsToggle').tap();
  await page.locator('[data-tool="stamp"]').tap();
  assert.match(await page.locator('#info').innerText(),/اختبار\.pdf/);
  assert.ok(await page.locator('#stampText').isVisible());
  assert.ok(await page.locator('#run').isEnabled());

  await page.locator('#photoSourceMode').tap();
  const images=page.locator('#imageFiles');
  assert.equal(await images.getAttribute('accept'),'image/*');
  assert.equal(await images.getAttribute('capture'),null);
  assert.match(await page.locator('#imagePicker').innerText(),/مكتبة الصور/);
  assert.ok(await page.locator('#pdfPicker').isHidden());
  // Cause mutations as the toolbar and live status do in daily use.
  await page.locator('#toolsSearch').fill('صور');
  assert.equal(await images.getAttribute('accept'),'image/*');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXB8AAAAASUVORK5CYII=','base64');
  const photoChooser=page.waitForEvent('filechooser');
  await images.tap();
  await (await photoChooser).setFiles([{name:'صفحة-1.png',mimeType:'image/png',buffer:png},{name:'صفحة-2.png',mimeType:'image/png',buffer:png}]);
  await page.waitForFunction(()=>document.querySelectorAll('.images-pdf-item').length===2);
  assert.equal(await images.getAttribute('accept'),'image/*');
  await page.locator('#run').tap();
  const result=page.locator('#exportList a[download]');
  await result.waitFor({state:'visible'});
  const data=await result.evaluate(async el=>Array.from(new Uint8Array(await (await fetch(el.href)).arrayBuffer())));
  assert.equal((await lib.PDFDocument.load(new Uint8Array(data))).getPageCount(),2);
  await page.locator('#pdfSourceMode').tap();
  assert.ok(await page.locator('#pdfPicker').isVisible());
  assert.equal(await page.locator('#files').getAttribute('accept'),'.pdf,application/pdf');
  assert.ok(await page.locator('#imagePicker').isHidden());
  assert.match(await page.locator('#info').innerText(),/اختبار\.pdf/);
  assert.ok(await result.isVisible());
  assert.deepEqual(errors,[]);
});
