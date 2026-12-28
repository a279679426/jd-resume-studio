import { createWorker, PSM } from 'tesseract.js';
import { fileURLToPath } from 'node:url';

let worker;
try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  worker = await createWorker(['chi_sim', 'eng'], 1, {
    langPath: fileURLToPath(new URL('../ocr-data/', import.meta.url)),
    gzip: false, cacheMethod: 'none', errorHandler: () => {}
  });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1', user_defined_dpi: '300' });
  const { data } = await worker.recognize(Buffer.concat(chunks));
  const text = data.text.trim();
  console.log(JSON.stringify({ text, lineCount: text.split(/\n/).filter(line => line.trim()).length }));
} catch { process.exitCode = 1; }
finally { if (worker) await worker.terminate(); }
