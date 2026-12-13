# Prompt Pilot for DeepSeek Harness

[中文完整说明](README.md) · [Changelog](CHANGELOG.md) · [Issues](https://github.com/asterdot/dsh-prompt-pilot/issues)

Write a draft in the DSH composer, click Enhance, review the replacement, and send it yourself. Prompt Pilot can use selected conversation context and attachments, then suggest a working mode and relevant skills.

**Enhancement calls a model before you send a chat message. It does not send the message, execute the draft, switch modes, or run skills.**

## Source versus published packages

This guide describes the current `main` source. The published package and the working source differ:

| Source | Status | Settings behavior |
| --- | --- | --- |
| npm `dsh-prompt-pilot@2.2.3`, GitHub tag `v2.2.3`, and its Release asset | Published snapshots | Image counts are capped at four and file-content counts at two; the subsequent fixes below are absent |
| Current GitHub `main` | Includes subsequent fixes, without a new package release | Controls remain usable during saves; count fields allow temporary blanks; all four content counts have no fixed ceiling; filenames are no longer truncated to eight |

The source manifest still says `2.2.3`. Check the installation source and commit as well as the version number. Updating `main` does not change npm packages, existing tags, or Release assets.

## Install and start

The manifest declares DSH `^0.3.0-alpha.1` and Node.js `>=22.0.0`. Installation compatibility is determined by the running DSH version. Use a desktop or web profile with the conversation composer, host model service, and an available model. Attachment support also depends on the host and provider.

To install the published package, add `dsh-prompt-pilot@2.2.3` through DSH plugin management. The regular CLI can manage a web profile:

```sh
dsh plugin --profile web add dsh-prompt-pilot@2.2.3
```

For Desktop, prefer plugin management inside the application. Replace `web` with `desktop` only when using the Desktop-installed CLI that permits management of that reserved profile: initialize the profile by opening Desktop once, then fully quit the application before running the command. The regular npm CLI rejects the reserved `desktop` profile; do not edit the profile manually to bypass this.

To use the current source fixes:

```sh
git clone https://github.com/asterdot/dsh-prompt-pilot.git
cd dsh-prompt-pilot
npm install
npm run check
npm test
npm run pack
```

Add the resulting archive through plugin management, or install it into a web profile using its actual absolute path:

```sh
dsh plugin --profile web add "/absolute/path/to/dist/dsh-prompt-pilot-2.2.3.tgz"
```

Desktop installation follows the CLI conditions above or uses the application's plugin manager. Plugin management can also install a local source directory as a link. A linked directory and a registry package are different sources even when their version numbers match. Re-adding an installed package may return “already installed” without changing its source. Use the plugin manager's source-switching flow; do not assume repeated installation reloads changed files.

For a linked directory, recomposing the profile by re-enabling its plugin can reload modified code on hosts with HMR. Follow any restart instruction returned by the host. Check the model, reference settings, counts, and shortcuts after an upgrade. If another prompt rewriting plugin is enabled, disable one to avoid duplicate controls.

For a first try:

1. Enable the plugin in the profile you actually use and select an available DSH model.
2. Open the plugin settings. Start with the faithful rewrite strategy and the conversation model; image and file-content switches are off by default.
3. Write a draft and click the Prompt Pilot button in the composer.
4. Review the replacement, attachment references, and any skill names before sending it yourself.
5. Undo or keep editing if the result does not fit. A clear draft can legitimately remain unchanged.

## Enhance, stop, and restore

The main button starts enhancement when idle, stops the request while running, and restores the original while undo is available. Failed or unusable output does not overwrite the original draft. When a model returns questions, the plugin tries to recover a usable rewrite or retry with the classic rules; one enhancement can therefore make multiple model calls.

Before applying a result, the client checks the session, draft content and revision, and attachment positions. Editing the draft or switching sessions during a request prevents a stale result from overwriting new work.

After manual edits, a separate restore control may remain. It is an explicit request to restore the original, so review any edits you still need before using it. Restoration also checks whether the change can be applied safely and can refuse. The restore record is temporary runtime state, not a durable history across restarts, reloads, or reinstallation.

## Strategies and model selection

| Strategy | Config value | Purpose |
| --- | --- | --- |
| Faithful rewrite (default) | `legacy` | Preserve intent and specifics; remove repetition and clarify wording and constraints |
| Intent-focused rewrite | `intent-first` | Edit only when there is a concrete improvement supported by the available evidence; do not guess missing goals |
| Compact specification | `workbuddy` | Organize desired results, inputs, dependencies, constraints, and acceptance checks for a handoff |

All strategies prepare a prompt rather than executing its task. They instruct the model to preserve language, identifiers, paths, quotations, and literal references such as `@"folder/my file"`. Review the result because model behavior is not guaranteed.

“Follow this conversation” prefers the conversation's selected model, falling back to the host default when necessary. Selecting a specific model pins it for enhancement only; it does not change the chat model. Fixed routing uses `useCustomModel`, `enhanceProvider`, and `enhanceModel`.

A model being listed does not establish valid credentials, remaining quota, or support for images or files. Choose a model and provider that support the evidence you want to use.

Settings save automatically. On current `main`, changes are submitted in order while the controls remain usable. A failed save shows an error and a retry action. Count fields may be blank while editing; leaving an unfinished blank restores the last valid value rather than saving zero.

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

On current `main`, the four counts default to `2` and accept any nonnegative safe integer. There is no additional image-four/file-two ceiling. A count is the maximum number of items to use, not a requirement to find that many. `0` means no content, not unlimited. Availability, size, host capabilities, and model support can still reduce the number admitted.

Names and content are handled separately. Turning file content off or setting its count to zero does not hide filenames. Current source does not truncate filenames to eight. Draft names have directory parts removed and control characters cleaned; the host sanitizes names too, and long names are shortened.

Names can themselves be sensitive. To exclude draft attachment names, remove those attachments and check the draft for typed names or paths. To exclude historical filenames, disable conversation context.

### Size and preview limits

| Evidence | Default handling |
| --- | --- |
| Individual draft image | Up to `5,000,000 bytes`; valid size limits published by the host take precedence |
| Aggregate draft images | Up to `10,000,000 bytes` of original data per request; host size limits take precedence |
| Prepared draft image request | Attachment service is asked for up to `1024 × 1024` and `1 MiB` |
| Individual draft file | Up to `5 MiB` (`5,242,880 bytes`) |
| Draft text-file preview | Up to `6,000` characters |
| Historical file preview | Existing message preview, truncated to `4,000` characters by default |

Decimal bytes and MiB are different units. Raising counts does not remove size limits or enlarge the model context window. Unsupported, oversized, or unreadable attachments are skipped. Text files are decoded and excerpted; other files are handed to the attachment service when available, without a promise that every format can be parsed.

### Historical text selection

Only the active conversation's in-memory record is used, not on-disk session logs or other conversations. User and assistant text is ranked by lexical relevance, with newer messages winning ties. By default, at most 24 messages are selected, restored to conversation order, and truncated to 4,000 characters each. The historical text budget is 6,000 tokens and at most 5% of the model context window when metadata is available.

These are historical text budgets, not a total request budget for drafts, media, filenames, and every other evidence source. Historical media is selected separately using its counts. Restate critical requirements in the draft or attach the necessary material to the current composer when an excerpt is insufficient.

## Mode and skill suggestions

For a first-message draft, the plugin can suggest a mode and a short reason, including `standard`, `ptc`, `ops`, `extreme`, or `creative`. Available modes depend on your DSH installation. Advice does not switch modes, and first-message detection uses the in-memory record only.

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
| Saving locks controls or counts remain capped | Check whether you installed the published `2.2.3` snapshot instead of fixed source; the version number alone is insufficient |
| A cleared count reappears | Blank is temporary; type `0` or disable its switch if you want no content |
| The model knows a filename with content off | Names are independent; remove draft attachments or disable conversation context for historical names |
| Missing file details | Check preview lengths, source switches, file size, existing historical previews, and model format support |
| Missing images | Check source, count, per-image and aggregate size, attachment service, and model capabilities |
| Incomplete history | Relevant history is excerpted and budgeted; restate important details in the draft |
| Draft remains unchanged | It may already be usable, or the output was unusable; inspect the status before retrying |
| Reasoning-only or truncated output | Shorten the draft, retry, or choose another model |
| Authentication, quota, or rate errors | Check the provider account in DSH; wait before retrying a rate limit |
| Timeout or interrupted request | Default timeout is 90 seconds; check the network, reduce evidence, or try another model |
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

Configuration defaults: `ruleSet=legacy`, `useCustomModel=false`, `contextEnabled=true`; `contextImages`, `contextFileContents`, `composerImages`, `composerFiles`, and `shortcutEnabled` are false. All four `*Count` fields default to two. `referenceContext`, `referenceImages`, and `referenceFiles` are legacy compatibility keys; new fields take precedence. Use the settings UI rather than overwriting a profile with conflicting old and new values.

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
