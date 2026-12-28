import { mkdir, access, rename, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const directory = fileURLToPath(new URL('../ocr-data/', import.meta.url));
await mkdir(directory, { recursive: true });
for (const language of ['chi_sim', 'eng']) {
  const target = join(directory, `${language}.traineddata`);
  if (await access(target).then(() => true, () => false)) continue;
  const temporary = target + '.download';
  const url = `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0/${language}.traineddata`;
  try {
    await new Promise((resolve, reject) => {
      const child = spawn('curl', ['--fail', '--location', '--retry', '2', '--connect-timeout', '20', '--max-time', '180', '--output', temporary, url], { stdio: 'inherit' });
      child.on('error', reject);
      child.on('close', code => code === 0 ? resolve() : reject(new Error(`下载 ${language} 字库失败`)));
    });
    await rename(temporary, target);
  } finally { await rm(temporary, { force: true }); }
}
console.log('OCR 中英文字库已就绪；识别过程无需联网。');
