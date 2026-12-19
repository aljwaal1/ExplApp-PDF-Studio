'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assets=require('./stage-assets.json');
function stage(destination){
 if(!destination)throw Error('Usage: node ios-review/stage-pages.cjs <new-directory>');
 const review=fs.realpathSync(__dirname),repo=path.dirname(review);
 const target=path.resolve(destination);
 const output=path.join(fs.realpathSync(path.dirname(target)),path.basename(target));
 if(output===repo||output.startsWith(repo+path.sep))throw Error('Output must be outside the checkout.');
 const copies=[...assets.root.map(name=>[repo,name]),...assets.overlay.map(name=>[review,name])];
 const seen=new Set();
 for(const [base,name] of copies){
  if(!/^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[-a-z0-9_./]+$/i.test(name)||name.startsWith('/')||
     /(?:^|\/)(?:android[^/]*|flutter[^/]*|capacitor[^/]*)(?:\/|$)/i.test(name)||seen.has(name)){
    throw Error('Unexpected asset: '+name);
  }
  seen.add(name);
  const source=path.join(base,name);
  if(fs.realpathSync(source)!==source||!fs.statSync(source).isFile())throw Error('Not a regular asset: '+name);
 }
 try{fs.mkdirSync(output);}catch(err){if(err.code==='EEXIST')throw Error('Output already exists.');throw err;}
 try{
  for(const [base,name] of copies){
   const dest=path.join(output,name);
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   fs.copyFileSync(path.join(base,name),dest,fs.constants.COPYFILE_EXCL);
  }
  fs.writeFileSync(path.join(output,'.nojekyll'),'',{flag:'wx'});
 }catch(err){fs.rmSync(output,{recursive:true,force:true});throw err;}
 return output;
}
try{console.log(stage(process.argv[2]));}catch(err){console.error(err.message);process.exitCode=1;}
