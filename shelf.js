// My Shelf: want to read, currently reading, finished or did not finish, with
// your stars, a review and the dates of each read. It is saved under your own
// account (reading/{uid}/books/{book}), which the database rules let nobody
// else open. Guests have no shelf.
(() => {
    const STATUSES = { want: 'Want to Read', finished: 'Finished', reading: 'Currently Reading', dnf: 'Did Not Finish' };
    let books = null;   // the collection, once your shelf has loaded
    let entries = {};   // book id -> { status, stars, note, reads: [{ start, end, dnf, reason, asked }] }
    let session = 0;
    let onChange = () => {}, onError = () => {};

    const today = () => {
        const d = new Date();
        return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    };
    const blank = () => ({ status: null, stars: 0, note: '', reads: [] });
    const tidy = shelf => ({ ...blank(), ...shelf, reads: shelf.reads || [] });
    const get = id => entries[id] || blank();
    // The read that is still going, if there is one.
    const openRead = entry => entry.reads.findLast(r => !r.end && !r.dnf);
    const failed = error => {
        console.warn('Could not save your shelf', error.code || error);
        onError('Your shelf could not be saved. Check your connection and try again.');
    };

    function change(id, edit) {
        if (!books) return;
        const entry = structuredClone(get(id));
        edit(entry);
        entries[id] = entry;
        books.doc(id).set({ shelf: entry }, { mergeFields: ['shelf'] }).catch(failed);
        onChange(id);
    }

    // Reads what another device may have saved since.
    async function refresh(id) {
        if (!books) return;
        const mine = session, from = books;
        const before = JSON.stringify(entries);
        try {
            if (id) {
                const shelf = (await from.doc(id).get()).data()?.shelf;
                if (mine !== session) return;
                if (shelf) entries[id] = tidy(shelf); else delete entries[id];
            } else {
                const snapshot = await from.get();
                if (mine !== session) return;
                entries = {};
                snapshot.docs.forEach(doc => { if (doc.data().shelf) entries[doc.id] = tidy(doc.data().shelf); });
            }
        } catch (error) {
            console.warn('Could not refresh your shelf', error.code || error);
            return;
        }
        if (JSON.stringify(entries) !== before) onChange(id);
    }

    const actions = {
        want: id => change(id, e => {
            e.reads = e.reads.filter(r => r !== openRead(e));
            e.status = 'want';
        }),
        reading: (id, { start = null } = {}) => change(id, e => {
            const read = openRead(e);
            if (read) read.start = start; else e.reads.push({ start, end: null });
            e.status = 'reading';
        }),
        finished: (id, { start = null, end = null, stars = 0, note = '' }) => change(id, e => {
            // Choosing Finished on a finished book edits that read rather than adding one.
            let read = openRead(e) || (e.status === 'finished' ? e.reads.findLast(r => !r.dnf) : null);
            if (!read) e.reads.push(read = {});
            Object.assign(read, { start, end, dnf: false });
            Object.assign(e, { status: 'finished', stars, note });
        }),
        dnf: (id, { reason = '' }) => change(id, e => {
            let read = openRead(e);
            if (read) read.end = today();
            else if (e.status === 'dnf') read = e.reads.findLast(r => r.dnf);
            if (!read) e.reads.push(read = { start: null, end: null });
            Object.assign(read, { dnf: true, reason });
            e.status = 'dnf';
        }),
        // "Start reading" from the Read button: always dated today.
        begin: id => actions.reading(id, { start: openRead(get(id))?.start || today() }),
        finishToday: id => {
            const entry = get(id);
            actions.finished(id, { start: openRead(entry)?.start || null, end: today(), stars: entry.stars, note: entry.note });
        },
        declineFinish: id => change(id, e => { const read = openRead(e); if (read) read.asked = true; }),
        edit: (id, { stars, note, reads }) => change(id, e => Object.assign(e, { stars, note, reads })),
        remove(id) {
            if (!books) return;
            delete entries[id];
            books.doc(id).set({ shelf: firebase.firestore.FieldValue.delete() }, { merge: true }).catch(failed);
            onChange(id);
        }
    };

    // ---- Pop-ups ----
    const escape = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    let dialog = null;

    function close() {
        dialog?.close();
        dialog?.remove();
        dialog = null;
    }

    // A pop-up over whatever is showing. onPick gets the data-pick of the button
    // pressed, and closes the pop-up unless it returns false.
    function popup(title, body, onPick) {
        close();
        dialog = document.createElement('dialog');
        dialog.className = 'shelf-dialog';
        dialog.setAttribute('aria-labelledby', 'shelfDialogTitle');
        dialog.innerHTML = `<button type="button" class="shelf-x" data-pick="cancel" aria-label="Close">&times;</button>
            <h3 id="shelfDialogTitle">${escape(title)}</h3>${body}`;
        dialog.addEventListener('click', e => {
            const target = e.target.closest('button');
            if (!target) return;
            if (target.dataset.today) { dialog.querySelector(`[name="${target.dataset.today}"]`).value = today(); return; }
            if (target.dataset.star) {
                const group = target.parentElement, stars = Number(target.dataset.star);
                paintStars(group, Number(group.dataset.value) === stars ? 0 : stars);
                return;
            }
            if (target.dataset.dropRead !== undefined) { target.closest('.shelf-read').remove(); return; }
            const pick = target.dataset.pick;
            if (pick && onPick(pick, dialog) !== false) close();
        });
        // Keys typed here must not turn the reader's page or close the book card.
        dialog.addEventListener('keydown', e => e.stopPropagation());
        dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
        document.body.appendChild(dialog);
        dialog.showModal();
    }

    function paintStars(group, value) {
        group.dataset.value = value;
        group.querySelectorAll('button').forEach(b => {
            b.classList.toggle('on', Number(b.dataset.star) <= value);
            b.setAttribute('aria-pressed', String(Number(b.dataset.star) === value));
        });
    }

    const dateField = (name, label, value) => `<div class="shelf-field"><label>${label}<input type="date" name="${name}" value="${escape(value || '')}"></label>
        <button type="button" class="shelf-link" data-today="${name}">Today</button></div>`;
    const starField = value => `<div class="shelf-field">My rating
        <div class="shelf-stars" role="group" aria-label="My rating" data-value="${value}">${[1, 2, 3, 4, 5].map(n =>
        `<button type="button" data-star="${n}" class="${n <= value ? 'on' : ''}" aria-label="${n} star${n > 1 ? 's' : ''}" aria-pressed="${n === value}">★</button>`).join('')}</div></div>`;
    const textField = (name, label, value) => `<label class="shelf-field shelf-wide">${label}<textarea name="${name}" maxlength="2000">${escape(value)}</textarea></label>`;
    const saveButtons = `<div class="shelf-buttons"><button type="button" class="btn btn-secondary" data-pick="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-pick="save">Save</button></div>`;
    const value = (box, name) => box.querySelector(`[name="${name}"]`)?.value || null;
    const stars = box => Number(box.querySelector('.shelf-stars').dataset.value);

    // What choosing a shelf from "Add to Shelf" does.
    function choose(status, id, title) {
        const entry = get(id);
        const read = openRead(entry) || (entry.status === status ? entry.reads.at(-1) : null);
        if (status === 'want') return actions.want(id);
        const save = (body, act) => popup(`${STATUSES[status]}: ${title}`, body + saveButtons, (pick, box) => { if (pick === 'save') act(box); });
        if (status === 'reading') {
            save(dateField('start', 'When did you start?', read?.start), box => actions.reading(id, { start: value(box, 'start') }));
        } else if (status === 'finished') {
            save(`<div class="shelf-pair">${dateField('start', 'Started', read?.start)}${dateField('end', 'Finished', read?.end)}</div>`
                + starField(entry.stars) + textField('note', 'My review or note', entry.note),
                box => actions.finished(id, { start: value(box, 'start'), end: value(box, 'end'), stars: stars(box), note: value(box, 'note') || '' }));
        } else {
            save(textField('reason', 'Why didn’t you finish?', read?.reason), box => actions.dnf(id, { reason: value(box, 'reason') || '' }));
        }
    }

    function confirmRemove(id, title) {
        popup('Remove from shelf?', `<p>This erases your dates, stars and review for <em>${escape(title)}</em>.</p>
            <div class="shelf-buttons"><button type="button" class="btn btn-secondary" data-pick="cancel">Keep it</button>
            <button type="button" class="btn btn-danger" data-pick="remove">Remove</button></div>`,
            pick => { if (pick === 'remove') actions.remove(id); });
    }

    // Everything saved about a book, to change at once.
    function editDetails(id, title) {
        const entry = get(id);
        const row = (r, i) => `<fieldset class="shelf-read" data-index="${i}">
            <div class="shelf-pair">${dateField(`start${i}`, 'Started', r.start)}${dateField(`end${i}`, r.dnf ? 'Stopped' : 'Finished', r.end)}</div>
            ${r.dnf ? textField(`reason${i}`, 'Why I didn’t finish', r.reason) : ''}
            <button type="button" class="shelf-link" data-drop-read="${i}">Remove these dates</button></fieldset>`;
        popup(`Edit: ${title}`, `<div class="shelf-reads">${entry.reads.map(row).join('')}</div>
            <button type="button" class="shelf-link" data-pick="more">Add dates from another read</button>`
            + starField(entry.stars) + textField('note', 'My review or note', entry.note) + saveButtons,
            (pick, box) => {
                if (pick === 'more') {
                    const list = box.querySelector('.shelf-reads');
                    const next = Math.max(entry.reads.length, ...[...list.children].map(c => Number(c.dataset.index) + 1));
                    list.insertAdjacentHTML('beforeend', row({}, next));
                    return false;
                }
                if (pick !== 'save') return;
                const reads = [...box.querySelectorAll('.shelf-read')].map(field => {
                    const i = Number(field.dataset.index);
                    const read = { ...entry.reads[i], start: value(field, `start${i}`), end: value(field, `end${i}`) };
                    if (read.dnf) read.reason = value(field, `reason${i}`) || '';
                    return read;
                });
                actions.edit(id, { stars: stars(box), note: value(box, 'note') || '', reads });
            });
    }

    // The Read button: start it properly, or only look.
    function askToRead(id, open) {
        const again = ['finished', 'dnf'].includes(get(id).status);
        popup('Open this book', `<div class="shelf-choices">
            <div><button type="button" class="btn btn-primary" data-pick="start">${again ? 'Read again' : 'Start reading'}</button>
                <p>Adds it to Currently Reading, dated today${again ? ', from page one' : ''}.</p></div>
            <div><button type="button" class="btn btn-secondary" data-pick="peek">Just take a peek</button>
                <p>Opens the book and records nothing.</p></div></div>`,
            pick => {
                if (pick === 'start') { actions.begin(id); open({ fromStart: again }); }
                if (pick === 'peek') open({ peek: true, fromStart: again });
            });
    }

    function askFinished(id) {
        const kept = () => popup('Still reading', `<p>It stays in Currently Reading until you mark it Finished.</p>
            <div class="shelf-buttons"><button type="button" class="btn btn-primary" data-pick="ok">OK</button></div>`, () => {});
        popup('You’ve reached the end', `<p>Mark this book as finished?</p>
            <div class="shelf-buttons"><button type="button" class="btn btn-secondary" data-pick="no">No</button>
            <button type="button" class="btn btn-primary" data-pick="yes">Yes</button></div>`,
            pick => {
                if (pick === 'yes') actions.finishToday(id);
                // Closing the pop-up counts as No, and it isn't asked again for this read.
                if (pick === 'no' || pick === 'cancel') { actions.declineFinish(id); kept(); return false; }
            });
    }

    window.VaultShelf = {
        ...actions,
        STATUSES,
        choose, confirmRemove, editDetails, askToRead, askFinished,
        closePopup: close,
        listen(changed, error) { onChange = changed; onError = error; },
        async load(uid) {
            const mine = ++session;
            const collection = firebase.firestore().collection('reading').doc(uid).collection('books');
            // Nothing can be changed until this succeeds, so a failed load
            // never writes an empty shelf over the saved one.
            const snapshot = await collection.get();
            if (mine !== session) return;
            entries = {};
            snapshot.docs.forEach(doc => { if (doc.data().shelf) entries[doc.id] = tidy(doc.data().shelf); });
            books = collection;
        },
        clear() { session++; books = null; entries = {}; close(); },
        refresh,
        get ready() { return Boolean(books); },
        get,
        // Should reaching the last page offer to mark it finished?
        wantsFinishPrompt(id) {
            const entry = get(id);
            return entry.status === 'reading' && !openRead(entry)?.asked;
        },
        count: status => Object.values(entries).filter(e => e.status === status).length,
        // How many reads were finished in each year, newest first. Re-reads count.
        years() {
            const years = {};
            Object.values(entries).forEach(e => e.reads.forEach(r => {
                if (r.end && !r.dnf) years[r.end.slice(0, 4)] = (years[r.end.slice(0, 4)] || 0) + 1;
            }));
            return Object.entries(years).sort((a, b) => b[0].localeCompare(a[0]));
        }
    };

    // On coming back to the page, catch up with your other devices.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
