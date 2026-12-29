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
create policy patients_select on public.patients
  for select to authenticated
  using (
    public.is_admin()
    or (public.is_active_dietitian() and dietetyk_id = auth.uid())
    or user_id = auth.uid()
  );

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

