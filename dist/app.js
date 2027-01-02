import { buildOnePage, compactDetails, countChars, TEMPLATES, normalizeColor, LIMITS } from './resume-model.js';
import { materiallyChanged } from './rewrite-quality.js';
const $ = id => document.getElementById(id);
const stateKey = 'resume-studio-v1';
const readStored = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
let experiences = readStored(stateKey + '-experiences', [{ company: '', title: '', period: '', details: '' }]);
let projects = readStored(stateKey + '-projects', []);
let educations = readStored(stateKey + '-educations', []);
let honors = readStored(stateKey + '-honors', []);
let photo = readStored(stateKey + '-photo', '');
let draft = readStored(stateKey + '-draft', null);
let template = readStored(stateKey + '-template', 'classic');
let color = normalizeColor(readStored(stateKey + '-color', '#1b4332'));
let exampleMode = readStored(stateKey + '-exampleMode', false);
let currentResume;
let pageFits = true;
const profileFields = ['name','role','phone','email','city','birthDate','workYears','politicalStatus','summary','skills'];
const fields = () => [...profileFields, 'jobTitle','jobDescription'];
const escapeHtml = value => String(value || '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const field = (label, key, value, group, max = 100) => '<label>' + label + '<input data-' + group + '="' + key + '" maxlength="' + max + '" value="' + escapeHtml(value) + '" /></label>';
function renderExperienceFields() {
  $('experienceFields').innerHTML = experiences.map((exp, i) => '<div class="experience-card" data-index="' + i + '">' +
    '<button class="remove-experience" type="button" aria-label="删除工作经历" data-remove="' + i + '">×</button>' +
    '<div class="row">' + field('公司', 'company', exp.company, 'exp') + field('职位', 'title', exp.title, 'exp') + '</div>' +
    field('时间', 'period', exp.period, 'exp', 26) +
    '<label>工作内容与成果素材<textarea data-exp="details" maxlength="3000">' + escapeHtml(exp.details) + '</textarea><small class="field-help char-counter">' + countChars(exp.details) + '/3000 字素材 · 充实版每段 ≤220字</small></label></div>').join('');
}
function renderProjectFields() {
  $('projectFields').innerHTML = projects.map((project, i) => '<div class="experience-card project-card" data-project-index="' + i + '">' +
    '<button class="remove-experience" type="button" aria-label="删除项目" data-remove-project="' + i + '">×</button>' +
    '<div class="row">' + field('项目名称', 'name', project.name, 'project') + field('担任角色', 'role', project.role, 'project') + '</div>' +
    field('项目时间', 'period', project.period, 'project', 26) +
    '<label>项目内容与成果素材<textarea data-project="details" maxlength="3000">' + escapeHtml(project.details) + '</textarea><small class="field-help char-counter">' + countChars(project.details) + '/3000 字素材 · 充实版每段 ≤220字</small></label></div>').join('');
}
function renderEducationFields() {
  $('educationFields').innerHTML = educations.map((education, i) => '<div class="experience-card education-card" data-education-index="' + i + '">' +
    '<button class="remove-experience" type="button" aria-label="删除教育经历" data-remove-education="' + i + '">×</button><div class="row">' +
    field('学校', 'school', education.school, 'education', 30) + field('学历', 'degree', education.degree, 'education', 10) + '</div><div class="row">' +
    field('专业', 'major', education.major, 'education', 24) + field('在校时间', 'period', education.period, 'education', 26) + '</div></div>').join('');
}
function renderHonorFields() {
  $('honorFields').innerHTML = honors.map((honor, i) => '<div class="experience-card" data-honor-index="' + i + '">' +
    '<button class="remove-experience" type="button" aria-label="删除荣誉" data-remove-honor="' + i + '">×</button>' +
    field('奖项／荣誉名称', 'name', honor.name, 'honor', 42) + '<div class="row">' + field('颁发单位（选填）', 'issuer', honor.issuer, 'honor', 24) +
    field('获得时间', 'date', honor.date, 'honor', 16) + '</div></div>').join('');
}
function getResumePayload() {
  return { profile: Object.fromEntries(profileFields.map(id => [id, $(id).value])), experiences, projects, educations, honors, photo, template, color, generationVersion:'v2', optimizationLevel: $('optimizationLevel').value, jobTitle: $('jobTitle').value, jobDescription: $('jobDescription').value };
}
function sourceSignature() {
  const input = getResumePayload();
  delete input.photo;
  delete input.template;
  delete input.color;
  return JSON.stringify(input);
}
function save(invalidate = true) {
  if (invalidate) draft = null;
  try {
    localStorage.setItem(stateKey, JSON.stringify(Object.fromEntries(fields().map(id => [id, $(id).value]))));
    for (const [key, value] of Object.entries({ experiences, projects, educations, honors, photo, draft, template, color, optimizationLevel: $('optimizationLevel').value, exampleMode })) localStorage.setItem(stateKey + '-' + key, JSON.stringify(value));
    $('saveState').innerHTML = '<span class="dot"></span>已保存到本机';
  } catch { $('saveState').textContent = '存储空间不足，请先下载简历'; }
}
function load() {
  const data = readStored(stateKey, {});
  fields().forEach(id => { if (data[id] != null) $(id).value = data[id]; });
  const level = readStored(stateKey + '-optimizationLevel', 'professional');
  $('optimizationLevel').value = ['light','professional','advanced'].includes(level) ? level : 'professional';
  if (draft && draft.version !== 'v2') {
    try { if (!localStorage.getItem(stateKey + '-v1DraftBackup')) localStorage.setItem(stateKey + '-v1DraftBackup',JSON.stringify({source:getResumePayload(),draft})); } catch {}
  }
  if (draft && draft.signature !== sourceSignature()) draft = null;
}

function hasSourceMaterial() {
  return fields().some(id => $(id).value.trim()) || photo || [...experiences,...projects,...educations,...honors].some(item => Object.values(item).some(value => typeof value === 'string' && value.trim()));
}
function refreshExampleTools() {
  $('exampleLabel').textContent = exampleMode ? '当前为完整示例，可直接修改' : '先看一份完整示例';
  $('exampleDescription').textContent = exampleMode ? '示例信息用于体验排版；照片可上传替换，所有字段都可编辑。' : '不用一次填完所有信息，可以先看排版再逐项修改。';
  $('restoreOriginal').hidden = !exampleMode || !readStored(stateKey + '-originalBackup', null);
}
function applySource(source) {
  profileFields.forEach(id => { $(id).value = source.profile?.[id] || ''; });
  $('jobTitle').value = source.jobTitle || '';
  $('jobDescription').value = source.jobDescription || '';
  for (const [collection, values] of [[experiences,source.experiences],[projects,source.projects],[educations,source.educations],[honors,source.honors]]) collection.splice(0, collection.length, ...(values || []));
  photo = source.photo || '';
  template = source.template || 'classic';
  color = normalizeColor(source.color);
  $('optimizationLevel').value = source.optimizationLevel || 'professional';
}
function examplePhoto() {
  const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 400;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e3ecf0'; context.fillRect(0,0,300,400);
  context.fillStyle = '#617f8a'; context.textAlign = 'center'; context.font = '28px sans-serif';
  context.fillText('证件照示例',150,190); context.font = '19px sans-serif'; context.fillText('上传照片即可替换',150,226);
  return canvas.toDataURL('image/jpeg',.9);
}
function fillExample() {
  if (!exampleMode && hasSourceMaterial()) {
    try { localStorage.setItem(stateKey + '-originalBackup', JSON.stringify({ source:getResumePayload(), draft })); }
    catch { toast('暂时无法备份原稿，请先下载后再填示例'); return; }
  }
  applySource({
    profile: { name:'陈思远', role:'数据产品经理', phone:'138 0000 0000', email:'chen.siyuan@example.com', city:'杭州', birthDate:'1996-08', workYears:'5年', politicalStatus:'群众',
      summary:'5年B端产品经验，擅长需求分析、用户研究和数据产品规划。主导过数据分析平台建设，通过访谈与数据跟踪推动产品迭代。',
      skills:'产品规划、用户研究、需求分析、数据分析、SQL、Figma、项目管理、SaaS' },
    experiences:[
      { company:'示例科技有限公司', title:'数据产品经理', period:'2023.07 — 至今', details:'负责企业数据分析平台规划，访谈20家客户并梳理核心业务需求。\n协同研发、设计完成6个版本交付，推动核心功能使用率提升25%。' },
      { company:'示例数字服务有限公司', title:'产品经理', period:'2021.07 — 2023.06', details:'负责营销SaaS产品需求分析与迭代，输出原型、需求文档和验收标准。\n通过客户访谈优化关键流程，客户满意度由82%提升至90%。' }
    ],
    projects:[
      { name:'企业数据分析平台', role:'产品负责人', period:'2023.09 — 2024.06', details:'设计销售、客户和运营指标看板，统一指标口径与数据展示逻辑。\n协调研发完成平台上线，覆盖30家客户，报表制作时间缩短40%。' },
      { name:'客户反馈与需求管理系统', role:'产品经理', period:'2024.08 — 2025.03', details:'梳理反馈收集、需求评审和进度通知流程，设计需求管理模块。\n推动销售、客服与研发协作，需求响应时间缩短30%。' }
    ],
    educations:[{ school:'示例大学', major:'信息管理与信息系统', degree:'本科', period:'2017.09 — 2021.06' }],
    honors:[{ name:'年度优秀员工', issuer:'示例科技有限公司', date:'2024.12' },{ name:'优秀毕业生', issuer:'示例大学', date:'2021.06' }],
    photo:examplePhoto(), template:'classic', jobTitle:'示例企业 · 数据产品经理',
    jobDescription:'岗位职责：负责企业级数据产品规划、需求分析与设计，开展客户访谈和用户研究；协调研发与业务团队推进项目交付，通过数据分析持续优化产品。任职要求：3年以上B端或SaaS产品经验，具备数据产品或指标看板项目经验，熟悉SQL与Figma，具备项目管理及跨部门协作能力。'
  });
  exampleMode = true; draft = null;
  localStorage.removeItem(stateKey + '-startBlank');
  save(false); renderExperienceFields(); renderProjectFields(); renderEducationFields(); renderHonorFields(); renderPreview(); refreshExampleTools();
  toast('完整示例已填入，可以直接看效果或修改');
}
function restoreOriginal() {
  const backup = readStored(stateKey + '-originalBackup',null);
  if (!backup?.source) return;
  applySource(backup.source); draft = backup.draft || null; exampleMode = false;
  save(false); renderExperienceFields(); renderProjectFields(); renderEducationFields(); renderHonorFields(); renderPreview(); refreshExampleTools();
  toast('原稿已恢复');
}
function renderKeywords() {
  const words = ['B 端','SaaS','数据','SQL','Python','用户研究','需求分析','产品设计','项目管理','商业化','销售','营销','运营','开发','财务'];
  const jd = $('jobDescription').value.toLowerCase();
  const own = JSON.stringify(getResumePayload().profile) + experiences.map(item => item.details).join(' ') + projects.map(item => item.details).join(' ');
  const keywords = words.filter(word => jd.includes(word.toLowerCase()));
  const matches = keywords.filter(word => own.toLowerCase().includes(word.toLowerCase()));
  $('keywordChips').innerHTML = keywords.length ? keywords.map(word => '<span class="chip ' + (matches.includes(word) ? 'matched' : '') + '">' + (matches.includes(word) ? '✓ ' : '') + escapeHtml(word) + '</span>').join('') : '<span class="field-help">填写 JD 后识别关键词</span>';
  $('matchCount').textContent = matches.length + ' 个在素材中出现';
  const score = keywords.length ? Math.round(matches.length / keywords.length * 100) : 0;
  $('score').textContent = keywords.length ? score : '—';
  $('scoreRing').style.setProperty('--score', score);
  $('scoreText').textContent = keywords.length ? '仅作关键词覆盖参考，不代表招聘通过率' : '先填写目标岗位 JD';
  $('completion').textContent = Math.round(['name','role','phone','email','summary','skills','jobDescription'].filter(id => $(id).value.trim()).length / 7 * 100) + '%';
}
function entryHtml(item, type) {
  const name = type === 'work' ? item.company : item.name;
  const role = type === 'work' ? item.title : item.role;
  return '<div class="resume-entry"><div class="entry-heading"><strong>' + escapeHtml(name) + '</strong><time>' + escapeHtml(item.period) + '</time></div>' +
    (role ? '<p class="entry-role">' + escapeHtml(role) + '</p>' : '') +
    '<ul class="resume-bullets">' + String(item.details || '').split(/\n+/).filter(Boolean).map(line => '<li>' + escapeHtml(line) + '</li>').join('') + '</ul></div>';
}
function showSection(id, content) { $(id).hidden = !content; }
function renderPreview() {
  currentResume = buildOnePage(getResumePayload(), draft);
  const { profile, experiences: works, projects: selectedProjects, educations: schools, honors: awards } = currentResume;
  $('previewName').textContent = profile.name || '填写姓名';
  $('previewRole').textContent = profile.role || '';
  const info = [['手机',profile.phone],['邮箱',profile.email],['所在城市',profile.city],['出生年月',profile.birthDate],['工作年限',profile.workYears],['政治面貌',profile.politicalStatus]];
  $('previewContact').innerHTML = info.filter(([,value]) => value).map(([label,value]) => '<span><b>' + label + '：</b>' + escapeHtml(value) + '</span>').join('');
  $('previewExperience').innerHTML = works.map(item => entryHtml(item, 'work')).join('');
  $('previewProjects').innerHTML = selectedProjects.map(item => entryHtml(item, 'project')).join('');
  $('previewEducation').innerHTML = schools.map(item => '<div class="resume-entry"><div class="entry-heading"><strong>' + escapeHtml(item.school) + '</strong><time>' + escapeHtml(item.period) + '</time></div><p class="entry-role">' + [item.major,item.degree].filter(Boolean).map(escapeHtml).join(' · ') + '</p></div>').join('');
  $('previewHonors').innerHTML = awards.map(item => '<div class="honor-row"><span>' + escapeHtml([item.name,item.issuer].filter(Boolean).join(' · ')) + '</span><time>' + escapeHtml(item.date) + '</time></div>').join('');
  $('previewSkills').textContent = profile.skills;
  $('previewSummary').textContent = profile.summary;
  for (const [id, filled] of [['experienceSection',works.length],['projectSection',selectedProjects.length],['skillsSection',profile.skills],['educationSection',schools.length],['honorSection',awards.length],['summarySection',profile.summary]]) showSection(id, filled);
  let number = 1;
  $('resumeContent').querySelectorAll('section:not([hidden]) h3 span').forEach(span => { span.textContent = String(number++).padStart(2, '0'); });
  $('previewPhoto').hidden = !photo;
  if (photo) $('previewPhoto').src = photo; else $('previewPhoto').removeAttribute('src');
  $('photoThumb').innerHTML = photo ? '<img src="' + photo + '" alt="已上传的证件照" />' : '证件照';
  $('removePhoto').hidden = !photo;
  for (const style of TEMPLATES) $('resumePaper').classList.toggle(style, template === style);
  $('resumePaper').style.setProperty('--green', color);
  $('resumePaper').style.setProperty('--green-2', color);
  $('resumeColor').value = color;
  document.querySelectorAll('[data-color]').forEach(button => { button.classList.toggle('active', button.dataset.color === color); button.setAttribute('aria-pressed',String(button.dataset.color === color)); });
  document.querySelectorAll('[data-template]').forEach(button => button.classList.toggle('active', button.dataset.template === template));
  fitPage();
  renderKeywords();
  renderOptimizationReport();
}
function renderOptimizationReport() {
  const report = $('optimizationReport');
  report.hidden = !draft;
  if (!draft) { report.innerHTML = ''; return; }
  const before = buildOnePage(getResumePayload());
  const changes = [];
  const minor = [];
  const compare = change => { if (change.before === change.after) return; if (materiallyChanged(change.before,change.after)) changes.push(change); else minor.push(change); };
  compare({ label:'个人优势', before:before.profile.summary, after:currentResume.profile.summary });
  for (const [kind,label,nameKey] of [['experiences','工作','company'],['projects','项目','name']]) {
    for (const entry of currentResume[kind]) {
      const original = getResumePayload()[kind][entry.sourceIndex];
      compare({ label:label + ' · ' + original[nameKey], before:compactDetails(original.details), after:entry.details });
    }
    if (JSON.stringify(before[kind].map(item => item.sourceIndex)) !== JSON.stringify(currentResume[kind].map(item => item.sourceIndex))) changes.push({ label:label + '选择与排序', before:before[kind].map(item => item[nameKey]).join(' → '), after:currentResume[kind].map(item => item[nameKey]).join(' → ') });
  }
  if (before.profile.skills !== currentResume.profile.skills) changes.push({ label:'核心能力 · JD 定制生成', before:before.profile.skills, after:currentResume.profile.skills });
  const notes = (title,values) => Array.isArray(values) && values.length ? '<h4>' + title + '</h4><ul>' + values.map(value => '<li>' + escapeHtml(value) + '</li>').join('') + '</ul>' : '';
  const evidence = Array.isArray(draft.skillEvidence) && draft.skillEvidence.length ? '<details><summary>核心能力的素材依据</summary><ul>' + draft.skillEvidence.map(item => '<li><b>' + escapeHtml(item.skill) + '</b> ← ' + escapeHtml(item.quote) + '</li>').join('') + '</ul></details>' : '';
  const priorities = {must:'必备',core:'核心职责',bonus:'加分项'};
  const statuses = {direct:'直接证据',transferable:'可迁移能力',missing:'待补充证据'};
  const analysis = Array.isArray(draft.jdAnalysis) ? '<details><summary>JD 与素材对应关系（' + draft.jdAnalysis.length + ' 项）</summary><ul>' + draft.jdAnalysis.map(item => '<li><b>' + escapeHtml(priorities[item.priority] || '职责') + ' · ' + escapeHtml(item.keyword) + '</b> — ' + escapeHtml(statuses[item.status] || '待核对') + '<br><small>JD：' + escapeHtml(item.jdQuote) + '</small></li>').join('') + '</ul></details>' : '';
  report.innerHTML = '<strong>V2 一页充实版 · ' + (changes.length ? changes.length + ' 项文案重写／岗位调整' : '已完成岗位评估') + '</strong><p class="field-help">' + '大模型' + ' · JD拆解 → 充实重写 → 招聘视角审查 · ' + (draft.generationRounds || 3) + ' 次模型调用。按表达变化统计，不代表招聘通过率。</p>' + analysis + notes('岗位优化重点',draft.focus) + notes('招聘视角审查后的修订（AI建议，请核对）',draft.reviewChanges) + notes('待补充的真实证据（AI 建议，请核对）',draft.gaps) + evidence + changes.concat(minor.map(change => ({...change,label:change.label + '（轻度措辞调整，不计入重写）'}))).map(change => '<details><summary>' + escapeHtml(change.label) + ' · 查看改写对比</summary><div class="rewrite-compare"><div><b>原文</b><p>' + escapeHtml(change.before) + '</p></div><div><b>优化后</b><p>' + escapeHtml(change.after) + '</p></div></div></details>').join('');
}
function fitPage() {
  // Resize/print checks start from the full draft, never repeatedly trim a prior fit.
  currentResume = buildOnePage(getResumePayload(),draft);
  $('previewExperience').innerHTML = currentResume.experiences.map(item => entryHtml(item,'work')).join('');
  $('previewProjects').innerHTML = currentResume.projects.map(item => entryHtml(item,'project')).join('');
  $('previewEducation').innerHTML = currentResume.educations.map(item => '<div class="resume-entry"><div class="entry-heading"><strong>' + escapeHtml(item.school) + '</strong><time>' + escapeHtml(item.period) + '</time></div><p class="entry-role">' + [item.major,item.degree].filter(Boolean).map(escapeHtml).join(' · ') + '</p></div>').join('');
  $('previewHonors').innerHTML = currentResume.honors.map(item => '<div class="honor-row"><span>' + escapeHtml([item.name,item.issuer].filter(Boolean).join(' · ')) + '</span><time>' + escapeHtml(item.date) + '</time></div>').join('');
  for (const [id,filled] of [['experienceSection',currentResume.experiences.length],['projectSection',currentResume.projects.length],['educationSection',currentResume.educations.length],['honorSection',currentResume.honors.length]]) showSection(id,filled);
  const paper = $('resumePaper');
  paper.classList.remove('compact');
  if ($('resumeContent').scrollHeight > 1008) paper.classList.add('compact');
  // Fit the selected draft, never the input material. Exports use this exact snapshot.
  for (let pass = 0; $('resumeContent').scrollHeight > 1008 && pass < 14; pass++) {
    const entries = [...currentResume.projects,...currentResume.experiences].reverse();
    const candidate = entries.find(item => String(item.details).split(/\n+/).filter(Boolean).length > 1);
    if (candidate) {
      const lines = candidate.details.split(/\n+/).filter(Boolean);
      lines.pop(); candidate.details = lines.join('\n');
      currentResume.meta.compressed = true;
      currentResume.meta.layoutTrimmed = (currentResume.meta.layoutTrimmed || 0) + 1;
    } else {
      const candidates = [currentResume.honors, currentResume.educations, currentResume.projects, currentResume.experiences];
      const collection = candidates.find(items => items.length > 1);
      if (collection) { collection.pop(); currentResume.meta.omitted++; }
      else if (currentResume.honors.length) { currentResume.honors.pop(); currentResume.meta.omitted++; }
      else break;
    }
    $('previewExperience').innerHTML = currentResume.experiences.map(item => entryHtml(item, 'work')).join('');
    $('previewProjects').innerHTML = currentResume.projects.map(item => entryHtml(item, 'project')).join('');
    $('previewEducation').innerHTML = currentResume.educations.map(item => '<div class="resume-entry"><div class="entry-heading"><strong>' + escapeHtml(item.school) + '</strong><time>' + escapeHtml(item.period) + '</time></div><p class="entry-role">' + [item.major,item.degree].filter(Boolean).map(escapeHtml).join(' · ') + '</p></div>').join('');
    $('previewHonors').innerHTML = currentResume.honors.map(item => '<div class="honor-row"><span>' + escapeHtml([item.name,item.issuer].filter(Boolean).join(' · ')) + '</span><time>' + escapeHtml(item.date) + '</time></div>').join('');
    showSection('honorSection', currentResume.honors.length);
  }
  let sectionNumber = 1;
  $('resumeContent').querySelectorAll('section:not([hidden]) h3 span').forEach(span => { span.textContent = String(sectionNumber++).padStart(2, '0'); });
  pageFits = $('resumeContent').scrollHeight <= 1008;
  const meta = currentResume?.meta || {};
  $('pageStatus').textContent = (pageFits ? 'A4 · 1 页' : '内容仍超页，请精简素材后重新生成') +
    (meta.generated ? ' · V2 一页充实版' : ' · 内容预算预览') +
    (meta.omitted ? ' · ' + meta.omitted + ' 条未选入（原文保留）' : '') +
    (meta.layoutTrimmed ? ' · 排版合并/删减了 ' + meta.layoutTrimmed + ' 个次要要点（完整生成稿保留）' : (meta.compressed ? ' · 已精选长素材' : ''));
  $('pageStatus').classList.toggle('overflow', !pageFits);
  const scale = Math.min(1, $('paperFrame').clientWidth / 794);
  paper.style.transform = 'scale(' + scale + ')';
  $('paperFrame').style.height = 1123 * scale + 'px';
}
async function checkApiStatus() {
  try {
    const response = await fetch('/api/status');
    if (!response.ok) throw new Error();
    const data = await response.json();
    $('apiState').className = 'api-state ' + (data.configured ? 'ready' : 'error');
    $('apiStateText').textContent = data.configured ? '大模型已配置' : '大模型未配置';
  } catch {
    $('apiState').className = 'api-state error';
    $('apiStateText').textContent = '请从本地服务打开';
  }
}
async function generateTailored() {
  const button = $('generateBtn');
  const signature = sourceSignature();
  const input = getResumePayload();
  // The API does not need contact details or the photograph.
  input.profile = Object.fromEntries(['role','summary','skills','workYears'].map(key => [key,input.profile[key]]));
  delete input.photo;
  button.disabled = true; button.textContent = '正在分析、重写与审查…';
  try {
    const response = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '生成失败');
    if (sourceSignature() !== signature) throw new Error('填写内容已变化，请重新生成');
    draft = { ...data, signature };
    save(false); renderPreview();
    toast('JD 定制版已生成，请查看优化对比；原素材保留');
    return { status: 'generated' };
  } catch (error) { toast(error.message || '生成失败'); throw error; }
  finally { button.disabled = false; button.textContent = '按 JD 优化简历'; }
}
function bindCollection(containerId, getItems, fieldName, indexKey, removeKey, render) {
  const container = $(containerId);
  container.addEventListener('input', event => {
    const card = event.target.closest('.experience-card');
    const key = event.target.dataset[fieldName];
    if (!card || !key) return;
    getItems()[Number(card.dataset[indexKey])][key] = event.target.value;
    const counter = card.querySelector('.char-counter');
    if (counter) counter.textContent = countChars(getItems()[Number(card.dataset[indexKey])].details) + '/3000 字素材 · 充实版每段 ≤220字';
    save(); renderPreview();
  });
  container.addEventListener('click', event => {
    if (event.target.dataset[removeKey] == null) return;
    getItems().splice(Number(event.target.dataset[removeKey]), 1);
    render(); save(); renderPreview();
  });
}
function switchTab(name) {
  document.querySelectorAll('.step-tab').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
  document.querySelectorAll('.form-panel').forEach(panel => panel.classList.toggle('active', panel.id === 'panel-' + name));
}
function toast(message) {
  $('toast').textContent = message; $('toast').classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => $('toast').classList.remove('show'), 5000);
}
function closeDownloadMenu() { $('downloadMenu').hidden = true; $('downloadBtn').setAttribute('aria-expanded','false'); }
async function downloadWord() {
  if (!pageFits) { toast('当前内容超出一页，请先精简后生成'); return; }
  $('wordBtn').disabled = true;
  try {
    const response = await fetch('/api/export-word', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(currentResume) });
    if (!response.ok) throw new Error((await response.json()).error || 'Word 导出失败');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url; link.download = (currentResume.profile.name || '个人') + '-简历.docx';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('Word 简历已下载');
  } catch (error) { toast(error.message); }
  finally { $('wordBtn').disabled = false; closeDownloadMenu(); }
}
async function uploadPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('请上传 JPG、PNG 或 WebP 照片');
    if (file.size > 8 * 1024 * 1024) throw new Error('照片不能超过 8 MB');
    const bitmap = await createImageBitmap(file);
    const width = Math.min(bitmap.width, bitmap.height * 3 / 4);
    const height = width * 4 / 3;
    const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 400;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; context.fillRect(0,0,300,400);
    context.drawImage(bitmap, (bitmap.width-width)/2, (bitmap.height-height)/2, width,height,0,0,300,400);
    bitmap.close();
    photo = canvas.toDataURL('image/jpeg', .9);
    save(false); renderPreview(); toast('证件照已添加');
  } catch (error) { toast(error.message || '照片处理失败'); }
  finally { event.target.value = ''; }
}
function registerWebMCP() {
  if (!document.modelContext?.registerTool) return;
  Promise.resolve(document.modelContext.registerTool({
    name: 'generate_tailored_resume', title: '生成一页岗位简历',
    description: '根据岗位描述生成精简版简历，原始素材保持可编辑。',
    inputSchema: { type: 'object', properties: { jobDescription: { type: 'string' } }, required: ['jobDescription'], additionalProperties: false },
    annotations: { readOnlyHint: false, untrustedContentHint: true },
    async execute(input) {
      if (typeof input?.jobDescription !== 'string' || input.jobDescription.trim().length < 20) throw new Error('岗位描述至少20字');
      $('jobDescription').value = input.jobDescription; save();
      await generateTailored(); return { status: 'generated', fitsOnePage: pageFits };
    }
  })).catch(() => {});
}
let jdPreviewUrl = '';
function closeJdReview() {
  $('jdReview').close();
  if (jdPreviewUrl) URL.revokeObjectURL(jdPreviewUrl);
  jdPreviewUrl = ''; $('jdImagePreview').removeAttribute('src');
}
async function recognizeJdScreenshot(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.disabled = true;
  $('jdImageStatus').textContent = '正在识别截图中的中文和英文…';
  try {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('请使用 JPG、PNG 或 WebP 图片');
    if (file.size > 8 * 1024 * 1024) throw new Error('图片不能超过 8 MB，请裁掉不相关区域后重试');
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 3600 / Math.max(bitmap.width,bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(bitmap.width*scale)); canvas.height = Math.max(1,Math.round(bitmap.height*scale));
    const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
    const image = canvas.toDataURL('image/jpeg',.9);
    if (image.length > 3_800_000) throw new Error('图片内容较大，请只截取岗位职责与任职要求区域');
    const response = await fetch('/api/parse-jd', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image})});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '识别失败，请稍后重试');
    $('jdRecognizedText').value = data.text;
    if (jdPreviewUrl) URL.revokeObjectURL(jdPreviewUrl);
    jdPreviewUrl = URL.createObjectURL(file); $('jdImagePreview').src = jdPreviewUrl;
    $('jdReview').showModal();
    $('jdImageStatus').textContent = '已识别 ' + data.lineCount + ' 行文字，请确认后填入 JD。';
  } catch (error) { $('jdImageStatus').textContent = error.message || '图片识别失败'; toast(error.message || '图片识别失败'); }
  finally { event.target.disabled = false; event.target.value = ''; }
}
load(); renderExperienceFields(); renderProjectFields(); renderEducationFields(); renderHonorFields(); renderPreview(); checkApiStatus(); registerWebMCP();
if (!hasSourceMaterial() && !readStored(stateKey + '-startBlank',false)) fillExample();
refreshExampleTools();
$('fillExample').addEventListener('click', fillExample);
$('restoreOriginal').addEventListener('click', restoreOriginal);
bindCollection('experienceFields', () => experiences, 'exp', 'index', 'remove', renderExperienceFields);
bindCollection('projectFields', () => projects, 'project', 'projectIndex', 'removeProject', renderProjectFields);
bindCollection('educationFields', () => educations, 'education', 'educationIndex', 'removeEducation', renderEducationFields);
bindCollection('honorFields', () => honors, 'honor', 'honorIndex', 'removeHonor', renderHonorFields);
fields().forEach(id => $(id).addEventListener('input', () => { save(); renderPreview(); }));
for (const [id, collection, blank, render] of [
  ['addExperience', experiences, {company:'',title:'',period:'',details:''}, renderExperienceFields],
  ['addProject', projects, {name:'',role:'',period:'',details:''}, renderProjectFields],
  ['addEducation', educations, {school:'',major:'',degree:'',period:''}, renderEducationFields],
  ['addHonor', honors, {name:'',issuer:'',date:''}, renderHonorFields]
]) $(id).addEventListener('click', () => { collection.push({...blank}); render(); save(); renderPreview(); });
document.querySelectorAll('.step-tab').forEach(button => button.addEventListener('click', () => switchTab(button.dataset.tab)));
document.querySelectorAll('[data-template]').forEach(button => button.addEventListener('click', () => { template = button.dataset.template; save(false); renderPreview(); }));
document.querySelectorAll('[data-color]').forEach(button => button.addEventListener('click', () => { color = normalizeColor(button.dataset.color); save(false); renderPreview(); }));
$('resumeColor').addEventListener('input', event => { color = normalizeColor(event.target.value); save(false); renderPreview(); });
$('optimizationLevel').addEventListener('change', () => { save(); renderPreview(); });
$('photoInput').addEventListener('change', uploadPhoto);
$('jdImageInput').addEventListener('change', recognizeJdScreenshot);
$('jdReviewClose').addEventListener('click', closeJdReview);
$('jdReviewCancel').addEventListener('click', closeJdReview);
$('jdReview').addEventListener('cancel', event => { event.preventDefault(); closeJdReview(); });
$('jdReviewApply').addEventListener('click', () => {
  const text = $('jdRecognizedText').value.trim();
  if (!text) { toast('识别文字为空，请补充文字或换一张图片'); return; }
  $('jobDescription').value = text; save(); renderPreview(); closeJdReview();
  $('jdImageStatus').textContent = '识别文字已填入 JD，可以继续编辑或生成简历。';
  toast('JD 已填入');
});
$('removePhoto').addEventListener('click', () => { photo = ''; save(false); renderPreview(); });
$('generateBtn').addEventListener('click', () => generateTailored().catch(() => {}));
$('goJob').addEventListener('click', () => { switchTab('job'); document.querySelector('.editor').scrollIntoView({behavior:'smooth'}); });
$('downloadBtn').addEventListener('click', () => { const open = $('downloadMenu').hidden; $('downloadMenu').hidden = !open; $('downloadBtn').setAttribute('aria-expanded',String(open)); });
$('wordBtn').addEventListener('click', downloadWord);
$('printBtn').addEventListener('click', () => {
  closeDownloadMenu(); fitPage();
  if (!pageFits) { toast('当前内容超出一页，请先精简后生成'); return; }
  const oldTitle = document.title;
  document.title = (currentResume.profile.name || '个人') + '-简历';
  window.print();
  document.title = oldTitle;
});
document.addEventListener('click', event => { if (!event.target.closest('.download-wrap')) closeDownloadMenu(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDownloadMenu(); });
$('resetBtn').addEventListener('click', () => {
  if (!confirm('确定清空全部素材、生成结果和照片吗？')) return;
  localStorage.removeItem(stateKey);
  for (const key of ['experiences','projects','educations','honors','photo','draft','template','color','optimizationLevel','exampleMode']) localStorage.removeItem(stateKey + '-' + key);
  localStorage.setItem(stateKey + '-startBlank', 'true');
  location.reload();
});
new ResizeObserver(fitPage).observe($('paperFrame'));
window.addEventListener('beforeprint', fitPage);
