// pdf.js, set up once. Only PdfViewer imports this, so it loads when a PDF is first opened.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString();

// Fonts, character maps and image decoders some PDFs need; webpack.config.js copies them here.
export const DOCUMENT_OPTIONS = {
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
};

// The viewer half of pdf.js reads the library from this global as it loads.
globalThis.pdfjsLib = pdfjsLib;

export const loadViewer = () => import(/* webpackChunkName: "pdf-viewer" */ 'pdfjs-dist/legacy/web/pdf_viewer.mjs');

export { pdfjsLib };
