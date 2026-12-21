-- Gabinet Dietetyka: automatyczna kartoteka pacjenta po zatwierdzeniu konta
-- + zatwierdzanie dopiero po weryfikacji adresu e-mail.
-- Wklej calosc w Supabase -> SQL Editor -> Run. Idempotentny, jeden Run.
-- Wymaga wczesniejszych: zatwierdzanie.sql i profile.sql.

-- Lista oczekujacych: tylko konta z POTWIERDZONYM adresem e-mail
-- (pacjenci i dietetycy). Konto przed weryfikacja e-maila nie pojawia
-- sie administratorowi/dietetykowi do zatwierdzenia.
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
