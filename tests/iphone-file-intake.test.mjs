import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const intake = read('modules/ui-ios-compat.js');
const images = read('modules/images-to-pdf.js');

test('choose the source before scrolling through tools', () => {
  assert.ok(html.indexOf('id="drop"') < html.indexOf('id="tools"'));
  for (const id of ['pdfSourceMode', 'photoSourceMode']) {
    assert.ok(html.indexOf('id="' + id + '"') < html.indexOf('id="tools"') && html.includes('id="' + id + '"'));
  }
});

test('photo library uses a separate native image input without capture', () => {
  const match = html.match(/<input\b[^>]*\bid="imageFiles"[^>]*>/);
  assert.ok(match, 'there must be an independent photo input');
  assert.match(match[0], /accept="image\/\*"/);
  assert.doesNotMatch(match[0], /\bcapture\b/);
  assert.match(html, /for="imageFiles"[^>]*>[^<]*مكتبة الصور/);
  assert.match(html, /<input\b[^>]*\bid="files"[^>]*\baccept="\.pdf,application\/pdf"/);
  assert.match(images, /\$\('#imageFiles'\)\.addEventListener\('change'/);
});

test('the compatibility layer never overwrites an input accept value', () => {
  const attempts = [];
  let init;
  const input = {classList:{add(){}},setAttribute(name,value){attempts.push([name,value]);}};
  const document = {
    readyState:'loading',
    addEventListener(type, cb){if(type==='DOMContentLoaded')init=cb;},
    documentElement:{dataset:{}},
    querySelector:id=>({'#files':input,'#drop':{},'#iosFilePickerButton':{},'#iosCompatStyles':{}}[id])
  };
  const navigator={userAgent:'Mozilla/5.0 (iPhone) Safari',standalone:true};
  vm.runInNewContext(intake, {window:{navigator},document,navigator,setTimeout(){}});
  init();
  assert.equal(document.documentElement.dataset.ios,'1');
  assert.deepEqual(attempts, [], 'compatibility initialization must not rewrite a file mode');
});

test('compact install label remains available in the browser, hidden when standalone or native', () => {
  const button = {};
  const window = {navigator:{standalone:false},matchMedia:()=>({matches:false})};
  const document = {readyState:'loading',addEventListener(){},querySelector:id=>id==='#install'?button:null};
  vm.runInNewContext(read('modules/ui-app-install.js'), {window,document});
  window.ExplAppInstall.updateButton();
  assert.equal(button.hidden,false);
  window.navigator.standalone=true;
  window.ExplAppInstall.updateButton();
  assert.equal(button.hidden,true);
  window.navigator.standalone=false;
  window.Capacitor={isNativePlatform:()=>true};
  window.ExplAppInstall.updateButton();
  assert.equal(button.hidden,true);
  assert.match(html,/header #install\{[^}]*font-size:12px/);
});
