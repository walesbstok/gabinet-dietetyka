-- =====================================================================
-- Gabinet Dietetyka — schemat bazy Supabase (Postgres + Auth + RLS)
-- =====================================================================
-- Jak użyć: Supabase -> SQL Editor -> wklej CAŁY ten plik -> Run.
-- Skrypt jest idempotentny: można go uruchamiać wielokrotnie (np. po
-- rejestracji administratora albo po założeniu kont przed wgraniem
-- schematu) — nie kasuje danych.
--
-- KOLEJNOŚĆ (ważne):
--   1. Uruchom ten skrypt w nowym projekcie Supabase.
--   2. Zarejestruj się w aplikacji adresem administratora
--      (l.walesiuk@gmail.com) — trigger sam nada mu rolę admin.
--      Jeśli konto admina powstało PRZED uruchomieniem skryptu,
--      uruchom skrypt jeszcze raz: sekcja na końcu uzupełni profil
--      i nada rolę admin po adresie e-mail.
--   3. Pacjenci i dietetycy rejestrują się sami (status pending) —
--      zatwierdza ich administrator lub aktywny dietetyk.
--
-- Model: kolumny kluczy (dietetyk_id / patient_id / user_id / email /
-- owner_id) służą RLS, a cała karta encji z UI siedzi w `data jsonb`.
-- =====================================================================

-- gen_random_uuid() jest wbudowane w Postgres 13+ (Supabase), bez rozszerzeń.

-- ---------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  rola       text not null default 'pacjent' check (rola in ('admin', 'dietetyk', 'pacjent')),
  status     text not null default 'active'  check (status in ('active', 'pending')),
  imie       text,
  nazwisko   text,
  telefon    text,
  tytul      text,
  opis       text,
  -- zdjęcie profilowe: skompresowany data URI (max 256 px, limit niżej)
  avatar     text check (avatar is null or (length(avatar) <= 200000
    and avatar ~ '^data:image/(jpeg|png|webp);base64,')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists nazwisko text;
alter table public.profiles add column if not exists telefon text;
alter table public.profiles add column if not exists tytul text;
alter table public.profiles add column if not exists opis text;
alter table public.profiles add column if not exists avatar text;
do $$ begin
  alter table public.profiles add constraint profiles_avatar_limit
    check (avatar is null or (length(avatar) <= 200000
      and avatar ~ '^data:image/(jpeg|png|webp);base64,'));
exception when duplicate_object then null; end $$;

create table if not exists public.patients (
  id           uuid primary key default gen_random_uuid(),
  dietetyk_id  uuid not null references public.profiles (id) on delete cascade,
  -- konto pacjenta (null = pacjent nie założył jeszcze konta);
  -- łączone automatycznie po adresie e-mail (triggery niżej)
  user_id      uuid references public.profiles (id) on delete set null,
  email        text,
  data         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.meal_plans (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references public.patients (id) on delete cascade,
  dietetyk_id uuid not null references public.profiles (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.measurements (
  id         uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visits (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references public.patients (id) on delete cascade,
  dietetyk_id uuid not null references public.profiles (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- owner_id null = produkt wspólny (seed, czytelny dla dietetyków,
-- edytowalny tylko przez admina); owner_id = dietetyk = produkt własny.
create table if not exists public.products (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid references public.profiles (id) on delete set null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists patients_dietetyk_idx   on public.patients (dietetyk_id);
create index if not exists patients_user_idx       on public.patients (user_id);
create index if not exists patients_email_idx      on public.patients (lower(email));
create index if not exists meal_plans_patient_idx  on public.meal_plans (patient_id);
create index if not exists measurements_patient_idx on public.measurements (patient_id);
create index if not exists visits_patient_idx      on public.visits (patient_id);
create index if not exists products_owner_idx      on public.products (owner_id);
create unique index if not exists profiles_email_idx on public.profiles (lower(email));

-- updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','patients','meal_plans','measurements','visits','products']
  loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format(
      'create trigger %I_set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- Funkcje pomocnicze RLS (security definer — omijają RLS na profiles,
-- dzięki czemu polityki nie zapętlają się)
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rola = 'admin' and status = 'active'
  );
$$;

-- Aktywny dietetyk LUB admin (admin = główny dietetyk, ma widoki dietetyka).
create or replace function public.is_active_dietitian()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rola in ('dietetyk', 'admin') and status = 'active'
  );
$$;

-- Czy bieżący użytkownik jest dietetykiem prowadzącym tego pacjenta.
create or replace function public.owns_patient(p_patient_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.patients
    where id = p_patient_id and dietetyk_id = auth.uid()
  ) and public.is_active_dietitian();
$$;

-- Czy bieżący użytkownik jest pacjentem z tej karty.
create or replace function public.is_patient_of(p_patient_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.patients pt
    join public.profiles pr on pr.id = pt.user_id
    where pt.id = p_patient_id and pt.user_id = auth.uid()
      and pr.rola = 'pacjent' and pr.status = 'active'
  );
$$;

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.patients     enable row level security;
alter table public.meal_plans   enable row level security;
alter table public.measurements enable row level security;
alter table public.visits       enable row level security;
alter table public.products     enable row level security;

-- profiles: własny profil czyta każdy zalogowany; wszystkie widzi
-- i zmienia (rola/status) tylko admin. Brak polityki insert/delete:
-- profile tworzy wyłącznie trigger po rejestracji, więc użytkownik
-- nie może sam podnieść sobie roli.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- patients: admin wszystko; aktywny dietetyk tylko swoi pacjenci;
-- pacjent tylko karta powiązana z jego kontem (odczyt).
drop policy if exists patients_select on public.patients;
create policy patients_select on public.patients for select to authenticated
using (public.is_admin()
  or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  or public.is_patient_of(id));

drop policy if exists patients_insert on public.patients;
create policy patients_insert on public.patients
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  );

drop policy if exists patients_update on public.patients;
create policy patients_update on public.patients
  for update to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  )
  with check (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  );

drop policy if exists patients_delete on public.patients;
create policy patients_delete on public.patients
  for delete to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  );

-- meal_plans i visits: dietetyk właściciel / admin piszą, pacjent czyta swoje.
drop policy if exists meal_plans_select on public.meal_plans;
create policy meal_plans_select on public.meal_plans
  for select to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
    or public.is_patient_of(patient_id)
  );

drop policy if exists meal_plans_insert on public.meal_plans;
create policy meal_plans_insert on public.meal_plans
  for insert to authenticated
  with check (
    public.is_admin()
    or (dietetyk_id = auth.uid() and public.owns_patient(patient_id))
  );

drop policy if exists meal_plans_update on public.meal_plans;
create policy meal_plans_update on public.meal_plans
  for update to authenticated
  using (public.is_admin() or (public.is_active_dietitian() and dietetyk_id = auth.uid()))
  with check (
    public.is_admin()
    or (dietetyk_id = auth.uid() and public.owns_patient(patient_id))
  );

drop policy if exists meal_plans_delete on public.meal_plans;
create policy meal_plans_delete on public.meal_plans
  for delete to authenticated
  using (public.is_admin() or (public.is_active_dietitian() and dietetyk_id = auth.uid()));

drop policy if exists visits_select on public.visits;
create policy visits_select on public.visits
  for select to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
    or public.is_patient_of(patient_id)
  );

drop policy if exists visits_insert on public.visits;
create policy visits_insert on public.visits
  for insert to authenticated
  with check (
    public.is_admin()
    or (dietetyk_id = auth.uid() and public.owns_patient(patient_id))
  );

drop policy if exists visits_update on public.visits;
create policy visits_update on public.visits
  for update to authenticated
  using (public.is_admin() or (public.is_active_dietitian() and dietetyk_id = auth.uid()))
  with check (
    public.is_admin()
    or (dietetyk_id = auth.uid() and public.owns_patient(patient_id))
  );

drop policy if exists visits_delete on public.visits;
create policy visits_delete on public.visits
  for delete to authenticated
  using (public.is_admin() or (public.is_active_dietitian() and dietetyk_id = auth.uid()));

-- measurements: jak wyżej, ale pacjent może DODAWAĆ własne pomiary
-- (nie może ich edytować ani usuwać).
drop policy if exists measurements_select on public.measurements;
create policy measurements_select on public.measurements
  for select to authenticated
  using (
    public.is_admin()
    or public.owns_patient(patient_id)
    or public.is_patient_of(patient_id)
  );

drop policy if exists measurements_insert on public.measurements;
create policy measurements_insert on public.measurements
  for insert to authenticated
  with check (
    public.is_admin()
    or public.owns_patient(patient_id)
    or public.is_patient_of(patient_id)
  );

drop policy if exists measurements_update on public.measurements;
create policy measurements_update on public.measurements
  for update to authenticated
  using (public.is_admin() or public.owns_patient(patient_id))
  with check (public.is_admin() or public.owns_patient(patient_id));

drop policy if exists measurements_delete on public.measurements;
create policy measurements_delete on public.measurements
  for delete to authenticated
  using (public.is_admin() or public.owns_patient(patient_id));

-- products: wspólne (owner_id null) czytelne dla aktywnych dietetyków,
-- edytuje je tylko admin; własne widzi i edytuje tylko właściciel
-- (admin widzi wszystkie). Pacjenci nie mają dostępu do bazy produktów.
drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and (owner_id is null or owner_id = auth.uid()))
  );

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.is_active_dietitian() and owner_id = auth.uid())
  );

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and owner_id = auth.uid())
  )
  with check (
    public.is_admin()
    or (public.is_active_dietitian() and owner_id = auth.uid())
  );

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and owner_id = auth.uid())
  );

-- Granty: dostęp tylko dla zalogowanych; o wierszach decyduje RLS.
-- Rola anon (klucz publiczny bez logowania) nie dostaje nic.
revoke all on public.profiles, public.patients, public.meal_plans,
  public.measurements, public.visits, public.products from anon;
grant select, insert, update, delete
  on public.profiles, public.patients, public.meal_plans,
     public.measurements, public.visits, public.products
  to authenticated;

-- ---------------------------------------------------------------------
-- Rejestracja: profil + powiązanie karty pacjenta po e-mailu
-- ---------------------------------------------------------------------

-- Łączy niepołączone karty pacjenta o danym e-mailu z kontem.
create or replace function public.link_patient_cards(p_user_id uuid, p_email text)
returns void
language sql security definer set search_path = public
as $$
  update public.patients
     set user_id = p_user_id
   where user_id is null
     and email is not null
     and lower(email) = lower(p_email);
$$;

-- Po rejestracji: profil z user_metadata (rola/imie z formularza).
-- pacjent i dietetyk -> pending (zatwierdza admin lub aktywny dietetyk); roli admin nie da się wybrać —
-- dostaje ją wyłącznie konto administratora (po adresie e-mail).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_rola text := coalesce(new.raw_user_meta_data ->> 'rola', 'pacjent');
  v_status text := 'pending';
begin
  if lower(new.email) = 'l.walesiuk@gmail.com' then
    v_rola := 'admin'; v_status := 'active';
  elsif v_rola <> 'dietetyk' then
    v_rola := 'pacjent';
  end if;
  insert into public.profiles (id, email, rola, status, imie)
  values (new.id, lower(new.email), v_rola, v_status,
          nullif(new.raw_user_meta_data ->> 'imie', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Potwierdzenie e-maila po rejestracji -> dopiero wtedy łączymy kartę,
-- żeby nikt nie przejął cudzej karty, rejestrując się na cudzy adres.
create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    if exists (select 1 from public.profiles
               where id = new.id and rola = 'pacjent' and status = 'active') then
      perform public.link_patient_cards(new.id, new.email);
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- Odwrotna kolejność: dietetyk tworzy/edytuje kartę z e-mailem pacjenta,
-- który ma już konto -> powiąż od razu. Zmiana e-maila karty na inny
-- przepina powiązanie (albo je zdejmuje, gdy konto nie istnieje).
create or replace function public.handle_patient_card_link()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_user_id uuid;
begin
  if new.email is not null and btrim(new.email) <> '' then
    new.email := lower(btrim(new.email));
    select pr.id into v_user_id
      from public.profiles pr join auth.users u on u.id = pr.id
     where lower(pr.email) = new.email and pr.rola = 'pacjent'
       and pr.status = 'active' and u.email_confirmed_at is not null
     limit 1;
    if v_user_id is not null then
      new.user_id := v_user_id;
    elsif tg_op = 'UPDATE' and new.email is distinct from old.email then
      new.user_id := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists patients_link_account on public.patients;
create trigger patients_link_account
  before insert or update of email on public.patients
  for each row execute function public.handle_patient_card_link();

-- Zatwierdzanie kont (admin lub aktywny dietetyk) + profile kont.
-- Istniejący projekt aktualizują supabase/zatwierdzanie.sql i supabase/profile.sql.
create or replace function public.update_my_profile(
  p_imie text, p_nazwisko text, p_telefon text,
  p_tytul text, p_opis text, p_avatar text, p_usun_avatar boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Brak zalogowania.' using errcode = '42501';
  end if;
  if length(coalesce(p_imie,'')) > 80 or length(coalesce(p_nazwisko,'')) > 80
     or length(coalesce(p_telefon,'')) > 30 or length(coalesce(p_tytul,'')) > 120
     or length(coalesce(p_opis,'')) > 1000 then
    raise exception 'Za dlugie pole profilu.' using errcode = '22001';
  end if;
  if p_avatar is not null and (length(p_avatar) > 200000
     or p_avatar !~ '^data:image/(jpeg|png|webp);base64,') then
    raise exception 'Nieprawidlowe zdjecie profilowe.' using errcode = '22001';
  end if;
  update public.profiles set
    imie = nullif(btrim(coalesce(p_imie,'')), ''),
    nazwisko = nullif(btrim(coalesce(p_nazwisko,'')), ''),
    telefon = nullif(btrim(coalesce(p_telefon,'')), ''),
    tytul = nullif(btrim(coalesce(p_tytul,'')), ''),
    opis = nullif(btrim(coalesce(p_opis,'')), ''),
    avatar = case when coalesce(p_usun_avatar,false) then null
                  when p_avatar is not null then p_avatar else avatar end
  where id = auth.uid();
  if not found then
    raise exception 'Brak profilu konta.' using errcode = 'P0002';
  end if;
end;
$$;

-- Lista oczekujacych: tylko konta z potwierdzonym e-mailem (auto_kartoteka.sql).
drop function if exists public.list_pending_profiles();
create function public.list_pending_profiles()
returns table (id uuid, email text, rola text, status text, imie text,
  nazwisko text, telefon text, tytul text, opis text, avatar text,
  created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_active_dietitian() then
    raise exception 'Brak uprawnien do zatwierdzania kont.' using errcode = '42501';
  end if;
  return query select p.id, p.email, p.rola, p.status, p.imie,
    p.nazwisko, p.telefon, p.tytul, p.opis, p.avatar, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
   where p.status = 'pending' and p.rola <> 'admin'
     and u.email_confirmed_at is not null
   order by p.created_at asc;
end;
$$;


-- Zatwierdzenie konta: admin lub aktywny dietetyk, nigdy samego siebie,
-- tylko konto z potwierdzonym e-mailem. Po zatwierdzeniu pacjenta:
-- 1) istniejaca niepowiazana karta z tym e-mailem jest powiazywana,
-- 2) jesli pacjent nadal nie ma karty, kartoteka tworzy sie automatycznie
--    (dane z profilu konta, dietetyk_id = osoba zatwierdzajaca).
create or replace function public.approve_profile(profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text; v_rola text; v_confirmed timestamptz;
  v_imie text; v_nazwisko text; v_telefon text;
  v_karta_id uuid;
begin
  if not public.is_active_dietitian() then
    raise exception 'Brak uprawnien do zatwierdzania kont.' using errcode = '42501';
  end if;
  if profile_id = auth.uid() then
    raise exception 'Nie mozesz zatwierdzic wlasnego konta.' using errcode = '42501';
  end if;
  select p.email, p.rola, u.email_confirmed_at, p.imie, p.nazwisko, p.telefon
    into v_email, v_rola, v_confirmed, v_imie, v_nazwisko, v_telefon
    from public.profiles p join auth.users u on u.id = p.id
   where p.id = profile_id and p.status = 'pending' and p.rola <> 'admin';
  if not found then
    raise exception 'Nie ma takiego oczekujacego konta.' using errcode = 'P0002';
  end if;
  if v_confirmed is null then
    raise exception 'Adres e-mail tego konta nie jest jeszcze potwierdzony.' using errcode = '42501';
  end if;

  update public.profiles set status = 'active' where id = profile_id;

  if v_rola = 'pacjent' then
    -- Powiaz istniejaca karte z tym e-mailem (jak dotad).
    perform public.link_patient_cards(profile_id, v_email);

    -- Brak karty -> utworz kartoteke automatycznie.
    if not exists (select 1 from public.patients where user_id = profile_id) then
      v_karta_id := gen_random_uuid();
      insert into public.patients (id, dietetyk_id, user_id, email, data)
      values (
        v_karta_id,
        auth.uid(),
        profile_id,
        lower(v_email),
        jsonb_build_object(
          'id', v_karta_id::text,
          'firstName', coalesce(nullif(btrim(v_imie), ''), split_part(v_email, '@', 1)),
          'lastName', coalesce(nullif(btrim(v_nazwisko), ''), ''),
          'createdAt', to_char(now(), 'YYYY-MM-DD'),
          'status', 'active',
          'age', 30,
          'gender', 'K',
          'height', 170,
          'startingWeight', 75,
          'targetWeight', 68,
          'goal', 'reduction',
          'medicalCondition', '',
          'allergies', '[]'::jsonb,
          'allergiesNote', '',
          'interviewNotes', 'Kartoteka utworzona automatycznie po zatwierdzeniu konta pacjenta. Uzupełnij wywiad, wiek, wzrost i wagę.',
          'phone', coalesce(v_telefon, ''),
          'email', lower(v_email),
          'targetCalories', 1800,
          'targetProtein', 95,
          'targetFat', 60,
          'targetCarbs', 220
        )
      );
    end if;
  end if;
end;
$$;

revoke execute on function public.list_pending_profiles() from public;
revoke execute on function public.approve_profile(uuid) from public;
grant execute on function public.list_pending_profiles() to authenticated;
grant execute on function public.approve_profile(uuid) to authenticated;
-- Odrzucenie konta: tylko administrator (usuwa profil; konto logowania
-- zostaje w Auth, ale bez profilu nie ma dostepu do aplikacji).
create or replace function public.reject_profile(profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Tylko administrator moze odrzucic konto.' using errcode = '42501';
  end if;
  if profile_id = auth.uid() then
    raise exception 'Nie mozesz odrzucic wlasnego konta.' using errcode = '42501';
  end if;
  delete from public.profiles
   where id = profile_id and status = 'pending' and rola <> 'admin';
  if not found then
    raise exception 'Nie ma takiego oczekujacego konta.' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.reject_profile(uuid) from public;
grant execute on function public.reject_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Seed: wspólna baza produktów (75 pozycji z seedData)
-- ---------------------------------------------------------------------

insert into public.products (id, owner_id, data) values
  ('63e156ce-4272-2cb5-ec34-2f4c1194db89', null, '{"id": "63e156ce-4272-2cb5-ec34-2f4c1194db89", "name": "Jajko kurze całe (klasa M/L)", "category": "nabial", "calories": 140, "protein": 12.5, "fat": 9.7, "carbs": 0.6, "unit": "1 szt (ok. 55g)", "isCustom": false}'::jsonb),
  ('75bb4466-9081-e5d9-fc54-77b8c1e7f720', null, '{"id": "75bb4466-9081-e5d9-fc54-77b8c1e7f720", "name": "Białko jajka kurzego", "category": "nabial", "calories": 52, "protein": 11.0, "fat": 0.2, "carbs": 0.7, "unit": "1 szt (ok. 35g)", "isCustom": false}'::jsonb),
  ('8080c54e-6d7d-a2dc-21fa-47f52f427b93', null, '{"id": "8080c54e-6d7d-a2dc-21fa-47f52f427b93", "name": "Twaróg chudy", "category": "nabial", "calories": 86, "protein": 18.0, "fat": 0.5, "carbs": 3.5, "unit": "100g", "isCustom": false}'::jsonb),
  ('968e4599-d20e-d75f-2224-51aa002ab348', null, '{"id": "968e4599-d20e-d75f-2224-51aa002ab348", "name": "Twaróg półtłusty", "category": "nabial", "calories": 110, "protein": 17.0, "fat": 4.0, "carbs": 3.7, "unit": "100g", "isCustom": false}'::jsonb),
  ('5536ea3f-6c02-eef9-0db8-734aaf07fe31', null, '{"id": "5536ea3f-6c02-eef9-0db8-734aaf07fe31", "name": "Serek wiejski lekki (ziarnisty)", "category": "nabial", "calories": 81, "protein": 11.0, "fat": 3.0, "carbs": 2.4, "unit": "1 opakowanie (200g)", "isCustom": false}'::jsonb),
  ('2dac4098-31bc-b693-1f2d-4ec1d9f6ea1e', null, '{"id": "2dac4098-31bc-b693-1f2d-4ec1d9f6ea1e", "name": "Jogurt naturalny 2%", "category": "nabial", "calories": 60, "protein": 4.3, "fat": 2.0, "carbs": 5.8, "unit": "1 kubek (180g)", "isCustom": false}'::jsonb),
  ('de0562fb-196f-06b8-3119-eec5036212e9', null, '{"id": "de0562fb-196f-06b8-3119-eec5036212e9", "name": "Jogurt grecki gęsty", "category": "nabial", "calories": 117, "protein": 9.0, "fat": 8.5, "carbs": 3.8, "unit": "100g", "isCustom": false}'::jsonb),
  ('6037f6a9-a1c9-17da-4eb4-03f054486655', null, '{"id": "6037f6a9-a1c9-17da-4eb4-03f054486655", "name": "Kefir naturalny 1.5%", "category": "nabial", "calories": 46, "protein": 3.4, "fat": 1.5, "carbs": 4.6, "unit": "1 szklanka (250g)", "isCustom": false}'::jsonb),
  ('9dab8864-b8c3-ae3f-7598-367a342889ab', null, '{"id": "9dab8864-b8c3-ae3f-7598-367a342889ab", "name": "Mleko 1.5% świeże", "category": "nabial", "calories": 47, "protein": 3.3, "fat": 1.5, "carbs": 4.9, "unit": "1 szklanka (250ml)", "isCustom": false}'::jsonb),
  ('9be1a16e-ba35-888c-8419-25ac540c8461', null, '{"id": "9be1a16e-ba35-888c-8419-25ac540c8461", "name": "Mozzarella light (kulka)", "category": "nabial", "calories": 165, "protein": 20.0, "fat": 8.5, "carbs": 2.0, "unit": "1 kulka (125g)", "isCustom": false}'::jsonb),
  ('2f665749-be09-9cb9-3cd7-9bcedf2dc4dc', null, '{"id": "2f665749-be09-9cb9-3cd7-9bcedf2dc4dc", "name": "Ser Gouda / Edam plastry", "category": "nabial", "calories": 356, "protein": 25.0, "fat": 27.5, "carbs": 0.1, "unit": "1 plaster (ok. 25g)", "isCustom": false}'::jsonb),
  ('235572ca-b657-0806-b373-d026d3918286', null, '{"id": "235572ca-b657-0806-b373-d026d3918286", "name": "Skyr naturalny (jogurt islandzki)", "category": "nabial", "calories": 64, "protein": 12.0, "fat": 0.2, "carbs": 3.5, "unit": "1 kubek (150g)", "isCustom": false}'::jsonb),
  ('f60b0fc8-5210-4a9f-f691-50e0d99fa746', null, '{"id": "f60b0fc8-5210-4a9f-f691-50e0d99fa746", "name": "Ser typu Feta", "category": "nabial", "calories": 264, "protein": 14.2, "fat": 21.3, "carbs": 4.1, "unit": "100g", "isCustom": false}'::jsonb),
  ('31cc9457-2a21-f6c0-6238-91dcbb875a56', null, '{"id": "31cc9457-2a21-f6c0-6238-91dcbb875a56", "name": "Pierś z kurczaka bez skóry", "category": "mieso_ryby", "calories": 120, "protein": 21.5, "fat": 1.3, "carbs": 0.0, "unit": "1 pojedynczy filet (ok. 200g)", "isCustom": false}'::jsonb),
  ('d773729a-8d28-d902-f148-61670d1001a1', null, '{"id": "d773729a-8d28-d902-f148-61670d1001a1", "name": "Pierś z indyka", "category": "mieso_ryby", "calories": 104, "protein": 22.0, "fat": 1.0, "carbs": 0.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('dd901bcf-e461-ccd7-b361-59d0b0a5eab6', null, '{"id": "dd901bcf-e461-ccd7-b361-59d0b0a5eab6", "name": "Polędwiczka wieprzowa", "category": "mieso_ryby", "calories": 120, "protein": 21.0, "fat": 3.5, "carbs": 0.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('8e43b31d-9a34-1085-577a-24f1ea09ecda', null, '{"id": "8e43b31d-9a34-1085-577a-24f1ea09ecda", "name": "Ligawa wołowa (chuda wołowina)", "category": "mieso_ryby", "calories": 118, "protein": 22.0, "fat": 2.8, "carbs": 0.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('95edae5b-3393-8ac1-2e0e-cb3fcce2722d', null, '{"id": "95edae5b-3393-8ac1-2e0e-cb3fcce2722d", "name": "Łosoś świeży filet", "category": "mieso_ryby", "calories": 208, "protein": 20.4, "fat": 13.4, "carbs": 0.0, "unit": "1 porcja (ok. 150g)", "isCustom": false}'::jsonb),
  ('7a85d019-2d70-0316-9df8-b208c3535894', null, '{"id": "7a85d019-2d70-0316-9df8-b208c3535894", "name": "Dorsz świeży filet", "category": "mieso_ryby", "calories": 78, "protein": 17.7, "fat": 0.7, "carbs": 0.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('52489249-15fa-4e2b-e8d4-828a7b5ca6f8', null, '{"id": "52489249-15fa-4e2b-e8d4-828a7b5ca6f8", "name": "Pstrąg tęczowy", "category": "mieso_ryby", "calories": 119, "protein": 19.2, "fat": 4.3, "carbs": 0.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('28c27884-9ba6-c3ba-8b5a-d7f8fbad9815', null, '{"id": "28c27884-9ba6-c3ba-8b5a-d7f8fbad9815", "name": "Tuńczyk w sosie własnym", "category": "mieso_ryby", "calories": 101, "protein": 23.5, "fat": 0.6, "carbs": 0.0, "unit": "1 puszka (130g po odsączeniu)", "isCustom": false}'::jsonb),
  ('4a0f523a-18e3-8923-a714-73c8d73b69e1', null, '{"id": "4a0f523a-18e3-8923-a714-73c8d73b69e1", "name": "Szynka z indyka / z piersi", "category": "mieso_ryby", "calories": 95, "protein": 18.5, "fat": 1.8, "carbs": 1.0, "unit": "1 plaster (ok. 20g)", "isCustom": false}'::jsonb),
  ('acd763cf-a310-0be4-1267-077798969b4d', null, '{"id": "acd763cf-a310-0be4-1267-077798969b4d", "name": "Krewetki gotowane", "category": "mieso_ryby", "calories": 85, "protein": 18.0, "fat": 1.0, "carbs": 0.5, "unit": "100g", "isCustom": false}'::jsonb),
  ('0205a6a1-bd6f-eca8-5e20-a9ee3da5dc7e', null, '{"id": "0205a6a1-bd6f-eca8-5e20-a9ee3da5dc7e", "name": "Pomidor malinowy / gałązka", "category": "warzywa_owoce", "calories": 18, "protein": 0.9, "fat": 0.2, "carbs": 3.6, "unit": "1 średni (ok. 150g)", "isCustom": false}'::jsonb),
  ('cb91ce39-7b81-7a29-5b51-e431bcec9aa1', null, '{"id": "cb91ce39-7b81-7a29-5b51-e431bcec9aa1", "name": "Pomidorki koktajlowe", "category": "warzywa_owoce", "calories": 22, "protein": 1.0, "fat": 0.2, "carbs": 4.2, "unit": "garść (ok. 100g)", "isCustom": false}'::jsonb),
  ('80a3b91b-ba49-08ea-9ad6-cab8106fe100', null, '{"id": "80a3b91b-ba49-08ea-9ad6-cab8106fe100", "name": "Ogórek zielony świeży", "category": "warzywa_owoce", "calories": 14, "protein": 0.7, "fat": 0.1, "carbs": 2.6, "unit": "1 szt (ok. 180g)", "isCustom": false}'::jsonb),
  ('38f0edc8-113b-a0af-cbcf-5523b4ac5e5a', null, '{"id": "38f0edc8-113b-a0af-cbcf-5523b4ac5e5a", "name": "Ogórek kiszony / małosolny", "category": "warzywa_owoce", "calories": 12, "protein": 1.0, "fat": 0.1, "carbs": 1.9, "unit": "1 szt (ok. 60g)", "isCustom": false}'::jsonb),
  ('16f7ea11-e062-f55b-fbcd-b51fc8b476e1', null, '{"id": "16f7ea11-e062-f55b-fbcd-b51fc8b476e1", "name": "Papryka czerwona", "category": "warzywa_owoce", "calories": 31, "protein": 1.3, "fat": 0.5, "carbs": 6.0, "unit": "1 szt (ok. 200g)", "isCustom": false}'::jsonb),
  ('baf979c3-fc6c-9ccd-6f13-0e33b9f671ba', null, '{"id": "baf979c3-fc6c-9ccd-6f13-0e33b9f671ba", "name": "Szpinak świeży / baby", "category": "warzywa_owoce", "calories": 23, "protein": 2.9, "fat": 0.4, "carbs": 3.6, "unit": "garść (ok. 30g)", "isCustom": false}'::jsonb),
  ('b93899f1-be56-bde3-e23d-d597d9585173', null, '{"id": "b93899f1-be56-bde3-e23d-d597d9585173", "name": "Rukola / mix sałat", "category": "warzywa_owoce", "calories": 25, "protein": 2.6, "fat": 0.7, "carbs": 3.7, "unit": "garść (ok. 25g)", "isCustom": false}'::jsonb),
  ('c0b47242-1839-f6fd-7120-2da9e281a877', null, '{"id": "c0b47242-1839-f6fd-7120-2da9e281a877", "name": "Brokuły świeże / gotowane", "category": "warzywa_owoce", "calories": 34, "protein": 2.8, "fat": 0.4, "carbs": 6.6, "unit": "1/2 główki (ok. 250g)", "isCustom": false}'::jsonb),
  ('2f5c4f89-20e6-95f2-c3da-a94d26f1e963', null, '{"id": "2f5c4f89-20e6-95f2-c3da-a94d26f1e963", "name": "Cukinia", "category": "warzywa_owoce", "calories": 17, "protein": 1.2, "fat": 0.3, "carbs": 3.1, "unit": "1 mała (ok. 200g)", "isCustom": false}'::jsonb),
  ('9a72d2e0-e2a6-dd1d-2749-3742f3244931', null, '{"id": "9a72d2e0-e2a6-dd1d-2749-3742f3244931", "name": "Marchew świeża", "category": "warzywa_owoce", "calories": 41, "protein": 0.9, "fat": 0.2, "carbs": 9.6, "unit": "1 szt (ok. 80g)", "isCustom": false}'::jsonb),
  ('da0ce583-6409-e5e4-d86f-ee8fbfa77b4f', null, '{"id": "da0ce583-6409-e5e4-d86f-ee8fbfa77b4f", "name": "Cebula czerwona / biała", "category": "warzywa_owoce", "calories": 40, "protein": 1.1, "fat": 0.1, "carbs": 9.3, "unit": "1 mała (ok. 80g)", "isCustom": false}'::jsonb),
  ('871e17b3-8db0-3fe1-5ffa-92b81bc8a93a', null, '{"id": "871e17b3-8db0-3fe1-5ffa-92b81bc8a93a", "name": "Czosnek", "category": "warzywa_owoce", "calories": 149, "protein": 6.4, "fat": 0.5, "carbs": 33.1, "unit": "1 ząbek (ok. 5g)", "isCustom": false}'::jsonb),
  ('429ed3c1-4466-fcdc-ba0d-0b77668ddced', null, '{"id": "429ed3c1-4466-fcdc-ba0d-0b77668ddced", "name": "Ziemniaki gotowane w wodzie", "category": "warzywa_owoce", "calories": 77, "protein": 2.0, "fat": 0.1, "carbs": 17.5, "unit": "1 średni (ok. 100g)", "isCustom": false}'::jsonb),
  ('9cf17679-c91b-c1b6-572e-c14e0b6b9826', null, '{"id": "9cf17679-c91b-c1b6-572e-c14e0b6b9826", "name": "Bataty (słodkie ziemniaki)", "category": "warzywa_owoce", "calories": 86, "protein": 1.6, "fat": 0.1, "carbs": 20.1, "unit": "1 średni (ok. 150g)", "isCustom": false}'::jsonb),
  ('6edd665b-cc08-6149-54da-01325cd39546', null, '{"id": "6edd665b-cc08-6149-54da-01325cd39546", "name": "Banan dojrzały", "category": "warzywa_owoce", "calories": 89, "protein": 1.1, "fat": 0.3, "carbs": 22.8, "unit": "1 średni obrany (ok. 120g)", "isCustom": false}'::jsonb),
  ('03da2360-6909-0e11-3b29-4fa633e39b54', null, '{"id": "03da2360-6909-0e11-3b29-4fa633e39b54", "name": "Jabłko ze skórką", "category": "warzywa_owoce", "calories": 52, "protein": 0.3, "fat": 0.2, "carbs": 13.8, "unit": "1 szt (ok. 160g)", "isCustom": false}'::jsonb),
  ('57b15929-ca9a-3c28-efa0-e500946c629c', null, '{"id": "57b15929-ca9a-3c28-efa0-e500946c629c", "name": "Borówki amerykańskie", "category": "warzywa_owoce", "calories": 57, "protein": 0.7, "fat": 0.3, "carbs": 14.5, "unit": "1 garść (ok. 50g)", "isCustom": false}'::jsonb),
  ('a7590dd0-dcea-bb53-97c7-3b2d4dc72a22', null, '{"id": "a7590dd0-dcea-bb53-97c7-3b2d4dc72a22", "name": "Maliny świeże / mrożone", "category": "warzywa_owoce", "calories": 52, "protein": 1.2, "fat": 0.7, "carbs": 11.9, "unit": "1 szklanka (ok. 120g)", "isCustom": false}'::jsonb),
  ('4df809ee-e501-36d3-b7b0-2d77ac548e37', null, '{"id": "4df809ee-e501-36d3-b7b0-2d77ac548e37", "name": "Truskawki świeże", "category": "warzywa_owoce", "calories": 32, "protein": 0.7, "fat": 0.3, "carbs": 7.7, "unit": "1 szklanka (ok. 150g)", "isCustom": false}'::jsonb),
  ('31a0a038-e728-8b2e-b16e-022aa811cd1d', null, '{"id": "31a0a038-e728-8b2e-b16e-022aa811cd1d", "name": "Awokado Hass", "category": "warzywa_owoce", "calories": 160, "protein": 2.0, "fat": 14.7, "carbs": 8.5, "unit": "1/2 szt (ok. 70g)", "isCustom": false}'::jsonb),
  ('1d6e898a-e145-b33f-7bd5-88d78630d437', null, '{"id": "1d6e898a-e145-b33f-7bd5-88d78630d437", "name": "Chleb żytni 100% na zakwasie", "category": "pieczywo_zboza", "calories": 227, "protein": 5.6, "fat": 1.5, "carbs": 48.0, "unit": "1 kromka (ok. 35g)", "isCustom": false}'::jsonb),
  ('367ff1f7-0ad3-e104-b15e-3c6ab9e15993', null, '{"id": "367ff1f7-0ad3-e104-b15e-3c6ab9e15993", "name": "Chleb razowy pełnoziarnisty", "category": "pieczywo_zboza", "calories": 238, "protein": 7.0, "fat": 2.2, "carbs": 47.5, "unit": "1 kromka (ok. 40g)", "isCustom": false}'::jsonb),
  ('0952f4f8-23fc-0c4e-8060-975f4df0527d', null, '{"id": "0952f4f8-23fc-0c4e-8060-975f4df0527d", "name": "Bułka grahamka", "category": "pieczywo_zboza", "calories": 254, "protein": 8.5, "fat": 1.7, "carbs": 51.0, "unit": "1 szt (ok. 70g)", "isCustom": false}'::jsonb),
  ('a14302a4-cfbc-bfb3-13f9-b968f7a4bfd3', null, '{"id": "a14302a4-cfbc-bfb3-13f9-b968f7a4bfd3", "name": "Płatki owsiane górskie", "category": "pieczywo_zboza", "calories": 379, "protein": 13.5, "fat": 7.0, "carbs": 62.0, "unit": "1 łyżka (ok. 10g)", "isCustom": false}'::jsonb),
  ('116676fb-ccd2-9cca-d8f4-cbc2c39809ba', null, '{"id": "116676fb-ccd2-9cca-d8f4-cbc2c39809ba", "name": "Ryż basmati / jaśminowy (suchy)", "category": "pieczywo_zboza", "calories": 355, "protein": 7.5, "fat": 0.6, "carbs": 78.0, "unit": "1 woreczek (100g)", "isCustom": false}'::jsonb),
  ('ab8539d4-d58e-fbde-2ef0-085bfa001e33', null, '{"id": "ab8539d4-d58e-fbde-2ef0-085bfa001e33", "name": "Ryż brązowy pełnoziarnisty (suchy)", "category": "pieczywo_zboza", "calories": 350, "protein": 7.8, "fat": 2.8, "carbs": 72.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('ddf1cfad-fe11-d5a1-e51e-b60e40cd565d', null, '{"id": "ddf1cfad-fe11-d5a1-e51e-b60e40cd565d", "name": "Kasza gryczana palona (sucha)", "category": "pieczywo_zboza", "calories": 343, "protein": 12.6, "fat": 3.1, "carbs": 63.4, "unit": "1 woreczek (100g)", "isCustom": false}'::jsonb),
  ('72f7cd2e-e07d-a254-f519-850accafb1e5', null, '{"id": "72f7cd2e-e07d-a254-f519-850accafb1e5", "name": "Kasza jaglana (sucha)", "category": "pieczywo_zboza", "calories": 358, "protein": 10.5, "fat": 2.9, "carbs": 71.6, "unit": "100g", "isCustom": false}'::jsonb),
  ('7dc08c73-02ec-565b-1019-2250473a98b0', null, '{"id": "7dc08c73-02ec-565b-1019-2250473a98b0", "name": "Kasza bulgur (sucha)", "category": "pieczywo_zboza", "calories": 342, "protein": 12.3, "fat": 1.3, "carbs": 65.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('6e98f82b-579f-244d-ef46-ef5461da160c', null, '{"id": "6e98f82b-579f-244d-ef46-ef5461da160c", "name": "Komosa ryżowa (quinoa)", "category": "pieczywo_zboza", "calories": 368, "protein": 14.1, "fat": 6.1, "carbs": 64.2, "unit": "100g", "isCustom": false}'::jsonb),
  ('c8b88fe8-757e-68eb-b6f4-ebe7a0c611e6', null, '{"id": "c8b88fe8-757e-68eb-b6f4-ebe7a0c611e6", "name": "Makaron pełnoziarnisty (suchy)", "category": "pieczywo_zboza", "calories": 348, "protein": 13.0, "fat": 2.5, "carbs": 65.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('84fef6f9-fdec-c939-f676-d621cc6f3321', null, '{"id": "84fef6f9-fdec-c939-f676-d621cc6f3321", "name": "Tortilla pełnoziarnista / wrap", "category": "pieczywo_zboza", "calories": 290, "protein": 8.5, "fat": 6.0, "carbs": 49.0, "unit": "1 placek (ok. 60g)", "isCustom": false}'::jsonb),
  ('b28202c4-6812-3d1b-19ae-d9f6da9413ef', null, '{"id": "b28202c4-6812-3d1b-19ae-d9f6da9413ef", "name": "Oliwa z oliwek extra virgin", "category": "tluszcze_orzechy", "calories": 884, "protein": 0.0, "fat": 100.0, "carbs": 0.0, "unit": "1 łyżka (ok. 10g/12ml)", "isCustom": false}'::jsonb),
  ('f582ff0d-97b0-42ff-2cf5-69f300df84d1', null, '{"id": "f582ff0d-97b0-42ff-2cf5-69f300df84d1", "name": "Olej rzepakowy tłoczony na zimno", "category": "tluszcze_orzechy", "calories": 884, "protein": 0.0, "fat": 100.0, "carbs": 0.0, "unit": "1 łyżka (ok. 10g)", "isCustom": false}'::jsonb),
  ('9d843480-fdbe-472e-e83d-80f4edfd51a5', null, '{"id": "9d843480-fdbe-472e-e83d-80f4edfd51a5", "name": "Masło ekstra 82%", "category": "tluszcze_orzechy", "calories": 735, "protein": 0.7, "fat": 82.0, "carbs": 0.7, "unit": "1 płaska łyżeczka (ok. 5g)", "isCustom": false}'::jsonb),
  ('b3215fe8-01c9-fcba-0e8c-abfa4de5ee59', null, '{"id": "b3215fe8-01c9-fcba-0e8c-abfa4de5ee59", "name": "Orzechy włoskie łuskane", "category": "tluszcze_orzechy", "calories": 654, "protein": 15.2, "fat": 65.2, "carbs": 13.7, "unit": "garść (ok. 30g)", "isCustom": false}'::jsonb),
  ('eaa25728-d814-54a3-f42b-82f8c5e2cd46', null, '{"id": "eaa25728-d814-54a3-f42b-82f8c5e2cd46", "name": "Migdały całe", "category": "tluszcze_orzechy", "calories": 579, "protein": 21.2, "fat": 49.9, "carbs": 21.6, "unit": "garść (ok. 30g)", "isCustom": false}'::jsonb),
  ('df0b8ade-9d6c-6bce-67a8-55c1bfc7b512', null, '{"id": "df0b8ade-9d6c-6bce-67a8-55c1bfc7b512", "name": "Nasiona chia (szałwia hiszpańska)", "category": "tluszcze_orzechy", "calories": 486, "protein": 16.5, "fat": 30.7, "carbs": 42.1, "unit": "1 łyżka (ok. 10g)", "isCustom": false}'::jsonb),
  ('eba272fc-64ca-33ac-d3f8-6d4199d96d2a', null, '{"id": "eba272fc-64ca-33ac-d3f8-6d4199d96d2a", "name": "Siemię lniane mielone / ziarna", "category": "tluszcze_orzechy", "calories": 534, "protein": 18.3, "fat": 42.2, "carbs": 28.9, "unit": "1 łyżka (ok. 10g)", "isCustom": false}'::jsonb),
  ('6174d512-1573-f539-de57-d909e7160395', null, '{"id": "6174d512-1573-f539-de57-d909e7160395", "name": "Pestki dyni łuskane", "category": "tluszcze_orzechy", "calories": 559, "protein": 30.2, "fat": 49.1, "carbs": 10.7, "unit": "1 łyżka (ok. 10g)", "isCustom": false}'::jsonb),
  ('88ee9a99-1bb3-fb0f-f89e-c0ee9fcc8b53', null, '{"id": "88ee9a99-1bb3-fb0f-f89e-c0ee9fcc8b53", "name": "Masło orzechowe 100% (z orzechów)", "category": "tluszcze_orzechy", "calories": 590, "protein": 25.0, "fat": 50.0, "carbs": 12.0, "unit": "1 łyżeczka (ok. 15g)", "isCustom": false}'::jsonb),
  ('2034fcca-55ac-e6f0-bbf9-f827f949803c', null, '{"id": "2034fcca-55ac-e6f0-bbf9-f827f949803c", "name": "Ciecierzyca gotowana / ze słoika", "category": "nasiona_straczki", "calories": 128, "protein": 8.9, "fat": 2.6, "carbs": 27.4, "unit": "1/2 słoika (ok. 120g)", "isCustom": false}'::jsonb),
  ('8b5c220e-7513-2566-95a5-3113a784f259', null, '{"id": "8b5c220e-7513-2566-95a5-3113a784f259", "name": "Soczewica czerwona (sucha)", "category": "nasiona_straczki", "calories": 341, "protein": 25.0, "fat": 1.1, "carbs": 54.0, "unit": "100g", "isCustom": false}'::jsonb),
  ('fd04e62f-d1d3-aba1-3e8c-cb19b8800854', null, '{"id": "fd04e62f-d1d3-aba1-3e8c-cb19b8800854", "name": "Fasola czerwona (z puszki)", "category": "nasiona_straczki", "calories": 105, "protein": 7.5, "fat": 0.5, "carbs": 16.0, "unit": "1/2 puszki (120g)", "isCustom": false}'::jsonb),
  ('c759434c-4ff9-3750-2eba-71032fb12986', null, '{"id": "c759434c-4ff9-3750-2eba-71032fb12986", "name": "Tofu naturalne", "category": "nasiona_straczki", "calories": 120, "protein": 12.0, "fat": 7.0, "carbs": 1.8, "unit": "1 kostka (180g)", "isCustom": false}'::jsonb),
  ('4439a440-4402-cbd2-5cf7-809ef91d598e', null, '{"id": "4439a440-4402-cbd2-5cf7-809ef91d598e", "name": "Hummus klasyczny", "category": "nasiona_straczki", "calories": 237, "protein": 7.9, "fat": 17.8, "carbs": 14.3, "unit": "1 łyżka (ok. 25g)", "isCustom": false}'::jsonb),
  ('68429476-c4ea-9de0-0f85-eeab9b820ed7', null, '{"id": "68429476-c4ea-9de0-0f85-eeab9b820ed7", "name": "Miód pszczeli naturalny", "category": "napoje_inne", "calories": 320, "protein": 0.3, "fat": 0.0, "carbs": 79.5, "unit": "1 łyżeczka (ok. 10g)", "isCustom": false}'::jsonb),
  ('067e4369-5ad1-b521-e46c-007b65bb6ac2', null, '{"id": "067e4369-5ad1-b521-e46c-007b65bb6ac2", "name": "Erytrol / ksylitol", "category": "napoje_inne", "calories": 0, "protein": 0.0, "fat": 0.0, "carbs": 100.0, "unit": "1 łyżeczka (5g)", "isCustom": false}'::jsonb),
  ('4dcfc59a-a184-0d67-f177-dc7dec049095', null, '{"id": "4dcfc59a-a184-0d67-f177-dc7dec049095", "name": "Odżywka białkowa WPC (izolat/koncentrat)", "category": "napoje_inne", "calories": 395, "protein": 78.0, "fat": 5.5, "carbs": 8.0, "unit": "1 miarka (ok. 30g)", "isCustom": false}'::jsonb),
  ('a2f47372-5aab-7644-f600-4864b05c8b05', null, '{"id": "a2f47372-5aab-7644-f600-4864b05c8b05", "name": "Kakao naturalne gorzkie", "category": "napoje_inne", "calories": 300, "protein": 19.5, "fat": 11.0, "carbs": 13.5, "unit": "1 łyżeczka (5g)", "isCustom": false}'::jsonb),
  ('7a68b594-0148-c8a8-3bce-7fcda4688f55', null, '{"id": "7a68b594-0148-c8a8-3bce-7fcda4688f55", "name": "Musztarda delikatesowa / dijon", "category": "napoje_inne", "calories": 120, "protein": 5.0, "fat": 6.0, "carbs": 7.0, "unit": "1 łyżeczka (10g)", "isCustom": false}'::jsonb),
  ('60ce35d8-e2df-09df-37b0-7c1e86249925', null, '{"id": "60ce35d8-e2df-09df-37b0-7c1e86249925", "name": "Sos sojowy ciemny/jasny", "category": "napoje_inne", "calories": 60, "protein": 8.0, "fat": 0.1, "carbs": 6.0, "unit": "1 łyżka (10ml)", "isCustom": false}'::jsonb)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Uzupełnienie istniejących kont + administrator
-- (działa, gdy konta powstały przed pierwszym uruchomieniem skryptu;
--  przy ponownym uruchomieniu niczego nie psuje)
-- ---------------------------------------------------------------------

insert into public.profiles (id, email, rola, status, imie)
select u.id,
       lower(u.email),
       case when lower(u.email) = 'l.walesiuk@gmail.com' then 'admin'
            when u.raw_user_meta_data ->> 'rola' = 'dietetyk' then 'dietetyk'
            else 'pacjent' end,
       case when lower(u.email) = 'l.walesiuk@gmail.com' then 'active'
            else 'pending' end,
       nullif(u.raw_user_meta_data ->> 'imie', '')
  from auth.users u
 where u.email is not null
on conflict (id) do nothing;

-- Administrator po adresie e-mail (główny dietetyk). Jeśli konto
-- l.walesiuk@gmail.com jeszcze nie istnieje, ten update nic nie zrobi —
-- rolę admin nada trigger przy rejestracji albo ponowne uruchomienie
-- skryptu po rejestracji.
update public.profiles
   set rola = 'admin', status = 'active'
 where lower(email) = 'l.walesiuk@gmail.com';

-- Powiąż karty pacjentów z już istniejącymi, potwierdzonymi kontami.
update public.patients p
   set user_id = pr.id
  from public.profiles pr
  join auth.users u on u.id = pr.id
 where p.user_id is null
   and p.email is not null
   and lower(p.email) = lower(pr.email)
   and pr.rola = 'pacjent'
   and u.email_confirmed_at is not null;

-- ---------------------------------------------------------------------
-- Import GMON/Tanita (supabase/import_tanita.sql — ten sam skrypt dla
-- istniejących projektów; tu włączony, żeby świeża instalacja miała
-- kolumny od razu).
-- ---------------------------------------------------------------------
alter table public.patients add column if not exists external_source text;
alter table public.patients add column if not exists external_id text;
alter table public.measurements add column if not exists measured_at timestamptz;
alter table public.measurements add column if not exists source text;
create unique index if not exists patients_external_unique_idx
  on public.patients (dietetyk_id, external_source, external_id)
  where external_id is not null;
create index if not exists patients_external_id_idx
  on public.patients (external_id) where external_id is not null;
create unique index if not exists measurements_dedup_idx
  on public.measurements (patient_id, measured_at, source)
  where source is not null and measured_at is not null;
create index if not exists measurements_patient_time_idx
  on public.measurements (patient_id, measured_at);
