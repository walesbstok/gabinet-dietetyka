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
-- pacjent -> active, dietetyk -> pending; roli admin nie da się wybrać —
-- dostaje ją wyłącznie konto administratora (po adresie e-mail).
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_rola   text := coalesce(new.raw_user_meta_data ->> 'rola', 'pacjent');
  v_status text;
begin
  if lower(new.email) = 'l.walesiuk@gmail.com' then
    v_rola := 'admin';
    v_status := 'active';
  elsif v_rola = 'dietetyk' then
    v_status := 'pending';
  else
    v_rola := 'pacjent';
    v_status := 'active';
  end if;

  insert into public.profiles (id, email, rola, status, imie)
  values (new.id, lower(new.email), v_rola, v_status,
          nullif(new.raw_user_meta_data ->> 'imie', ''))
  on conflict (id) do nothing;

  -- Kartę pacjenta łączymy dopiero, gdy e-mail jest potwierdzony
  -- (przy wyłączonym potwierdzaniu Supabase potwierdza od razu).
  if new.email_confirmed_at is not null and v_rola = 'pacjent' then
    perform public.link_patient_cards(new.id, new.email);
  end if;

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
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    if exists (select 1 from public.profiles
               where id = new.id and rola = 'pacjent') then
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
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if new.email is not null and btrim(new.email) <> '' then
    new.email := lower(btrim(new.email));
    select id into v_user_id
      from public.profiles
     where lower(email) = new.email and rola = 'pacjent'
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

