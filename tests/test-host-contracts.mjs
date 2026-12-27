import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoute, generate } from '../host/llm.js';
import { addDraftSkill, selectDraftSkill } from '../host/skills.js';
import { REASONING_HEADROOM_TOKENS } from '../host/config.js';
import { handle } from '../host/handle.js';
import { resolveConfig } from '../host/config.js';
import { sessionHasContext } from '../host/session-log.js';
import { splitModeAdvice } from '../host/mode-advice.js';
import { safeAttachmentName, admitComposerImage } from '../host/attachments.js';

test('pin, session next, last-used and default routes are lazy alternatives', () => {
  const next = { provider: 'n', model: 'one', reasoningEffort: 'high' };
  const lastUsed = { provider: 'l', model: 'two' };
  const fallback = { provider: 'd', model: 'three' };
  let selection = { next, lastUsed };
  const services = { sessions: { get: () => ({}) }, sessionProjections: { snapshot: () => ({ values: { modelSelection: selection } }) }, agentDefaultModel: { currentSelection: () => fallback } };
  const scope = { get: key => services[key] };
  const pin = { enhanceProvider: 'p', enhanceModel: 'four', useCustomModel: true };
  assert.deepEqual(resolveRoute({ get: assert.fail }, 's', pin), { provider: 'p', model: 'four' });
  assert.equal(resolveRoute(scope, 's', { ...pin, useCustomModel: false }), next);
  selection = { next: { provider: 'partial' }, lastUsed };
  assert.equal(resolveRoute(scope, 's', {}), lastUsed);
  selection.lastUsed = { provider: 'old', model: ' ' };
  assert.equal(resolveRoute(scope, 's', {}), fallback);
  selection = { lastUsed };
  assert.equal(resolveRoute(scope, 's', { ...pin, enhanceModel: '' }), lastUsed);
  services.sessionProjections.snapshot = () => { throw Error('offline'); };
  assert.equal(resolveRoute(scope, 's', {}), fallback);
});

function fixture(stream, signal, provider = 'local') {
  const budgets = [], requests = [];
  const llm = {
    listProviders: () => [{ id: provider }], resolveModelInfo: async () => ({}),
    prepareCall: async ({ maxTokens }) => {
      budgets.push(maxTokens);
      return { config: {}, stream: request => { requests.push(request); return stream(budgets.length); } };
    },
  };
  const run = () => generate({ llm }, { maxOutputTokens: 300, maxOutputChars: 500, ruleSet: 'legacy' }, { provider, model: 'mock' }, 'draft', { hasContext: false, turns: [] }, [], signal, new Map(), 'session');
  return { run, budgets, requests };
}

for (const cause of ['reasoning', 'max-tokens']) test('retry discards prior stream: ' + cause, async () => {
  function* stream(attempt) {
    if (attempt === 1 && cause === 'reasoning') yield { type: 'reasoning-delta', text: 'private' };
    else if (attempt === 1) {
      yield { type: 'text-delta', text: 'partial' };
      yield { type: 'finish', reason: { kind: 'max-tokens' } };
    } else yield { type: 'text-delta', text: 'final answer' };
  }
  const detached = cause === 'reasoning';
  const f = fixture(stream, new AbortController().signal, detached ? 'mock-deepseek' : 'local');
  assert.equal(await f.run(), 'final answer');
  const first = 300 + REASONING_HEADROOM_TOKENS;
  assert.deepEqual(f.budgets, [first, first * 2]);
  for (const request of f.requests) assert.equal(Object.hasOwn(request, 'sessionId'), false);
});

test('abort during streaming closes iterator and never retries', async () => {
  const controller = new AbortController();
  const reason = Error('caller cancelled');
  let closed = false;
  function* stream() {
    try { controller.abort(reason); yield { type: 'finish', reason: { kind: 'max-tokens' } }; }
    finally { closed = true; }
  }
  const f = fixture(stream, controller.signal);
  await assert.rejects(f.run(), err => err === reason);
  assert.ok(closed);
  assert.equal(f.budgets.length, 1);
});

test('two-tier selection respects attachment evidence, opt-out and invocation rights', async () => {
  const skills = ['office', 'office-docx', 'private-check'].map(name => ({ name, invocation: { modelInvocable: name !== 'private-check' } }));
  const services = { agents: { get: () => ({ session: { header: { cwd: '/work' } } }) }, tools: { get: () => ({}) }, skills: { snapshot: async () => ({ skills }) } };
  const outcome = { kind: 'unchanged', text: '整理材料' };
  const choose = draft => addDraftSkill({ get: key => services[key] }, 's', draft, ['report.docx', 'scan.pdf'], outcome);
  assert.deepEqual(await choose('整理材料 private-check'), { outcome, skillAdvice: { likely: ['office-docx'], possible: ['office'] } });
  assert.deepEqual(await choose('整理材料，不要使用技能'), { outcome, skillAdvice: null });
});

test('pure skill ranking is deterministic and never mutates catalog input', () => {
  const catalog = [{ name: 'office-docx', invocation: { modelInvocable: true }, description: '触发词：文档、docx' }, { name: 'private-check', invocation: { modelInvocable: false } }];
  const snapshot = JSON.stringify(catalog);
  assert.deepEqual(selectDraftSkill('制作文档', ['report.docx'], catalog), { likely: ['office-docx'], possible: [] });
  assert.equal(JSON.stringify(catalog), snapshot);
  assert.deepEqual(selectDraftSkill('整理材料，不要使用技能', [], catalog), { likely: [], possible: [] });
});

test('0.4 session model selection prefers getProjections, while 0.3 still has snapshot', () => {
  const next={provider:'current',model:'next'};
  const services={
    sessions:{get:()=>({id:'s'})},
    sessionProjections:{
      getProjections:(session,keys)=>{
        assert.deepEqual(keys,['modelSelection']);assert.equal(session.id,'s');
        return {values:{modelSelection:{next}}};
      },
      snapshot:assert.fail,
    },
  };
  assert.deepEqual(resolveRoute({get:k=>services[k]},'s',{}),next);
});

function offline({messages=[], answers=[], settings={}, models={}, presets, attachments}={}) {
  const calls=[];
  const services={
    sessions:{get:()=>({deriveMessages:()=>messages})},
    agentDefaultModel:{currentSelection:()=>({provider:'offline',model:'example'})},
    agentPresets:presets && {list:async()=>presets},
    attachments,
  };
  const scope={get:name=>services[name],llm:{
    listProviders:()=>[{id:'offline'}],
    resolveModelInfo:async()=>models,
    prepareCall:async config=>({config,async *stream(req){
      const answer=answers[calls.length] ?? 'ENHANCED\n请整理材料并保留原意。';
      calls.push(req);
      yield {type:'text-delta',text:answer};
      yield {type:'finish',reason:{kind:'stop'}};
    }}),
  }};
  const post=async(draft,extra={})=>{
    const req=new Request('http://localhost/api/prompt-pilot',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({sessionId:'s',draft,...extra})});
    const body=await (await handle(scope,resolveConfig(settings),req,null,new Map())).json();
    assert.equal(body.ok,true,body.message);return body;
  };
  return {scope,calls,post};
}

test('one-off preview leaves saved style and context disabled, never calls the model twice for an inquiry',async()=>{
  const messages=[{role:'user',source:{kind:'user'},content:'PRIVATE_HISTORY'}];
  const query='为什么插件在升级后无法加载，如何检查兼容性？';
  const f=offline({messages,settings:{ruleSet:'legacy',contextEnabled:false},
    answers:['MODE_ADVICE chat | 只需要解释。 \nENHANCED\n'+query,'UNCHANGED']});
  const a=await f.post('为什么升级后插件不见了？',{preview:true,wantModeAdvice:true});
  assert.equal(f.calls.length,1);assert.equal(a.text,query);assert.equal(a.focus,'question');
  assert.equal(a.modeAdvice.mode,'chat');assert.equal(a.ruleSet,'workbuddy');
  assert.match(f.calls[0].system,/Keep this an inquiry/);
  assert.doesNotMatch(JSON.stringify(f.calls[0]),/PRIVATE_HISTORY/);
  const b=await f.post('如何检查版本？',{ruleSet:'workbuddy'});
  assert.equal(b.ruleSet,'legacy');assert.equal(b.kind,'unchanged');assert.equal(f.calls.length,2);
});

test('lossy retry cannot bypass the same constraint checks or leak MODE_ADVICE',async()=>{
  const f=offline({answers:['CLARIFY\n你希望写多少字？','MODE_ADVICE chat | 建议。\nENHANCED\n写一篇 500 字报告。']});
  const draft='请写一段 100 字的摘要';
  const body=await f.post(draft);
  assert.equal(f.calls.length,2);assert.equal(body.text,draft);
  assert.equal(body.reason,'constraint-lost');assert.equal(body.modeAdvice,undefined);
});

test('a rejected rewrite also suppresses unsuitable advice from the same response',async()=>{
  const f=offline({answers:['MODE_ADVICE cordis | 此任务要开发插件。\nENHANCED\n请实现插件并修改文件。']});
  const draft='请写 100 字的说明，不要改文件。';
  const body=await f.post(draft,{wantModeAdvice:true});
  assert.equal(body.reason,'constraint-lost');assert.equal(body.text,draft);
  assert.equal(body.modeAdvice,undefined);assert.equal(body.skillAdvice,undefined);
});

test('fenced protocol output keeps the draft free of status and recommendation lines',async()=>{
  const f=offline({answers:['\x60\x60\x60text\nMODE_ADVICE chat | 讨论问题。\nENHANCED：请解释插件版本和运行环境如何匹配？\n\x60\x60\x60']});
  const body=await f.post('插件版本怎么匹配？',{wantModeAdvice:true});
  assert.equal(body.modeAdvice.mode,'chat');
  assert.equal(body.text,'请解释插件版本和运行环境如何匹配？');
});

test('Chinese relevance beats recency and host-injected data is never evidence',async()=>{
  const injected={role:'user',source:{kind:'skill'},content:[
    {type:'text',text:'PRIVATE_INJECTION 插件加载失败问题'},{type:'file',attachment:{name:'private.txt'},textPreview:'PRIVATE_FILE'},
    {type:'image',attachment:{attachmentId:'private-image'}},
  ]};
  assert.equal(sessionHasContext(offline({messages:[injected]}).scope,'s'),false);
  const f=offline({messages:[
    {role:'user',source:{kind:'user'},content:'昨天解决了插件加载时报错的情况，保留兼容旧版的要求'},
    {role:'user',content:'无关的旅行计划'},
    injected,
  ],settings:{historyMaxMessages:1,contextImages:true,contextFileContents:true}});
  const result=await f.post('继续检查插件加载失败问题');
  const content=JSON.stringify(f.calls[0].messages);
  assert.match(content,/保留兼容旧版/);
  assert.doesNotMatch(content,/旅行计划|PRIVATE_|private\.txt|private-image/);
  assert.equal(result.historyTurns,1);assert.equal(result.historyTruncated,true);
  assert.equal(result.contextImagesUsed,0);
});

test('real 0.4 attachment refs, filenames and output caps are honored',async()=>{
  const ref={attachmentId:'img',name:'screen.png',mediaType:'image/png',bytes:1,width:1,height:1};
  const attachments={saveImage:async data=>{assert.equal(data.name,'screen.png');return ref;},readImageRequest:assert.fail,saveFile:assert.fail};
  const f=offline({attachments,models:{inputModalities:['image','text'],limits:{maxOutputTokens:512}},
    messages:[{role:'user',content:[{type:'file',attachment:{name:'D:\\private\\history.txt'}}]}],
    settings:{composerImages:true,composerFiles:true}});
  const body=await f.post('整理材料',{images:[{name:'D:/private/screen.png',mediaType:'image/png',data:'YQ=='}],
    files:[{name:'D:/private/book.pdf',mediaType:'application/pdf',data:'eA=='}]});
  assert.equal(body.imagesUsed,1);assert.equal(body.filesUsed,0);assert.equal(body.filesSkipped,1);
  const call=f.calls[0];assert.equal(call.maxTokens,512);
  assert.deepEqual(call.messages[0].content.find(p=>p.type==='image'),{type:'image',attachment:ref});
  const content=JSON.stringify(call.messages);
  assert.match(content,/history\.txt/);assert.match(content,/book\.pdf/);assert.doesNotMatch(content,/private|eA==/);
  assert.equal(safeAttachmentName('C:\\folder\\test.md'),'test.md');
  await assert.rejects(admitComposerImage({get:()=>undefined}, {},1,{}),err=>err.code==='IMAGE_UNAVAILABLE');
});

test('text-only model skips image bytes and excludes broken mode suggestions',async()=>{
  const f=offline({settings:{composerImages:true,contextImages:true},models:{inputModalities:['text']},
    messages:[{role:'user',content:[{type:'image',attachment:{attachmentId:'hidden'}}]}],
    attachments:{saveImage:assert.fail},presets:[{id:'chat',broken:'unavailable'}],
    answers:['MODE_ADVICE chat | 只需问答。\nENHANCED\n请整理文档。']});
  const result=await f.post('整理材料',{images:[{mediaType:'image/png',data:'YQ=='}],wantModeAdvice:true});
  assert.equal(result.imagesSkipped,1);assert.equal(result.contextImagesSkipped,1);
  assert.equal(result.modeAdvice,undefined);assert.doesNotMatch(JSON.stringify(f.calls[0].messages),/hidden/);
});

test('current and legacy advice ids map to real 0.4 presets',()=>{
  for(const [id,expected] of [['chat','chat'],['ops','ptc'],['creative','cordis'],['extreme','minimal'],['standard','standard']]){
    assert.equal(splitModeAdvice('MODE_ADVICE '+id+' | 理由\n正文').advice.mode,expected);
  }
});

test('model service failures use the host error response without echoing private details',async()=>{
  const {scope}=offline();
  for(const code of ['RATE_LIMIT','UNKNOWN']){
    scope.llm.prepareCall=async()=>{throw Object.assign(new Error('PRIVATE_DIAGNOSTIC'),{code})};
    const req=new Request('http://localhost/api/prompt-pilot',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({draft:'整理材料'})});
    const body=await (await handle(scope,resolveConfig({}),req,null,new Map())).json();
    assert.equal(body.ok,false);assert.equal(body.code,code);
    assert.doesNotMatch(body.message,/PRIVATE_DIAGNOSTIC/);
    if(code==='RATE_LIMIT')assert.match(body.message,/限流/);
  }
});

test('0.4 single-host skill suggestions honor the active workspace machine',async()=>{
  const skills=['local','other'].map(host=>({name:host+'-doc',invocation:{modelInvocable:true},description:'关键词：文档',resourceBase:{kind:'directory',host}}));
  const services={agents:{get:()=>({session:{}})},tools:{get:()=>({})},workingDirectory:{host:()=>({cwd:'/project',id:'local'})},
    execHostPolicy:{canSwitchHosts:()=>false},skills:{snapshot:async opts=>{assert.equal(opts.host,'local');assert.equal(opts.cwd,'/project');return {skills}}}};
  const result=await addDraftSkill({get:key=>services[key]},'session','文档',[],{kind:'enhanced',text:'请整理文档。'});
  assert.deepEqual(result.skillAdvice,{likely:['local-doc'],possible:[]});
});

