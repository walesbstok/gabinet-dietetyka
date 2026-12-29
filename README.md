# Gabinet Dietetyka

Aplikacja dla gabinetu dietetycznego: pacjenci, kreator jadłospisów z bilansem
makro, baza produktów, lista zakupów, kalendarz wizyt, pomiary wagi z wykresem
i eksport PDF. Pacjenci mają własne konta z podglądem swojego jadłospisu.

**Technologia:** React + TypeScript + Vite + Tailwind CSS (front statyczny),
**Supabase** (Postgres + Auth + Row Level Security) jako darmowa baza i system
kont, **GitHub Pages** jako darmowy hosting. Bez własnego serwera i bez
kluczy API w kodzie.

## Role i konta

| Rola | Jak powstaje | Co widzi |
|---|---|---|
| **Administrator** (główny dietetyk) | konto `l.walesiuk@gmail.com` — rola nadawana automatycznie po adresie e-mail | wszystko + Panel admina + widoki dietetyka |
| **Dietetyk** | rejestracja „Jestem dietetykiem" → status *pending* | po zatwierdzeniu przez administratora lub innego aktywnego dietetyka: tylko **swoich** pacjentów i ich dane, wspólną bazę produktów + własne produkty |
| **Pacjent** | rejestracja „Jestem pacjentem" → status *pending* | po zatwierdzeniu przez administratora lub dietetyka: bogatą własną kartę (jak w oryginale): dane i cel, BMI/PPM/CPM, postęp do wagi docelowej, alergie/wywiad/makro, jadłospisy z listą zakupów, pomiary z wykresem i obwodami (+ dodawanie), wizyty |

Każde nowe konto (pacjenta i dietetyka) poza potwierdzeniem e-maila wymaga
zatwierdzenia przez administratora lub aktywnego dietetyka — do tego czasu
nie widzi żadnych danych. Zatwierdzanie: **Panel admina** (administrator,
z listą kont i zmianą ról/statusów) albo zakładka **Zatwierdzanie kont**
(aktywny dietetyk, tylko lista oczekujących). W bazie pilnuje tego funkcja
`approve_profile()` — nie da się zatwierdzić własnego konta. Administrator
może też odrzucić oczekujące konto (`reject_profile()`). Użytkownik nie może
sam zmienić swojej roli — pilnuje tego RLS w bazie, nie tylko interfejs.
Istniejący projekt aktualizuje plik `supabase/zatwierdzanie.sql` (jeden Run
w SQL Editorze); konta aktywne przed aktualizacją zostają aktywne.
Konto pojawia się na liście do zatwierdzenia dopiero po potwierdzeniu adresu
e-mail. Po zatwierdzeniu pacjenta kartoteka tworzy się automatycznie
(dane z profilu konta, dietetykiem karty jest osoba zatwierdzająca), chyba że
karta z tym e-mailem już istniała — wtedy jest tylko powiązywana z kontem.
Tę aktualizację istniejącego projektu robi plik `supabase/auto_kartoteka.sql`
(jeden Run, idempotentny, wymaga wcześniejszych zatwierdzanie.sql i profile.sql).

### Profile kont („Mój profil")

Każda rola ma ekran **Mój profil**: imię, nazwisko, telefon i zdjęcie
profilowe, a dietetyk/administrator dodatkowo tytuł/specjalizację i krótki
opis. Zdjęcie jest kompresowane w przeglądarce do max 256×256 px i zapisywane
jako data URI w `profiles.avatar` (limit 200 tys. znaków w bazie) — bez
Supabase Storage i ręcznych kroków w panelu. Zdjęcie widać w menu, na karcie
pacjenta, na liście zatwierdzania kont i w Panelu admina. Zapis idzie przez
funkcję `update_my_profile()` z białą listą pól: użytkownik zmienia tylko
własny profil i nie może zmienić roli, statusu ani e-maila (bezpośredni
update `profiles` nadal tylko administrator). Istniejący projekt aktualizuje
plik `supabase/profile.sql` (jeden Run w SQL Editorze, idempotentny); do czasu
wklejenia aplikacja działa na podstawowych kolumnach profilu.

### Powiązanie pacjent ↔ dietetyk

1. Dietetyk dodaje kartę pacjenta i wpisuje w niej **adres e-mail pacjenta**.
2. Pacjent zakłada konto na **ten sam adres e-mail**.
3. Po potwierdzeniu e-maila i zatwierdzeniu konta pacjenta baza sama łączy
   kartę z kontem (przy zatwierdzaniu albo przy tworzeniu karty, jeśli
   zatwierdzone konto już istnieje).

Kolejność nie ma znaczenia. Pacjent bez powiązanej karty widzi komunikat, że
dietetyk musi dodać jego e-mail. Karta łączy się tylko, gdy nie była wcześniej
połączona; zmiana e-maila karty przepina powiązanie.

## Uruchomienie krok po kroku

### 1. Projekt Supabase (darmowy)

1. Załóż konto i projekt na [supabase.com](https://supabase.com)
   (region np. *Central EU (Frankfurt)*; hasło do bazy zapisz w bezpiecznym miejscu).
2. W projekcie otwórz **SQL Editor**, wklej **całą** zawartość pliku
   [`supabase/schema.sql`](supabase/schema.sql) i kliknij **Run**.
   Skrypt tworzy tabele, polityki RLS, triggery rejestracji i wgrywa wspólną
   bazę 75 produktów. Jest idempotentny — można go uruchamiać ponownie.
3. (Zalecane) **Authentication → Sign In / Providers → Email**: zostaw włączone
   *Confirm email* — wtedy karta pacjenta łączy się z kontem dopiero po
   potwierdzeniu adresu, więc nikt nie przejmie cudzej karty, rejestrując się
   na cudzy e-mail.
4. **Authentication → URL Configuration**: jako *Site URL* wpisz adres
   aplikacji (docelowo `https://<użytkownik>.github.io/<repo>/`), żeby linki
   z e-maili prowadziły we właściwe miejsce.
5. Klucze: **Project Settings → API** — potrzebujesz *Project URL* oraz klucza
   **anon public**. Klucz anon jest publiczny z założenia (trafia do kodu
   strony); o dostępie do danych decydują polityki RLS. **Nigdy** nie używaj
   w aplikacji klucza `service_role`.

### 2. Konfiguracja lokalna

```bash
cp .env.example .env   # uzupełnij VITE_SUPABASE_URL i VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Bez uzupełnionego `.env` aplikacja pokazuje ekran „Baza niepodłączona"
z instrukcją zamiast się wysypywać.

### 3. Pierwsze konto (administrator)

Zarejestruj się w aplikacji adresem **l.walesiuk@gmail.com** (dowolna rola
w formularzu — baza i tak nada rolę admin). Jeśli konto powstało **przed**
uruchomieniem `schema.sql`, uruchom skrypt jeszcze raz — uzupełni profil
i nada rolę admin po adresie e-mail.

### 4. Publikacja na GitHub Pages (wariant zalecany: GitHub Actions)

1. Utwórz repozytorium na GitHubie i wypchnij do niego ten folder
   (gałąź `main`). Plik `.env` jest w `.gitignore` — nie trafia do repo.
2. W repozytorium: **Settings → Secrets and variables → Actions → Variables**
   dodaj `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY`.
3. **Settings → Pages → Source: GitHub Actions.**
4. Każdy push na `main` zbuduje i opublikuje aplikację pod adresem
   `https://<użytkownik>.github.io/<repo>/` (workflow:
   [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)).
   Build używa względnych ścieżek (`base: './'`), więc działa z podkatalogu
   repozytorium bez dodatkowej konfiguracji.

Wariant ręczny (bez Actions): `npm run build`, a zawartość folderu `dist`
wypchnij na gałąź `gh-pages` i w Settings → Pages wybierz tę gałąź.
Trzeba to powtarzać po każdej zmianie — dlatego zalecany jest wariant
z Actions.

### 5. Zapraszanie użytkowników

- **Dietetyk:** rejestruje się sam („Jestem dietetykiem"), zatwierdzasz go
  Ty (Panel admina) albo inny aktywny dietetyk (Zatwierdzanie kont).
- **Pacjent:** najpierw dodajesz jego kartę z adresem e-mail, potem pacjent
  zakłada konto na ten sam adres, potwierdza e-mail i czeka na zatwierdzenie
  przez Ciebie lub dietetyka. (Odwrotna kolejność też działa.)

## Architektura

```
src/
  config.ts              jedyne miejsce konfiguracji Supabase (env)
  lib/supabase.ts        klient Supabase (null, gdy brak konfiguracji)
  lib/roles.ts           czysta logika ról (testowana: npm test)
  context/AuthContext.tsx  sesja, profil, logowanie/rejestracja
  context/DietContext.tsx  dane gabinetu z Supabase (API jak dawniej)
  components/…           widoki: gabinet, panel admina, widok pacjenta
supabase/schema.sql      tabele, RLS, triggery, seed produktów
supabase/zatwierdzanie.sql  aktualizacja istniejącego projektu: zatwierdzanie kont
supabase/profile.sql        aktualizacja istniejącego projektu: profile kont ze zdjęciem
supabase/auto_kartoteka.sql  aktualizacja: auto-kartoteka pacjenta + zatwierdzanie po weryfikacji e-maila
```

**Model danych:** `profiles` (konto, rola, status), `patients`
(`dietetyk_id`, `user_id` = konto pacjenta, `email`, `data jsonb` z kartą),
`meal_plans`, `measurements`, `visits` (powiązane z pacjentem i dietetykiem,
treść w `data jsonb`), `products` (`owner_id` null = wspólne, inaczej własne
dietetyka). Kolumny kluczy służą politykom RLS; `data jsonb` przechowuje kartę
encji w kształcie używanym przez UI.

**Bezpieczeństwo (RLS):** admin widzi wszystko; aktywny dietetyk tylko swoich
pacjentów i ich jadłospisy/pomiary/wizyty oraz produkty wspólne i własne;
zatwierdzony pacjent tylko wiersze powiązane ze swoim kontem (odczyt +
dodawanie własnych pomiarów); konta *pending* (pacjent i dietetyk) nie widzą nic; niezalogowani nie mają dostępu
do żadnej tabeli. Funkcje pomocnicze: `is_admin()`, `is_active_dietitian()`,
`owns_patient()`, `is_patient_of()` (security definer).

## Polecenia

```bash
npm run dev      # serwer deweloperski
npm run build    # typecheck + build produkcyjny do dist/
npm run preview  # podgląd builda
npm test         # testy logiki ról
```

## Ograniczenia / uwagi

- Darmowy plan Supabase usypia projekt po dłuższej bezczynności — pierwsze
  wejście po przerwie może chwilę potrwać (projekt budzi się w panelu Supabase).
- Brak odzyskiwania hasła w UI (reset możliwy z panelu Supabase:
  Authentication → Users). Można dodać później.
- Zapis jest optymistyczny z debounce 600 ms; błąd zapisu pokazuje baner
  i przeładowuje dane z bazy. Brak synchronizacji na żywo między urządzeniami
  (odświeżenie strony pobiera świeże dane).
- Eksport PDF działa w przeglądarce (jsPDF) — bez zmian względem oryginału.
- Dawne dane z localStorage (wersja jednoosobowa) nie są migrowane; aplikacja
  startuje z pustą bazą pacjentów i wspólną bazą produktów.

### Import pacjentów i pomiarów GMON/Tanita

Zakładka **Import GMON/Tanita** (dietetyk/admin) wczytuje eksport `.xlsx`
(arkusze „Pacjenci” i „Pomiary”) albo `.csv` wyłącznie lokalnie w przeglądarce,
pokazuje podgląd (nowi pacjenci/pomiary, duplikaty, błędy, ostrzeżenia) i dopiero
po potwierdzeniu zapisuje wsadowo. Numer klienta z pliku (`ID pacjenta`, tekst —
także alfanumeryczny) zapisuje się jako `external_id` na karcie i jest widoczny
oraz wyszukiwalny; UUID zostaje kluczem technicznym. Pomiary Tanita (skład ciała,
segmenty, impedancja, BMR z przeliczeniem kJ→kcal) zapisują się w pomiarze,
a deduplikacja działa po numerze klienta oraz po (pacjent + czas pomiaru + źródło),
więc ponowny import tego samego pliku nie dubluje danych. Pacjenci przypisywani
są do konta importującego. Przed pierwszym importem istniejący projekt wymaga
jednego Run pliku `supabase/import_tanita.sql` w SQL Editorze (kolumny
`external_source/external_id`, `measured_at/source`, unikalność i indeksy;
idempotentny) — do czasu wklejenia aplikacja działa jak dotąd, a zapis importu
jest zablokowany z komunikatem. Pobieranie danych działa porcjami po 1000
wierszy, więc duża baza pomiarów nie ucina się na limicie PostgREST.
