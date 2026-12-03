-- SPENMAJU LIVE SCORING
-- Jalankan seluruh file ini di Supabase SQL Editor pada proyek baru.
-- Buat user admin dan tiga user juri melalui Authentication > Users.
-- Trigger otomatis membuat profil baru dengan role 'judge'.
-- Setelah itu ubah role akun panitia menjadi 'admin' (lihat README).

create extension if not exists pgcrypto;

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  competition_name text not null,
  competition_date date,
  status text not null default 'draft'
    check (status in ('draft','active','completed')),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Pengguna',
  role text not null default 'judge' check (role in ('admin','judge')),
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  group_name text not null,
  class_name text not null,
  order_number integer not null default 1,
  created_at timestamptz not null default now(),
  unique (competition_id, group_name)
);

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete restrict,
  cohesion integer not null check (cohesion between 1 and 100),
  costume integer not null check (costume between 1 and 100),
  creativity integer not null check (creativity between 1 and 100),
  updated_at timestamptz not null default now(),
  unique (group_id, judge_id)
);

-- Tabel yang aman untuk ditampilkan kepada publik.
-- Tidak menyimpan nilai individual masing-masing juri.
create table if not exists public.standings (
  group_id uuid primary key references public.groups(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  group_name text not null,
  class_name text not null,
  average_score numeric(6,2),
  avg_creativity numeric(6,2),
  avg_cohesion numeric(6,2),
  submitted_judges integer not null default 0 check (submitted_judges between 0 and 3),
  is_complete boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists idx_groups_competition on public.groups(competition_id);
create index if not exists idx_scores_competition on public.scores(competition_id);
create index if not exists idx_scores_group on public.scores(group_id);
create index if not exists idx_standings_competition on public.standings(competition_id);

-- Helper role admin. SECURITY DEFINER menghindari policy profiles yang rekursif.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Profil otomatis dibuat saat akun Auth dibuat.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Pengguna'),
    'judge'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Buat baris standings kosong ketika kelompok dibuat.
create or replace function public.create_group_standing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.standings (
    group_id, competition_id, group_name, class_name,
    average_score, submitted_judges, is_complete
  )
  values (new.id, new.competition_id, new.group_name, new.class_name, null, 0, false)
  on conflict (group_id) do update
    set group_name = excluded.group_name,
        class_name = excluded.class_name,
        competition_id = excluded.competition_id,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists after_group_created_standing on public.groups;
create trigger after_group_created_standing
after insert on public.groups
for each row execute procedure public.create_group_standing();

-- Sinkronkan nama kelompok/kelas ke tampilan publik.
create or replace function public.sync_group_standing()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.standings
  set group_name = new.group_name,
      class_name = new.class_name,
      updated_at = now()
  where group_id = new.id;
  return new;
end;
$$;

drop trigger if exists after_group_updated_standing on public.groups;
create trigger after_group_updated_standing
after update of group_name, class_name on public.groups
for each row execute procedure public.sync_group_standing();

-- Hitung rata-rata dari rata-rata tiga aspek setiap juri.
-- Bila baru 1 atau 2 juri mengisi, nilai ditandai sementara.
create or replace function public.refresh_group_standing(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_average numeric(6,2);
  v_creativity numeric(6,2);
  v_cohesion numeric(6,2);
begin
  select
    count(*)::integer,
    round(avg((cohesion + costume + creativity)::numeric / 3), 2),
    round(avg(creativity::numeric), 2),
    round(avg(cohesion::numeric), 2)
  into v_count, v_average, v_creativity, v_cohesion
  from public.scores
  where group_id = p_group_id;

  update public.standings st
  set average_score = case when v_count = 0 then null else v_average end,
      avg_creativity = case when v_count = 0 then null else v_creativity end,
      avg_cohesion = case when v_count = 0 then null else v_cohesion end,
      submitted_judges = v_count,
      is_complete = (v_count = 3),
      updated_at = now()
  where st.group_id = p_group_id;
end;
$$;

create or replace function public.on_score_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_group_standing(old.group_id);
    return old;
  else
    perform public.refresh_group_standing(new.group_id);
    if tg_op = 'UPDATE' and old.group_id <> new.group_id then
      perform public.refresh_group_standing(old.group_id);
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists after_score_change on public.scores;
create trigger after_score_change
after insert or update or delete on public.scores
for each row execute procedure public.on_score_changed();

-- RLS
alter table public.competitions enable row level security;
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.scores enable row level security;
alter table public.standings enable row level security;

-- Kompetisi: boleh dibaca publik untuk judul/status scoreboard.
drop policy if exists "Public can read competitions" on public.competitions;
create policy "Public can read competitions"
on public.competitions for select to anon, authenticated using (true);

drop policy if exists "Admin manages competitions" on public.competitions;
create policy "Admin manages competitions"
on public.competitions for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Profil: pengguna dapat membaca profil sendiri; admin dapat membaca semua profil.
drop policy if exists "Read own profile or admin" on public.profiles;
create policy "Read own profile or admin"
on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());

drop policy if exists "Admin updates profiles" on public.profiles;
create policy "Admin updates profiles"
on public.profiles for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Kelompok: dapat dibaca publik, hanya admin yang mengubah.
drop policy if exists "Public reads groups" on public.groups;
create policy "Public reads groups"
on public.groups for select to anon, authenticated using (true);

drop policy if exists "Admin manages groups" on public.groups;
create policy "Admin manages groups"
on public.groups for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Skor individual: hanya juri pemilik skor dan admin yang dapat membaca.
drop policy if exists "Judge reads own score or admin" on public.scores;
create policy "Judge reads own score or admin"
on public.scores for select to authenticated
using (judge_id = auth.uid() or public.is_admin());

-- Juri hanya dapat insert nilai miliknya saat lomba aktif dan kelompok cocok kompetisi.
drop policy if exists "Judge inserts own score while active" on public.scores;
create policy "Judge inserts own score while active"
on public.scores for insert to authenticated
with check (
  judge_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'judge')
  and exists (select 1 from public.competitions c where c.id = competition_id and c.status = 'active')
  and exists (select 1 from public.groups g where g.id = group_id and g.competition_id = competition_id)
);

drop policy if exists "Judge updates own score while active" on public.scores;
create policy "Judge updates own score while active"
on public.scores for update to authenticated
using (
  judge_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'judge')
)
with check (
  judge_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'judge')
  and exists (select 1 from public.competitions c where c.id = competition_id and c.status = 'active')
  and exists (select 1 from public.groups g where g.id = group_id and g.competition_id = competition_id)
);

-- Hasil agregat saja yang boleh dibaca publik.
drop policy if exists "Public reads standings" on public.standings;
create policy "Public reads standings"
on public.standings for select to anon, authenticated using (true);

-- Hak akses tabel: RLS tetap menjadi pengaman utama.
grant select on public.competitions, public.groups, public.standings to anon, authenticated;
grant select, insert, update on public.scores to authenticated;
grant select, update on public.profiles to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Aktifkan Realtime untuk standings dan competitions.
-- Jika publication sudah memiliki tabel, perintah DO ini mencegah duplikasi.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'standings'
  ) then
    alter publication supabase_realtime add table public.standings;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'competitions'
  ) then
    alter publication supabase_realtime add table public.competitions;
  end if;
end $$;

-- CATATAN:
-- 1) Jangan pernah menaruh service_role key di frontend.
-- 2) Buat akun Auth terlebih dahulu agar trigger membuat profiles.
-- 3) Ubah role akun operator/admin secara manual melalui SQL Editor.
