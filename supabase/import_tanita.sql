-- =====================================================================
-- Gabinet Dietetyka — import pacjentów i pomiarów GMON/Tanita
-- =====================================================================
-- Jak użyć: Supabase -> projekt Gabinet Dietetyka -> SQL Editor ->
-- wklej CAŁY ten plik -> Run. Skrypt jest idempotentny (można uruchamiać
-- wielokrotnie, nie kasuje danych). Wymaga wcześniejszego schema.sql.
--
-- Co dodaje:
--  * patients.external_source / external_id — ID klienta z pliku GMON
--    (tekst, np. '1234' albo 'A9999'), unikalne w obrębie dietetyka;
--  * measurements.measured_at / source — klucz deduplikacji pomiarów
--    (pacjent + czas pomiaru + źródło), żeby ponowny import nie dublował;
--  * indeksy pod listę pacjentów i historię pomiarów.
-- Pola składu ciała Tanita siedzą w measurements.data (jsonb) — bez migracji.
-- RLS bez zmian: import działa na koncie admina/dietetyka, pacjenci
-- przypisywani są do dietetyk_id importującego.
-- =====================================================================

alter table public.patients add column if not exists external_source text;
alter table public.patients add column if not exists external_id text;

alter table public.measurements add column if not exists measured_at timestamptz;
alter table public.measurements add column if not exists source text;

-- Uzupełnij kolumny z data jsonb dla wierszy zapisanych przed tą migracją
-- (np. numer klienta wpisany ręcznie w aplikacji).
update public.patients
   set external_id = nullif(btrim(data ->> 'externalId'), ''),
       external_source = coalesce(nullif(btrim(data ->> 'externalSource'), ''), 'gmon')
 where external_id is null
   and nullif(btrim(data ->> 'externalId'), '') is not null;

update public.measurements
   set measured_at = coalesce(
         nullif(data ->> 'measuredAt', '')::timestamptz,
         (nullif(data ->> 'date', ''))::date::timestamptz),
       source = nullif(btrim(data ->> 'source'), '')
 where measured_at is null
   and nullif(data ->> 'date', '') is not null;

-- ID klienta unikalne w obrębie właściciela (dietetyka) i źródła.
create unique index if not exists patients_external_unique_idx
  on public.patients (dietetyk_id, external_source, external_id)
  where external_id is not null;

create index if not exists patients_external_id_idx
  on public.patients (external_id)
  where external_id is not null;

-- Deduplikacja pomiarów z importu: ten sam pacjent, czas i źródło = jeden wiersz.
-- Pomiary ręczne (source null) nie są objęte unikalnością.
create unique index if not exists measurements_dedup_idx
  on public.measurements (patient_id, measured_at, source)
  where source is not null and measured_at is not null;

create index if not exists measurements_patient_time_idx
  on public.measurements (patient_id, measured_at);
