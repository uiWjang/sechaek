begin;
create table if not exists public.used_listings (
 id uuid primary key default gen_random_uuid(), seller_id uuid not null references public.profiles(id) on delete cascade,
 book_key text not null check(length(book_key) between 1 and 100), book_title text not null check(length(book_title) between 1 and 500),
 price integer not null check(price between 0 and 99999999), grade text not null check(grade in ('S','A','B','C')),
 description text not null check(length(description) between 1 and 3000), delivery text not null check(delivery in ('택배','직거래','택배·직거래')),
 status text not null default '판매 중' check(status in ('판매 중','예약 중','판매 완료')),
 photo text check(photo is null or (length(photo)<800000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')),
 created_at timestamptz not null default now(), unique(id,seller_id)
);
create table if not exists public.trade_threads (
 id uuid primary key default gen_random_uuid(), listing_id uuid not null, seller_id uuid not null references public.profiles(id) on delete cascade,
 buyer_id uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now(),
 foreign key(listing_id,seller_id) references public.used_listings(id,seller_id) on delete cascade,
 unique(listing_id,buyer_id), check(buyer_id<>seller_id)
);
create table if not exists public.trade_messages (
 id uuid primary key default gen_random_uuid(), thread_id uuid not null references public.trade_threads(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 content text not null check(length(trim(content)) between 1 and 2000), created_at timestamptz not null default now()
);
create index if not exists used_book_idx on public.used_listings(book_key,created_at);
create index if not exists trade_message_idx on public.trade_messages(thread_id,created_at);
alter table public.used_listings enable row level security;
alter table public.trade_threads enable row level security;
alter table public.trade_messages enable row level security;
revoke all on public.used_listings,public.trade_threads,public.trade_messages from anon,authenticated;
grant select on public.used_listings to anon,authenticated;
grant insert,update,delete on public.used_listings to authenticated;
grant select,insert on public.trade_threads,public.trade_messages to authenticated;
create policy used_read on public.used_listings for select using(true);
create policy used_create on public.used_listings for insert to authenticated with check(seller_id=auth.uid());
create policy used_edit on public.used_listings for update to authenticated using(seller_id=auth.uid()) with check(seller_id=auth.uid());
create policy used_delete on public.used_listings for delete to authenticated using(seller_id=auth.uid());
create policy thread_read on public.trade_threads for select to authenticated using(auth.uid() in (seller_id,buyer_id));
create policy thread_create on public.trade_threads for insert to authenticated with check(buyer_id=auth.uid() and exists(select 1 from public.used_listings l where l.id=listing_id and l.seller_id=trade_threads.seller_id and l.status='판매 중'));
create policy message_read on public.trade_messages for select to authenticated using(exists(select 1 from public.trade_threads t where t.id=thread_id and auth.uid() in(t.seller_id,t.buyer_id)));
create policy message_send on public.trade_messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.trade_threads t where t.id=thread_id and auth.uid() in(t.seller_id,t.buyer_id)));
commit;
