"""End-to-end phone-sized offline verification with real PDF.js, PDF-lib and Tesseract."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from os import environ
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright, expect
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader

root = Path(__file__).resolve().parents[1]
httpd = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root.parent))
Thread(target=httpd.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{httpd.server_port}/{root.name}/'

with TemporaryDirectory() as t, sync_playwright() as p:
    work = Path(t)
    plain = work / 'plain.pdf'
    c = Canvas(str(plain), pagesize=(402, 280))
    for message in ['First text page', 'Second text page']:
        c.drawString(26, 140, message)
        c.showPage()
    c.save()
    pix = Image.new('RGB', (804, 560), 'white')
    ImageDraw.Draw(pix).text((34, 210), 'PAID IN FULL', fill='black',
                             font=ImageFont.truetype('DejaVuSans-Bold.ttf', 82))
    scan = work / 'scan.pdf'
    c = Canvas(str(scan), pagesize=(402, 280))
    c.drawImage(ImageReader(pix), 0, 0, 402, 280)
    c.showPage()
    c.save()
    opts = dict(args=['--no-sandbox','--disable-gpu'])
    if environ.get('PDF_TEST_CHROMIUM'):
        opts['executable_path'] = environ['PDF_TEST_CHROMIUM']
    browser = p.chromium.launch(**opts)
    for width in (320,390):
        # This is an iPhone-sized Chromium run, not a physical Safari test.
        app = browser.new_context(viewport={'width': width, 'height': 820},
                                  is_mobile=True, has_touch=True, accept_downloads=True)
        page = app.new_page()
        unsupported_requests = []
        errors = []
        page.on('request', lambda req: unsupported_requests.append(req.url) if not req.url.startswith(base) and not req.url.startswith(('blob:','data:')) else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base)
        page.locator('#offlinePdfPack summary').click()
        expect(page.locator('#offlineBaseStatus')).to_contain_text('جاهزة', timeout=20000)
        assert page.evaluate("caches.open('explapp-pdf-ocr-pack-v1').then(c=>c.keys()).then(a=>a.length)") == 0
        # Verify the core, including a downloaded split result, before installing OCR.
        app.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        page.locator('#files').set_input_files(plain)
        expect(page.locator('#run')).to_be_enabled()
        page.locator('#pages').fill('2')
        if page.locator('#mode').count():
            page.locator('#mode').select_option('connected')
        with page.expect_download() as first:
            page.locator('#run').click()
        result = Path(first.value.path()).read_bytes()
        assert result.startswith(b'%PDF-')
        pg = page.evaluate("async data=>(await PDFLib.PDFDocument.load(new Uint8Array(data))).getPageCount()",list(result))
        assert pg == 1, pg
        page.locator('[data-tool="merge"]').click()
        page.locator('#files').set_input_files([plain,scan])
        expect(page.locator('#run')).to_be_enabled()
        with page.expect_download() as merged:
            page.locator('#run').click()
        n = page.evaluate("async data=>(await PDFLib.PDFDocument.load(new Uint8Array(data))).getPageCount()", list(Path(merged.value.path()).read_bytes()))
        assert n == 3, n
        app.set_offline(False)
        if page.locator('#offlinePdfPack').get_attribute('open') is None:
            page.locator('#offlinePdfPack summary').click()
        page.locator('#downloadOcrPack').click()
        expect(page.locator('#offlineOcrStatus')).to_contain_text('محفوظة', timeout=30000)
        app.set_offline(True)
        page.reload(wait_until='domcontentloaded')
        if not page.locator('[data-tool="ocr"]').is_visible():
            page.locator('#toolsToggle').click()
        page.locator('[data-tool="ocr"]').click()
        page.locator('#files').set_input_files(scan)
        expect(page.locator('#run')).to_be_enabled()
        page.locator('#ocrLang').select_option('eng')
        page.locator('#ocrPageMode').select_option('all')
        with page.expect_download(timeout=60000) as ocr:
            page.locator('#run').click()
        result = Path(ocr.value.path()).read_text('utf-8')
        assert 'PAID IN FULL' in result, result
        assert page.evaluate('document.documentElement.scrollWidth') <= width
        assert not unsupported_requests, unsupported_requests
        assert not errors, errors
        print(f'PASS {width}px: same-origin core offline split+merge, staged OCR then offline scanned text; no external requests')
        app.close()
    browser.close()
httpd.shutdown()
