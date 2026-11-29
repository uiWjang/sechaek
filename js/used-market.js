import {db,user,esc,money,busy,profileBy} from './common.js';
const unwrap = r => {if(r.error) throw r.error; return r.data;};
const fail = (el,e) => {el.textContent = ['42P01','PGRST205'].includes(e?.code) ? '중고 거래 DB 설정이 아직 적용되지 않았습니다.' : '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';};
const login = () => {if(user) return true; location.href='auth.html'; return false;};
function dialog(title) {
 const d=document.createElement('dialog');d.className='modal trade-dialog';d.setAttribute('aria-label',title);
 d.innerHTML=`<div class="section-head"><h2>${esc(title)}</h2><button type="button" data-dismiss aria-label="닫기">×</button></div><div data-body></div><p data-error class="auth-error" role="alert"></p>`;
 document.body.append(d);d.querySelector('[data-dismiss]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
}
export function mountUsedMarket(book) {
 const bookKey = book.yes24_id ? 'yes24-' + book.yes24_id : book.id;
 const host=document.createElement('section');host.className='panel used-market';host.innerHTML='<div class="section-head"><h2>이 책 중고 거래</h2><div class="row"><button type="button" data-inbox class="secondary-button">내 거래 메시지</button><button type="button" data-sell class="button">판매 글 쓰기</button></div></div><p class="tiny">S 거의 새 책 · A 사용감 적음 · B 필기·접힘 있음 · C 사용감 많음</p><div data-listings></div>';
 document.querySelector('#page-content').append(host);
 let listings=[];const list=host.querySelector('[data-listings]');
 async function refresh(){
  list.innerHTML='<p class="loading-state" role="status">판매 글을 불러오는 중입니다.</p>';
  try {listings=unwrap(await db.from('used_listings').select('*').eq('book_key',bookKey).order('created_at',{ascending:false}));
   list.innerHTML=listings.map(l=>`<article class="used-card">${l.photo ? `<img src="${esc(l.photo)}" alt="판매자가 올린 실제 책 사진">`:''}<div><span class="eyebrow">${esc(l.status)} · ${l.grade}급</span><h3>${money(l.price)}</h3><p>${esc(profileBy(l.seller_id)?.nickname || '판매자')} · ${esc(l.delivery)}</p><p class="trade-description">${esc(l.description)}</p><div class="row">${l.seller_id===user?.id ? `<button class="text-button" data-edit="${l.id}">수정</button><button class="text-button" data-delete="${l.id}">삭제</button>`:`<button class="button" data-chat="${l.id}" ${l.status!=='판매 중'?'disabled':''}>비공개 구매 문의</button>`}</div></div></article>`).join('') || '<p>아직 판매 글이 없습니다.</p>';
  } catch(e){fail(list,e);const retry=document.createElement('button');retry.textContent='다시 시도';retry.onclick=refresh;list.append(retry);}
 }
 function editor(existing){
  if(!login())return;
  const d=dialog(existing?'판매 글 수정':'중고 책 판매');const body=d.querySelector('[data-body]');
  body.innerHTML=`<form class="form-stack"><p>${esc(book.title)}</p><label>판매 가격 (원)<input name="price" inputmode="numeric" pattern="[0-9]+" maxlength="8" required value="${existing?.price??''}"></label><label>상태 등급<select name="grade"><option>S</option><option>A</option><option>B</option><option>C</option></select></label><label>거래 방법<select name="delivery"><option>택배</option><option>직거래</option><option>택배·직거래</option></select></label><label>상태 설명<textarea name="description" required maxlength="3000" placeholder="필기, 얼룩, 접힘과 배송비 등을 알려 주세요.">${esc(existing?.description||'')}</textarea></label><label>실제 책 사진<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><p class="tiny">JPG·PNG·WebP, 10MB 이하. 새 사진을 고르지 않으면 기존 사진이 유지됩니다.</p><label>거래 상태<select name="status"><option>판매 중</option><option>예약 중</option><option>판매 완료</option></select></label><button class="button">저장</button></form>`;
  const f=body.querySelector('form');for(const k of ['grade','delivery','status'])if(existing)f.elements[k].value=existing[k];
  f.elements.price.oninput=e=>e.target.value=e.target.value.replace(/[^0-9]/g,'');
  f.onsubmit=async e=>{e.preventDefault();if(f.dataset.busy)return;const values=Object.fromEntries(new FormData(f));await busy(f,async()=>{
   try{let photo=existing?.photo||null;const file=f.elements.photo.files[0];
    if(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760)throw Error('photo');const bitmap=await createImageBitmap(file);const c=document.createElement('canvas');const ratio=Math.min(1,800/Math.max(bitmap.width,bitmap.height));c.width=Math.round(bitmap.width*ratio);c.height=Math.round(bitmap.height*ratio);const ctx=c.getContext('2d');ctx.fillStyle='#fbf9f5';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();photo=c.toDataURL('image/jpeg',.75);if(photo.length>=800000)throw Error('photo');}
    const row={price:Number(values.price),grade:values.grade,delivery:values.delivery,description:values.description.trim(),status:values.status,photo};
    if(!row.description)throw Error('description');
    unwrap(existing?await db.from('used_listings').update(row).eq('id',existing.id).eq('seller_id',user.id):await db.from('used_listings').insert({...row,seller_id:user.id,book_key:bookKey,book_title:book.title}));d.close();await refresh();
   }catch(error){if(error.message==='photo')d.querySelector('[data-error]').textContent='사진 크기와 파일 형식을 확인해 주세요.';else fail(d.querySelector('[data-error]'),error);}
  });};
 }
 host.querySelector('[data-sell]').onclick=()=>editor();host.querySelector('[data-inbox]').onclick=openTradeInbox;
 list.onclick=async e=>{const btn=e.target.closest('button');if(!btn)return;const l=listings.find(x=>x.id===(btn.dataset.edit||btn.dataset.delete||btn.dataset.chat));if(!l)return;
  if(btn.dataset.edit)return editor(l);
  if(btn.dataset.delete){if(!confirm('판매 글과 연결된 거래 대화를 삭제할까요?'))return;await busy(btn.parentElement,async()=>{try{unwrap(await db.from('used_listings').delete().eq('id',l.id).eq('seller_id',user.id));await refresh();}catch(error){fail(list,error);}});return;}
  if(!login())return;
  await busy(btn.parentElement,async()=>{try{let thread=unwrap(await db.from('trade_threads').select('*').eq('listing_id',l.id).eq('buyer_id',user.id).maybeSingle());if(!thread){const r=await db.from('trade_threads').insert({listing_id:l.id,seller_id:l.seller_id,buyer_id:user.id}).select().single();if(r.error?.code==='23505')thread=unwrap(await db.from('trade_threads').select('*').eq('listing_id',l.id).eq('buyer_id',user.id).single());else thread=unwrap(r);}openChat(thread,l.book_title);}catch(error){fail(list,error);}});
 };
 refresh();
}
export async function openTradeInbox(){
 if(!login())return;const d=dialog('내 거래 메시지'),body=d.querySelector('[data-body]');body.innerHTML='<p class="loading-state" role="status">대화를 불러오는 중입니다.</p>';
 try{const threads=unwrap(await db.from('trade_threads').select('*,used_listings(book_title,status)').order('created_at',{ascending:false}));body.innerHTML=threads.map(t=>`<button type="button" class="trade-thread secondary-button" data-thread="${t.id}"><strong>${esc(t.used_listings?.book_title || '중고 거래')}</strong><span>${t.seller_id===user.id?'판매 문의':'구매 문의'} · ${esc(profileBy(t.seller_id===user.id?t.buyer_id:t.seller_id)?.nickname||'상대방')}</span></button>`).join('')||'<p>아직 거래 대화가 없습니다.</p>';body.onclick=e=>{const b=e.target.closest('[data-thread]');const t=threads.find(t=>t.id===b?.dataset.thread);if(t)openChat(t,t.used_listings?.book_title||'중고 거래');};}catch(e){fail(body,e);}
}
function openChat(thread,title){
 const d=dialog(title+' · 비공개 대화'),body=d.querySelector('[data-body]');body.innerHTML='<div class="trade-messages" role="log" aria-label="거래 대화"></div><form class="form-stack"><label>메시지<textarea name="content" required maxlength="2000" rows="3" placeholder="구매 문의를 남겨 주세요."></textarea></label><button class="button">보내기</button></form>';
 const messages=body.querySelector('.trade-messages'),f=body.querySelector('form');let loading=false,last='',timer;
 async function refresh(){if(loading||!d.open)return;loading=true;try{const rows=unwrap(await db.from('trade_messages').select('*').eq('thread_id',thread.id).order('created_at',{ascending:true}).order('id',{ascending:true}));const signature=rows.map(r=>r.id).join();if(signature!==last||!messages.childNodes.length){messages.innerHTML=rows.map(r=>`<p class="trade-message ${r.sender_id===user.id?'mine':''}"><small>${r.sender_id===user.id?'나':'상대방'}</small><span>${esc(r.content)}</span><time>${esc(new Date(r.created_at).toLocaleString('ko-KR'))}</time></p>`).join('')||'<p>첫 메시지를 보내 보세요.</p>';messages.scrollTop=messages.scrollHeight;last=signature;}}catch(e){fail(d.querySelector('[data-error]'),e);}finally{loading=false;}}
 f.onsubmit=async e=>{e.preventDefault();const content=f.elements.content.value.trim();if(!content||f.dataset.busy)return;await busy(f,async()=>{try{unwrap(await db.from('trade_messages').insert({thread_id:thread.id,sender_id:user.id,content}));f.reset();await refresh();}catch(error){fail(d.querySelector('[data-error]'),error);}});};
 refresh();timer=setInterval(()=>{if(!document.hidden)refresh();},5000);d.addEventListener('close',()=>clearInterval(timer),{once:true});
}
