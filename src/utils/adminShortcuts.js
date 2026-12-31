import { useEffect, useRef } from 'react';

/**
 * Admin keyboard shortcuts: one catalog, one key listener.
 *
 * Every shortcut lives in SHORTCUTS below, grouped by page. The catalog drives both the
 * key handling and the shortcuts dialog (Ctrl+/), so the two can never disagree.
 *
 * Every shortcut holds Ctrl (Cmd on Mac), so typing never triggers one:
 *  - Ctrl+/, Ctrl+K and Ctrl+G then a letter work everywhere;
 *  - page actions use Ctrl+Alt (new, tabs, settings, full screen), because the browser
 *    keeps Ctrl+N, Ctrl+T, Ctrl+W and Ctrl+[ for itself;
 *  - Ctrl+S/Z/Y/A/X/C/V keep their usual meaning.
 * The only bare keys are Delete, arrows and Esc acting on a selected block, which are
 * editing keys rather than shortcuts.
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
 * Keys: 'mod+s' (Ctrl, or Cmd on Mac), 'shift+…', 'alt+…', a sequence 'mod+g d', or a list
 * of alternatives. Letters, digits and brackets match by physical key, so Alt/Option
 * combinations work on every layout. Shortcuts without mod/alt are ignored while typing in a
 * field, unless the entry sets `inInput: true`.
 */

export const SHORTCUT_PAGES = ['global', 'dashboard', 'todo', 'notes', 'budget', 'networking', 'library', 'screen-time', 'cms', 'konami'];

export const SHORTCUTS = {
    global: [
        { id: 'global.help', keys: 'mod+/', target: 'help', inInput: true },
        { id: 'global.search', keys: 'mod+k', target: 'search', inInput: true },
        { id: 'global.goDashboard', keys: 'mod+g d', go: '/admin' },
        { id: 'global.goTodo', keys: 'mod+g t', go: '/admin/todo' },
        { id: 'global.goNotes', keys: 'mod+g n', go: '/admin/notes' },
        { id: 'global.goBudget', keys: 'mod+g b', go: '/admin/budget' },
        { id: 'global.goNetworking', keys: 'mod+g p', go: '/admin/networking' },
        { id: 'global.goLibrary', keys: 'mod+g r', go: '/admin/library' },
        { id: 'global.goScreenTime', keys: 'mod+g s', go: '/admin/screen-time' },
        { id: 'global.goCms', keys: 'mod+g c', go: '/admin/cms' },
        { id: 'global.goKonami', keys: 'mod+g k', go: '/admin/konami' },
        { id: 'global.goChangelog', keys: 'mod+g l', go: '/admin/changelog' },
        { id: 'global.close', keys: 'escape', displayOnly: true },
    ],
    dashboard: [
        { id: 'dashboard.prevNote', keys: 'mod+alt+[', target: 'tabs-prev' },
        { id: 'dashboard.nextNote', keys: 'mod+alt+]', target: 'tabs-next' },
        { id: 'dashboard.settings', keys: 'mod+alt+s', target: 'settings' },
    ],
    todo: [
        { id: 'todo.new', keys: 'mod+alt+n', target: 'new' },
        { id: 'todo.prevTab', keys: 'mod+alt+[', target: 'tabs-prev' },
        { id: 'todo.nextTab', keys: 'mod+alt+]', target: 'tabs-next' },
    ],
    notes: [
        { id: 'notes.new', keys: 'mod+alt+n', target: 'new' },
        { id: 'notes.save', keys: 'mod+s', inInput: true },
        { id: 'notes.fullScreen', keys: 'mod+alt+f', target: 'fullscreen' },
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
        { id: 'budget.prevTab', keys: 'mod+alt+[', target: 'tabs-prev' },
        { id: 'budget.nextTab', keys: 'mod+alt+]', target: 'tabs-next' },
        { id: 'budget.new', keys: 'mod+alt+n', target: 'new' },
    ],
    networking: [
        { id: 'networking.new', keys: 'mod+alt+n', target: 'new' },
    ],
    library: [
        { id: 'library.new', keys: 'mod+alt+n', target: 'new' },
        { id: 'library.upload', keys: 'mod+alt+u', target: 'upload' },
        { id: 'library.read', keys: 'mod+alt+r', target: 'read' },
        { id: 'library.previous', keys: 'mod+alt+[' },
        { id: 'library.next', keys: 'mod+alt+]' },
        { id: 'library.fullScreen', keys: 'mod+alt+f', target: 'fullscreen' },
        { id: 'library.exitFullScreen', keys: 'escape', inInput: true },
    ],
    'screen-time': [
        { id: 'screen-time.prevTab', keys: 'mod+alt+[', target: 'tabs-prev' },
        { id: 'screen-time.nextTab', keys: 'mod+alt+]', target: 'tabs-next' },
    ],
    cms: [
        { id: 'cms.prevTab', keys: 'mod+alt+[', target: 'tabs-prev' },
        { id: 'cms.nextTab', keys: 'mod+alt+]', target: 'tabs-next' },
    ],
    konami: [
        { id: 'konami.save', keys: 'mod+s', target: 'save', inInput: true },
        { id: 'konami.undo', keys: 'mod+z' },
        { id: 'konami.redo', keys: ['mod+shift+z', 'mod+y'] },
        { id: 'konami.copy', keys: 'mod+c' },
        { id: 'konami.paste', keys: 'mod+v' },
        { id: 'konami.duplicate', keys: 'mod+d' },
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

// Written the usual way: Ctrl+Alt+N, Ctrl+G then D.
const formatCombo = (combo) =>
    combo
        .split(' ')
        .map((step) => {
            const parts = step.split('+');
            return parts
                .map((part) => {
                    if (part === 'mod') return isMac() ? '⌘' : 'Ctrl';
                    if (part === 'shift') return isMac() ? '⇧' : 'Shift';
                    if (part === 'alt') return isMac() ? '⌥' : 'Alt';
                    if (KEY_LABELS[part]) return KEY_LABELS[part];
                    return part.toUpperCase();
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

// Physical keys for letters, digits and punctuation used in the catalog. Matching on
// event.code keeps Ctrl+Alt / Cmd+Option combos working, where event.key is a symbol.
const KEY_CODES = { '[': 'BracketLeft', ']': 'BracketRight', '/': 'Slash', ',': 'Comma', '.': 'Period' };
const codeFor = (key) => {
    if (/^[a-z]$/.test(key)) return `Key${key.toUpperCase()}`;
    if (/^[0-9]$/.test(key)) return `Digit${key}`;
    return KEY_CODES[key] || null;
};

const matchesCombo = (event, combo) => {
    const parts = combo.split('+');
    const key = parts[parts.length - 1];
    const wantMod = parts.includes('mod');
    const wantShift = parts.includes('shift');
    const wantAlt = parts.includes('alt');
    const hasMod = event.ctrlKey || event.metaKey;
    if (wantMod !== hasMod || wantAlt !== event.altKey) return false;
    // Symbols such as / and [ may come with Shift on some layouts; letters and named keys check it.
    const isSymbol = key.length === 1 && !/[a-z0-9]/.test(key);
    if (!isSymbol && wantShift !== event.shiftKey) return false;
    const code = codeFor(key);
    if (code && event.code) return event.code === code;
    return (event.key || '').toLowerCase() === key;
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
let pendingSequence = null; // { step, at }: the first step of a sequence such as 'mod+g d'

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
    const isModifierOnly = ['Control', 'Meta', 'Alt', 'Shift'].includes(event.key);
    if (isModifierOnly) return;
    const sequenceStep = pendingSequence && now - pendingSequence.at < 1500 ? pendingSequence.step : null;
    pendingSequence = null;

    for (const entry of entries) {
        const combos = Array.isArray(entry.keys) ? entry.keys : [entry.keys];
        const hit = combos.some((combo) => {
            const steps = combo.split(' ');
            if (steps.length === 2) {
                // The second key works whether or not Ctrl is still held (Ctrl+G, D or Ctrl+G, Ctrl+D).
                return sequenceStep === steps[0] && (matchesCombo(event, steps[1]) || matchesCombo(event, `mod+${steps[1]}`));
            }
            return !sequenceStep && matchesCombo(event, steps[0]);
        });
        if (!hit) continue;
        const usesModifier = combos.some((combo) => /(^|\+)(mod|alt)\+/.test(combo));
        if (typing && !usesModifier && !entry.inInput) continue;
        if (runEntry(entry, event, context)) {
            event.preventDefault();
            return;
        }
    }

    // Remember the first step of a sequence such as "mod+g d" (it works in fields too, since it holds Ctrl).
    if (sequenceStep) return;
    const firstSteps = new Set();
    entries.forEach((entry) =>
        (Array.isArray(entry.keys) ? entry.keys : [entry.keys]).forEach((combo) => {
            if (combo.includes(' ')) firstSteps.add(combo.split(' ')[0]);
        })
    );
    const started = Array.from(firstSteps).find((step) => matchesCombo(event, step));
    if (started) {
        event.preventDefault(); // Ctrl+G is the browser's "find next"
        pendingSequence = { step: started, at: now };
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
