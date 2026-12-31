/**
 * Keeps only the parts of an admin stylesheet that the public pages use: the colours and sizes set
 * on <body>, and the looks of rendered Markdown (src/utils/markdownUtils.js). Used for "?public".
 */
const postcss = require('postcss');

const TOKENS = /^body(\.dark-mode)?$/;
const MARKDOWN = /\.(admin-markdown-|ai-table|ai-code|katex-display-wrapper|hljs)/;
const ADMIN_ONLY = /\.admin-(?!markdown-)/;

const isPublic = (selector) => TOKENS.test(selector) || (MARKDOWN.test(selector) && !ADMIN_ONLY.test(selector));

module.exports = function publicCss(source) {
    const root = postcss.parse(source);
    root.walkComments((comment) => { comment.remove(); });
    root.walkAtRules(/keyframes$/, (rule) => { rule.remove(); });
    root.walkRules((rule) => {
        const kept = rule.selectors.filter((selector) => isPublic(selector.trim()));
        if (kept.length) rule.selectors = kept;
        else rule.remove();
    });
    root.walkAtRules((rule) => { if (rule.nodes && !rule.nodes.length) rule.remove(); });
    return root.toString();
};
