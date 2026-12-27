import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(process.env.PILOT_CLIENT_SOURCE ? new URL(process.env.PILOT_CLIENT_SOURCE) : new URL('../client.js', import.meta.url),'utf8');
const readerStart=source.indexOf('const bytesToBase64'), readerEnd=source.indexOf('const taskStore',readerStart);
const composerReader=vm.runInNewContext(source.slice(readerStart,readerEnd)+';({readComposerFiles})',{TextDecoder,Uint8Array,btoa});
const defaults = {ruleSet:'legacy',useCustomModel:false,enhanceProvider:'',enhanceModel:'',referenceContext:true,referenceImages:false,referenceFiles:false,contextEnabled:true,contextImages:false,contextFileContents:false,composerImages:false,composerFiles:false,contextImageCount:2,contextFileCount:2,composerImageCount:2,composerFileCount:2,shortcutEnabled:true};
const ok = values => ({ok:true,json:async()=>({ok:true,values})});
const denied = {ok:false,status:503,json:async()=>({ok:false,message:'offline'})};
const settle = () => new Promise(resolve=>setImmediate(resolve));

// Render the registered component, exercising its real effects and event handlers
// without a desktop profile, network, React installation or live keyboard bridge.
function panel(replies, catalog=[{id:'default',models:[{id:'default'}]}], fallback) {
  let cursor, plugin, Section, dictionary;const hooks={};
  const slots=[], effects=[], calls=[];
  const React={
    createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
    useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}];},
    useRef(initial){const i=cursor++;return slots[i]??={current:initial};},
    useCallback(fn){return fn;},
    useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j])){const next=slots[i]={deps};effects.push(()=>{old?.cleanup?.();next.cleanup=fn()})}}
  };
  vm.runInNewContext(source,{window:{__promptPilotTestHooks:hooks,__ModuleLoader__:{load:d=>{plugin=d.factory(()=>React)}}},AbortController,setInterval:()=>1,clearInterval(){},fetch:async(url,opt)=>{if(url==='/api/prompt-pilot/settings?scope=models')return fallback();assert.equal(url,'/api/prompt-pilot/settings');calls.push(opt);assert.ok(replies.length);return replies.shift()}});
  assert.deepEqual([...plugin.inject], ['slots','locale']);
  plugin.apply({effect:fn=>{if(fn.name!=='installStyles')fn()},inject(){},get(){},remote:{models:{catalog:async()=>({ok:true,value:{groups:catalog}})}},locale:{register:(_,d)=>{dictionary=d.en},bind:()=>key=>dictionary[key]},slots:{inject:(_,fn)=>fn(),register:(d,c)=>{if(d.name==='settings.section')Section=c}}});
  function render(){cursor=0;const wrapper=Section({});const tree=wrapper.type(wrapper.props);effects.splice(0).forEach(fn=>fn());return tree;}
  function nodes(tree){return typeof tree==='object'&&tree!==null?[tree,...tree.children.flatMap(nodes)]:[];}
  return {render,calls,hooks,find:(tree,tag,text)=>nodes(tree).find(n=>n.type===tag&&(!text||n.children.includes(text))),nodes};
}

test('feedback remains a native keyboard-focusable link during loading and after GET failure; retry restores controls',async()=>{
  const p=panel([denied,ok(defaults)]);let view=p.render();
  for(let state=0;state!==2;state++){
    const a=p.find(view,'a','Report an issue');assert.equal(a.props.href,'https://github.com/asterdot/dsh-prompt-pilot/issues');assert.equal(a.props.target,'_blank');assert.match(a.props.rel,/noopener/);assert.equal(a.props.tabIndex,undefined);assert.equal(a.props.onKeyDown,undefined);
    await settle();view=p.render();
  }
  const retry=p.find(view,'button','Retry');assert.equal(retry.props.type,'button');retry.props.onClick();p.render();await settle();view=p.render();assert.ok(p.find(view,'select'));assert.equal(p.calls.length,2);
});

test('refused save keeps prior values and retry sends the same patch',async()=>{
  const p=panel([ok(defaults),denied,ok({...defaults,composerImages:true})]);p.render();await settle();let view=p.render();
  const imageBox=v=>p.nodes(v).find(n=>n.type==='label'&&n.props.key==='composerImages').children[0];
  assert.equal(imageBox(view).props.type,'checkbox');assert.equal(imageBox(view).props.checked,false);
  await imageBox(view).props.onChange({target:{checked:true}});view=p.render();assert.equal(imageBox(view).props.checked,false);assert.ok(p.nodes(view).find(n=>n.props.role==='alert'));
  await p.find(view,'button','Retry').props.onClick();view=p.render();assert.equal(imageBox(view).props.checked,true);assert.ok(!p.nodes(view).some(n=>n.props.role==='alert'));assert.equal(p.calls[1].body,p.calls[2].body);assert.deepEqual(JSON.parse(p.calls[2].body),{composerImages:true});
});

test('settings remain interactive during slow saves and persist rapid changes in order',async()=>{
 let release=[];const waits=[0,1,2].map(()=>new Promise(resolve=>release.push(resolve)));
 const p=panel([ok(defaults),...waits]);p.render();await settle();let view=p.render();
 const toggle=(tree,key)=>p.nodes(tree).find(n=>n.type==='label'&&n.props.key===key).children[0];
 const first=toggle(view,'contextImages').props.onChange({target:{checked:true}});await settle();
 view=p.render();const second=toggle(view,'composerFiles').props.onChange({target:{checked:true}});
 view=p.render();const third=toggle(view,'contextImages').props.onChange({target:{checked:false}});
 view=p.render();assert.ok(p.nodes(view).filter(n=>n.type==='fieldset').every(n=>n.props.disabled!==true));
 assert.equal(toggle(view,'contextImages').props.checked,false);assert.equal(toggle(view,'composerFiles').props.checked,true);
 await settle();assert.equal(p.calls.length,2);
 release[0](ok({...defaults,contextImages:true}));await first;await settle();assert.equal(p.calls.length,3);
 release[1](ok({...defaults,contextImages:true,composerFiles:true}));await second;await settle();assert.equal(p.calls.length,4);
 release[2](ok({...defaults,contextImages:false,composerFiles:true}));await third;view=p.render();
 assert.equal(toggle(view,'contextImages').props.checked,false);assert.equal(toggle(view,'composerFiles').props.checked,true);
 assert.deepEqual(p.calls.slice(1).map(call=>JSON.parse(call.body)),[{contextImages:true},{composerFiles:true},{contextImages:false}]);
});

test('a failed stale write does not undo or flag a newer queued value',async()=>{
 let release;const slow=new Promise(resolve=>{release=resolve});const p=panel([ok(defaults),slow,ok(defaults)]);p.render();await settle();let view=p.render();
 const toggle=tree=>p.nodes(tree).find(n=>n.type==='label'&&n.props.key==='contextImages').children[0];
 const first=toggle(view).props.onChange({target:{checked:true}});await settle();
 view=p.render();const latest=toggle(view).props.onChange({target:{checked:false}});await settle();
 release(denied);await first;await settle();await latest;view=p.render();
 assert.equal(toggle(view).props.checked,false);assert.ok(!p.nodes(view).some(n=>n.props.role==='alert'));
});

test('source settings hide inactive counts and expose modern API keys',async()=>{
 const p=panel([ok(defaults)]);p.render();await settle();const view=p.render();
 assert.equal(p.nodes(view).filter(n=>n.type==='fieldset').length,6);
 const numbers=p.nodes(view).filter(n=>n.type==='input'&&n.props.type==='number');assert.equal(numbers.length,0);
 const toggle=key=>p.nodes(view).find(n=>n.type==='label'&&n.props.key===key).children[0];
 await toggle('contextImages').props.onChange({target:{checked:true}});await toggle('contextFileContents').props.onChange({target:{checked:true}});
 assert.deepEqual(JSON.parse(p.calls[1].body),{contextImages:true});assert.deepEqual(JSON.parse(p.calls[2].body),{contextFileContents:true});
});

test('all enabled media counts appear and turning context off hides its children',async()=>{
 const enabled={...defaults,contextImages:true,contextFileContents:true,composerImages:true,composerFiles:true};const p=panel([ok(enabled),ok({...enabled,contextEnabled:false})]);p.render();await settle();let view=p.render();assert.equal(p.nodes(view).filter(n=>n.type==='input'&&n.props.type==='number').length,4);
 await p.nodes(view).find(n=>n.type==='label'&&n.props.key==='contextEnabled').children[0].props.onChange({target:{checked:false}});await settle();view=p.render();assert.equal(p.nodes(view).filter(n=>n.type==='input'&&n.props.type==='number').length,2);assert.ok(!p.nodes(view).some(n=>n.props.key==='contextImages'));
});

test('attachment count inputs have no fixed ceilings',async()=>{
 const enabled={...defaults,contextImages:true,contextFileContents:true,composerImages:true,composerFiles:true};const p=panel([ok(enabled)]);p.render();await settle();const view=p.render();
 const counts=p.nodes(view).filter(n=>n.type==='input'&&n.props.type==='number');
  assert.ok(counts.every(n=>!Object.hasOwn(n.props,'max')));
  assert.deepEqual(counts.map(n=>n.props['aria-label']),[
    'Draft image limit','Draft file limit','History image limit','History file limit',
  ]);
  assert.ok(p.nodes(view).some(n=>n.children.includes('A limit of 0 skips content. Disabled or unsupported files contribute names only.')));
  assert.ok(p.nodes(view).every(n=>n.children.every(c=>typeof c!=='string'||!c.startsWith('prefs.'))));
});

test('count fields allow blank editing and save multi-digit image and file counts',async()=>{
 const enabled={...defaults,composerImages:true,composerFiles:true,composerImageCount:2,composerFileCount:2};
 const p=panel([ok(enabled),ok({...enabled,composerImageCount:30}),ok({...enabled,composerImageCount:30,composerFileCount:123})]);p.render();await settle();let view=p.render();
 const count=(tree,label)=>p.nodes(tree).find(n=>n.type==='input'&&n.props.type==='number'&&n.props['aria-label']===label);
 let image=count(view,'Draft image limit'),file=count(view,'Draft file limit');
 assert.equal(image.props.max,undefined);assert.equal(file.props.max,undefined);
 image.props.onChange({target:{value:''}});view=p.render();image=count(view,'Draft image limit');
 assert.equal(image.props.value,'');assert.equal(p.calls.length,1);
 image.props.onChange({target:{value:'30'}});await settle();view=p.render();
 assert.equal(JSON.parse(p.calls[1].body).composerImageCount,30);assert.equal(count(view,'Draft image limit').props.value,30);
 file=count(view,'Draft file limit');file.props.onChange({target:{value:''}});view=p.render();file=count(view,'Draft file limit');
 assert.equal(file.props.value,'');file.props.onChange({target:{value:'123'}});await settle();view=p.render();file=count(view,'Draft file limit');
 assert.equal(file.props.value,123);assert.equal(p.calls.length,3);assert.equal(JSON.parse(p.calls[2].body).composerFileCount,123);
 file.props.onChange({target:{value:''}});view=p.render();count(view,'Draft file limit').props.onBlur();view=p.render();assert.equal(count(view,'Draft file limit').props.value,123);
});

test('settings page accepts partial values without requiring newer optional keys',async()=>{
 const p=panel([ok({referenceContext:true,shortcutEnabled:true})]);p.render();await settle();const view=p.render();
 assert.ok(p.find(view,'select'));
 assert.equal(p.calls.length,1);
});

test('composer file-content preference prefers the new key while retaining names and legacy fallback',async()=>{
 const file={name:'C:/private/notes.md',size:4,arrayBuffer:async()=>new Uint8Array([116,101,115,116]).buffer};
 const owner={resolveDraftAttachments:async()=>[{kind:'file',file}]};
 const modernOff=await composerReader.readComposerFiles(owner,null,['id'],{values:{composerFiles:false,referenceFiles:true}});
 assert.deepEqual(Array.from(modernOff.names),['notes.md']);assert.equal(modernOff.files.length,0);
 const modernOn=await composerReader.readComposerFiles(owner,null,['id'],{values:{composerFiles:true,referenceFiles:false}});
 assert.equal(modernOn.files[0]?.textPreview,'test');
 const legacy=await composerReader.readComposerFiles(owner,null,['id'],{values:{referenceFiles:true}});
 assert.equal(legacy.files[0]?.textPreview,'test');
});

test('model choice atomically selects fixed route or follows session',async()=>{
 const p=panel([ok({...defaults,useCustomModel:true,enhanceProvider:'p',enhanceModel:'m'}),ok({...defaults,useCustomModel:false}),ok({...defaults,useCustomModel:true,enhanceProvider:'p',enhanceModel:'m'})],[{id:'p',models:[{id:'m'}]}]);p.render();await settle();let view=p.render();
 const picker=v=>p.nodes(v).find(n=>n.type==='select'&&n.props['aria-label']==='Rewrite model');
 await picker(view).props.onChange({target:{value:''}});await settle();assert.deepEqual(JSON.parse(p.calls[1].body),{useCustomModel:false,enhanceProvider:'',enhanceModel:''});
 await settle();view=p.render();assert.equal(picker(view).props.disabled,false);await picker(view).props.onChange({target:{value:JSON.stringify(['p','m'])}});await settle();assert.deepEqual(JSON.parse(p.calls[2].body),{useCustomModel:true,enhanceProvider:'p',enhanceModel:'m'});
});

test('saved shortcut enablement immediately updates active command gate',async()=>{const p=panel([ok({...defaults,shortcutEnabled:false}),ok({...defaults,shortcutEnabled:true})]);p.render();await settle();const box=p.nodes(p.render()).find(n=>n.props.key==='shortcutEnabled').children[0];box.props.onChange({target:{checked:true}});await settle();assert.equal(p.hooks.taskStore.shortcutAllowed(),true);});

test('Escape cancels recording without submitting a preference or changing the binding',async()=>{
 const p=panel([ok(defaults)]);p.render();await settle();p.find(p.render(),'button','Record binding').props.onClick();let prevented=false;
 p.find(p.render(),'button','Press a combination, or Esc to cancel').props.onKeyDown({code:'Escape',preventDefault(){prevented=true},stopPropagation(){}});
 assert.equal(prevented,true);assert.ok(p.find(p.render(),'button','Record binding'));assert.equal(p.calls.length,1);
});

test('empty catalog falls back to host provider groups, excluding unavailable providers',async()=>{
 const {handleSettings}=await import('../host/settings.js');
 const llm={listProviders:()=>[{id:'down'},{id:'local'}],listModels:async id=>{if(id==='down')throw Error('offline');return [{id:'m4',name:'Local M4',extra:'internal'}]}};
 const p=panel([ok(defaults)],[],()=>handleSettings({get:k=>k==='llm'?llm:null},{},new Request('http://localhost/api/prompt-pilot/settings?scope=models')));
 p.render();await settle();const view=p.render();
 assert.equal(p.find(view,'option','Local M4')?.props.value,JSON.stringify(['local','m4']));
});

test('DSH 0.3 models.catalog provides selectable routes',async()=>{
 const p=panel([ok(defaults)],[{id:'example',models:[{id:'m4',name:'Test model'}]}]);p.render();await settle();const view=p.render();
 assert.equal(p.find(view,'option','Test model')?.props.value,JSON.stringify(['example','m4']));
});

const styles = (p,view) => p.nodes(view).filter(n=>n.type==='input' && n.props.type==='radio');
test('WorkBuddy appears first and is selected for missing or unknown values, preserving explicit preferences',async()=>{
  for (const ruleSet of [undefined,'unknown','workbuddy','legacy','intent-first']) {
    const p=panel([ok({...defaults,ruleSet})]);p.render();await settle();const view=p.render();
    const choices=styles(p,view);
    assert.deepEqual(choices.map(n=>n.props.value),['workbuddy','legacy','intent-first']);
    assert.deepEqual(choices.map(n=>n.props['aria-label']),['WorkBuddy','Faithful edit','Expand intent']);
    assert.equal(new Set(choices.map(n=>n.props.name)).size,1);
    assert.deepEqual(choices.filter(n=>n.props.checked).map(n=>n.props.value),[
      ['legacy','intent-first'].includes(ruleSet)?ruleSet:'workbuddy',
    ]);
    for (const choice of choices) {
      const hint = p.nodes(view).find(n=>n.props.id===choice.props['aria-describedby']);
      assert.ok(hint);
      assert.equal(hint.props.hidden, !choice.props.checked);
    }
    assert.equal(p.calls.length,1);
  }
});

test('a failed style change rolls back, retry saves only the style and updates the composer',async()=>{
  const p=panel([ok(defaults),denied,ok({...defaults,ruleSet:'workbuddy'})]);
  const saved=[];p.hooks.taskStore.listenToSettings(v=>saved.push(v.ruleSet));
  p.render();await settle();let view=p.render();
  const first=styles(p,view)[0].props.onChange({target:{checked:true}});
  assert.equal(styles(p,p.render())[0].props.checked,true);
  await first;view=p.render();assert.equal(styles(p,view)[1].props.checked,true);
  await p.find(view,'button','Retry').props.onClick();view=p.render();
  assert.equal(styles(p,view)[0].props.checked,true);
  assert.deepEqual(saved,['legacy','workbuddy']);
  assert.deepEqual(p.calls.slice(1).map(c=>JSON.parse(c.body)),[{ruleSet:'workbuddy'},{ruleSet:'workbuddy'}]);
});

test('a saved model missing from the current catalog stays selected and is clearly identified',async()=>{
  const p=panel([ok({...defaults,useCustomModel:true,enhanceProvider:'remote',enhanceModel:'old'})]);
  p.render();await settle();const view=p.render();
  const saved=p.find(view,'option','remote / old');
  assert.equal(saved.props.value,JSON.stringify(['remote','old']));
  assert.equal(p.find(view,'select').props.value,saved.props.value);
  assert.ok(p.find(view,'span','The saved model is missing from the list. Your selection is preserved.'));
  assert.equal(p.calls.length,1);
});

test('providers with matching model IDs and display names stay distinguishable in a closed picker',async()=>{
  const p=panel([ok(defaults)],[
    {id:'one',name:'Shared',models:[{id:'common',name:'Fast'},{id:'unique',name:'Unique'}]},
    {id:'two',name:'Shared',models:[{id:'common',name:'Quick'},{id:'other',name:'Fast'}]},
  ]);
  p.render();await settle();const view=p.render();
  for (const [provider,id,label] of [['one','common','one / Fast'],['two','common','two / Quick'],['two','other','two / Fast'],['one','unique','Unique']]) {
    assert.equal(p.find(view,'option',label).props.value,JSON.stringify([provider,id]));
  }
});
