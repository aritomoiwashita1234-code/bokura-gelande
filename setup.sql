-- =========================================================
-- Gelände vlog：Supabase の初期設定（テーブルとアクセスのルール）
--
-- 使い方：Supabase の「SQL Editor」にこのファイルを全部貼り付けて「Run」を押す。
-- 何度実行しても壊れません（あるものはそのまま、ないものだけ作ります）。
--
-- ★ 一番下の「招待コード」を、自分で決めたものに書き換えてから実行してください。
--    （2回目以降の実行では、招待コードは変わりません。変えるときはアプリの設定画面から）
-- =========================================================


-- ---------------------------------------------------------
-- 1. テーブル（データを入れる表）
-- ---------------------------------------------------------

-- メンバーのプロフィール（ログインした人1人につき1行）
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nick       text not null check (char_length(nick) between 1 and 20),
  bio        text not null default '' check (char_length(bio) <= 160),
  color      int  not null default 7 check (color between 0 and 7),
  -- アイコン画像は、本人のフォルダの中のファイルだけを指せる
  avatar     text check (avatar is null or avatar ~ ('^' || id::text || '/[A-Za-z0-9_.-]{1,100}$')),
  is_owner   boolean not null default false,
  created_at timestamptz not null default now()
);

-- 招待コード（1行だけ。オーナー以外は読めない）
create table if not exists public.settings (
  id          int primary key default 1 check (id = 1),
  invite_code text not null check (char_length(invite_code) >= 4)
);

-- 写真のパスが「その投稿者のフォルダ」の中だけを指しているか調べる
create or replace function public.photos_ok(ps text[], owner uuid) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(p ~ ('^' || owner::text || '/[A-Za-z0-9_.-]{1,100}$')), true)
  from unnest(ps) as p;
$$;

-- 投稿（スキー場の感想）
create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  author     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  resort     text not null check (char_length(resort) between 1 and 100),
  address    text not null default '' check (char_length(address) <= 200),
  pref       text not null default '' check (char_length(pref) <= 10),
  lat        double precision check (lat between 20 and 50),
  lng        double precision check (lng between 120 and 155),
  visited    date,
  rating     int check (rating between 1 and 5),
  price      int check (price between 0 and 1000000),
  lunch      text not null default '' check (char_length(lunch) <= 100),
  body       text not null default '' check (char_length(body) <= 2000),
  photos     text[] not null default '{}' check (cardinality(photos) <= 4 and public.photos_ok(photos, author)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx  on public.posts (author);

-- いいね（1人が1つの投稿に1回だけ）
create table if not exists public.likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists likes_user_idx on public.likes (user_id);

-- フォロー（follower が followee をフォローしている）
create table if not exists public.follows (
  follower   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index if not exists follows_followee_idx on public.follows (followee);


-- ---------------------------------------------------------
-- 2. 判定用の関数
-- ---------------------------------------------------------

-- ログインしている人がメンバーか
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

-- ログインしている人がオーナーか
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_owner);
$$;

-- 写真の枚数の上限（無料プランの容量 1GB を超えないため）
--   1人あたり 150 枚まで、全員の合計 2000 枚まで（アイコンも含む）
create or replace function public.photo_quota_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects
           where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text) < 150
     and (select count(*) from storage.objects where bucket_id = 'photos') < 2000;
$$;

-- 投稿者と日時はサーバー側で決める（画面から書き換えさせない）
create or replace function public.posts_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.author     := auth.uid();
    new.created_at := now();
  else
    new.author     := old.author;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists posts_stamp on public.posts;
create trigger posts_stamp before insert or update on public.posts
  for each row execute function public.posts_stamp();

-- いいね・フォローは「自分の分」だけ作れる
create or replace function public.likes_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.user_id := auth.uid();
  new.created_at := now();
  return new;
end $$;
drop trigger if exists likes_stamp on public.likes;
create trigger likes_stamp before insert on public.likes
  for each row execute function public.likes_stamp();

create or replace function public.follows_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.follower := auth.uid();
  new.created_at := now();
  return new;
end $$;
drop trigger if exists follows_stamp on public.follows;
create trigger follows_stamp before insert on public.follows
  for each row execute function public.follows_stamp();


-- ---------------------------------------------------------
-- 3. 画面から呼ぶ関数
-- ---------------------------------------------------------

-- 招待コードでメンバーになる。最初にメンバーになった人がオーナーになる。
create or replace function public.join_group(p_code text, p_nick text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    return;
  end if;
  if not exists (select 1 from public.settings where id = 1 and invite_code = btrim(p_code)) then
    raise exception 'invalid invite code';
  end if;
  if char_length(btrim(coalesce(p_nick, ''))) = 0 then
    raise exception 'nick required';
  end if;
  -- 同時に2人が登録しても、オーナーが2人にならないようにする
  lock table public.profiles in share row exclusive mode;
  insert into public.profiles (id, nick, color, is_owner)
  values (
    auth.uid(),
    left(btrim(p_nick), 20),
    (select count(*) from public.profiles) % 8,
    not exists (select 1 from public.profiles)
  );
end $$;

-- オーナーだけが招待コードを見たり変えたりできる
create or replace function public.get_invite_code() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  return (select invite_code from public.settings where id = 1);
end $$;

create or replace function public.set_invite_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'owner only'; end if;
  if char_length(btrim(p_code)) < 4 then raise exception 'code too short'; end if;
  update public.settings set invite_code = btrim(p_code) where id = 1;
end $$;

-- 退会：自分のアカウントを消す（投稿・いいね・フォローも一緒に消える）
-- 写真は、画面側で先に消してから呼ぶ。オーナーは、他にメンバーがいる間は退会できない。
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.is_owner() and exists (select 1 from public.profiles where id <> auth.uid()) then
    raise exception 'owner cannot leave';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- keep-alive 用：データは何も返さない、ただの「生きてる？」確認
create or replace function public.ping() returns text
language sql stable set search_path = '' as $$
  select 'ok'::text;
$$;

revoke all on function public.join_group(text, text)  from public, anon;
revoke all on function public.get_invite_code()       from public, anon;
revoke all on function public.set_invite_code(text)   from public, anon;
revoke all on function public.delete_me()             from public, anon;
revoke all on function public.photo_quota_ok()        from public, anon;
revoke all on function public.is_member()             from public, anon;
revoke all on function public.is_owner()              from public, anon;
grant execute on function public.join_group(text, text) to authenticated;
grant execute on function public.get_invite_code()      to authenticated;
grant execute on function public.set_invite_code(text)  to authenticated;
grant execute on function public.delete_me()            to authenticated;
grant execute on function public.photo_quota_ok()       to authenticated;
grant execute on function public.is_member()            to authenticated;
grant execute on function public.is_owner()             to authenticated;
grant execute on function public.ping()                 to anon, authenticated;


-- ---------------------------------------------------------
-- 4. アクセスのルール（RLS：行レベルセキュリティ）
--    ・メンバーでない人（ログインしていない人を含む）には何も見えない
--    ・メンバーには全員の投稿・いいね・フォローが見える
--    ・書き換え・削除できるのは本人だけ（投稿はオーナーも削除できる）
-- ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.posts    enable row level security;
alter table public.likes    enable row level security;
alter table public.follows  enable row level security;

-- 画面から使う場所（public）への入口だけは開けておく（中身は下のルールで守る）
grant usage on schema public to anon, authenticated;
-- ログインしていない人（anon）には、表を一切触らせない
revoke all on public.profiles, public.settings, public.posts, public.likes, public.follows from anon;
-- 招待コードの表は、関数の中からしか読めない
revoke all on public.settings from authenticated;
-- プロフィールは、決まった項目しか書き換えられない（オーナーかどうかは変えられない）
revoke all on public.profiles from authenticated;
grant select, delete on public.profiles to authenticated;
grant update (nick, bio, color, avatar) on public.profiles to authenticated;
-- 投稿は、投稿者や日時を書き換えられない
revoke all on public.posts from authenticated;
grant select, delete on public.posts to authenticated;
grant insert (resort, address, pref, lat, lng, visited, rating, price, lunch, body, photos) on public.posts to authenticated;
grant update (resort, address, pref, lat, lng, visited, rating, price, lunch, body, photos) on public.posts to authenticated;
-- いいね・フォローは、作るか消すかだけ
revoke all on public.likes, public.follows from authenticated;
grant select, delete on public.likes, public.follows to authenticated;
grant insert (post_id) on public.likes to authenticated;
grant insert (followee) on public.follows to authenticated;

-- プロフィール
drop policy if exists profiles_read   on public.profiles;
drop policy if exists profiles_update on public.profiles;
drop policy if exists profiles_delete on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (public.is_member());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
-- オーナーは、困ったメンバーを外せる（自分自身は外せない）
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_owner() and id <> auth.uid());

-- 投稿
drop policy if exists posts_read   on public.posts;
drop policy if exists posts_insert on public.posts;
drop policy if exists posts_update on public.posts;
drop policy if exists posts_delete on public.posts;
create policy posts_read on public.posts for select to authenticated
  using (public.is_member());
create policy posts_insert on public.posts for insert to authenticated
  with check (public.is_member() and author = auth.uid());
create policy posts_update on public.posts for update to authenticated
  using (author = auth.uid()) with check (author = auth.uid());
create policy posts_delete on public.posts for delete to authenticated
  using (author = auth.uid() or public.is_owner());

-- いいね
drop policy if exists likes_read   on public.likes;
drop policy if exists likes_insert on public.likes;
drop policy if exists likes_delete on public.likes;
create policy likes_read on public.likes for select to authenticated
  using (public.is_member());
create policy likes_insert on public.likes for insert to authenticated
  with check (public.is_member() and user_id = auth.uid());
create policy likes_delete on public.likes for delete to authenticated
  using (user_id = auth.uid());

-- フォロー
drop policy if exists follows_read   on public.follows;
drop policy if exists follows_insert on public.follows;
drop policy if exists follows_delete on public.follows;
create policy follows_read on public.follows for select to authenticated
  using (public.is_member());
create policy follows_insert on public.follows for insert to authenticated
  with check (public.is_member() and follower = auth.uid());
create policy follows_delete on public.follows for delete to authenticated
  using (follower = auth.uid());


-- ---------------------------------------------------------
-- 5. 写真の置き場所（非公開。メンバーだけが見られる）
--    1枚 1MB まで、JPEG / PNG / WebP だけ
-- ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists photos_read   on storage.objects;
drop policy if exists photos_insert on storage.objects;
drop policy if exists photos_delete on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_member());
-- 自分のフォルダ（フォルダ名＝自分のID）にだけ、上限までアップロードできる
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member()
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.photo_quota_ok());
-- 消せるのは自分の写真だけ（オーナーは全員の写真を消せる）
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));


-- ---------------------------------------------------------
-- 6. 他の人の投稿やいいねを、すぐ画面に反映する（Realtime）
-- ---------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['posts', 'likes', 'follows', 'profiles'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;


-- ---------------------------------------------------------
-- 7. 招待コード（★ここを書き換えてから実行）
--    友だちに教える合言葉です。4文字以上。パスワードとは別のものにしてください。
-- ---------------------------------------------------------
insert into public.settings (id, invite_code) values (1, 'ここに招待コードを書く')
on conflict (id) do nothing;
