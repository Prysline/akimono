import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readP05HomepageFiles} from '../src/platform/p05-home.mjs';
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
test('P05 homepage fixed allowlist, approved extracted SVG assets and CSP-safe markup',()=>{
 const files=readP05HomepageFiles();
 assert.deepEqual([...files.keys()],['/','/platform/guide','/platform/p05/home.css','/platform/p05/home.js','/platform/street-cards.js','/platform/street-cards.css','/platform/p05/hero','/platform/p05/street-0.svg','/platform/p05/street-1.svg','/platform/p05/street-2.svg']);
 const expected=['c5d588ca2a85e658eb170404c65de5c7f49b3b66','736d0b4c080798ddfab1bbff5f945950f19493f6','d90a0bae09ba49f3dfcd119408a317cab2148ddc','a1cd6bd3cfa8c7362d8d3548d98e3b6ddea8a74e'];
 for(const [i,route] of ['/platform/p05/hero','/platform/p05/street-0.svg','/platform/p05/street-1.svg','/platform/p05/street-2.svg'].entries()){
  assert.equal(files.get(route)[0],'image/svg+xml');assert.equal(blob(files.get(route)[1]),expected[i]);
 }
 const html=files.get('/')[1].toString(),css=files.get('/platform/p05/home.css')[1].toString(),js=files.get('/platform/p05/home.js')[1].toString();
 assert.match(html,/商人物語・商旅之扉/);assert.match(html,/商人登記簿/);assert.match(html,/探索商店街/);assert.match(html,/平台告示/);
 assert.match(html,/<form id="credentials" method="post" action="\/platform\/login">/);assert.match(html,/type="submit" disabled/);
 assert.doesNotMatch(html,/<dialog|<style|\sstyle=|\son\w+=|data-street=|示範帳號|候選街道|未接正式 API|data:image/);
 assert.doesNotMatch(html,/尚未接入|【/);assert.match(html,/可能全部重新開始/);
 const guide=files.get('/platform/guide')[1].toString();
 assert.equal(files.get('/platform/guide')[0],'text/html; charset=utf-8');assert.match(html,/<a href="\/platform\/guide">遊戲介紹<\/a>/);
 for(const street of ['標準街','烏龍麵街','海商街'])assert.match(guide,new RegExp('<th scope="row">'+street+'</th>'));
 assert.doesNotMatch(guide,/<script|<style|\sstyle=|\son\w+=|data:image/);
 assert.match(css,/--outer:#DBC29B/);assert.match(css,/--header:#62442E/);assert.match(css,/--paper:#F0E3CC/);assert.match(css,/2\.55fr/);assert.match(css,/@container \(max-width:650px\)/);
 assert.doesNotMatch(js,/localStorage|sessionStorage|document\.cookie|innerHTML|showModal/);
 assert.match(js,/wire\('master\/login',credentials\)/);assert.match(js,/wire\('streets'\)/);assert.match(js,/wire\('streets\/public'\)/);assert.doesNotMatch(js+files.get('/platform/street-cards.js')[1],/street\/select|innerHTML|document\.cookie/);assert.match(js,/X-Akimono-Csrf/);
 assert.equal(files.has('/platform/register'),false);assert.equal(files.has('/platform/streets'),false);assert.equal(files.has('/api/platform/streets'),false);
});
