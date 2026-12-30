import {test} from 'node:test'
import assert from 'node:assert/strict'
import {localRun,readStream,localProbe} from '../src/providers/local.mjs'
import {openHistory,context} from '../src/history.mjs'
function split(s){
  const bytes=new TextEncoder().encode(s)
  return new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close()}})
}
test('Ollama UTF-8 fragments and measured generation speed',async()=>{
  let t=''
  const stats=await readStream(split('{"message":{"content":"hi 🌱"}}\n{"done":true,"eval_count":10,"eval_duration":2000000000}'),true,x=>t+=x)
  assert.equal(t,'hi 🌱');assert.deepEqual(stats,{tokens:10,speed:5})
})
test('LM Studio SSE and truncated stream',async()=>{
  let t=''
  await readStream(split('data: {"choices":[{"delta":{"content":"a"}}]}\r\n\r\ndata: [DONE]\n'),false,x=>t+=x)
  assert.equal(t,'a')
  await assert.rejects(readStream(split('{"message":{"content":"partial"}}'),true,()=>{}),/did not finish/)
})
test('remote models are excluded and never run',async ctx=>{
  let calls=[]
  ctx.mock.method(globalThis,'fetch',async (url,opts)=>{
    calls.push(url);assert.equal(opts.redirect,'error')
    return Response.json(url.endsWith('tags')?{models:[{name:'a:cloud'},{name:'b',remote_host:'cloud'},{name:'ok'}]}:{remote_model:'cloud'})
  })
  const p=await localProbe({id:'ollama'})
  assert.deepEqual(p.models.map(m=>m.id),['ok'])
  await assert.rejects(localRun({id:'ollama',model:'ok'}),/disabled/)
  assert.equal(calls.length,2)
})
test('malformed provider bodies never appear in errors or pass the local model check',async ctx=>{
  const invalid={message:'The local server returned an invalid response.'}
  const body='CanaryText should never reach the UI'
  const calls=[]
  ctx.mock.method(globalThis,'fetch',async url=>{calls.push(url);return new Response(body)})
  await assert.rejects(localProbe({id:'lmstudio'}),invalid)
  await assert.rejects(localRun({id:'ollama',model:'ok'}),invalid)
  assert.equal(calls.length,2)
  for(const ollama of [true,false]){
    await assert.rejects(readStream(split((ollama?'':'data: ')+body),ollama,()=>{}),invalid)
  }
})
test('local discovery and chat stop before fetch when Node env proxy mode is enabled',async ctx=>{
  const old=process.env.NODE_USE_ENV_PROXY
  const mock=ctx.mock.method(globalThis,'fetch',async()=>new Response())
  try{
    process.env.NODE_USE_ENV_PROXY='1'
    for(const id of ['ollama','lmstudio']){
      await assert.rejects(localProbe({id}),/Disable Node proxy mode/)
      await assert.rejects(localRun({id,model:'ok'}),/Disable Node proxy mode/)
    }
    assert.equal(mock.mock.callCount(),0)
  }finally{
    if(old===undefined)delete process.env.NODE_USE_ENV_PROXY
    else process.env.NODE_USE_ENV_PROXY=old
  }
})
test('saved chat, rename, bounded context, deletion and no failed replies in context',()=>{
  const db=openHistory(':memory:')
  const {id,pending}=db.begin(null,'hello',[{id:'one',model:'A'},{id:'two',model:'B'}])
  db.save(pending[0].mid,'world','done')
  db.save(pending[1].mid,'no','error')
  assert.deepEqual(context(db.get(id)).map(m=>m.text),['hello','world'])
  db.rename(id,'greeting');assert.equal(db.list()[0].title,'greeting')
  db.remove(id);assert.equal(db.get(id).length,0);db.close()
})
test('Comparison history stays bounded, skips ambiguous legacy turns and refuses oversized selections',()=>{
  const rows=[]
  const append=(role,text,stats={})=>{
    const row={id:String(rows.length),role,text,stats,state:'done'}
    rows.push(row)
    return row.id
  }
  append('user','Compare')
  append('assistant','A')
  const right=append('assistant','B')
  const chosen=context(rows,right)
  assert.deepEqual(chosen.map(m=>m.text),['Compare','B'])
  append('user','Legacy follow-up')
  append('assistant','Older answer',{contextCount:3})
  assert.deepEqual(context(rows).map(m=>m.text),['Legacy follow-up','Older answer'])
  for(let i=1;i<=9;i++){
    const contextIds=context(rows).map(m=>m.id)
    append('user','Question '+i)
    append('assistant','Answer '+i,{contextIds})
  }
  const recent=context(rows)
  assert.equal(recent.length,16)
  assert.equal(recent[0].text,'Question 2')
  const contextIds=recent.map(m=>m.id)
  append('user','Next')
  const full=append('assistant','a'.repeat(23996),{contextIds})
  const extra=append('assistant','a'.repeat(23997),{contextIds})
  assert.equal(context(rows,full).length,2)
  assert.throws(()=>context(rows,extra),/24,000/)
})
test('Local activity is signalled once without retaining reasoning',async()=>{
  let events=0
  let output=''
  const stream=split([JSON.stringify({message:{thinking:'private'}}),JSON.stringify({message:{thinking:'ignored'}}),JSON.stringify({message:{content:'ok'},done:true})].join('\n'))
  const stats=await readStream(stream,true,s=>output+=s,()=>events++)
  assert.equal(events,1);assert.equal(output,'ok');assert.deepEqual(stats,{})
})
