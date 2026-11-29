import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
test('중고 판매: 실제 책 키 통합, 타인 글 수정 숨김, 본인 글 수정과 메시지함',async()=>{
 const d=new JSDOM('<div id="page-content"></div>',{url:'http://localhost',runScripts:'outside-only'}),w=d.window;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 const filters=[];
 const listing={id:'a',seller_id:'seller',book_key:'yes24-42',book_title:'책',price:5000,grade:'A',description:'<script>bad</script>',delivery:'택배',status:'판매 중'};
 const query={select(){return this},eq(k,v){filters.push([k,v]);return this},order(){return this},then(resolve){resolve({data:[listing]})}};
 const h={db:{from:()=>query},user:{id:'buyer'},esc:s=>String(s??'').replace(/</g,'&lt;').replace(/>/g,'&gt;'),money:n=>n+'원',busy:async(_,f)=>f(),profileBy:()=>({nickname:'독자'})};
 w.h=h;
 let source=await readFile(new URL('../js/used-market.js',import.meta.url),'utf8');source=source.replace(/^import[^;]+;/,()=> 'const {db,user,esc,money,busy,profileBy}=window.h;').replace(/export /g,'');
 const mount=w.Function(source+';return mountUsedMarket;')();mount({id:'uuid',yes24_id:'42',title:'책'});await new Promise(r=>setTimeout(r,0));
 assert.ok(filters.some(([k,v])=>k==='book_key'&&v==='yes24-42'));
 assert.ok(w.document.querySelector('[data-chat]'));assert.equal(w.document.querySelector('[data-edit]'),null);assert.equal(w.document.querySelector('.used-card script'),null);
 w.document.querySelector('[data-sell]').click();assert.equal(w.document.querySelectorAll('select[name=grade] option').length,4);
 d.window.close();
});
