# sport

Lista wydarzeń sportowych i aplikacja **Sport TV** na telewizory Samsung (Tizen).

![Ekran główny](docs/ekran.png)

## Lista wydarzeń: `zdarzenia_tv.csv`

Separator `;`, pierwsza linia to nagłówek:

```
zdarzenie;link
Legia Warszawa – Wieczysta Kraków;https://tomek_strona.cv/#AyGKPC6C
```

- Drużyny rozdziela półpauza ` – ` (aplikacja rozpozna też zwykły myślnik ` - `).
- Kategoria (Piłka nożna, Koszykówka, Hokej…) jest rozpoznawana automatycznie po nazwach.
  Gdy rozpozna źle, dopisz trzecią kolumnę, np.
  `Kosice – Nitra;https://...;hokej`.
  Dostępne: `pilka`, `kosz`, `kosz3x3`, `nfl`, `hokej`, `siatka`, `reczna`, `darts`, `tenis`, `mma`, `krykiet`.

**Aktualizacja:** wystarczy podmienić plik CSV w repo. Aplikacja przy każdym uruchomieniu
pobiera go z `https://raw.githubusercontent.com/Piatka55/sport/main/zdarzenia_tv.csv`.
Gdy GitHub nie odpowiada, pokazuje ostatnią pobraną listę albo kopię wbudowaną w aplikację.

## Aplikacja TV: folder `tv-app/`

Sterowanie pilotem:

| Ekran | Przycisk | Działanie |
|---|---|---|
| Lista | ◀ ▶ ▲ ▼ | wybór wydarzenia / kategorii |
| Lista | OK | oglądaj |
| Lista | ↻ (Wróć) | zamknij aplikację |
| Odtwarzanie | CH ▲ / CH ▼ (lub ◀ ▶) | następne / poprzednie wydarzenie |
| Odtwarzanie | A (czerwony) | otwórz stronę w przeglądarce TV |
| Odtwarzanie | ↻ (Wróć) | powrót do listy |

Strona z linku wyświetla się na pełnym ekranie wewnątrz aplikacji. Jeśli strona nie da się
osadzić albo wymaga klikania, czerwony przycisk **A** otwiera ją we wbudowanej przeglądarce telewizora.

### Instalacja na telewizorze Samsung

1. Zainstaluj **Tizen Studio** z dodatkami *TV Extensions* i *Samsung Certificate Extension*
   (Package Manager → Extension SDK).
2. **Tryb deweloperski na TV:** Aplikacje (Apps) → na pilocie wpisz `1 2 3 4 5` →
   Developer mode **On** → wpisz IP swojego komputera → uruchom TV ponownie.
3. W Tizen Studio: *Tools → Device Manager → Remote Device Manager* → dodaj IP telewizora → połącz.
4. *Tools → Certificate Manager* → nowy certyfikat **Samsung** (TV) – logowanie kontem Samsung,
   DUID telewizora zostanie dodany automatycznie.
5. *File → Import → Tizen → Tizen Project* → wskaż folder `tv-app`
   (albo utwórz pusty projekt *TV → Web Application* i skopiuj do niego pliki).
6. Prawy przycisk na projekcie → **Run As → Tizen Web Application**. Aplikacja „Sport TV”
   pojawi się na liście aplikacji telewizora.

Z linii poleceń (po kroku 2–4):

```bash
tizen package -t wgt -s TwojProfilCertyfikatu -- tv-app
sdb connect IP_TELEWIZORA
tizen install -n "Sport TV.wgt" -- tv-app
```

### Test w przeglądarce komputera

Najprościej: **https://piatka55.github.io/sport/** (wymaga włączonego GitHub Pages: Settings → Pages → Branch `main`, folder `/ (root)`).

Albo lokalnie:

```bash
cd tv-app && python3 -m http.server 8000
```

Otwórz `http://localhost:8000` (najlepiej w oknie 1920×1080). Strzałki, Enter, Esc = Wróć,
PageUp/PageDown = zmiana wydarzenia.
