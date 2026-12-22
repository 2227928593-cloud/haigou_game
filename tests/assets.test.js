const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=file=>readFileSync(path.join(root,file),'utf8');

test('界面用到的字都在离线字体里，缺字时重跑 tools/build-fonts.py',()=>{
  const scripts=[...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).filter(f=>f!=='sound.js');
  const listed=read('tools/build-fonts.py').match(/SOURCES = \[(.*?)\]/s)[1];
  for (const file of scripts) assert.ok(listed.includes("'"+file+"'"),file+' 没有列入字体脚本');
  const packed=new Set(read('fonts/charset.txt'));
  const missing=new Set();
  for (const file of ['index.html',...scripts]) for (const char of read(file)) if (char>=' ' && !packed.has(char)) missing.add(char);
  assert.equal([...missing].join(''),'');
});

test('样式表和页面引用的本地文件都存在，不加载外部资源',()=>{
  const css=read('style.css'), html=read('index.html');
  const files=[...css.matchAll(/url\(([^)]+)\)/g),...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]).filter(f=>!f.startsWith('data:'));
  for (const file of files) {
    assert.ok(!/^(https?:)?\/\//.test(file),file);
    assert.ok(existsSync(path.join(root,file)),file+' 不存在');
  }
});

test('dist 与根目录的运行文件一致，不一致时运行 node tools/sync-dist.js',()=>{
  const {runtime,staleImages}=require('../tools/sync-dist.js');
  for (const file of runtime) {
    const copy=path.join(root,'dist',file);
    assert.ok(existsSync(copy),'dist 缺少 '+file);
    assert.ok(readFileSync(path.join(root,file)).equals(readFileSync(copy)),file+' 未同步');
  }
  assert.deepEqual(staleImages(),[]);
});
