import { admin } from './admin.js';
import { addTranslations } from './index.js';

// Imported first by src/index.js, before any admin page reads a string
addTranslations(admin);
