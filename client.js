// Prompt Pilot v2 — browser half.
//
// A complete rewrite of the composer seat, the settings page and the keyboard
// binding layer. The seat enhances the draft in place with the session model,
// offers undo, and — on the first message of a conversation — shows mode and
// skill suggestions produced by the host. Nothing is ever sent automatically.

window.__ModuleLoader__.load({
  id: 'dsh-prompt-pilot',
  factory(require) {
    const react = require('react');
    const h = react.createElement;
    const { useCallback, useEffect, useRef, useState } = react;

    // ======================================================================
    // Icons
    // ======================================================================

    const Icon = ({ size = 16, children, ...rest }) =>
      h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        ...rest,
      }, children);

    /** Centered pen nib, with a short writing line. */
    const PilotIcon = (props) => h(Icon, props,
      h('path', { d: 'M7 3h10l2 6-7 9-7-9zM12 10v8M5 21h14' }),
      h('circle', { cx:12, cy:8.5, r:1.5 }),
    );

    /** Undo: an arrow curling back left. */
    const UndoIcon = (props) => h(Icon, props,
      h('path', { d: 'M8 4 3 9l5 5M3 9h12.5a5.5 5.5 0 0 1 0 11H9' }),
    );

    /** Retry: a circular arrow, drawn clockwise. */
    const RetryIcon = (props) => h(Icon, props,
      h('path', { d: 'M20.5 12 a8.5 8.5 0 1 1 -2.6 -6.1' }),
      h('path', { d: 'M20.5 3.5 v4.6 h-4.6' }),
    );

    /** Copy: two offset rounded rectangles. */
    const CopyIcon = (props) => h(Icon, props,
      h('rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }),
      h('path', { d: 'M5 15 H4 a2 2 0 0 1 -2 -2 V4 a2 2 0 0 1 2 -2 h9 a2 2 0 0 1 2 2 v1' }),
    );

    // ======================================================================
    // Styles
    // ======================================================================

    // Palette rides the host's design tokens with muted fallbacks, so the seat
    // matches light and dark themes without shipping its own theme logic.
        const CSS = [
      // ---- tokens -------------------------------------------------------
      '.dsh-pp-scope{--pp-text:var(--dsw-alias-label-primary,#1f2329);--pp-text2:var(--dsw-alias-label-secondary,#5d6672);--pp-border:var(--dsw-alias-border-l1,rgba(127,127,127,.2));--pp-border2:var(--dsw-alias-border-l2,rgba(127,127,127,.32));--pp-fill:var(--dsw-alias-fill-secondary,rgba(127,127,127,.1));--pp-fill2:var(--dsw-alias-fill-tertiary,rgba(127,127,127,.18));--pp-bg:var(--dsw-alias-bg-overlay,#fff);--pp-bg2:var(--dsw-alias-bg-base,#f6f7f9);--pp-brand:var(--dsw-alias-brand-primary,#4176e6);--pp-brand-soft:rgba(65,118,230,.14);--pp-danger:var(--dsw-alias-state-error-primary,#d5484d);--pp-ok:var(--dsw-alias-state-success-primary,#2f9e6d);--pp-r:8px;--pp-r2:6px}',
      '@media (prefers-color-scheme:dark){.dsh-pp-scope{--pp-text:var(--dsw-alias-label-primary,#e8eaee);--pp-text2:var(--dsw-alias-label-secondary,#a0a8b4);--pp-border:var(--dsw-alias-border-l1,rgba(255,255,255,.14));--pp-border2:var(--dsw-alias-border-l2,rgba(255,255,255,.24));--pp-fill:var(--dsw-alias-fill-secondary,rgba(255,255,255,.08));--pp-fill2:var(--dsw-alias-fill-tertiary,rgba(255,255,255,.16));--pp-bg:var(--dsw-alias-bg-overlay,#1e2126);--pp-bg2:var(--dsw-alias-bg-base,#16181c);--pp-brand-soft:rgba(65,118,230,.22)}}',
      '.dsh-pp-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',

      // ---- composer seat ------------------------------------------------
      '.dsh-pp_root{position:relative;display:inline-flex;align-items:center;gap:6px;margin-left:2px;max-width:100%;min-width:0;font-size:12px;color:var(--pp-text)}',
      '.dsh-pp_button{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:0 0 auto;height:28px;padding:0 9px 0 7px;border:1px solid transparent;border-radius:var(--pp-r);background:transparent;color:var(--pp-text2);font:inherit;cursor:pointer;transition:background-color .15s ease,color .15s ease,border-color .15s ease,transform .1s ease}',
      '.dsh-pp_button:hover{background:var(--pp-fill);color:var(--pp-text)}',
      '.dsh-pp_button:active{transform:scale(.97)}',
      '.dsh-pp_button:focus-visible,.dsh-pp_skillCopy:focus-visible,.dsh-pp_copyBtn:focus-visible,.dsh-pp_panelClose:focus-visible,.dsh-pp-btn:focus-visible{outline:2px solid var(--pp-brand);outline-offset:1px}',
      '.dsh-pp_button[data-state="undo"]{color:var(--pp-brand)}',
      '.dsh-pp_button[data-state="error"]{color:var(--pp-danger)}',
      '.dsh-pp_button[data-busy="true"]{background:var(--dsw-alias-brand-primary,#315fca);color:#fff;border-color:transparent;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}',
      '.dsh-pp_button[data-context="true"]::after{content:"";position:absolute;top:2px;right:2px;width:5px;height:5px;border-radius:50%;background:var(--pp-brand);pointer-events:none}',
      '.dsh-pp_root .dsh-pp_plane{display:grid;place-items:center;flex:none;width:16px;height:16px;line-height:0;margin:0;padding:0}',
      '.dsh-pp_skillCopy{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 7px;border:1px solid transparent;border-radius:var(--pp-r2);background:transparent;color:var(--pp-brand);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;transition:background-color .15s ease}',
      '.dsh-pp_skillCopy:hover{background:var(--pp-fill)}',

      // ---- composer floating panel --------------------------------------
      '.dsh-pp_details{display:inline-flex;flex:none;align-items:center}',
      '.dsh-pp_statusFrame{color-scheme:light dark;position:absolute;bottom:calc(100% + 10px);right:0;z-index:40;box-sizing:border-box;width:min(320px,calc(100vw - 24px));max-height:min(60vh,420px);overflow:auto;display:flex;flex-direction:column;gap:8px;padding:10px 30px 10px 12px;border:1px solid var(--pp-border2);border-radius:10px;background:var(--pp-bg);color:var(--pp-text);box-shadow:0 10px 30px rgba(0,0,0,.16),0 2px 6px rgba(0,0,0,.08);font-size:12px;line-height:1.55}',
      '.dsh-pp_statusFrame[popover]{position:fixed;inset:auto;margin:0;white-space:normal;overflow-wrap:anywhere}',
      '.dsh-pp_statusFrame[popover]:not(:popover-open){display:none}',
      '.dsh-pp_statusFrame[data-tone="error"]{border-color:var(--pp-danger)}',
      '.dsh-pp_panelClose{position:absolute;top:6px;right:6px;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:var(--pp-r2);background:transparent;color:var(--pp-text2);font-size:15px;line-height:1;cursor:pointer}',
      '.dsh-pp_panelClose:hover{background:var(--pp-fill);color:var(--pp-text)}',
      '.dsh-pp_notice{display:block;overflow-wrap:anywhere}',
      '.dsh-pp_notice[data-tone="error"]{color:var(--pp-danger)}',
      '.dsh-pp_modeLine,.dsh-pp_skillLine{display:flex;align-items:baseline;gap:6px;min-width:0}',
      '.dsh-pp_modeName{font-weight:600;white-space:nowrap}',
      '.dsh-pp_modeReason,.dsh-pp_skillNames{min-width:0;overflow-wrap:anywhere;color:var(--pp-text2)}',
      '.dsh-pp_skillBox{display:grid;gap:4px;border-top:1px solid var(--pp-border);padding-top:8px}',
      '.dsh-pp_skillLine{align-items:flex-start}',
      '.dsh-pp_skillTier{flex:0 0 auto;font-size:11px;font-weight:600;color:var(--pp-text2)}',
      '.dsh-pp_skillNames{white-space:normal}',
      '.dsh-pp_skillHead{display:flex;align-items:center;gap:6px}',
      '.dsh-pp_copyBtn{margin-left:auto;display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 6px;border:1px solid transparent;border-radius:var(--pp-r2);background:transparent;color:var(--pp-brand);font:inherit;font-size:11px;cursor:pointer}',
      '.dsh-pp_copyBtn:hover{background:var(--pp-fill)}',

      // ---- settings page ------------------------------------------------
      '.dsh-pp-settings{container-type:inline-size;display:flex;flex-direction:column;gap:14px;width:min(100%,720px);color:var(--pp-text);font-size:13px;line-height:1.5}',
      '.dsh-pp-settingsHead{display:flex;align-items:flex-start;gap:10px;flex-wrap:wrap}',
      '.dsh-pp-brandIcon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:var(--pp-r2);background:var(--pp-brand-soft);color:var(--pp-brand)}',
      '.dsh-pp-settingsIntro{flex:1 1 240px;min-width:0;margin:0;color:var(--pp-text2)}',
      '.dsh-pp-meta{display:inline-flex;align-items:center;gap:8px;margin-left:auto;flex-wrap:wrap}',
      '.dsh-pp-feedbackLink,.dsh-pp-projectLink{color:var(--pp-brand);text-decoration:none;font-size:12px;border-radius:4px;padding:2px 4px}',
      '.dsh-pp-feedbackLink:hover,.dsh-pp-projectLink:hover{text-decoration:underline}',
      '.dsh-pp-feedbackLink:focus-visible,.dsh-pp-projectLink:focus-visible{outline:2px solid var(--pp-brand);outline-offset:1px}',
      '.dsh-pp-version{font-size:11px;font-variant-numeric:tabular-nums;color:var(--pp-text2);padding:1px 7px;border:1px solid var(--pp-border);border-radius:999px}',
      '.dsh-pp-statusLine{min-height:18px;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--pp-text2)}',
      '.dsh-pp-statusLine[data-state="saved"]{color:var(--pp-ok)}',
      '.dsh-pp-statusLine[data-state="saving"]::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--pp-brand);animation:dsh-pp-pulse .9s ease-in-out infinite}',
      '.dsh-pp-alert{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--pp-danger);border-radius:var(--pp-r);background:var(--pp-bg2);font-size:12px}',
      '.dsh-pp-alertText{flex:1 1 220px;min-width:0;margin:0;overflow-wrap:anywhere}',
      '.dsh-pp-group{display:flex;flex-direction:column;gap:0}',
      '.dsh-pp-groupTitle{margin:6px 0 0;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--pp-text2)}',
      '.dsh-pp-fieldset{border:0;margin:0;padding:0;min-width:0}',
      '.dsh-pp-fieldset[disabled]{opacity:.6}',
      '.dsh-pp-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-height:44px;padding:8px 0;border-top:1px solid var(--pp-border)}',
      '.dsh-pp-row:first-of-type{border-top:0}',
      '.dsh-pp-toggle{flex:1 1 0;min-width:0;display:flex;align-items:flex-start;gap:10px;cursor:pointer}',
      '.dsh-pp-switchInput{position:absolute;width:34px;height:20px;margin:0;opacity:0;cursor:pointer}',
      '.dsh-pp-switchTrack{position:relative;flex:0 0 auto;width:34px;height:20px;margin-top:1px;border-radius:999px;background:var(--pp-fill2);transition:background-color .15s ease}',
      '.dsh-pp-switchTrack::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.24);transition:transform .15s ease}',
      '.dsh-pp-switchInput:checked+.dsh-pp-switchTrack{background:var(--pp-brand)}',
      '.dsh-pp-switchInput:checked+.dsh-pp-switchTrack::after{transform:translateX(14px)}',
      '.dsh-pp-switchInput:focus-visible+.dsh-pp-switchTrack{outline:2px solid var(--pp-brand);outline-offset:2px}',
      '.dsh-pp-switchInput:disabled+.dsh-pp-switchTrack{opacity:.5}',
      '.dsh-pp-toggleCopy{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.dsh-pp-toggleTitle{font-weight:600}',
      '.dsh-pp-hint{font-size:12px;line-height:1.45;color:var(--pp-text2);max-width:62ch}',
      '.dsh-pp-rail{max-width:100%;min-width:0;flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;margin-left:auto}',
      '.dsh-pp-rowLabel{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px}',
      '.dsh-pp-sub{margin-left:16px;padding-left:14px;border-left:1px solid var(--pp-border)}',
      '.dsh-pp-count{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--pp-text2)}',
      '.dsh-pp-countInput{width:54px;height:28px;box-sizing:border-box;padding:0 4px;text-align:center;border:1px solid var(--pp-border2);border-radius:var(--pp-r2);background:var(--pp-bg);color:inherit;font:inherit;font-variant-numeric:tabular-nums;-moz-appearance:textfield;appearance:textfield}',
      '.dsh-pp-countInput::-webkit-outer-spin-button,.dsh-pp-countInput::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
      '.dsh-pp-countInput:focus-visible,.dsh-pp-select:focus-visible{outline:2px solid var(--pp-brand);outline-offset:1px}',
      '.dsh-pp-selectWrap{position:relative;display:inline-flex;align-items:center;min-width:0;max-width:100%}',
      '.dsh-pp-selectWrap::after{content:"";position:absolute;right:11px;top:50%;width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;opacity:.5;transform:translateY(-70%) rotate(45deg);pointer-events:none}',
      '.dsh-pp-select{appearance:none;-webkit-appearance:none;box-sizing:border-box;width:240px;max-width:100%;height:30px;padding:0 28px 0 10px;border:1px solid var(--pp-border2);border-radius:var(--pp-r);background:var(--pp-bg);color:inherit;font:inherit;cursor:pointer}',
      '.dsh-pp-select:disabled{opacity:.55;cursor:default}',
      '.dsh-pp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border:1px solid var(--pp-border2);border-radius:var(--pp-r);background:var(--pp-bg);color:inherit;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,border-color .15s ease,transform .1s ease}',
      '.dsh-pp-btn:hover{background:var(--pp-fill)}',
      '.dsh-pp-btn:active{transform:scale(.98)}',
      '.dsh-pp-btn:disabled{opacity:.45;cursor:default}',
      '.dsh-pp-btn[data-variant="primary"]{background:var(--pp-brand);border-color:transparent;color:#fff}',
      '.dsh-pp-btn[data-variant="ghost"]{border-color:transparent;background:transparent;color:var(--pp-brand)}',
      '.dsh-pp-binding{min-width:150px;font-variant-numeric:tabular-nums}',
      '.dsh-pp-binding[data-recording="true"]{border-color:var(--pp-brand);color:var(--pp-brand);box-shadow:0 0 0 3px var(--pp-brand-soft)}',
      '.dsh-pp-fieldError{flex:1 1 100%;margin:6px 0 0;font-size:12px;color:var(--pp-danger);overflow-wrap:anywhere}',
      '.dsh-pp-confirm{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px;padding:8px 10px;border:1px solid var(--pp-border2);border-radius:var(--pp-r);background:var(--pp-bg2);font-size:12px}',
      '.dsh-pp-confirmText{flex:1 1 200px;min-width:0;margin:0}',
      '.dsh-pp-confirmActions{display:inline-flex;align-items:center;gap:6px;margin-left:auto}',
      '.dsh-pp-skeleton{display:grid;gap:8px}',
      '.dsh-pp-skeletonRow{height:32px;border-radius:var(--pp-r2);background:var(--pp-fill);animation:dsh-pp-pulse 1.2s ease-in-out infinite}',
      '.dsh-pp-notes{display:flex;flex-direction:column}',
      '.dsh-pp-note{border-top:1px solid var(--pp-border)}',
      '.dsh-pp-noteHead{list-style:none;display:flex;align-items:center;gap:8px;padding:8px 0;cursor:pointer;font-size:12px}',
      '.dsh-pp-noteHead::-webkit-details-marker{display:none}',
      '.dsh-pp-noteHead:focus-visible{outline:2px solid var(--pp-brand);outline-offset:2px;border-radius:4px}',
      '.dsh-pp-noteVersion{font-weight:600;font-variant-numeric:tabular-nums}',
      '.dsh-pp-noteTag{font-size:10px;padding:1px 6px;border-radius:999px;background:var(--pp-brand);color:#fff}',
      '.dsh-pp-noteChevron{margin-left:auto;opacity:.5;transition:transform .15s ease}',
      ".dsh-pp-noteChevron::after{content:\"\\203A\";font-size:15px;line-height:1;display:inline-block;transform:rotate(90deg)}",
      '.dsh-pp-note[open] .dsh-pp-noteChevron::after{transform:rotate(-90deg)}',
      '.dsh-pp-noteItems{margin:0 0 10px;padding-left:18px;font-size:12px;line-height:1.6;color:var(--pp-text2)}',
      '.dsh-pp-noteItems li{margin:2px 0}',

      // ---- narrow screens & motion --------------------------------------
      '@media (max-width:560px){.dsh-pp-row{gap:8px}.dsh-pp-rail:has(select){margin-left:0;width:100%}.dsh-pp-selectWrap,.dsh-pp-select{width:100%;min-width:0}.dsh-pp-btn,.dsh-pp-countInput,.dsh-pp-select{height:34px;font-size:16px}.dsh-pp-countInput{width:64px}.dsh-pp-sub{margin-left:8px;padding-left:10px}.dsh-pp_statusFrame{right:-4px;width:min(320px,calc(100vw - 16px))}.dsh-pp-meta{margin-left:0}}',
      '@media (prefers-reduced-motion:reduce){.dsh-pp_plane.is-busy,.dsh-pp-skeletonRow,.dsh-pp-statusLine[data-state="saving"]::before{animation:none!important}.dsh-pp_button,.dsh-pp-btn,.dsh-pp-switchTrack,.dsh-pp-switchTrack::after,.dsh-pp-noteChevron{transition:none!important}}',
      '@container (max-width:490px){.dsh-pp-rail:has(select),.dsh-pp-selectWrap,.dsh-pp-select{width:100%}.dsh-pp-settingsHead,.dsh-pp-rail{flex-wrap:wrap}.dsh-pp-sub{margin-left:6px;padding-left:10px}}',
      '.dsh-pp_root[data-prompt-pilot] > button{appearance:none;box-sizing:border-box;width:28px;min-width:28px;max-width:28px;height:28px;min-height:28px;max-height:28px;padding:0;margin:0;display:inline-grid;place-items:center;line-height:0;gap:0;flex:none}',
      '.dsh-pp_root > button svg{width:16px;height:16px;display:block;margin:0;padding:0}',
      '.dsh-pp-tip[popover]{position:fixed;inset:auto;margin:0;box-sizing:border-box;width:max-content;max-width:calc(100vw - 16px);padding:6px 10px;border:0;border-radius:7px;background:var(--pp-text);color:var(--pp-bg);box-shadow:0 3px 10px rgb(0 0 0 / 14%);font:500 12px/18px system-ui,sans-serif;text-align:center;overflow-wrap:anywhere;pointer-events:none;user-select:none}',
      '.dsh-pp-tip:not(:popover-open){display:none}',
      '.dsh-pp-preview{box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:0;width:min(560px,calc(100vw - 32px));max-height:min(78vh,710px);overflow:hidden;border:1px solid var(--pp-border);border-radius:16px;background:var(--pp-bg);color:var(--pp-text);box-shadow:0 16px 68px rgba(0,0,0,.22);font:400 14px/1.65 system-ui,sans-serif;text-align:left;white-space:normal}',
      '.dsh-pp-preview[open]{display:flex;flex-direction:column}',
      '.dsh-pp-preview::backdrop{background:rgba(12,20,36,.28)}',
      '.dsh-pp-preview header,.dsh-pp-preview footer{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:15px 20px}',
      '.dsh-pp-preview header{border-bottom:1px solid var(--pp-border)}',
      '.dsh-pp-preview header strong{font-size:16px;font-weight:600;line-height:1.4}',
      '.dsh-pp-preview header span,.dsh-pp-preview small{font-size:12px;color:var(--pp-text2)}',
      '.dsh-pp-preview footer{justify-content:flex-end;border-top:1px solid var(--pp-border)}',
      '.dsh-pp-preview footer .dsh-pp-btn{height:34px;min-width:84px;font-size:13px}',
      '.dsh-pp-previewBody{padding:16px 20px;overflow:auto;overscroll-behavior:contain;min-height:0;display:grid;gap:16px}',
      '.dsh-pp-previewBody p{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}',
      '.dsh-pp-previewSource{color:var(--pp-text2);font-size:13px}',
      '.dsh-pp-previewTarget{border-left:3px solid var(--pp-brand);padding-left:13px}',
      '.dsh-pp-previewTarget small{color:var(--pp-brand);font-weight:600}',
      '.dsh-pp-previewTarget p{line-height:1.75}',
    ].join('\n');

    // The stylesheet is installed once per document, but it must also exist
    // when a surface (the settings page in particular) mounts on its own, long
    // after the plugin effect ran or in a shell that re-created the head. Every
    // surface calls ensureStyles() while rendering, so a missing tag is
    // re-created instead of leaving unstyled markup behind.
    const ensureStyles = () => {
      if (typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return null;
      const existing = document.querySelector('style[data-prompt-pilot]');
      if (existing) {
        if (existing.textContent !== CSS) existing.textContent = CSS;
        return existing;
      }
      const tag = document.createElement('style');
      tag.dataset.promptPilot = '1';
      tag.textContent = CSS;
      document.head.append(tag);
      return tag;
    };

    // Kept under this exact name: the settings contract test skips the style
    // effect by function name. The tag survives disposal while any surface is
    // still mounted, so an independently mounted settings page keeps its CSS.
    const installStyles = () => {
      const tag = ensureStyles();
      return () => {
        try {
          if (tag && !document.querySelector('[data-prompt-pilot-surface]')) tag.remove();
        } catch {
          // A detached document must not break plugin disposal.
        }
      };
    };


    // ======================================================================
    // Locale
    // ======================================================================

    const NS = 'prompt-pilot';

    const ZH_DICT = {
      'prefs.running': '停止增强',
      'label.idle': '把草稿改写得更清楚，保留你的原始要求',
      'label.busy': '正在用当前模型增强提示词，点击可停止',
      'label.undo': '回退到增强前的提示词',
      'label.contextAware': '{base}（已参考本会话上下文）',
      'context.group': '会话上下文',
      'context.composerImages': '随提示词发送图片',
      'context.composerFiles': '参考草稿文件文本',
      'context.includeImages': '草稿图片内容',
      'context.includeFileContents': '草稿文件内容',
      'context.imageCount': '图片数上限',
      'context.fileCount': '文件数上限',
      'context.enabled': '参考本会话',
      'context.images': '历史图片内容',
      'context.files': '历史文件内容',
      'shortcut.run': '增强提示词',
      'tip.idle': '润色提示词 · Shift + 点击预览智能改写',
      'preview.title': '智能改写',
      'preview.original': '原稿',
      'preview.suggestion': '建议稿',
      'preview.apply': '应用改写',
      'preview.keep': '保留原稿',
      'preview.chars': '{count} 字',
      'focus.general': '整理需求',
      'focus.question': '澄清问题',
      'focus.debug': '问题排查',
      'focus.build': '开发与交付',
      'focus.analysis': '分析与比较',
      'focus.writing': '写作与表达',
      'tip.busy': '停止润色',
      'tip.undo': '恢复原稿',
      'tip.error': '重新润色',
      'state.refused': '输入框没有接受替换，草稿保持不变。',
      'state.deferred': '消息正在发送，改写结果已保留，输入框空闲后自动写入。',
      'state.failed': '增强失败，草稿保持不变。',
      'state.failedWith': '增强失败：{reason}。点击可重试。',
      'state.cancelled': '已停止增强，草稿保持不变。',
      'state.stale': '增强已完成，但草稿在你离开期间被改动，结果未写入。',
      'state.transport': '增强接口不可用（HTTP {status}），请确认插件已启用。',
      'state.imagesSkipped': '有 {count} 张图片未能读取，本次增强未参考它们。',
      'state.evidenceSkipped': '有 {count} 个附件未能读取，本次增强未参考它们。',
      'state.noRewrite': '这次没有改写',
      'state.unchanged': '本次未改写。',
      'reason.constraint-lost': '建议稿可能遗漏原文中的限制、数值或引用，已保留原稿。',
      'reason.intent-changed': '模型可能直接回答了问题或改变了任务，已保留原稿。',
      'reason.output-too-long': '建议稿过长，已保留原稿，避免截断内容。',
      'reason.rewrite': '已优化表达与要求结构。',
      'reason.punctuation-only': '仅有标点或空白变化，已保留原稿。',
      'reason.model-unchanged': '模型未提出实质改写，已保留原稿。',
      'reason.question-trimmed': '已移除追问，只保留可用改写。',
      'reason.legacy-fallback': '已用兼容规则完成改写。',
      'reason.question-dropped': '未获得可用改写，已保留原稿。',
      'nav': '提示词领航',
      'mode.standard': '建议：标准模式',
      'mode.ptc': '建议：PTC 模式',
      'mode.chat': '建议：聊天模式',
      'mode.minimal': '建议：极简模式',
      'mode.cordis': '建议：创造模式',
      'mode.confirm': '发送前请确认对话模式',
      'skill.likely': '很可能用到',
      'skill.possible': '可能用到',
      'skill.copy': '复制技能名',
      'skill.copied': '已复制',
      'skill.copyFailed': '复制失败',
      'settings.shortcut.conflict': '与「{commands}」冲突，未生效。',
      'settings.shortcut.rejected': '快捷键不可用：{reason}',
      'settings.shortcut.unavailable': '当前环境不支持自定义快捷键。',
      "prefs.title": "改写偏好",
      "prefs.intro": "点击笔尖按下方偏好润色。按住 Shift 点击可单次预览智能改写，确认后才替换原稿。",
      "prefs.feedback": "反馈问题",
      "prefs.loading": "正在读取偏好设置…",
      "prefs.retry": "重试",
      "prefs.saving": "正在保存…",
      "prefs.saved": "更改已保存",
      "prefs.failure": "未保存，仍使用之前的设置。",
      "prefs.loadError": "暂时无法读取设置。",
      "prefs.strategy": "改写方式",
      "prefs.legacy": "忠实润色",
      "prefs.intent-first": "展开意图",
      "prefs.workbuddy": "智能改写 · WorkBuddy 风格",
      "prefs.legacyHint": "保留原意和具体信息，只补充执行所需的条件。",
      "prefs.intent-firstHint": "展开目标、输入和验收要求，适合简短草稿。",
      "prefs.workbuddyHint": "按任务调整写法，提问保留问意，排错写清现象，执行任务突出目标和验收条件。",
      "prefs.model": "改写模型",
      "prefs.fixed": "固定模型",
      "prefs.follow": "跟随当前会话",
      "prefs.catalog": "暂时无法读取模型列表。",
      "prefs.context": "参考会话文字",
      "prefs.contextHint": "参考此前的文字消息。历史图片和文件可单独开启。",
      "prefs.images": "参考草稿图片",
      "prefs.imagesHint": "数量可自行设置，0 表示不发送图片。单张及总大小受附件服务限制。",
      "prefs.files": "读取附件内容",
      "prefs.filesHint": "每个文本文件最多 5 MiB，摘取前 6000 字符。其他格式、关闭或设为 0 时仅参考文件名。",
      "context.imagesHint": "数量可自行设置，0 表示不发送历史图片。",
      "context.filesHint": "设为 0 时不读取内容；关闭后仍会参考文件名（参考会话开启时）。",
      "prefs.privacy": "参考范围",
      "prefs.shortcut": "键盘操作",
      "prefs.enabled": "使用快捷键",
      "prefs.record": "录制组合键",
      "prefs.escape": "按组合键，或按 Esc 取消",
      "prefs.reset": "还原默认组合键",
      "prefs.binding": "组合键",
      "prefs.confirmReset": "还原为默认组合键？当前自定义的快捷键会被覆盖。",
      "prefs.confirmYes": "还原",
      "prefs.confirmNo": "取消",
      "prefs.dismiss": "关闭提示",
      "prefs.details": "查看改写建议",
      "prefs.latest": "最新",
      "prefs.group.rewrite": "改写",
      "prefs.group.sources": "参考来源",
      "prefs.group.controls": "键盘",
      "prefs.notes": "版本记录",
      "prefs.project": "项目主页",
    };

    const EN_DICT = {
      'prefs.running': 'Stop enhancing',
      'label.idle': 'Make the draft clearer while preserving your requirements',
      'label.busy': 'Enhancing the draft with the current model; click to stop',
      'label.undo': 'Restore the prompt from before enhancement',
      'label.contextAware': '{base} (used this session context)',
      'context.group': 'Conversation context',
      'context.composerImages': 'Composer images',
      'context.composerFiles': 'Composer files',
      'context.includeImages': 'Draft image content',
      'context.includeFileContents': 'Draft file content',
      'context.imageCount': 'Image limit',
      'context.fileCount': 'File limit',
      'context.enabled': 'Use conversation context',
      'context.images': 'Historical image content',
      'context.files': 'Historical file content',
      'shortcut.run': 'Enhance prompt',
      'tip.idle': 'Polish prompt · Shift + click to preview a smart rewrite',
      'preview.title': 'Smart rewrite',
      'preview.original': 'Original',
      'preview.suggestion': 'Suggestion',
      'preview.apply': 'Apply rewrite',
      'preview.keep': 'Keep original',
      'preview.chars': '{count} characters',
      'focus.general': 'Task',
      'focus.question': 'Question',
      'focus.debug': 'Troubleshooting',
      'focus.build': 'Development',
      'focus.analysis': 'Analysis',
      'focus.writing': 'Writing',
      'tip.busy': 'Stop polishing',
      'tip.undo': 'Restore draft',
      'tip.error': 'Retry polishing',
      'state.refused': 'The composer refused the replacement; the draft is unchanged.',
      'state.deferred': 'A message is in flight; the rewrite is kept and lands once the composer is idle.',
      'state.failed': 'Enhancement failed; the draft is unchanged.',
      'state.failedWith': 'Enhancement failed: {reason}. Click to retry.',
      'state.cancelled': 'Enhancement stopped; the draft is unchanged.',
      'state.stale': 'The rewrite finished, but the draft changed while you were away, so it was not applied.',
      'state.transport': 'The enhancement endpoint is unavailable (HTTP {status}); check that the plugin is enabled.',
      'state.imagesSkipped': '{count} image(s) could not be read; this enhancement did not use them.',
      'state.evidenceSkipped': '{count} attachment(s) could not be read; this enhancement did not use them.',
      'state.noRewrite': 'Nothing was rewritten this time.',
      'state.unchanged': 'No rewrite applied.',
      'reason.constraint-lost': 'The suggestion may have lost a constraint, value or reference. Your draft was kept.',
      'reason.intent-changed': 'The suggestion may have answered the question or changed the task. Your draft was kept.',
      'reason.output-too-long': 'The suggestion was too long. Your original draft was kept intact.',
      'reason.rewrite': 'Clarity and requirement structure were improved.',
      'reason.punctuation-only': 'Only punctuation or spacing changed; the original was kept.',
      'reason.model-unchanged': 'The model proposed no substantive rewrite; the original was kept.',
      'reason.question-trimmed': 'Follow-up questions were removed; the usable rewrite was kept.',
      'reason.legacy-fallback': 'The rewrite was completed with the compatibility rules.',
      'reason.question-dropped': 'No usable rewrite was produced; the original was kept.',
      'nav': 'Prompt Pilot',
      'mode.standard': 'Suggested: Standard',
      'mode.ptc': 'Suggested: PTC',
      'mode.chat': 'Suggested: Chat',
      'mode.minimal': 'Suggested: Minimal',
      'mode.cordis': 'Suggested: Creator',
      'mode.confirm': 'Check the conversation mode before sending',
      'skill.likely': 'Likely needed',
      'skill.possible': 'Possibly needed',
      'skill.copy': 'Copy skill names',
      'skill.copied': 'Copied',
      'skill.copyFailed': 'Copy failed',
      'settings.shortcut.conflict': 'Conflicts with "{commands}", not applied.',
      'settings.shortcut.rejected': 'Shortcut unavailable: {reason}',
      'settings.shortcut.unavailable': 'This environment does not support custom shortcuts.',
      "prefs.title": "Rewrite preferences",
      "prefs.intro": "Click the nib to use your preferences. Shift + click to preview a one-off smart rewrite before applying it.",
      "prefs.feedback": "Report an issue",
      "prefs.loading": "Reading preferences…",
      "prefs.retry": "Retry",
      "prefs.saving": "Saving…",
      "prefs.saved": "Changes saved",
      "prefs.failure": "Not saved. Your previous setting is still in use.",
      "prefs.loadError": "Preferences could not be loaded.",
      "prefs.strategy": "Rewrite style",
      "prefs.legacy": "Faithful edit",
      "prefs.intent-first": "Develop the brief",
      "prefs.workbuddy": "Smart rewrite · WorkBuddy style",
      "prefs.legacyHint": "Preserve the original facts and clarify what is needed to act.",
      "prefs.intent-firstHint": "Expand a short draft into a brief with inputs and acceptance criteria.",
      "prefs.workbuddyHint": "Keep questions open, clarify symptoms for debugging and highlight outcomes and checks for tasks.",
      "prefs.model": "Rewrite model",
      "prefs.fixed": "Use a specific model",
      "prefs.follow": "Follow this conversation",
      "prefs.catalog": "The model list is unavailable.",
      "prefs.context": "Include earlier messages",
      "prefs.contextHint": "Use earlier text messages from this conversation only; historical images and files are controlled by the two switches below.",
      "prefs.images": "Include draft images",
      "prefs.imagesHint": "Choose any image count; 0 sends no images. Per-image and total size follow attachment service limits.",
      "prefs.files": "Read attached files",
      "prefs.filesHint": "Read up to 6,000 characters per text file (5 MiB max). Other formats, off or zero use names only.",
      "context.imagesHint": "Choose any image count; 0 sends no historical images.",
      "context.filesHint": "0 reads no content; names are still included when off and conversation context is on.",
      "prefs.privacy": "Sources",
      "prefs.shortcut": "Keyboard controls",
      "prefs.enabled": "Enable shortcut",
      "prefs.record": "Record binding",
      "prefs.escape": "Press a combination, or Esc to cancel",
      "prefs.reset": "Restore default binding",
      "prefs.binding": "Binding",
      "prefs.confirmReset": "Restore the default binding? Your custom shortcut will be replaced.",
      "prefs.confirmYes": "Restore",
      "prefs.confirmNo": "Cancel",
      "prefs.dismiss": "Dismiss",
      "prefs.details": "Show rewrite suggestions",
      "prefs.latest": "Latest",
      "prefs.group.rewrite": "Rewrite",
      "prefs.group.sources": "Sources",
      "prefs.group.controls": "Keyboard",
      "prefs.notes": "Release notes",
      "prefs.project": "Project home",
    };


    // ======================================================================
    // Draft coordinate math
    // ======================================================================

    // A draft-reference chip renders one invisible placeholder character in the
    // text the editor reports, while its clipboard label is longer. The chip
    // "occupies" the placeholder (1 character) in detect-coordinates but its
    // label length in clipboard-coordinates; the shift below converts between
    // them. U+E100-U+E11D are private-use characters the composer uses as
    // placeholders; U+FFFC is the object-replacement character.
    const REFERENCE_PLACEHOLDER_RE = /[\uE100-\uE11D\uFFFC]/u;

    /** Shorten an attachment name the way the chip label does. */
    const shortenAttachmentLabel = (name) => {
      let value = String(name).trim();
      if (value.startsWith('@')) value = value.slice(1);
      if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
      try {
        if (/^https?:\/\//iu.test(value)) {
          const url = new URL(value);
          value = url.host + (url.pathname.length > 1 ? url.pathname : '');
        }
      } catch {
        // Not a URL; keep the raw text.
      }
      const parts = value.split(/[\\\\/]/u).filter(Boolean);
      if (parts.length > 1) value = parts[parts.length - 1];
      return value.length > 120 ? value.slice(0, 117) + '…' : value;
    };

    /**
     * Walk the draft and describe every reference chip it contains.
     *
     * Chips come from the composer itself: useInput reports occurrences for the
     * attachments currently in the draft, each with the editor span and the
     * label the user sees. When the face is unavailable the placeholder scan
     * still finds the chips — only their friendly labels degrade.
     * @returns sorted entries: {start, end, label, chip, number}.
     */
    const chipEntries = (draft, occurrences) => {
      const entries = [];
      const reported = Array.isArray(occurrences) ? occurrences : [];
      for (const item of reported) {
        const start = item?.offset ?? item?.start;
        const clipboard = item?.clipboardText;
        const size = clipboard?.length || item?.length || (item?.end - start);
        const end = start + size;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(size) || start < 0 || size <= 0 || end > draft.length || (clipboard && draft.slice(start, end) !== clipboard)) throw new Error('Attachment position no longer matches the draft');
        entries.push({ start, end, label: shortenAttachmentLabel(draft.slice(start, end)), chip: true });
      }
      if (entries.length === 0) {
        const walker = /[\uE100-\uE11D\uFFFC]/gu;
        for (const match of String(draft).matchAll(walker)) {
          entries.push({ start: match.index, end: match.index + 1, label: '', chip: true });
        }
      }
      entries.sort((left, right) => left.start - right.start);
      entries.forEach((entry, index) => {
        entry.number = index + 1;
        if (entry.label.length === 0) entry.label = '附件 ' + entry.number;
      });
      return entries;
    };

    /** The text the model should see: chips replaced by [附件N: 短名] markers. */
    const draftForModel = (draft, occurrences) => {
      const entries = chipEntries(draft, occurrences).filter((entry) => entry.chip);
      if (entries.length === 0) return draft;
      let out = '';
      let cursor = 0;
      for (const entry of entries) {
        out += draft.slice(cursor, entry.start) + '[附件' + entry.number + ': ' + entry.label + ']';
        cursor = entry.end;
      }
      return out + draft.slice(cursor);
    };

    /** Remove chip placeholders from a draft (used when storing the pre-rewrite text). */
    const stripChipLabels = (draft) => {
      if (!REFERENCE_PLACEHOLDER_RE.test(draft)) return draft;
      return draft.replace(/[\uE100-\uE11D\uFFFC]/gu, '');
    };

    // Compare against the projected draft, never the raw labels of native
    // chips. An equal leaf name alone does not authorize a new absolute path.
    const ATTACHMENT_PATH_RE = /(?:[A-Za-z]:[\\/]|\/(?:Users|home|mnt|var|tmp)\/)[^\s"'\x60<>|，。；！？、）】]+/gu;
    const sanitizeForInsert = (text, typedDraft) => {
      const typed = String(typedDraft ?? '');
      const clean = stripChipLabels(String(text));
      const paths = new Set(typed.match(ATTACHMENT_PATH_RE) ?? []);
      return clean.replace(/[@＠]"[^"\n]+"|[@＠][^\s@，。；、"'\x60（）()【】\[\]<>]+|(?:[A-Za-z]:[\\/]|\/(?:Users|home|mnt|var|tmp)\/)[^\s"'\x60<>|，。；！？、）】]+/gu, value => {
        if (paths.has(value) || typed.includes(value)) return value;
        const quoted = /^[@＠]"/u.test(value);
        const leaf = shortenAttachmentLabel(value);
        return quoted ? '@"' + leaf + '"' : /^[@＠]/u.test(value) ? '@' + leaf : leaf;
      });
    };

    /**
     * Plan a segmented draft replacement around chips.
     *
     * Chips make detect- and clipboard-coordinates disagree, so the text cannot
     * be written as one span. The plan writes each gap between chips as its own
     * segment: segments are written from the end backwards (so earlier offsets
     * stay valid), the last segment carries the cleaned rewrite and the others
     * are emptied.
     */
    const planDraftReplacement = (cleanText, before, occurrences) => {
      const chips = chipEntries(before, occurrences);
      if (!chips.length) return { whole: true, text: cleanText };
      let clipboard = 0, detect = 0;
      const segments = [];
      // A smart rewrite may retain the markers verbatim. Reuse the original
      // chips at those positions instead of inserting a duplicate text label.
      const markers = chips.map(chip => '[附件' + chip.number + ': ' + chip.label + ']');
      const gaps = [];
      let cursor = 0;
      for (const marker of markers) {
        const index = cleanText.indexOf(marker, cursor);
        if (index < 0 || cleanText.indexOf(marker, index + 1) !== -1) break;
        gaps.push(cleanText.slice(cursor, index));
        cursor = index + marker.length;
      }
      const aligned = gaps.length === chips.length;
      if (aligned) gaps.push(cleanText.slice(cursor));
      else for (const marker of markers) cleanText = cleanText.replaceAll(marker, '');
      for (const chip of chips) {
        const gap = chip.start - clipboard;
        if (gap < 0) throw new Error('Overlapping attachment positions');
        if (gap || aligned) segments.push({ start: detect, end: detect + gap, text: aligned ? gaps[segments.length] : '' });
        detect += gap + 1;
        clipboard = chip.end;
      }
      const tail = before.length - clipboard;
      if (tail || !segments.length || aligned) segments.push({ start: detect, end: detect + tail, text: aligned ? gaps.at(-1) : '' });
      if (!aligned) segments.at(-1).text = cleanText;
      return { whole: false, segments };
    };

    // ======================================================================
    // Composer reading (images and files)
    // ======================================================================

    const bytesToBase64 = (bytes) => {
      let binary = '';
      const chunk = 0x8000;
      for (let offset = 0; offset < bytes.length; offset += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunk));
      }
      return btoa(binary);
    };

    /** Ask the conversation (or input actions) for descriptor lists of the draft attachments. */
    const resolveDraftDescriptors = async (conversation, actions, ids) => {
      for (const owner of [conversation, actions]) {
        try {
          const entries = await owner?.resolveDraftAttachments?.(ids);
          if (Array.isArray(entries)) return entries;
        } catch { /* Some shells expose only the action face. */ }
      }
      return [];
    };

    const readComposerPolicy = async (signal) => {
      try {
        const response = await fetch('/api/prompt-pilot/settings?scope=composer', { credentials: 'same-origin', cache: 'no-store', signal });
        if (!response.ok) return null;
        const body = await response.json();
        return body?.ok === true ? body : null;
      } catch {
        return null;
      }
    };

    const limitOr = (value, fallback) => Number.isSafeInteger(value) && value >= 0 ? value : fallback;
    const readBoundedComposerBytes = async (file, cap) => {
      if (!file || cap <= 0 || file.size > cap) throw Error('Attachment exceeds limit');
      const part = typeof file.slice === 'function' ? file.slice(0, cap + 1) : file;
      if (part === file && !Number.isSafeInteger(file.size)) throw Error('Unknown attachment size');
      const bytes = new Uint8Array(await part.arrayBuffer());
      if (bytes.length > cap) throw Error('Attachment exceeds limit');
      return bytes;
    };
    const readComposerImages = async (conversation, actions, ids, limits) => {
      const images = [];
      let skipped = 0;
      if (limits.referenceImages !== true) return { images, skipped };
      let remaining = limitOr(limits.maxMessageImageBytes, 10000000);
      for (const entry of await resolveDraftDescriptors(conversation, actions, ids)) {
        if (entry?.kind !== 'image') continue;
        const file = entry.file;
        try {
          if (images.length >= limitOr(limits.maxImagesPerMessage, 2) || !file?.type?.startsWith('image/')) throw Error('Image not admitted');
          const bytes = await readBoundedComposerBytes(file, Math.min(remaining, limitOr(limits.maxImageBytes, 5000000)));
          remaining -= bytes.length;
          images.push({ name: safeComposerFileName(file.name), mediaType: file.type, data: bytesToBase64(bytes) });
        } catch { skipped++; }
      }
      return { images, skipped };
    };

    const decodeComposerText = (bytes) => {
      if (bytes.length >= 2) {
        if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
        if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      }
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        try { return new TextDecoder('gbk').decode(bytes); } catch { return new TextDecoder('utf-8').decode(bytes); }
      }
    };

    const makeComposerTextPreview = (text, limit) => text.slice(0, limitOr(limit, 6000));
    const safeComposerFileName = (name) => {
      const leaf = String(name ?? '').replaceAll(String.fromCharCode(92), '/').split('/').pop();
      return Array.from(leaf).filter(c => c.codePointAt(0) >= 32 && c.codePointAt(0) !== 127).join('').trim().slice(0, 120) || 'attachment';
    };

    const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'json', 'jsonc', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'csv', 'tsv', 'log', 'xml', 'html', 'htm', 'css', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sh', 'bat', 'ps1', 'sql']);

    const isTextualComposerFile = (descriptor) => {
      const media = String(descriptor?.mediaType ?? '').toLowerCase();
      if (media.startsWith('text/')) return true;
      if (/(?:json|xml|yaml|javascript|typescript|x-sh|x-python|sql)/iu.test(media)) return true;
      const leaf = safeComposerFileName(descriptor?.name);
      const dot = leaf.lastIndexOf('.');
      const extension = dot >= 0 ? leaf.slice(dot + 1).toLowerCase() : '';
      return TEXT_EXTENSIONS.has(extension);
    };

    const readComposerFiles = async (conversation, actions, ids, policy) => {
      const limits = policy?.fileLimits ?? {};
      const files = [], names = [];
      let skipped = 0;
      for (const entry of await resolveDraftDescriptors(conversation, actions, ids)) {
        if (entry?.kind === 'image') continue;
        const file = entry?.file;
        if (!file) { skipped++; continue; }
        const name = safeComposerFileName(file.name);
        const fileContents = policy?.values?.composerFiles ?? policy?.values?.referenceFiles;
        const namesOnly = fileContents !== true;
        names.push(name);
        if (namesOnly) continue;
        if (files.length >= limitOr(policy?.values?.composerFileCount, 2)) { skipped++; continue; }
        try {
          const mediaType = file.type || 'application/octet-stream';
          const descriptor = { name, mediaType };
          if (!isTextualComposerFile(descriptor)) { skipped++; continue; }
          const bytes = await readBoundedComposerBytes(file, limitOr(limits.maxFileBytes, 5242880));
          descriptor.textPreview = makeComposerTextPreview(decodeComposerText(bytes), limits.textPreviewChars);
          files.push(descriptor);
        } catch { skipped++; }
      }
      return { files, names, skipped };
    };


    // ======================================================================
    // Task store
    // ======================================================================

    // Per-session enhancement state. The composer seat reads this to decide what
    // its single button should do right now (enhance, stop, or undo), and the
    // keyboard command reaches the same trigger through activeTrigger.
    const taskStore = (() => {
      const tasks = new Map();
      const listeners = new Set();
      let version = 0;
      let activeSessionId = null;
      let lastHostFire = 0;
      let shortcutAllowed = false;

      const emit = () => {
        version += 1;
        for (const listener of listeners) {
          try { listener(); } catch { /* a broken subscriber must not break the rest */ }
        }
      };

      const ensure = (sessionId) => {
        let task = tasks.get(sessionId);
        if (task === undefined) {
          task = { phase: 'idle', failure: null, announce: null, notice: null, contextAware: false, restore: null, controller: null, origin: '', originRev: 0, applyResult: null, result: null, trigger: undefined };
          tasks.set(sessionId, task);
        }
        return task;
      };

      const patch = (sessionId, changes) => {
        const task = ensure(sessionId);
        Object.assign(task, changes);
        if (changes.controller === null) {
          task.origin = '';
          task.originMount = null;
          task.originAttachments = null;
        }
        emit();
      };

      const clear = (sessionId) => {
        tasks.delete(sessionId);
        emit();
      };

      return {
        ensure,
        patch,
        clear,
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        getVersion: () => version,
        isActive: (id) => id != null && id === activeSessionId,
        activeTrigger: () => (activeSessionId === null ? undefined : ensure(activeSessionId).trigger),
        setActiveSession: (sessionId) => {
          activeSessionId = sessionId;
        },
        setShortcutAllowed: (value) => {
          shortcutAllowed = value === true;
        },
        shortcutAllowed: () => shortcutAllowed,
        markHostFire: () => {
          lastHostFire = Date.now();
        },
        hostFiredRecently: () => Date.now() - lastHostFire < 400,
      };
    })();

    // Module-level services, resolved in apply() and read lazily by components.
    let sessionService;
    let conversationResolver = () => undefined;

    const resolveConversation = (ctx) => {
      try {
        return ctx.get('conversation') ?? ctx.conversation;
      } catch {
        return undefined;
      }
    };

    // ======================================================================
    // Keyboard combination helpers
    // ======================================================================

    const DEFAULT_SHORTCUT = { code: 'KeyE', modifiers: ['primary', 'alt'] };

    /** A lone modifier press is never a binding. */
    const BARE_MODIFIERS = /^(?:Shift|Control|Alt|Meta|OS)(?:Left|Right)?$/u;

    /** Turn a KeyboardEvent into the host binding shape: {code, modifiers}. */
    const comboFromEvent = (event) => {
      const modifiers = [];
      if (event.ctrlKey || event.metaKey) modifiers.push('primary');
      if (event.altKey) modifiers.push('alt');
      if (event.shiftKey) modifiers.push('shift');
      const code = typeof event.code === 'string' && event.code.length > 0
        ? event.code
        : (/^[a-zA-Z]$/u.test(event.key ?? '') ? 'Key' + event.key.toUpperCase()
          : (/^[0-9]$/u.test(event.key ?? '') ? 'Digit' + event.key : ''));
      return { code, modifiers };
    };

    /** The host accepts chords with at least one modifier, or plain F-keys. */
    const isBindable = (binding) => {
      if (typeof binding?.code !== 'string' || binding.code.length === 0) return false;
      if (BARE_MODIFIERS.test(binding.code)) return false;
      if (/^F(?:[1-9]|1[0-2])$/u.test(binding.code)) return true;
      return binding.modifiers.length >= 1;
    };

    /** Human-readable chord, matching the host display conventions. */
    const formatCombo = (binding) => {
      if (typeof binding?.code !== 'string') return '';
      const isMac = typeof navigator === 'object' && /Mac/iu.test(navigator.platform ?? '');
      const order = ['primary', 'alt', 'shift'];
      const glyphs = isMac
        ? { primary: '⌃', alt: '⌥', shift: '⇧' }
        : { primary: 'Ctrl', alt: 'Alt', shift: 'Shift' };
      const parts = order.filter((key) => binding.modifiers.includes(key)).map((key) => glyphs[key]);
      let key = binding.code;
      if (key.startsWith('Key')) key = key.slice(3);
      else if (key.startsWith('Digit')) key = key.slice(5);
      return parts.concat([key]).join(isMac ? '' : '+');
    };

    /** Ctrl and Meta are interchangeable on the host; compare sets, not order. */
    const matchesCombo = (left, right) => {
      if (left?.code !== right?.code) return false;
      const norm = (list) => [...new Set(list ?? [])].map((item) => (item === 'meta' ? 'primary' : item)).sort().join(',');
      return norm(left?.modifiers) === norm(right?.modifiers);
    };


    // ======================================================================
    // Status widgets
    // ======================================================================

    /** One line of mode advice: the mode name plus a short reason. */
    const ModeStatus = ({ mode, reason, t }) =>
      h('div', { className: 'dsh-pp_modeLine' },
        h('span', { className: 'dsh-pp_modeName' }, t('mode.' + mode, { defaultValue: t('mode.confirm') })),
        typeof reason === 'string' && reason.length > 0 ? h('span', { className: 'dsh-pp_modeReason', title: reason }, reason) : null,
      );

    /** One tier of skill names; renders nothing when the tier is empty. */
    const SkillTier = ({ label, names }) => {
      const items = Array.isArray(names) ? names : [];
      return h('div', { className: 'dsh-pp_skillLine' },
        h('span', { className: 'dsh-pp_skillTier' }, label),
        h('span', { className: 'dsh-pp_skillNames' }, items.length ? items.join('、') : '—'),
      );
    };

    /** Skill suggestions in two tiers with a one-click copy of the names. */
    const SkillStatus = ({ skillAdvice, t }) => {
      const [copyState, setCopyState] = useState('idle');
      const copy = async () => {
        const lines = [[t('skill.likely'), skillAdvice.likely ?? []], [t('skill.possible'), skillAdvice.possible ?? []]];
        const text = lines.map(([label, names]) => `${label}: ${names.length ? names.join(' ') : '—'}`).join('\n');
        try {
          await navigator.clipboard.writeText(text);
          setCopyState('copied');
        } catch {
          setCopyState('error');
        }
        setTimeout(() => setCopyState('idle'), 1500);
      };
      return h('div', { className: 'dsh-pp_skillBox' },
        h(SkillTier, { label: t('skill.likely'), names: skillAdvice.likely ?? [] }),
        h(SkillTier, { label: t('skill.possible'), names: skillAdvice.possible ?? [] }),
        h('button', { type: 'button', className: 'dsh-pp_copyBtn', onClick: copy, title: t('skill.copy') },
          copyState === 'copied' ? t('skill.copied') : copyState === 'error' ? t('skill.copyFailed') : h(CopyIcon, { size: 12 }),
        ),
      );
    };

    // ======================================================================
    // The composer seat
    // ======================================================================

    /**
     * EnhanceControl — the one component mounted into the composer.
     *
     * Everything it shows lives inside one button plus one floating frame: the
     * button enhances (or stops, or undoes), the frame carries mode advice,
     * skill suggestions and the last failure. The control appears only when
     * there is something to act on.
     */
    function EnhanceControl({ sessionId, useInput, inputActions, t, useSession }) {
      const tipRef = useRef(null);
      const previewRef = useRef(null);
      const detailsRef = useRef(null);
      const tipCleanup = useRef(null);
      const hideTip = () => tipCleanup.current?.();
      const showTip = event => {
        const button = event.currentTarget, tip = tipRef.current;
        if (event.pointerType === 'touch' || !tip?.showPopover || !tip.isConnected) return;
        hideTip();
        const view = button.ownerDocument.defaultView;
        tip.textContent = button.dataset.tip;
        // The top layer escapes the composer's clipping and transformed ancestors.
        tip.showPopover();
        const rect = button.getBoundingClientRect();
        const {width,height} = tip.getBoundingClientRect();
        const left = rect.left + (rect.width - width) / 2;
        const top = rect.bottom + 7 + height <= view.innerHeight - 6 ? rect.bottom + 7 : rect.top - height - 7;
        tip.style.left = Math.round(Math.max(8, Math.min(left, view.innerWidth - width - 8))) + 'px';
        tip.style.top = Math.round(Math.max(6, top)) + 'px';
        const escape = e => { if (e.key === 'Escape') hideTip(); };
        view.addEventListener('keydown', escape, true);
        view.addEventListener('scroll', hideTip, true);
        view.addEventListener('resize', hideTip);
        view.addEventListener('blur', hideTip);
        tipCleanup.current = () => {
          tipCleanup.current = null;
          view.removeEventListener('keydown', escape, true);
          view.removeEventListener('scroll', hideTip, true);
          view.removeEventListener('resize', hideTip);
          view.removeEventListener('blur', hideTip);
          if (tip.isConnected) tip.hidePopover();
        };
      };
      const tipProps = label => ({
        'data-tip':label, 'aria-label':label, onPointerEnter:showTip, onPointerLeave:hideTip,
        onPointerDown:hideTip, onBlur:hideTip, onKeyDown:hideTip,
        onFocus:e => { if (e.currentTarget.matches(':focus-visible')) showTip(e); },
      });
      const firstDraft = useSession((state) => state?.blank === true && state?.promptAttempted !== true && state?.running !== true && !state?.subagent);
      const input = useInput((state) => state);
      const draft = typeof input?.draft === 'string' ? input.draft : '';
      const draftRev = typeof input?.draftRev === 'number' ? input.draftRev : 0;
      const phase = typeof input?.phase === 'string' ? input.phase : 'plain';
      const attachmentIds = Array.isArray(input?.attachmentIds) ? input.attachmentIds : [];
      const attachmentKey = JSON.stringify(attachmentIds);
      const occurrences = Array.isArray(input?.occurrences) ? input.occurrences : [];

      const [, bump] = useState(0);
      const [dismissed, setDismissed] = useState(true);
      useEffect(() => taskStore.subscribe(() => bump((value) => value + 1)), []);
      const task = taskStore.ensure(sessionId);
      const busy = task.phase === 'running';
      useEffect(() => hideTip, [sessionId, draftRev, busy, task.failure]);
      const failure = task.failure;
      const notice = task.notice;
      const announce = task.announce;
      const restore = task.restore;
      const contextAware = task.contextAware === true;
      useEffect(() => { setDismissed(true); }, [sessionId, draftRev, draft, busy]);
      useEffect(() => {
        const panel = detailsRef.current;
        if (dismissed || !panel?.showPopover || !panel.isConnected) return;
        const anchor = panel.parentElement.parentElement;
        const view = panel.ownerDocument.defaultView;
        const position = () => {
          const rect = anchor.getBoundingClientRect();
          const {width,height} = panel.getBoundingClientRect();
          const below = rect.bottom + 8;
          const top = below + height < view.innerHeight - 8 ? below : rect.top - height - 8;
          panel.style.top = Math.max(8,top) + 'px';
          panel.style.left = Math.max(8,Math.min(rect.right - width,view.innerWidth - width - 8)) + 'px';
        };
        const escape = event => { if (event.key === 'Escape') setDismissed(true); };
        panel.showPopover();
        position();
        view.addEventListener('scroll',position,true);
        view.addEventListener('resize',position);
        view.addEventListener('keydown',escape,true);
        return () => {
          view.removeEventListener('scroll',position,true);
          view.removeEventListener('resize',position);
          view.removeEventListener('keydown',escape,true);
          if (panel.isConnected) panel.hidePopover();
        };
      }, [dismissed, sessionId, draftRev, busy, failure, notice]);

      // Composer policy and context status are polled as a pair: both come from
      // the host, both only matter between runs, and one fetch each keeps the
      // seat quiet.

      const [willUseContext, setWillUseContext] = useState(false);

      const contextEnabledRef = useRef(false);

      useEffect(() => {
        let alive = true;
        const controller = new AbortController();
        (async () => {
          try {
            const [policyResponse, contextResponse] = await Promise.all([
              fetch('/api/prompt-pilot/settings?scope=composer', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal }),
              fetch('/api/prompt-pilot/context-status?sessionId=' + encodeURIComponent(sessionId ?? ''), { credentials: 'same-origin', cache: 'no-store', signal: controller.signal }),
            ]);
            if (!alive) return;
            if (policyResponse.ok) {
              const body = await policyResponse.json();
              if (alive && body?.ok === true) {
                const values = body.values || {};
                contextEnabledRef.current = (values.contextEnabled ?? values.referenceContext ?? true) === true;
                const shortcut = values.shortcutEnabled === true;
                taskStore.setShortcutAllowed(shortcut);
              }
            }
            if (contextResponse.ok) {
              const body = await contextResponse.json();
              if (alive && body?.ok === true) {
                setWillUseContext(contextEnabledRef.current && body.hasContext === true);
              }
            }
          } catch {
            // An unreadable policy costs only the context dot; the seat stays.
          }
        })();
        return () => {
          alive = false;
          controller.abort();
        };
      }, [sessionId, task.phase]);

      const latestRev = useRef(draftRev);
      const latestDraft = useRef(draft);
      latestRev.current = draftRev;
      latestDraft.current = draft;
      const occurrencesRef = useRef(occurrences);
      occurrencesRef.current = occurrences;
      const phaseRef = useRef(phase);
      phaseRef.current = phase;

      // A new mount can have a different local revision for the same draft.
      const mount = useRef({});
      const running = task.controller;
      useEffect(() => {
        if (!running || task.controller !== running) return;
        if (task.origin === draft && task.originAttachments === attachmentKey && (task.originMount !== mount.current || task.originRev === draftRev)) return;
        running.abort();
        taskStore.patch(sessionId, {phase:'idle', controller:null, result:null, notice:null, failure:null, announce:null});
      }, [sessionId, running, draft, draftRev, attachmentKey]);
      useEffect(() => {
        taskStore.setActiveSession(sessionId);
        return () => { if (taskStore.isActive(sessionId)) taskStore.setActiveSession(null); };
      }, [sessionId]);

      const replaceDraft = (text, before, beforeRev, inverse) => {
        if (!taskStore.isActive(sessionId) || phaseRef.current !== 'plain' || latestDraft.current !== before || latestRev.current !== beforeRev) return { ok: false };
        try {
          const revision = () => inputActions?.captureInsertion?.()?.draftRev;
          const initial = revision();
          if (Number.isFinite(initial) && initial !== beforeRev) return { ok: false };
          const chips = chipEntries(before, occurrencesRef.current);
          const clean = inverse ? text : sanitizeForInsert(text, draftForModel(before, occurrencesRef.current));
          const plan = planDraftReplacement(clean, before, occurrencesRef.current);
          // Save every gap (even empty ones). Undo restores each gap without
          // inserting chip labels as text or moving an attachment.
          let cursor = 0, detect = 0;
          const gaps = [], labels = [], segments = [];
          for (let i = 0; i <= chips.length; i++) {
            const chip = chips[i];
            const end = chip?.start ?? before.length;
            const gap = before.slice(cursor, end);
            gaps.push(gap);
            segments.push({ start: detect, end: detect + gap.length });
            if (chip) { labels.push(before.slice(chip.start, chip.end)); cursor = chip.end; detect += gap.length + 1; }
          }
          const target = inverse ? inverse.gaps : segments.map(s => plan.whole ? clean : (plan.segments.find(p => p.start === s.start && p.end === s.end)?.text ?? ''));
          if (inverse && (JSON.stringify(labels) !== JSON.stringify(inverse.labels) || target.length !== gaps.length)) return { ok: false };
          const produced = target.map((s,i) => s + (labels[i] ?? '')).join('');
          // Prefer the revision-checked editor path. setDraft flattens native
          // quote nodes in 0.4 and must never be a fallback for a refused span.
          if (plan.whole && typeof inputActions?.insertText !== 'function' && typeof inputActions?.setDraft === 'function') {
            if (inputActions.setDraft(produced) === false) return { ok: false };
          } else {
            const edits = segments.map((s,i) => ({...s, text:target[i], old:gaps[i]})).filter(s => s.text !== s.old);
            if (typeof inputActions?.insertText !== 'function' || (edits.length > 1 && !Number.isFinite(initial))) return { ok:false };
            const applied = [];
            const partialDraft = () => { let value=before; for(const done of applied)value=value.slice(0,done.start)+done.text+value.slice(done.end); return value; };
            for (const s of edits.reverse()) {
              const expected = revision() ?? beforeRev;
              if (inputActions.insertText(s.text, { start:s.start, end:s.end, draftRev:expected }) !== true) {
                const currentRev = revision();
                const currentDraft = latestDraft.current;
                if (applied.length && currentDraft === partialDraft() && Number.isFinite(currentRev) && currentRev === expected) {
                  for (const done of applied.slice().reverse()) {
                    const rollbackRev=revision();
                    if (!Number.isFinite(rollbackRev) || rollbackRev!==currentRev || inputActions.insertText(done.old,{start:done.start,end:done.start+done.text.length,draftRev:rollbackRev})!==true) break;
                  }
                }
                return {ok:false};
              }
              applied.push(s);
            }
          }
          return { ok:true, produced, gaps, labels, rev:revision() };
        } catch { return { ok:false }; }
      };

      const undo = () => {
        if (!restore || restore.pending || !restore.inverse || restore.produced !== latestDraft.current || restore.adviceRev !== latestRev.current) return;
        const done = replaceDraft(restore.text, restore.produced, restore.adviceRev, restore.inverse);
        taskStore.patch(sessionId, { restore:null, notice:null, failure:done.ok ? null : t('state.refused') });
      };

      /** Run one enhancement against the host route. */
      const run = async (preview = false) => {
        if (busy) {
          task.controller?.abort();
          return;
        }
        const current = taskStore.ensure(sessionId);
        if (current.controller || current.result || !taskStore.isActive(sessionId) || phaseRef.current !== 'plain') return;
        const before = latestDraft.current;
        if (before.trim().length === 0) {
          taskStore.patch(sessionId, { notice: null, announce: null, failure: null });
          return;
        }
        const originRev = latestRev.current; const originOccurrences = occurrencesRef.current.slice();
        const controller = new AbortController();
        taskStore.patch(sessionId, { phase: 'running', failure: null, notice: null, announce: null, origin: before, originRev, originAttachments:attachmentKey, originMount:mount.current, controller });
        (async () => {
          try {
            const conversation = conversationResolver();
            const live = attachmentIds?.length ? await readComposerPolicy(controller.signal) : null;
            controller.signal.throwIfAborted();
            const [imageResult, fileResult] = await Promise.all([
              readComposerImages(conversation, inputActions, attachmentIds, { ...live?.imageLimits, maxImagesPerMessage:limitOr(live?.values?.composerImageCount,2), referenceImages: (live?.values?.composerImages ?? live?.values?.referenceImages) === true }),
              readComposerFiles(conversation, inputActions, attachmentIds, live),
            ]);
            controller.signal.throwIfAborted();
            const payload = {
              sessionId,
              ...(preview ? {preview:true} : {}),
              draft: draftForModel(before, originOccurrences),
              wantModeAdvice: firstDraft === true,
              images: imageResult.images,
              files: fileResult.files,
              fileNames: fileResult.names,
              clientFilesSkipped: fileResult.skipped,
              clientImagesSkipped: imageResult.skipped,
            };
            const response = await fetch('/api/prompt-pilot', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            if (!response.ok) throw new Error(t('state.transport', { status: response.status }));
            const body = await response.json();
            if (controller.signal.aborted || taskStore.ensure(sessionId).controller !== controller) return; if (body?.ok !== true) throw new Error(body?.message ?? t('state.failed'));
            const text = typeof body.text === 'string' ? body.text : '';
            let modeAdvice = null;
            if (body.modeAdvice !== undefined && body.modeAdvice !== null) {
              const advice = body.modeAdvice;
              if (advice && typeof advice.mode === 'string' && /^(?:standard|chat|ptc|minimal|cordis)$/u.test(advice.mode) && typeof advice.reason === 'string' && advice.reason.length > 0) {
                modeAdvice = advice;
              } else if (firstDraft === true) {
                modeAdvice = { mode: null };
              }
            }
            let skillAdvice = null;
            if (body.skillAdvice && typeof body.skillAdvice === 'object') {
              const valid = (list) => Array.isArray(list) && list.every((name) => typeof name === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/iu.test(name));
              if (valid(body.skillAdvice.likely) && valid(body.skillAdvice.possible)) skillAdvice = body.skillAdvice;
            }
            if (text.length === 0) {
              taskStore.patch(sessionId, { restore: null, notice: t('state.noRewrite'), announce: null });
              return;
            }
            // Completion only publishes to its session. Never retain or call the
            // inputActions of the composer that happened to start the request.
            const skipped = [body.imagesSkipped, body.filesSkipped, body.contextImagesSkipped]
              .reduce((sum, count) => sum + (Number.isSafeInteger(count) && count > 0 ? count : 0), 0);
            const projection = draftForModel(before, originOccurrences);
            const suggestion = sanitizeForInsert(text, projection);
            taskStore.patch(sessionId, { result:{ text:suggestion, origin:before, originRev, mount:mount.current,
              preview, projection, attachments:attachmentKey,
              focus: ['question','debug','build','analysis','writing'].includes(body.focus) ? body.focus : 'general',
              evidence: skipped ? t('state.evidenceSkipped', { count:skipped }) : '',
              unchanged:body.kind === 'unchanged' || !suggestion.trim() || suggestion === projection,
              reason:typeof body.reason === 'string' ? t('reason.' + body.reason) : '',
              modeAdvice, skillAdvice }, contextAware:body.mode === 'context', ...(!preview ? {restore:null} : {}) });
          } catch (error) {
            if (taskStore.ensure(sessionId).controller !== controller) return;
            if (controller.signal.aborted) {
              taskStore.patch(sessionId, { announce: t('state.cancelled'), failure: null });
              return;
            }
            taskStore.patch(sessionId, { failure: error instanceof Error ? error.message : String(error) });
          } finally {
            const current = taskStore.ensure(sessionId);
            if (current.controller === controller) taskStore.patch(sessionId, { phase: 'idle', controller: null });
          }
        })();
      };

      const canUndo = !!restore?.inverse && !restore.pending && restore.produced === draft && restore.adviceRev === draftRev && !busy;
      const onClickRef = useRef(null);
      const onClick = canUndo ? undo : run;
      onClickRef.current = onClick;
      useEffect(() => {
        const record = taskStore.ensure(sessionId);
        const trigger = () => onClickRef.current();
        record.trigger = trigger;
        return () => { if (record.trigger === trigger) record.trigger = undefined; };
      }, [sessionId]);

      // Sending consumes the draft. Emptying it manually has the same boundary:
      // the previous original and advice must never leak into the next draft.
      const emptyDraft = draft.trim().length === 0;
      useEffect(() => {
        if (!emptyDraft) return;
        const current = taskStore.ensure(sessionId);
        if (!current.restore && !current.result && !current.controller && current.notice === null && current.failure === null && current.announce === null) return;
        current.controller?.abort();
        taskStore.patch(sessionId, { restore:null, result:null, controller:null, phase:'idle', notice:null, failure:null, announce:null });
      }, [sessionId, emptyDraft, task.restore, task.result, task.controller, task.notice, task.failure, task.announce]);

      const result = task.result;
      const preview = result?.preview && !busy && phase === 'plain' && draft === result.origin
        && (result.mount !== mount.current || draftRev === result.originRev) && attachmentKey === result.attachments ? result : null;
      const closePreview = apply => {
        if (!preview || taskStore.ensure(sessionId).result !== preview || !taskStore.isActive(sessionId)) return;
        // Re-enter the normal revision-checked consumer. Never fetch twice.
        taskStore.patch(sessionId, { result:apply && !preview.unchanged ? {...preview, preview:false} : null });
      };
      useEffect(() => {
        const dialog = previewRef.current;
        if (!preview || !dialog || dialog.open) return;
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.open = true;
        return () => { if (dialog.open) dialog.close?.(); };
      }, [preview]);
      useEffect(() => {
        if (!result || taskStore.ensure(sessionId).result !== result || !taskStore.isActive(sessionId) || phase !== 'plain') return;
        let matches = draft === result.origin && (result.mount !== mount.current || draftRev === result.originRev) && attachmentKey === result.attachments;
        try { matches &&= draftForModel(draft, occurrences) === result.projection; } catch { matches = false; }
        const finish = changes => taskStore.patch(sessionId, { result:null, restore:null, ...changes });
        if (!matches) return finish({ announce:t('state.stale') });
        if (result.preview) return;
        const advice = { modeAdvice:firstDraft ? result.modeAdvice : null, skillAdvice:result.skillAdvice };
        const notice = [result.reason, result.evidence].filter(Boolean).join(' ');
        if (result.unchanged) return finish({ notice:notice || t('state.unchanged'), announce:null, restore:{ produced:draft, adviceRev:draftRev, ...advice } });
        const receipt = replaceDraft(result.text, draft, draftRev);
        if (!receipt.ok) return finish({ failure:t('state.refused') });
        finish({ notice:notice || null, announce:null, restore:{ text:draft, produced:receipt.produced, inverse:receipt, pending:true, beforeRev:draftRev, ...advice } });
      }, [sessionId, result, phase, draft, draftRev, attachmentKey]);

      // Confirm the initial write before offering restore. Afterwards retain the
      // original snapshot across manual text edits; every restore uses a fresh CAS.
      useEffect(() => {
        if (!restore || taskStore.ensure(sessionId).restore !== restore) return;
        if (restore.pending && draft === restore.text && draftRev === restore.beforeRev) return;
        if (!restore.pending && restore.inverse) return;
        if (draft !== restore.produced || (!restore.pending && restore.adviceRev !== draftRev) || (restore.pending && Number.isFinite(restore.inverse.rev) && restore.inverse.rev !== draftRev)) {
          taskStore.patch(sessionId, {restore:null});
        } else if (restore.pending) {
          taskStore.patch(sessionId, {restore:{...restore, pending:false, adviceRev:draftRev}});
        }
      }, [sessionId, restore, draft, draftRev]);

      if (typeof inputActions?.insertText !== 'function' && typeof inputActions?.setDraft !== 'function') return null;


      const visible = true;
      if (!visible || phase !== 'plain') return null;
      // The seat can be mounted by a shell that never ran the plugin effect.
      ensureStyles();

      const mode = busy ? 'busy' : canUndo ? 'undo' : failure !== null ? 'error' : 'idle';
      const baseTitle = busy
        ? t('label.busy')
        : canUndo
          ? t('label.undo')
          : failure !== null
            ? t('state.failedWith', { reason: failure })
            : notice !== null
              ? notice
              : t('label.idle');
      const title = contextAware && !busy ? t('label.contextAware', { base: baseTitle }) : baseTitle;
      const status = announce !== null ? announce : (!busy && notice && !failure ? notice : title);
      const showContextMark = willUseContext && !busy && !canUndo;


      return h('div', {
        className: 'dsh-pp_root dsh-pp-scope',
        'data-prompt-pilot': '1',
        'data-prompt-pilot-surface': 'composer',
        onKeyDown: e => { if(e.key==='Escape') setDismissed(true); },
        onBlur: e => { if(!e.currentTarget.contains(e.relatedTarget)) setDismissed(true); },
        'data-context': showContextMark ? 'true' : 'false',
        'data-notice': failure !== null || notice !== null ? 'true' : 'false',
      },
      h('button', {
        type: 'button',
        className: 'dsh-pp_button',
        ...tipProps(t('tip.' + mode)),
        'aria-busy': busy,
        'data-busy': busy,
        'data-state': mode,
        onMouseDown: (event) => event.preventDefault(),
        onClick: busy ? () => run() : canUndo ? () => undo() : e => run(e?.shiftKey === true),
        onKeyDown: e => {
          hideTip();
          if (!busy && !canUndo && e.shiftKey && e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) run(true);
          }
        },
      },
      h('span', { className: 'dsh-pp_plane' },
        busy ? h(Icon, { size:16 }, h('rect',{x:6,y:6,width:12,height:12,rx:2,fill:'currentColor',stroke:'none'})) : canUndo ? h(UndoIcon, { size: 16 }) : failure !== null ? h(RetryIcon, { size: 16 }) : h(PilotIcon, { size: 16 }),
      ),
      ),
      h('span',{ref:tipRef,popover:'manual',className:'dsh-pp-tip',role:'tooltip','aria-hidden':'true'}),
      preview ? h('dialog', {
        ref:previewRef, className:'dsh-pp-preview', 'aria-label':t('preview.title'),
        onCancel:e => { e.preventDefault(); closePreview(false); },
        onKeyDown:e => e.stopPropagation(),
      },
        h('header',null, h(PilotIcon,{size:18}), h('strong',null,t('preview.title')), h('span',null,t('focus.' + preview.focus))),
        h('div',{className:'dsh-pp-previewBody'},
          h('div',{className:'dsh-pp-previewSource'},
            h('small',null,t('preview.original'),' · ',t('preview.chars',{count:Array.from(preview.projection).length})),
            h('p',null,preview.projection)),
          preview.unchanged ? h('div',{role:'status'},preview.reason || t('state.unchanged'))
            : h('div',{className:'dsh-pp-previewTarget'},
              h('small',null,t('preview.suggestion'),' · ',t('preview.chars',{count:Array.from(preview.text).length})),
              h('p',null,preview.text)),
          preview.evidence ? h('small',null,preview.evidence) : null,
          preview.modeAdvice && firstDraft ? h(ModeStatus,{...preview.modeAdvice,t}) : null,
        ),
        h('footer',null,
          h('button',{type:'button',className:'dsh-pp-btn',onClick:()=>closePreview(false)},t('preview.keep')),
          !preview.unchanged ? h('button',{type:'button',className:'dsh-pp-btn','data-variant':'primary',onClick:()=>closePreview(true)},t('preview.apply')) : null),
      ) : null,
      restore?.inverse && !restore.pending && !busy && !canUndo ? h('button', {type:'button',className:'dsh-pp_skillCopy',...tipProps(t('tip.undo')),onClick:()=>{
        if (taskStore.ensure(sessionId).restore !== restore) return;
        const done=replaceDraft(restore.text,draft,draftRev,restore.inverse);
        taskStore.patch(sessionId,done.ok ? {restore:null,notice:null,failure:null} : {failure:t('state.refused')});
      }},h(UndoIcon,{size:16})) : null,

      (() => {
        const validRestore = !busy && restore !== null && ((restore.pending === true && restore.pendingDraft === draft) || (restore.pending !== true && restore.produced === draft && restore.adviceRev === draftRev));
        const advice = firstDraft === true && validRestore ? restore.modeAdvice : null;
        const skillAdvice = validRestore ? restore.skillAdvice : null;
        const visibleSkillAdvice = skillAdvice ?? {likely:[],possible:[]};
        const message = failure !== null ? failure : (notice !== null && !busy ? notice : null);
        if (!advice && !visibleSkillAdvice.likely.length && !visibleSkillAdvice.possible.length && !failure && !(validRestore && message)) return null;
        return h('div',{className:'dsh-pp_details'},
          h('button',{type:'button',className:'dsh-pp_skillCopy',...tipProps(t('prefs.details')),'aria-expanded':!dismissed,onClick:()=>setDismissed(!dismissed)},'…'),
          !dismissed && h('div', { ref:detailsRef, popover:'manual', className: 'dsh-pp_statusFrame', 'data-tone': failure !== null ? 'error' : 'info', role: failure !== null ? 'alert' : 'status' },
          h('button',{type:'button',className:'dsh-pp_panelClose','aria-label':t('prefs.dismiss'),title:t('prefs.dismiss'),onClick:()=>setDismissed(true)},'\u00D7'),
          advice !== null ? h(ModeStatus, { mode: advice.mode, reason: advice.reason, t }) : null,
          validRestore && (visibleSkillAdvice.likely.length || visibleSkillAdvice.possible.length) ? h(SkillStatus, { skillAdvice:visibleSkillAdvice, t }) : null,
          message !== null ? h('span', { className: 'dsh-pp_notice', 'data-tone': failure !== null ? 'error' : 'info', role: failure !== null ? 'alert' : undefined, title: message }, message) : null,
        ));
      })(),
      h('span', { className: 'dsh-pp-sr', role: 'status', 'aria-live': 'polite' }, status),
      );
    }


    // ======================================================================
    // Keyboard binding (settings row)
    // ======================================================================

    /** The command id this plugin registers with the host shortcuts service. */
    // The host stores user bindings under this public command ID.
    const SHORTCUT_ID = 'prompt-enhance.run';

    /** Which settings row owns which control, for inline save errors. */
    const CONTROL_ROWS = {
      'settings.useCustomModel': 'model',
      'settings.model': 'model',
      'settings.ruleSet': 'ruleSet',
      'settings.context': 'context',
      'settings.images': 'images',
      'settings.files': 'files',
      'settings.shortcutEnabled': 'shortcut',
    };

    /** Composer file policy used only when the settings route cannot be read. */
    const FALLBACK_FILE_POLICY = {
      maxFileBytes: 5 * 1024 * 1024,
      textPreviewChars: 6000,
    };

    /** Whether a value behaves like the host shortcuts service. */
    const usableShortcuts = (candidate) => {
      if (candidate === undefined || candidate === null) return false;
      if (typeof candidate !== 'object' && typeof candidate !== 'function') return false;
      return typeof candidate.register === 'function';
    };

    /** Read a snapshot from a face that may expose it as a method or a value. */
    const readSnapshot = (face, key) => {
      if (face === undefined || face === null) return [];
      try {
        const raw = typeof face.getSnapshot === 'function' ? face.getSnapshot() : face;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.[key])) return raw[key];
      } catch {
        // A throwing getter means not ready; callers treat that as empty.
      }
      return [];
    };

    /** Read the binding revision, tolerating both shapes and any throw. */
    const readRevision = (shortcuts) => {
      try {
        const config = shortcuts?.config;
        const raw = typeof config?.getSnapshot === 'function' ? config.getSnapshot() : config;
        return raw?.revision;
      } catch {
        return undefined;
      }
    };

    /**
     * Read and edit this plugin's keyboard binding through the host service.
     * The host owns the binding: display, persistence, conflict detection.
     * @returns {keys, isDefault, assign, reset, refresh}.
     */
    const useShortcutBinding = (resolveShortcuts, t) => {
      const shortcuts = typeof resolveShortcuts === 'function' ? resolveShortcuts() : resolveShortcuts;
      const [state, setState] = useState({ keys: '', isDefault: true, revision: undefined });

      const refresh = useCallback(() => {
        if (shortcuts === undefined) return;
        try {
          const snapshot = readSnapshot(shortcuts?.catalog, 'commands');
          const row = snapshot.find((entry) => entry?.id === SHORTCUT_ID);
          if (row === undefined) return;
          setState({
            keys: Array.isArray(row.keys) ? row.keys.filter((key) => key !== '+').join('+') : '',
            isDefault: row.modified !== true,
            revision: readRevision(shortcuts),
          });
        } catch {
          // A catalog that is not ready yet leaves the row at its last value.
        }
      }, [shortcuts]);

      const applyEdit = useCallback(async (operation) => {
        if (!usableShortcuts(shortcuts) || typeof shortcuts.edit !== 'function') return { status: 'unavailable' };
        try {
          let result = await shortcuts.edit(operation, readRevision(shortcuts));
          if (result?.status === 'stale') {
            refresh();
            result = await shortcuts.edit(operation, readRevision(shortcuts));
          }
          if (result?.status === 'saved') refresh();
          return result;
        } catch (error) {
          return { status: 'failed', reason: error?.message ?? 'exception' };
        }
      }, [refresh, shortcuts]);

      useEffect(() => {
        refresh();
        // The host may register the service a beat after this section mounts;
        // re-reading a few times covers that window without polling forever.
        let tries = 0;
        const retry = setInterval(() => {
          tries += 1;
          refresh();
          if (tries >= 10) clearInterval(retry);
        }, 120);
        let unsubscribe;
        try {
          if (typeof shortcuts?.catalog?.subscribe === 'function') unsubscribe = shortcuts.catalog.subscribe(refresh);
        } catch {
          // No subscription means the row does not live-update; it still works.
        }
        return () => {
          clearInterval(retry);
          if (typeof unsubscribe === 'function') unsubscribe();
        };
      }, [refresh, shortcuts]);

      const assign = useCallback(async (binding) => {
        if (!usableShortcuts(shortcuts)) return t('settings.shortcut.unavailable');
        try {
          const described = typeof shortcuts.describeBinding === 'function' ? shortcuts.describeBinding(binding) : undefined;
          if (described?.issue !== null && described?.issue !== undefined) {
            return t('settings.shortcut.rejected', { reason: described.issue });
          }
          const conflicts = (described?.conflicts ?? [])
            .filter((id) => id !== SHORTCUT_ID)
            .map((id) => {
              const snapshot = readSnapshot(shortcuts?.catalog, 'commands');
              const row = snapshot.find((entry) => entry?.id === id);
              const label = typeof row?.label === 'function' ? row.label() : row?.label;
              return label ?? id;
            });
          if (conflicts.length > 0) return t('settings.shortcut.conflict', { commands: conflicts.join('、') });
          const result = await applyEdit({ type: 'set', id: SHORTCUT_ID, binding });
          if (result !== undefined && result?.status !== 'saved') {
            return t('settings.shortcut.rejected', { reason: result?.status ?? 'no-status' });
          }
          return null;
        } catch (error) {
          return t('settings.shortcut.rejected', { reason: error?.message ?? 'exception' });
        }
      }, [applyEdit, shortcuts, t]);

      const reset = useCallback(async () => {
        if (!usableShortcuts(shortcuts)) return t('settings.shortcut.unavailable');
        try {
          const result = await applyEdit({ type: 'reset', id: SHORTCUT_ID });
          if (result !== undefined && result?.status !== 'saved') {
            return t('settings.shortcut.rejected', { reason: result?.status ?? 'no-status' });
          }
          return null;
        } catch (error) {
          return t('settings.shortcut.rejected', { reason: error?.message ?? 'exception' });
        }
      }, [applyEdit, shortcuts, t]);

      return { keys: state.keys, isDefault: state.isDefault, assign, reset, refresh };
    };


    // ======================================================================
    // Settings page
    // ======================================================================

    /**
     * SettingsSection — the plugin page in the Settings sidebar.
     *
     * Values live in the host profile entry, so a saved choice survives a
     * restart. The page reads once on mount, writes per control, and reports a
     * failure inline next to the control the user touched.
     */
    const projectHome = 'https://github.com/asterdot/dsh-prompt-pilot';
    async function preferencesRequest(signal, patch) {
      const options = { signal, credentials:'same-origin', cache:'no-store' };
      if (patch) Object.assign(options,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(patch)});
      const response = await fetch('/api/prompt-pilot/settings', options);
      const data = await response.json();
      if (!response.ok || data?.ok !== true || !data.values) throw Error(data?.message || 'HTTP ' + response.status);
      return data;
    }

    function SettingsSection({ t, getRemote, getShortcuts }) {
      const tr = key => key.startsWith('context.') ? t(key) : key === 'composer.images' ? t('context.composerImages') : key === 'composer.files' ? t('context.composerFiles') : t('prefs.' + key);
      const [data,setData] = useState(null), [issue,setIssue] = useState(null), [attempt,reload] = useState(0);
      const [notice,report] = useState(''), [models,setModels] = useState(null), [recording,record] = useState(false);
      const [bindingError,setBindingError] = useState(''), [confirming,setConfirming] = useState(false);
      const [countDrafts,setCountDrafts] = useState({});
      const life = useRef(null), saveQueue = useRef(Promise.resolve()), pendingWrites = useRef(0);
      const optimistic = useRef({}), confirmed = useRef(null), writeId = useRef(0), lastWriteFailed = useRef(false);
      const shortcut = useShortcutBinding(getShortcuts,t);
      useEffect(() => {
        const ctl = new AbortController(); life.current = ctl;
        setIssue(null); report(''); setModels(null);
        preferencesRequest(ctl.signal).then(x=>{if(!ctl.signal.aborted){confirmed.current=x.values;optimistic.current={};setData(x)}},err=>{if(!ctl.signal.aborted)setIssue({message:err.message})});
        (async () => {
          let groups;
          try {
            const response = await getRemote().catalog();
            if (response?.ok) groups = response.value?.groups;
          } catch { /* Some clients have no usable models bridge. */ }
          if (!ctl.signal.aborted && !groups?.length) {
            try {
              const response = await fetch('/api/prompt-pilot/settings?scope=models',{signal:ctl.signal,credentials:'same-origin'});
              if (response.ok) groups = (await response.json()).groups;
            } catch { /* Offer a retry without changing the selected route. */ }
          }
          if (!ctl.signal.aborted) setModels(Array.isArray(groups) && groups.length ? groups : false);
        })();
        return ()=>ctl.abort();
      },[attempt]);
      async function save(patch) {
        if(!life.current || life.current.signal.aborted)return;
        const {signal}=life.current, requested={...patch}, id=++writeId.current;
        for(const [key,value] of Object.entries(requested))optimistic.current[key]={value,id};
        pendingWrites.current++;lastWriteFailed.current=false;report('saving');setIssue(null);
        setData(prev=>prev?({...prev,values:{...prev.values,...requested}}):prev);
        const queued=saveQueue.current.catch(()=>{}).then(async()=>{
          if(signal.aborted)return;
          try {
            const result=await preferencesRequest(signal,requested);
            if(signal.aborted)return;
            confirmed.current={...confirmed.current,...requested};
            for(const key of Object.keys(requested))if(optimistic.current[key]?.id===id)delete optimistic.current[key];
            const pending=Object.fromEntries(Object.entries(optimistic.current).map(([key,item])=>[key,item.value]));
            setData(prev=>({...prev,values:{...prev.values,...result.values,...pending}}));
            taskStore.setShortcutAllowed((pending.shortcutEnabled??confirmed.current.shortcutEnabled)===true);
          } catch(err) {
            if(!signal.aborted){
              const failedPatch=Object.fromEntries(Object.keys(requested).filter(key=>optimistic.current[key]?.id===id).map(key=>[key,requested[key]]));
              for(const key of Object.keys(failedPatch))delete optimistic.current[key];
              const pending=Object.fromEntries(Object.entries(optimistic.current).map(([key,item])=>[key,item.value]));
              setData(prev=>prev?({...prev,values:{...prev.values,...confirmed.current,...pending}}):prev);
              taskStore.setShortcutAllowed((pending.shortcutEnabled??confirmed.current?.shortcutEnabled)===true);
              if(Object.keys(failedPatch).length){lastWriteFailed.current=true;setIssue({message:err.message,patch:failedPatch});}
            }
          }
        }).finally(()=>{
          pendingWrites.current=Math.max(0,pendingWrites.current-1);
          if(!signal.aborted&&pendingWrites.current===0)report(lastWriteFailed.current?'':'saved');
        });
        saveQueue.current=queued;
        return queued;
      }
      const values=data?.values ? {contextEnabled:data.values.referenceContext??true,composerImages:data.values.referenceImages??false,composerFiles:data.values.referenceFiles??false,contextImages:false,contextFileContents:false,referenceContext:true,referenceImages:false,referenceFiles:false,shortcutEnabled:false,...data.values} : null;
      // The settings page can be mounted on its own; make sure the stylesheet
      // exists before any of this markup paints.
      ensureStyles();
      const link=(href,key,className='dsh-pp-feedbackLink')=>h('a',{href,target:'_blank',rel:'noopener noreferrer',className},tr(key));
      const button=(label,action,props={})=>h('button',{type:'button',className:'dsh-pp-btn',onClick:action,...props},label);
      // A switch is a real checkbox: native keyboard and form semantics, restyled
      // through its sibling track. It stays the first child of its label so the
      // settings contract (label > checkbox) keeps holding.
      const toggle=(key,title,hint)=>h('label',{className:'dsh-pp-toggle',key},
        h('input',{type:'checkbox',className:'dsh-pp-switchInput',checked:!!values[key],onChange:e=>save({[key]:e.target.checked})}),
        h('span',{className:'dsh-pp-switchTrack','aria-hidden':'true'}),
        h('span',{className:'dsh-pp-toggleCopy'},h('span',{className:'dsh-pp-toggleTitle'},tr(title)),hint&&h('span',{className:'dsh-pp-hint'},tr(hint))));
      const row=(...children)=>h('div',{className:'dsh-pp-row'},...children);
      const countControl=(labelKey,value,patchKey,commit)=>h('div',{className:'dsh-pp-count'},
        h('span',null,tr(labelKey)),
        h('input',{type:'number',className:'dsh-pp-countInput',inputMode:'numeric',min:0,step:1,value:Object.hasOwn(countDrafts,patchKey)?countDrafts[patchKey]:value,'aria-label':tr(labelKey),onChange:e=>{
          const raw=e.target.value;
          if(raw===''||!/^\d+$/u.test(raw)){setCountDrafts(prev=>({...prev,[patchKey]:raw}));return;}
          const n=Number(raw);
          if(Number.isSafeInteger(n)&&n>=0){setCountDrafts(prev=>{const next={...prev};delete next[patchKey];return next;});commit(n);}
          else setCountDrafts(prev=>({...prev,[patchKey]:raw}));
        },onBlur:()=>setCountDrafts(prev=>{if(!Object.hasOwn(prev,patchKey))return prev;const next={...prev};delete next[patchKey];return next;})}));
      // One source per row: switch and copy on the left, its limit in the right
      // rail, so a count never drifts onto a second line.
      const source=(key,title,hint,countKey,countValue,patchKey)=>row(
        toggle(key,title,hint),
        values[key] ? h('div',{className:'dsh-pp-rail'},countControl(countKey,countValue,patchKey,n=>save({[patchKey]:n}))) : null);
      const fieldset=(legendKey,...children)=>h('fieldset',{className:'dsh-pp-fieldset'},h('legend',{className:'dsh-pp-sr'},tr(legendKey)),...children);
      const selectRow=(labelKey,hint,value,onChange,choices,disabled=false)=>row(
        h('div',{className:'dsh-pp-rowLabel'},h('span',{className:'dsh-pp-toggleTitle'},tr(labelKey)),hint&&h('span',{className:'dsh-pp-hint'},hint)),
        h('div',{className:'dsh-pp-rail'},h('span',{className:'dsh-pp-selectWrap'},h('select',{className:'dsh-pp-select','aria-label':tr(labelKey),value,onChange:e=>onChange(e.target.value),disabled},choices))));
      const modelChoices=[h('option',{key:'session',value:''},tr('follow'))];
      for(const provider of models||[])modelChoices.push(h('optgroup',{key:provider.id,label:provider.name||provider.id},(provider.models||[]).map(m=>h('option',{key:m.id,value:JSON.stringify([provider.id,m.id])},m.name||m.id))));
      const confirmReset=()=>{setConfirming(false);shortcut.reset().then(setBindingError);};
      return h('section',{className:'dsh-pp-settings dsh-pp-scope','data-prompt-pilot-surface':'settings'},
        h('h2',{className:'dsh-pp-sr'},tr('title')),
        h('header',{className:'dsh-pp-settingsHead'},
          h('span',{className:'dsh-pp-brandIcon','aria-hidden':'true'},h(PilotIcon,{size:15})),
          h('p',{className:'dsh-pp-settingsIntro'},tr('intro')),
          h('span',{className:'dsh-pp-meta'},
            link(projectHome+'/issues','feedback'),
            link(projectHome,'project','dsh-pp-projectLink'),
            data?.about?.version ? h('span',{className:'dsh-pp-version'},'v'+data.about.version) : null)),
        issue&&h('div',{className:'dsh-pp-alert',role:'alert'},
          h('p',{className:'dsh-pp-alertText'},tr(issue.patch?'failure':'loadError')+' '+issue.message),
          button(tr('retry'),()=>issue.patch?save(issue.patch):reload(v=>v+1))),
        h('div',{className:'dsh-pp-statusLine',role:'status','aria-live':'polite','data-state':notice||'idle'},notice?tr(notice):(!values&&!issue?tr('loading'):'')),
        !values&&!issue ? h('div',{className:'dsh-pp-skeleton','aria-hidden':'true'},[0,1,2,3].map(i=>h('div',{key:i,className:'dsh-pp-skeletonRow'}))) : null,
        values&&h('div',{className:'dsh-pp-group'},
          h('h3',{className:'dsh-pp-groupTitle'},tr('group.rewrite')),
          fieldset('strategy',selectRow('strategy',tr(values.ruleSet+'Hint'),values.ruleSet,id=>save({ruleSet:id}),['legacy','intent-first','workbuddy'].map(k=>h('option',{key:k,value:k},tr(k))))),
          fieldset('model',selectRow('model',models===false?tr('catalog'):null,values.useCustomModel&&values.enhanceModel?JSON.stringify([values.enhanceProvider,values.enhanceModel]):'',raw=>{const [enhanceProvider,enhanceModel]=raw?JSON.parse(raw):['',''];save({useCustomModel:!!raw,enhanceProvider,enhanceModel})},modelChoices,!models),models===false&&row(h('div',{className:'dsh-pp-rail'},button(tr('retry'),()=>reload(v=>v+1)))))),
        values&&h('div',{className:'dsh-pp-group'},
          h('h3',{className:'dsh-pp-groupTitle'},tr('group.sources')),
          fieldset('context.group',
            row(toggle('contextEnabled','context.enabled','contextHint')),
            values.contextEnabled&&h('div',{className:'dsh-pp-sub'},
              source('contextImages','context.images','context.imagesHint','context.imageCount',values.contextImageCount??2,'contextImageCount'),
              source('contextFileContents','context.files','context.filesHint','context.fileCount',values.contextFileCount??2,'contextFileCount'))),
          fieldset('composer.images',source('composerImages','context.includeImages','imagesHint','context.imageCount',values.composerImageCount??2,'composerImageCount')),
          fieldset('composer.files',source('composerFiles','context.includeFileContents','filesHint','context.fileCount',values.composerFileCount??2,'composerFileCount'))),
        values&&h('div',{className:'dsh-pp-group'},
          h('h3',{className:'dsh-pp-groupTitle'},tr('group.controls')),
          fieldset('shortcut',
            row(toggle('shortcutEnabled','enabled')),
            row(h('div',{className:'dsh-pp-rowLabel'},h('span',{className:'dsh-pp-toggleTitle'},tr('binding'))),
              h('div',{className:'dsh-pp-rail'},
                button(recording?tr('escape'):shortcut.keys||tr('record'),()=>{record(!recording);setBindingError('');setConfirming(false);},{className:'dsh-pp-btn dsh-pp-binding','data-recording':recording?'true':'false',disabled:!values.shortcutEnabled,onKeyDown:e=>{if(!recording)return;e.preventDefault();e.stopPropagation();if(e.code==='Escape'){record(false);return;}if(BARE_MODIFIERS.test(e.code))return;record(false);shortcut.assign(comboFromEvent(e)).then(setBindingError);}}),
                button(tr('reset'),()=>setConfirming(true),{disabled:!values.shortcutEnabled||shortcut.isDefault}))),
            confirming&&h('div',{className:'dsh-pp-confirm',role:'alertdialog','aria-label':tr('confirmReset'),onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation();setConfirming(false);}}},
              h('p',{className:'dsh-pp-confirmText'},tr('confirmReset')),
              h('div',{className:'dsh-pp-confirmActions'},
                button(tr('confirmNo'),()=>setConfirming(false)),
                button(tr('confirmYes'),confirmReset,{'data-variant':'primary'}))),
            bindingError&&h('p',{className:'dsh-pp-fieldError',role:'alert'},bindingError))),
        !!data?.changelog?.length&&h('section',{className:'dsh-pp-notes'},
          h('h3',{className:'dsh-pp-groupTitle'},tr('notes')),
          data.changelog.map((v,i)=>h('details',{className:'dsh-pp-note',key:v.version,open:i===0},
            h('summary',{className:'dsh-pp-noteHead'},
              h('span',{className:'dsh-pp-noteVersion'},'v'+v.version),
              i===0?h('span',{className:'dsh-pp-noteTag'},tr('latest')):null,
              h('span',{className:'dsh-pp-noteChevron','aria-hidden':'true'})),
            h('ul',{className:'dsh-pp-noteItems'},v.items.map((s,j)=>h('li',{key:j},s)))))));
    }

    // ======================================================================
    // Plugin entry
    // ======================================================================


    // Test seam: unit tests invoke the factory with a stub environment and read
    // the pure helpers back through this hook. It never runs in the browser —
    // no host code sets window.__promptPilotTestHooks.
    if (typeof window !== 'undefined' && window.__promptPilotTestHooks !== null && typeof window.__promptPilotTestHooks === 'object') {
      Object.assign(window.__promptPilotTestHooks, {
        chipEntries,
        draftForModel,
        sanitizeForInsert,
        planDraftReplacement,
        stripChipLabels,
        shortenAttachmentLabel,
        comboFromEvent,
        isBindable,
        formatCombo,
        matchesCombo,
        decodeComposerText,
        makeComposerTextPreview,
        safeComposerFileName,
        bytesToBase64,
        taskStore,
      });
    }

    return {
      name: 'dsh-prompt-pilot',
      // The picker can use the host route when the models bridge is absent.
      // Neither a missing catalog nor a missing keyboard service blocks editing.
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(installStyles, 'dsh-prompt-pilot: styles');
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH_DICT, en: EN_DICT }), 'dsh-prompt-pilot: dictionaries');
        try { sessionService = ctx.get('sessions'); } catch { sessionService = undefined; }
        conversationResolver = () => resolveConversation(ctx);

        // The composer seat. conversation.input.right is a list slot sorted by
        // order ascending; 50 keeps the seat in the right-hand group without
        // fighting other plugins over the first position.
        ctx.slots.inject('conversation.input.right', () =>
          ctx.slots.register({ name: 'conversation.input.right', id: 'prompt-pilot', order: 50, locale: NS }, EnhanceControl),
        );

        const t = ctx.locale.bind(NS);
        const getModelsRemote = () => ctx.get?.('remote:models') ?? ctx.remote?.models;
        const getShortcuts = () => (typeof ctx.get === 'function' ? ctx.get('shortcuts') : ctx.shortcuts);
        // One stable component identity: a per-render wrapper would remount the
        // section on every parent render and reset its hook state.
        const Section = (props) => h(SettingsSection, { ...props, t, getRemote: getModelsRemote, getShortcuts });
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            { name: 'settings.section', id: 'prompt-pilot', order: 50, label: () => t('nav'), locale: NS },
            Section,
          ),
        );

        // Keyboard command. Registered through the host so the default works
        // immediately, the override persists in the profile, and a clashing
        // combination is rejected with the colliding command's name.
        // resolve() is what dispatch invokes; run is kept for direct callers.
        ctx.inject(['shortcuts'], (scope) => {
          scope.effect(() => {
            try {
              const shortcutsFace = scope.shortcuts;
              if (typeof shortcutsFace?.register !== 'function') return undefined;
              const runCommand = () => {
                if (taskStore.shortcutAllowed() !== true) return;
                const trigger = taskStore.activeTrigger();
                if (trigger !== undefined) {
                  taskStore.markHostFire();
                  trigger();
                }
              };
              const dispose = shortcutsFace.register({
                id: SHORTCUT_ID,
                label: () => t('shortcut.run'),
                aliases: ['prompt pilot', 'enhance prompt', 'rewrite prompt'],
                defaults: {
                  'desktop:windows': { code: 'KeyE', modifiers: ['primary'] },
                  'desktop:macos': { code: 'KeyE', modifiers: ['primary'] },
                  'web:windows': { code: 'KeyE', modifiers: ['primary', 'alt'] },
                  'web:macos': { code: 'KeyE', modifiers: ['primary', 'alt'] },
                },
                resolve: () => taskStore.shortcutAllowed() && taskStore.activeTrigger()
                  ? { status: 'handled', run: runCommand } : { status: 'pass' },
                run: runCommand,
                regions: ['page', 'editable', 'terminal'],
                modals: [],
              });
              return dispose;
            } catch {
              // A throw here is swallowed by the effect wrapper; the keydown
              // fallback below still serves the shortcut.
              return undefined;
            }
          }, 'dsh-prompt-pilot: shortcut');
        });

        // Keyboard fallback. The host owns the binding, but whether its catalog
        // actually dispatches depends on the runtime; watching the key directly
        // keeps the shortcut working. Double-fire is prevented three ways: the
        // host path marks markHostFire first, a handled event arrives with
        // defaultPrevented, and this listener runs in the bubble phase.
        ctx.effect(() => {
          if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined;

          const resolvedBinding = () => {
            try {
              const face = typeof ctx.get === 'function' ? ctx.get('shortcuts') : ctx.shortcuts;
              const snapshot = readSnapshot(face?.catalog, 'commands');
              const row = Array.isArray(snapshot) ? snapshot.find((entry) => entry.id === SHORTCUT_ID) : undefined;
              return row?.binding ?? undefined;
            } catch {
              return undefined;
            }
          };

          const evaluate = (event) => {
            if (event.defaultPrevented) return 'prevented';
            if (taskStore.shortcutAllowed() !== true) return 'gate';
            if (taskStore.hostFiredRecently()) return 'host-recent';
            const candidate = comboFromEvent(event);
            if (BARE_MODIFIERS.test(candidate.code ?? '')) return 'modifier-only';
            const target = resolvedBinding();
            if (target === undefined) return 'no-target';
            if (!matchesCombo(candidate, target)) return 'mismatch';
            if (taskStore.activeTrigger() === undefined) return 'no-trigger';
            return null;
          };

          const onKey = (event) => {
            const verdict = evaluate(event);
            if (verdict !== null) return;
            event.preventDefault();
            taskStore.activeTrigger()();
          };

          window.addEventListener('keydown', onKey);
          return () => {
            window.removeEventListener('keydown', onKey);
          };
        }, 'dsh-prompt-pilot: shortcut fallback');
      },
    };
  },
});
