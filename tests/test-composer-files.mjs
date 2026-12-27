import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
const start = source.indexOf('const bytesToBase64');
const end = source.indexOf('const taskStore', start);
assert.ok(start >= 0 && end > start);
const api = vm.runInNewContext(source.slice(start, end) + ';({readComposerFiles,readComposerImages})', { TextDecoder, Uint8Array, btoa });
const owner = (...entries) => ({ resolveDraftAttachments: () => entries });

test('names-only mode returns the leaf without opening a file', async () => {
  let reads = 0;
  const file = { name: 'D:/local/course.txt', arrayBuffer() { reads++; throw Error('must not open'); } };
  const result = await api.readComposerFiles(owner({ kind: 'file', file }), null, ['one'], { values: { referenceFiles: false } });
  assert.deepEqual(Array.from(result.names), ['course.txt']);
  assert.equal(reads, 0);
  assert.equal(result.files.length, 0);
});

test('a browser File supplies a bounded text preview, not a URL', async () => {
  const file = new File(['sample text'], 'course.txt', { type: 'text/plain' });
  const result = await api.readComposerFiles(owner({ kind: 'file', file }), null, ['one'], { values: { referenceFiles: true }, fileLimits: { textPreviewChars: 3 } });
  assert.equal(result.files[0]?.name, 'course.txt');
  assert.equal(result.files[0]?.textPreview, 'sam');
  assert.equal(result.skipped, 0);
});

test('binary documents provide names without reading bytes or consuming the text budget',async()=>{
  let reads=0;
  const pdf={name:'C:\\private\\notes.pdf',type:'application/pdf',size:10,arrayBuffer(){reads++;throw Error('binary body was opened')}};
  const text=new File(['example'],'memo.txt',{type:'text/plain'});
  const result=await api.readComposerFiles(owner({kind:'file',file:pdf},{kind:'file',file:text}),null,['pdf','text'],{values:{composerFiles:true,composerFileCount:1}});
  assert.equal(reads,0);assert.equal(result.skipped,1);
  assert.deepEqual([...result.names],['notes.pdf','memo.txt']);
  assert.equal(result.files[0].textPreview,'example');
});

test('image reader honours aggregate byte limit and ignores ordinary files', async () => {
  const image = { kind: 'image', file: new File(['abc'], 'diagram.png', { type: 'image/png' }) };
  const other = { kind: 'file', file: new File(['x'], 'course.txt') };
  const result = await api.readComposerImages(owner(other, image, image), null, ['a','b','c'], { referenceImages: true, maxMessageImageBytes: 4 });
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].data, 'YWJj');
  assert.equal(result.skipped, 1);
});

test('readers honour chosen counts above old caps and preserve more than eight names', async () => {
  const entries = Array.from({length:12},(_,i)=>({kind:'file',file:new File(['x'],`notes-${i}.txt`,{type:'text/plain'})}));
  const files = await api.readComposerFiles(owner(...entries),null,entries.map((_,i)=>String(i)),{values:{composerFiles:true,composerFileCount:12},fileLimits:{maxFilesPerMessage:2,maxFileNames:8}});
  assert.equal(files.files.length,12);assert.equal(files.names.length,12);assert.equal(files.skipped,0);
  const names = await api.readComposerFiles(owner(...entries),null,[],{values:{composerFiles:false}});
  assert.equal(names.names.length,12);assert.equal(names.files.length,0);
  const images = entries.map((_,i)=>({kind:'image',file:new File(['x'],`image-${i}.png`,{type:'image/png'})}));
  const result = await api.readComposerImages(owner(...images),null,[],{referenceImages:true,maxImagesPerMessage:12});
  assert.equal(result.images.length,12);assert.equal(result.skipped,0);
  const limited = await api.readComposerImages(owner(...images),null,[],{referenceImages:true,maxImagesPerMessage:5});
  assert.equal(limited.images.length,5);assert.equal(limited.skipped,7);
});
