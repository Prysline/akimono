import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../local-ui/assets/',import.meta.url));
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
async function list(dir,prefix=''){
 const paths=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const rel=prefix+entry.name,absolute=join(dir,entry.name);
  assert.ok(entry.isFile()||entry.isDirectory(),'no symbolic or special asset '+rel);
  if(entry.isDirectory())paths.push(...await list(absolute,rel+'/'));else paths.push(rel);
 }
 return paths;
}
test('F20/F30 original raster bytes and added map shadow dimensions match pinned user manifests',async()=>{
 assert.equal(manifest.sourceArchiveSha256,'7d990b52d10b923bbbe0f2b504eb084b575706d8f410ac18459f20d9fdaf52b0');
 const keys=Object.keys(manifest.assets);
 assert.equal(manifest.mapArtDelta.sourceArchiveSha256,'a87ec9efbcbc3eceed44f46067442b047e5692e90794b412b81d973d303c45f1');
 const shadowNames=['arena-high','arena-low','army-high','army-low','consul','guild-high','guild-low','library','market','request'];
 const shadowKeys=shadowNames.map(n=>'preview-assets/map/shadows/'+n+'.png');
 assert.deepEqual(manifest.mapArtDelta.assets,shadowKeys);
 assert.equal(keys.length,308);
 assert.equal(keys.filter(k=>!shadowKeys.includes(k)).length,298);
 for(const [i,key] of shadowKeys.entries()){
   const meta=manifest.assets[key];
   assert.deepEqual([meta.width,meta.height],[i===4?248:i>=8?104:120,80]);
 }
 assert.deepEqual((await list(root)).sort(),[...keys,'manifest.json'].sort());
 for(const name of keys){
  assert.match(name,/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|gif)$/);
  const data=await readFile(join(root,name)),meta=manifest.assets[name];
  assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256,name);
  if(name.endsWith('.png')){
   assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);
   assert.equal(data.toString('ascii',12,16),'IHDR',name);
   assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[meta.width,meta.height],name);
  }else{
   assert.match(data.toString('ascii',0,6),/^GIF8[79]a$/);
   assert.deepEqual([data.readUInt16LE(6),data.readUInt16LE(8)],[meta.width,meta.height],name);
  }
 }
 for(let i=1;i<=79;i++)assert.deepEqual([manifest.assets['image/item-no-'+i+'.png'].width,manifest.assets['image/item-no-'+i+'.png'].height],[32,32]);
 for(let i=1;i<=25;i++)assert.deepEqual([manifest.assets['image/kao/kao'+i+'.png'].width,manifest.assets['image/kao/kao'+i+'.png'].height],[48,48]);
 for(const name of ['logo.gif','wall.png','preview-assets/map/grass.png','preview-assets/shop-c/scene/shop-c-background.png','preview-assets/shop-c/scene/shop-c-counter-front.png'])assert.ok(manifest.assets[name],name);
});
