import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempDisposableSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {taskKind,routeLocal} from '../src/routing.mjs'
import {openHistory} from '../src/history.mjs'
import {codeTools} from '../src/model-memory.mjs'
const local={id:'ollama',local:true,models:[{id:'one',name:'General'},{id:'two',name:'Qwen Coder'}]}
const cloud={id:'openai',local:false,models:[{id:'other',name:'Cloud Coder'}]}
const unloaded={id:'unsloth',local:true,models:[{id:'three',name:'Coder',direct:true}],runtime:{state:'idle'}}
const providers=[cloud,local,unloaded]
const kind='Write a function to count tags'
test('Auto ranks available local models by task and prior outcomes, never selecting a subscription',()=>{
  assert.equal(taskKind('add tests for a bug'),'Tests')
  assert.equal(taskKind('explain how this works'),'Explanation')
  assert.equal(taskKind('refactor the search'),'Review')
  assert.equal(taskKind('fix this exception'),'Debugging')
  assert.equal(routeLocal(providers,[],kind).model,'two')
  const history=[{id:'ollama',model:'one',wins:1,count:1,task:'Coding'},{id:'openai',model:'other',wins:9,count:9,task:'Coding'}]
  assert.equal(routeLocal(providers,history,kind).model,'one')
  assert.equal(routeLocal(providers,history,'fix a bug').model,'two')
  assert.equal(routeLocal([cloud,unloaded,{...local,checking:true}],history,kind),undefined)
  assert.equal(routeLocal([{...unloaded,runtime:{state:'ready',modelId:'three'}}],[],kind).model,'three')
})
function pair(db){
  const targets=['one','two'].map(model=>({id:'ollama',model,stats:{task:'Coding'}}))
  const {id,pending}=db.begin(null,kind,targets)
  for(const [i,t] of pending.entries())db.save(t.mid,'function tags(a){return '+(i?'a.length':'new Set(a).size')+'}','done',null,t.stats)
  return [id,pending.map(t=>t.mid)]
}
test('Real checks replace ratings, survive restart, guide Auto, and disappear with the chat',async t=>{
  const dir=mkdtempDisposableSync(join(tmpdir(),'scabera-memory-'))
  const path=join(dir.path,'test.sqlite')
  let db=openHistory(path)
  t.after(()=>{db.close();dir.remove()})
  const [id,ids]=pair(db)
  const tools=codeTools(db)
  tools.rateReply(id,ids[0],false)
  tools.rateReply(id,ids[0],true)
  assert.deepEqual(db.memory.scores(),[{id:'ollama',model:'one',task:'Coding',wins:1,count:1,verified:0}])
  assert.throws(()=>tools.rateReply('wrong-chat',ids[0],true))
  await assert.rejects(tools.checkSolutions(id,[ids[0],ids[0]],'true'))
  const checks='tags(["a","a"]) === 1\ntags([]) === 0'
  assert.deepEqual(await tools.checkSolutions(id,ids,checks),[])
  assert.deepEqual(await tools.checkSolutions(id,ids,checks),[])
  db.close()
  db=openHistory(path)
  assert.deepEqual(db.memory.scores().map(s=>[s.wins,s.count,s.verified]),[[1,1,1],[0,1,1]])
  assert.equal(routeLocal(providers,db.memory.scores(),kind).model,'one')
  assert.equal(db.get(id)[2].stats.review.results[0].passed,false)
  db.remove(id)
  assert.deepEqual(db.memory.scores(),[])
  const [chat,mids]=pair(db)
  const again=codeTools(db)
  again.rateReply(chat,mids[0],true)
  again.resetScores()
  assert(!db.get(chat)[1].stats.review)
  assert.equal(db.get(chat).length,3)
  assert.deepEqual(db.memory.scores(),[])
})
test('Runner errors leave a previous rating untouched and cannot save an invented pass',async t=>{
  const db=openHistory(':memory:')
  t.after(()=>db.close())
  const [id,ids]=pair(db)
  const tools=codeTools(db)
  tools.rateReply(id,ids[0],false)
  assert.equal((await tools.checkSolutions(id,ids,'// no checks')).length,2)
  assert.deepEqual(db.memory.scores().map(s=>[s.wins,s.verified]),[[0,0]])
})
