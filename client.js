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

    /** Same outline as icon.svg, with a solid glint to survive toolbar scaling. */
    const PilotIcon = props => h(Icon, { strokeWidth:1.85, ...props },
      h('path', { d:'M3 21 5.2 10.9 10 8.5l5.5 5.5-2.4 4.8L3 21Zm0 0 5.7-5.7M12.4 6.1l5.5 5.5' }),
      h('circle', { cx:9.7, cy:14.3, r:1.45, fill:'currentColor', stroke:'none' }),
      h('path', { d:'M19 1q.65 3.3 4 4-3.35.7-4 4-.65-3.3-4-4 3.35-.7 4-4Z', strokeWidth:1, fill:'currentColor' }),
    );

    const glyphs = {
      workbuddy: 'm10 3 2.15 6.85L19 12l-6.85 2.15L10 21l-2.15-6.85L1 12l6.85-2.15L10 3ZM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4',
      legacy: 'M13.5 6.5 17 3a2.83 2.83 0 1 1 4 4L9 19l-6 2 2-6 8.5-8.5Zm0 0 4 4M15 21h6',
      'intent-first': 'M4 7V4h3m10 0h3v3m0 10v3h-3M7 20H4v-3m4-7h8m-8 4h5',
      check: 'm5 12 4.5 4.5L19 7',
      model: 'm12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5m-9 5L3 7m9 5v10M7.5 4.5l9 5',
      chat: 'M20.5 12a8 8 0 0 1-8.5 8 10 10 0 0 1-4.2-.9L3 20.5l1.25-4.75A8.7 8.7 0 1 1 20.5 12ZM8 10h8m-8 4h5',
      draft: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8m-8 4h5',
      image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 13 5-5 4 4 4-5 5 6M15 8h.01',
      file: 'M7.5 12.5 14 6a3 3 0 1 1 4 4L10 18a5 5 0 1 1-7-7l8-8m-1 11 6-6',
      keyboard: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 4h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8',
      warning: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 7v6m0 3.15v.1',
      info: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 16v-4.5M12 7.8v.2',
      close: 'm6 6 12 12M6 18 18 6',
      chevron: 'm6 9 6 6 6-6',
      external: 'M6 18 18 6M7 6h11v11',
      history: 'M3.5 11a8.5 8.5 0 1 1 1 5m-1-9v4h4M12 7v5l3 2',
      save: 'M7 18a5 5 0 0 1-1-9.9A6.5 6.5 0 0 1 18 9a4.5 4.5 0 1 1 0 9M9 14l2.3 2.3L16 11.5',
    };
    const glyph = (name, size = 16) => h(Icon, { size }, h('path', { d:glyphs[name] }));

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
    const CSS = `
      .dsh-pp-scope {
        --pp-text:var(--dsw-alias-label-primary,#1e2838);
        --pp-text2:var(--dsw-alias-label-secondary,#5c6677);
        --pp-border:var(--dsw-alias-border-l1,rgba(78,96,126,.18));
        --pp-border2:var(--dsw-alias-border-l2,rgba(78,96,126,.29));
        --pp-fill:var(--dsw-alias-fill-secondary,rgba(80,100,132,.085));
        --pp-bg:var(--dsw-alias-bg-base,#fff);
        --pp-brand:var(--dsw-alias-brand-primary,#346bea);
        --pp-muted:color-mix(in srgb,var(--pp-text2) 84%,var(--pp-text));
        --pp-on:color-mix(in srgb,var(--pp-brand) 76%,var(--pp-text));
        --pp-brand-soft:color-mix(in srgb,var(--pp-brand) 10%,transparent);
        --pp-tint:color-mix(in srgb,var(--pp-text) 3%,transparent);
        --pp-danger:color-mix(in srgb,var(--dsw-alias-state-error-primary,#de314b) 65%,var(--pp-text));
        --pp-ok:color-mix(in srgb,var(--dsw-alias-state-success-primary,#118360) 58%,var(--pp-text));
        color:var(--pp-text);
      }
      @media (prefers-color-scheme:dark) {
        .dsh-pp-scope {
          --pp-text:var(--dsw-alias-label-primary,#ecf0f6);
          --pp-text2:var(--dsw-alias-label-secondary,#aab5c7);
          --pp-border:var(--dsw-alias-border-l1,rgba(215,230,255,.16));
          --pp-border2:var(--dsw-alias-border-l2,rgba(215,230,255,.26));
          --pp-fill:var(--dsw-alias-fill-secondary,rgba(220,234,255,.09));
          --pp-bg:var(--dsw-alias-bg-base,#20242c);
          --pp-brand:var(--dsw-alias-brand-primary,#719aff);
          --pp-ok:color-mix(in srgb,var(--dsw-alias-state-success-primary,#43bc91) 60%,var(--pp-text));
          --pp-danger:color-mix(in srgb,var(--dsw-alias-state-error-primary,#fc6278) 65%,var(--pp-text));
        }
      }
      .dsh-pp-scope *, .dsh-pp-scope *::before, .dsh-pp-scope *::after { box-sizing:border-box }
      .dsh-pp-scope svg { flex:none; display:block }
      .dsh-pp-scope :is(button,a,summary,select):focus-visible {
        outline:2px solid var(--pp-brand); outline-offset:3px; border-radius:7px;
      }
      .dsh-pp-sr {
        position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden;
        clip-path:inset(50%); white-space:nowrap; border:0;
      }
      /* Composer. Use a single, quiet split control when details are available. */
      .dsh-pp_root {
        display:inline-flex; position:relative; align-items:center; flex:none; border-radius:9px;
        margin-inline:2px; vertical-align:middle; font-size:12px; line-height:1;
      }
      .dsh-pp_root button {
        appearance:none; display:inline-flex; justify-content:center; align-items:center; gap:5px; flex:none;
        font:inherit; line-height:1.3; cursor:pointer; color:var(--pp-muted); border:0; background:transparent;
        padding:0; margin:0; border-radius:8px; transition:background-color .16s,color .16s;
      }
      .dsh-pp_root .dsh-pp_button,.dsh-pp_root .dsh-pp_skillCopy,.dsh-pp_root .dsh-pp_more {
        width:30px; height:28px; position:relative; color:var(--pp-on); border-radius:9px;
      }
      .dsh-pp_root .dsh-pp_plane { display:grid; place-items:center; transition:transform .14s }
      .dsh-pp_plane > * { grid-area:1 / 1 }
      .dsh-pp_root .dsh-pp_button[data-state="idle"] { color:var(--pp-brand) }
      .dsh-pp_root .dsh-pp_button[aria-disabled="true"] { color:var(--pp-text2); opacity:.64; cursor:default }
      .dsh-pp_root:is([data-notice="true"],[data-state="undo"]) { background:var(--pp-brand-soft) }
      .dsh-pp_root[data-state="error"] { background:var(--pp-fill) }
      .dsh-pp_root[data-state="error"] :is(.dsh-pp_button,.dsh-pp_more) { color:var(--pp-muted) }
      .dsh-pp_root[data-notice="true"] > .dsh-pp_button { border-radius:9px 0 0 9px }
      .dsh-pp_root .dsh-pp_skillCopy { color:var(--pp-muted) }
      .dsh-pp_details { display:inline-flex; align-items:center; position:relative }
      .dsh-pp_root .dsh-pp_more { width:23px; border-radius:0 9px 9px 0 }
      .dsh-pp_more::before {
        content:""; position:absolute; height:12px; width:1px; left:0; background:currentColor; opacity:.23;
      }
      .dsh-pp_more svg { transition:transform .16s; stroke-width:2 }
      .dsh-pp_more[aria-expanded="true"] svg { transform:rotate(180deg) }
      .dsh-pp_root button:not([aria-disabled="true"]):hover,.dsh-pp_root button[aria-expanded="true"] {
        background:var(--pp-brand-soft); color:var(--pp-on);
      }
      .dsh-pp_root button:not([aria-disabled="true"]):active .dsh-pp_plane { transform:scale(.88) }
      .dsh-pp_root .dsh-pp_button[data-busy="true"],.dsh-pp_root .dsh-pp_button[data-busy="true"]:hover {
        background:var(--dsw-alias-brand-primary,#315fca);color:#fff;
      }
      .dsh-pp_button[data-context="true"]::after,.dsh-pp_button[data-state="error"]::after {
        content:""; position:absolute; bottom:4px; right:3px; width:5px; height:5px; border-radius:50%;
        background:var(--pp-brand); box-shadow:0 0 0 1.4px var(--pp-bg); pointer-events:none;
      }
      .dsh-pp_button[data-state="error"]::after { background:#ee8541 }
      .dsh-pp_done { display:none }
      @media (prefers-reduced-motion:no-preference) {
        .dsh-pp_button[data-state="undo"] .dsh-pp_plane > svg { animation:dsh-pp-undo .85s ease-out }
        .dsh-pp_done { display:block; color:var(--pp-ok); opacity:0; animation:dsh-pp-done .85s ease-out }
        .dsh-pp_done svg { stroke-width:2.6 }
        @keyframes dsh-pp-done { 0%,76% { opacity:1 } 100% { opacity:0; transform:scale(.8) } }
        @keyframes dsh-pp-undo { 0%,76% { opacity:0 } 100% { opacity:1 } }
      }
      .dsh-pp-progress { transform-origin:center; animation:dsh-pp-spin 1s linear infinite }
      @keyframes dsh-pp-spin { to { transform:rotate(360deg) } }
      .dsh-pp-tip[popover] {
        position:fixed; inset:auto; margin:0; box-sizing:border-box; width:max-content;
        max-width:calc(100vw - 16px); white-space:normal; padding:6px 10px; border:0;
        border-radius:7px; background:var(--pp-text); color:var(--pp-bg); box-shadow:0 3px 12px rgb(0 0 0 / 13%);
        font:500 12px/18px system-ui,sans-serif; text-align:center; overflow-wrap:anywhere;
        pointer-events:none; user-select:none;
      }
      .dsh-pp_statusFrame {
        position:absolute; bottom:calc(100% + 8px); right:0; z-index:40; width:min(306px,calc(100vw - 20px));
        max-height:min(52vh,410px); overflow:auto; overscroll-behavior:contain; padding:12px;
        display:grid; grid-template-columns:26px minmax(0,1fr); align-items:start; gap:3px 10px;
        background:var(--pp-bg); color:var(--pp-text); border:1px solid var(--pp-border); border-radius:14px;
        box-shadow:0 2px 4px rgb(18 30 56 / 4%),0 8px 24px rgb(18 30 56 / 10%);
        white-space:normal; overflow-wrap:anywhere; text-align:start; user-select:text; font:400 13px/1.55 system-ui,sans-serif;
      }
      .dsh-pp_statusFrame[popover] { position:fixed; inset:auto; margin:0 }
      .dsh-pp-tip:not(:popover-open),.dsh-pp_statusFrame[popover]:not(:popover-open) { display:none }
      .dsh-pp_emblem {
        width:26px; height:26px; display:grid; place-items:center; border-radius:50%;
        background:var(--pp-brand-soft); color:var(--pp-on);
      }
      .dsh-pp_statusFrame[data-tone="error"] .dsh-pp_emblem {
        color:var(--pp-danger); background:color-mix(in srgb,var(--pp-danger) 9%,transparent);
      }
      .dsh-pp_statusFrame[data-tone="success"] .dsh-pp_emblem {
        color:var(--pp-ok); background:color-mix(in srgb,var(--pp-ok) 10%,transparent);
      }
      .dsh-pp_panelHead,.dsh-pp_skillHead { display:flex; align-items:center; gap:8px; min-height:26px }
      .dsh-pp_panelHead strong,.dsh-pp_skillHead strong,.dsh-pp_modeName { font-weight:600 }
      .dsh-pp-focus { font-size:12px; color:var(--pp-muted) }
      .dsh-pp_root .dsh-pp_panelClose { margin:0 -3px 0 auto; width:24px; height:24px; border-radius:6px }
      .dsh-pp_route {
        grid-column:1/-1; display:flex; align-items:center; gap:7px; min-width:0;
        border-top:1px solid var(--pp-border); margin-top:5px; padding:9px 2px 0;
        color:var(--pp-muted); font-size:12px; line-height:1.45; overflow-wrap:anywhere;
      }
      .dsh-pp_route bdi { min-width:0; text-align:start; font:inherit }
      .dsh-pp_notice { grid-column:2; padding-bottom:2px; color:var(--pp-muted) }
      .dsh-pp_modeReason,.dsh-pp_skillTier { color:var(--pp-muted); font-size:12px }
      .dsh-pp_modeLine,.dsh-pp_skillBox { grid-column:1/-1; display:grid; gap:5px; min-width:0; padding:6px 2px 2px }
      .dsh-pp_skillBox:not(:first-child) { border-top:1px solid var(--pp-border); margin-top:5px }
      .dsh-pp_modeName { color:var(--pp-on) }
      .dsh-pp_skillLine { display:flex; align-items:baseline; gap:8px; min-width:0 }
      .dsh-pp_skillTier { flex:none }
      .dsh-pp_skillNames { display:flex; flex-wrap:wrap; gap:4px; min-width:0 }
      .dsh-pp_skillNames code { font-size:11.5px; background:var(--pp-fill); color:var(--pp-text); padding:2px 6px; border-radius:5px }
      .dsh-pp_root .dsh-pp_copyBtn { margin-left:auto; padding:4px 6px; color:var(--pp-on); font-size:12px }
      /* Preferences. The host owns the page title, margins and theme. */
      .dsh-pp-settings {
        container:pilot-settings / inline-size; display:flex; flex-direction:column; width:min(100%,740px);
        min-width:0; line-height:1.5; font-size:13px; text-align:start; overflow-wrap:anywhere;
      }
      .dsh-pp-settings :is(h2,h3,p,fieldset,legend) { padding:0; margin:0; border:0; min-width:0; color:inherit; line-height:inherit }
      .dsh-pp-settings :is(h2,h3).dsh-pp-heading { font-size:15px; font-weight:630; letter-spacing:normal }
      .dsh-pp-settings strong { font-size:13px; font-weight:600 }
      .dsh-pp-settings :is(button,select,input) { font:inherit; color:inherit; margin:0; accent-color:var(--pp-brand) }
      .dsh-pp-settings :is(label[for],summary,button:not(:disabled),select:not(:disabled)) { cursor:pointer }
      .dsh-pp-settingsHead,.dsh-pp-statusLine,.dsh-pp-row,.dsh-pp-model,.dsh-pp-sourceHead,.dsh-pp-source,.dsh-pp-bindings {
        display:flex; align-items:center; justify-content:space-between; gap:12px;
      }
      .dsh-pp-settingsHead { margin-bottom:12px }
      .dsh-pp-statusLine { gap:5px; color:var(--pp-muted); font-size:12px; flex:none }
      .dsh-pp-statusLine[data-state="saved"] { color:var(--pp-ok) }
      .dsh-pp-statusLine .dsh-pp-progress { width:12px; height:12px; border:1.5px solid var(--pp-brand); border-right-color:transparent; border-radius:50% }
      .dsh-pp-choices {
        display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); padding:4px; gap:4px;
        background:var(--pp-fill); border-radius:12px;
      }
      .dsh-pp-style { position:relative; display:flex; min-width:0; cursor:pointer }
      .dsh-pp-choice {
        display:flex; align-items:center; justify-content:center; width:100%; min-height:36px;
        border-radius:9px; padding:6px; gap:7px; color:var(--pp-muted); text-align:center; font-weight:500;
        transition:background-color .15s,color .15s,box-shadow .15s;
      }
      .dsh-pp-style:hover .dsh-pp-choice { background:var(--pp-tint); color:var(--pp-text) }
      .dsh-pp-default {
        padding:1px 5px; font-size:10.5px; color:var(--pp-on); background:var(--pp-brand-soft);
        border-radius:5px; font-weight:500; white-space:nowrap; line-height:1.45;
      }
      .dsh-pp-hint,.dsh-pp-choiceHint { font-size:12.5px; color:var(--pp-muted); display:block; line-height:1.55; font-weight:400 }
      .dsh-pp-choiceHint { margin-top:9px; padding-inline:2px }
      .dsh-pp-choiceHint[hidden] { display:none }
      .dsh-pp-style input:checked + .dsh-pp-choice {
        background:var(--pp-bg); color:var(--pp-on); font-weight:600;
        box-shadow:0 1px 3px rgb(0 12 40 / 10%),0 0 0 1px var(--pp-tint);
      }
      .dsh-pp-style input:focus-visible + .dsh-pp-choice,
      .dsh-pp-switchInput:focus-visible + .dsh-pp-switchTrack,
      .dsh-pp-countInput:focus-visible { outline:2px solid var(--pp-brand); outline-offset:2px }
      .dsh-pp-model { padding-block:19px; border-bottom:1px solid var(--pp-border) }
      .dsh-pp-label,.dsh-pp-rail,.dsh-pp-sourceLabel { display:flex; align-items:center; min-width:0; gap:9px }
      .dsh-pp-label > svg,.dsh-pp-sourceLabel > svg { color:var(--pp-text2) }
      .dsh-pp-label > span { display:grid; min-width:0; gap:2px }
      .dsh-pp-rail { flex:none; max-width:100%; gap:8px }
      .dsh-pp-selectWrap { position:relative; display:flex; min-width:0; align-items:center; max-width:100% }
      .dsh-pp-selectWrap > svg { position:absolute; right:10px; pointer-events:none; color:var(--pp-muted) }
      .dsh-pp-settings .dsh-pp-select {
        appearance:none; border:1px solid var(--pp-border2); border-radius:8px; padding:0 34px 0 12px; height:34px;
        background:var(--pp-bg); max-width:100%; min-width:0; width:clamp(195px,38cqi,275px); text-overflow:ellipsis;
      }
      .dsh-pp-settings :is(select,button):disabled { opacity:.52; cursor:default }
      .dsh-pp-group { margin-top:18px }
      .dsh-pp-sources { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); margin-top:13px }
      .dsh-pp-column { min-width:0; padding-inline-end:clamp(14px,4cqi,32px) }
      .dsh-pp-column + .dsh-pp-column {
        padding-inline:clamp(14px,4cqi,32px) 0; border-inline-start:1px solid var(--pp-border);
      }
      .dsh-pp-sourceHead { gap:8px; margin-bottom:5px; min-height:42px }
      .dsh-pp-source { min-height:38px; gap:12px }
      .dsh-pp-sourceLabel { gap:8px; margin-inline-end:auto; flex:1 1 auto }
      .dsh-pp-toggle { display:grid; position:relative; flex:none; width:33px; height:30px; cursor:pointer; align-items:center }
      .dsh-pp-settings .dsh-pp-switchInput { position:absolute; inset:0; opacity:0; cursor:pointer; width:100%; height:100% }
      .dsh-pp-switchTrack {
        position:relative; width:33px; height:19px; pointer-events:none; border-radius:20px;
        background:color-mix(in srgb,var(--pp-text2) 40%,transparent); transition:background-color .15s;
      }
      .dsh-pp-switchTrack::after {
        content:""; position:absolute; left:2px; top:2px; width:15px; height:15px; border-radius:50%;
        background:white; box-shadow:0 1px 3px rgb(0 0 0 / 22%); transition:transform .15s;
      }
      .dsh-pp-switchInput:checked + .dsh-pp-switchTrack { background:var(--pp-brand) }
      .dsh-pp-switchInput:checked + .dsh-pp-switchTrack::after { transform:translateX(14px) }
      .dsh-pp-count { display:flex; align-items:center; flex:none; gap:5px; color:var(--pp-text2); font-size:12px }
      .dsh-pp-settings .dsh-pp-countInput {
        width:calc(var(--pp-digits,3) * 1ch + 20px); min-width:42px; height:27px; appearance:textfield;
        padding:2px 5px; text-align:center; font-size:13px; font-variant-numeric:tabular-nums;
        color:var(--pp-text); background:var(--pp-tint); border:1px solid var(--pp-border); border-radius:7px;
      }
      .dsh-pp-countInput::-webkit-outer-spin-button,.dsh-pp-countInput::-webkit-inner-spin-button { -webkit-appearance:none; margin:0 }
      .dsh-pp-settings :is(.dsh-pp-countInput,.dsh-pp-select):hover:not(:disabled) { border-color:var(--pp-brand) }
      .dsh-pp-settings .dsh-pp-off {
        padding:11px; border-radius:8px; color:var(--pp-muted); background:var(--pp-tint); font-size:12px;
      }
      .dsh-pp-settings .dsh-pp-sourceNote {
        display:flex; align-items:flex-start; gap:6px; font-size:12px; color:var(--pp-muted); margin-top:11px;
      }
      .dsh-pp-sourceNote svg { margin-top:2px }
      .dsh-pp-keyboard { margin-top:18px; padding-block:18px; border-block:1px solid var(--pp-border) }
      .dsh-pp-bindings { display:flex; gap:8px; margin-left:auto; flex-wrap:wrap }
      .dsh-pp-settings .dsh-pp-btn {
        display:inline-flex; justify-content:center; align-items:center; padding:6px 11px; min-height:31px; font-size:12px;
        background:transparent; border:1px solid var(--pp-border2); border-radius:8px; text-align:center;
      }
      .dsh-pp-settings .dsh-pp-btn:hover:not(:disabled) { background:var(--pp-fill) }
      .dsh-pp-settings .dsh-pp-btn[data-variant="primary"] { background:var(--pp-brand); color:#fff; border-color:var(--pp-brand) }
      .dsh-pp-settings .dsh-pp-binding { background:var(--pp-tint); font-variant-numeric:tabular-nums; min-width:115px }
      .dsh-pp-settings .dsh-pp-binding[data-recording="true"] { color:var(--pp-on); border-color:var(--pp-brand); background:var(--pp-brand-soft) }
      .dsh-pp-alert,.dsh-pp-confirm {
        display:flex; align-items:center; flex-wrap:wrap; gap:9px; padding:12px;
        border:1px solid var(--pp-border); border-radius:10px; background:var(--pp-tint); font-size:12px;
      }
      .dsh-pp-confirm { margin-top:10px }
      .dsh-pp-alert { border-color:var(--pp-danger); margin-bottom:12px }
      .dsh-pp-confirm p,.dsh-pp-alert p { flex:1 1 200px }
      .dsh-pp-settings .dsh-pp-fieldError { margin-top:8px; font-size:12px; color:var(--pp-danger) }
      .dsh-pp-skeleton { display:grid; gap:14px; padding-bottom:12px }
      .dsh-pp-skeletonRow { height:42px; border-radius:10px; background:var(--pp-fill); animation:dsh-pp-pulse 1.4s ease-in-out infinite }
      .dsh-pp-skeletonRow:last-child { width:60%; height:16px }
      @keyframes dsh-pp-pulse { 50% { opacity:.45 } }
      .dsh-pp-meta,.dsh-pp-noteHead,.dsh-pp-link { display:flex; align-items:center; gap:6px; font-size:12px }
      .dsh-pp-meta { padding-top:13px; flex-wrap:wrap; gap:8px 15px; color:var(--pp-text2) }
      .dsh-pp-version { margin-right:auto; font-variant-numeric:tabular-nums }
      .dsh-pp-link { color:var(--pp-text2); text-decoration:none; gap:3px }
      .dsh-pp-link:hover,.dsh-pp-noteHead:hover { color:var(--pp-on) }
      .dsh-pp-notes { margin-top:4px; color:var(--pp-text2) }
      .dsh-pp-note { border-top:1px solid var(--pp-border) }
      .dsh-pp-noteHead { list-style:none; cursor:pointer; padding:7px 0; width:fit-content; font-weight:500 }
      .dsh-pp-note .dsh-pp-noteHead { width:100%; color:var(--pp-text); font-weight:600; padding:9px 0 }
      .dsh-pp-note .dsh-pp-noteHead > svg:last-child { margin-left:auto }
      .dsh-pp-noteHead::-webkit-details-marker { display:none }
      .dsh-pp-settings details[open] > .dsh-pp-noteHead > svg:last-child { transform:rotate(180deg) }
      .dsh-pp-noteItems { margin:0 0 12px; padding:0 0 0 18px; line-height:1.65; font-size:12px }
      .dsh-pp-noteItems li + li { margin-top:3px }
      @container pilot-settings (max-width:560px) {
        .dsh-pp-choice { gap:5px; padding-inline:4px }
        .dsh-pp-source { gap:7px }
        .dsh-pp-sourceLabel { gap:5px }
        .dsh-pp-keyboard .dsh-pp-row { flex-wrap:wrap }
        .dsh-pp-keyboard .dsh-pp-label { flex:1 }
        .dsh-pp-bindings { width:100%; order:1; justify-content:flex-start }
      }
      @container pilot-settings (max-width:475px) {
        .dsh-pp-sources { grid-template-columns:1fr; gap:14px }
        .dsh-pp-column,.dsh-pp-column + .dsh-pp-column { padding:0; border:none }
        .dsh-pp-model { flex-direction:column; gap:10px; align-items:stretch }
        .dsh-pp-model .dsh-pp-rail,.dsh-pp-selectWrap,.dsh-pp-settings .dsh-pp-select { width:100% }
        .dsh-pp-source { gap:12px }
        .dsh-pp-choice > svg { display:none }
      }
      @container pilot-settings (max-width:360px) {
        .dsh-pp-choices { grid-template-columns:1fr; gap:2px }
        .dsh-pp-choice { justify-content:flex-start; gap:9px; padding-inline:11px; min-height:32px }
        .dsh-pp-choice > svg { display:block }
        .dsh-pp-source { gap:6px }
        .dsh-pp-meta { gap:8px }
        .dsh-pp-settingsHead { flex-wrap:wrap; gap:5px }
      }
      @media (pointer:coarse) {
        .dsh-pp-settings :is(.dsh-pp-select,.dsh-pp-countInput) { min-height:35px; font-size:16px }
        .dsh-pp-source { min-height:46px }
      }
      @media (prefers-reduced-motion:reduce) {
        .dsh-pp-scope *,.dsh-pp-scope *::after { transition:none!important; animation:none!important }
      }
      @media (forced-colors:active) {
        .dsh-pp-switchTrack { border:1px solid ButtonText }
        .dsh-pp-switchTrack::after { background:ButtonText }
        .dsh-pp-style input:checked + .dsh-pp-choice { outline:2px solid Highlight }
      }
    `;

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
      "label.undo": "已优化草稿，再次点击可撤销。",
      "label.contextAware": "{base}（已参考本会话上下文）",
      "shortcut.run": "优化提示词",
      "focus.question": "澄清问题",
      "focus.debug": "问题排查",
      "focus.build": "开发与交付",
      "focus.analysis": "分析与比较",
      "focus.writing": "写作与表达",
      "state.refused": "输入框没有接受替换，草稿保持不变。",
      "state.failed": "优化失败",
      "state.failedWith": "优化失败，{reason}",
      "error.NETWORK": "未能连接到模型服务，请检查网络或服务地址后重试。",
      "error.TRANSPORT": "模型连接在返回完整内容前中断，原稿已保留。",
      "error.TIMEOUT": "模型服务响应超时，原稿已保留。请稍后重试。",
      "error.MODEL_CHANGED": "会话模型已变化，草稿未发送。请确认输入框中的模型后重试。",
      "error.MODEL_SWITCHING": "会话正在切换模型，切换完成后请再点一次优化。",
      "state.cancelled": "已停止优化，原稿未变。",
      "state.stale": "草稿已变更，未写入过期结果。",
      "state.transport": "优化接口不可用（HTTP {status}），请确认插件已启用。",
      "state.evidenceSkipped": "有 {count} 个附件未能读取，本次未参考。",
      "state.noRewrite": "已保留原稿",
      "state.unchanged": "本次未改写。",
      "reason.constraint-lost": "建议稿可能遗漏原文中的限制、数值或引用，已保留原稿。",
      "reason.intent-changed": "模型可能直接回答了问题或改变了任务，已保留原稿。",
      "reason.output-too-long": "建议稿过长，已保留原稿，避免截断内容。",
      "reason.punctuation-only": "仅有标点或空白变化，已保留原稿。",
      "reason.model-unchanged": "模型未提出实质改写，已保留原稿。",
      "reason.question-trimmed": "已移除追问，只保留可用改写。",
      "reason.legacy-fallback": "已用兼容规则完成改写。",
      "reason.question-dropped": "未获得可用改写，已保留原稿。",
      "nav": "提示词领航",
      "mode.standard": "建议：标准模式",
      "mode.ptc": "建议：PTC 模式",
      "mode.chat": "建议：聊天模式",
      "mode.minimal": "建议：极简模式",
      "mode.cordis": "建议：创造模式",
      "mode.confirm": "发送前请确认对话模式",
      "skill.likely": "优先使用",
      "skill.possible": "可选",
      "skill.copy": "复制名称",
      "skill.copied": "已复制",
      "skill.copyFailed": "复制失败",
      "settings.shortcut.conflict": "与「{commands}」冲突，未生效。",
      "settings.shortcut.rejected": "快捷键不可用：{reason}",
      "settings.shortcut.unavailable": "当前环境不支持自定义快捷键。",
      "prefs.loading": "正在读取偏好设置…",
      "prefs.saving": "正在保存…",
      "prefs.failure": "未保存，仍使用之前的设置。",
      "prefs.loadError": "暂时无法读取设置。",
      "prefs.retry": "重试",
      "prefs.follow": "跟随当前会话",
      "prefs.record": "录制组合键",
      "prefs.escape": "按组合键，或按 Esc 取消",
      "prefs.confirmReset": "还原为默认组合键？当前自定义的快捷键会被覆盖。",
      "prefs.confirmYes": "还原",
      "prefs.confirmNo": "取消",
      "prefs.dismiss": "关闭提示",
      "language": "zh",
      "tip.history": "可参考会话历史",
      "tip.empty": "先输入草稿",
      "tip.idle": "优化提示词",
      "tip.busy": "停止优化",
      "tip.error": "重新优化",
      "tip.undo": "撤销优化，恢复原稿",
      "state.done": "已优化",
      "skill.title": "技能建议",
      "prefs.title": "改写方式",
      "prefs.automatic": "自动保存",
      "prefs.saved": "已保存",
      "prefs.workbuddy": "WorkBuddy",
      "prefs.workbuddyHint": "默认按任务调整表达，保留提问、数字和关键限制。",
      "prefs.legacy": "忠实润色",
      "prefs.legacyHint": "理顺句子，保留原意和细节。",
      "prefs.intent-first": "展开意图",
      "prefs.intent-firstHint": "结合上下文，明确目标和交付要求。",
      "prefs.model": "优化模型",
      "prefs.fixed": "仅用于优化草稿，不影响对话模型。",
      "prefs.followHint": "与当前对话使用同一模型。",
      "prefs.catalog": "模型列表暂时不可用",
      "prefs.missing": "当前模型未在列表中，已保留原选择。",
      "prefs.history": "会话历史",
      "prefs.historyHint": "优先参考相关消息",
      "prefs.historyOff": "不参考此前的消息",
      "prefs.historyDisabled": "开启后可单独选择历史图片和文件。",
      "prefs.draft": "当前草稿",
      "prefs.draftHint": "始终参考草稿文字",
      "prefs.picture": "图片内容",
      "prefs.document": "文件文本",
      "prefs.composerImages": "草稿图片内容",
      "prefs.composerFiles": "草稿文件文本",
      "prefs.contextEnabled": "参考会话历史",
      "prefs.contextImages": "历史图片内容",
      "prefs.contextFileContents": "历史文件文本",
      "prefs.composerImageCount": "草稿图片数上限",
      "prefs.composerFileCount": "草稿文件数上限",
      "prefs.contextImageCount": "历史图片数上限",
      "prefs.contextFileCount": "历史文件数上限",
      "prefs.imagesUnit": "张",
      "prefs.filesUnit": "份",
      "prefs.sourceNote": "数量为 0 时跳过内容。文件文本关闭或格式不支持时，仅参考文件名。",
      "prefs.shortcut": "键盘快捷键",
      "prefs.shortcutHint": "与笔尖一样，可优化、停止或撤销。",
      "prefs.shortcutEnabled": "启用快捷键",
      "prefs.reset": "恢复默认",
      "prefs.details": "查看优化详情",
      "prefs.notes": "更新记录",
      "prefs.group.sources": "参考内容",
      "prefs.project": "项目主页",
      "prefs.feedback": "反馈问题",
      "prefs.latest": "当前版本",
    };

    const EN_DICT = {
      "label.undo": "Draft updated. Click again to undo.",
      "label.contextAware": "{base} (used this session context)",
      "shortcut.run": "Optimize prompt",
      "focus.question": "Question",
      "focus.debug": "Troubleshooting",
      "focus.build": "Development",
      "focus.analysis": "Analysis",
      "focus.writing": "Writing",
      "state.refused": "The composer refused the replacement; the draft is unchanged.",
      "state.failed": "Could not rewrite",
      "state.failedWith": "Could not rewrite. {reason}",
      "error.NETWORK": "Could not connect. Check your network and the provider address.",
      "error.TRANSPORT": "The connection ended before the full reply arrived. Your draft is unchanged.",
      "error.TIMEOUT": "The model request timed out. Your draft is unchanged.",
      "error.MODEL_CHANGED": "The conversation model changed. Review the selection and retry.",
      "error.MODEL_SWITCHING": "Wait for the model switch to finish and retry.",
      "state.cancelled": "Stopped. The original is unchanged.",
      "state.stale": "The draft changed. The previous result was discarded.",
      "state.transport": "Could not reach the plugin (HTTP {status}). Check that it is enabled.",
      "state.evidenceSkipped": "Skipped {count} unreadable attachment(s).",
      "state.noRewrite": "Original kept",
      "state.unchanged": "No rewrite applied.",
      "reason.constraint-lost": "The suggestion may have lost a constraint, value or reference. Your draft was kept.",
      "reason.intent-changed": "The suggestion may have answered the question or changed the task. Your draft was kept.",
      "reason.output-too-long": "The suggestion was too long. Your original draft was kept intact.",
      "reason.punctuation-only": "Only punctuation or spacing changed; the original was kept.",
      "reason.model-unchanged": "The model proposed no substantive rewrite; the original was kept.",
      "reason.question-trimmed": "Follow-up questions were removed; the usable rewrite was kept.",
      "reason.legacy-fallback": "The rewrite was completed with the compatibility rules.",
      "reason.question-dropped": "No usable rewrite was produced; the original was kept.",
      "nav": "Prompt Pilot",
      "mode.standard": "Suggested: Standard",
      "mode.ptc": "Suggested: PTC",
      "mode.chat": "Suggested: Chat",
      "mode.minimal": "Suggested: Minimal",
      "mode.cordis": "Suggested: Creator",
      "mode.confirm": "Check the conversation mode before sending",
      "skill.likely": "Likely",
      "skill.possible": "Optional",
      "skill.copy": "Copy names",
      "skill.copied": "Copied",
      "skill.copyFailed": "Copy failed",
      "settings.shortcut.conflict": "Conflicts with \"{commands}\", not applied.",
      "settings.shortcut.rejected": "Shortcut unavailable: {reason}",
      "settings.shortcut.unavailable": "This environment does not support custom shortcuts.",
      "prefs.loading": "Reading preferences…",
      "prefs.saving": "Saving…",
      "prefs.failure": "Not saved. Your previous setting is still in use.",
      "prefs.loadError": "Preferences could not be loaded.",
      "prefs.retry": "Retry",
      "prefs.follow": "Follow this conversation",
      "prefs.record": "Record binding",
      "prefs.escape": "Press a combination, or Esc to cancel",
      "prefs.confirmReset": "Restore the default binding? Your custom shortcut will be replaced.",
      "prefs.confirmYes": "Restore",
      "prefs.confirmNo": "Cancel",
      "prefs.dismiss": "Dismiss",
      "language": "en",
      "tip.history": "Conversation history available",
      "tip.empty": "Write a draft first",
      "tip.idle": "Optimize prompt",
      "tip.busy": "Stop optimizing",
      "tip.error": "Retry optimization",
      "tip.undo": "Undo and restore the original",
      "state.done": "Draft updated",
      "skill.title": "Suggested skills",
      "prefs.title": "Rewrite style",
      "prefs.automatic": "Auto-save",
      "prefs.saved": "Saved",
      "prefs.workbuddy": "WorkBuddy",
      "prefs.workbuddyHint": "By default, adapt to the task and keep questions, numbers and constraints intact.",
      "prefs.legacy": "Faithful edit",
      "prefs.legacyHint": "Smooth the wording while keeping the original meaning.",
      "prefs.intent-first": "Expand intent",
      "prefs.intent-firstHint": "Use context to clarify the goal and expected result.",
      "prefs.model": "Rewrite model",
      "prefs.fixed": "Applies only to rewrites. Your chat model stays the same.",
      "prefs.followHint": "Uses the model selected for this conversation.",
      "prefs.catalog": "Models are unavailable",
      "prefs.missing": "The saved model is missing from the list. Your selection is preserved.",
      "prefs.history": "Conversation history",
      "prefs.historyHint": "Prioritize relevant messages",
      "prefs.historyOff": "Earlier messages are excluded",
      "prefs.historyDisabled": "Turn on history to include earlier images or files.",
      "prefs.draft": "Current draft",
      "prefs.draftHint": "Always include the draft text",
      "prefs.picture": "Images",
      "prefs.document": "File text",
      "prefs.composerImages": "Draft images",
      "prefs.composerFiles": "Draft file text",
      "prefs.contextEnabled": "Include conversation history",
      "prefs.contextImages": "History images",
      "prefs.contextFileContents": "History file text",
      "prefs.composerImageCount": "Draft image limit",
      "prefs.composerFileCount": "Draft file limit",
      "prefs.contextImageCount": "History image limit",
      "prefs.contextFileCount": "History file limit",
      "prefs.sourceNote": "A limit of 0 skips content. Disabled or unsupported files contribute names only.",
      "prefs.shortcut": "Keyboard shortcut",
      "prefs.shortcutHint": "Like the nib, this rewrites, stops or undoes.",
      "prefs.shortcutEnabled": "Enable shortcut",
      "prefs.reset": "Restore default",
      "prefs.details": "View rewrite details",
      "prefs.notes": "Release notes",
      "prefs.group.sources": "Sources",
      "prefs.project": "GitHub",
      "prefs.feedback": "Report an issue",
      "prefs.latest": "Current",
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
    const STYLES = ['workbuddy', 'legacy', 'intent-first'];
    const DEFAULT_STYLE = STYLES[0];
    const validStyle = key => STYLES.includes(key) ? key : DEFAULT_STYLE;
    const composerPreferences = (values = {}) => ({
      ruleSet: validStyle(values.ruleSet),
      shortcutEnabled: values.shortcutEnabled === true,
      contextEnabled: (values.contextEnabled ?? values.referenceContext ?? true) === true,
    });

    const taskStore = (() => {
      const tasks = new Map();
      const listeners = new Set();
      let version = 0;
      let activeSessionId = null;
      let lastHostFire = 0;
      let shortcutAllowed = false;
      const preferenceListeners = new Set();
      let policyGeneration = 0;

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
        if (Object.hasOwn(changes,'failure')) task.failedModel = null;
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
        policyGeneration: () => policyGeneration,
        listenToSettings(listener) {
          preferenceListeners.add(listener);
          return () => preferenceListeners.delete(listener);
        },
        savedPreferences(values) {
          const next = composerPreferences(values);
          policyGeneration++;
          shortcutAllowed = next.shortcutEnabled;
          for (const notify of preferenceListeners) notify(next);
        },
        markHostFire: () => {
          lastHostFire = Date.now();
        },
        hostFiredRecently: () => Date.now() - lastHostFire < 400,
      };
    })();

    // Module-level services, resolved in apply() and read lazily by components.
    let modelSelectionFor = () => undefined;

    // Read exactly what the DSH picker shows, at click time. A retained tab can
    // outlive its host agent. Never forward catalog data or agent controls.
    function readModelSelection(ctx, id) {
      if (typeof id !== 'string' || !id) return;
      const pair = value => typeof value?.provider === 'string' && value.provider.trim()
        && typeof value.model === 'string' && value.model.trim()
        ? { provider:value.provider, model:value.model } : undefined;
      let directory;
      try {
        directory = ctx.get?.('modelDirectories')?.directoryFor?.(id)?.store?.getSnapshot?.();
        if (directory?.status === 'selecting') return { selecting:true };
        const visible = pair(directory?.current);
        if (visible && directory.status === 'ready') return visible;
      } catch { /* The model picker service is optional. */ }
      try {
        const projections = ctx.get?.('sessions')?.binding?.(id)?.session?.projections;
        const selected = projections?.faceOf?.('modelSelection')?.getSnapshot?.();
        return pair(selected?.next) ?? pair(selected?.lastUsed) ?? pair(directory?.current);
      } catch { return pair(directory?.current); }
    }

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
        ? { primary: '⌘', alt: '⌥', shift: '⇧' }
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

    const ModeStatus = ({ mode, reason, t }) =>
      h('div', { className: 'dsh-pp_modeLine' },
        h('strong', { className: 'dsh-pp_modeName' }, mode ? t('mode.' + mode) : t('mode.confirm')),
        reason ? h('span', { className: 'dsh-pp_modeReason' }, reason) : null,
      );

    const SkillTier = ({ label, names }) => names.length ? h('div', { className:'dsh-pp_skillLine' },
      h('span', { className:'dsh-pp_skillTier' }, label),
      h('div', { className:'dsh-pp_skillNames' }, names.map(name => h('code', { key:name }, name))),
    ) : null;

    const SkillStatus = ({ skillAdvice, t }) => {
      const [copyState, setCopyState] = useState('idle');
      const resetCopy = useRef(null);
      useEffect(() => () => clearTimeout(resetCopy.current), []);
      const copy = async () => {
        const names = [[t('skill.likely'),skillAdvice.likely], [t('skill.possible'),skillAdvice.possible]]
          .filter(([,list]) => list.length)
          .map(([label,list]) => label + ': ' + list.join(' '));
        try {
          await navigator.clipboard.writeText(names.join('\n'));
          setCopyState('copied');
        } catch {
          setCopyState('error');
        }
        clearTimeout(resetCopy.current);
        resetCopy.current = setTimeout(() => setCopyState('idle'), 1500);
      };
      return h('div', { className: 'dsh-pp_skillBox' },
        h('div', { className:'dsh-pp_skillHead' },
          h('strong', null, t('skill.title')),
          h('button', { type:'button', className:'dsh-pp_copyBtn', onClick:copy, 'aria-live':'polite' },
            copyState === 'copied' ? glyph('check', 13) : h(CopyIcon, { size:13 }),
            copyState === 'copied' ? t('skill.copied') : copyState === 'error' ? t('skill.copyFailed') : t('skill.copy'))),
        h(SkillTier, { label:t('skill.likely'), names:skillAdvice.likely }),
        h(SkillTier, { label:t('skill.possible'), names:skillAdvice.possible }),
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
     * skill suggestions and the last failure. An empty draft leaves the control
     * visible but inactive so its location never changes.
     */
    function EnhanceControl({ sessionId, useInput, inputActions, t, useSession }) {
      const tipRef = useRef(null);
      const detailsRef = useRef(null);
      const tipCleanup = useRef(null);
      const hideTip = () => tipCleanup.current?.();
      const showTip = event => {
        const button = event.currentTarget, tip = tipRef.current;
        if (detailsRef.current || event.pointerType === 'touch' || !tip?.showPopover || !tip.isConnected) return;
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
      const [hasHistory, setHasHistory] = useState(false);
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
      useEffect(() => { setHasHistory(false); }, [sessionId]);
      useEffect(() => {
        const panel = detailsRef.current;
        if (dismissed || !panel?.showPopover || !panel.isConnected) return;
        const anchor = panel.parentElement;
        const view = panel.ownerDocument.defaultView;
        const position = () => {
          const rect = anchor.getBoundingClientRect();
          const {width,height} = panel.getBoundingClientRect();
          const below = rect.bottom + 8;
          const roomAbove = rect.top - 16;
          const roomBelow = view.innerHeight - below - 8;
          const above = roomBelow < height && roomAbove >= roomBelow;
          const top = above ? rect.top - height - 8 : below;
          panel.style.top = Math.max(8,Math.min(top, view.innerHeight - height - 8)) + 'px';
          panel.style.left = Math.max(8,Math.min(rect.right - width,view.innerWidth - width - 8)) + 'px';
        };
        const escape = event => {
          if (event.key === 'Escape') {
            setDismissed(true);
            if (panel.contains(panel.ownerDocument.activeElement)) anchor.querySelector('button')?.focus();
          }
        };
        const outside = event => { if (!anchor.contains(event.target)) setDismissed(true); };
        panel.showPopover();
        position();
        view.addEventListener('scroll',position,true);
        view.addEventListener('resize',position);
        view.addEventListener('keydown',escape,true);
        view.addEventListener('pointerdown',outside,true);
        return () => {
          view.removeEventListener('scroll',position,true);
          view.removeEventListener('resize',position);
          view.removeEventListener('keydown',escape,true);
          view.removeEventListener('pointerdown',outside,true);
          if (panel.isConnected) panel.hidePopover();
        };
      }, [dismissed, sessionId, draftRev, busy, failure, notice]);

      const [preferences, setPreferences] = useState({ ruleSet:DEFAULT_STYLE, contextEnabled:false });
      useEffect(() => taskStore.listenToSettings(setPreferences), []);
      useEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        const generation = taskStore.policyGeneration();
        // Keep the style and shortcut in sync even on hosts without a history endpoint.
        const read = async (url,apply) => {
          try {
            const response = await fetch(url, { credentials:'same-origin', cache:'no-store', signal });
            if (!response.ok || signal.aborted) return;
            const body = await response.json();
            if (body?.ok === true && !signal.aborted) apply(body);
          } catch { /* A failed status read must not block the composer. */ }
        };
        read('/api/prompt-pilot/settings?scope=composer', body => {
          if (generation !== taskStore.policyGeneration()) return;
          const next = composerPreferences(body.values);
          setPreferences(next);
          taskStore.setShortcutAllowed(next.shortcutEnabled);
        });
        read('/api/prompt-pilot/context-status?sessionId=' + encodeURIComponent(sessionId ?? ''),
          body => setHasHistory(body.hasContext === true));
        return () => controller.abort();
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
      const run = async () => {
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
            const modelSelection = modelSelectionFor(sessionId);
            const conversation = conversationResolver();
            const live = attachmentIds?.length ? await readComposerPolicy(controller.signal) : null;
            controller.signal.throwIfAborted();
            const [imageResult, fileResult] = await Promise.all([
              readComposerImages(conversation, inputActions, attachmentIds, { ...live?.imageLimits, maxImagesPerMessage:limitOr(live?.values?.composerImageCount,2), referenceImages: (live?.values?.composerImages ?? live?.values?.referenceImages) === true }),
              readComposerFiles(conversation, inputActions, attachmentIds, live),
            ]);
            controller.signal.throwIfAborted();
            const payload = {
              sessionId, modelSelection,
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
            if (controller.signal.aborted || taskStore.ensure(sessionId).controller !== controller) return;
            const model = typeof body?.model === 'string' && !/\p{Cc}/u.test(body.model) ? body.model.trim() : '';
            if (body?.ok !== true) {
              const known = ['NETWORK','TIMEOUT','TRANSPORT','MODEL_CHANGED','MODEL_SWITCHING'].includes(body?.code);
              const failure = known && (t('language') === 'en' || !body?.message)
                ? t('error.' + body.code) : body?.message || t('state.failed');
              taskStore.patch(sessionId, { failure, failedModel:model });
              return;
            }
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
              taskStore.patch(sessionId, { restore: null, notice: t('state.unchanged'), announce: null });
              return;
            }
            // Completion only publishes to its session. Never retain or call the
            // inputActions of the composer that happened to start the request.
            const skipped = [body.imagesSkipped, body.filesSkipped, body.contextImagesSkipped]
              .reduce((sum, count) => sum + (Number.isSafeInteger(count) && count > 0 ? count : 0), 0);
            const projection = draftForModel(before, originOccurrences);
            const suggestion = sanitizeForInsert(text, projection);
            taskStore.patch(sessionId, { result:{ text:suggestion, origin:before, originRev, mount:mount.current,
              projection, model, attachments:attachmentKey,
              focus: ['question','debug','build','analysis','writing'].includes(body.focus) ? body.focus : 'general',
              evidence: skipped ? t('state.evidenceSkipped', { count:skipped }) : '',
              unchanged:body.kind === 'unchanged' || !suggestion.trim() || suggestion === projection,
              reason:body.reason && body.reason !== 'rewrite' ? t('reason.' + body.reason) : '',
              modeAdvice, skillAdvice }, contextAware:body.mode === 'context', restore:null });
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
      useEffect(() => {
        if (!result || taskStore.ensure(sessionId).result !== result || !taskStore.isActive(sessionId) || phase !== 'plain') return;
        let matches = draft === result.origin && (result.mount !== mount.current || draftRev === result.originRev) && attachmentKey === result.attachments;
        try { matches &&= draftForModel(draft, occurrences) === result.projection; } catch { matches = false; }
        const finish = changes => taskStore.patch(sessionId, { result:null, restore:null, ...changes });
        if (!matches) return finish({ announce:t('state.stale') });
        const advice = { model:result.model, focus:result.focus, modeAdvice:firstDraft ? result.modeAdvice : null, skillAdvice:result.skillAdvice };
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


      if (phase !== 'plain') return null;
      ensureStyles();

      const mode = busy ? 'busy' : canUndo ? 'undo' : failure ? 'error' : 'idle';
      const canRun = !emptyDraft || busy || canUndo;
      const showContextMark = preferences.contextEnabled && hasHistory && mode === 'idle' && !emptyDraft;
      const activeRestore = !busy && restore && !restore.pending && restore.produced === draft && restore.adviceRev === draftRev;
      const advice = activeRestore && firstDraft ? restore.modeAdvice : null;
      const skills = activeRestore ? restore.skillAdvice : null;
      const hasSkills = !!(skills?.likely?.length || skills?.possible?.length);
      const message = failure || (!busy && (activeRestore || !restore) ? notice : null);
      const routeLabel = failure ? task.failedModel : activeRestore && restore.model;
      const hasDetails = !busy && !!(advice || hasSkills || message || routeLabel);
      const hint = mode !== 'idle' ? t('tip.' + mode)
        : emptyDraft ? t('tip.empty')
        : [t('tip.idle'), t('prefs.' + preferences.ruleSet), showContextMark && t('tip.history')].filter(Boolean).join(' · ');
      const updated = canUndo && contextAware ? t('label.contextAware', { base:t('label.undo') }) : t('label.undo');
      const failureStatus = failure && (failure === t('state.failed') ? failure : t('state.failedWith', { reason:failure }));
      const status = announce || failureStatus || message
        || (canUndo ? updated : hint);
      const heading = failure ? t('state.failed') : canUndo ? t('state.done') : t('state.noRewrite');

      return h('div', {
        className:'dsh-pp_root dsh-pp-scope',
        'data-prompt-pilot':'1',
        'data-prompt-pilot-surface':'composer',
        'data-context':showContextMark,
        'data-notice':hasDetails,
        'data-state':mode,
        onKeyDown:e => { if (e.key === 'Escape') setDismissed(true); },
        onBlur:e => { if (!e.currentTarget.contains(e.relatedTarget)) setDismissed(true); },
      },
        h('button', {
          type:'button', className:'dsh-pp_button', ...tipProps(hint),
          'aria-disabled':!canRun, 'aria-busy':busy, 'data-busy':busy,
          'data-state':mode, 'data-context':showContextMark,
          onMouseDown:event => event.preventDefault(),
          onClick:() => { hideTip(); if (canRun) onClick(); },
        },
          h('span', { className:'dsh-pp_plane' },
            busy ? h(Icon, { size:18 },
              h('circle', { cx:12, cy:12, r:10, strokeWidth:1.75, strokeDasharray:'41 24', className:'dsh-pp-progress' }),
              h('rect', { x:7.7, y:7.7, width:8.6, height:8.6, rx:1.5, fill:'currentColor', stroke:'none' }))
              : canUndo ? h(UndoIcon, { size:16 }) : failure ? h(RetryIcon, { size:16 }) : h(PilotIcon, { size:20 }),
            canUndo && h('span', { className:'dsh-pp_done', 'aria-hidden':'true' }, glyph('check',19)),
          )),
        h('span', { ref:tipRef, popover:'manual', className:'dsh-pp-tip', role:'tooltip', 'aria-hidden':'true' }),
        restore?.inverse && !restore.pending && !busy && !canUndo ? h('button', {
          type:'button', className:'dsh-pp_skillCopy', ...tipProps(t('tip.undo')),
          onClick:() => {
            if (taskStore.ensure(sessionId).restore !== restore) return;
            const done = replaceDraft(restore.text, draft, draftRev, restore.inverse);
            taskStore.patch(sessionId, done.ok ? {restore:null,notice:null,failure:null} : {failure:t('state.refused')});
          },
        }, h(UndoIcon,{size:16})) : null,
        hasDetails ? h('div', { className:'dsh-pp_details' },
          h('button', {
            type:'button', className:'dsh-pp_more', ...tipProps(t('prefs.details')),
            'data-tone':failure ? 'error' : 'info', 'aria-expanded':!dismissed,
            onClick:() => { hideTip(); setDismissed(!dismissed); },
          }, glyph('chevron',14)),
          !dismissed && h('div', {
            ref:detailsRef, popover:'manual', tabIndex:-1, className:'dsh-pp_statusFrame',
            'data-tone':failure ? 'error' : canUndo ? 'success' : 'info', role:failure ? 'alert' : 'region', 'aria-label':heading,
          },
            h('span', { className:'dsh-pp_emblem' }, glyph(failure ? 'warning' : canUndo ? 'check' : 'info',16)),
            h('div', { className:'dsh-pp_panelHead' },
              h('strong', null, heading),
              activeRestore && restore.focus && restore.focus !== 'general' && canUndo
                ? h('span', { className:'dsh-pp-focus' }, t('focus.' + restore.focus)) : null,
              h('button', {
                type:'button', className:'dsh-pp_panelClose', 'aria-label':t('prefs.dismiss'),
                onClick:event => {
                  event.currentTarget.closest('.dsh-pp_details')?.querySelector('button')?.focus();
                  setDismissed(true);
                },
              }, glyph('close', 16))),
            message && message !== heading ? h('span', { className:'dsh-pp_notice' }, message) : null,
            advice ? h(ModeStatus, { mode:advice.mode, reason:advice.reason, t }) : null,
            hasSkills ? h(SkillStatus, { skillAdvice:skills, t }) : null,
            routeLabel && h('div', { className:'dsh-pp_route' },
              glyph('model',14), h('span',{className:'dsh-pp-sr'},t('prefs.model')), h('bdi',null,routeLabel)),
          ),
        ) : null,
        h('span', { className:'dsh-pp-sr', role:'status', 'aria-live':'polite' }, status),
      );
    }

    // ======================================================================
    // Keyboard binding (settings row)
    // ======================================================================

    /** The command id this plugin registers with the host shortcuts service. */
    // The host stores user bindings under this public command ID.
    const SHORTCUT_ID = 'prompt-enhance.run';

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
      const tr = key => t('prefs.' + key);
      const controlId = react.useId?.() ?? 'prompt-pilot';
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
            taskStore.savedPreferences(confirmed.current);
          } catch(err) {
            if(!signal.aborted){
              const failedPatch=Object.fromEntries(Object.keys(requested).filter(key=>optimistic.current[key]?.id===id).map(key=>[key,requested[key]]));
              for(const key of Object.keys(failedPatch))delete optimistic.current[key];
              const pending=Object.fromEntries(Object.entries(optimistic.current).map(([key,item])=>[key,item.value]));
              setData(prev=>prev?({...prev,values:{...prev.values,...confirmed.current,...pending}}):prev);
              taskStore.savedPreferences(confirmed.current ?? {});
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
      const values = data?.values ? {
        contextEnabled:data.values.referenceContext ?? true,
        composerImages:data.values.referenceImages ?? false,
        composerFiles:data.values.referenceFiles ?? false,
        ...data.values,
        ruleSet:validStyle(data.values.ruleSet),
      } : null;
      ensureStyles();
      const link = (href, key) => h('a', { href, target:'_blank', rel:'noopener noreferrer', className:'dsh-pp-link' },
        tr(key), glyph('external', 13));
      const button = (label, action, props = {}) => h('button', {
        type:'button', className:'dsh-pp-btn', onClick:action, ...props,
      }, label);
      const fieldset = (key, ...children) => h('fieldset', { className:'dsh-pp-fieldset' },
        h('legend', { className:'dsh-pp-sr' }, tr(key)), ...children);
      const idFor = key => controlId + '-' + key;
      const toggle = key => h('label', { className:'dsh-pp-toggle', key },
        h('input', {
          id:idFor(key), type:'checkbox', className:'dsh-pp-switchInput',
          'aria-label':tr(key), checked:!!values[key],
          onChange:e => {
            const checked = e.target.checked;
            if (key === 'shortcutEnabled' && !checked) {
              record(false); setConfirming(false); setBindingError('');
            }
            return save({[key]:checked});
          },
        }),
        h('span', { className:'dsh-pp-switchTrack', 'aria-hidden':'true' }));
      const countControl = (key, image) => {
        const current = Object.hasOwn(countDrafts,key) ? countDrafts[key] : values[key] ?? 2;
        const clear = () => setCountDrafts(prev => {
          if (!Object.hasOwn(prev,key)) return prev;
          const next = {...prev};
          delete next[key];
          return next;
        });
        const unit = t('language') === 'zh' ? tr(image ? 'imagesUnit' : 'filesUnit') : '';
        return h('label', { className:'dsh-pp-count', title:tr(key) },
          h('input', {
            type:'number', className:'dsh-pp-countInput', inputMode:'numeric', min:0, step:1,
            'aria-label':tr(key), value:current, style:{'--pp-digits':Math.min(8, Math.max(3, String(current).length))},
            onChange:e => {
              const raw = e.target.value, n = Number(raw);
              if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(n)) {
                setCountDrafts(prev => ({...prev,[key]:raw}));
                return;
              }
              clear();
              return save({[key]:n});
            },
            onBlur:clear,
          }), unit && h('span', { 'aria-hidden':'true' }, unit));
      };
      const source = (key, countKey, image) => h('div', { className:'dsh-pp-source' },
        h('label', { className:'dsh-pp-sourceLabel', htmlFor:idFor(key) },
          glyph(image ? 'image' : 'file', 15), tr(image ? 'picture' : 'document')),
        values[key] && countControl(countKey,image),
        toggle(key));

      const renderStyle = key => h('label', { key, className:'dsh-pp-style' },
        h('input', {
          type:'radio', className:'dsh-pp-sr', name:idFor('style'), value:key,
          'aria-label':tr(key), 'aria-describedby':idFor('hint-' + key), checked:values.ruleSet === key,
          onChange:e => e.target.checked && values.ruleSet !== key && save({ruleSet:key}),
        }),
        h('span', { className:'dsh-pp-choice' }, glyph(key,16), tr(key)));
      const pinned = values?.useCustomModel && values.enhanceModel
        ? JSON.stringify([values.enhanceProvider,values.enhanceModel]) : '';
      const provider = pinned && (models || []).find(group => group.id === values.enhanceProvider);
      const listed = provider && provider.models?.some(model => model.id === values.enhanceModel);
      const modelChoices = [h('option', { key:'session', value:'' }, tr('follow'))];
      if (pinned && !listed) {
        modelChoices.push(h('option', { key:'current', value:pinned },
          [values.enhanceProvider,values.enhanceModel].filter(Boolean).join(' / ')));
      }
      const duplicates = new Map();
      for (const group of models || []) {
        for (const model of group.models || []) {
          for (const key of new Set([model.id,model.name || model.id])) {
            duplicates.set(key,(duplicates.get(key) || 0) + 1);
          }
        }
      }
      const modelLabel = (group,model) => {
        const label = model.name || model.id;
        return duplicates.get(model.id) > 1 || duplicates.get(label) > 1 ? group.id + ' / ' + label : label;
      };
      for (const group of models || []) {
        modelChoices.push(h('optgroup', { key:group.id, label:group.name || group.id },
          (group.models || []).map(model => h('option', {
            key:model.id, value:JSON.stringify([group.id,model.id]),
          }, modelLabel(group,model)))));
      }
      const modelHint = models === false ? tr('catalog')
        : pinned && models && !listed ? tr('missing') : tr(pinned ? 'fixed' : 'followHint');
      const changeModel = e => {
        const raw = e.target.value;
        const [enhanceProvider,enhanceModel] = raw ? JSON.parse(raw) : ['',''];
        return save({useCustomModel:!!raw,enhanceProvider,enhanceModel});
      };
      const confirmReset = () => { setConfirming(false); shortcut.reset().then(setBindingError); };
      const onBindingKey = e => {
        if (!recording) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') { record(false); return; }
        if (BARE_MODIFIERS.test(e.code)) return;
        record(false);
        shortcut.assign(comboFromEvent(e)).then(setBindingError);
      };
      const renderNotes = entry => {
        const items = t('language') === 'en' && entry.itemsEn?.length ? entry.itemsEn : entry.items;
        return h('details', { key:entry.version, className:'dsh-pp-note' },
          h('summary', { className:'dsh-pp-noteHead' },
            'v' + entry.version,
            entry.version === data.about?.version && h('span', { className:'dsh-pp-default' }, tr('latest')),
            glyph('chevron',14)),
          h('ul', { className:'dsh-pp-noteItems' }, items.map((s,j) => h('li', { key:j }, s))));
      };

      return h('section', { className:'dsh-pp-settings dsh-pp-scope', 'data-prompt-pilot-surface':'settings', lang:t('language') },
        h('header', { className:'dsh-pp-settingsHead' },
          h('h2', { className:'dsh-pp-heading' }, tr('title')),
          !issue && h('span', { className:'dsh-pp-statusLine', role:'status', 'aria-live':'polite', 'data-state':notice || 'idle' },
            values && (notice === 'saving' ? h('span',{className:'dsh-pp-progress'}) : glyph(notice === 'saved' ? 'check' : 'save',15)),
            tr(notice || (values ? 'automatic' : 'loading')))),
        issue && h('div', { className:'dsh-pp-alert', role:'alert' },
          h('p', null, tr(issue.patch ? 'failure' : 'loadError') + ' ' + issue.message),
          button(tr('retry'), () => issue.patch ? save(issue.patch) : reload(v=>v+1))),
        !values && !issue && h('div', { className:'dsh-pp-skeleton', 'aria-hidden':'true' },
          [0,1].map(i=>h('div',{key:i,className:'dsh-pp-skeletonRow'}))),
        values && fieldset('title',
          h('div', { className:'dsh-pp-choices' }, STYLES.map(renderStyle)),
          STYLES.map(key => h('span', {
            key, className:'dsh-pp-choiceHint', id:idFor('hint-' + key), hidden:values.ruleSet !== key,
          }, tr(key + 'Hint')))),
        values && fieldset('model',
          h('div', { className:'dsh-pp-model' },
            h('label', { htmlFor:idFor('model'), className:'dsh-pp-label' },
              glyph('model',18), h('span', null, h('strong', null, tr('model')),
                h('span', { className:'dsh-pp-hint' }, modelHint))),
            h('div', { className:'dsh-pp-rail' },
              h('span', { className:'dsh-pp-selectWrap' },
                h('select', {
                  id:idFor('model'), className:'dsh-pp-select', 'aria-label':tr('model'), value:pinned,
                  disabled:!models && !pinned, onChange:changeModel,
                  title:pinned ? [values.enhanceProvider,values.enhanceModel].filter(Boolean).join(' / ') : tr('follow'),
                }, modelChoices),
                glyph('chevron',16)),
              models === false && button(tr('retry'),()=>reload(v=>v+1))))),
        values && h('section', { className:'dsh-pp-group' },
          h('h3', { className:'dsh-pp-heading' }, tr('group.sources')),
          h('div', { className:'dsh-pp-sources' },
            h('div', { className:'dsh-pp-column' },
              h('div', { className:'dsh-pp-sourceHead' },
                h('div', { className:'dsh-pp-label' }, glyph('draft',17),
                  h('span', null, h('strong', null, tr('draft')), h('span',{className:'dsh-pp-hint'},tr('draftHint'))))),
              fieldset('composerImages',source('composerImages','composerImageCount',true)),
              fieldset('composerFiles',source('composerFiles','composerFileCount',false))),
            h('div', { className:'dsh-pp-column' },
              fieldset('history',
                h('div', { className:'dsh-pp-sourceHead' },
                  h('label', { className:'dsh-pp-label', htmlFor:idFor('contextEnabled') }, glyph('chat',17),
                    h('span', null, h('strong', null, tr('history')),
                      h('span',{className:'dsh-pp-hint'},tr(values.contextEnabled ? 'historyHint' : 'historyOff')))),
                  toggle('contextEnabled')),
                values.contextEnabled ? h('div', { className:'dsh-pp-history' },
                  source('contextImages','contextImageCount',true),
                  source('contextFileContents','contextFileCount',false))
                  : h('p', { className:'dsh-pp-off' }, tr('historyDisabled'))))),
          h('p', { className:'dsh-pp-sourceNote' }, glyph('info',14), tr('sourceNote'))),
        values && h('section', { className:'dsh-pp-keyboard' },
          fieldset('shortcut',
            h('div', { className:'dsh-pp-row' },
              h('label', { className:'dsh-pp-label', htmlFor:idFor('shortcutEnabled') }, glyph('keyboard',18),
                h('span', null, h('strong', null, tr('shortcut')), h('span',{className:'dsh-pp-hint'},tr('shortcutHint')))),
              values.shortcutEnabled && h('div', { className:'dsh-pp-bindings' },
                button(recording ? tr('escape') : shortcut.keys || tr('record'),
                  () => { record(!recording); setBindingError(''); setConfirming(false); },
                  { className:'dsh-pp-btn dsh-pp-binding', 'data-recording':recording, onKeyDown:onBindingKey }),
                button(tr('reset'), () => {record(false); setConfirming(true);}, { disabled:shortcut.isDefault })),
              toggle('shortcutEnabled')),
            values.shortcutEnabled && confirming && h('div', {
              className:'dsh-pp-confirm', role:'alertdialog','aria-label':tr('confirmReset'),
              onKeyDown:e => { if (e.key === 'Escape') { e.stopPropagation(); setConfirming(false); } },
            },
              h('p', null, tr('confirmReset')),
              button(tr('confirmNo'), () => setConfirming(false)),
              button(tr('confirmYes'), confirmReset, {'data-variant':'primary'})),
            bindingError && h('p', { className:'dsh-pp-fieldError', role:'alert' }, bindingError))),
        h('footer', { className:'dsh-pp-meta' },
          data?.about?.version && h('span', { className:'dsh-pp-version' }, 'v' + data.about.version),
          link(projectHome, 'project'), link(projectHome + '/issues', 'feedback')),
        !!data?.changelog?.length && h('details', { className:'dsh-pp-notes' },
          h('summary', { className:'dsh-pp-noteHead' }, glyph('history',15), tr('notes'), glyph('chevron',15)),
          data.changelog.map(renderNotes)));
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
        modelSelectionFor = id => readModelSelection(ctx, id);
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
