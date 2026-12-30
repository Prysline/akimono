/** E-owned homepage files. F retains TLS, request guards and the exact
 * allowlist. No path derived from a browser request, no extra API route. */
import {readFileSync} from 'node:fs';
const files=Object.freeze([
 ['/','text/html; charset=utf-8','home.html'],
 ['/platform/guide','text/html; charset=utf-8','guide.html'],
 ['/platform/p05/home.css','text/css; charset=utf-8','home.css'],
 ['/platform/p05/home.js','text/javascript; charset=utf-8','home.js'],
 ['/platform/street-cards.js','text/javascript; charset=utf-8','street-cards.js'],
 ['/platform/street-cards.css','text/css; charset=utf-8','street-cards.css'],
 // Replace only this reviewed asset descriptor when the final hero is selected.
 ['/platform/p05/hero','image/svg+xml','assets/hero-map.svg'],
 ['/platform/p05/street-0.svg','image/svg+xml','assets/street-0.svg'],
 ['/platform/p05/street-1.svg','image/svg+xml','assets/street-1.svg'],
 ['/platform/p05/street-2.svg','image/svg+xml','assets/street-2.svg']
].map(Object.freeze));
export function readP05HomepageFiles(){
 return new Map(files.map(([route,type,file])=>[route,[type,readFileSync(new URL('./p05/'+file,import.meta.url))]]));
}
