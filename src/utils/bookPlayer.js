/**
 * Plays a book whose audio is in pieces, one for each page, as if it were one recording. It keeps going with
 * the screen locked, and can be used from the lock screen and headphones.
 */
const AHEAD = 4; // pages fetched before they are needed, for places with no signal
const SKIP = 15; // seconds
const SAVE_MS = 15 * 1000;
const RETRY_MS = 5 * 1000;
const SPEED = 'library-listening-speed';
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

// Phones let a page play sound only from a press. Playing this at once keeps that right while the real sound loads
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';

const savedSpeed = () => {
    try {
        // The nearest one, as there were others before
        const speed = Number(localStorage.getItem(SPEED)) || 1;
        return SPEEDS.reduce((best, one) => (Math.abs(one - speed) < Math.abs(best - speed) ? one : best));
    } catch {
        return 1;
    }
};

/**
 * load(page) → { marks, blob }. onChange(state) gets { playing, waiting, page, time, speed, mark }, where waiting is
 * false, 'loading' or 'notMade', and mark is what is being read just now. onPlace({ page, time, at }) is for saving the place.
 */
export function createBookPlayer({ load, onChange, onPlace }) {
    const audio = new Audio();
    audio.preload = 'auto';
    let book = { name: '', artist: '', pages: new Map(), pageCount: 0 };
    let state = { playing: false, waiting: false, page: 1, time: 0, speed: savedSpeed(), mark: null };
    let loadedPage = null; // whose sound is in the player
    let marks = [];
    let turn = 0; // so that a page that loads late does not replace a newer one
    let savedAt = 0;
    let retry = 0;
    let closed = false;
    const ready = new Map(); // page → promise of { url, marks }

    const change = (changes) => {
        if (closed) return;
        state = { ...state, ...changes };
        onChange(state);
        const { mediaSession } = navigator;
        if (mediaSession) mediaSession.playbackState = state.playing ? 'playing' : 'paused';
    };

    const savePlace = () => {
        savedAt = Date.now();
        onPlace({ page: state.page, time: Math.round(state.time * 10) / 10, at: savedAt });
    };

    const drop = (page) => {
        ready.get(page)?.then(({ url }) => URL.revokeObjectURL(url), () => {});
        ready.delete(page);
    };
    const fetchPage = (page) => {
        if (!ready.has(page)) {
            ready.set(page, load(page).then((sound) => ({ marks: sound.marks, url: URL.createObjectURL(sound.blob) })));
            ready.get(page).catch(() => ready.delete(page));
        }
        return ready.get(page);
    };

    /** The next page that has sound: its number, null at the end of the book, or undefined if it is not made yet. */
    const pageAfter = (page) => {
        for (let next = page + 1; next <= book.pageCount; next++) {
            if (!book.pages.has(next)) return undefined;
            if (book.pages.get(next) > 0) return next;
        }
        return null;
    };
    const pageBefore = (page) => {
        for (let before = page - 1; before >= 1; before--) if (book.pages.get(before) > 0) return before;
        return null;
    };

    const fetchAhead = async (page) => {
        const wanted = [page];
        for (let next = pageAfter(page); next && wanted.length <= AHEAD; next = pageAfter(next)) wanted.push(next);
        [...ready.keys()].filter((other) => !wanted.includes(other)).forEach(drop);
        for (const next of wanted) await fetchPage(next).catch(() => {});
    };

    const markAt = (time) => {
        let found = null;
        for (const [start, ranges] of marks) {
            if (start > time + 0.05) break;
            found = ranges;
        }
        return found;
    };

    const describe = () => {
        const { mediaSession } = navigator;
        if (!mediaSession) return;
        mediaSession.metadata = new MediaMetadata({
            title: book.name,
            artist: book.artist,
            artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
        });
    };

    async function start(page, time) {
        const mine = ++turn;
        clearTimeout(retry);
        const wasPlaying = state.playing;
        change({ page, time, mark: null, waiting: 'loading' });
        try {
            const sound = await fetchPage(page);
            if (mine !== turn || closed) return;
            marks = sound.marks;
            loadedPage = page;
            audio.src = sound.url;
            audio.playbackRate = state.speed;
            audio.defaultPlaybackRate = state.speed;
            if (time) audio.currentTime = time;
            change({ waiting: false, mark: markAt(time) });
            if (state.playing) await audio.play();
            fetchAhead(page);
        } catch (error) {
            if (mine !== turn || closed || error.name === 'AbortError') return;
            if (error.name === 'NotAllowedError') {
                change({ playing: false, waiting: false });
                return;
            }
            // No signal just now
            if (wasPlaying) retry = setTimeout(() => start(page, time), RETRY_MS);
            else change({ waiting: false });
        }
    }

    /** Goes to a page, or to the first one after it with something to read. */
    const goTo = (page, time = 0) => {
        const place = book.pages.get(page) > 0 ? page : book.pages.has(page) ? pageAfter(page) : undefined;
        if (place) {
            start(place, place === page ? time : 0);
            return;
        }
        turn += 1;
        audio.pause();
        loadedPage = null;
        marks = [];
        if (place === null) change({ playing: false, waiting: false, mark: null });
        else change({ page, time: 0, waiting: 'notMade', mark: null });
    };

    const play = () => {
        if (state.playing) return;
        change({ playing: true });
        describe();
        if (loadedPage === state.page) {
            audio.play().catch((error) => error.name === 'NotAllowedError' && change({ playing: false }));
            return;
        }
        audio.src = SILENCE;
        audio.play().catch(() => {});
        goTo(state.page, state.time);
    };

    const pause = () => {
        if (!state.playing) return;
        clearTimeout(retry);
        change({ playing: false });
        audio.pause();
        savePlace();
    };

    const skip = (seconds) => {
        const time = state.time + seconds;
        const length = book.pages.get(state.page) || 0;
        if (time < 0) {
            const before = pageBefore(state.page);
            if (before) start(before, Math.max(0, book.pages.get(before) + time));
            else goTo(state.page, 0);
        } else if (time >= length) {
            const next = pageAfter(state.page);
            if (next) start(next, Math.min(time - length, book.pages.get(next) - 1));
        } else if (loadedPage === state.page) {
            audio.currentTime = time;
            change({ time, mark: markAt(time) });
        } else {
            change({ time });
        }
    };

    audio.addEventListener('timeupdate', () => {
        if (loadedPage !== state.page || !audio.src.startsWith('blob:')) return;
        const time = audio.currentTime;
        const mark = markAt(time);
        if (mark !== state.mark || Math.abs(time - state.time) >= 0.9) change({ time, mark });
        if (state.playing && Date.now() - savedAt > SAVE_MS) savePlace();
    });
    audio.addEventListener('ended', () => {
        if (!audio.src.startsWith('blob:')) return;
        const next = pageAfter(state.page);
        if (next) start(next, 0);
        else if (next === undefined) goTo(state.page + 1);
        else {
            change({ playing: false, time: 0, mark: null });
            savePlace();
        }
    });
    // A call, or another app that plays sound
    audio.addEventListener('pause', () => {
        if (state.playing && !audio.ended && !state.waiting && audio.src.startsWith('blob:') && loadedPage === state.page) pause();
    });

    const actions = {
        play,
        pause,
        seekbackward: ({ seekOffset }) => skip(-(seekOffset || SKIP)),
        seekforward: ({ seekOffset }) => skip(seekOffset || SKIP),
        // Pressing twice or three times on headphones
        previoustrack: () => skip(-SKIP),
        nexttrack: () => skip(SKIP),
    };
    Object.entries(actions).forEach(([name, action]) => {
        try { navigator.mediaSession?.setActionHandler(name, action); } catch { /* not in this browser */ }
    });
    const onHide = () => document.visibilityState === 'hidden' && state.playing && savePlace();
    document.addEventListener('visibilitychange', onHide);

    return {
        play,
        pause,
        toggle: () => (state.playing ? pause() : play()),
        back: () => skip(-SKIP),
        forward: () => skip(SKIP),
        playFrom(page) {
            change({ page, time: 0 });
            if (state.playing) goTo(page);
            else {
                loadedPage = null;
                play();
            }
        },
        setSpeed(speed) {
            try { localStorage.setItem(SPEED, String(speed)); } catch { /* only not remembered */ }
            audio.playbackRate = speed;
            audio.defaultPlaybackRate = speed;
            change({ speed });
        },
        /** { name, artist, pages: Map of page → seconds, pageCount }; call again when more pages are made. */
        setBook(next) {
            book = next;
            if (state.waiting === 'notMade' && book.pages.has(state.page)) {
                if (state.playing) goTo(state.page);
                else change({ waiting: false });
            }
        },
        /** Leaves what is being read for another page, without playing it. */
        moveTo(page) {
            pause();
            turn += 1;
            loadedPage = null;
            marks = [];
            change({ page, time: 0, mark: null, waiting: false });
        },
        /** Where to begin, before anything was played. */
        setPlace({ page, time }) {
            if (state.playing || loadedPage) return;
            change({ page, time });
            if (book.pages.get(page) > 0) fetchPage(page).catch(() => {});
        },
        close() {
            pause();
            closed = true;
            clearTimeout(retry);
            document.removeEventListener('visibilitychange', onHide);
            Object.keys(actions).forEach((name) => {
                try { navigator.mediaSession?.setActionHandler(name, null); } catch { /* not in this browser */ }
            });
            if (navigator.mediaSession) navigator.mediaSession.metadata = null;
            audio.removeAttribute('src');
            audio.load();
            [...ready.keys()].forEach(drop);
        },
    };
}
