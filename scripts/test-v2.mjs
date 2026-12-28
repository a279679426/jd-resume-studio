import assert from 'node:assert/strict';
import { generateResumeV2 } from './generate-resume-v2.mjs';
import { buildOnePage, compactDetails, countChars } from '../dist/resume-model.js';

const source = { profile:{summary:'产品需求分析与规划',skills:''}, jobDescription:'岗位职责：客户需求分析、产品规划与研发交付。', experiences:[{company:'不可改公司',title:'不可改岗位',period:'2023—至今',details:'访谈客户并梳理需求，制定产品规划，协同研发交付。'}], projects:[], educations:[], honors:[], optimizationLevel:'professional' };
const draft = { summary:'以客户访谈与需求梳理支撑产品规划，协同研发推进功能交付。', experiences:[{sourceIndex:0,details:'需求分析：通过客户访谈梳理业务诉求，为产品需求提供明确依据。\n产品交付：围绕已制定的产品规划，与研发协作推进功能交付。'}], projects:[], skills:['客户需求分析'], skillEvidence:[{skill:'客户需求分析',source:'experiences:0',quote:'访谈客户'}], focus:['需求分析'], gaps:[], reviewChanges:['重组价值点表达'] };
let calls = 0;
const result = await generateResumeV2(source, async body => {
  calls++;
  assert.equal(body.response_format.type,'json_object');
  const payload = calls === 1 ? {requirements:[{keyword:'需求分析',priority:'core',jdQuote:'客户需求分析',status:'direct',evidence:[{source:'experiences:0',quote:'访谈客户'}]}]} : draft;
  return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(payload)}}]};
}, 'test-model');
assert.equal(calls,3);
assert.equal(result.version,'v2');
assert.equal(result.jdAnalysis.length,1);
assert.equal(result.reviewChanges.length,1);
const safe = buildOnePage(source,result);
for (const key of ['company','title','period']) assert.equal(safe.experiences[0][key],source.experiences[0][key]);
assert.equal(safe.profile.skills,'客户需求分析');
const three = ['需求分析：保留第一条完整要点。','版本交付：保留第二条完整要点。','业务成果：保留第三条完整要点。'].join('\n');
assert.equal(compactDetails(three),three);
assert.ok(countChars(three) <= 220);
assert.ok(!compactDetails('这是超过预算但必须保留完整句子的原始内容。',8).includes('…'));
console.log('V2 三阶段调用、价值点保留、能力证据、固定字段与无硬截断测试通过');
