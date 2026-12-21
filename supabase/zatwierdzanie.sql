-- Gabinet Dietetyka: zatwierdzanie kont pacjentow i dietetykow.
-- Wklej calosc w Supabase -> SQL Editor -> Run. Idempotentny.
-- Nowe konta (pacjent i dietetyk) startuja jako pending; zatwierdza
-- administrator albo aktywny dietetyk. Istniejace aktywne konta zostaja aktywne.

-- Pacjent widzi karte tylko po zatwierdzeniu konta.
create or replace function public.is_patient_of(p_patient_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.patients pt
    join public.profiles pr on pr.id = pt.user_id
    where pt.id = p_patient_id and pt.user_id = auth.uid()
      and pr.rola = 'pacjent' and pr.status = 'active'
  );
$$;

drop policy if exists patients_select on public.patients;
create policy patients_select on public.patients for select to authenticated
using (public.is_admin()
  or (public.is_active_dietitian() and dietetyk_id = auth.uid())
  or public.is_patient_of(id));

-- Rejestracja: pacjent i dietetyk pending, admin od razu active.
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

-- Potwierdzenie emaila samo nie laczy karty: laczy dopiero zatwierdzenie
-- (approve_profile), gdy konto jest active i email potwierdzony.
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

-- Karta laczy sie tylko z zatwierdzonym kontem pacjenta.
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

-- Lista oczekujacych dla admina i aktywnych dietetykow.
create or replace function public.list_pending_profiles()
returns table (id uuid, email text, rola text, status text, imie text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_active_dietitian() then
    raise exception 'Brak uprawnien do zatwierdzania kont.' using errcode = '42501';
  end if;
  return query select p.id, p.email, p.rola, p.status, p.imie, p.created_at
    from public.profiles p
   where p.status = 'pending' and p.rola <> 'admin'
   order by p.created_at asc;
end;
$$;

-- Zatwierdzenie konta: admin lub aktywny dietetyk, nigdy samego siebie.
create or replace function public.approve_profile(profile_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text; v_rola text; v_confirmed timestamptz;
begin
  if not public.is_active_dietitian() then
    raise exception 'Brak uprawnien do zatwierdzania kont.' using errcode = '42501';
  end if;
  if profile_id = auth.uid() then
    raise exception 'Nie mozesz zatwierdzic wlasnego konta.' using errcode = '42501';
  end if;
  select p.email, p.rola, u.email_confirmed_at into v_email, v_rola, v_confirmed
    from public.profiles p join auth.users u on u.id = p.id
   where p.id = profile_id and p.status = 'pending' and p.rola <> 'admin';
  if not found then
    raise exception 'Nie ma takiego oczekujacego konta.' using errcode = 'P0002';
  end if;
  update public.profiles set status = 'active' where id = profile_id;
  if v_rola = 'pacjent' and v_confirmed is not null then
    perform public.link_patient_cards(profile_id, v_email);
  end if;
end;
$$;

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

revoke execute on function public.list_pending_profiles() from public;
revoke execute on function public.approve_profile(uuid) from public;
revoke execute on function public.reject_profile(uuid) from public;
grant execute on function public.list_pending_profiles() to authenticated;
grant execute on function public.approve_profile(uuid) to authenticated;
grant execute on function public.reject_profile(uuid) to authenticated;
