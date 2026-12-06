import { useEffect, useRef } from 'react';

/**
 * Admin keyboard shortcuts: one catalog, one key listener.
 *
 * Every shortcut lives in SHORTCUTS below, grouped by page. The catalog drives both the
 * key handling and the shortcuts dialog (press ?), so the two can never disagree.
 *
 * An entry does one of three things:
 *  - `target: 'search'` etc.: acts on the first visible element marked
 *    data-shortcut="search" on the page (focuses a field, clicks a button). Pages opt in
 *    by adding the attribute; no code needed.
 *  - `target: 'tabs-prev' | 'tabs-next'`: moves between the tabs of the first visible
 *    element marked data-shortcut="tabs".
 *  - no target: a page binds a handler with useAdminShortcuts({ 'notes.save': fn }).
 *    A handler may return false to leave the key alone (the browser default then runs).
 *  - `displayOnly`: listed in the dialog, handled elsewhere (Esc closing dialogs).
 *
 * Keys: 'mod+s' (Ctrl, or Cmd on Mac), 'shift+…', 'alt+…', a sequence 'g d', or a list of
 * alternatives. Shortcuts without mod/alt are ignored while typing in a field, unless the
 * entry sets `inInput: true`.
 */

export const SHORTCUT_PAGES = ['global', 'dashboard', 'todo', 'notes', 'budget', 'networking', 'cms', 'konami'];

export const SHORTCUTS = {
    global: [
        { id: 'global.help', keys: '?', target: 'help' },
        { id: 'global.search', keys: '/', target: 'search' },
        { id: 'global.goDashboard', keys: 'g d', go: '/admin' },
        { id: 'global.goTodo', keys: 'g t', go: '/admin/todo' },
        { id: 'global.goNotes', keys: 'g n', go: '/admin/notes' },
        { id: 'global.goBudget', keys: 'g b', go: '/admin/budget' },
        { id: 'global.goNetworking', keys: 'g p', go: '/admin/networking' },
        { id: 'global.goCms', keys: 'g c', go: '/admin/cms' },
        { id: 'global.goKonami', keys: 'g k', go: '/admin/konami' },
        { id: 'global.goChangelog', keys: 'g l', go: '/admin/changelog' },
        { id: 'global.close', keys: 'escape', displayOnly: true },
    ],
    dashboard: [
        { id: 'dashboard.prevNote', keys: '[', target: 'tabs-prev' },
        { id: 'dashboard.nextNote', keys: ']', target: 'tabs-next' },
        { id: 'dashboard.settings', keys: 's', target: 'settings' },
    ],
    todo: [
        { id: 'todo.new', keys: 'n', target: 'new' },
        { id: 'todo.prevTab', keys: '[', target: 'tabs-prev' },
        { id: 'todo.nextTab', keys: ']', target: 'tabs-next' },
    ],
    notes: [
        { id: 'notes.new', keys: 'n', target: 'new' },
        { id: 'notes.save', keys: 'mod+s', inInput: true },
        { id: 'notes.fullScreen', keys: 'f', target: 'fullscreen' },
        { id: 'notes.undo', keys: 'mod+z' },
        { id: 'notes.redo', keys: ['mod+y', 'mod+shift+z'] },
        { id: 'notes.selectAll', keys: 'mod+a', inInput: true },
        { id: 'notes.cut', keys: 'mod+x', inInput: true },
        { id: 'notes.copy', keys: 'mod+c', inInput: true },
        { id: 'notes.paste', keys: 'mod+v' },
        { id: 'notes.delete', keys: ['delete', 'backspace'] },
        { id: 'notes.nudge', keys: ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'], display: '↑ ↓ ← →' },
        { id: 'notes.deselect', keys: 'escape', inInput: true },
        { id: 'notes.exitFullScreen', keys: 'escape', inInput: true },
    ],
    budget: [
        { id: 'budget.prevTab', keys: '[', target: 'tabs-prev' },
        { id: 'budget.nextTab', keys: ']', target: 'tabs-next' },
        { id: 'budget.new', keys: 'n', target: 'new' },
    ],
    networking: [
        { id: 'networking.new', keys: 'n', target: 'new' },
    ],
    cms: [
        { id: 'cms.prevTab', keys: '[', target: 'tabs-prev' },
        { id: 'cms.nextTab', keys: ']', target: 'tabs-next' },
    ],
    konami: [
        { id: 'konami.save', keys: 'mod+s', target: 'save', inInput: true },
        { id: 'konami.delete', keys: ['delete', 'backspace'] },
        { id: 'konami.nudge', keys: ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'], display: '↑ ↓ ← →' },
        { id: 'konami.deselect', keys: 'escape' },
    ],
};

export const getShortcut = (id) => {
    const page = id.split('.')[0];
    return (SHORTCUTS[page] || []).find((entry) => entry.id === id) || null;
};

export const getShortcutPage = (pathname = '') => {
    const match = pathname.match(/^\/admin\/([^/]+)/);
    const section = match ? match[1] : '';
    if (!section || section === 'home' || section === 'dashboard') return 'dashboard';
    // Other admin pages (changelog, …) still get the global shortcuts.
    return SHORTCUT_PAGES.includes(section) ? section : 'global';
};

const isMac = () =>
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

const KEY_LABELS = {
    escape: 'Esc',
    delete: 'Del',
    backspace: '⌫',
    arrowup: '↑',
    arrowdown: '↓',
    arrowleft: '←',
    arrowright: '→',
    enter: 'Enter',
};

// A bare letter stays lowercase (n, g then d) so it doesn't read as Shift+N;
// with a modifier it is written the usual way (Ctrl+S).
const formatCombo = (combo) =>
    combo
        .split(' ')
        .map((step) => {
            const parts = step.split('+');
            const bare = parts.length === 1;
            return parts
                .map((part) => {
                    if (part === 'mod') return isMac() ? '⌘' : 'Ctrl';
                    if (part === 'shift') return isMac() ? '⇧' : 'Shift';
                    if (part === 'alt') return isMac() ? '⌥' : 'Alt';
                    if (KEY_LABELS[part]) return KEY_LABELS[part];
                    return bare ? part : part.toUpperCase();
                })
                .join(isMac() ? '' : '+');
        });

// Display form: a list of alternatives, each a list of steps (a sequence like g d has two).
export const formatShortcutKeys = (entry) => {
    if (!entry) return [];
    if (entry.display) return [[entry.display]];
    const list = Array.isArray(entry.keys) ? entry.keys : [entry.keys];
    return list.map(formatCombo);
};

// One-line form for tooltips, e.g. "Ctrl+Z".
export const shortcutHint = (id) => {
    const keys = formatShortcutKeys(getShortcut(id));
    return keys.length ? keys[0].join(' ') : '';
};

const isTypingTarget = (target) => {
    if (!target) return false;
    const tag = (target.tagName || '').toLowerCase();
    if (tag === 'textarea' || tag === 'select' || target.isContentEditable) return true;
    if (tag !== 'input') return false;
    const type = (target.type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
};

const matchesCombo = (event, combo) => {
    const parts = combo.split('+');
    const key = parts[parts.length - 1];
    const wantMod = parts.includes('mod');
    const wantShift = parts.includes('shift');
    const wantAlt = parts.includes('alt');
    const hasMod = event.ctrlKey || event.metaKey;
    if (wantMod !== hasMod || wantAlt !== event.altKey) return false;
    const pressed = (event.key || '').toLowerCase();
    // Symbols such as ? and [ already reflect Shift; only letters and named keys check it.
    const isSymbol = key.length === 1 && !/[a-z0-9]/.test(key);
    if (!isSymbol && wantShift !== event.shiftKey) return false;
    return pressed === key;
};

const isVisible = (element) => Boolean(element && element.getClientRects().length > 0);

const findTarget = (name) =>
    Array.from(document.querySelectorAll(`[data-shortcut="${name}"]`)).find(
        (element) => isVisible(element) && !element.disabled && !element.closest('[aria-hidden="true"]')
    ) || null;

const activateTarget = (name) => {
    const element = findTarget(name);
    if (!element) return false;
    const tag = element.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable) {
        element.focus();
        if (typeof element.select === 'function' && tag !== 'select') element.select();
    } else {
        element.click();
    }
    return true;
};

const moveTab = (direction) => {
    const container = findTarget('tabs');
    if (!container) return false;
    const tabs = Array.from(container.querySelectorAll('button, [role="tab"], a')).filter(
        (tab) => isVisible(tab) && !tab.disabled
    );
    if (tabs.length < 2) return false;
    const current = tabs.findIndex(
        (tab) => tab.classList.contains('active') || tab.getAttribute('aria-selected') === 'true'
    );
    const next = tabs[(Math.max(current, 0) + direction + tabs.length) % tabs.length];
    next.click();
    next.focus({ preventScroll: true });
    return true;
};

// ---------------------------------------------------------------------------
// Registry: handlers bound by mounted components, plus the app-level actions
// (help dialog, navigation) that AdminShortcuts provides.
// ---------------------------------------------------------------------------

const registry = new Map(); // id -> stack of handler refs (latest mounted wins)
let appActions = { getPage: () => null, openHelp: () => {}, navigate: () => {}, isHelpOpen: () => false };
let pendingSequence = null; // { key, at }

export const setShortcutAppActions = (actions) => {
    appActions = { ...appActions, ...actions };
};

const runEntry = (entry, event, context) => {
    if (entry.displayOnly) return false;
    if (entry.go) {
        appActions.navigate(entry.go);
        return true;
    }
    if (entry.target === 'help') {
        appActions.openHelp();
        return true;
    }
    if (entry.target === 'tabs-prev') return moveTab(-1);
    if (entry.target === 'tabs-next') return moveTab(1);
    const stack = registry.get(entry.id);
    const handler = stack && stack[stack.length - 1];
    if (handler) return handler.current(event, context) !== false;
    if (entry.target) return activateTarget(entry.target);
    return false;
};

const handleKeyDown = (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const page = appActions.getPage();
    if (!page) return;
    // While the shortcuts dialog or a confirm dialog is open, it owns the keyboard.
    if (appActions.isHelpOpen() || document.body.hasAttribute('data-admin-dialog')) return;

    const typing = isTypingTarget(event.target);
    const context = { isInput: typing, target: event.target };
    const entries = page === 'global' ? SHORTCUTS.global : [...(SHORTCUTS[page] || []), ...SHORTCUTS.global];
    const now = Date.now();
    const sequenceKey = pendingSequence && now - pendingSequence.at < 1500 ? pendingSequence.key : null;
    pendingSequence = null;

    for (const entry of entries) {
        const combos = Array.isArray(entry.keys) ? entry.keys : [entry.keys];
        const hit = combos.some((combo) => {
            const steps = combo.split(' ');
            if (steps.length === 2) return sequenceKey === steps[0] && matchesCombo(event, steps[1]);
            return !sequenceKey && matchesCombo(event, steps[0]);
        });
        if (!hit) continue;
        const usesModifier = combos.some((combo) => /(^|\+)(mod|alt)\+/.test(combo));
        if (typing && !usesModifier && !entry.inInput) continue;
        if (runEntry(entry, event, context)) {
            event.preventDefault();
            return;
        }
    }

    // Remember the first key of a sequence such as "g d".
    if (!typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const key = (event.key || '').toLowerCase();
        const startsSequence = entries.some((entry) =>
            (Array.isArray(entry.keys) ? entry.keys : [entry.keys]).some((combo) => combo.split(' ')[0] === key && combo.includes(' '))
        );
        if (startsSequence) pendingSequence = { key, at: now };
    }
};

let listenerCount = 0;
export const installShortcutListener = () => {
    if (listenerCount === 0) window.addEventListener('keydown', handleKeyDown);
    listenerCount += 1;
    return () => {
        listenerCount -= 1;
        if (listenerCount === 0) window.removeEventListener('keydown', handleKeyDown);
    };
};

/**
 * Bind handlers to catalog ids while the calling component is mounted.
 * Handlers always see the latest props/state; return false to leave the key alone.
 */
export const useAdminShortcuts = (handlers) => {
    const refs = useRef({});
    Object.keys(handlers).forEach((id) => {
        if (!refs.current[id]) refs.current[id] = { current: handlers[id] };
        refs.current[id].current = handlers[id];
    });
    const ids = Object.keys(handlers).sort().join('|');
    useEffect(() => {
        const bound = ids ? ids.split('|') : [];
        bound.forEach((id) => {
            if (process.env.NODE_ENV !== 'production' && !getShortcut(id)) {
                // eslint-disable-next-line no-console
                console.warn(`useAdminShortcuts: "${id}" is not in the SHORTCUTS catalog`);
            }
            const stack = registry.get(id) || [];
            registry.set(id, [...stack, refs.current[id]]);
        });
        return () => {
            bound.forEach((id) => {
                const stack = (registry.get(id) || []).filter((ref) => ref !== refs.current[id]);
                if (stack.length) registry.set(id, stack);
                else registry.delete(id);
            });
        };
    }, [ids]);
};
