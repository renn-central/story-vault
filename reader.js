// The in-page EPUB reader. Fetches a book from Google Drive and shows it on a
// parchment page; the place you stopped at is remembered on this device.
(() => {
    // Public browser key: Google only accepts it from renn-central.github.io,
    // and only for the Drive API.
    const DRIVE_KEY = 'AIzaSyDHONQvOi5-axDHHS6vIrS3hZYGak-iiF4';
    const fileUrl = (id, query) => `https://www.googleapis.com/drive/v3/files/${id}?${query}&key=${DRIVE_KEY}`;

    const CAT = '<svg viewBox="0 0 150 105" aria-hidden="true"><path d="M118 72C146 70 140 92 128 100C122 106 112 100 118 94C126 88 128 82 112 80Z" fill="#c9732f"/><ellipse cx="80" cy="56" rx="50" ry="27" fill="#d9843a"/><path d="M75 31q8 12 2 24M93 32q9 12 4 25M110 40q8 9 5 20" stroke="#a9581e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M20 44L18 16L38 32ZM50 30L70 18L66 46Z" fill="#d9843a"/><circle cx="43" cy="55" r="26" fill="#e08d42"/><ellipse cx="43" cy="66" rx="14" ry="10" fill="#f6dcb4"/><path d="M29 52q6 6 12 0M49 52q6 6 12 0" stroke="#3a220e" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M40 61h6l-3 4Z" fill="#a9473a"/><ellipse cx="62" cy="78" rx="12" ry="6" fill="#f6dcb4"/><ellipse cx="88" cy="79" rx="12" ry="6" fill="#f6dcb4"/></svg>';

    const css = `
    .reader { position: fixed; inset: 0; z-index: 250; display: flex; flex-direction: column; background: #14241a; color: #f3e9d2; font-family: 'Crimson Text', Georgia, serif; }
    .reader, .reader * { box-sizing: border-box; }
    .reader[hidden] { display: none; }
    .reader-bar { display: flex; align-items: center; gap: 8px; padding: 8px 10px; background: #32200f; border-bottom: 2px solid #6e5119; }
    .reader-title { flex: 1; min-width: 0; text-align: center; font-size: 1.15rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .reader button, .reader select { font: 600 1rem 'Crimson Text', Georgia, serif; color: #f3e9d2; background: #4a2d17; border: 1px solid #6e5119; border-radius: 5px; min-width: 40px; height: 38px; padding: 0 10px; cursor: pointer; }
    .reader button:focus-visible, .reader select:focus-visible { outline: 2px solid #f1d98c; }
    .reader .reader-toc { width: 46px; padding: 0; appearance: none; -webkit-appearance: none; text-align: center; text-align-last: center; }
    .reader-page { flex: 1; min-height: 0; position: relative; width: min(1100px, 100% - 20px); margin: 10px auto; padding: 24px 28px; background: #f6ead0; border-radius: 6px; box-shadow: 0 0 0 6px #4a2d17, 0 0 40px rgba(255, 196, 100, 0.25); }
    .reader-stage { width: 100%; height: 100%; }
    .reader-touch { position: absolute; inset: 0; cursor: pointer; touch-action: none; }
    .reader-message { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 2rem; text-align: center; font-size: 1.2rem; color: #3b2a14; background: #f6ead0; border-radius: 6px; }
    .reader-message[hidden] { display: none; }
    .reader-foot { display: flex; align-items: center; gap: 12px; padding: 4px 12px 10px; }
    .reader-track { flex: 1; position: relative; height: 34px; margin: 0 20px; }
    .reader-track::before { content: ''; position: absolute; left: -20px; right: -20px; bottom: 6px; height: 6px; border-radius: 3px; background: #4a2d17; }
    .reader-cat { position: absolute; bottom: 8px; left: 0; width: 40px; transform: translateX(-50%); transition: left 0.3s ease; }
    .reader-cat svg { display: block; width: 100%; }
    .reader-percent { min-width: 3.2em; text-align: right; }
    @media (max-width: 639px) {
        .reader-page { width: calc(100% - 16px); margin: 8px auto; padding: 16px 14px; box-shadow: 0 0 0 4px #4a2d17; }
        .reader-title { font-size: 1rem; }
    }
    /* A phone on its side: slimmer bars, so the pages get the height. */
    @media (orientation: landscape) and (max-height: 500px) {
        .reader-bar { padding: 3px 10px; }
        .reader .reader-bar button, .reader .reader-bar select, .reader .reader-foot button { height: 30px; }
        .reader-page { width: calc(100% - 16px); margin: 5px auto; padding: 10px 16px; box-shadow: 0 0 0 3px #4a2d17; }
        .reader-foot { padding: 0 12px 3px; }
        .reader-track { height: 30px; }
    }

    /* Page curl. The browser photographs the page before and after a turn; the top
       photo is peeled away along a slanted fold, with the back of the leaf riding it. */
    .reader-curl { display: none; position: absolute; top: 0; bottom: 0; left: 0; pointer-events: none; }
    html[data-turn] { view-transition-name: none; }
    html[data-turn] .reader-page { view-transition-name: leaf; }
    html[data-turn] .reader-curl {
        display: block; view-transition-name: curl;
        width: calc(var(--fold-width) + var(--fold-slant));
        clip-path: polygon(var(--fold-slant) 0, 100% 0, calc(100% - var(--fold-slant)) 100%, 0 100%);
        background: linear-gradient(90deg, rgba(60, 35, 10, 0.05), #e3d1a8 35%, #fffaea 72%, #d8c293 92%, #a98f62);
    }
    html[data-turn]::view-transition-group(*) { animation-duration: 0.65s; }
    html[data-turn]::view-transition-old(leaf), html[data-turn]::view-transition-new(leaf) { animation: none; mix-blend-mode: normal; opacity: 1; }
    html[data-turn]::view-transition-old(curl) { display: none; }
    html[data-turn]::view-transition-new(curl) { mix-blend-mode: normal; animation: curl-fade 0.65s linear both; }
    html[data-turn]::view-transition-group(curl) { filter: drop-shadow(-10px 0 12px rgba(40, 20, 0, 0.35)); }
    html[data-turn="next"]::view-transition-old(leaf) { z-index: 1; animation: curl-peel 0.65s ease-in-out both; }
    html[data-turn="next"]::view-transition-group(curl) { animation: curl-ride 0.65s ease-in-out both; }
    html[data-turn="prev"]::view-transition-new(leaf) { z-index: 1; animation: curl-peel 0.65s ease-in-out reverse both; }
    html[data-turn="prev"]::view-transition-group(curl) { animation: curl-ride 0.65s ease-in-out reverse both; }
    @keyframes curl-peel {
        from { clip-path: polygon(0 0, calc(var(--leaf-width) + var(--fold-slant)) 0, var(--leaf-width) 100%, 0 100%); }
        to { clip-path: polygon(0 0, 0 0, calc(0px - var(--fold-slant)) 100%, 0 100%); }
    }
    /* "translate" adds to the position the browser already gave the group. */
    @keyframes curl-ride {
        from { translate: calc(var(--leaf-width) - var(--fold-width)) 0; }
        to { translate: calc(0px - var(--fold-width) - var(--fold-slant)) 0; }
    }
    @keyframes curl-fade { 0%, 100% { opacity: 0; } 12%, 85% { opacity: 1; } }`;

    const html = `
        <div class="reader-bar">
            <button data-act="close" aria-label="Close book">&#8592;</button>
            <select class="reader-toc" aria-label="Chapters"></select>
            <div class="reader-title" id="readerTitle"></div>
            <button data-act="smaller" aria-label="Smaller text">A&minus;</button>
            <button data-act="bigger" aria-label="Bigger text">A+</button>
        </div>
        <div class="reader-page">
            <div class="reader-stage"></div>
            <div class="reader-touch"></div>
            <div class="reader-curl"></div>
            <div class="reader-message" role="status"></div>
        </div>
        <div class="reader-foot">
            <button data-act="prev" aria-label="Previous page">&#8249;</button>
            <div class="reader-track"><div class="reader-cat">${CAT}</div></div>
            <span class="reader-percent"></span>
            <button data-act="next" aria-label="Next page">&#8250;</button>
        </div>`;

    let root, els, book, rendition, key, cfi, session = 0, abort, returnFocus;

    const load = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
    let textSize = Number(load('storyvault.textSize')) || 110;

    const scripts = {};
    function loadScript(src) {
        return scripts[src] ||= new Promise((resolve, reject) => {
            const el = document.createElement('script');
            el.src = src;
            el.onload = resolve;
            el.onerror = () => { delete scripts[src]; el.remove(); reject(new Error('Could not load the reader')); };
            document.head.appendChild(el);
        });
    }

    function build() {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
        root = document.createElement('div');
        root.className = 'reader';
        root.hidden = true;
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-labelledby', 'readerTitle');
        root.innerHTML = html;
        document.body.appendChild(root);
        const $ = s => root.querySelector(s);
        els = {
            title: $('.reader-title'), toc: $('.reader-toc'), stage: $('.reader-stage'), touch: $('.reader-touch'),
            message: $('.reader-message'), cat: $('.reader-cat'), percent: $('.reader-percent'), close: $('[data-act="close"]')
        };

        root.addEventListener('click', e => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'close') close();
            else if (act === 'prev') turn('prev');
            else if (act === 'next') turn('next');
            else if (act === 'smaller') resize(-10);
            else if (act === 'bigger') resize(10);
        });
        els.toc.addEventListener('change', () => {
            if (els.toc.value) rendition?.display(els.toc.value);
            els.toc.selectedIndex = 0;
        });

        // The book's own frame runs no scripts, so taps and swipes are caught on a layer above it.
        let startX = null;
        els.touch.addEventListener('pointerdown', e => { startX = e.clientX; });
        els.touch.addEventListener('pointerup', e => {
            if (startX === null) return;
            const dx = e.clientX - startX;
            startX = null;
            if (Math.abs(dx) > 40) return turn(dx < 0 ? 'next' : 'prev');
            const box = els.touch.getBoundingClientRect();
            turn(e.clientX - box.left < box.width / 3 ? 'prev' : 'next');
        });

        // Capture phase, so the book popup underneath doesn't also react to these keys.
        window.addEventListener('keydown', e => {
            if (root.hidden) return;
            e.stopPropagation();
            if (e.key === 'Escape') return close();
            if (e.target === els.toc) return;
            if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn('prev');
            else if (e.key === 'ArrowRight' || e.key === 'PageDown') turn('next');
        }, true);

        window.matchMedia('(orientation: landscape)').addEventListener('change', () => rendition?.spread('auto', spreadWidth()));

        // The phone's back button closes the book instead of leaving the library.
        window.addEventListener('popstate', () => { if (!root.hidden) hide(); });
    }

    let turning = false, queued = null; // one tap made mid-turn is kept
    async function turn(direction) {
        if (!rendition || !els.message.hidden) return;
        if (turning) { queued = direction; return; }
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!document.startViewTransition || still) return rendition[direction]();

        turning = true;
        const view = rendition;
        const page = els.stage.parentElement;
        const width = page.offsetWidth;
        const style = document.documentElement.style;
        style.setProperty('--leaf-width', `${width}px`);
        style.setProperty('--fold-width', `${Math.round(width * (width < 640 ? 0.22 : 0.14))}px`);
        style.setProperty('--fold-slant', `${Math.round(width * 0.12)}px`);
        document.documentElement.dataset.turn = direction;
        try {
            // The manager moves the page at once; rendition.next() waits for a frame,
            // and no frames are drawn while the browser is holding the old picture.
            await document.startViewTransition(async () => {
                await view.manager[direction]();
                view.reportLocation();
            }).finished;
        } catch (err) {
            console.error(err);
        } finally {
            delete document.documentElement.dataset.turn;
            turning = false;
            const next = queued;
            queued = null;
            if (next) turn(next);
        }
    }

    // Two pages side by side on wide screens, including a phone held sideways.
    const spreadWidth = () => window.matchMedia('(orientation: landscape)').matches ? 560 : 850;

    function applyTextSize() {
        rendition.themes.fontSize(`${textSize}%`);
    }

    async function resize(step) {
        textSize = Math.min(200, Math.max(70, textSize + step));
        save('storyvault.textSize', textSize);
        if (!rendition) return;
        const at = cfi;
        applyTextSize();
        if (at) await rendition.display(at);
    }

    function showProgress(at) {
        if (!book?.locations.length()) return;
        const percent = Math.round(book.locations.percentageFromCfi(at) * 100);
        els.cat.style.left = `${percent}%`;
        els.percent.textContent = `${percent}%`;
    }

    async function download(id, signal) {
        const res = await fetch(fileUrl(id, 'alt=media'), { signal });
        if (!res.ok) throw new Error(res.status === 404
            ? 'Drive could not find this book. Check that it is shared with "Anyone with the link".'
            : `Drive would not hand over this book just now (error ${res.status}). The Download button still works.`);
        const total = Number(res.headers.get('content-length'));
        if (!res.body) return res.arrayBuffer();
        const reader = res.body.getReader();
        const parts = [];
        let got = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(value);
            got += value.length;
            els.message.textContent = total
                ? `Fetching your book… ${Math.min(99, Math.round(got / total * 100))}%`
                : `Fetching your book… ${(got / 1048576).toFixed(1)} MB`;
        }
        return new Blob(parts).arrayBuffer();
    }

    // source is a Drive file id, or the bytes of an .epub file.
    async function open(source, title, id = source) {
        if (!root) build();
        dispose();
        const mine = ++session;
        abort = new AbortController();
        key = `storyvault.place.${id}`;
        cfi = load(key);
        returnFocus = document.activeElement;
        els.title.textContent = title;
        els.toc.innerHTML = '<option value="">&#9776;</option>';
        els.cat.style.left = '0%';
        els.percent.textContent = '';
        els.message.textContent = 'Fetching your book…';
        els.message.hidden = false;
        if (root.hidden) history.pushState({ reader: true }, '');
        root.hidden = false;
        document.body.style.overflow = 'hidden';
        els.close.focus();

        try {
            if (!window.JSZip) await loadScript('vendor/jszip.min.js');
            if (!window.ePub) await loadScript('vendor/epub.min.js');
            const data = typeof source === 'string' ? await download(source, abort.signal) : source;
            if (mine !== session) return;
            els.message.textContent = 'Opening…';

            const opened = ePub();
            book = opened;
            await opened.open(data, 'binary');
            if (mine !== session) return;
            rendition = opened.renderTo(els.stage, { width: '100%', height: '100%', spread: 'auto', minSpreadWidth: spreadWidth() });
            rendition.themes.default({
                'html, body': { background: 'transparent !important', color: '#3b2a14 !important' },
                'p, li, div, span, h1, h2, h3, h4, h5, h6, blockquote': { color: '#3b2a14 !important' },
                'a, a:link': { color: '#6e5119 !important' }
            });
            applyTextSize();
            rendition.on('relocated', location => {
                if (mine !== session) return;
                cfi = location.start.cfi;
                save(key, cfi);
                showProgress(cfi);
            });
            try {
                await rendition.display(cfi || undefined);
            } catch {
                await rendition.display(); // the saved spot no longer exists in this file
            }
            if (mine !== session) return;
            els.message.hidden = true;

            const { toc } = await opened.loaded.navigation;
            if (mine !== session) return;
            const addChapters = (items, depth) => items.forEach(item => {
                els.toc.add(new Option('\u00a0\u00a0'.repeat(depth) + item.label.trim(), item.href));
                addChapters(item.subitems || [], depth + 1);
            });
            addChapters(toc, 0);

            await opened.locations.generate(1600);
            if (mine === session && cfi) showProgress(cfi);
        } catch (err) {
            if (mine !== session || err.name === 'AbortError') return;
            console.error(err);
            els.message.textContent = err.message.startsWith('Drive') ? err.message : 'This book could not be opened. The Download button still works.';
            els.message.hidden = false;
        }
    }

    function dispose() {
        session++;
        abort?.abort();
        try { book?.destroy(); } catch { /* half-opened book */ }
        book = rendition = null;
        if (els) els.stage.innerHTML = '';
    }

    function hide() {
        dispose();
        root.hidden = true;
        document.body.style.overflow = '';
        returnFocus?.focus();
    }

    function close() {
        if (history.state?.reader) history.back(); // popstate hides it
        else hide();
    }

    // False only when Drive says the file is something other than an EPUB.
    const kinds = new Map();
    async function canRead(id) {
        if (!kinds.has(id)) {
            try {
                const res = await fetch(fileUrl(id, 'fields=name,mimeType'));
                if (!res.ok) return true;
                const { name, mimeType } = await res.json();
                kinds.set(id, /\.epub$/i.test(name) || mimeType.startsWith('application/epub'));
            } catch {
                return true;
            }
        }
        return kinds.get(id);
    }

    window.VaultReader = { open, canRead };
})();
