-- Gabinet Dietetyka: profile kont (imie, nazwisko, telefon, zdjecie).
-- Wklej calosc w Supabase -> SQL Editor -> Run. Idempotentny, jeden Run.
-- Zdjecie: skompresowany data URI (max 256 px, robi to aplikacja),
-- limit 200 tys. znakow. Bez Storage i recznych krokow w panelu.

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

-- Edycja WLASNEGO profilu: tylko pola profilowe (biala lista).
-- Roli, statusu i emaila ta funkcja nie rusza; bezposredni update
-- tabeli profiles nadal moze robic tylko administrator (RLS).
-- p_avatar: null = bez zmian; p_usun_avatar = true usuwa zdjecie.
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

-- Lista oczekujacych ze zdjeciem i danymi profilu (zatwierdzanie kont).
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
   where p.status = 'pending' and p.rola <> 'admin'
   order by p.created_at asc;
end;
$$;

revoke execute on function public.update_my_profile(text,text,text,text,text,text,boolean) from public;
revoke execute on function public.list_pending_profiles() from public;
grant execute on function public.update_my_profile(text,text,text,text,text,text,boolean) to authenticated;
grant execute on function public.list_pending_profiles() to authenticated;
