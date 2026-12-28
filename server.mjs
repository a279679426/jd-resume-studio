import { createServer } from 'node:http';
import { readFile, mkdtemp, rm, writeFile, access } from 'node:fs/promises';
import { zipSync, strToU8 } from 'fflate';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOnePage, LIMITS, normalizeColor } from './dist/resume-model.js';
import { generateResumeV2 } from './scripts/generate-resume-v2.mjs';

const projectDir = fileURLToPath(new URL('.', import.meta.url));
const staticDir = join(projectDir, 'dist');
let ocrBusy = false;

async function recognizeJdImage(dataUrl) {
  if (typeof dataUrl !== 'string' || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 3_800_000) throw new Error('请上传大小合适的 JPG 或 PNG 截图');
  try { await Promise.all(['chi_sim', 'eng'].map(lang => access(join(projectDir, 'ocr-data', lang + '.traineddata')))); }
  catch { throw new Error('OCR 字库未安装，请先运行 npm run setup:ocr'); }
  // Isolate the image decoder so malformed images cannot crash the HTTP server.
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(projectDir, 'scripts', 'recognize-jd.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
    let output = ''; let settled = false;
    const finish = (error, result) => { if (settled) return; settled = true; clearTimeout(timer); error ? reject(error) : resolve(result); };
    const timer = setTimeout(() => { child.kill('SIGKILL'); finish(new Error('图片识别超时，请换用较小的清晰截图')); }, 60000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.resume();
    child.on('error', () => finish(new Error('OCR 启动失败，请检查 Node.js 和依赖安装')));
    child.on('close', code => {
      if (code !== 0) return finish(new Error('图片识别失败，请换用清晰且有效的截图'));
      try {
        const result = JSON.parse(output);
        if (!result.text?.trim()) return finish(new Error('没有识别到文字，请换用清晰的岗位截图'));
        finish(null, result);
      } catch { finish(new Error('图片识别结果无效，请重试')); }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(Buffer.from(dataUrl.split(',')[1], 'base64'));
  });
}

async function loadEnv() {
  try {
    const text = await readFile(join(projectDir, '.env.local'), 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const index = line.indexOf('=');
      if (index < 1) continue;
      const key = line.slice(0, index).trim();
      const value = line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!process.env[key]) process.env[key] = value;
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

await loadEnv();
const port = Number(process.env.PORT || 11133);
const apiKey = process.env.DEEPSEEK_API_KEY || '';
const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '');
const model = process.env.DEEPSEEK_MODEL || 'deepseek-flash';

const sendJson = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4_000_000) throw new Error('请求内容过大');
  }
  return JSON.parse(body || '{}');
}

function validateInput(input) {
  if (typeof input?.jobDescription !== 'string' || input.jobDescription.trim().length < 20) throw new Error('请先填写完整的岗位 JD');
  const hasFacts = input?.profile?.summary || input?.profile?.skills || [...(input?.experiences || []), ...(input?.projects || [])].some(item => item?.details);
  if (!hasFacts) throw new Error('请先填写本人真实的技能、优势或经历素材');
}
async function generateResume(input) {
  return generateResumeV2(input, body => postJsonWithSystemCurl(baseUrl + '/chat/completions', body), model);
}

async function postJsonWithSystemCurl(url, body) {
  const tempDir = await mkdtemp(join(tmpdir(), 'resume-deepseek-'));
  const configPath = join(tempDir, 'curl.conf');
  const safeKey = apiKey.replace(/[\\"\r\n]/g, '');
  await writeFile(configPath, [
    'silent',
    'show-error',
    'fail-with-body',
    'connect-timeout = 20',
    'max-time = 120',
    'header = "Content-Type: application/json"',
    `header = "Authorization: Bearer ${safeKey}"`
  ].join('\n'), { mode: 0o600 });

  try {
    const { stdout, stderr, code } = await new Promise((resolve, reject) => {
      const child = spawn('curl', ['--config', configPath, '--request', 'POST', '--data-binary', '@-', url], {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', chunk => { stdout += chunk; });
      child.stderr.on('data', chunk => { stderr += chunk; });
      child.on('error', reject);
      child.on('close', code => resolve({ stdout, stderr, code }));
      child.stdin.end(JSON.stringify(body));
    });
    let parsed;
    try { parsed = JSON.parse(stdout); } catch { parsed = null; }
    if (code !== 0) throw new Error(parsed?.error?.message || stderr.trim() || `DeepSeek 请求失败（curl ${code}）`);
    if (!parsed) throw new Error('DeepSeek 返回内容无法解析');
    return parsed;
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

const xmlEscape = value => String(value || '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;' }[char]));
const wordRun = (text, { bold = false, size = 22, color = '27332E' } = {}) => '<w:r><w:rPr><w:rFonts w:ascii="PingFang SC" w:hAnsi="PingFang SC" w:eastAsia="PingFang SC"/>' + (bold ? '<w:b/>' : '') + '<w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/><w:color w:val="' + color + '"/></w:rPr><w:t xml:space="preserve">' + xmlEscape(text) + '</w:t></w:r>';
const wordParagraph = (text, options = {}) => '<w:p><w:pPr><w:spacing w:before="0" w:after="' + (options.after ?? 30) + '" w:line="' + Math.max(240, (options.size || 20) * 11) + '" w:lineRule="exact"/>' + (options.keep ? '<w:keepNext/>' : '') + '</w:pPr>' + wordRun(text, {size:20,...options}) + '</w:p>';
const wordHeading = (text, index, color, template) => {
  const plain = ['minimal','ats'].includes(template);
  const border = plain ? '' : '<w:pBdr><w:bottom w:val="single" w:sz="' + (template === 'business' ? '12' : '4') + '" w:color="' + color + '"/>' + (template === 'modern' ? '<w:left w:val="single" w:sz="18" w:space="6" w:color="' + color + '"/>' : '') + '</w:pBdr>';
  return '<w:p><w:pPr><w:keepNext/><w:spacing w:before="100" w:after="50" w:line="280" w:lineRule="exact"/>' + (template === 'academic' ? '<w:jc w:val="center"/>' : '') + border + '</w:pPr>' + wordRun((plain ? '' : String(index).padStart(2,'0') + '  ') + text, { bold:true, size:24, color:template === 'ats' ? '18201D' : color }) + '</w:p>';
};
const wordTitleRow = (name, date) => '<w:p><w:pPr><w:keepNext/><w:tabs><w:tab w:val="right" w:pos="10206"/></w:tabs><w:spacing w:before="0" w:after="30" w:line="280" w:lineRule="exact"/></w:pPr>' + wordRun(name, { bold:true }) + '<w:r><w:tab/></w:r>' + wordRun(date, {size:19,color:'59665F'}) + '</w:p>';
const wordBullet = text => '<w:p><w:pPr><w:spacing w:before="0" w:after="20" w:line="240" w:lineRule="exact"/><w:ind w:left="240" w:hanging="200"/></w:pPr>' + wordRun('•  ' + text, { size:20, color:'36423C' }) + '</w:p>';
function photoDrawing() {
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="936000" cy="1248000"/><wp:docPr id="1" name="证件照" descr="用户上传的证件照"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="证件照"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdPhoto"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="936000" cy="1248000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}
async function createWordDocument(input) {
  const resume = buildOnePage(input);
  const { profile, experiences, projects, educations, honors, photo } = resume;
  const accent = normalizeColor(resume.color).slice(1).toUpperCase();
  const heading = (label, index) => wordHeading(label, index, accent, resume.template);
  const header = [
    wordParagraph(profile.name || '个人简历', { bold:true, size:36, color:'000000', after:60 }),
    wordParagraph(profile.role, { bold:true, size:23, color:accent, after:60 }),
    wordParagraph([profile.phone && '手机：' + profile.phone, profile.email && '邮箱：' + profile.email].filter(Boolean).join('   '), {size:19}),
    wordParagraph([profile.city && '所在城市：' + profile.city, profile.birthDate && '出生年月：' + profile.birthDate].filter(Boolean).join('   '), {size:19}),
    wordParagraph([profile.workYears && '工作年限：' + profile.workYears, profile.politicalStatus && '政治面貌：' + profile.politicalStatus].filter(Boolean).join('   '), {size:19})
  ].join('');
  const paragraphs = photo ? [
    '<w:tbl><w:tblPr><w:tblW w:w="10206" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="8576"/><w:gridCol w:w="1630"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="8576" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' + header + '</w:tc><w:tc><w:tcPr><w:tcW w:w="1630" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr><w:p><w:pPr><w:jc w:val="right"/></w:pPr>' + photoDrawing() + '</w:p></w:tc></w:tr></w:tbl>'
  ] : [header];
  let index = 1;
  for (const [label, entries, nameKey, roleKey] of [['工作经历',experiences,'company','title'],['项目经历',projects,'name','role']]) {
    if (!entries.length) continue;
    paragraphs.push(heading(label,index++));
    for (const item of entries) {
      paragraphs.push(wordTitleRow(item[nameKey],item.period));
      if (item[roleKey]) paragraphs.push(wordParagraph(item[roleKey], {size:19,color:accent,keep:true}));
      String(item.details).split(/\n+/).filter(Boolean).forEach(line => paragraphs.push(wordBullet(line)));
    }
  }
  if (profile.skills) { paragraphs.push(heading('核心能力',index++),wordParagraph(profile.skills)); }
  if (educations.length) {
    paragraphs.push(heading('教育背景',index++));
    for (const item of educations) paragraphs.push(wordTitleRow(item.school,item.period),wordParagraph([item.major,item.degree].filter(Boolean).join(' · '),{size:20}));
  }
  if (honors.length) {
    paragraphs.push(heading('获得荣誉',index++));
    for (const item of honors) paragraphs.push(wordTitleRow([item.name,item.issuer].filter(Boolean).join(' · '),item.date));
  }
  if (profile.summary) paragraphs.push(heading('个人优势',index++),wordParagraph(profile.summary));
  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>' + paragraphs.join('') + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="840" w:right="850" w:bottom="840" w:left="850" w:header="0" w:footer="0"/></w:sectPr></w:body></w:document>';
  const stylesXml = '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="PingFang SC" w:hAnsi="PingFang SC" w:eastAsia="PingFang SC"/><w:lang w:val="zh-CN" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
  const isPng = photo.startsWith('data:image/png');
  const photoName = 'photo.' + (isPng ? 'png' : 'jpg');
  const contentTypes = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
  const rootRels = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const documentRels = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + (photo ? '<Relationship Id="rIdPhoto" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + photoName + '"/>' : '') + '</Relationships>';
  const files = {
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'word/document.xml': strToU8(resume.template === 'academic' ? documentXml.replaceAll('PingFang SC','Songti SC') : documentXml),
    'word/styles.xml': strToU8(resume.template === 'academic' ? stylesXml.replaceAll('PingFang SC','Songti SC') : stylesXml),
    'word/_rels/document.xml.rels': strToU8(documentRels)
  };
  if (photo) files['word/media/' + photoName] = Buffer.from(photo.split(',')[1], 'base64');
  return Buffer.from(zipSync(files));
}

const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'GET' && url.pathname === '/api/status') {
      return sendJson(res, 200, { configured: Boolean(apiKey), model });
    }
    if (req.method === 'POST' && url.pathname === '/api/parse-jd') {
      if (ocrBusy) return sendJson(res, 409, {error:'正在识别上一张图片，请稍后再试'});
      ocrBusy = true;
      try {
        const input = await readJson(req);
        return sendJson(res, 200, await recognizeJdImage(input.image));
      } catch (error) { return sendJson(res, 422, {error:error.message || '图片识别失败'}); }
      finally { ocrBusy = false; }
    }
    if (req.method === 'POST' && url.pathname === '/api/generate') {
      if (!apiKey) return sendJson(res, 503, { error: 'DeepSeek 尚未配置：请在 .env.local 中填写 DEEPSEEK_API_KEY，并重启服务' });
      const input = await readJson(req);
      validateInput(input);
      return sendJson(res, 200, await generateResume(input));
    }
    if (req.method === 'POST' && url.pathname === '/api/export-word') {
      const input = await readJson(req);
      const file = await createWordDocument(input);
      const fileName = `${input?.profile?.name || '个人'}-${input?.profile?.role || '简历'}.docx`;
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="resume.docx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        'Content-Length': file.length,
        'Cache-Control': 'no-store'
      });
      return res.end(file);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed' });
    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const resolved = normalize(join(staticDir, pathname));
    if (!resolved.startsWith(staticDir)) return sendJson(res, 403, { error: 'Forbidden' });
    const data = await readFile(resolved);
    res.writeHead(200, { 'Content-Type': mime[extname(resolved)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (error) {
    if (error.code === 'ENOENT') return sendJson(res, 404, { error: 'Not found' });
    console.error(error);
    sendJson(res, 500, { error: error.message || '服务异常' });
  }
}).listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log(`简历定制台已启动：http://127.0.0.1:${port}`);
  console.log(apiKey ? `DeepSeek 已配置：${model}` : 'DeepSeek 未配置：请填写 .env.local 后重启');
});
