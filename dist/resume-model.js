export const LIMITS = Object.freeze({ details: 220, detailsTotal: 800, summary: 100, experiences: 2, projects: 2, educations: 2, honors: 3, skills: 6 });
export const TEMPLATES = ['classic', 'modern', 'business', 'minimal', 'academic', 'ats'];
export const normalizeColor = color => /^#[0-9a-f]{6}$/i.test(color || '') ? color.toLowerCase() : '#1b4332';
export const countChars = value => Array.from(String(value || '')).length;
export const clip = (value, limit) => {
  const chars = Array.from(String(value || '').trim());
  return chars.length <= limit ? chars.join('') : chars.slice(0, Math.max(0, limit - 1)).join('') + '…';
};
export function compactDetails(value, limit = LIMITS.details) {
  const lines = String(value || '').trim().split(/\n+/).filter(Boolean);
  // Keep complete statements whenever possible; never add actions or measurements.
  const sentences = [...new Set((lines.length > 1 ? lines : String(value || '').match(/[^。！？!?]+[。！？!?]?/gu) || []).map(item => item.trim()))];
  const chosen = [];
  for (const sentence of sentences) {
    if (chosen.length === 3) break;
    const next = [...chosen, sentence.trim()].join('\n');
    if (countChars(next) <= limit) chosen.push(sentence.trim());
  }
  // Do not cut a sentence in half; overlong raw material can be rewritten by AI.
  return chosen.length ? chosen.join('\n') : (sentences[0] || '').trim();
}
const filled = value => value && typeof value === 'object' && Object.values(value).some(item => typeof item === 'string' && item.trim());
const termsFor = jd => [...new Set((String(jd || '').toLowerCase().match(/[a-z][a-z0-9+#.]*/g) || []).concat(
  ['产品', '数据', '分析', '运营', '设计', '销售', '客户', '研发', '项目', '用户', '管理', '教育', '财务', 'sql', 'saas', 'python', '开发', '营销'].filter(term => String(jd || '').toLowerCase().includes(term))
))];
function rank(items, jd) {
  const terms = termsFor(jd);
  return (Array.isArray(items) ? items : []).map((item, sourceIndex) => ({ ...item, sourceIndex }))
    .filter(filled).sort((a, b) => {
      const score = item => terms.reduce((n, term) => n + (JSON.stringify(item).toLowerCase().includes(term) ? 1 : 0), 0);
      return score(b) - score(a) || a.sourceIndex - b.sourceIndex;
    });
}
function selectEntries(source, draftEntries, jd, max, keys) {
  let entries = rank(source, jd).slice(0, max);
  if (Array.isArray(draftEntries)) {
    const seen = new Set();
    const proposed = draftEntries.filter(entry => Number.isInteger(entry?.sourceIndex) && filled(source?.[entry.sourceIndex]) && !seen.has(entry.sourceIndex) && seen.add(entry.sourceIndex));
    if (proposed.length) entries = proposed.slice(0, max).map(entry => ({ ...source[entry.sourceIndex], sourceIndex: entry.sourceIndex, details: typeof entry.details === 'string' ? entry.details : source[entry.sourceIndex].details }));
  }
  return entries.map(item => Object.fromEntries([...keys.map(key => [key, key === 'details' ? compactDetails(item[key]) : String(item[key] || '').trim()]), ['sourceIndex', item.sourceIndex]]));
}
export function buildOnePage(source, draft = null) {
  const raw = source?.profile || {};
  const profile = {};
  for (const key of ['name', 'role', 'phone', 'email', 'city', 'birthDate', 'workYears', 'politicalStatus']) profile[key] = String(raw[key] || '').trim();
  profile.summary = compactDetails(draft?.summary ?? raw.summary, LIMITS.summary).replace(/\n/g, '');
  const allSkills = [...new Set(String(raw.skills || '').split(/[、,，;；\n]/).map(item => item.trim()).filter(Boolean))];
  const allowed = new Map(allSkills.map(item => [item.toLowerCase(), item]));
  const evidenceSources = { 'profile.skills':String(raw.skills || ''), 'profile.summary':String(raw.summary || '') };
  for (const kind of ['experiences','projects']) (source[kind] || []).forEach((item,index) => { evidenceSources[kind + ':' + index] = String(item.details || ''); });
  const backed = new Map((Array.isArray(draft?.skillEvidence) ? draft.skillEvidence : []).filter(item =>
    typeof item.skill === 'string' && typeof item.quote === 'string' && item.quote.trim().length >= 2 && evidenceSources[item.source]?.includes(item.quote.trim())
  ).map(item => [item.skill.toLowerCase(), item.skill]));
  const ordered = (Array.isArray(draft?.skills) ? draft.skills : []).map(item => backed.get(String(item).toLowerCase()) || allowed.get(String(item).toLowerCase())).filter(Boolean);
  profile.skills = [...new Set(Array.isArray(draft?.skills) ? ordered : allSkills)].slice(0, LIMITS.skills).map(item => clip(item, 16)).join('、');
  const experiences = selectEntries(source.experiences, draft?.experiences, source.jobDescription, LIMITS.experiences, ['company', 'title', 'period', 'details']);
  const projects = selectEntries(source.projects, draft?.projects, source.jobDescription, LIMITS.projects, ['name', 'role', 'period', 'details']);
  const educations = (source.educations || []).filter(filled).slice(0, LIMITS.educations).map(item => ({ school: clip(item.school, 30), degree: clip(item.degree, 10), major: clip(item.major, 24), period: clip(item.period, 26) }));
  const honors = (source.honors || []).filter(filled).slice(0, LIMITS.honors).map(item => ({ name: clip(item.name, 42), issuer: clip(item.issuer, 24), date: clip(item.date, 16) }));
  const omitted = Math.max(0, (source.experiences || []).filter(filled).length - experiences.length) + Math.max(0, (source.projects || []).filter(filled).length - projects.length) + Math.max(0, (source.educations || []).filter(filled).length - educations.length) + Math.max(0, (source.honors || []).filter(filled).length - honors.length);
  const compressed = [...(source.experiences || []), ...(source.projects || [])].some(item => countChars(item.details) > LIMITS.details) || countChars(raw.summary) > LIMITS.summary || allSkills.length > LIMITS.skills;
  const photo = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(source.photo || '') && source.photo.length < 1_500_000 ? source.photo : '';
  return { profile, experiences, projects, educations, honors, photo, template: TEMPLATES.includes(source.template) ? source.template : 'classic', color: normalizeColor(source.color), meta: { omitted, compressed, generated: Boolean(draft) } };
}
