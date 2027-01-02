// Your place and bookmarks in each book. Each account's own are kept in
// Firestore (reading/{uid}/books/{book}), with a copy on the device so reading
// carries on when the database can't be reached.
(() => {
    const load = key => { try { return localStorage.getItem(key); } catch { return null; } };
    const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
    const within = (ms, promise) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), ms))]);

    // Friends share this one account while guest access is on. It reads like any
    // other, but nothing about its reading is kept in the database.
    const isGuest = user => user?.email === 'guest@storyvault.example.com';

    function open(id) {
        const user = window.firebase?.apps?.length ? firebase.auth().currentUser : null;
        const key = `storyvault.reading.${user?.uid || 'device'}.${id}`;
        const doc = user && !isGuest(user) ? firebase.firestore().collection('reading').doc(user.uid).collection('books').doc(id) : null;
        let state;
        try { state = JSON.parse(load(key)); } catch { /* damaged copy */ }
        state ||= { place: null, marks: {} };
        // The spot saved by the older, this-device-only reader.
        const old = load(`storyvault.place.${id}`);
        if (!state.place && old) state.place = { cfi: old, percent: null, at: 0 };

        let timer, unsent = false, trouble = false;
        const keep = () => save(key, JSON.stringify(state));
        const send = data => doc.set(data, { merge: true }).then(
            () => { trouble = false; return true; },
            err => { trouble = true; console.warn('Could not save to your account', err.code || err); return false; });

        function flush() {
            clearTimeout(timer);
            if (!doc || !unsent) return;
            unsent = false;
            send({ place: state.place }).then(ok => { if (!ok) unsent = true; });
        }

        function sendMark(markId) {
            if (!doc) return;
            const { unsent: _, ...mark } = state.marks[markId];
            send({ marks: { [markId]: mark } }).then(ok => { if (ok) { delete state.marks[markId].unsent; keep(); } });
        }

        return {
            get place() { return state.place; },
            // Where the bookmarks are safe: in the account, or for now only here.
            get synced() { return Boolean(doc) && !trouble; },
            marks: () => Object.entries(state.marks).filter(([, m]) => !m.deleted)
                .map(([markId, m]) => ({ id: markId, ...m })).sort((a, b) => a.percent - b.percent || a.at - b.at),

            // Fetches what other devices saved. True when one of them read more recently.
            async pull() {
                if (!doc) return false;
                let remote;
                try {
                    remote = (await within(5000, doc.get({ source: 'server' }))).data() || {};
                    trouble = false;
                } catch (err) {
                    trouble = true;
                    console.warn('Could not read from your account', err.code || err.message);
                    return false;
                }
                let newer = false;
                if (remote.place && remote.place.at > (state.place?.at ?? -1)) {
                    newer = true;
                    state.place = remote.place;
                    unsent = false;
                } else if (state.place?.at > (remote.place?.at || 0)) {
                    unsent = true;
                    flush();
                }
                Object.entries(remote.marks || {}).forEach(([markId, mark]) => {
                    const mine = state.marks[markId];
                    if (mine?.unsent && mine.deleted && !mark.deleted) return; // removed here, not yet sent
                    state.marks[markId] = mark;
                });
                Object.keys(state.marks).filter(markId => state.marks[markId].unsent).forEach(sendMark);
                keep();
                return newer;
            },

            moveTo(cfi, percent) {
                if (state.place?.cfi === cfi && state.place.percent === percent) return;
                state.place = { cfi, percent, at: Date.now() };
                keep();
                unsent = true;
                clearTimeout(timer);
                timer = setTimeout(flush, 1500);
            },

            addMark(mark) {
                const markId = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
                state.marks[markId] = { ...mark, at: Date.now(), unsent: true };
                keep();
                sendMark(markId);
            },

            removeMark(markId) {
                state.marks[markId] = { ...state.marks[markId], deleted: true, unsent: true };
                keep();
                sendMark(markId);
            },

            flush
        };
    }

    window.VaultReading = { open, isGuest };
})();
