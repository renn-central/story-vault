// The in-page EPUB reader. Fetches a book from Google Drive and shows it on a
// parchment page; your place and bookmarks follow your account (reading.js).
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
    .reader-page { flex: 1; min-height: 0; position: relative; width: min(1100px, 100% - 20px); margin: 10px auto; padding: 24px 28px; background: var(--paper); border-radius: 6px; box-shadow: 0 0 0 6px #4a2d17, 0 0 40px rgba(255, 196, 100, 0.25); }
    .reader-stage { width: 100%; height: 100%; }
    .reader-touch { position: absolute; inset: 0; cursor: pointer; touch-action: none; }
    .reader-message { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 2rem; text-align: center; font-size: 1.2rem; color: var(--ink); background: var(--paper); border-radius: 6px; }
    .reader-message[hidden] { display: none; }
    .reader-foot { display: flex; align-items: center; gap: 12px; padding: 4px 12px 10px; }
    .reader-track { flex: 1; position: relative; height: 34px; margin: 0 20px; }
    .reader-track::before { content: ''; position: absolute; left: -20px; right: -20px; bottom: 6px; height: 6px; border-radius: 3px; background: #4a2d17; }
    .reader-cat { position: absolute; bottom: 8px; left: 0; width: 40px; transform: translateX(-50%); transition: left 0.3s ease; }
    .reader-cat svg { display: block; width: 100%; }
    .reader-track.ready { cursor: grab; touch-action: none; }
    .reader-track.dragging { cursor: grabbing; }
    .reader-track.dragging .reader-cat { transition: none; }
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

    /* Page turns are drawn with copies of the page laid over the real one. */
    .reader, .reader * { -webkit-tap-highlight-color: transparent; }
    .reader-page, .reader-bar, .reader-foot { -webkit-user-select: none; user-select: none; }
    .reader-touch { z-index: 3; outline: none; }
    .reader-turn { position: absolute; inset: 0; z-index: 2; overflow: hidden; border-radius: 6px; pointer-events: none; }
    .reader-turn > div { position: absolute; top: 0; bottom: 0; left: 0; }
    .reader-sheet { width: 100%; overflow: hidden; background: var(--paper); }
    .reader-window { position: absolute; overflow: hidden; }
    .reader-window iframe { position: absolute; border: 0; }

    .reader { --paper: #f6ead0; --ink: #3b2a14; --link: #6e5119; --curl: #d9c495; --curl-light: #fffaea; --curl-dark: #b89e70; }
    .reader[data-theme="sepia"] { --paper: #e5cc9b; --ink: #42290f; --link: #6b430f; --curl: #cfb178; --curl-light: #f8e8c2; --curl-dark: #a5854c; }
    .reader[data-theme="night"] { --paper: #15120e; --ink: #c4b595; --link: #d3a95a; --curl: #2b241b; --curl-light: #4a3f2f; --curl-dark: #100d09; }

    .reader [hidden] { display: none !important; }
    .reader-panel { position: absolute; z-index: 7; top: 58px; right: 8px; width: min(320px, 100% - 16px); max-height: 70%; overflow-y: auto; padding: 12px; background: #32200f; border: 1px solid #6e5119; border-radius: 8px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6); }
    .reader-row { display: flex; gap: 8px; margin-bottom: 8px; }
    .reader-row > button { flex: 1; }
    .reader button[aria-pressed="true"] { background: #8a6420; border-color: #f1d98c; }
    .reader-wide { width: 100%; }
    .reader-marks { list-style: none; margin: 10px 0 0; padding: 0; }
    .reader-marks li { display: flex; gap: 6px; margin-bottom: 6px; }
    .reader .reader-marks .reader-jump { flex: 1; min-width: 0; height: auto; padding: 6px 10px; text-align: left; font-weight: 400; }
    .reader-jump b, .reader-jump span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .reader-note { margin: 8px 0 0; font-size: 0.95rem; opacity: 0.8; }
    .reader button.reader-ribbon svg { display: block; width: 16px; margin: auto; fill: none; stroke: currentColor; stroke-width: 2; }
    .reader button.reader-ribbon.marked svg { fill: #e0a23c; stroke: #e0a23c; }

    .reader-guide { position: absolute; inset: 0; z-index: 4; display: flex; border-radius: 6px; overflow: hidden; background: rgba(12, 20, 14, 0.9); text-align: center; font-size: 1.15rem; }
    .reader-guide > div { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 6px; }
    .reader-guide > div b { font-size: 2rem; color: #f1d98c; }
    .reader-guide > div:nth-child(1), .reader-guide > div:nth-child(3) { width: 30%; }
    .reader-guide > div:nth-child(2) { width: 40%; border-left: 2px dashed #a8832f; border-right: 2px dashed #a8832f; }
    .reader-guide-foot { position: absolute; left: 0; right: 0; bottom: 8%; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0 10px; }
    /* Sideways there is little height: keep the columns above, and the buttons in a row. */
    @media (orientation: landscape) and (max-height: 500px) {
        .reader-guide > div:not(.reader-guide-foot) { padding-bottom: 96px; gap: 2px; }
        .reader-guide > .reader-guide-foot { flex-flow: row wrap; justify-content: center; bottom: 12px; }
        .reader-guide-foot span { width: 100%; }
    }

    .reader-picture { position: fixed; inset: 0; z-index: 8; overflow: hidden; background: rgba(8, 6, 4, 0.96); touch-action: none; cursor: grab; }
    .reader-picture img { position: absolute; left: 0; top: 0; transform-origin: 0 0; max-width: none; background: #f6ead0; -webkit-user-drag: none; }
    .reader-picture-bar { position: absolute; right: 10px; bottom: 14px; display: flex; gap: 8px; }

    .reader-zooms { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
    .reader .reader-zooms button { position: absolute; width: 38px; padding: 0; pointer-events: auto; background: rgba(50, 32, 15, 0.85); }
    .reader-zooms svg { display: block; width: 20px; margin: auto; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }

    .reader-mini { display: none; }
    .reader [data-act="guide"] { display: none; }
    /* Phones: the bars float over the page and slide away, so the text gets the
       whole screen and nothing is re-laid out when they come and go. */
    @media (max-width: 639px), (orientation: landscape) and (max-height: 500px) {
        .reader [data-act="guide"] { display: block; }
        .reader .reader-page { width: calc(100% - 12px); margin: 6px auto 0; padding: 14px 14px 8px; box-shadow: 0 0 0 3px #4a2d17; }
        .reader-mini { display: flex; align-items: center; gap: 8px; height: 20px; padding: 2px 12px 0; font-size: 0.8rem; opacity: 0.75; }
        .reader-mini i { flex: 1; height: 3px; border-radius: 2px; background: #4a2d17; overflow: hidden; }
        .reader-mini u { display: block; height: 100%; width: 0; background: #c9963a; }
        .reader .reader-bar, .reader .reader-foot { position: absolute; left: 0; right: 0; z-index: 6; transition: transform 0.25s ease, visibility 0.25s; }
        .reader .reader-bar { top: 0; }
        .reader .reader-foot { bottom: 0; background: #32200f; border-top: 2px solid #6e5119; padding-top: 6px; }
        .reader.immersed .reader-bar { transform: translateY(-105%); visibility: hidden; }
        .reader.immersed .reader-foot { transform: translateY(105%); visibility: hidden; }
    }
`;

    const html = `
        <div class="reader-bar">
            <button data-act="close" aria-label="Close book">&#8592;</button>
            <select class="reader-toc" aria-label="Chapters"></select>
            <div class="reader-title" id="readerTitle"></div>
            <button class="reader-ribbon" data-act="marks" aria-label="Bookmarks"><svg viewBox="0 0 16 20"><path d="M2 2h12v16l-6-5-6 5Z"/></svg></button>
            <button data-act="settings" aria-label="Text size and colours">Aa</button>
        </div>
        <div class="reader-panel" data-panel="settings" hidden>
            <div class="reader-row">
                <button data-act="smaller" aria-label="Smaller text">A&minus;</button>
                <button data-act="bigger" aria-label="Bigger text">A+</button>
            </div>
            <div class="reader-row">
                <button data-theme-pick="day">Day</button>
                <button data-theme-pick="sepia">Sepia</button>
                <button data-theme-pick="night">Night</button>
            </div>
            <button class="reader-wide" data-act="guide">Show tap guide</button>
        </div>
        <div class="reader-panel" data-panel="marks" hidden>
            <button class="reader-wide" data-act="mark">Bookmark this page</button>
            <ul class="reader-marks"></ul>
            <p class="reader-note"></p>
        </div>
        <div class="reader-page">
            <div class="reader-stage"></div>
            <div class="reader-touch"></div>
            <div class="reader-zooms"></div>
            <div class="reader-message" role="status"></div>
            <div class="reader-guide" hidden>
                <div><b>&#8249;</b>Tap here to go back</div>
                <div><b>&#9776;</b>Tap the middle to show or hide the bars</div>
                <div><b>&#8250;</b>Tap here to go forward</div>
                <div class="reader-guide-foot">
                    <span>You can also swipe: left to go forward, right to go back.</span>
                    <button data-act="got">Got it</button>
                    <button data-act="never">Don't show this again</button>
                </div>
            </div>
        </div>
        <div class="reader-mini" aria-hidden="true"><i><u></u></i><span></span></div>
        <div class="reader-foot">
            <button data-act="prev" aria-label="Previous page">&#8249;</button>
            <div class="reader-track"><div class="reader-cat">${CAT}</div></div>
            <span class="reader-percent"></span>
            <button data-act="next" aria-label="Next page">&#8250;</button>
        </div>
        <div class="reader-picture" hidden>
            <img alt="">
            <div class="reader-picture-bar">
                <button data-zoom="out" aria-label="Zoom out">&minus;</button>
                <button data-zoom="in" aria-label="Zoom in">+</button>
                <button data-zoom="close">Close</button>
            </div>
        </div>`;

    let root, els, book, rendition, reading, cfi, here, toc = [], session = 0, abort, returnFocus;
    // Your place is only saved once you have moved, so merely opening a book on
    // one device never overrides where you got to on another.
    let moved = false, peeking = false, hideTimer, viewer;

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

    // Carries a finger's position to the turn, which may still be getting ready.
    function dragger(direction) {
        let show = null, finish;
        const drag = {
            direction, at: 0,
            done: new Promise(resolve => { finish = resolve; }),
            move(dx, width) {
                drag.at = Math.max(0, Math.min(1, (direction === 'next' ? -dx : dx) / (width * 0.85)));
                show?.(drag.at);
            },
            follow(draw) { show = draw; draw(drag.at); },
            end: keep => finish(keep)
        };
        return drag;
    }

    const THEMES = ['day', 'sepia', 'night'];
    let theme = THEMES.includes(load('storyvault.theme')) ? load('storyvault.theme') : 'day';
    const phone = () => window.matchMedia('(max-width: 639px), (orientation: landscape) and (max-height: 500px)').matches;

    function colour(doc) {
        const tone = name => getComputedStyle(root).getPropertyValue(name).trim();
        let style = doc.getElementById('vault-colours');
        if (!style) {
            style = doc.createElement('style');
            style.id = 'vault-colours';
            (doc.head || doc.documentElement).appendChild(style);
        }
        style.textContent = `html, body { background: transparent !important; color: ${tone('--ink')} !important; }
            p, li, div, span, h1, h2, h3, h4, h5, h6, blockquote { color: ${tone('--ink')} !important; }
            a, a:link { color: ${tone('--link')} !important; }`
            // At night also undo colours the book sets itself. Pictures keep theirs,
            // on a pale backing so that black line drawings stay visible.
            + (theme === 'night' ? `body * { color: ${tone('--ink')} !important; background-color: transparent !important; }
            body a:link { color: ${tone('--link')} !important; }
            body img { background-color: #e8dcc0 !important; }` : '');
    }

    function setTheme(name) {
        theme = name;
        save('storyvault.theme', name);
        root.dataset.theme = name;
        root.querySelectorAll('[data-theme-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themePick === name));
        els.stage.querySelectorAll('iframe').forEach(frame => frame.contentDocument && colour(frame.contentDocument));
    }

    // Phone bars: hidden three seconds into the book, unless you use them first.
    function bars(show) {
        clearTimeout(hideTimer);
        root.classList.toggle('immersed', !show && phone());
        if (!show) closePanels();
    }
    const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(() => bars(false), 3000); };

    function closePanels() {
        root.querySelectorAll('.reader-panel').forEach(panel => { panel.hidden = true; });
    }

    function togglePanel(name) {
        const panel = root.querySelector(`[data-panel="${name}"]`);
        const show = panel.hidden;
        closePanels();
        clearTimeout(hideTimer);
        panel.hidden = !show;
        if (show && name === 'marks') listMarks();
    }

    function showGuide() {
        closePanels();
        bars(false);
        els.guide.hidden = false;
    }

    function hideGuide(forGood) {
        els.guide.hidden = true;
        if (forGood) save('storyvault.noGuide', '1');
        bars(true);
        hideSoon();
    }

    // Bookmarks on the pages now showing.
    function marksHere() {
        if (!here || !reading) return [];
        const compare = new ePub.CFI();
        return reading.marks().filter(m => compare.compare(m.cfi, here.start.cfi) >= 0 && compare.compare(m.cfi, here.end.cfi) <= 0);
    }

    function showMarked() {
        const marked = marksHere().length > 0;
        els.ribbon.classList.toggle('marked', marked);
        els.mark.textContent = marked ? 'Remove the bookmark on this page' : 'Bookmark this page';
        els.mark.disabled = !here;
    }

    function listMarks() {
        showMarked();
        els.marks.textContent = '';
        reading?.marks().forEach(mark => {
            const item = document.createElement('li');
            const jump = document.createElement('button');
            jump.className = 'reader-jump';
            const where = document.createElement('b');
            where.textContent = [mark.percent == null ? '' : `${mark.percent}%`, mark.chapter].filter(Boolean).join(' · ') || 'Bookmark';
            const words = document.createElement('span');
            words.textContent = mark.text || '';
            jump.append(where, words);
            jump.addEventListener('click', () => { closePanels(); goTo(mark.cfi); bars(false); });
            const remove = document.createElement('button');
            remove.textContent = '×';
            remove.setAttribute('aria-label', 'Remove bookmark');
            remove.addEventListener('click', () => { reading.removeMark(mark.id); listMarks(); });
            item.append(jump, remove);
            els.marks.appendChild(item);
        });
        els.note.textContent = reading?.synced ? 'Saved to your account.' : 'Saved on this device only for now.';
    }

    function toggleMark() {
        if (!here) return;
        const marked = marksHere();
        if (marked.length) marked.forEach(m => reading.removeMark(m.id));
        else {
            const section = here.start.href.split('/').pop();
            const chapter = toc.find(item => item.href.split('#')[0].split('/').pop() === section);
            let text = '';
            try {
                const range = rendition.getRange(here.start.cfi);
                const node = range.startContainer;
                text = (node.nodeType === 3 ? node.data.slice(range.startOffset) : node.textContent).trim();
                if (text.length < 20) text = node.parentElement.textContent.trim();
            } catch { /* a page with no words */ }
            reading.addMark({
                cfi: here.start.cfi,
                percent: book.locations.length() ? Math.round(book.locations.percentageFromCfi(here.start.cfi) * 100) : null,
                chapter: chapter?.label.trim() || '',
                text: text.replace(/\s+/g, ' ').slice(0, 80)
            });
        }
        listMarks();
    }

    function goTo(target) {
        moved = true;
        const view = rendition;
        if (view) within(view.display(target)).catch(err => recover(view, err));
    }

    function pictureSource(image, doc) {
        const src = image.localName === 'img' ? image.currentSrc || image.src
            : image.getAttribute('href') || image.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
        return src ? new URL(src, doc.baseURI).href : null;
    }

    const twoPages = () => rendition?.manager?.layout?.divisor > 1;

    // A picture that fills most of a page is tapped like any other page, so it
    // gets its own zoom button instead.
    function fillsPage(size) {
        const view = els.stage.querySelector('.epub-container')?.getBoundingClientRect();
        if (!view) return false;
        const width = size.width / (view.width / (twoPages() ? 2 : 1)), height = size.height / view.height;
        return width * height > 0.5 || (height > 0.7 && width > 0.4);
    }

    // A smaller picture of a useful size under the finger.
    function pictureAt(x, y) {
        for (const frame of els.stage.querySelectorAll('iframe')) {
            const box = frame.getBoundingClientRect();
            const hit = frame.contentDocument?.elementFromPoint(x - box.left, y - box.top);
            if (!hit) continue;
            const image = hit.closest('img, image') || hit.closest('svg')?.querySelector('image');
            if (!image) continue;
            const size = image.getBoundingClientRect();
            if ((size.width < 90 && size.height < 90) || fillsPage(size)) continue;
            const src = pictureSource(image, frame.contentDocument);
            if (src) return src;
        }
        return null;
    }

    function placeZoomButtons() {
        els.zooms.textContent = '';
        const view = els.stage.querySelector('.epub-container')?.getBoundingClientRect();
        if (!view || turning) return;
        const page = els.zooms.getBoundingClientRect();
        els.stage.querySelectorAll('iframe').forEach(frame => {
            const box = frame.getBoundingClientRect();
            frame.contentDocument?.querySelectorAll('img, image').forEach(image => {
                const size = image.getBoundingClientRect();
                const left = box.left + size.left, top = box.top + size.top;
                const middle = left + size.width / 2;
                const src = pictureSource(image, frame.contentDocument);
                if (!src || middle < view.left || middle > view.right || !fillsPage(size)) return;
                const button = document.createElement('button');
                button.setAttribute('aria-label', 'Zoom picture');
                button.innerHTML = '<svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.8 12.8 18 18M6 8.5h5M8.5 6v5"/></svg>';
                button.style.left = `${Math.min(left + size.width, view.right) - page.left - 46}px`;
                button.style.top = `${Math.min(top + size.height, view.bottom) - page.top - 46}px`;
                button.addEventListener('click', () => viewer.open(src));
                els.zooms.appendChild(button);
            });
        });
    }

    // Pictures may still be loading when their page first shows.
    async function zoomButtonsSoon() {
        const mine = session;
        await Promise.all([...els.stage.querySelectorAll('iframe')].map(frame => picturesReady(frame.contentDocument)));
        await FRAME();
        await FRAME();
        if (mine === session) placeZoomButtons();
    }

    function tap(x, y) {
        const box = els.touch.getBoundingClientRect();
        const part = (x - box.left) / box.width;
        const open = root.querySelector('.reader-panel:not([hidden])');
        if (open) return closePanels();
        // The sides always turn. With two pages a picture can sit near an edge, so they are narrower.
        const side = phone() && !twoPages() ? 0.3 : 0.15;
        const picture = part > side && part < 1 - side && pictureAt(x, y);
        if (picture) return viewer.open(picture);
        if (!phone()) return turn(part < 0.5 ? 'prev' : 'next');
        if (part > 0.3 && part < 0.7) return bars(root.classList.contains('immersed'));
        bars(false);
        turn(part < 0.5 ? 'prev' : 'next');
    }

    // Full-screen picture with pinch, wheel and button zoom.
    function pictureViewer(layer) {
        const img = layer.querySelector('img');
        const fingers = new Map();
        let scale = 1, fit = 1, x = 0, y = 0;
        const paint = () => {
            // Keep it from being dragged away: centred while small, edge-bound when large.
            const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
            const bound = (at, size, room) => size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, at));
            x = bound(x, w, layer.clientWidth);
            y = bound(y, h, layer.clientHeight);
            img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        };
        const zoom = (factor, cx = layer.clientWidth / 2, cy = layer.clientHeight / 2) => {
            const next = Math.max(fit, Math.min(Math.max(fit * 6, 3), scale * factor));
            x = cx - (cx - x) * next / scale;
            y = cy - (cy - y) * next / scale;
            scale = next;
            paint();
        };
        const refit = () => {
            fit = Math.min(layer.clientWidth / img.naturalWidth, layer.clientHeight / img.naturalHeight) || 1;
            scale = fit;
            x = y = 0;
            paint();
        };
        img.addEventListener('load', refit);
        window.addEventListener('resize', () => { if (!layer.hidden) refit(); });
        layer.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY / 300), e.clientX, e.clientY); }, { passive: false });
        layer.addEventListener('dblclick', e => { if (!e.target.closest('button')) scale > fit * 1.05 ? refit() : zoom(2.5, e.clientX, e.clientY); });
        layer.addEventListener('pointerdown', e => {
            if (e.target.closest('button')) return;
            layer.setPointerCapture(e.pointerId);
            fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        });
        layer.addEventListener('pointermove', e => {
            const finger = fingers.get(e.pointerId);
            if (!finger) return;
            const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
            const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
            if (other) {
                const before = Math.hypot(finger.x - other.x, finger.y - other.y);
                const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
                x += dx / 2;
                y += dy / 2;
                if (before) zoom(after / before, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
            } else {
                x += dx;
                y += dy;
                paint();
            }
            fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        });
        ['pointerup', 'pointercancel'].forEach(type => layer.addEventListener(type, e => fingers.delete(e.pointerId)));
        layer.addEventListener('click', e => {
            const act = e.target.closest('[data-zoom]')?.dataset.zoom;
            if (act === 'in') zoom(1.6);
            else if (act === 'out') zoom(1 / 1.6);
            else if (act === 'close') history.back(); // popstate hides it
        });
        return {
            get showing() { return !layer.hidden; },
            open(src) {
                history.pushState({ reader: true, picture: true }, '');
                img.removeAttribute('src');
                layer.hidden = false;
                fingers.clear();
                img.src = src;
                layer.querySelector('[data-zoom="close"]').focus();
            },
            hide() { layer.hidden = true; }
        };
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
            message: $('.reader-message'), zooms: $('.reader-zooms'), track: $('.reader-track'), cat: $('.reader-cat'), percent: $('.reader-percent'), close: $('[data-act="close"]'),
            guide: $('.reader-guide'), ribbon: $('.reader-ribbon'), mark: $('[data-act="mark"]'), marks: $('.reader-marks'), note: $('.reader-note'),
            mini: $('.reader-mini u'), miniPercent: $('.reader-mini span')
        };
        viewer = pictureViewer($('.reader-picture'));
        setTheme(theme);
        // Using a bar keeps it up.
        [$('.reader-bar'), $('.reader-foot')].forEach(bar => bar.addEventListener('pointerdown', () => clearTimeout(hideTimer)));
        // Save before the tab is put away; on coming back, catch up with other devices.
        document.addEventListener('visibilitychange', async () => {
            if (root.hidden || !reading) return;
            if (document.hidden) return reading.flush();
            const current = reading;
            if (await current.pull() && !peeking && current === reading && rendition && current.place.cfi) {
                moved = false;
                rendition.display(current.place.cfi).catch(err => console.error(err));
            }
        });
        window.addEventListener('pagehide', () => reading?.flush());
        let resized;
        window.addEventListener('resize', () => {
            els.zooms.textContent = '';
            clearTimeout(resized);
            resized = setTimeout(() => { if (!root.hidden) zoomButtonsSoon(); }, 400);
        });

        root.addEventListener('click', e => {
            const pick = e.target.closest('[data-theme-pick]')?.dataset.themePick;
            if (pick) return setTheme(pick);
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'close') close();
            else if (act === 'prev') turn('prev');
            else if (act === 'next') turn('next');
            else if (act === 'smaller') resize(-10);
            else if (act === 'bigger') resize(10);
            else if (act === 'marks' || act === 'settings') togglePanel(act);
            else if (act === 'mark') toggleMark();
            else if (act === 'guide') showGuide();
            else if (act === 'got') hideGuide(false);
            else if (act === 'never') hideGuide(true);
        });
        makeDraggable($('.reader-track'));
        els.toc.addEventListener('change', () => {
            if (els.toc.value) { goToChapter(els.toc.value); bars(false); }
            els.toc.selectedIndex = 0;
        });

        // The book's own frame runs no scripts, so taps and swipes are caught on a layer above it.
        let press = null;
        els.touch.addEventListener('pointerdown', e => {
            if (e.button > 0) return;
            press?.drag?.end(false);
            els.touch.setPointerCapture(e.pointerId);
            press = { x: e.clientX, drag: null };
        });
        els.touch.addEventListener('pointermove', e => {
            if (!press) return;
            if (e.pointerType === 'mouse' && !e.buttons) return release(e, true);
            const dx = e.clientX - press.x;
            if (!press.drag) {
                if (Math.abs(dx) < 12 || turning) return;
                press.drag = dragger(dx < 0 ? 'next' : 'prev');
                turn(press.drag.direction, press.drag);
            }
            press.drag.move(dx, els.touch.offsetWidth);
        });
        const release = (e, cancelled) => {
            if (!press) return;
            const { x, drag } = press;
            press = null;
            if (drag) return drag.end(!cancelled && drag.at > 0.15);
            if (cancelled) return;
            if (Math.abs(e.clientX - x) > 8) return turn(e.clientX < x ? 'next' : 'prev');
            tap(e.clientX, e.clientY);
        };
        els.touch.addEventListener('pointerup', e => release(e, false));
        els.touch.addEventListener('pointercancel', e => release(e, true));
        els.touch.addEventListener('lostpointercapture', e => release(e, true));
        els.touch.addEventListener('contextmenu', e => { e.preventDefault(); if (press?.drag) release(e, true); });
        window.addEventListener('blur', e => { if (press?.drag) release(e, true); });

        // Capture phase, so the book popup underneath doesn't also react to these keys.
        window.addEventListener('keydown', e => {
            if (root.hidden) return;
            e.stopPropagation();
            if (viewer.showing) { if (e.key === 'Escape') history.back(); return; }
            if (e.key === 'Escape') return root.querySelector('.reader-panel:not([hidden])') ? closePanels() : close();
            if (e.target === els.toc) return;
            if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn('prev');
            else if (e.key === 'ArrowRight' || e.key === 'PageDown') turn('next');
        }, true);

        window.matchMedia('(orientation: landscape)').addEventListener('change', () => {
            root.querySelectorAll('.reader-turn').forEach(el => el.remove());
            rendition?.spread('auto', spreadWidth());
        });

        // The phone's back button closes the book instead of leaving the library.
        window.addEventListener('popstate', () => {
            if (viewer.showing) viewer.hide();
            else if (!root.hidden) hide();
        });
    }

    const FRAME = () => new Promise(resolve => requestAnimationFrame(resolve));

    // Pictures are decoded ahead of being shown; left to itself the browser may paint
    // the page first and fill them in a moment later, which looks like a blink.
    function picturesReady(doc) {
        const images = [...(doc?.images || [])];
        images.forEach(img => { img.decoding = 'sync'; });
        return Promise.all(images.map(img => img.decode().catch(() => {})));
    }

    // A still copy of the pages on screen. The copy's frame runs no scripts either.
    async function copyPage() {
        const page = els.stage.parentElement;
        const origin = page.getBoundingClientRect();
        const edge = { left: origin.left + page.clientLeft, top: origin.top + page.clientTop };
        const window_ = els.stage.querySelector('.epub-container').getBoundingClientRect();
        const sheet = document.createElement('div');
        sheet.className = 'reader-sheet';
        const clip = document.createElement('div');
        clip.className = 'reader-window';
        Object.assign(clip.style, { left: `${window_.left - edge.left}px`, top: `${window_.top - edge.top}px`, width: `${window_.width}px`, height: `${window_.height}px` });
        sheet.appendChild(clip);

        const loads = [];
        els.stage.querySelectorAll('iframe').forEach(source => {
            const box = source.getBoundingClientRect();
            const copy = document.createElement('iframe');
            copy.setAttribute('sandbox', 'allow-same-origin');
            copy.setAttribute('aria-hidden', 'true');
            copy.tabIndex = -1;
            Object.assign(copy.style, { left: `${box.left - window_.left}px`, top: `${box.top - window_.top}px`, width: `${box.width}px`, height: `${box.height}px` });
            const from = source.contentDocument;
            copy.srcdoc = '<!DOCTYPE html>';
            loads.push(new Promise(resolve => {
                copy.onload = () => {
                    const doc = copy.contentDocument;
                    doc.replaceChild(doc.importNode(from.documentElement, true), doc.documentElement);
                    // Some of the reader's styles exist only in memory, so write every rule out.
                    const rules = [...from.styleSheets].map(sheet => {
                        try { return [...sheet.cssRules].map(rule => rule.cssText).join('\n'); } catch { return ''; }
                    }).join('\n');
                    doc.querySelectorAll('style, link[rel="stylesheet"], script').forEach(el => el.remove());
                    const style = doc.createElement('style');
                    style.textContent = rules;
                    doc.documentElement.appendChild(style);
                    picturesReady(doc).then(resolve);
                };
            }));
            clip.appendChild(copy);
        });
        return { sheet, ready: () => Promise.race([Promise.all(loads), new Promise(resolve => setTimeout(resolve, 600))]) };
    }

    const place = () => {
        const view = els.stage.querySelector('iframe');
        return `${view?.contentDocument?.body?.textContent.length}:${Math.round(view?.getBoundingClientRect().left)}`;
    };

    // One turn: the old pages lie on top of the new ones and are folded away.
    let turning = null, queued = null; // one tap made mid-turn is kept
    // The drag being followed, the number of the latest turn, and how to reopen this book.
    let dragging = null, turnNo = 0, reopen;

    // Gives up on a step that never finishes. Time in a hidden tab doesn't count.
    function within(promise, ms = 8000) {
        return new Promise((resolve, reject) => {
            let waited = 0;
            const timer = setInterval(() => {
                if (document.hidden || (waited += 250) < ms) return;
                clearInterval(timer);
                reject(new Error('stalled'));
            }, 250);
            promise.then(resolve, reject).finally(() => clearInterval(timer));
        });
    }

    // epub.js can stop answering altogether; only a fresh copy of the book cures
    // that, so open it again where you were.
    function recover(view, err) {
        if (err.message !== 'stalled') return console.error(err);
        console.warn('The reader stopped responding; reopening the book');
        if (view === rendition) reopen?.();
    }

    // Lets a copy load and paint while all but invisible, so no blank page shows.
    async function reveal(element, copy) {
        element.style.opacity = '0.01';
        await copy.ready();
        await FRAME();
        await FRAME();
    }

    async function beginTurn(direction) {
        const view = rendition;
        const layer = document.createElement('div');
        layer.className = 'reader-turn';
        const old = await copyPage();
        layer.appendChild(old.sheet);
        els.stage.parentElement.appendChild(layer);
        await reveal(layer, old);
        layer.style.opacity = '';
        const before = place();
        await view[direction]();
        // The new pages show from under the old ones, so their pictures must be ready too.
        const pictures = Promise.all([...els.stage.querySelectorAll('iframe')].map(frame => picturesReady(frame.contentDocument)));
        await Promise.race([pictures, new Promise(resolve => setTimeout(resolve, 600))]);
        await FRAME();
        if (view !== rendition || place() === before) { layer.remove(); return null; } // first or last page

        const two = view.manager.layout.divisor > 1;
        const flap = document.createElement('div');
        const edge = document.createElement('div');
        edge.appendChild(document.createElement('div'));
        edge.style.cssText = 'width: 100%; filter: blur(5px)';
        edge.firstChild.style.cssText = 'width: 100%; height: 100%';
        const shade = document.createElement('div');
        flap.style.width = '100%';
        if (two) {
            const next = await copyPage(); // the back of the leaf is the new facing page
            flap.appendChild(next.sheet);
            next.sheet.style.cssText = 'position: absolute; inset: 0';
            layer.append(flap);
            await reveal(flap, next);
        } else {
            layer.append(flap);
        }
        layer.append(shade, edge);
        const turn = { direction, view, layer, old: old.sheet, flap, shade, edge, two, at: 0 };
        draw(turn, 0);
        flap.style.opacity = '';
        return turn;
    }

    // at: 0 = not turned yet, 1 = fully turned.
    function draw(turn, at) {
        turn.at = at;
        const width = turn.layer.offsetWidth;
        const back = turn.direction === 'prev';
        const lift = Math.sin(Math.PI * at);
        // Two pages fold on a straight line, like a leaf hinged at the spine; a single page curls on a slant.
        const slant = turn.two ? 0 : width * 0.1 * lift;
        // Everything is worked out for a page going right-to-left, then mirrored for "previous".
        const x = px => back ? width - px : px;
        const shape = (topLeft, topRight, bottomRight, bottomLeft) =>
            `polygon(${x(topLeft)}px 0, ${x(topRight)}px 0, ${x(bottomRight)}px 100%, ${x(bottomLeft)}px 100%)`;
        // The fold ends on the spine with two pages, and at the far edge with one.
        const fold = turn.two ? width - at * width / 2 : width - at * (width + slant);
        const top = fold + slant / 2, bottom = fold - slant / 2;

        turn.old.style.clipPath = shape(0, top, bottom, 0);
        if (turn.two) {
            const shift = 2 * fold - width;
            turn.flap.style.transform = `translateX(${back ? -shift : shift}px)`;
            turn.flap.style.clipPath = shape(0, top - shift, bottom - shift, 0);
        } else {
            const size = Math.min(width - fold, width * 0.2);
            turn.flap.style.clipPath = shape(top - size, top, bottom, bottom - size * 1.15);
            turn.flap.style.background = `linear-gradient(${back ? 270 : 90}deg, var(--curl) ${fold - size}px, var(--curl-light) ${fold - size * 0.25}px, var(--curl-dark) ${fold}px)`;
        }

        // Soft shadows: beside the free edge of the leaf, and along the fold.
        const free = turn.two ? 2 * fold - width : fold - Math.min(width - fold, width * 0.2);
        const soft = width * 0.05 * lift;
        const side = back ? 270 : 90;
        const band = turn.edge.firstChild.style;
        band.background = `linear-gradient(${side}deg, transparent ${free - soft - slant}px, rgba(40, 20, 0, ${0.3 * lift}) ${free}px)`;
        band.clipPath = shape(free - soft, free, free - slant, free - slant - soft);
        Object.assign(turn.shade.style, { width: '100%', background: `linear-gradient(${side}deg, transparent ${fold - width * 0.09}px, rgba(70, 40, 5, ${0.3 * lift}) ${fold}px, transparent ${fold}px)`, clipPath: shape(0, top, bottom, 0) });
    }

    function settle(turn, to) {
        const from = turn.at;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const time = still ? 0 : 660 * Math.max(0.35, Math.abs(to - from));
        const ease = t => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        return new Promise(resolve => {
            let start;
            const step = now => {
                start ??= now;
                const t = time ? Math.min(1, (now - start) / time) : 1;
                draw(turn, from + (to - from) * ease(t));
                if (t < 1 && turn.layer.isConnected) requestAnimationFrame(step);
                else resolve();
            };
            requestAnimationFrame(step);
        });
    }

    async function finishTurn(turn, keep) {
        await settle(turn, keep ? 1 : 0);
        if (!keep && turn.view === rendition) {
            await turn.view[turn.direction === 'next' ? 'prev' : 'next']();
            await FRAME();
        }
        turn.layer.remove();
    }

    // drag, when given, settles to true (finish the turn) or false (let the page fall back).
    async function turn(direction, drag) {
        if (!rendition || !els.message.hidden) return;
        moved = true;
        closePanels();
        if (turning) { if (!drag) queued = direction; return; }
        turning = direction;
        const mine = ++turnNo;
        const view = rendition;
        dragging = drag;
        els.zooms.textContent = '';
        try {
            const active = await within(beginTurn(direction));
            if (active) {
                let keep = true;
                if (drag) {
                    drag.follow(at => draw(active, at));
                    keep = await drag.done; // as long as the finger stays down
                }
                if (mine === turnNo) await within(finishTurn(active, keep));
            }
        } catch (err) {
            if (mine !== turnNo) return;
            els.stage.parentElement.querySelectorAll('.reader-turn').forEach(el => el.remove());
            recover(view, err);
        } finally {
            if (mine !== turnNo) return; // the book was closed or reopened meanwhile
            turning = dragging = null;
            const next = queued;
            queued = null;
            if (next) turn(next);
            else zoomButtonsSoon();
        }
    }

    // Two pages side by side on wide screens, including a phone held sideways.
    const spreadWidth = () => window.matchMedia('(orientation: landscape)').matches ? 560 : 850;

    // Some books write chapter links relative to the contents file, not the book.
    function goToChapter(href) {
        const [path, anchor] = href.split('#');
        let target = href;
        if (!book.spine.get(path)) {
            const name = path.split('/').pop();
            const section = book.spine.spineItems.find(item => item.href.split('/').pop() === name);
            if (section) target = anchor ? `${section.href}#${anchor}` : section.href;
        }
        goTo(target);
    }

    function applyTextSize() {
        rendition.themes.fontSize(`${textSize}%`);
    }

    async function resize(step) {
        textSize = Math.min(200, Math.max(70, textSize + step));
        save('storyvault.textSize', textSize);
        if (!rendition) return;
        const at = cfi;
        dragging?.end(false);
        const view = rendition;
        applyTextSize();
        if (at) await within(view.display(at)).catch(err => recover(view, err));
    }

    function moveCat(part) {
        els.cat.style.left = `${part * 100}%`;
        els.percent.textContent = `${Math.round(part * 100)}%`;
        els.mini.style.width = `${part * 100}%`;
        els.miniPercent.textContent = els.percent.textContent;
    }

    function showProgress(at) {
        // Positions are only trustworthy once the whole book has been measured.
        if (!els.track.classList.contains('ready') || els.track.classList.contains('dragging')) return;
        moveCat(book.locations.percentageFromCfi(at));
    }

    // Drag the cat along the bar to move through the book. The page changes on
    // letting go, and a plain tap does nothing, so a stray touch keeps your place.
    function makeDraggable(track) {
        let press = null;
        const partAt = x => {
            const box = track.getBoundingClientRect();
            return Math.max(0, Math.min(1, (x - box.left) / box.width));
        };
        track.addEventListener('pointerdown', e => {
            if (!track.classList.contains('ready') || e.button !== 0) return;
            track.setPointerCapture(e.pointerId);
            press = { x: e.clientX, session };
        });
        track.addEventListener('pointermove', e => {
            if (!press || press.session !== session) return;
            if (!track.classList.contains('dragging') && Math.abs(e.clientX - press.x) < 6) return;
            track.classList.add('dragging');
            moveCat(partAt(e.clientX));
        });
        const release = (e, cancelled) => {
            if (!press) return;
            const stale = press.session !== session;
            press = null;
            if (!track.classList.contains('dragging')) return;
            track.classList.remove('dragging');
            if (stale) return;
            if (cancelled || turning) return showProgress(cfi);
            goTo(book.locations.cfiFromPercentage(partAt(e.clientX)));
        };
        track.addEventListener('pointerup', e => release(e, false));
        track.addEventListener('pointercancel', e => release(e, true));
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

    // An EPUB lists its contents, and epub.js only loads pictures that are on the
    // list. Some books leave theirs off, so add them; complete books are left as they are.
    async function repair(data) {
        const zip = await JSZip.loadAsync(data);
        const relabelled = await labelChapters(zip);
        const container = await zip.file('META-INF/container.xml').async('string');
        const path = decodeURIComponent(container.match(/full-path\s*=\s*["']([^"']+)["']/)[1]);
        const contents = await zip.file(path).async('string');
        const manifest = new DOMParser().parseFromString(contents, 'application/xml');
        const base = new URL(path.split('/').map(encodeURIComponent).join('/'), 'file:///');
        const listed = new Set([...manifest.getElementsByTagNameNS('*', 'item')]
            .map(item => decodeURIComponent(new URL(item.getAttribute('href'), base).pathname.slice(1))));
        const folder = path.split('/').slice(0, -1);
        const types = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp', svg: 'svg+xml' };
        const missing = Object.values(zip.files).filter(file => !file.dir && !listed.has(file.name))
            .map(file => ({ name: file.name, type: types[file.name.split('.').pop().toLowerCase()] }))
            .filter(file => file.type);
        const end = contents.match(/<\/([\w-]+:)?manifest\s*>/);
        if (!end || (!missing.length && !relabelled)) return data;
        const items = missing.map(({ name, type }, i) => {
            const parts = name.split('/');
            let shared = 0;
            while (shared < folder.length && folder[shared] === parts[shared]) shared++;
            const href = '../'.repeat(folder.length - shared) + parts.slice(shared).map(encodeURIComponent).join('/');
            return `<${end[1] || ''}item id="vault-picture-${i}" href="${href}" media-type="image/${type}"/>`;
        }).join('');
        zip.file(path, contents.slice(0, end.index) + items + contents.slice(end.index));
        return zip.generateAsync({ type: 'arraybuffer' });
    }

    // epub.js gives up on a whole contents list (and with it the progress and saved
    // spot) if one entry has no label, so give such entries one.
    async function labelChapters(zip) {
        let changed = false;
        for (const file of zip.file(/\.ncx$/i)) {
            const ncx = new DOMParser().parseFromString(await file.async('string'), 'application/xml');
            const bare = [...ncx.getElementsByTagNameNS('*', 'navPoint')]
                .filter(point => ![...point.children].some(child => child.localName === 'navLabel'));
            bare.forEach(point => {
                const label = ncx.createElementNS(point.namespaceURI, 'navLabel');
                const text = ncx.createElementNS(point.namespaceURI, 'text');
                text.textContent = 'Untitled';
                label.appendChild(text);
                point.prepend(label);
            });
            if (bare.length) {
                zip.file(file.name, new XMLSerializer().serializeToString(ncx));
                changed = true;
            }
        }
        return changed;
    }

    // source is a Drive file id, or the bytes of an .epub file.
    // options: peek saves nothing, fromStart ignores the saved place, and onEnd
    // is called once the reader turns to the last page.
    async function open(source, title, id = source, resume, options = {}) {
        if (!root) build();
        dispose();
        const mine = ++session;
        abort = new AbortController();
        const record = reading = VaultReading.open(id);
        let ended = false;
        peeking = Boolean(options.peek);
        els.mark.hidden = peeking;
        const pulled = record.pull();
        cfi = here = null;
        toc = [];
        moved = false;
        closePanels();
        bars(true);
        els.guide.hidden = true;
        viewer.hide();
        showMarked();
        returnFocus = document.activeElement;
        els.title.textContent = title;
        els.toc.innerHTML = '<option value="">&#9776;</option>';
        els.cat.style.left = '0%';
        els.percent.textContent = '';
        els.mini.style.width = '0';
        els.miniPercent.textContent = '';
        els.track.classList.remove('ready', 'dragging');
        els.message.textContent = 'Fetching your book…';
        els.message.hidden = false;
        if (root.hidden) history.pushState({ reader: true }, '');
        root.hidden = false;
        document.body.style.overflow = 'hidden';
        els.close.focus();

        try {
            if (!window.JSZip) await loadScript('vendor/jszip.min.js');
            if (!window.ePub) await loadScript('vendor/epub.min.js');
            let data = typeof source === 'string' ? await download(source, abort.signal) : source;
            if (mine !== session) return;
            const original = data;
            reopen = () => { const at = cfi; open(original, title, id, at, { ...options, fromStart: false }); };
            els.message.textContent = 'Opening…';
            data = await repair(data).catch(() => data); // if this fails, open the book as it is
            if (mine !== session) return;

            const opened = ePub();
            book = opened;
            await opened.open(data, 'binary');
            await pulled;
            if (mine !== session) return;
            cfi = resume || (options.fromStart ? undefined : record.place?.cfi);
            rendition = opened.renderTo(els.stage, { width: '100%', height: '100%', spread: 'auto', minSpreadWidth: spreadWidth() });
            rendition.themes.default({
                // Many books are set like print, with indents and no gap between paragraphs.
                p: { 'margin-top': '0 !important', 'margin-bottom': '0.9em !important' }
            });
            rendition.hooks.content.register(contents => colour(contents.document));
            applyTextSize();
            rendition.on('relocated', location => {
                if (mine !== session) return;
                cfi = location.start.cfi;
                here = location;
                showProgress(cfi);
                showMarked();
                zoomButtonsSoon();
                if (!moved || options.peek) return;
                record.moveTo(cfi, book.locations.length() ? Math.round(book.locations.percentageFromCfi(cfi) * 100) : null);
                if (location.atEnd && !ended) {
                    ended = true;
                    options.onEnd?.();
                }
            });
            try {
                await rendition.display(cfi || undefined);
            } catch {
                await rendition.display(); // the saved spot no longer exists in this file
            }
            if (mine !== session) return;
            // Reading again: the old place, at the end, is replaced by page one.
            if (options.fromStart && !options.peek && !resume && here) record.moveTo(here.start.cfi, 0);
            els.message.hidden = true;
            if (phone() && !load('storyvault.noGuide')) showGuide();
            else hideSoon();

            ({ toc } = await opened.loaded.navigation);
            if (mine !== session) return;
            const addChapters = (items, depth) => items.forEach(item => {
                els.toc.add(new Option('\u00a0\u00a0'.repeat(depth) + item.label.trim(), item.href));
                addChapters(item.subitems || [], depth + 1);
            });
            addChapters(toc, 0);

            await opened.locations.generate(1600);
            if (mine !== session) return;
            els.track.classList.add('ready');
            if (cfi) showProgress(cfi);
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
        turnNo++;
        turning = dragging = queued = null;
        clearTimeout(hideTimer);
        reading?.flush();
        reading = here = null;
        els?.stage.parentElement.querySelectorAll('.reader-turn').forEach(el => el.remove());
        try { book?.destroy(); } catch { /* half-opened book */ }
        book = rendition = null;
        if (els) els.stage.innerHTML = els.zooms.innerHTML = '';
    }

    function hide() {
        dispose();
        viewer.hide();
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

    // Used on sign-out, so an open book doesn't stay on screen.
    function closeIfOpen() {
        if (!root || root.hidden) return;
        if (viewer.showing) history.go(-2);
        else close();
    }

    window.VaultReader = { open, canRead, close: closeIfOpen };
})();
