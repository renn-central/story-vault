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
    .reader-sheet { width: 100%; overflow: hidden; background: #f6ead0; }
    .reader-window { position: absolute; overflow: hidden; }
    .reader-window iframe { position: absolute; border: 0; }
`;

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
            message: $('.reader-message'), track: $('.reader-track'), cat: $('.reader-cat'), percent: $('.reader-percent'), close: $('[data-act="close"]')
        };

        root.addEventListener('click', e => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'close') close();
            else if (act === 'prev') turn('prev');
            else if (act === 'next') turn('next');
            else if (act === 'smaller') resize(-10);
            else if (act === 'bigger') resize(10);
        });
        makeDraggable($('.reader-track'));
        els.toc.addEventListener('change', () => {
            if (els.toc.value) goToChapter(els.toc.value);
            els.toc.selectedIndex = 0;
        });

        // The book's own frame runs no scripts, so taps and swipes are caught on a layer above it.
        let press = null;
        els.touch.addEventListener('pointerdown', e => {
            els.touch.setPointerCapture(e.pointerId);
            press = { x: e.clientX, drag: null };
        });
        els.touch.addEventListener('pointermove', e => {
            if (!press) return;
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
            const box = els.touch.getBoundingClientRect();
            turn(Math.abs(e.clientX - x) > 8 ? (e.clientX < x ? 'next' : 'prev') : e.clientX - box.left < box.width / 2 ? 'prev' : 'next');
        };
        els.touch.addEventListener('pointerup', e => release(e, false));
        els.touch.addEventListener('pointercancel', e => release(e, true));

        // Capture phase, so the book popup underneath doesn't also react to these keys.
        window.addEventListener('keydown', e => {
            if (root.hidden) return;
            e.stopPropagation();
            if (e.key === 'Escape') return close();
            if (e.target === els.toc) return;
            if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn('prev');
            else if (e.key === 'ArrowRight' || e.key === 'PageDown') turn('next');
        }, true);

        window.matchMedia('(orientation: landscape)').addEventListener('change', () => {
            root.querySelectorAll('.reader-turn').forEach(el => el.remove());
            rendition?.spread('auto', spreadWidth());
        });

        // The phone's back button closes the book instead of leaving the library.
        window.addEventListener('popstate', () => { if (!root.hidden) hide(); });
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
            turn.flap.style.background = `linear-gradient(${back ? 270 : 90}deg, #d9c495 ${fold - size}px, #fffaea ${fold - size * 0.25}px, #b89e70 ${fold}px)`;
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
        if (turning) { if (!drag) queued = direction; return; }
        turning = direction;
        try {
            const active = await beginTurn(direction);
            if (active) {
                if (drag) {
                    drag.follow(at => draw(active, at));
                    await finishTurn(active, await drag.done);
                } else {
                    await finishTurn(active, true);
                }
            }
        } catch (err) {
            console.error(err);
            els.stage.parentElement.querySelectorAll('.reader-turn').forEach(el => el.remove());
        } finally {
            turning = null;
            const next = queued;
            queued = null;
            if (next) turn(next);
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
        rendition?.display(target).catch(err => console.error(err));
    }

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

    function moveCat(part) {
        els.cat.style.left = `${part * 100}%`;
        els.percent.textContent = `${Math.round(part * 100)}%`;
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
            rendition.display(book.locations.cfiFromPercentage(partAt(e.clientX))).catch(err => console.error(err));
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
            els.message.textContent = 'Opening…';
            data = await repair(data).catch(() => data); // if this fails, open the book as it is
            if (mine !== session) return;

            const opened = ePub();
            book = opened;
            await opened.open(data, 'binary');
            if (mine !== session) return;
            rendition = opened.renderTo(els.stage, { width: '100%', height: '100%', spread: 'auto', minSpreadWidth: spreadWidth() });
            rendition.themes.default({
                'html, body': { background: 'transparent !important', color: '#3b2a14 !important' },
                'p, li, div, span, h1, h2, h3, h4, h5, h6, blockquote': { color: '#3b2a14 !important' },
                'a, a:link': { color: '#6e5119 !important' },
                // Many books are set like print, with indents and no gap between paragraphs.
                p: { 'margin-top': '0 !important', 'margin-bottom': '0.9em !important' }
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
        queued = null;
        els?.stage.parentElement.querySelectorAll('.reader-turn').forEach(el => el.remove());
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

    // Used on sign-out, so an open book doesn't stay on screen.
    function closeIfOpen() {
        if (root && !root.hidden) close();
    }

    window.VaultReader = { open, canRead, close: closeIfOpen };
})();
