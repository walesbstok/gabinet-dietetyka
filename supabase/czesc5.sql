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
            when u.raw_user_meta_data ->> 'rola' = 'dietetyk' then 'pending'
            else 'active' end,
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
