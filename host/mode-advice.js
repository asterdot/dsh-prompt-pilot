// Mode advice: the first-message directive sent to the model, and the parsing
// and strengthening of the MODE_ADVICE line it answers with. Everything here is
// advisory — the plugin never switches a mode by itself.

/** The rewrite-only preamble used when no mode advice is wanted. */
export const REWRITE_ONLY_DIRECTIVE = 'Rewrite the draft for the user to review before sending; do not start the task. Unless explicitly asked in the original draft, do not add a requirement or promise to report skill usage after completion, and do not invent skill names.';

/** The first-message preamble that additionally asks for one MODE_ADVICE line. */
export const MODE_ADVICE_DIRECTIVE = [
  'For this first message only, put one line BEFORE the rewrite (including UNCHANGED): MODE_ADVICE <id> | <reason in the draft language, up to 120 characters>. Do not put the advice in the draft.',
  'Consider the whole task. Use chat for discussion, questions or web research without local files or commands. Use standard for routine code and file work, ptc for batches of tool use, aggregation or staged project handover, minimal only for intentionally testing basic agent behavior, and cordis for creating DSH plugins or customizing DSH itself.',
  'Give a concrete reason. A handover can require reconciling documents with the workspace, dependencies, unfinished work and validation. These are considerations for mode selection only; never add them as new requirements.',
].join('\n');

const aliases = { ops: 'ptc', extreme: 'minimal', creative: 'cordis' };

/** Split a leading MODE_ADVICE line off the model answer. */
export function splitModeAdvice(raw) {
  const lines = String(raw ?? '').trimStart().split(/\r?\n/u);
  const header = (line) => line.trimStart().replace(/^(\*\*|__|\x60)(MODE_ADVICE)\1/iu, '$2');
  const tagged = /^MODE_ADVICE(?:\s|[:：]|$)/iu;
  if (!tagged.test(header(lines[0]))) return { text: raw };
  const result = /^MODE_ADVICE(?:[\t ]*[:：][\t ]*|[\t ]+)(standard|chat|ptc|minimal|cordis|ops|extreme|creative)[\t ]*[|｜][\t ]*(.+)$/iu.exec(header(lines.shift()));
  const text = lines.filter((line) => !tagged.test(header(line))).join('\n');
  const reason = result?.[2].trim();
  if (!reason || reason.length > 120 || /[\p{Cc}\p{Cf}]/u.test(reason)) return { text };
  const id = result[1].toLowerCase();
  return { text, advice: { mode: aliases[id] ?? id, reason } };
}

/** Does this draft describe taking over or continuing an existing project? */
export function isProjectHandoverWork(text) {
  const value = String(text ?? '').normalize('NFKC');
  const handover = /交接|接手|续作|继续推进|承接|handover|take over|continue (?:the )?project|onboarding/iu.test(value);
  const scope = /项目|代码库|仓库|工作区|待办|依赖|里程碑|交付|验证|后续|文档|资料|project|codebase|repository|workspace|todo|dependency|milestone|follow-?up|validate/iu.test(value);
  return handover && scope;
}

/**
 * A handover task must not get a casual "standard" suggestion: replace it with
 * ptc, whose staged orchestration matches onboarding work.
 */
export function strengthenHandoverAdvice(text, advice) {
  if (!isProjectHandoverWork(text) || (advice && advice.mode !== 'standard')) return advice;
  return {
    mode: 'ptc',
    reason: /\p{Script=Han}/u.test(text)
      ? '交接需核对资料与工作区，分阶段推进、验证并跟进依赖，适合工具编排。'
      : 'The handover needs staged inspection, execution, validation, and dependency follow-up, so coordinated tool orchestration fits.',
  };
}
