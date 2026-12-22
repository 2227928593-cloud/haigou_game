// Copies the files the game loads into dist/, ready to open or publish:  node tools/sync-dist.js
const {cpSync,mkdirSync,readdirSync}=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..'), dist=path.join(root,'dist');
const runtime=[
  ...readdirSync(root).filter(f=>/\.(html|css|js|png|jpg)$/.test(f)),
  ...readdirSync(path.join(root,'fonts')).filter(f=>f!=='charset.txt').map(f=>path.join('fonts',f))
];
module.exports=runtime;
if (require.main===module) {
  mkdirSync(path.join(dist,'fonts'),{recursive:true});
  for (const file of runtime) cpSync(path.join(root,file),path.join(dist,file));
  console.log(runtime.length+' files synced');
}
