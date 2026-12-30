import test from 'node:test'
import assert from 'node:assert/strict'
import {engine} from '../src/engine.mjs'
import {openHistory} from '../src/history.mjs'
import {limits} from '../src/providers/codex.mjs'
import {selection,usage} from '../src/providers/acp.mjs'
import {decline} from '../src/providers/rpc.mjs'
import {findAgents} from '../src/providers/process.mjs'
import {mkdirSync,mkdtempDisposableSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {delimiter,join} from 'node:path'

test('Discovery identifies native agent paths without executing installers or shell wrappers',t=>{
  const home=mkdtempDisposableSync(join(tmpdir(),'scabera-paths-'))
  t.after(()=>home.remove())
  const windows=process.platform==='win32'
  const ext=windows?'.exe':''
  const bin=join(home.path,'bin')
  mkdirSync(bin)
  const files={openai:'codex',claude:'claude',google:'agy',mistral:'vibe-acp'}
  const paths=Object.fromEntries(Object.entries(files).map(([k,name])=>[k,join(bin,name+ext)]))
  const env={PATH:['.',bin].join(delimiter)}
  const discover=()=>findAgents({home:home.path,env})
  if(windows){
    writeFileSync(join(bin,'codex.cmd'),'')
    assert.equal(discover().openai,null)
    const org=join(bin,'node_modules','@openai')
    const platform=process.arch==='arm64'?'arm64':'x64'
    const vendor=platform==='arm64'?'aarch64-pc-windows-msvc':'x86_64-pc-windows-msvc'
    const native=join(org,'codex','node_modules','@openai','codex-win32-'+platform,'vendor',vendor,'bin')
    mkdirSync(native,{recursive:true})
    paths.openai=join(native,'codex.exe')
  }
  const header=Buffer.alloc(100)
  if(windows){
    header.writeUInt16LE(0x5a4d)
    header.writeUInt32LE(64,60)
    header.writeUInt32LE(0x4550,64)
  }else header.writeUInt32BE(process.platform==='darwin'?0xcffaedfe:0x7f454c46)
  for(const path of Object.values(paths))writeFileSync(path,header,{mode:0o700})
  assert.deepEqual(discover(),paths)
})

test('usage windows preserve empty allowance, missing limits and times',()=>{
  assert.deepEqual(limits({}),[])
  assert.deepEqual(limits({rateLimits:{primary:{usedPercent:0,windowDurationMins:300,resetsAt:456}}}),[{key:'codex:primary',label:'Codex · 5h',used:0,resetsAt:456000}])
  const data={groups:[{name:'G',buckets:[{window:'weekly',remaining_fraction:0.75,reset_time:'2026-01-01T00:00:00Z'},{remaining_fraction:null}]}]}
  const m=usage({command:{data}});assert.equal(m.length,1);assert.equal(m[0].used,25)
  assert.equal(m[0].resetsAt,Date.parse('2026-01-01T00:00:00Z'))
})
test('Codex keeps the independent top-level quota, prefers mapped updates and matches single-bucket events',()=>{
  const primary={usedPercent:73,windowDurationMins:10080,resetsAt:1800000000}
  const rateLimits={limitId:'codex',primary}
  const extra={limitId:'special',primary:{usedPercent:12,windowDurationMins:300},secondary:{usedPercent:100,windowDurationMins:45}}
  const all=limits({rateLimits,rateLimitsByLimitId:{special:extra}})
  assert.deepEqual(all.map(m=>[m.key,m.label,m.used]),[
    ['codex:primary','Codex · 7d',73],['special:primary','special · 5h',12],['special:secondary','special · 45m',100]])
  assert.equal(all[0].resetsAt,1800000000000)
  assert.deepEqual(limits({rateLimits:extra}),all.slice(1))
  const changed=limits({rateLimits,rateLimitsByLimitId:{codex:{primary:{...primary,usedPercent:74,resetsAt:1800000001}}}})
  assert.equal(changed.length,1)
  assert.equal(changed[0].key,all[0].key)
  assert.equal(changed[0].used,74)
})
test('Google quota keys separate groups and preserve whole-percent remaining values from fractions',()=>{
  const groups=['gemini','other'].map((id,i)=>({name:id,buckets:[
    {id:id+'-5h',window:'5h',remaining_fraction:i?1:0.194739,reset_time:'2030-01-02T03:04:05Z'},
    {id:id+'-weekly',window:'weekly',remaining_fraction:i?0:0.585011}
  ]}))
  const rows=usage({command:{data:{groups}}})
  assert.deepEqual(rows.map(m=>Math.round(100-m.used)),[19,59,100,0])
  assert.equal(new Set(rows.map(m=>m.key)).size,4)
  assert.equal(rows[1].resetsAt,undefined)
  groups[0].buckets[0].reset_time='2030-01-03T03:04:05Z'
  assert.equal(usage({command:{data:{groups}}})[0].key,rows[0].key)
})
test('Malformed quota units and missing buckets never become false allowance or reset data',()=>{
  for(const n of [null,undefined,'0.5',NaN,Infinity,-1,101]){
    assert.deepEqual(limits({rateLimits:{primary:{usedPercent:n}}}),[])
    assert.deepEqual(usage({command:{data:{groups:[null,{buckets:[null,{remaining_fraction:n}]}]}}}),[])
  }
  assert.deepEqual(usage({command:{data:{groups:[{buckets:[{remaining_fraction:34}]}]}}}),[])
  assert.equal(limits({rateLimits:{primary:{usedPercent:1,resetsAt:1800000000000}}})[0].resetsAt,undefined)
  assert.equal(usage({command:{data:{groups:[{buckets:[{remaining_fraction:0.1,reset_time:123}]}]}}})[0].resetsAt,undefined)
})
test('selected model from grouped ACP config options and older models list',()=>{
  const x=selection({configOptions:[{id:'model',currentValue:'X',options:[{options:[{value:'X',name:'AI'}]}]}]})
  assert.equal(x.chosen,'X');assert.deepEqual(x.models,[{id:'X',name:'AI'}])
  assert.equal(selection({models:{currentModelId:'Z',availableModels:[{modelId:'Z'}]}}).models[0].id,'Z')
})
test('decline tool requests',()=>{
  assert.equal(decline('session/request_permission').outcome.outcome,'cancelled')
  assert.equal(decline('item/commandExecution/requestApproval').decision,'decline')
  assert.equal(decline('fs/write_text_file'),undefined)
})
test('Cloud opt-in, connection check and consent are all required for each request',async t=>{
  const sent=[],checks=[]
  const driver=[({id})=>{checks.push(id);return {models:[{id:'sample',name:'Sample'}]}},
    ({id,prompt,emit})=>{sent.push({id,prompt});if(id==='mistral')throw Error('Rejected');emit('Reply from '+id)}]
  const agents={openai:'fixture',google:'fixture',mistral:'fixture',claude:'fixture'}
  const drivers=Object.fromEntries([...Object.keys(agents),'ollama'].map(id=>[id,driver]))
  let done
  const desk=engine(openHistory(':memory:'),e=>{if(e.kind==='complete')done.resolve(e.view)},{agents,drivers})
  t.after(()=>desk.close())
  const target=id=>({id,model:'sample'})
  const start=opts=>{
    done=Promise.withResolvers()
    desk.start({...opts,localOnly:false,cloudConfirmed:true})
    return done.promise
  }
  const first={targets:[target('openai')],text:'Sample'}
  await desk.check('openai')
  assert.deepEqual(checks,[])
  assert.throws(()=>desk.start({...first,localOnly:false,cloudConfirmed:true}),/connection/)
  assert.throws(()=>desk.setCloudEnabled('true'))
  desk.setCloudEnabled(true)
  assert.deepEqual(checks,[])
  for(const name of Object.keys(drivers))await desk.check(name)
  assert.deepEqual(checks,Object.keys(drivers))
  assert.throws(()=>desk.start(first),/confirmation/)
  assert.throws(()=>desk.start({...first,cloudConfirmed:true}),/confirmation/)
  assert.throws(()=>desk.start({...first,cloudConfirmed:true,localOnly:true}),/confirmation/)
  assert.throws(()=>desk.start({...first,localOnly:false}),/confirmation/)
  assert.equal(sent.length,0)
  assert.equal(desk.view().chats.length,0)
  const pending=start({text:'Which works?',targets:['ollama','openai','mistral'].map(target)})
  assert.throws(()=>desk.setCloudEnabled(false),/finish/)
  const {id,messages}=await pending
  assert.deepEqual(messages.map(x=>x.state),['done','done','done','error'])
  assert.deepEqual(sent.map(x=>x.id).sort(),['mistral','ollama','openai'])
  assert.throws(()=>desk.start({...first,id,localOnly:false}),/confirmation/)
  await start({id,history:true,replyTo:messages[1].id,text:'Explain',targets:[target('google')]})
  assert.match(sent.at(-1).prompt,/Reply from ollama/)
  assert.doesNotMatch(sent.at(-1).prompt,/Reply from openai|Rejected/)
  await start({id,history:false,text:'New',targets:[target('claude')]})
  assert.deepEqual(sent.at(-1),{id:'claude',prompt:'New'})
  desk.setCloudEnabled(false)
  const providers=desk.view().providers
  assert(providers.filter(p=>!p.local).every(p=>!p.models.length&&!p.meters.length&&!p.checked))
  assert.equal(providers.find(p=>p.local).models.length,1)
  await desk.check('google')
  assert.deepEqual(checks,Object.keys(drivers))
  assert.throws(()=>desk.start({...first,localOnly:false,cloudConfirmed:true}),/connection/)
  assert.equal(sent.length,5)
})
