// OCR ve PDF motorlarının dosyalarını public/ altına kopyalar; site çalışırken dışarıdan hiçbir şey indirmez.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const nm = new URL('../node_modules/', import.meta.url).pathname;
const pub = new URL('../public/motor/', import.meta.url).pathname;
rmSync(pub, { recursive: true, force: true });
mkdirSync(pub + 'ocr', { recursive: true });
cpSync(nm + 'tesseract.js/dist/worker.min.js', pub + 'ocr/worker.min.js');
for (const v of ['', '-simd', '-relaxedsimd']) cpSync(`${nm}tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${pub}ocr/tesseract-core${v}-lstm.wasm.js`);
for (const d of ['tur', 'eng']) cpSync(`${nm}@tesseract.js-data/${d}/4.0.0_best_int/${d}.traineddata.gz`, `${pub}ocr/${d}.traineddata.gz`);
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`${nm}pdfjs-dist/${d}`, `${pub}pdf/${d}`, { recursive: true });
