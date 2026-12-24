import { adminCommon } from './common.js';
import { adminCms } from './cms.js';
import { adminTodo } from './todo.js';
import { adminBudget } from './budget.js';
import { adminNotes } from './notes.js';
import { adminNetworking } from './networking.js';
import { adminLibrary } from './library.js';
import { adminScreenTime } from './screenTime.js';
import { adminUi } from './ui.js';
import { adminMessages } from './messages.js';
import { adminChangelog } from './changelog.js';
import { adminNotFound } from './notFound.js';
import { adminShortcuts } from './shortcuts.js';
import { adminFireScript } from './fireScript.js';
import { adminDesktop } from './desktop.js';

const adminModules = [
    adminCommon,
    adminCms,
    adminTodo,
    adminBudget,
    adminNotes,
    adminNetworking,
    adminLibrary,
    adminScreenTime,
    adminUi,
    adminMessages,
    adminChangelog,
    adminNotFound,
    adminShortcuts,
    adminFireScript,
    adminDesktop,
];

const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Nested sections from later modules extend earlier ones instead of replacing them.
const deepMerge = (target, source) => {
    const result = { ...target };
    Object.keys(source || {}).forEach((key) => {
        result[key] = isPlainObject(source[key]) && isPlainObject(target[key])
            ? deepMerge(target[key], source[key])
            : source[key];
    });
    return result;
};

// Dynamically combine all admin sections for any arbitrary number of languages
export const admin = adminModules.reduce((acc, mod) => {
    if (mod && typeof mod === 'object') {
        Object.keys(mod).forEach((lang) => {
            if (!acc[lang]) acc[lang] = { admin: {} };
            acc[lang].admin = deepMerge(acc[lang].admin, mod[lang] || {});
        });
    }
    return acc;
}, {});

export { adminCommon } from './common.js';
export { adminCms } from './cms.js';
export { adminTodo } from './todo.js';
export { adminBudget } from './budget.js';
export { adminNotes } from './notes.js';
export { adminNetworking } from './networking.js';
export { adminUi } from './ui.js';
export { adminMessages } from './messages.js';
export { adminChangelog } from './changelog.js';
export { adminNotFound } from './notFound.js';
