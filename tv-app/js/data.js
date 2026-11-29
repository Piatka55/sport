/*
 * Sport TV – pobieranie i przetwarzanie listy wydarzeń.
 * Kod w ES5 – działa także na starszych telewizorach Samsung (Tizen 2.3+).
 */
var SportData = (function () {
    'use strict';

    // Główne źródło: plik CSV w repozytorium GitHub.
    var REMOTE_CSV = 'https://raw.githubusercontent.com/Piatka55/sport/main/zdarzenia_tv.csv';
    // Kopia dołączona do aplikacji – używana, gdy brak internetu / GitHub nie odpowiada.
    var LOCAL_CSV = 'zdarzenia_tv.csv';
    var CACHE_KEY = 'sporttv.csv';

    /*
     * Kategorie. Kolejność ma znaczenie – wygrywa pierwsza pasująca reguła.
     * Kategorię można też wymusić trzecią kolumną w CSV:  zdarzenie;link;kategoria
     * (wpisz id, np. "hokej", albo pełną nazwę, np. "Hokej").
     */
    var CATEGORIES = [
        { id: 'mma', name: 'MMA', color: '#e5484d',
          re: /^(FEN|KSW|UFC|Oktagon)\b/i },
        { id: 'kosz3x3', name: 'Koszykówka 3x3', color: '#f76b15',
          re: /3x3/i },
        { id: 'nfl', name: 'Futbol amerykański', color: '#8e4ec6',
          re: /\b(Vikings|Falcons|Bengals|Saints|Chargers|Patriots|49ers|Seahawks|Browns|Raiders|Chiefs|Eagles|Cowboys|Packers|Bears|Lions|Steelers|Ravens|Bills|Dolphins|Jets|New York Giants|Commanders|Texans|Colts|Jaguars|Titans|Broncos|Rams|Cardinals|Buccaneers|Panthers)\b/ },
        { id: 'kosz', name: 'Koszykówka', color: '#ffb224',
          re: /\b(Cavaliers|Heat|Grizzlies|Lakers|Spurs|Celtics|Knicks|Hawks|Raptors|Nuggets|Warriors|Clippers|Capitanes|Bulls|Nets|76ers|Bucks|Pistons|Pacers|Magic|Hornets|Wizards|Suns|Kings|Mavericks|Rockets|Pelicans|Thunder|Jazz|Timberwolves|Blazers|Dayton)\b|^(Ukraina – Czarnogóra|Czechy – Belgia|Hiszpania – Grecja|Bośnia i Hercegowina – Litwa)$/ },
        { id: 'hokej', name: 'Hokej', color: '#0090ff',
          re: /\b(Blackhawks|Wild|Bruins|Canucks|Predators|Senators|Maple Leafs|Canadiens|Oilers|Flames|Penguins|Capitals|NY Rangers|Islanders|Flyers|Devils|Sabres|Red Wings|Lightning|Hurricanes|Avalanche|Stars|Blues|Kraken|Golden Knights|Ducks|Sharks|Ajoie|Zvolen|Mikulas|Kosice)\b/ },
        { id: 'siatka', name: 'Siatkówka', color: '#12a594',
          re: /(Aluron|ChKS Chełm|Radomka|Developres|Pałac Bydgoszcz|Uni Opole|Jastrzębski|ZAKSA|Projekt Warszawa|Skra Bełchatów)/ },
        { id: 'reczna', name: 'Piłka ręczna', color: '#d6409f',
          re: /(Industria Kielce|Wisła Płock|SC Magdeburg|Eisenach|^Rumunia K – Polska K$)/ },
        { id: 'darts', name: 'Darts', color: '#e54666',
          re: /(van Gerwen|Clayton|Bunting|Morris T\.|Doets|Mansell|Schindler|Zonneveld|Littler|Humphries)/ },
        { id: 'krykiet', name: 'Krykiet', color: '#30a46c',
          re: /(Desert Vipers|Gulf Giants|^Australia – Anglia$)/ },
        { id: 'tenis', name: 'Tenis', color: '#bdee63',
          re: /^[^–]+ [A-Z]\. – [^–]+ [A-Z]\.$/ },
        { id: 'pilka', name: 'Piłka nożna', color: '#46a758',
          re: /.*/ }
    ];
    // Kolejność wyświetlania rzędów na ekranie.
    var DISPLAY_ORDER = ['pilka', 'kosz', 'nfl', 'hokej', 'siatka', 'reczna', 'kosz3x3', 'darts', 'tenis', 'mma', 'krykiet'];

    function findCategory(title, forced) {
        var i, c;
        if (forced) {
            var f = forced.toLowerCase();
            for (i = 0; i < CATEGORIES.length; i++) {
                c = CATEGORIES[i];
                if (c.id === f || c.name.toLowerCase() === f) { return c; }
            }
        }
        for (i = 0; i < CATEGORIES.length; i++) {
            if (CATEGORIES[i].re.test(title)) { return CATEGORIES[i]; }
        }
        return CATEGORIES[CATEGORIES.length - 1];
    }

    function parseCsv(text) {
        var lines = text.replace(/^﻿/, '').split(/\r?\n/);
        var events = [];
        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].replace(/^\s+|\s+$/g, '');
            if (!line) { continue; }
            var parts = line.split(';');
            if (parts.length < 2) { continue; }
            var title = parts[0].replace(/^\s+|\s+$/g, '');
            var url = parts[1].replace(/^\s+|\s+$/g, '');
            if (i === 0 && /^zdarzenie$/i.test(title)) { continue; } // nagłówek
            if (!/^https?:\/\//i.test(url)) { continue; }

            var teams = title.split(/\s+[–—-]\s+/);
            var cat = findCategory(title, parts[2] && parts[2].replace(/^\s+|\s+$/g, ''));
            events.push({
                index: events.length,
                title: title,
                url: url,
                home: teams[0],
                away: teams.length > 1 ? teams.slice(1).join(' – ') : null,
                category: cat
            });
        }
        return events;
    }

    function groupByCategory(events) {
        var map = {}, rows = [], i;
        for (i = 0; i < events.length; i++) {
            var id = events[i].category.id;
            if (!map[id]) { map[id] = []; }
            map[id].push(events[i]);
        }
        for (i = 0; i < DISPLAY_ORDER.length; i++) {
            var cid = DISPLAY_ORDER[i];
            if (map[cid]) {
                rows.push({ category: map[cid][0].category, events: map[cid] });
                delete map[cid];
            }
        }
        for (var rest in map) {
            if (map.hasOwnProperty(rest)) { rows.push({ category: map[rest][0].category, events: map[rest] }); }
        }
        return rows;
    }

    function xhrGet(url, timeoutMs, ok, fail) {
        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (done) { return; }
            done = true;
            try { xhr.abort(); } catch (e) {}
            fail('timeout');
        }, timeoutMs);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) { return; }
            done = true;
            clearTimeout(timer);
            // status 0 = plik lokalny w pakiecie aplikacji
            if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText)) {
                ok(xhr.responseText);
            } else {
                fail('HTTP ' + xhr.status);
            }
        };
        try {
            xhr.open('GET', url, true);
            xhr.send();
        } catch (e) {
            done = true;
            clearTimeout(timer);
            fail(String(e));
        }
    }

    function cacheGet() {
        try { return window.localStorage.getItem(CACHE_KEY); } catch (e) { return null; }
    }
    function cacheSet(text) {
        try { window.localStorage.setItem(CACHE_KEY, text); } catch (e) {}
    }

    /*
     * Ładuje listę: GitHub → ostatnia zapisana kopia → kopia w pakiecie.
     * callback(events, sourceLabel) – events może być pustą tablicą.
     */
    function load(callback) {
        function useText(text, source) {
            var events = parseCsv(text);
            if (events.length) { callback(events, source); return true; }
            return false;
        }
        function fallbackLocal() {
            xhrGet(LOCAL_CSV, 5000, function (text) {
                if (!useText(text, 'kopia w aplikacji')) { callback([], 'brak danych'); }
            }, function () { callback([], 'brak danych'); });
        }
        xhrGet(REMOTE_CSV + '?t=' + Date.now(), 8000, function (text) {
            if (useText(text, 'GitHub')) { cacheSet(text); } else { fallbackLocal(); }
        }, function () {
            var cached = cacheGet();
            if (!(cached && useText(cached, 'zapisana kopia (offline)'))) { fallbackLocal(); }
        });
    }

    return {
        load: load,
        parseCsv: parseCsv,
        groupByCategory: groupByCategory,
        REMOTE_CSV: REMOTE_CSV
    };
}());
