// Copies the files the game loads into dist/, ready to open or publish:  node tools/sync-dist.js
const {cpSync,mkdirSync,readdirSync,rmSync}=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..'), dist=path.join(root,'dist');
const runtime=[
  ...readdirSync(root).filter(f=>/\.(html|css|js|webp|jpg)$/.test(f)),
  ...readdirSync(path.join(root,'fonts')).filter(f=>/\.(woff2|txt)$/.test(f) && f!=='charset.txt').map(f=>path.join('fonts',f))
];
// Images left in dist/ after a rename or format change. Nothing else there is ever removed.
const staleImages=()=>readdirSync(dist).filter(f=>/\.(png|webp|jpg)$/.test(f) && !runtime.includes(f));
module.exports={runtime,staleImages};
if (require.main===module) {
  mkdirSync(path.join(dist,'fonts'),{recursive:true});
  for (const file of runtime) cpSync(path.join(root,file),path.join(dist,file));
  const stale=staleImages();
  for (const file of stale) rmSync(path.join(dist,file));
  console.log(runtime.length+' files synced'+(stale.length?', removed '+stale.join(', '):''));
}
