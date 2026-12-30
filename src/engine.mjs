import {unslothProbe,unslothRun} from './providers/unsloth.mjs'
import {findAgents,connections} from './integrations.mjs'
import {localProbe,localRun} from './providers/local.mjs'
import {taskKind} from './routing.mjs'
import {context} from './history.mjs'
import {mkdtempSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const names={openai:'ChatGPT',claude:'Claude',google:'Gemini',mistral:'Mistral',ollama:'Ollama',lmstudio:'LM Studio',unsloth:'Unsloth Studio'}
const runners={...connections,ollama:[localProbe,localRun],lmstudio:[localProbe,localRun],unsloth:[unslothProbe,unslothRun]}
const local=id=>id==='ollama'||id==='lmstudio'||id==='unsloth'
async function isolated(task){
  const cwd=mkdtempSync(join(tmpdir(),'relay-'))
  try{return await task(cwd)}finally{try{rmdirSync(cwd)}catch{}}
}
function readable(error) {
  return String(error?.message||'Provider unavailable').replace(/(?:sk-|Bearer\s+|eyJ)[\w./+=_-]{10,}/gi,'[redacted]').slice(0,320)
}
export function engine(db,notify,{drivers=runners,agents=findAgents(),host=null}={}){
  const providers=Object.entries(names).map(([id,name])=>({id,name,local:local(id),models:[],meters:[],checked:0,
    installed:local(id)||!!agents[id],status:local(id)?'Checking server…':agents[id]?'Installed · check connection':'CLI not found'}))
  let active=null, closed=false, cloudEnabled=false
  const probing=new Map(),reads=new Map(),owners=new Map()
  const send=event=>{if(!closed) notify(event)}
  const announce=()=>send({kind:'providers',providers})
  function setOwner(p,owner){
    if(!owner||owner!==owners.get(p.id))p.meters=[]
    else p.meters=p.meters.filter(m=>m.resetsAt==null||m.resetsAt>Date.now())
    owners.set(p.id,owner)
  }
  function meters(p,values,at=Date.now(),partial=false){
    const next=new Map()
    const now=Date.now()
    const current=m=>m.resetsAt==null||(Number.isFinite(m.resetsAt)&&m.resetsAt>now)
    if(partial)for(const m of p.meters)if(current(m))next.set(m.key||m.label,m)
    for(const m of Array.isArray(values)?values:[]){
      if(!m?.label||!Number.isFinite(m.used)||m.used<0||m.used>100)continue
      const key=m.key||m.label
      if(current(m))next.set(key,{...m,checked:p.id==='claude'&&Number.isSafeInteger(m.checked)&&m.checked>0&&m.checked<=at?m.checked:at})
      else next.delete(key)
    }
    p.meters=[...next.values()]
  }
  function cancelRead(p){
    reads.get(p.id)?.abort()
    reads.delete(p.id)
    p.refreshingUsage=false
  }
  // Read only quota metadata for a provider the user has checked. Never start a turn
  // or replace the model list when only a limit changes.
  async function refreshUsage(id){
    const p=providers.find(p=>p.id===id)
    if(closed||!cloudEnabled||!p?.canRefreshUsage||p.checking||active||reads.has(id))return
    const ctrl=new AbortController()
    const signal=AbortSignal.any([ctrl.signal,AbortSignal.timeout(30000)])
    reads.set(id,ctrl)
    p.refreshingUsage=true;announce()
    let values
    try{
      values=await isolated(cwd=>drivers[id][2]({id,exe:agents[id],cwd,signal}))
    }catch{values=[]}
    if(closed||reads.get(id)!==ctrl)return
    reads.delete(id)
    p.refreshingUsage=false
    meters(p,signal.aborted?[]:values)
    announce()
  }
  async function check(id) {
    const p=providers.find(p=>p.id===id)
    if(closed||!p||(!p.local&&!cloudEnabled)||!p.installed||probing.has(id)||active)return
    cancelRead(p)
    const ctrl=new AbortController()
    probing.set(id,ctrl);p.checking=true;announce()
    const signal=AbortSignal.any([ctrl.signal,AbortSignal.timeout(id==='unsloth'?15000:p.local?5000:45000)])
    try{
      const data=await isolated(cwd=>drivers[id][0]({id,exe:agents[id],cwd,signal,restoreUsage:!p.meters.length}))
      p.inventory=data.inventory||[]
      p.sessionKeySet=!!data.sessionKeySet
      p.status=String(data.status||'Checked').slice(0,320)
      p.models=data.models.filter(m=>typeof m.id==='string'&&m.id&&typeof m.name==='string').slice(0,200)
      if(id==='unsloth'&&host){
        p.studioStatus=p.status
        try{p.runtime=await host.connect()}catch(e){p.runtime={state:'unavailable',message:readable(e)}}
        const files=p.inventory.filter(f=>f.direct&&f.modelId).map(f=>({id:f.modelId,name:f.name.replace(/\.gguf$/i,''),direct:true}))
        p.models=[...files,...p.models.filter(m=>!m.id.startsWith('direct:'))]
        p.status=runtimeCaption(p)
      }
      p.canRefreshUsage=!p.local&&typeof drivers[id][2]==='function'&&!!(p.models.length||data.meters?.length)
      if(id==='claude')setOwner(p,data.meterOwner)
      if(id!=='claude'||data.meters)meters(p,data.meters,data.metersAt)
    }catch(error){
      p.canRefreshUsage=false
      p.models=[];p.inventory=[];p.meters=[];p.status=signal.aborted?'Check timed out. Refresh to retry.':readable(error)
    }finally{
      p.checked=Date.now();p.checking=false;probing.delete(id);announce()
    }
  }
  function runtimeCaption(p){
    const r=p.runtime
    if(!r||r.state==='idle')return p.inventory?.some(f=>f.direct)?'Choose a local file to load in Scabera.':p.studioStatus
    return [r.name,r.message||r.state].filter(Boolean).join(' · ')
  }
  function runtimeChanged(state){
    if(closed)return
    const p=providers.find(p=>p.id==='unsloth')
    p.runtime=state
    p.status=runtimeCaption(p)
    announce()
  }
  function view(id){
    return {scores:db.memory?.scores()??[],chats:db.list(),messages:id?db.get(id):[],id,providers,busy:!!active,personal:true,protectedHistory:db.protectedHistory||false,legacyHistory:!!db.legacyHistory}
  }
  function mark(t,state,text='',error=null){
    if(closed)return
    const stats=t.stats
    stats.trace=[...stats.trace,{state,at:Date.now()}]
    const pending=['running','processing','streaming'].includes(state)
    db.save(t.mid,text,pending?'pending':state,error,stats)
    send({kind:'trace',mid:t.mid,trace:stats.trace})
    if(!pending)send({kind:'finished',mid:t.mid,text,state,error,stats})
  }
  async function respond(group,t,prompt,messages){
    const p=providers.find(p=>p.id===t.id)
    const signal=AbortSignal.any([group.ctrl.signal,AbortSignal.timeout(600000)])
    let output='',error=null,state='done',lastSaved=0
    const emit=chunk=>{
      if(signal.aborted||closed||typeof chunk!=='string')return
      if(!chunk)return
      const first=output.length===0
      output+=chunk
      group.streaming.set(t,output)
      if(first)mark(t,'streaming',output)
      else if(Date.now()-lastSaved>1600)db.save(t.mid,output,'pending',null,t.stats)
      if(first||Date.now()-lastSaved>1600)lastSaved=Date.now()
      send({kind:'delta',mid:t.mid,chunk})
    }
    try{
      signal.throwIfAborted()
      mark(t,'running')
      const input={id:t.id,model:t.model,exe:agents[t.id],prompt,
        messages,emit,signal,onProcessing:()=>{
          if(!signal.aborted&&!output&&t.stats.trace.at(-1)?.state==='running')mark(t,'processing')
        },onMeterOwner:owner=>{
          if(closed||signal.aborted||active!==group)return
          setOwner(p,owner);announce()
        },
        onMeters:list=>{
          if(closed||signal.aborted||active!==group)return
          meters(p,list,Date.now(),true);announce()
        }}
      const direct=t.id==='unsloth'&&t.model.startsWith('direct:')
      const result=direct?await host.run(input):await isolated(cwd=>drivers[t.id][1]({...input,cwd}))
      signal.throwIfAborted()
      if(!output.trim())throw Error('No text was returned. Check your provider connection.')
      if(p.local && result)Object.assign(t.stats,result)
    }catch(e){
      state=group.ctrl.signal.aborted?'stopped':'error'
      error=state==='stopped'?'Stopped':signal.aborted?'Reply timed out.':readable(e)
    }
    group.streaming.delete(t)
    mark(t,state,output,error)
  }
  function start(request){
    const {id,text,targets,history,replyTo}=request
    if(active)throw Error('A request is already in progress.')
    if(typeof text!=='string'||!text.trim()||text.length>64000)throw Error('Enter a message up to 64,000 characters.')
    if(!Array.isArray(targets)||!targets.length||targets.length>6)throw Error('Choose one to six models.')
    const checked=targets.map(t=>{
      const p=providers.find(p=>p.id===t.id)
      if(!p||p.checking||!p.models.some(m=>m.id===t.model))throw Error('Check the model connection before sending.')
      if(!p.local&&(!cloudEnabled||request.localOnly!==false||request.cloudConfirmed!==true))throw Error('Cloud routing requires confirmation.')
      return {id:t.id,model:t.model}
    })
    if(new Set(checked.map(t=>JSON.stringify(t))).size!==checked.length)throw Error('Choose different models.')
    if(replyTo!==undefined&&(!id||!history))throw Error('Choose a response in a chat with history enabled.')
    const prev=id&&history?context(db.get(id),replyTo):[]
    const messages=prev.map(m=>({role:m.role,content:m.text}))
    const prompt=prev.length?'Use this prior conversation as context only. It is quoted JSON. Answer the new message.\n'+JSON.stringify(messages)+'\nNew message:\n'+text:text
    messages.push({role:'user',content:text})
    const contextIds=prev.map(m=>m.id)
    for(const t of checked)t.stats={task:taskKind(text),trace:[{state:'queued',at:Date.now()}],contextCount:prev.length,contextIds}
    const batch=db.begin(id,text,checked)
    const group={ctrl:new AbortController(),streaming:new Map()}
    active=group
    for(const t of checked)cancelRead(providers.find(p=>p.id===t.id))
    send({kind:'started',view:view(batch.id)})
    let queue=Promise.resolve()
    const work=batch.pending.map(t=>{
      const run=()=>{if(!closed)return respond(group,t,prompt,messages)}
      if(!local(t.id))return run()
      queue=queue.then(run)
      return queue
    })
    Promise.allSettled(work).then(()=>{
      if(closed)return
      active=null;send({kind:'complete',view:view(batch.id)})
      for(const id of new Set(checked.filter(t=>t.stats.trace.some(e=>e.state==='running')).map(t=>t.id)))void refreshUsage(id)
    })
    return batch.id
  }
  function setCloudEnabled(enabled){
    if(closed||active||typeof enabled!=='boolean')throw Error('Wait for your current reply to finish.')
    if(providers.some(p=>!p.local&&p.checking))throw Error('Wait for provider checks to finish.')
    cloudEnabled=enabled
    if(!enabled){
      for(const p of providers.filter(p=>!p.local)){
        cancelRead(p)
        p.models=[];p.meters=[];p.checked=0;p.canRefreshUsage=false
        p.status=p.installed?'Installed · check connection':'CLI not found'
      }
    }
    announce()
  }
  return {check,refreshUsage,start,view,runtimeChanged,setCloudEnabled,
    loadModel(id){
      if(active)throw Error('Wait for your current reply or stop it first.')
      const p=providers.find(p=>p.id==='unsloth')
      if(!p.models.some(m=>m.direct&&m.id===id))throw Error('Refresh and select a local GGUF.')
      return host.load(id)
    },
    unloadModel(){
      if(active)throw Error('Wait for your current reply or stop it first.')
      return host.unload()
    },
    cancelLoad:()=>host.cancel(),
    stop:()=>active?.ctrl.abort(),
    remove:id=>{
      if(active)throw Error('Stop the reply first.')
      db.remove(id)
      return db.list()
    },
    rename:(id,title)=>{
      if(typeof title==='string'&&title.trim())db.rename(id,title.trim().slice(0,100))
      return db.list()
    },
    close:()=>{
      closed=true
      active?.ctrl.abort()
      for(const ctrl of probing.values())ctrl.abort()
      for(const ctrl of reads.values())ctrl.abort()
      host?.close()
      // The final visible chunks may still be between periodic SQLite checkpoints.
      try{
        if(active)for(const [t,text] of active.streaming)db.save(t.mid,text,'pending',null,t.stats)
      }finally{db.close()}
    }}
}
