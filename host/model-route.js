import { EnhanceFailure } from './config.js';

const hasId = value => typeof value === 'string' && value.trim().length > 0 && !/\p{Cc}/u.test(value);
const usable = value => hasId(value?.provider) && hasId(value?.model);
const same = (left, right) => left.provider === right.provider && left.model === right.model;

// A rewrite follows the model, not the agent's per-turn sampling controls.
// Pass the same two fields as a fixed model, regardless of how it was selected.
function pair(value) {
  if (usable(value)) return { provider:value.provider, model:value.model };
}

function lookup(scope, key) {
  try { return scope?.get?.(key) ?? scope?.[key]; }
  catch { return undefined; }
}

function sessionChoice(scope, id) {
  if (!hasId(id)) return;
  let session, selection, agent;
  try { session = lookup(scope, 'sessions')?.get?.(id); }
  catch { /* A reattached agent may still know the active selection. */ }
  if (session) {
    try {
      const projections = lookup(scope, 'sessionProjections');
      const view = projections?.getProjections?.(session, ['modelSelection'])
        ?? projections?.snapshot?.(session, ['modelSelection']);
      if (!view?.error) selection = view?.values?.modelSelection;
      if (usable(selection?.next)) return pair(selection.next);
    } catch { /* Older hosts may not expose this projection. */ }
  }
  try {
    agent = lookup(scope, 'agents')?.get?.(id);
    if (agent && (!session || !agent.session || session === agent.session)) {
      const current = agent.model?.current?.();
      if (usable(current)) return pair(current);
    }
  } catch { /* The agent can detach independently of its session. */ }
  if (usable(selection?.lastUsed)) return pair(selection.lastUsed);
  try { return pair(session?.requestHeader?.()?.config); }
  catch { return undefined; }
}

export function resolveRoute(scope, sessionId, config, modelSelection) {
  if (config?.useCustomModel === true) {
    const pin = pair({ provider:config.enhanceProvider, model:config.enhanceModel });
    if (pin) return pin;
  }
  const live = sessionChoice(scope, sessionId);
  // During a switch the visible picker and host can briefly disagree. Never
  // send a draft to another provider to compensate for a race or a failed call.
  if (hasId(sessionId) && modelSelection != null) {
    if (modelSelection.selecting === true) {
      throw new EnhanceFailure('MODEL_SWITCHING', '会话正在切换模型，切换完成后请再点一次优化。');
    }
    const visible = pair(modelSelection);
    if (!visible || visible.provider.length > 256 || visible.model.length > 1024) {
      throw new EnhanceFailure('BAD_REQUEST', '无法识别输入框中的模型，请重新选择。');
    }
    if (live && !same(visible, live)) {
      throw new EnhanceFailure('MODEL_CHANGED', '会话模型已变化，草稿未发送。请确认输入框中的模型后重试。');
    }
    // The UI can retain an open session before its agent is attached on the host.
    return live ?? visible;
  }
  if (live) return live;
  return pair(lookup(scope, 'agentDefaultModel')?.currentSelection?.());
}
