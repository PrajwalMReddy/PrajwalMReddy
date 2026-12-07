/**
 * Page layouts for Home and About: each page is an ordered list of blocks, stored as
 * `layout` in its CMS document (cms_home / cms_about). A page without a saved layout
 * uses its default below, which is the arrangement the site had before layouts existed.
 *
 * Block: { id, type, hidden?, width?: 'full' | 'half', side?: 'left' | 'right', ...type fields }
 *   - Half-width blocks sit side by side on wide screens; side puts one in the right column.
 *   - Every type except "text" can appear once per page (they carry the page's own content).
 *   - "text" is free text: { heading: {en, kn}, body: {en, kn} }, as many as wanted.
 *   - "links" has style: 'compact' (only links marked for the home page, under the home
 *     heading) or 'rows' (every link, as rows under the subheading).
 * Any block type can go on either page: all of their content is loaded on every page.
 */

export const BLOCK_TYPES = ['hero', 'featuredProjects', 'featuredExperience', 'skills', 'aboutIntro', 'links', 'notice', 'text'];

export const REPEATABLE_TYPES = ['text'];

export const DEFAULT_LAYOUTS = {
    home: [
        {id: 'hero', type: 'hero'},
        {id: 'featuredProjects', type: 'featuredProjects'},
        {id: 'featuredExperience', type: 'featuredExperience'},
        {id: 'skills', type: 'skills'},
        {id: 'links', type: 'links', style: 'compact'},
    ],
    about: [
        {id: 'aboutIntro', type: 'aboutIntro'},
        {id: 'links', type: 'links', style: 'rows'},
        {id: 'notice', type: 'notice'},
    ],
};

const pickText = (value) => ({
    en: typeof value?.en === 'string' ? value.en : '',
    kn: typeof value?.kn === 'string' ? value.kn : '',
});

/** Cleans one stored block; returns null for anything that is not a known block. */
export const normalizeBlock = (block, idx = 0) => {
    if (!block || !BLOCK_TYPES.includes(block.type)) return null;
    const clean = {
        id: typeof block.id === 'string' && block.id ? block.id : `${block.type}-${idx}`,
        type: block.type,
        hidden: Boolean(block.hidden),
        width: block.width === 'half' ? 'half' : 'full',
        side: block.side === 'right' ? 'right' : 'left',
    };
    if (block.type === 'links') clean.style = block.style === 'rows' ? 'rows' : 'compact';
    if (block.type === 'text') {
        clean.heading = pickText(block.heading);
        clean.body = pickText(block.body);
    }
    return clean;
};

/** The page's layout: the saved one if there is one, else the default; one of each single type. */
export const normalizeLayout = (layout, page) => {
    const source = Array.isArray(layout) ? layout : DEFAULT_LAYOUTS[page] || [];
    const seenTypes = new Set();
    const seenIds = new Set();
    const result = [];
    source.forEach((raw, idx) => {
        const block = normalizeBlock(raw, idx);
        if (!block) return;
        if (!REPEATABLE_TYPES.includes(block.type)) {
            if (seenTypes.has(block.type)) return;
            seenTypes.add(block.type);
        }
        while (seenIds.has(block.id)) block.id = `${block.id}-${idx}`;
        seenIds.add(block.id);
        result.push(block);
    });
    return result;
};
