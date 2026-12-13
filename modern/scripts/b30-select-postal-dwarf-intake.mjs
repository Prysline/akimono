/** B-only exact selection helper, intended for an isolated GitHub Actions checkout.
 * No branch/ref mutation, no publisher, no HTTP, no authority creation.
 * Usage: node modern/scripts/b30-select-postal-dwarf-intake.mjs D|F <target-checkout> [--apply]
 * The target must have the fixed B source commit available as a Git object.
 * Default is preflight only; --apply stages only the absent reviewed files.
 */
import {readFileSync,lstatSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const m=JSON.parse(readFileSync(new URL('../docs/b-integration-candidates/b30-postal-dwarf-intake.json',import.meta.url),'utf8'));
const [label,directory,mode,...rest]=process.argv.slice(2);
if(!Object.hasOwn(m.targets,label)||!directory||(mode!==undefined&&mode!=='--apply')||rest.length)throw Error('exact target D/F and directory required');
const cwd=resolve(directory),target=m.targets[label],apply=mode==='--apply';
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024}).trim();
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const entry=(ref,path)=>{
 const line=git('ls-tree',ref,'--',path);
 if(!line)return null;
 const match=/^([0-7]+) blob ([a-f0-9]{40})\t(.+)$/.exec(line);
 check(match&&match[3]===path,'unexpected tree entry: '+path);
 return {mode:match[1],sha:match[2]};
};
check(git('rev-parse','HEAD')===target.head,'target HEAD changed');
check(git('rev-parse','HEAD^{tree}')===target.tree,'target tree changed');
check(git('rev-parse',m.source.head+'^{tree}')===m.source.tree,'B source tree changed');
check(git('status','--porcelain=v1','--untracked-files=all')==='','target checkout not clean');
check(m.files.length===33&&new Set(m.files.map(f=>f.path)).size===33,'manifest size');
const missing=[];
for(const f of m.files){
 const b=entry(m.source.head,f.path),t=entry(target.head,f.path);
 check(b&&b.sha===f.sha&&b.mode===f.mode,'B source pin '+f.path);
 if(f[label]==='same'){
  check(t&&t.sha===f.sha&&t.mode===f.mode,'shared target pin '+f.path);
  check(git('hash-object','--',f.path)===f.sha,'shared worktree pin '+f.path);
 }else{
  check(f[label]==='absent'&&!t,'target collision '+f.path);
  check(lstatSync(resolve(cwd,f.path),{throwIfNoEntry:false})===undefined,'target worktree collision '+f.path);
  missing.push(f.path);
 }
 console.log('PIN',f.path,f.sha,f[label]);
}
check(missing.length===23,'selection size');
console.log('TARGET',label,target.head,target.tree,'SOURCE',m.source.head,m.source.tree);
if(apply){
 // The complete preflight above precedes any index/worktree changes.
 git('restore','--source='+m.source.head,'--staged','--worktree','--',...missing);
 const actual=git('diff','--cached','--name-only').split('\n').sort();
 check(JSON.stringify(actual)===JSON.stringify([...missing].sort()),'unexpected selected paths');
 check(git('diff','--name-only')==='','unstaged changes');
 check(git('ls-files','--others','--exclude-standard')==='','untracked changes');
 const overlay=git('write-tree');
 for(const f of m.files){
  const a=entry(overlay,f.path);
  check(a&&a.sha===f.sha&&a.mode===f.mode&&git('hash-object','--',f.path)===f.sha,'overlay pin '+f.path);
 }
 console.log('OVERLAY_TREE',overlay,'ADDED',missing.length);
}else console.log('PREFLIGHT_ONLY',missing.length);
