from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import os, subprocess
from playwright.sync_api import expect, sync_playwright
from reportlab.pdfgen.canvas import Canvas

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

review = Path(__file__).resolve().parent
with TemporaryDirectory() as td, sync_playwright() as p:
    td = Path(td)
    site = td/'site'
    subprocess.run(['node', str(review/'stage-pages.cjs'), str(site)], check=True)
    fixture = td/'original.pdf'
    pdf = Canvas(str(fixture), pagesize=(360, 540))
    pdf.drawString(40, 470, 'Unchanged page'); pdf.showPage()
    pdf.setPageRotation(90); pdf.drawString(40, 300, 'Rotated target'); pdf.showPage()
    pdf.save()
    original = fixture.read_bytes()
    server = ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet, directory=site))
    Thread(target=server.serve_forever,daemon=True).start()
    launch={'args':['--no-sandbox','--disable-gpu']}
    if os.environ.get('PDF_TEST_CHROMIUM'): launch['executable_path']=os.environ['PDF_TEST_CHROMIUM']
    browser=p.chromium.launch(**launch)
    try:
        for w in (320,390):
            c=browser.new_context(viewport={'width':w,'height':844},is_mobile=True,has_touch=True,accept_downloads=True,user_agent=p.devices["iPhone 13"]["user_agent"])
            pg=c.new_page(); errors=[]
            pg.on('pageerror', lambda err: errors.append(str(err)))
            pg.goto(f'http://127.0.0.1:{server.server_port}/')
            pg.wait_for_function('!!navigator.serviceWorker.controller')
            c.set_offline(True); pg.reload(wait_until='domcontentloaded')
            pg.locator('#files').set_input_files(fixture)
            expect(pg.locator('#info')).to_contain_text('2 صفحة')
            pg.locator('#openVisualSignature').click()
            pg.locator('#signatureShow').click()
            expect(pg.locator('#signatureStatus')).to_contain_text('ارسم توقيعًا')
            pg.locator('#signaturePage').fill('2')
            pad=pg.locator('#signaturePad').bounding_box()
            x,y=pad['x']+32,pad['y']+25
            pg.mouse.move(x,y);pg.mouse.down();pg.mouse.move(x+85,y+22,steps=11);pg.mouse.move(x+120,y+7,steps=7);pg.mouse.up()
            pg.locator('#signatureShow').click()
            expect(pg.locator('#signaturePreview')).to_be_visible()
            pg.locator('#signatureCorner').select_option('left-top')
            expect(pg.locator('#signatureSave')).to_be_disabled()
            pg.locator('#signatureShow').click(); expect(pg.locator('#signatureSave')).to_be_enabled()
            pg.locator('#signatureSave').click()
            result=pg.get_by_role('link',name='تنزيل original-signature.pdf')
            expect(result).to_be_visible()
            # Compare the rendered signature bin on the rotated target page plus unchanged first page.
            actual=pg.evaluate("""async () => {
              const dl=document.querySelector('#exportList a').href;
              const saved=await pdfjsLib.getDocument({isEvalSupported:false,data:await(await fetch(dl)).arrayBuffer()}).promise;
              const source=await pdfjsLib.getDocument({isEvalSupported:false,data:await document.querySelector('#files').files[0].arrayBuffer()}).promise;
              const pixels=async(doc,i)=>{
                const p=await doc.getPage(i),v=p.getViewport({scale:1}),c=document.createElement('canvas');
                c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);
                const ctx=c.getContext('2d');
                await p.render({canvasContext:ctx,viewport:v}).promise;
                let blue=0,leftTop=0;
                const rgb=ctx.getImageData(0,0,c.width,c.height).data;
                for(let y=0;y<c.height;y++) for(let x=0;x<c.width;x++){
                  const i=(y*c.width+x)*4;
                  if(rgb[i]<60 && rgb[i+2]>rgb[i]+30){blue++; if(x<c.width/2&&y<c.height/2) leftTop++;}
                }
                return [c.toDataURL(),blue,leftTop];
              };
              const a=await pixels(source,1),b=await pixels(saved,1),t=await pixels(saved,2);
              return {pageCount:saved.numPages,firstUnchanged:a[0]===b[0],blue:t[1],leftTop:t[2]};
            }""")
            assert actual['pageCount']==2 and actual['firstUnchanged'] and actual['blue']>=15 and actual['blue']==actual['leftTop'],actual
            assert fixture.read_bytes()==original
            assert not errors,errors
            print(f'PASS {w}: offline signature preview and export on rotated target page; first page and original unchanged',flush=True)
            c.close()
    finally:
        browser.close(); server.shutdown(); server.server_close()
