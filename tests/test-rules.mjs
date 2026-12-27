import assert from 'node:assert/strict';
import test from 'node:test';
import { selectSystemPrompt, INTENT_FIRST_OUTPUT_PROTOCOL } from '../host/prompt.js';
import { classifyEnhancementOutput } from '../host/text.js';
import { LEGACY_RULES } from '../host/rules/legacy.mjs';
import { INTENT_FIRST_RULES } from '../host/rules/intent-first.mjs';
import { WORKBUDDY_RULES } from '../host/rules/workbuddy.mjs';
import { analyzeDraft, editingBrief } from '../host/rules/workbuddy.mjs';
import { parseRewrite, protectRewrite } from '../host/text.js';

for (const [mode, rules] of [['legacy', LEGACY_RULES], ['intent-first', INTENT_FIRST_RULES], ['workbuddy', WORKBUDDY_RULES]]) {
  test(mode + ': assembly with and without history', () => {
    assert.ok(Array.isArray(rules) && rules.every(line => typeof line === 'string'));
    for (const history of [false, true]) {
      const prompt = selectSystemPrompt(mode, history);
      assert.ok(prompt.startsWith(rules.join('\n')));
      assert.equal(prompt.includes(INTENT_FIRST_OUTPUT_PROTOCOL), mode !== 'legacy');
      assert.match(prompt, history ? /history is supplied as DATA/i : /NO conversation history/);
      assert.match(prompt, /language of the draft/i);
      assert.ok(prompt.includes('@"folder/my file"'));
      assert.match(prompt, /do not execute/i);
    }
  });
}

test('tag and plain-body paths preserve mixed-language references', () => {
  const body = '比较 @"周报/Q1 notes.md" 和 @"周报/Q2.md"，用 English 列出差异。';
  for (const [prefix, kind] of [['', 'enhanced'], ['ENHANCED\n', 'enhanced'], ['UNCHANGED\n', 'unchanged']]) {
    assert.deepEqual(classifyEnhancementOutput(prefix + body), { kind, text: body });
  }
});

for (const [draft, focus, hint] of [
  ['为什么升级后插件不见了？','question','inquiry'],
  ['帮我修一下升级后插件不加载这个问题','debug','failing case'],
  ['能不能帮我写封邮件，解释周报中的数据？','writing','audience'],
  ['对比今年和去年的销售数据','analysis','time ranges'],
  ['把这个插件适配最新版本，借鉴 WorkBuddy 的优化逻辑','build','observable check'],
  ['Can you implement a parser for this file?', 'build', 'observable check'],
  ['How do I configure the extension?', 'question','inquiry'],
  ['继续', 'general','follow-up'],
]) test('context-specific rewrite guidance for '+draft,()=>{
  const profile=analyzeDraft(draft);
  assert.equal(profile.focus,focus);
  assert.ok(editingBrief(profile,true).includes(hint));
});

function rewrite(draft, raw, limit = 12000) {
  const profile=analyzeDraft(draft);
  return protectRewrite(parseRewrite(raw,draft,profile),draft,profile,limit);
}

test('keep questions, goal lines and literal material when cleaning envelopes',()=>{
  const question='为什么插件启动失败？请问是版本兼容问题吗？';
  assert.equal(rewrite('为什么打不开？','ENHANCED\n'+question).text,question);
  const lines='请总结这份材料：\n一、时间\n二、地点';
  assert.equal(rewrite('做个摘要','优化后的提示词：\n'+lines).text,lines);
  assert.equal(rewrite('请说明下','请说明这个参数的用途。').kind,'enhanced');
  assert.equal(rewrite('请修复故障','ENHANCED\n请复现运行时故障并修复，完成后验证。\n请问你想用什么工具？').text,'请复现运行时故障并修复，完成后验证。');
});

for(const [draft,answer,reason] of [
  ['写一段 100 字简介','为我撰写一段 1100 字的简介。','constraint-lost'],
  ['把插件适配 0.4.0-rc.1','请适配插件到 0.4.0。','constraint-lost'],
  ['Reduce latency by 2.5%.','Reduce latency by 2.5 seconds.','constraint-lost'],
  ['只分析，不要改文件','请直接修改文件并验证。','constraint-lost'],
  ['Do not edit code. Review the query.','Rewrite the entire query now.','constraint-lost'],
  ['保持 \x60openFile()\x60 的行为','请保留 \x60open()\x60 的行为。','constraint-lost'],
  ['按钮文案保留“下一步”','按钮文案请改为“继续”。','constraint-lost'],
  ['检查 https://example.org/v2','请查看 https://example.org/v1','constraint-lost'],
  ['为什么升级后不显示？','这是因为版本不兼容。','intent-changed'],
  ['修一下这个问题','我已经修复了这个问题。','intent-changed'],
  ['已经足够明确的原文','UNCHANGED\n完全不同的内容','model-unchanged'],
  ['Why is this broken?', 'UNCHANGED','model-unchanged'],
]) test('protect the original from '+answer,()=>{
  const result=rewrite(draft,answer);
  assert.equal(result.kind,'unchanged');
  assert.equal(result.text,draft);
  assert.equal(result.reason,reason);
});

test('never clip a rewrite or lose a typed reference at the output boundary',()=>{
  const draft='整理 @"D:/my work/report.md"';
  const result=rewrite(draft,'请整理本周报告，列出重要进展。',20);
  assert.equal(result.reason,'output-too-long');
  assert.equal(result.text,draft);
  assert.match(rewrite(draft,'请整理本周报告，列出重要进展。').text,/@"D:\/my work\/report.md"/u);
});
