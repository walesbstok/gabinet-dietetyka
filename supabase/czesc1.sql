-- ---------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  rola       text not null default 'pacjent' check (rola in ('admin', 'dietetyk', 'pacjent')),
  status     text not null default 'active'  check (status in ('active', 'pending')),
  imie       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.patients
    where id = p_patient_id and user_id = auth.uid()
  );
$$;

