import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
test('인증: 확인 불일치 차단, 보기 전환, 한국어 오류, 로그인 기존 비밀번호 허용', async()=>{
 const dom=new JSDOM(await readFile(new URL('../auth.html',import.meta.url),'utf8'),{url:'http://localhost/auth.html',runScripts:'outside-only'});
 const w=dom.window; let ready, calls=0;
 w.h={init:async()=>{},$:s=>w.document.querySelector(s),$$:s=>[...w.document.querySelectorAll(s)],user:null,busy:async(f,fn)=>fn(),attempt:fn=>ready=fn(),db:{auth:{signUp:async()=>{calls++;return {error:{code:'email_not_confirmed'}}},signInWithPassword:async()=>{calls++;throw Error('Failed to fetch')}}}};
 const source=(await readFile(new URL('../js/auth.js',import.meta.url),'utf8')).replace(/^import[^;]+;/,()=>'const {init,$,$$,db,user,busy,attempt}=window.h;').replace('export function','function');
 w.eval(source); await ready;
 const f=w.document.querySelector('#auth-form');
 w.document.querySelector('[data-mode=signup]').click();
 f.elements.nickname.value='독자'; f.elements.email.value='reader@example.com';f.elements.password.value='Password123';f.elements.passwordConfirm.value='different';
 await f.onsubmit({preventDefault(){}}); assert.equal(calls,0);assert.match(w.document.querySelector('#auth-error').textContent,/일치하지/);
 const toggle=w.document.querySelector('[data-password=password]');toggle.click();assert.equal(f.elements.password.type,'text');toggle.click();assert.equal(f.elements.password.type,'password');
 f.elements.passwordConfirm.value='Password123';await f.onsubmit({preventDefault(){}});assert.equal(calls,1);assert.match(w.document.querySelector('#auth-error').textContent,/이메일 인증/);
 w.document.querySelector('[data-mode=login]').click();assert.equal(w.document.querySelector('#confirm-label').hidden,true);f.elements.password.value='short';await f.onsubmit({preventDefault(){}});assert.equal(calls,2);assert.match(w.document.querySelector('#auth-error').textContent,/인터넷 연결/);
 dom.window.close();
});
