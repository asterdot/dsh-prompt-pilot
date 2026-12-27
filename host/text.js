// Text shaping for the enhancement pipeline: token estimation, message text
// extraction, output normalization and classification, question handling and
// typed-reference preservation.

import { analyzeDraft } from './rules/workbuddy.mjs';

/** CJK blocks checked numerically; estimateTokens runs per character. */
const CJK_RANGES = Object.freeze([
  [0x2e80, 0x9fff], // CJK radicals through unified ideographs
  [0xf900, 0xfaff], // compatibility ideographs
  [0xac00, 0xd7af], // Hangul syllables
  [0x3040, 0x30ff], // Hiragana and Katakana
]);

function isCjkCodePoint(code) {
  for (const range of CJK_RANGES) {
    if (code >= range[0] && code <= range[1]) return true;
  }
  return false;
}

/** Rough token estimate: one token per CJK character, one per 4 other chars. */
export function estimateTokens(text) {
  let cjk = 0;
  let other = 0;
  for (const character of String(text ?? '')) {
    if (isCjkCodePoint(character.codePointAt(0))) cjk += 1;
    else other += 1;
  }
  return cjk + Math.ceil(other / 4);
}

/**
 * Join the plain-text blocks of one message. Tool calls, tool results, reasoning
 * and attachments are skipped: they are the bulk of a transcript and contribute
 * nothing a rewrite should echo.
 */
export function messageText(message) {
  const content = message?.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const part of content) {
    if (part?.type === 'text' && typeof part.text === 'string') parts.push(part.text);
  }
  return parts.join('\n');
}

/** Editor placeholders that must never leak into a prompt. */
const REFERENCE_PLACEHOLDER_RE = /[\uE100-\uE11D\uFFFC]/gu;

export function stripReferencePlaceholders(text) {
  return String(text ?? '').replace(REFERENCE_PLACEHOLDER_RE, '');
}

/** References the user typed as @"..." must survive into the rewrite. */
const TYPED_REFERENCE_RE = /@"[^"\n]+"/gu;

export function preserveTypedFileReferences(draft, text) {
  if (typeof draft !== 'string' || typeof text !== 'string' || text.length === 0) return text;
  const missing = [];
  for (const match of draft.matchAll(TYPED_REFERENCE_RE)) {
    const reference = match[0];
    if (!text.includes(reference) && !missing.includes(reference)) missing.push(reference);
  }
  if (missing.length === 0) return text;
  return text + '\n\n' + missing.join('\n');
}

/** A leading "Enhanced prompt:"-style guide line the model must not add. */
const GUIDE_LINE_RE = /^(?:增强版|增强结果|优化版|(?:优化|改写|增强)后的提示词|enhanced prompt|enhanced version|rewritten prompt)\s*[:：]\s*/iu;

/**
 * Normalize model output: LF line endings, no wrapping fence, no guide line,
 * capped length.
 */
export function normalizeOutput(raw, maxChars) {
  let text = String(raw ?? '').replace(/\r\n?/g, '\n').trim();
  const fence = /^\x60\x60\x60[^\n]*\n/u.exec(text);
  if (fence !== null && text.endsWith('\x60\x60\x60')) text = text.slice(fence[0].length, -3).trim();
  // A short first line ending in a colon can carry the entire user goal.
  text = text.replace(GUIDE_LINE_RE, '');
  if (text.length > maxChars) text = text.slice(0, maxChars).trimEnd();
  return text;
}

const RESULT_TAG_RE = /^\s*(?:\*\*|__|\x60)?(ENHANCED|UNCHANGED|CLARIFY)(?:\*\*|__|\x60)?\s*[:：]?\s*$/iu;

/**
 * Split a tagged model answer into its kind and body. Rule sets that ship an
 * output contract answer with a leading ENHANCED/UNCHANGED tag; the legacy
 * playbook answers without one and falls through as 'enhanced'.
 */
export function classifyEnhancementOutput(raw) {
  const text = String(raw ?? '').replace(/\r\n?/g, '\n').trim();
  const newline = text.indexOf('\n');
  const head = (newline === -1 ? text : text.slice(0, newline)).trim();
  const match = RESULT_TAG_RE.exec(head);
  if (match === null) return { kind: 'enhanced', text };
  const kind = match[1].toLowerCase();
  const rest = (newline === -1 ? '' : text.slice(newline + 1)).trim();
  return { kind, text: rest };
}

const QUESTION_START_RE = /^(?:请(?:你)?(?:先)?(?:告诉|回答|说明|确认|提供)|请问|你能|你可|能否|可否|是否|为什么|怎么|怎样|什么是|哪一|哪些|what\b|how\b|why\b|which\b|who\b|could you|can you|do you|does the|should (?:i|we)|would you)/iu;

/** Does this text read like a question to the user instead of a prompt? */
export function looksLikeQuestion(text) {
  const value = String(text ?? '').trim();
  if (value.length === 0) return false;
  if (/\?|？/u.test(value)) {
    const marks = (value.match(/[?？]/gu) ?? []).length;
    const sentences = value.split(/[.!?。！？\n]/u).filter((part) => part.trim().length > 0).length;
    if (marks >= 2 || sentences <= 2) return true;
  }
  return QUESTION_START_RE.test(value);
}

/**
 * Drop question sentences from an otherwise usable rewrite. Returns '' when
 * nothing usable remains.
 */
export function salvageRewrite(text) {
  const value = String(text ?? '').trim();
  if (value.length === 0) return '';
  const sentences = value.match(/[^.!?。！？\n]+(?:[.!?。！？]+|$)/gu) ?? [];
  const kept = sentences.filter((sentence) => !looksLikeQuestion(sentence)).join('').trim();
  if (kept.length < 16 || looksLikeQuestion(kept)) return '';
  return kept;
}

// Distinguish a question *in* the prompt from the editor asking for more
// material. Do not split file paths, URLs or decimal numbers into sentences.
const FOLLOW_UP = /^(?:为了(?:更好|进一步)(?:地)?(?:帮|了解|澄清)|请(?:你)?(?:先|再)?(?:提供(?:更多|具体|以下|一下)|告诉我你|补充(?:更多|具体|以下|一下)|确认一下)|(?:您|你)(?:能否|可以|希望|想要|指的是|需要我)|还需要(?:我|您|你)|(?:please (?:provide more|clarify your|specify your|share more)|(?:can|could|would) you (?:please )?(?:clarify|tell me|share|provide)|what (?:do you|should i)|which .{0,40}do you|do you (?:want|mean)|should i)\b)/iu;

export function parseRewrite(raw, draft, profile) {
  const envelope = normalizeOutput(raw, Infinity)
    .replace(/^((?:\*\*|__)?(?:ENHANCED|UNCHANGED|CLARIFY)(?:\*\*|__)?)[ \t]*[:：][ \t]*(?=\S)/iu, '$1\n');
  const outcome = classifyEnhancementOutput(envelope);
  if (outcome.kind === 'unchanged') return { kind: 'unchanged', text: draft, reason: 'model-unchanged' };
  if (outcome.kind === 'clarify') return outcome;
  const text = draft.includes('\x60\x60\x60') ? outcome.text.trim() : normalizeOutput(outcome.text, Infinity);
  const isFollowUp = line => FOLLOW_UP.test(line.trim()) && !FOLLOW_UP.test(draft.trim());
  if (isFollowUp(text)) return { kind: 'clarify', text };
  const parts = text.split(/(?<=[。！!？?])\s*|\n+/u);
  const last = parts.at(-1);
  if (parts.length > 1 && /[?？]$/u.test(last) && (isFollowUp(last) || (!profile.question && /^请问/u.test(last)))) {
    const kept = text.slice(0, text.lastIndexOf(last)).trimEnd();
    if (kept) return { kind: 'enhanced', text: kept, reason: 'question-trimmed' };
  }
  if (!profile.question && /[?？]$/u.test(text) && looksLikeQuestion(text) && !/[?？]/u.test(draft)) {
    return { kind: 'clarify', text };
  }
  return { ...outcome, text };
}

// Refuse a lossy rewrite instead of writing a clipped command or silently
// dropping a literal constraint. Compare complete quantities (5 ≠ 15).
const LITERALS = /\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]+\x60|“[^”\n]+”|https?:\/\/[^\s<>"'，。；！？、）)]+|(?:[a-z]:[\\/]|\.{1,2}\/)[^\s"'，。；！？、）)]+/giu;
const QUANTITIES = /(?<![\da-z_.])(?:\d+(?:\.\d+)?\s*(?:%|％|[kmgt]i?b\b|px\b|ms\b|秒|分钟|小时|天|字|页|次|条|份|行|个|元|words?\b|minutes?\b|days?\b|pages?\b)|v?\d+(?:\.\d+){1,3}(?:-[a-z]+\.\d+)?)(?![\da-z_]|\.\d)/giu;
const quantities = text => (text.match(QUANTITIES) ?? []).map(value => value.replace(/\s+/gu, '').toLowerCase());
const NO_ACTION = /(?:不要|禁止|不许|不得|别改|别动|无需|暂不|先不|请勿|不做|不(?:可|能)?(?:修改|改|删|写|动|提交|运行|执行))|\b(?:no|not|never|without|don't|avoid)\b/iu;
const ANSWER = /^(?:当然可以|好的[，,！!。]|我(?:会|将|已经|已为你)|已(?:完成|成功|帮你|修复)|以下是(?:答案|解决方案)|(?:sure|certainly)[,!]|i(?:'ll| will| have|’ve| am going to)\b|here(?:'s| is) (?:the answer|how))/iu;

export function protectRewrite(outcome, draft, profile, maxChars) {
  const keep = reason => ({ kind: 'unchanged', text: draft, reason });
  if (outcome.kind !== 'enhanced') return keep(outcome.reason ?? 'model-unchanged');
  const text = preserveTypedFileReferences(draft, stripReferencePlaceholders(outcome.text));
  if (!text.trim()) return keep('model-unchanged');
  if (text.length > maxChars) return keep('output-too-long');
  if ((ANSWER.test(text) && !ANSWER.test(draft))
    || (profile.question && !analyzeDraft(text).question && !/请(?:解释|说明|分析|比较|对比|介绍|判断)|\b(?:explain|describe|compare|clarify|identify)\b/iu.test(text))) {
    return keep('intent-changed');
  }
  const literals = (draft.replace(TYPED_REFERENCE_RE, '').match(LITERALS) ?? []);
  const proposed = new Set(quantities(text));
  if (literals.some(value => !text.includes(value)) || quantities(draft).some(value => !proposed.has(value))
    || (profile.readOnly && !analyzeDraft(text).readOnly) || (NO_ACTION.test(draft) && !NO_ACTION.test(text))) {
    return keep('constraint-lost');
  }
  if (text.replace(/[\p{P}\p{S}\s]/gu, '') === draft.replace(/[\p{P}\p{S}\s]/gu, '')) return keep('punctuation-only');
  return { ...outcome, text, reason: outcome.reason ?? 'rewrite' };
}
