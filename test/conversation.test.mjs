import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {mkdtempDisposableSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {engine} from '../src/engine.mjs'
import {openHistory} from '../src/history.mjs'

const local={id:'ollama',model:'sample'}
test('Chats keep their ID and reopen with optional context, including after rename',async t=>{
  const temp=mkdtempDisposableSync(join(tmpdir(),'scabera-conversation-'))
  const path=join(temp.path,'history.sqlite')
  const calls=[]
  const driver=[async()=>({models:[{id:'sample',name:'Sample'}]}),async ({messages,emit})=>{
    calls.push(messages)
    emit('Reply '+calls.length)
  }]
  let desk,result
  async function reopen(){
    desk?.close()
    desk=engine(openHistory(path),event=>{if(event.kind==='complete')result.resolve(event.view)},{drivers:{ollama:driver}})
    await desk.check(local.id)
  }
  function send(text,id,history=true){
    result=Promise.withResolvers()
    desk.start({text,id,history,targets:[local]})
    return result.promise
  }
  t.after(()=>{desk?.close();temp.remove()})
  await reopen()
  const {id}=await send('Review this loop')
  desk.rename(id,'Loop review')
  await reopen()
  assert.equal(desk.view(id).chats[0].title,'Loop review')
  const next=await send('Suggest a test',id)
  assert.equal(next.id,id)
  assert.equal(next.messages.at(-1).stats.contextCount,2)
  assert.deepEqual(calls[1],[{role:'user',content:'Review this loop'},{role:'assistant',content:'Reply 1'},{role:'user',content:'Suggest a test'}])
  await send('New question',id,false)
  assert.deepEqual(calls[2],[{role:'user',content:'New question'}])
  assert.deepEqual(desk.remove(id),[])
  await reopen()
  assert.deepEqual(desk.view(id).messages,[])
})

test('A comparison continues only the chosen answer, across restarts, model switches and later comparisons',async t=>{
  const temp=mkdtempDisposableSync(join(tmpdir(),'scabera-compare-'))
  const path=join(temp.path,'history.sqlite')
  const models=['left','right'].map(model=>({id:'ollama',model}))
  let desk,result
  const calls=[]
  const driver=[async()=>({models:models.map(({model})=>({id:model,name:model}))}),async({model,messages,emit})=>{
    calls.push(messages)
    if(messages.at(-1).content==='Fail')throw Error('offline')
    emit(model+' '+messages.at(-1).content)
  }]
  async function reopen(){
    desk?.close()
    desk=engine(openHistory(path),e=>{if(e.kind==='complete')result.resolve(e.view)},{drivers:{ollama:driver}})
    await desk.check('ollama')
  }
  t.after(()=>{desk?.close();temp.remove()})
  const send=(id,text,opts={})=>{
    result=Promise.withResolvers()
    desk.start({id,text,history:true,targets:[models[0]],...opts})
    return result.promise
  }
  await reopen()
  const {id,messages:[prompt,left,right]}=await send(null,'First',{targets:models})
  const other=await send(null,'Another chat')
  for(const replyTo of [undefined,prompt.id,other.messages[1].id,'missing']){
    assert.throws(()=>send(id,'Unclear',{replyTo}),/response/)
  }
  assert.equal(desk.view(id).messages.length,3)
  const follow=await send(id,'Next',{replyTo:right.id})
  assert.deepEqual(calls.at(-1).map(m=>m.content),['First','right First','Next'])
  assert.deepEqual(follow.messages.at(-1).stats.contextIds,[prompt.id,right.id])
  await reopen()
  const failed=await send(id,'Fail')
  assert.throws(()=>send(id,'Ignored',{replyTo:failed.messages.at(-1).id}),/response/)
  const again=await send(id,'Compare again',{targets:models})
  assert.deepEqual(calls.at(-1).map(m=>m.content),['First','right First','Next','left Next','Compare again'])
  await send(id,'Continue',{replyTo:again.messages.at(-2).id})
  assert.deepEqual(calls.at(-1).map(m=>m.content),['First','right First','Next','left Next','Compare again','left Compare again','Continue'])
  await send(id,'Alternative',{replyTo:left.id})
  assert.deepEqual(calls.at(-1).map(m=>m.content),['First','left First','Alternative'])
  await send(id,'Separate',{history:false})
  assert.deepEqual(calls.at(-1),[{role:'user',content:'Separate'}])
  await send(id,'After reset')
  assert.deepEqual(calls.at(-1).map(m=>m.content),['Separate','left Separate','After reset'])
})

test('Only known providers are registered and unknown providers never receive a prompt',async t=>{
  let calls=0
  const remote=[async()=>{calls++;return {models:[{id:'sample',name:'Sample'}]}},async()=>{calls++}]
  const desk=engine(openHistory(':memory:'),()=>{},{drivers:{remote}})
  t.after(()=>desk.close())
  await desk.check('remote')
  const view=desk.view()
  assert.equal(view.personal,true)
  assert.deepEqual(view.providers.filter(p=>p.local).map(p=>p.id),['ollama','lmstudio','unsloth'])
  assert.deepEqual(view.providers.filter(p=>!p.local).map(p=>p.id),['openai','claude','google','mistral'])
  assert.throws(()=>desk.start({text:'Private',targets:[{id:'remote',model:'sample'}]}),/connection/)
  assert.equal(calls,0)
  assert.deepEqual(desk.view().chats,[])
})

test('The Code preload exposes only its own desktop operations',()=>{
  let bridge
  const invoke=(key,...args)=>({key,args})
  const contextBridge={exposeInMainWorld(name,api){assert.equal(name,'relay');bridge=api}}
  const preload=readFileSync(new URL('../src/preload.cjs',import.meta.url),'utf8')
  runInNewContext(preload,{require(name){
    assert.equal(name,'electron')
    return {contextBridge,ipcRenderer:{invoke}}
  }})
  assert.deepEqual(Object.keys(bridge).sort(),['backup','cancelLoad','checkSolutions','copy','editionDocuments','loadModel','open','openClaudeUsage','probe',
    'rateReply','refreshUsage','remove','rename','resetScores','send','setCloudEnabled','stop','studioKey','subscribe','theme','unloadModel'])
  for(const key of Object.keys(bridge))if(key!=='subscribe')assert.deepEqual(bridge[key]('test'),{key,args:['test']})
})
