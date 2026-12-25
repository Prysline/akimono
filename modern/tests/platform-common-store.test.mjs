/** The one file of COMMON_DIR content: whole states, one owner, no repair. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFileCommonStore as open} from '../src/platform/file-common-store.mjs';
const code=c=>e=>e.code===c;
test('shared files survive reopening and refuse a second owner or foreign changes',t=>{
 const directory=realpathSync(mkdtempSync(join(tmpdir(),'common-')));t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const file=join(directory,'common-files.json');
 assert.throws(()=>open({directory}),code('EXPLICIT_COMMON_STORE_REQUIRED'));assert.throws(()=>open({directory,mode:'open'}),code('COMMON_DIRECTORY_NOT_EXPECTED'));
 let store=open({directory,mode:'create'});assert.deepEqual(store.read('box'),{status:'absent'});
 assert.throws(()=>open({directory,mode:'open'}),code('COMMON_STORE_LOCKED'));
 store.write('box',{bytes:'一,行\n',mtime:5});store.write('board',{bytes:'',mtime:6});
 store.replace({pay:{bytes:'100\t-5\n',mtime:7},board:{bytes:'新\n',mtime:7}});store.replace({pay:null,taken:{bytes:'x',mtime:8}});
 assert.deepEqual([store.read('pay'),store.read('board').bytes,store.read('taken').bytes],[{status:'absent'},'新\n','x']);
 assert.throws(()=>store.replace({box:null,'../x':null}),code('INVALID_COMMON_FILE'));assert.throws(()=>store.replace({}),code('INVALID_COMMON_FILE'));store.write('board',{bytes:'',mtime:6});
 for(const name of ['','Box','../box','__proto__'])assert.throws(()=>store.read(name),code('INVALID_COMMON_FILE'));
 for(const bad of [{bytes:1,mtime:1},{bytes:'x',mtime:-1},{bytes:'x'},{bytes:'x'.repeat(1024*1024+1),mtime:1}])assert.throws(()=>store.write('box',bad),code('INVALID_COMMON_FILE'));
 assert.deepEqual(store.read('box'),{status:'present',bytes:'一,行\n',mtime:5});store.close();store.close();assert.throws(()=>store.read('box'),code('COMMON_STORE_CLOSED'));
 assert.deepEqual(readdirSync(directory),['common-files.json']);assert.throws(()=>open({directory,mode:'create'}),code('COMMON_DIRECTORY_NOT_EXPECTED'));
 // A write stopped before the rename leaves only its own temporary file.
 writeFileSync(join(directory,'.common-files-00000000-0000-4000-8000-000000000000.tmp'),'half');
 store=open({directory,mode:'open'});assert.deepEqual(store.read('board'),{status:'present',bytes:'',mtime:6});assert.equal(readdirSync(directory).length,2);
 writeFileSync(file,readFileSync(file,'utf8').replace('"mtime":5','"mtime":4'));
 assert.throws(()=>store.write('box',{bytes:'x',mtime:7}),code('COMMON_STORE_UNCERTAIN'));assert.throws(()=>store.close(),code('COMMON_STORE_UNCERTAIN'));
 rmSync(join(directory,'.common-files-lock'),{recursive:true});assert.throws(()=>open({directory,mode:'open'}),code('INVALID_COMMON_STORE'));
 // A refused start gives the directory back.
 assert.deepEqual(readdirSync(directory),['common-files.json']);mkdirSync(join(directory,'other'));assert.throws(()=>open({directory,mode:'open'}),code('COMMON_DIRECTORY_NOT_EXPECTED'));
});
