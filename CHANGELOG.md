# 变更记录 · Changelog

## 2.4.1

**中文**

- 默认使用 WorkBuddy 风格。单击笔尖直接优化，处理中可停止，完成后可撤销。取消 Shift 点击和 Shift + Enter 的单独预览。升级保留已保存的风格。
- 跟随会话会同时核对服务商和模型，使用与固定模型相同的改写参数。修复聊天推理档位不兼容时只有跟随模式报错的问题。
- 切换模型还没完成时保留草稿。区分网络连接失败、响应超时和返回中断，便于检查实际使用的服务商。
- 简化输入栏按钮和详情浮层。设置页集中显示当前风格的说明，分开管理草稿与历史材料，适配窄窗口和深色模式。

**English**

- WorkBuddy is the default. Click once to rewrite, then use the same control to stop or undo. Shift no longer opens a preview. Upgrades preserve saved styles.
- Follow the provider and model selected in the composer. Rewrites use the same controls as a fixed model, even when the chat has a different reasoning setting.
- Keep the draft untouched while the model is switching. Distinguish connection failures, response timeouts and interrupted streams.
- Simplify composer controls and details. The settings page explains the selected style and separates draft sources from conversation history in wide and narrow layouts.

## 2.3.0

**中文**

- 适配 DSH 0.4.0-rc.1，保留 0.3 兼容范围。更新会话模型读取、图片引用和首条消息的模式建议。
- 新增 WorkBuddy 风格的智能改写。按住 Shift 点击笔尖可先比较原稿与建议稿，确认后再替换。已保存的改写偏好不变。
- 区分用户提问和模型追问，按排错、开发、写作、分析等场景组织提示词。检测到关键限制、数值或字面引用丢失时保留原稿。
- 支持连续中文的历史匹配，排除宿主插入的技能说明和通知。非文本文件仅使用文件名，关闭快捷键后不再拦截按键。
- 设置保存期间可以继续调整。四种附件数量均支持多位数，文件名不再限制为八个。

**English**

- Support DSH 0.4.0-rc.1 alongside 0.3, including current model selection, image references and mode suggestions.
- Shift + click the nib to preview a task-aware rewrite without changing the saved style. Confirm once to apply or keep the original.
- Preserve questions and check literal references and constraints. Match Chinese context and exclude host-injected instructions.
- Treat binary documents as names only. Let disabled shortcuts pass through and support rapid settings edits and multi-digit counts.

## 2.2.3

**中文**

- 鼠标移入或键盘聚焦时立即显示简短的操作提示，按 Esc 可关闭。

**English**

- Show compact action hints immediately on hover or keyboard focus. Press Escape to dismiss.

## 2.2.2

**中文**

- 改写图标换为竖直笔尖，统一各状态的对齐方式，停止按钮不再缩放。

**English**

- Center all composer icons, use an upright nib and keep the stop mark stationary.

## 2.2.1

**中文**

- 补齐模型目录依赖，并在目录读取失败时从宿主模型服务加载列表。
- 输入时立即取消改写。工具栏只显示图标，建议按需展开。

**English**

- Load models through the registered bridge with a host registry fallback.
- Cancel on edit and keep composer suggestions collapsed until requested.

## 2.2.0

**中文**

- 适配 DSH 0.3 的模型列表，修复无法选择改写模型的问题。
- 重做改写设置、输入框按钮、快捷键确认和浮层，让附件数量与开关同排显示。

**English**

- Load rewrite models from the DSH 0.3 models catalog.
- Refresh settings, composer controls, shortcut confirmation and overlays.

## 2.1.5

**中文**

- 修复历史图片及文件被合并成当前草稿附件的问题，分别标记输入框与历史证据。
- 明确没有输入框图片时不能根据历史材料宣称本次附有截图；回退重试沿用相同来源边界。

**English**

- Separate composer attachments from historical images and files, including fallback retries.
- Prevent historical evidence from implying that the current draft includes screenshots or files.

## 2.1.4

**中文**

- 结果直接显示为面板，删除重复的折叠摘要行。
- 手动改字前后，回退操作统一使用同一箭头图标。

**English**

- Show the result panel directly without a duplicate disclosure summary.
- Use the same restore arrow before and after manual edits.

## 2.1.3

**中文**

- 草稿发送或手动清空后，清除回退原稿、结果说明和技能建议；取消未完成的增强，丢弃迟到响应。
- 保留发送前手动修改后的回退能力。

**English**

- Clear restore snapshots and result advice when the composer is emptied; cancel pending enhancement and ignore late responses.
- Keep explicit restore available across manual edits before sending.

## 2.1.2

**中文**

- 参考范围全部迁移至插件设置页，输入区不再显示该入口。
- 加载态采用蓝底停止方块，与常态纸飞机明确区分。
- 模型选择合并为单一控件，跟随会话与固定模型原子保存；媒体关闭时隐藏数量。
- 浏览器读取附件前执行数量限制；修复快捷键开关保存后未即时生效、旧配置字段显示与请求不一致。

**English**

- Move all source controls to plugin settings and remove the composer entry.
- Distinguish loading with a filled blue stop action.
- Save model routing atomically with a unified picker and hide inactive media counts.
- Enforce attachment counts before reading bytes; synchronize shortcut opt-in and legacy configuration behavior.

## 2.1.1

**中文**

- 输入区仅保留紧凑增强按钮与默认折叠的参考范围；引用选项改为单列，关闭媒体时隐藏数量框。
- 结果和技能建议只在有结果时出现并可折叠，取消悬浮覆盖；修复中英文历史媒体标签中的 undefined。

**English**

- Keep a compact enhance action and collapsed source controls; use a single column and hide counts while media is disabled.
- Show collapsible results and skill advice only after a result, without floating overlays; fix undefined historical-media labels.

## 2.1.0

**中文**

- 记录当前独立设置：会话文字、历史图片/文件文本、草稿图片/文件、固定模型、改写方式和快捷键，并注明默认值和数量上限。
- 明确历史文字只从当前会话内存记录选取，按草稿词项相关性排序并受消息数、字符数、token 预算及模型窗口比例约束；磁盘日志正文不作为模型上下文。
- 明确媒体限额和跳过策略，以及每次模型调用均独立、无状态且不带 provider session id。
- 理由：避免将有界摘录描述为完整历史、混淆草稿媒体与历史媒体开关，或暗示模型会话被持久化。增强失败时原草稿保持不变；若无法确认分段编辑安全回滚，不以整稿覆盖，避免抹掉并发编辑。

**English**

- Documented the independent controls for conversation text, historical images/file text, draft images/files, fixed-model selection, rewrite style and shortcut, including defaults and count limits.
- Clarified that history text is selected only from the current conversation's in-memory record, ranked by draft-term relevance and bounded by message, character, token-budget and model-window limits; on-disk log text is not model context.
- Recorded media limits and skip behavior, plus independent stateless model calls without a provider session id.
- Rationale: avoid describing bounded excerpts as full history, conflating draft and historical media controls, or implying persistent model sessions. Failures leave the original draft intact; if segmented edits cannot be safely rolled back, the plugin does not overwrite the whole draft and risk erasing concurrent edits.

## 2.0.0

**中文**

- 独立重构版本。保留原地改写、撤销、首条消息模式建议及分档技能推荐，不自动发送消息、切换模式或执行技能。
- 优先返回可用草稿：遇到追问时尝试提取改写或按经典规则重试，仍不可用则保留原稿。
- 升级及数据边界见 [中文指南](README.md)：关闭文件内容引用不等于隐藏文件名，关闭历史引用也不等于禁用首条消息判断。

**English**

- Independent rebuild. In-place rewrites, undo, first-message mode advice and tiered skill suggestions remain. Sending, switching modes and executing skills stay under user control.
- When a model asks a question instead of rewriting, the host tries to recover a rewrite or retries with classic rules; otherwise it keeps the draft.
- See the [English guide](README.en.md) for upgrades and data boundaries. Disabling file content does not hide filenames; disabling history does not turn off first-message detection.
