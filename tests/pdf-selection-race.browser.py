"""Offline regression using the real Studio picker and PDF tools at phone widths."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import environ
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from reportlab.pdfgen.canvas import Canvas


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=root.parent))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/{root.name}/'

try:
    with TemporaryDirectory() as folder, sync_playwright() as playwright:
        folder = Path(folder)
        for name, text, length in [('slow.pdf', 'Slow document', 1), ('newest.pdf', 'Newest document', 2)]:
            canvas = Canvas(str(folder / name))
            for i in range(length):
                canvas.drawString(30, 450, f'{text} page {i + 1}')
                canvas.showPage()
            canvas.save()
        (folder / 'invalid.pdf').write_bytes(b'%PDF-1.7\nThis is not a readable PDF.')
        launch = {'args': ['--no-sandbox', '--disable-gpu']}
        if environ.get('PDF_TEST_CHROMIUM'):
            launch['executable_path'] = environ['PDF_TEST_CHROMIUM']
        browser = playwright.chromium.launch(**launch)
        for width in (320, 390):
            context = browser.new_context(viewport={'width': width, 'height': 820},
                                          is_mobile=True, has_touch=True, accept_downloads=True)
            # Hold each slow file read until explicitly released, independent of machine speed.
            context.add_init_script("""
              (() => {
                const raw = Blob.prototype.arrayBuffer;
                const pending = [];
                File.prototype.arrayBuffer = function () {
                  if (this.name !== 'slow.pdf') return raw.call(this);
                  return new Promise((resolve, reject) => pending.push(() => raw.call(this).then(resolve, reject)));
                };
                window.pendingSlowReads = () => pending.length;
                window.releaseSlowReads = () => Promise.all(pending.splice(0).map(release => release()));
              })();
            """)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.goto(base)
            page.locator('#offlinePdfPack summary').click()
            expect(page.locator('#offlineBaseStatus')).to_contain_text('جاهزة', timeout=20000)
            context.set_offline(True)
            page.reload(wait_until='domcontentloaded')
            files = page.locator('#files')
            run = page.locator('#run')
            files.set_input_files(folder / 'slow.pdf')
            assert page.evaluate('pendingSlowReads()') > 0
            files.set_input_files(folder / 'newest.pdf')
            expect(page.locator('#info')).to_contain_text('newest.pdf')
            expect(run).to_be_enabled()
            page.evaluate('releaseSlowReads()')
            page.locator('#pages').fill('2')
            expect(page.locator('#pageSelectionHint')).to_contain_text('الصفحات المحددة (1): 2')
            expect(page.locator('[data-boundary-status="start"]')).to_contain_text('صفحة 2')
            expect(page.locator('#info')).to_contain_text('newest.pdf', timeout=2000)
            page.locator('#mode').select_option('connected')
            with page.expect_download() as result:
                run.click()
            data = list(Path(result.value.path()).read_bytes())
            actual = page.evaluate("""async data => {
              const doc = await pdfjsLib.getDocument({data:new Uint8Array(data),isEvalSupported:false}).promise;
              return (await (await doc.getPage(1)).getTextContent()).items.map(item => item.str).join(' ');
            }""", data)
            assert actual == 'Newest document page 2', actual

            files.set_input_files(folder / 'slow.pdf')
            expect(run).to_be_disabled()
            expect(page.locator('#splitBoundaryPreviewBox')).to_be_hidden()
            page.locator('#reset').click()
            page.evaluate('releaseSlowReads()')
            expect(page.locator('#info')).to_be_hidden()
            expect(run).to_be_disabled()

            files.set_input_files(folder / 'invalid.pdf')
            expect(page.locator('#msg')).to_contain_text('تعذّر فتح ملف PDF')
            expect(run).to_be_disabled()
            expect(page.locator('#info')).to_be_hidden()
            assert not errors, errors

            files.set_input_files(folder / 'newest.pdf')
            expect(run).to_be_enabled()
            expect(page.locator('#info')).to_contain_text('newest.pdf')
            assert page.evaluate('document.documentElement.scrollWidth') <= width
            assert not errors, errors
            print(f'PASS {width}px: offline newest source and preview agree; reset, invalid PDF and recovery')
            context.close()
        browser.close()
finally:
    server.shutdown()
