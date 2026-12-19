const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const cli=path.join(__dirname,'stage-pages.cjs');
const run=out=>spawnSync(process.execPath,[cli,out],{encoding:'utf8'});
test('stages the iPhone overlay, its offline dependencies and no native code',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pdf-studio-stage-test-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const out=path.join(tmp,'site');
 const result=run(out);
 assert.equal(result.status,0,result.stderr);
 for(const name of ['index.html','sw.js','modules/offline-pdf-pack.js']){
  assert.deepEqual(fs.readFileSync(path.join(out,name)),fs.readFileSync(path.join(__dirname,name)));
 }
 const files=fs.readdirSync(out,{recursive:true}).map(String);
 assert.ok(files.includes('.nojekyll'));
 assert.ok(files.includes('vendor/tesseract/lang/ara.traineddata.gz'));
 assert.ok(files.includes('vendor/tesseract/lang/eng.traineddata.gz'));
 assert.ok(files.includes('vendor/pdf/LICENSE'));
 assert.deepEqual(files.filter(f=>/(android|flutter|capacitor|\.github|ios-review)/i.test(f)),[]);
 const sw=fs.readFileSync(path.join(out,'sw.js'),'utf8');
 for(const [,name] of sw.matchAll(/['"]\.\/([^'"]+)['"]/g)){
  assert.ok(fs.existsSync(path.join(out,name)),name);
 }
 assert.match(run(out).stderr,/already exists/);
 assert.match(run(path.join(__dirname,'must-not-create')).stderr,/outside the checkout/);
});
