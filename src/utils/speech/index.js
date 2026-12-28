/**
 * Preparing PDFs for listening, for the pages of the admin: everything heavy is loaded only when it is needed.
 * A computer that prepared a book once goes on doing so for books asked for elsewhere, such as on the phone.
 */
import { isComputer } from '../listeningApi';

const MAKES_SPEECH = 'library-makes-speech';
const load = () => import(/* webpackChunkName: "speech-maker" */ './maker');

export async function prepareHere(id) {
    try { localStorage.setItem(MAKES_SPEECH, 'true'); } catch { /* only for this visit */ }
    (await load()).makeNow(id);
}

export const stopHere = async (id) => (await load()).stopMaking(id);

export const watchMaking = (listener) => {
    let stop = null;
    let over = false;
    load().then(({ onMaking }) => { if (!over) stop = onMaking(listener); }, () => {});
    return () => {
        over = true;
        stop?.();
    };
};

/** For every admin page, so that a book goes on while something else is done. */
export function resumeMaking() {
    let makes = false;
    try { makes = localStorage.getItem(MAKES_SPEECH) === 'true'; } catch { /* never prepared here */ }
    if (makes && isComputer()) load().then(({ startMaking }) => startMaking(), () => {});
}
