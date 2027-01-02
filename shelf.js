// My Shelf: what you want to read, are reading, finished or dropped, with your
// stars, a note and the dates of each read. It is saved under your own account
// (reading/{uid}/books/{book}), which the database rules let nobody else open.
// Guests have no shelf.
(() => {
    const STATUSES = { reading: 'Reading', want: 'Want to read', finished: 'Finished', dnf: 'Did not finish' };
    let books = null;      // the collection, once your shelf has loaded
    let entries = {};      // book id -> { status, stars, note, reads: [{ start, end, dnf }] }
    let session = 0;
    const timers = {};     // notes waiting to be saved, by book id
    let onChange = () => {}, onError = () => {};

    const today = () => {
        const d = new Date();
        return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    };
    const get = id => entries[id] || { status: null, stars: 0, note: '', reads: [] };

    function send(id) {
        clearTimeout(timers[id]);
        delete timers[id];
        if (!books) return;
        books.doc(id).set({ shelf: get(id) }, { mergeFields: ['shelf'] })
            .catch(error => { console.warn('Could not save your shelf', error.code || error); onError('Your shelf could not be saved. Check your connection and try again.'); });
    }
    const flush = () => Object.keys(timers).forEach(send);

    function change(id, edit, { later = false } = {}) {
        if (!books) return;
        const entry = structuredClone(get(id));
        edit(entry);
        entries[id] = entry;
        clearTimeout(timers[id]);
        if (later) timers[id] = setTimeout(send, 900, id);
        else send(id);
        onChange(id, later);
    }

    // The read that is still going, if there is one.
    const current = entry => entry.reads.findLast(r => !r.end);

    window.VaultShelf = {
        STATUSES,
        listen(changed, failed) { onChange = changed; onError = failed; },
        async load(uid) {
            const mine = ++session;
            const collection = firebase.firestore().collection('reading').doc(uid).collection('books');
            // Nothing can be changed until this succeeds, so a failed load
            // never writes an empty shelf over the saved one.
            const snapshot = await collection.get();
            if (mine !== session) return;
            entries = {};
            snapshot.docs.forEach(doc => {
                const shelf = doc.data().shelf;
                if (shelf) entries[doc.id] = { status: null, stars: 0, note: '', ...shelf, reads: shelf.reads || [] };
            });
            books = collection;
        },
        clear() { session++; flush(); books = null; entries = {}; },
        get ready() { return Boolean(books); },
        get,
        flush,
        count: status => Object.values(entries).filter(e => e.status === status).length,
        // How many reads were finished in each year, newest first. Re-reads count.
        years() {
            const years = {};
            Object.values(entries).forEach(e => e.reads.forEach(r => {
                if (r.end && !r.dnf) years[r.end.slice(0, 4)] = (years[r.end.slice(0, 4)] || 0) + 1;
            }));
            return Object.entries(years).sort((a, b) => b[0].localeCompare(a[0]));
        },
        want: id => change(id, e => { e.status = 'want'; }),
        start: id => change(id, e => {
            e.status = 'reading';
            if (!current(e)) e.reads.push({ start: today(), end: null });
        }),
        finish: id => change(id, e => {
            e.status = 'finished';
            const read = current(e);
            if (read) { read.end = today(); read.dnf = false; } else e.reads.push({ start: null, end: today() });
        }),
        drop: id => change(id, e => {
            e.status = 'dnf';
            const read = current(e);
            if (read) { read.end = today(); read.dnf = true; } else e.reads.push({ start: null, end: today(), dnf: true });
        }),
        remove: id => change(id, e => {
            e.status = null;
            e.reads = e.reads.filter(r => r.end);
        }),
        rate: (id, stars) => change(id, e => { e.stars = e.stars === stars ? 0 : stars; }),
        note: (id, note) => change(id, e => { e.note = note; }, { later: true }),
        setDate: (id, index, which, value) => change(id, e => { e.reads[index][which] = value || null; }),
        addRead: id => change(id, e => { e.reads.unshift({ start: null, end: today() }); if (!e.status) e.status = 'finished'; }),
        removeRead: (id, index) => change(id, e => { e.reads.splice(index, 1); })
    };

    window.addEventListener('pagehide', flush);
})();
