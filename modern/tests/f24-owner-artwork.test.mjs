import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,html]=await Promise.all(['app.js','index.html'].map(n=>readFile(new URL('../local-ui/'+n,import.meta.url),'utf8')));
const manifest=JSON.parse(await readFile(new URL('../local-ui/assets/manifest.json',import.meta.url),'utf8'));
const start=app.indexOf('function sourceOwnerArtwork('),end=app.indexOf('function initSourceArtwork(',start);
const art=new Function(app.slice(start,end)+';return sourceOwnerArtwork;')();
test('F24 committed original portrait and job keys map only exact existing 48/32px assets',()=>{
 for(let i=1;i<=25;i++){const path=art({shop:{icon:i}}).portrait;assert.equal(path,'image/kao/kao'+i+'.png');assert.deepEqual([manifest.assets[path].width,manifest.assets[path].height],[48,48]);}
 for(const job of ['','armor','book','cow','drug','material','peddle','tool','weapon']){
  const path=art({shop:{job}}).job;assert.equal(path,'image/job/job'+job+'.gif');assert.deepEqual([manifest.assets[path].width,manifest.assets[path].height],[32,48]);
 }
});
test('F24 missing or invalid identities never create arbitrary URLs or random portraits',()=>{
 assert.deepEqual(art(null),{portrait:null,job:null});
 for(const icon of [0,26,'1',-1,null])assert.equal(art({shop:{icon}}).portrait,null);
 for(const job of ['guest','../secret','https://example.org/a','DRUG',1])assert.equal(art({shop:{job}}).job,null);
 for(const id of ['owner-portrait','balance-portrait','header-job-art','balance-job-art','owner-help-art'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(app,/renderIdentityArtwork\(s\);/);
 assert.doesNotMatch(app.slice(start,end),/Math\.random|fetch\(|call\(/);
});
