rollback;
-- Verification is rolled back: no sale or message is published.
begin;
do $$
declare ids uuid[]; sale uuid:=gen_random_uuid(); conversation uuid:=gen_random_uuid(); n integer;
begin
 select array_agg(id) into ids from (select id from public.profiles order by id limit 3) p;
 if array_length(ids,1)<3 then raise exception 'Three profiles required for RLS test'; end if;
 insert into public.used_listings(id,seller_id,book_key,book_title,price,grade,description,delivery) values(sale,ids[1],'test-rollback','RLS verification',1000,'A','test rollback only','택배');
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 execute 'set local role authenticated';
 insert into public.trade_threads(id,listing_id,seller_id,buyer_id) values(conversation,sale,ids[1],ids[2]);
 insert into public.trade_messages(thread_id,sender_id,content) values(conversation,ids[2],'test rollback only');
 begin
  insert into public.trade_messages(thread_id,sender_id,content) values(conversation,ids[1],'forged sender');
  raise exception 'Sender impersonation was allowed';
 exception when insufficient_privilege then null; end;
 update public.used_listings set price=1 where id=sale;
 get diagnostics n=row_count;
 if n<>0 then raise exception 'Buyer can edit seller listing'; end if;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 select count(*) into n from public.trade_messages where thread_id=conversation;
 if n<>1 then raise exception 'Seller cannot read buyer message'; end if;
 insert into public.trade_messages(thread_id,sender_id,content) values(conversation,ids[1],'seller reply rollback only');
 perform set_config('request.jwt.claim.sub',ids[3]::text,true);
 select count(*) into n from public.trade_messages where thread_id=conversation;
 if n<>0 then raise exception 'Nonparticipant can read messages'; end if;
 select count(*) into n from public.trade_threads where id=conversation;
 if n<>0 then raise exception 'Nonparticipant can read thread'; end if;
 begin
  insert into public.trade_messages(thread_id,sender_id,content) values(conversation,ids[3],'intruder');
  raise exception 'Nonparticipant can send';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
 execute 'set local role anon';
 select count(*) into n from public.used_listings where id=sale;
 if n<>1 then raise exception 'Public listings unavailable'; end if;
 begin
  perform * from public.trade_messages where thread_id=conversation;
  raise exception 'Anonymous role has message access';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
end $$;
rollback;
select 'PASS: buyer/seller messaging, sender identity, outsider/anonymous isolation, listing ownership; fixtures rolled back' as result;
