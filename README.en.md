# Prompt Pilot for DeepSeek Harness

[中文完整说明](README.md) · [Changelog](CHANGELOG.md) · [Issues](https://github.com/asterdot/dsh-prompt-pilot/issues)

Write a draft in the DSH composer, click the nib, review the replacement, and send it yourself. Prompt Pilot can use selected conversation context and attachments, then suggest a working mode and relevant skills.

**Enhancement calls a model before you send a chat message. It does not send the message, execute the draft, switch modes, or run skills.**

## Getting started with 2.4.1

**Click the nib to rewrite your draft in place.** While it runs, click to stop. Once the result appears, click the undo arrow to restore your original. You decide when to send the message.

**WorkBuddy** is the default style. It uses your existing DSH model and needs no WorkBuddy account. Upgrades preserve your selected style. Choose an option under **Rewrite style** to change it. Hover over the nib to see the active style. A blue dot indicates that conversation history is available. An orange dot on the retry button indicates a failed rewrite.

The smart editor distinguishes questions, troubleshooting, analysis, writing and development. It aims for a concise request, usually under 800 characters, while prioritizing supplied details. An inquiry should remain an inquiry. For a requested fix, the editor targets the reported behavior and a check for success. Local checks can reject missing literals, changed quantities, lost restrictions, apparent answers or oversized output. Review the result before sending because the checks cannot catch every semantic change.

## Install or upgrade

The manifest declares DSH `^0.3.0-alpha.1 || ^0.4.0-rc.1`. This build was tested with DSH `0.4.0-rc.1`. The plugin's own tests require Node.js 22 or later. Use the runtime required by the host when launching DSH.

Choose the archive from [GitHub Releases](https://github.com/asterdot/dsh-prompt-pilot/releases/tag/v2.4.1) or the [npm package](https://www.npmjs.com/package/dsh-prompt-pilot/v/2.4.1) in the desktop plugin manager. If you linked the local directory, refresh the installed plugins list and check for version 2.4.1. Re-enable the plugin if the old UI persists. Save any active work before restarting DSH.

For a web profile, use the npm package name or substitute the absolute path to the archive.

```sh
dsh plugin --profile web add dsh-prompt-pilot@2.4.1
```

Use the Desktop plugin manager for the reserved desktop profile. Re-adding a package may leave the installed source unchanged. Check its source, version, model, reference settings, counts and shortcuts after an upgrade. Run `npm run pack` from this package's source directory to create a local archive.

### First use

1. Enable the plugin in the profile you actually use and select an available DSH model.
2. Open the plugin settings. WorkBuddy is the default for new installs. Upgrades retain saved styles. Image and file contents are off by default.
3. Write a draft and click the Prompt Pilot button in the composer.
4. Review the replacement, attachment references, and any skill names before sending it yourself.
5. Undo or keep editing if the result does not fit. A clear draft can legitimately remain unchanged.

## Enhance, stop, and restore

The nib is inactive for a blank draft. Use the stop square during a rewrite or the undo arrow after it finishes. The details arrow shows why a draft stayed unchanged, which materials were skipped, or which modes and skills were suggested. Press Esc to dismiss the panel. Failed or unusable output does not overwrite the original draft. When the model asks for more details instead of editing, the plugin may recover the usable portion or try one classic rewrite. A correctly rewritten question needs no retry.

Before applying a result, the client checks the session, draft content and revision, and attachment positions. Editing the draft or switching sessions during a request prevents a stale result from overwriting new work.

After manual edits, a separate restore control may remain. It is an explicit request to restore the original, so review any edits you still need before using it. Restoration also checks whether the change can be applied safely and can refuse. The restore record is temporary runtime state, not a durable history across restarts, reloads, or reinstallation.

## Strategies and model selection

| Strategy | Config value | Purpose |
| --- | --- | --- |
| WorkBuddy (default) | `workbuddy` | Adapt the rewrite to the task and avoid adding unsupported constraints or technologies |
| Faithful edit | `legacy` | Preserve intent and specifics; remove repetition and clarify wording and constraints |
| Expand intent | `intent-first` | Edit only when there is a concrete improvement supported by the available evidence; do not guess missing goals |

All strategies prepare a prompt rather than executing its task. They instruct the model to preserve language, identifiers, paths, quotations, and literal references such as `@"folder/my file"`. Review the result because model behavior is not guaranteed.

**Follow this conversation** reads the provider and model selected in the composer on each click. A pending switch or a conflict with the live session leaves the draft untouched. Wait for the picker to settle and click again. The host default applies when there is no conversation selection.

Provider IDs matter when several providers list the same model. Fixed and session-based rewrites use the same controls. The adapter determines reasoning effort for rewrites independently of the conversation. A failed call never sends the draft to another provider.

Selecting a specific model pins it for enhancement only; it does not change the chat model. Fixed routing uses `useCustomModel`, `enhanceProvider`, and `enhanceModel`.

A model being listed does not establish valid credentials, remaining quota, or support for images or files. Choose a model and provider that support the evidence you want to use.

Settings save automatically. Changes are submitted in order while the controls remain usable. A failed save shows an error and a retry action. Count fields may be blank while editing. Leaving an unfinished blank restores the last valid value.

## Reference sources

Draft attachments and historical attachments are independent. Disabling conversation context does not disable draft attachment reading.

| Setting | Default | Evidence used when enabled | When off or count is zero |
| --- | --- | --- | --- |
| Conversation context | On | Relevant text from this conversation; gates historical media and filenames | No historical text, images, file content, or filenames |
| Historical images | Off | Images already in the in-memory conversation | No historical image content |
| Historical file content | Off | Existing text previews in in-memory messages | No historical file content; filenames can remain while conversation context is on |
| Draft images | Off | Images currently attached to the composer | No draft image content |
| Draft file content | Off | Files currently attached to the composer | No draft file content; filenames can remain |

Historical file reading uses previews already present in memory. It does not reopen old local files, download their originals, or perform OCR automatically.

### Counts and filenames

The four counts default to `2` and accept any nonnegative safe integer. There is no additional image-four/file-two ceiling. A count is the maximum number of items to use, not a requirement to find that many. `0` means no content, not unlimited. Availability, size, host capabilities, and model support can still reduce the number admitted.

Names and content are handled separately. Turning file content off or setting its count to zero does not hide filenames. Current source does not truncate filenames to eight. Draft names have directory parts removed and control characters cleaned; the host sanitizes names too, and long names are shortened.

Names can themselves be sensitive. To exclude draft attachment names, remove those attachments and check the draft for typed names or paths. To exclude historical filenames, disable conversation context.

### Size and preview limits

| Evidence | Default handling |
| --- | --- |
| Individual draft image | Up to `5,000,000 bytes`; valid size limits published by the host take precedence |
| Aggregate draft images | Up to `10,000,000 bytes` of original data per request; host size limits take precedence |
| Prepared draft image request | DSH stores an image reference for the model adapter. Text-only models skip images |
| Individual draft file | Up to `5 MiB` (`5,242,880 bytes`) |
| Draft text-file preview | Up to `6,000` characters |
| Historical file preview | Existing message preview, truncated to `4,000` characters by default |

Decimal bytes and MiB are different units. Raising counts does not remove size limits or enlarge the model context window. Unsupported, oversized, or unreadable attachments are skipped. Text files are decoded and excerpted. Other files contribute only their names. This avoids disclosing local storage paths.

### Historical text selection

Only the active conversation's in-memory record is used, not on-disk session logs or other conversations. Injected notices and skill instructions with a host source are excluded. Distinct adjacent Chinese character pairs and other word tokens determine relevance. Newer messages win ties. By default, at most 24 messages are selected, restored to conversation order, and truncated to 4,000 characters each. The historical text budget is 6,000 tokens and at most 5% of the model context window when metadata is available.

These are historical text budgets, not a total request budget for drafts, media, filenames, and every other evidence source. Historical media is selected separately using its counts. Restate critical requirements in the draft or attach the necessary material to the current composer when an excerpt is insufficient.

## Mode and skill suggestions

For a first-message draft, the plugin can suggest a mode and a short reason, including `standard`, `chat`, `ptc`, `minimal` or `cordis`. Available modes depend on your DSH installation. Advice does not switch modes, and first-message detection uses the in-memory record only.

Skill suggestions are selected locally from the available catalog, grouped by likely or possible relevance. The full catalog is not sent to the rewriting model. Availability depends on the active agent, working directory, and access to the skill tool. The panel can copy skill names; add the names you want to the draft yourself. Copying does not modify the draft, and displaying, copying, or manually adding a name does not immediately load or run that skill. A draft explicitly opting out of skills is respected. Suggestions may be absent without enhancement failing.

## Shortcuts

Shortcuts are disabled by default. Enable them in plugin settings before use. The command ID is `prompt-enhance.run`.

| Environment | Default binding |
| --- | --- |
| Windows desktop | `Ctrl+E` |
| macOS desktop | `Cmd+E` |
| Windows web | `Ctrl+Alt+E` |
| macOS web | `Cmd+Alt+E` |

Record a custom combination in settings; `Esc` cancels recording. Restoring defaults requires confirmation. Conflicts with another host command are reported. If the host shortcut service is unavailable, recording and persistence may be unavailable; the composer button remains usable. The shortcut follows the main button: enhance when idle, stop while running, and restore the original when undo is available. The separate restore control after manual edits still requires a click.

## Data and model calls

Enhancement can send the draft, selected historical excerpts, permitted image and file content, and retained filenames to the chosen model provider. A fixed enhancement model may use a different provider from your chat model.

A model request can consume quota even if you never send the resulting chat message. Retries or larger output-budget attempts can add calls. Stopping aborts the local request without guaranteeing reversal of provider processing or billing.

Calls are isolated and carry no provider session id or retained model conversation between enhancements. This does not mean the provider keeps no records; its own data policy still applies. Reference material is treated as evidence rather than editor instructions, but the output still requires review.

## Troubleshooting

| Symptom | Check or action |
| --- | --- |
| Missing button | Check the active profile, plugin enablement, conversation UI, and duplicate rewriting plugins |
| Settings work but enhancement does not | Check host model services, selected provider, credentials, and model availability |
| Model list is unavailable | Retry and check whether the provider is enabled |
| Incompatible with the current DSH version | Verify that the linked directory or installed archive reports 2.4.1 and reload DSH |
| A cleared count reappears | Blank is temporary; type `0` or disable its switch if you want no content |
| The model knows a filename with content off | Names are independent; remove draft attachments or disable conversation context for historical names |
| Missing file details | Check preview lengths, source switches, file size, existing historical previews, and model format support |
| Missing images | Check source, count, per-image and aggregate size, attachment service, and model capabilities |
| Incomplete history | Relevant history is excerpted and budgeted; restate important details in the draft |
| Draft remains unchanged | It may already be usable, or the output was unusable; inspect the status before retrying |
| Reasoning-only or truncated output | Shorten the draft, retry, or choose another model |
| Authentication, quota, or rate errors | Check the provider account in DSH; wait before retrying a rate limit |
| Model changed or is still switching | Check the composer selection. Try again after the change has settled |
| Connection failure, timeout or incomplete reply | Check the provider and model shown in the details. The plugin waits 90 seconds by default. The provider can time out earlier |
| Result or restore is refused | The session, text, or attachment positions may have changed; preserve edits and enhance again |
| No mode or skill advice | Advice is conditional and depends on first-message state and skill availability; it is not required for rewriting |

[Report an issue](https://github.com/asterdot/dsh-prompt-pilot/issues) with plugin version and installation source, DSH version, desktop/web profile, provider and model names, redacted steps, and expected versus actual behavior. Do not include credentials, sensitive raw attachments, or full session logs.

## Development and verification

```sh
npm run check
npm test
npm pack --dry-run --ignore-scripts
```

These check syntax, run regressions, and preview package contents. They do not replace real-host testing. After installation, verify that enhancement leaves the message unsent; stop and undo work; edited drafts and session switches reject stale results; source controls and counts persist; zero reads no content; and shortcut opt-in works.

Configuration defaults: `ruleSet=workbuddy`, `useCustomModel=false`, `contextEnabled=true`; `contextImages`, `contextFileContents`, `composerImages`, `composerFiles`, and `shortcutEnabled` are false. All four `*Count` fields default to two. `referenceContext`, `referenceImages`, and `referenceFiles` are legacy compatibility keys; new fields take precedence. Use the settings UI rather than overwriting a profile with conflicting old and new values.

Integration routes:

| Route | Purpose |
| --- | --- |
| `POST /api/prompt-pilot` | Rewrite and advice |
| `GET/POST /api/prompt-pilot/settings` | Read and save preferences |
| `GET /api/prompt-pilot/settings?scope=composer` | Composer preferences and attachment rules |
| `GET /api/prompt-pilot/settings?scope=models` | Host fallback model catalog |
| `GET /api/prompt-pilot/context-status` | In-memory conversation context probe |

See [index.js](index.js), [client.js](client.js), and [host](host) for implementation; the [Chinese manual](README.md) includes a full configuration field table and usage scenarios.

Released under the [MIT License](LICENSE).
