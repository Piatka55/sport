/*
 * Sport TV – interfejs i obsługa pilota Samsung.
 */
(function () {
    'use strict';

    var KEY = {
        LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
        BACK: 10009, ESC: 27, BACKSPACE: 8,
        CH_UP: 427, CH_DOWN: 428, RED: 403, INFO: 457, PLAY_PAUSE: 10252,
        PAGE_UP: 33, PAGE_DOWN: 34 // do testów w przeglądarce
    };
    var IS_TIZEN = !!(window.tizen && window.tizen.application);

    var state = {
        rows: [],        // [{category, events, el, track, cards}]
        flat: [],        // wszystkie wydarzenia w kolejności wyświetlania
        row: 0,
        cols: [],        // zapamiętana kolumna w każdym rzędzie
        screen: 'home',  // 'home' | 'player'
        playing: null,
        osdTimer: null,
        loaderTimer: null
    };

    function $(id) { return document.getElementById(id); }
    function rem() { return parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 10; }

    // ---------- Pomocnicze: awatary ----------
    var SKIP_WORDS = { FC: 1, SC: 1, AC: 1, AS: 1, CD: 1, RB: 1, TSG: 1, SK: 1, VFL: 1, CF: 1, OFK: 1, CHKS: 1 };

    function cleanName(name) {
        return name.replace(/\s*\([^)]*\)/g, '').replace(/\s+(K|U\d\d|B)$/, '');
    }

    function initials(name) {
        var n = cleanName(name);
        var person = n.match(/^(.+)\s([A-Z])\.$/); // "van Gerwen M."
        if (person) {
            var sur = person[1].split(/\s+/);
            return person[2] + sur[sur.length - 1].charAt(0).toUpperCase();
        }
        var words = n.split(/[\s.\-]+/), keep = [], i;
        for (i = 0; i < words.length; i++) {
            if (words[i] && !SKIP_WORDS[words[i].toUpperCase()]) { keep.push(words[i]); }
        }
        if (!keep.length) { keep = words; }
        if (keep.length === 1) { return keep[0].substr(0, 3).toUpperCase(); }
        return (keep[0].charAt(0) + keep[1].charAt(0)).toUpperCase();
    }

    function colorFor(name) {
        var s = cleanName(name), h = 0;
        for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 360; }
        return 'hsl(' + h + ',52%,40%)';
    }

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) { e.className = cls; }
        if (text !== undefined) { e.textContent = text; }
        return e;
    }

    function teamEl(name, cls) {
        var t = el('div', cls);
        var a = el('div', 'avatar', initials(name));
        a.style.backgroundColor = colorFor(name);
        t.appendChild(a);
        t.appendChild(el('div', 'tname', name));
        return t;
    }

    function hexToRgba(hex, a) {
        var v = parseInt(hex.replace('#', ''), 16);
        return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')';
    }

    // ---------- Budowanie ekranu ----------
    function buildRows(groups) {
        var container = $('rows');
        container.innerHTML = '';
        state.rows = [];
        state.flat = [];
        state.cols = [];

        for (var r = 0; r < groups.length; r++) {
            var g = groups[r];
            var rowEl = el('div', 'row');
            var title = el('div', 'row-title');
            var bar = el('span', 'bar');
            bar.style.backgroundColor = g.category.color;
            title.appendChild(bar);
            title.appendChild(el('span', '', g.category.name));
            title.appendChild(el('span', 'count', String(g.events.length)));
            rowEl.appendChild(title);

            var track = el('div', 'row-track');
            var cards = [];
            for (var c = 0; c < g.events.length; c++) {
                var ev = g.events[c];
                ev.flatIndex = state.flat.length;
                ev.rowIndex = r;
                ev.colIndex = c;
                state.flat.push(ev);

                var card = el('div', 'card' + (ev.away ? '' : ' single'));
                var accent = el('div', 'accent');
                accent.style.backgroundColor = g.category.color;
                card.appendChild(accent);
                var teams = el('div', 'teams');
                teams.appendChild(teamEl(ev.home, 'team'));
                if (ev.away) { teams.appendChild(teamEl(ev.away, 'team')); }
                card.appendChild(teams);
                card.appendChild(el('div', 'play'));
                track.appendChild(card);
                cards.push(card);
            }
            rowEl.appendChild(track);
            container.appendChild(rowEl);
            state.rows.push({ category: g.category, events: g.events, el: rowEl, track: track, cards: cards });
            state.cols.push(0);
        }
    }

    function focusedEvent() {
        var row = state.rows[state.row];
        return row ? row.events[state.cols[state.row]] : null;
    }

    function updateFocus() {
        var R = rem();
        for (var r = 0; r < state.rows.length; r++) {
            var row = state.rows[r];
            var active = r === state.row;
            row.el.className = 'row' + (active ? ' active' : '');
            for (var c = 0; c < row.cards.length; c++) {
                var isF = active && c === state.cols[r];
                var cls = 'card' + (row.events[c].away ? '' : ' single') + (isF ? ' focused' : '');
                if (row.cards[c].className !== cls) { row.cards[c].className = cls; }
            }
            // przesunięcie poziome: zaznaczona karta jako druga od lewej
            var shift = Math.max(0, state.cols[r] - 1) * 40.4 * R;
            row.track.style.webkitTransform = row.track.style.transform = 'translateX(' + (-shift) + 'px)';
        }
        var y = -state.row * 30 * R;
        var rows = $('rows');
        rows.style.webkitTransform = rows.style.transform = 'translateY(' + y + 'px)';
        updateHero(focusedEvent());
    }

    function updateHero(ev) {
        if (!ev) { return; }
        var cat = ev.category;
        var pill = $('hero-cat');
        pill.textContent = cat.name;
        pill.style.backgroundColor = cat.color;
        $('hero-bg').style.backgroundColor = hexToRgba(cat.color, 0.28);

        var home = $('hero-home'), away = $('hero-away');
        home.innerHTML = '';
        away.innerHTML = '';
        var h = teamEl(ev.home, '');
        while (h.firstChild) { home.appendChild(h.firstChild); }
        if (ev.away) {
            var a = teamEl(ev.away, '');
            while (a.firstChild) { away.appendChild(a.firstChild); }
            $('hero-vs').style.display = '';
            away.style.display = '';
        } else {
            $('hero-vs').style.display = 'none';
            away.style.display = 'none';
        }
    }

    // ---------- Nawigacja ----------
    function move(dr, dc) {
        if (!state.rows.length) { return; }
        if (dr) {
            var nr = state.row + dr;
            if (nr < 0 || nr >= state.rows.length) { return; }
            state.row = nr;
        }
        if (dc) {
            var len = state.rows[state.row].events.length;
            var nc = state.cols[state.row] + dc;
            if (nc < 0 || nc >= len) { return; }
            state.cols[state.row] = nc;
        }
        updateFocus();
    }

    // ---------- Odtwarzacz ----------
    function play(ev) {
        if (!ev) { return; }
        state.playing = ev;
        state.screen = 'player';
        $('player').className = '';

        var cat = ev.category;
        $('osd-cat').textContent = cat.name;
        $('osd-cat').style.backgroundColor = cat.color;
        $('osd-title').textContent = ev.title;
        $('osd-pos').textContent = (ev.flatIndex + 1) + ' / ' + state.flat.length;
        $('loader-title').textContent = ev.title;
        $('player-loader').style.display = '';

        // Nowy iframe za każdym razem – adresy różnią się tylko #kotwicą,
        // więc samo podmienienie src nie przeładowałoby strony.
        var holder = $('frame-holder');
        holder.innerHTML = '';
        var frame = document.createElement('iframe');
        frame.setAttribute('tabindex', '-1');
        frame.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
        frame.setAttribute('allowfullscreen', 'true');
        frame.onload = hideLoader;
        frame.src = ev.url;
        holder.appendChild(frame);

        clearTimeout(state.loaderTimer);
        state.loaderTimer = setTimeout(hideLoader, 10000);
        showOsd();
    }

    function hideLoader() {
        clearTimeout(state.loaderTimer);
        $('player-loader').style.display = 'none';
        keepFocus();
    }

    function stop() {
        state.screen = 'home';
        state.playing = null;
        clearTimeout(state.loaderTimer);
        clearTimeout(state.osdTimer);
        $('frame-holder').innerHTML = '';
        $('player').className = 'hidden';
        updateFocus();
    }

    function playRelative(delta) {
        if (!state.playing) { return; }
        var i = state.playing.flatIndex + delta;
        if (i < 0) { i = state.flat.length - 1; }
        if (i >= state.flat.length) { i = 0; }
        var ev = state.flat[i];
        state.row = ev.rowIndex;
        state.cols[ev.rowIndex] = ev.colIndex;
        play(ev);
    }

    function showOsd() {
        $('player-osd').className = '';
        clearTimeout(state.osdTimer);
        state.osdTimer = setTimeout(function () { $('player-osd').className = 'off'; }, 5000);
    }

    function openInBrowser(ev) {
        if (!ev) { return; }
        if (IS_TIZEN) {
            try {
                var ctrl = new window.tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', ev.url);
                window.tizen.application.launchAppControl(ctrl, null, function () {}, function (e) {
                    toast('Nie udało się otworzyć przeglądarki: ' + e.message);
                });
            } catch (e) { toast('Nie udało się otworzyć przeglądarki'); }
        } else {
            window.open(ev.url, '_blank');
        }
    }

    // Strona w iframe nie może przejąć fokusu – inaczej pilot przestałby sterować aplikacją.
    function keepFocus() {
        try {
            if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
                document.activeElement.blur();
            }
            window.focus();
        } catch (e) {}
    }

    function exitApp() {
        if (IS_TIZEN) {
            try { window.tizen.application.getCurrentApplication().exit(); } catch (e) {}
        }
    }

    // ---------- Klawisze ----------
    function onKey(e) {
        var k = e.keyCode;
        if (state.screen === 'player') {
            showOsd();
            switch (k) {
                case KEY.BACK: case KEY.ESC: case KEY.BACKSPACE: stop(); break;
                case KEY.CH_UP: case KEY.PAGE_UP: case KEY.RIGHT: playRelative(1); break;
                case KEY.CH_DOWN: case KEY.PAGE_DOWN: case KEY.LEFT: playRelative(-1); break;
                case KEY.RED: openInBrowser(state.playing); break;
                default: return;
            }
        } else {
            switch (k) {
                case KEY.LEFT: move(0, -1); break;
                case KEY.RIGHT: move(0, 1); break;
                case KEY.UP: move(-1, 0); break;
                case KEY.DOWN: move(1, 0); break;
                case KEY.ENTER: case KEY.PLAY_PAUSE: play(focusedEvent()); break;
                case KEY.RED: openInBrowser(focusedEvent()); break;
                case KEY.BACK: exitApp(); break;
                default: return;
            }
        }
        e.preventDefault();
    }

    function registerTvKeys() {
        if (!(window.tizen && window.tizen.tvinputdevice)) { return; }
        var keys = ['ChannelUp', 'ChannelDown', 'ColorF0Red', 'MediaPlayPause', 'Info'];
        for (var i = 0; i < keys.length; i++) {
            try { window.tizen.tvinputdevice.registerKey(keys[i]); } catch (e) {}
        }
    }

    // ---------- Różne ----------
    var toastTimer = null;
    function toast(msg) {
        var t = $('toast');
        t.textContent = msg;
        t.className = 'show';
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.className = ''; }, 4000);
    }

    function tickClock() {
        var d = new Date();
        var m = d.getMinutes();
        $('clock').textContent = d.getHours() + ':' + (m < 10 ? '0' : '') + m;
    }

    function start() {
        registerTvKeys();
        document.addEventListener('keydown', onKey);
        window.addEventListener('blur', function () {
            if (state.screen === 'player') { setTimeout(keepFocus, 50); }
        });
        tickClock();
        setInterval(tickClock, 10000);

        SportData.load(function (events, source) {
            if (!events.length) {
                $('splash-msg').textContent = 'Nie udało się pobrać listy wydarzeń. Sprawdź połączenie z internetem i uruchom aplikację ponownie.';
                return;
            }
            buildRows(SportData.groupByCategory(events));
            $('status').textContent = events.length + ' wydarzeń · źródło: ' + source;
            updateFocus();
            var splash = $('splash');
            splash.className = 'fade';
            setTimeout(function () { splash.style.display = 'none'; }, 550);
            if (source !== 'GitHub') { toast('Brak połączenia z GitHubem – lista z: ' + source); }
        });

        // Po powrocie aplikacji z tła (np. z przeglądarki) odśwież zaznaczenie.
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) { updateFocus(); }
        });
        window.addEventListener('resize', updateFocus);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
}());
