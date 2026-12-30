import {UsageMeters,currentMeters,percent,useUsageRefresh,type UsageProvider} from './usage'
import {LocalModels,localCaption,modelLabel,occupied,type Model,type InventoryFile,type LocalProvider} from './local-models'
import {FirstModel,hasLocalModel} from './first-model'
import React, {useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {device,mac,modifier,protection,shortcut,modelsKey} from './platform'
import {HistoryBackup} from './history-backup'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {ArrowRight, ArrowUpRight, ArrowUp, Check, ChevronDown, ChevronRight, CircleGauge, Columns2, Copy, Cpu, Ellipsis, History, LaptopMinimal, MessageSquare, PanelLeft, Paperclip, PenLine, Plus, RefreshCw, Search, ShieldCheck, Square, SquarePen, Trash2, X} from 'lucide-react'
import {Activity, CheckCircle2, CircleAlert, CircleStop, Clock3, LoaderCircle} from 'lucide-react'
import {RequestProgress,RequestTimes} from './request-progress'
import './fonts.css'
import {CodePrint} from './code-prints'
import {ThemeToggle} from './theme'
import '../build/style.css'
import {LicenseButton,LicensePanel,type EditionDocuments} from './license'
import {routeLocal,type Score} from '../src/routing.mjs'
import {Checks,Feedback,Memory,type Evidence} from './code-tools'
import {Library,guideCount} from './skills'
import {Brain,FlaskConical,Cloud,Route,BookOpen} from 'lucide-react'
type Target={id:string,model:string}
type Provider=LocalProvider&UsageProvider
type Chat={id:string,title:string,changed:number}
type Trace={state:string,at:number}[]
type Message={id:string,role:string,text:string,provider:string,model:string,error?:string,state:string,stats:Evidence&{tokens?:number,speed?:number,trace?:Trace,contextCount?:number,contextIds?:string[]}}
type Turn={prompt:Message,answers:Message[]}
type View={scores?:Score[],checkErrors?:{id:string,error:string}[],personal?:boolean,protectedHistory?:boolean,legacyHistory?:boolean,id:string|null,chats:Chat[],providers:Provider[],messages:Message[],busy:boolean}
type Update={kind:'trace',mid:string,trace:Trace}|{kind:'delta',mid:string,chunk:string}|{kind:'started'|'complete',view:View}|{kind:'providers',providers:Provider[]}|{kind:'finished',mid:string}&Pick<Message,'text'|'state'|'error'|'stats'>
type Panel='checks'|'memory'|'escalate'|'models'|'providers'|'usage'|'search'|'skills'|'rename'|'manage'|'activity'|'retry'|'backup'|'license'|null
type Draft={text:string,history:boolean,replyTo?:string}
const blank:Draft={text:'',history:true,replyTo:undefined}
type Bridge={
  rateReply:(id:string,mid:string,value:boolean|null)=>Promise<View>,
  resetScores:(id:string|null)=>Promise<View>,
  checkSolutions:(id:string,ids:string[],checks:string)=>Promise<View>,
  theme:(dark:boolean)=>Promise<void>,
  editionDocuments:()=>Promise<EditionDocuments>,
  backup:()=>Promise<string|null>,
  loadModel:(id:string)=>Promise<void>,unloadModel:()=>Promise<void>,cancelLoad:()=>Promise<void>,
  studioKey:(key:string)=>Promise<void>,
  open:(id?:string)=>Promise<View>,probe:(id:string)=>Promise<void>,refreshUsage:(id:string)=>Promise<void>,
  setCloudEnabled:(enabled:boolean)=>Promise<void>,openClaudeUsage:()=>Promise<void>,
  copy:(text:string)=>Promise<void>,rename:(id:string,title:string)=>Promise<Chat[]>,
  remove:(id:string)=>Promise<Chat[]|null>,stop:()=>Promise<void>,
  subscribe:(cb:(e:Update)=>void)=>()=>void,
  send:(args:{id:string|null,text:string,targets:Target[],history:boolean,replyTo?:string,localOnly:boolean,cloudConfirmed:boolean})=>Promise<string>
}
declare global { interface Window {relay:Bridge} }
const api=window.relay
const tools:Record<string,string>={openai:'Codex',claude:'Claude Code',google:'Antigravity',mistral:'Vibe',ollama:'Local server',lmstudio:'Local server',unsloth:'Local files'}
const hints:Record<string,string>={
  openai:'Sign in with ChatGPT in the Codex CLI, then check again.',
  claude:'Use Claude Code’s own sign-in. A Desktop login may be separate.',
  mistral:'Sign in through Vibe. Check allowance and overage settings in Mistral.',
  google:'Sign in through the Antigravity CLI, then check again.',
  ollama:'Start Ollama and load a local chat model.',
  lmstudio:'Enable the local server in LM Studio on port 1234.'
}
const same=(a:Target,b:Target)=>a.id===b.id&&a.model===b.model
const matches=(list:Target[],t:Target)=>list.some(x=>same(x,t))
const current=(p:Provider[],t:Target)=>p.find(x=>x.id===t.id)?.models.find(m=>m.id===t.model)
const short=(s:string)=>s.replace(/:latest$/,'')
const fmt=(n:number)=>new Date(n).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function Glyph({id,size=19}:{id:string,size?:number}){
  let body:React.ReactNode
  const range=(n:number)=>Array.from({length:n},(_,i)=>i)
  switch(id){
    case 'openai':body=<g fill="none" stroke="var(--ink)" strokeWidth="1.7">{range(6).map(i=><path key={i} transform={'rotate('+i*60+' 12 12)'} d="M8.2 14.2V6.8a5 5 0 0 1 9.5-2.1M8.2 9.8l4-2.4 6.2 3.6"/>)}</g>;break
    case 'claude':return <Cloud size={size}/>
    case 'google':body=<g><defs><linearGradient id="spark" x1="0" x2="1" y1="0.9" y2="0.1"><stop stopColor="#ea857b"/><stop offset=".5" stopColor="#a293ee"/><stop offset="1" stopColor="#49abff"/></linearGradient></defs><path fill="url(#spark)" d="M12 0Q13 11 24 12Q13 13 12 24Q11 13 0 12Q11 11 12 0"/></g>;break
    case 'mistral':body=<g>{['#ffe470','#ffb33f','#ff883c','#fc5335','#ed3933'].map((c,i)=><path key={i} fill={c} d={['M1 3h4.4v4H1zM18.6 3H23v4h-4.4z','M1 7h8.8v4H1zM14.2 7H23v4h-8.8z','M1 11h22v4H1z','M1 15h4.4v4H1zM9.8 15h4.4v4H9.8zM18.6 15H23v4h-4.4z','M1 19h4.4v3H1zM18.6 19H23v3h-4.4z'][i]}/>)}</g>;break
    case 'ollama':body=<g fill="none" stroke="var(--ink)" strokeWidth="1.7" strokeLinecap="round"><path d="M5 10C2 4 4-2 8 6q4-1.6 8 0c4-8 6-2 3 4 5 8-1 12-7 12S0 18 5 10Z"/><ellipse cx="12" cy="17" rx="4" ry="3"/><path d="M8 11v.5m8-.5v.5m-4 5v.5"/></g>;break
    case 'lmstudio':body=<g fill="none" stroke="light-dark(#7d58ba,#c2a8ff)" strokeWidth="3" strokeLinecap="round"><path d="M2 10v5m5-9v12m5-15v18m5-15v12m5-8v5"/></g>;break
    case 'unsloth':body=<g fill="none" stroke="var(--success)" strokeWidth="1.8" strokeLinecap="round"><path d="M3 9c0-9 18-9 18 0v5c0 11-18 11-18 0zM3 10q5-4 9 2 4-6 9-2M8 12h.2M16 12h.2M9 16q3 3 6 0"/></g>;break
    default:return <Cpu size={size}/>
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">{body}</svg>
}
function Overlay({title,kind,close,children}:{title:string,kind:Panel,close:()=>void,children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const d=ref.current!;d.showModal()
    ;(d.querySelector('[data-focus]') as HTMLElement)?.focus()
    return ()=>d.close()
  },[])
  return <dialog ref={ref} aria-label={title} className={'modal '+kind} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialogBody"><div className="row heading"><h2>{title}</h2><button aria-label="Close" className="icon ml-auto" onClick={close}><X size={18}/></button></div>{children}</div>
  </dialog>
}
const states:Record<string,string>={
  queued:'Queued',running:'Waiting for reply',processing:'Processing',streaming:'Receiving text',done:'Complete',
  stopped:'Stopped early',interrupted:'Interrupted',error:'Failed',pending:'In progress'
}
const stepLabel:Record<string,string>={...states,running:'Model requested',processing:'Model began processing',streaming:'First text received',interrupted:'Interruption detected'}
const stage=(m:Message)=>m.stats.trace?.at(-1)?.state??m.state
function duration(ms:number) {
  const seconds=Math.max(0,ms)/1000
  if(seconds<1)return Math.round(seconds*1000)+' ms'
  if(seconds<60)return seconds.toFixed(1)+'s'
  return Math.floor(seconds/60)+'m '+Math.floor(seconds%60)+'s'
}
function RunStatus({m}:{m:Message}){
  const [now,tick]=useState(Date.now)
  const state=stage(m)
  const waiting=state==='queued'
  const live=state==='processing'||state==='running'||state==='streaming'||state==='pending'
  const pending=waiting||live
  useEffect(()=>{
    if(!pending)return
    const timer=setInterval(()=>tick(Date.now()),500)
    return ()=>clearInterval(timer)
  },[pending])
  const trace=m.stats.trace
  const elapsed=state!=='interrupted'&&trace?.length?duration((pending?now:trace.at(-1)!.at)-trace[0].at):''
  const Icon=waiting?Clock3:live?LoaderCircle:state==='done'?CheckCircle2:state==='error'?CircleAlert:CircleStop
  return <span className={'row runStatus '+state}>
    <Icon className={live?'spin':''} size={14}/>{states[state]??state}
    {!!elapsed&&<time>{elapsed}</time>}
  </span>
}
function reveal(e:React.ToggleEvent<HTMLDetailsElement>){
  if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'nearest'})
}
function RunDetails({turn,selected,select,providers,messages}:{turn:Turn,selected:Message,select:(id:string)=>void,providers:Provider[],messages:Message[]}){
  const provider=(m:Message)=>providers.find(p=>p.id===m.provider)
  const {trace,contextCount,contextIds}=selected.stats
  const earlier=messages.slice(0,messages.indexOf(turn.prompt)).filter(m=>m.state==='done')
  const context=contextIds?earlier.filter(m=>contextIds.includes(m.id)):contextCount?earlier.slice(-contextCount):[]
  const pending=turn.answers.filter(m=>m.state==='pending').length
  return <>
    <div className="scroll results">
      <details className="runText" onToggle={reveal}><summary>Input <span className="truncate">{turn.prompt.text}</span></summary>
        <p>{turn.prompt.text}</p>
      </details>
      <div className="runList" aria-label="Responses to this message">
        {turn.answers.map(m=><button key={m.id} className="row" aria-pressed={selected.id===m.id} onClick={()=>select(m.id)}>
          <Glyph id={m.provider} size={22}/>
          <span className="runName"><b>{provider(m)?.name??m.provider}</b> · {provider(m)?.local?'Local':'Cloud'}<span>{modelLabel(provider(m),m.model)}</span></span>
          <RunStatus m={m}/>
        </button>)}
      </div>
      <div key={selected.id}>
        {turn.answers.length>1&&<div className="row traceTitle"><Activity size={14}/>Timeline <span className="truncate" title={selected.model}>{provider(selected)?.name} · {modelLabel(provider(selected),selected.model)}</span></div>}
        {contextCount===0&&<p className="note">No earlier messages included.</p>}
        {context.length>0&&<details className="runText" onToggle={reveal}><summary>Context · {context.length} earlier message{context.length===1?'':'s'}</summary>
          {context.map(m=><p key={m.id}><b>{m.role==='user'?'You':modelLabel(provider(m),m.model)}</b><br/>{m.text}</p>)}
        </details>}
        {trace?.length?<ol className="timeline" aria-label="Recorded events">
          {trace.map((entry,i)=><li className={entry.state} key={i}>
            <time>{new Date(entry.at).toLocaleTimeString('en-GB')}</time>
            <span>{stepLabel[entry.state]??entry.state}</span>
            <time>{i===0||entry.state==='interrupted'?fmt(entry.at).split(',')[0]:'+'+duration(entry.at-trace[0].at)}</time>
          </li>)}
        </ol>:<p className="note">No timeline was saved with this reply.</p>}
        <RequestTimes trace={trace}/>
        {stage(selected)==='queued'&&provider(selected)?.local&&<p className="note">Local models run one at a time to share this {device}’s memory.</p>}
        {selected.error&&<p className="problem">{selected.error}</p>}
        {selected.text&&<details className="runText" onToggle={reveal}><summary>Output <span className="truncate">{selected.text}</span></summary>
          <p>{selected.text}</p>
        </details>}
      </div>
    </div>
    <div className="row actions">
      <span className="note">{turn.answers.length-pending} of {turn.answers.length} finished</span>
      {pending>0&&<button className="row minor ml-auto" onClick={()=>api.stop()}><CircleStop size={16}/>Stop {pending>1?'all runs':'run'}</button>}
    </div>
  </>
}
function Answer({m,provider,inspect,continueFrom,chosen,children}:{children:React.ReactNode,m:Message,provider?:Provider,inspect:()=>void,continueFrom?:()=>void,chosen:boolean}){
  const [copied,set]=useState(false)
  const copy=async()=>{await api.copy(m.text);set(true);setTimeout(()=>set(false),1600)}
  return <article className={'answer'+(chosen?' chosenReply':'')}>
    <div className="row answerHead"><Glyph id={m.provider} size={20}/><b>{provider?.name}</b><span>{short(modelLabel(provider,m.model))}</span>
    {m.text&&<button aria-label="Copy response" className="icon ml-auto" title="Copy response" onClick={copy}>{copied?<Check size={15}/>:<Copy size={15}/>}</button>}</div>
    <button className="row traceLink" title="View timeline, input and output" onClick={inspect} aria-label={'Inspect '+m.model+' run'}>
      <RunStatus m={m}/><ChevronRight size={13}/>
    </button>
    {m.state==='pending'&&<RequestProgress trace={m.stats.trace}/>}
    {m.text&&<section className="md"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={{img:()=>null,a:({children,href})=><span title={href}>{children}</span>}}>{m.text}</Markdown></section>}
    {m.error&&<p role="status" className={m.state==='stopped'?'note':'problem'}>{m.error}</p>}
    {!!m.stats?.tokens&&<p className="fine" title="The local server may include reasoning tokens in its total.">{m.stats.tokens.toLocaleString()} tokens reported by server{m.stats.speed?' · '+m.stats.speed+' tokens/s':''}</p>}
    {children}
    {continueFrom&&<button className="row continueReply" aria-pressed={chosen}
      aria-label={'Continue from '+provider?.name+' '+modelLabel(provider,m.model)} onClick={continueFrom}>
      {chosen?<Check size={15}/>:<MessageSquare size={15}/>}{chosen?'Selected reply':'Continue from this reply'}
    </button>}
  </article>
}
function App(){
  const [v,set]=useState<View>({chats:[],providers:[],messages:[],id:null,busy:false})
  const [panel,panelSet]=useState<Panel>(null),[filter,setFilter]=useState('')
  const [aside,sidebar]=useState(innerWidth>960),[compare,setCompare]=useState(false)
  const [manual,pick]=useState<Target[]>([])
  const [auto,route]=useState(false)
  const [verification,setVerification]=useState('')
  const [cloudPrompt,updateCloud]=useState('')
  const [destination,setDestination]=useState('')
  const [only,lock]=useState(true)
  // Keep unsent text and context choices in memory. The blank composer has its own entry.
  const [drafts,setDrafts]=useState<Record<string,Draft>>({})
  const draftId=v.id??''
  const {text,history,replyTo}=drafts[draftId]??blank
  const [retryPrompt,setRetryPrompt]=useState('')
  function changeDraft(patch:Partial<Draft>,id=draftId){
    setDrafts(previous=>{
      const next={...(previous[id]??blank),...patch}
      const copy={...previous}
      if(!next.text&&next.history&&!next.replyTo)delete copy[id]
      else copy[id]=next
      return copy
    })
  }
  const draft=(text:string)=>changeDraft({text})
  const setHist=(history:boolean)=>changeDraft({history})
  const [problem,warn]=useState(''),[editing,edit]=useState<Chat|null>(null)
  const [sending,post]=useState(false)
  const [runId,setRunId]=useState('')
  const input=useRef<HTMLTextAreaElement>(null),file=useRef<HTMLInputElement>(null),log=useRef<HTMLDivElement>(null),following=useRef(true)
  const {providers,chats,messages,busy}=v
  const promptForRoute=busy?messages.findLast(m=>m.role==='user')?.text??'':text.trim()
  const recommendation=auto?routeLocal(providers,v.scores??[],promptForRoute,manual[0]):undefined
  const targets=auto?(recommendation?[{id:recommendation.id,model:recommendation.model}]:[]):manual
  const selected=targets[0],chat=chats.find(c=>c.id===v.id)
  const allowed=providers.filter(p=>!only||p.local)
  const cloud=targets.filter(t=>providers.some(p=>p.id===t.id&&!p.local))
  const loadingSelected=targets.some(t=>t.id==='unsloth'&&current(providers,t)?.direct&&occupied(providers.find(p=>p.id==='unsloth')))
  const valid=targets.length>0&&targets.every(t=>current(allowed,t))&&(!compare||targets.length>1)
  const blocked=busy||sending
  const open=(p:Panel)=>{setFilter('');panelSet(p)}
  const inspect=(m:Message)=>{setRunId(m.id);open('activity')}
  const close=()=>{if(!sending)open(null)}
  const visible=(id:string)=>providers.find(p=>p.id===id)
  const showError=(e:unknown)=>warn(String(e).replace(/^.*?Error: (?:Error: )?/,'').slice(0,320))
  const probe=(id:string)=>api.probe(id).catch(showError)
  const refresh=()=>allowed.filter(p=>p.installed).forEach(p=>probe(p.id))
  const withLimits=allowed.filter(p=>p.installed&&p.canRefreshUsage)
  const refreshLimits=(p:Provider)=>api.refreshUsage(p.id).catch(showError)
  const focus=()=>requestAnimationFrame(()=>input.current?.focus())
  useEffect(()=>{
    const off=api.subscribe(e=>{
      if(e.kind==='started'||e.kind==='complete'){if(e.kind==='started')following.current=true;set(e.view)}
      if(e.kind==='providers')set(x=>({...x,providers:e.providers}))
      if(e.kind==='trace')set(x=>({...x,messages:x.messages.map(m=>m.id===e.mid?{...m,stats:{...m.stats,trace:e.trace}}:m)}))
      if(e.kind==='delta')set(x=>({...x,messages:x.messages.map(m=>m.id===e.mid?{...m,text:m.text+e.chunk}:m)}))
      if(e.kind==='finished')set(x=>({...x,messages:x.messages.map(m=>m.id===e.mid?{...m,...e}:m)}))
    })
    api.open().then(first=>{set(first);first.providers.filter(p=>p.local).forEach(p=>probe(p.id));focus()}).catch(showError)
    const resize=()=>{if(innerWidth<=960)sidebar(false)}
    window.addEventListener('resize',resize)
    return ()=>{off();window.removeEventListener('resize',resize)}
  },[])
  useEffect(()=>{
    if(manual.length||compare||auto)return
    const saved=localStorage.model
    if(saved?.startsWith('{"id":"unsloth",')&&!visible('unsloth')?.checked)return
    const choices=allowed.flatMap(p=>p.models.map(m=>({id:p.id,model:m.id})))
    const best=choices.find(t=>JSON.stringify(t)===saved)??choices.find(t=>t.model==='qwen3.5:4b')??choices.find(t=>t.model==='llama3.2:1b')??choices.find(t=>visible(t.id)?.local&&!current(providers,t)?.direct)
    if(best)pick([best])
  },[providers,only,compare,manual,auto])
  useEffect(()=>{const el=input.current;if(el){el.style.height='auto';el.style.height=Math.min(190,el.scrollHeight)+'px'}},[text,v.id])
  useEffect(()=>{const el=log.current;if(el&&following.current)el.scrollTop=el.scrollHeight},[messages])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(panel||!shortcut(e))return
      const k=e.key.toLowerCase()
      if(k==='k'){e.preventDefault();open('search')}
      if(k==='n'&&!blocked){e.preventDefault();navigate()}
      if(k==='m'&&modelsKey(e)&&!blocked){e.preventDefault();open('models')}
    }
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
  })
  async function navigate(id?:string){
    if(blocked)return
    if((id??'')!==draftId){
      const next=await api.open(id)
      following.current=true
      set(next)
    }
    close();warn('')
    if(innerWidth<=960)sidebar(false)
    focus()
  }
  function retry(prompt:string,confirmed=false){
    if(text&&text!==prompt&&!confirmed){setRetryPrompt(prompt);open('retry');return}
    changeDraft({text:prompt,history:false,replyTo:undefined})
    close();warn('');focus()
  }
  async function toggleOnly(){
    try{
      await api.setCloudEnabled(only)
      if(!only)pick(targets.filter(t=>visible(t.id)?.local))
      lock(!only);setFilter('')
    }catch(error){showError(error)}
  }
  function continueFrom(answer:Message){
    if(blocked)return
    changeDraft({history:true,replyTo:answer.id})
    route(false);setCompare(false)
    if(!only||visible(answer.provider)?.local)pick([{id:answer.provider,model:answer.model}])
    warn('');focus()
  }
  function choose(t:Target){
    route(false)
    if(compare)pick(matches(targets,t)?targets.filter(x=>!same(x,t)):[...targets,t])
    else {pick([t]);localStorage.model=JSON.stringify(t);close();focus()}
  }
  function mode(multi:boolean){
    route(false);setCompare(multi)
    if(auto)pick(targets)
    if(multi)open('models')
    else {pick(targets.slice(0,1));close();focus()}
  }
  async function send(){
    if(blocked||!text.trim())return
    if(needsChoice){log.current?.querySelector<HTMLButtonElement>('.needsChoice .continueReply')?.focus();return}
    if(loadingSelected){open('models');setFilter('Unsloth Studio');return}
    if(!valid){open('models');return}
    post(true);close();warn('')
    try{await api.send({id:v.id,text:text.trim(),targets,history,localOnly:only,cloudConfirmed:!only&&cloud.length>0,replyTo:history?replyTo:undefined});changeDraft({text:'',replyTo:undefined});focus()}
    catch(e){showError(e)}finally{post(false)}
  }
  async function attach(f?:File){
    if(!f)return
    if(f.size>55000||!/\.(txt|md|csv|json|ts|js|py|log|html|css|yml|yaml|sql|xml|rs)$/i.test(f.name)){warn('Choose a text or code file under 55 KB.');return}
    const addition='\n\nFile: '+f.name+'\n'+await f.text()+'\n'
    if(text.length+addition.length>64000){warn('The attachment exceeds the 64,000 character limit.');return}
    warn('');draft(text+addition);focus()
  }
  const groups:Turn[]=[]
  for(const m of messages){if(m.role==='user')groups.push({prompt:m,answers:[]});else groups.at(-1)?.answers.push(m)}
  const completed=(g:Turn)=>g.answers.filter(a=>a.state==='done'&&a.stats.task)
  const testing=groups.find(g=>g.prompt.id===verification)
  const verify=(g:Turn)=>{setVerification(g.prompt.id);open('checks')}
  const rate=async(a:Message,value:boolean|null)=>{
    if(blocked||!v.id)return
    post(true)
    try{set(await api.rateReply(v.id,a.id,value))}catch(e){showError(e)}finally{post(false)}
  }
  const eligible=allowed.filter(p=>!p.local&&!p.checking&&p.installed)
    .flatMap(p=>p.models.map(m=>({key:JSON.stringify([p.id,m.id]),name:p.name+' · '+m.name,id:p.id,model:m.id})))
  const remote=eligible.find(r=>r.key===destination)
  const escalate=async()=>{
    if(!remote||blocked||only||!cloudPrompt.trim())return
    post(true);close();warn('')
    try{await api.send({id:v.id,text:cloudPrompt.trim(),targets:[{id:remote.id,model:remote.model}],history:false,localOnly:false,cloudConfirmed:true})}
    catch(e){showError(e)}finally{post(false);updateCloud('');setDestination('')}
  }
  const last=groups.at(-1)?.answers??[]
  const latestDone=groups.findLast(g=>g.answers.some(a=>a.state==='done'))
  const chosen=history&&replyTo?messages.find(m=>m.id===replyTo):undefined
  const needsChoice=history&&!chosen&&!blocked&&(latestDone?.answers.filter(a=>a.state==='done').length??0)>1
  const pending=last.filter(m=>m.state==='pending')
  const queued=pending.filter(m=>stage(m)==='queued').length
  const currentRun=pending.find(m=>stage(m)!=='queued')??pending[0]??last[0]
  const inspected=panel==='activity'?groups.find(g=>g.answers.some(m=>m.id===runId)):null
  const selectedRun=inspected?.answers.find(m=>m.id===runId)
  const includes=(s:string)=>s.toLowerCase().includes(filter.toLowerCase())
  const fileMatches=(f:InventoryFile)=>includes(f.name+' '+f.source+' '+(f.modelId||''))
  const allModels=(p:Provider)=>includes(p.name+' '+tools[p.id])
  const modelMatches=(m:Model)=>includes(m.name+' '+m.id)
  const shown=panel==='models'?allowed.filter(p=>allModels(p)||p.models.some(modelMatches)||p.inventory?.some(fileMatches)):[]
  const conn=(p:Provider)=>p.checking?'Checking…':p.id==='unsloth'&&p.runtime?[localCaption(p),p.runtime.name,p.runtime.message].filter(Boolean).join(' · '):p.status
  const dot=(p:Provider)=>p.checking||p.runtime?.state==='loading'||p.runtime?.state==='unloading'?'checking':
    p.models.some(m=>!m.direct)||p.runtime?.state==='ready'||p.runtime?.state==='busy'?'ready':''
  const title=auto&&!busy&&!text.trim()?'Auto · local':compare?(targets.length?targets.length+' selected':'Choose models'):selected?short(current(providers,selected)?.name||selected.model):'Choose model'
  const recent=(filter:string)=>chats.filter(c=>c.title.toLowerCase().includes(filter.toLowerCase())).map(c=><div key={c.id} className={'row recent '+(v.id===c.id?'active':'')}>
    <button className="truncate grow text-left" disabled={blocked} onClick={()=>navigate(c.id)}><MessageSquare size={14}/><span className="truncate">{c.title}</span></button><button className="icon more" aria-label="Manage chat" disabled={blocked} onClick={()=>{edit(c);open('manage')}}><Ellipsis size={15}/></button></div>)
  const now=useUsageRefresh(allowed,panel==='usage',blocked)
  const account=allowed.find(p=>p.id===selected?.id&&!p.local)
  const windows=account?currentMeters(account,now):[]
  // A single anonymous maximum across unrelated plans is misleading.
  const summary=targets.length===1&&windows.length===1?windows[0]:null
  const chips=[
    {label:'Code',hint:'Debug a snippet',prompt:'Help me debug this code:\n\n'},
    {label:'Write',hint:'Draft documentation',prompt:'Draft documentation for '},
    {label:'Analyze',hint:'Find patterns',prompt:'Analyze the following and highlight the key findings:\n\n'},
    {label:'Brainstorm',hint:'Explore approaches',prompt:'Brainstorm three different approaches to '}
  ]
  const privacy=<button title="Restrict model choices to local servers" disabled={blocked||providers.some(p=>!p.local&&(p.checking||p.refreshingUsage))} aria-pressed={only} onClick={toggleOnly} className="row privacy"><ShieldCheck size={17}/>Local only<span className="switch"/></button>
  return <div className={'workspace '+(aside?'expanded':'')}>
  {aside&&<><div className="curtain" onClick={()=>sidebar(false)}/><aside>
    <div className="row brand drag">
      <span className="hat"><img alt="" src="./icon.png"/></span>
      <div><b>Scabera</b><small>Code</small></div>
      <button title="Collapse sidebar" aria-label="Collapse sidebar" className="icon ml-auto" onClick={()=>sidebar(false)}><PanelLeft size={17}/></button>
    </div>
    <button className="row profile" title={summary?summary.label+' · '+percent(100-summary.used)+' left':'Private workspace on this '+device+' · View usage'} onClick={()=>open('usage')}>
      <span className="avatar"><LaptopMinimal size={16}/></span><b>My workspace</b>
      {summary?<span className="ring ml-auto" aria-hidden="true" style={{background:'conic-gradient(var(--green) '+(100-summary.used)+'%, var(--line) 0)'}}><span/></span>:<CircleGauge className="ml-auto" size={17}/>}
    </button>
    <nav>
      <button className={'row newChat '+(!chat?'active':'')} disabled={blocked} onClick={()=>navigate()}><Plus/>New chat<kbd>{modifier} N</kbd></button>
      <button className="row" onClick={()=>open('search')}><Search/>Search chats<kbd>{modifier} K</kbd></button>
      <button className="row" disabled={blocked} onClick={()=>open('skills')}><BookOpen/>Skill library<small className="ml-auto">{guideCount}</small></button>
      <button className="row" onClick={()=>open('usage')}><CircleGauge/>Usage & limits</button>
      <button className="row" disabled={blocked} onClick={()=>open('memory')}><Brain/>Model memory</button>
      {v.protectedHistory&&<button className="row" disabled={blocked} onClick={()=>open('backup')}><ShieldCheck/>History & backups</button>}
    </nav>
    <div className="sideLabel">Recent chats</div>
    <div className="scroll recents">{chats.length?recent(''):<p>New chats will appear here</p>}</div>
    <div className="providerList scroll">
      <button className="row sideLabel" onClick={()=>open('providers')}>Providers<ChevronRight size={14}/></button>
      {allowed.map(p=><button key={p.id} title={conn(p)} className="row sideProvider" disabled={blocked} onClick={()=>{open('models');setFilter(p.name)}}>
        <Glyph id={p.id} size={17}/><span className="truncate">{p.name}</span>
        {p.id==='unsloth'&&<small className="ml-auto">{localCaption(p)}</small>}
        <span className={'dot '+(p.id==='unsloth'?'':'ml-auto ')+dot(p)} aria-label={conn(p)}/></button>)}
    </div>
    <div className="sideEnd">{privacy}</div>
  </aside></>}

  <main>
    <header className="row drag">
      {!aside&&<button className="icon" aria-label="Show sidebar" onClick={()=>sidebar(true)}><PanelLeft size={18}/></button>}
      {!aside&&<button className="icon" disabled={blocked} aria-label="New chat" onClick={()=>navigate()}><SquarePen size={18}/></button>}
      <span className="crumb truncate">My workspace</span><ChevronRight size={13}/><b>{compare?'Compare':auto?'Auto':'Chat'}</b>
      {aside?<button className="row location ml-auto" aria-label="Open model settings" disabled={blocked} onClick={()=>open('models')}>{only?<><i/>Local only</>:<Cloud size={16}/>}</button>:privacy}
      <ThemeToggle/>
      <LicenseButton open={()=>open('license')}/>
    </header>
    {chat&&<div className="row threadBar">
      <div className="threadTitle truncate">{chat.title}</div>
      {currentRun&&<button className={'row activityLink '+(busy?'live':'')} onClick={()=>inspect(currentRun)}>
        <Activity size={15}/>Agent activity
        {pending.length>0&&<span role="status">{pending.length-queued} running{queued>0?' · '+queued+' queued':''}</span>}
        <ChevronRight size={14}/>
      </button>}
    </div>}
    {chat&&<div className="log scroll" ref={log} onScroll={e=>{const el=e.currentTarget;following.current=el.scrollHeight-el.scrollTop-el.clientHeight<110}}>
      <div className={'history '+(groups.some(g=>g.answers.length>1)?'wide':'')}>
        {groups.map(g=><div key={g.prompt.id} className={'turn'+(needsChoice&&g===latestDone?' needsChoice':'')}>
          <div className="question">{g.prompt.text}</div>
          <div className={g.answers.length>1?'parallel':''}>{g.answers.map(a=><Answer key={a.id} m={a} provider={visible(a.provider)} inspect={()=>inspect(a)}
            chosen={chosen?.id===a.id} continueFrom={!blocked&&g.answers.length>1&&a.state==='done'?()=>continueFrom(a):undefined}>
            {a.state==='done'&&a.stats.task&&<Feedback reply={a} rate={value=>rate(a,value)} verify={()=>verify(g)} disabled={blocked}/>}
          </Answer>)}</div>
          {!blocked&&<div className="turnActions">
            {!!completed(g).length&&<button onClick={()=>verify(g)}><FlaskConical size={14}/>Check JavaScript{completed(g).length>1?' · '+completed(g).length+' replies':''}</button>}
            {g.answers.some(a=>visible(a.provider)?.local)&&<button onClick={()=>{updateCloud(g.prompt.text);setDestination('');open('escalate')}}>
              <Cloud size={14}/>Ask a cloud model</button>}
          </div>}
          {!blocked&&g.answers.some(a=>a.state!=='done')&&<button className="retry row" onClick={()=>retry(g.prompt.text)}><RefreshCw size={14}/>Edit & retry without history</button>}
        </div>)}
      </div>
    </div>}
    <div className={chat?'dock':'home'}>
      <div className="composeWrap">
        {!chat&&<h1 className="row">{compare?'Compare responses':'What are we building?'}</h1>}
        {!chat&&!compare&&!selected&&providers.some(p=>p.local)&&providers.filter(p=>p.local).every(p=>p.checked&&!p.checking)&&<p className="note" role="status">{!only?<>Choose a local model or check a subscription. <button className="link" onClick={()=>open('models')}>Open models</button></>:hasLocalModel(providers.filter(p=>p.local))?
          <>Choose a local model for this conversation. <button className="link" onClick={()=>open('models')}>Open models</button></>:
          <>Choose a local model or connect a subscription. <button className="link" onClick={()=>open('models')}>Set up a model</button></>}</p>}
        {problem&&<div role="alert" className="row problem">{problem}<button className="icon ml-auto" onClick={()=>warn('')}><X size={15}/></button></div>}
        {compare&&<div className="row targetList">{targets.map(t=><button key={t.id+t.model} disabled={blocked} onClick={()=>choose(t)} className="row" title="Remove from comparison"><Glyph id={t.id} size={15}/><span className="truncate">{short(current(providers,t)?.name||t.model)}</span><X size={13}/></button>)}{targets.length<2&&<small>Choose at least two models</small>}</div>}
        {needsChoice&&<p role="status" className="replyHint">Choose a reply above to continue, or turn off history to send just your prompt.</p>}
        {chosen&&!blocked&&<div className="row replyHint" role="status">
          <MessageSquare size={15}/><span className="truncate">Continuing from {modelLabel(visible(chosen.provider),chosen.model)} · Other replies excluded</span>
          <button className="icon" aria-label="Clear reply selection" onClick={()=>changeDraft({replyTo:undefined})}><X size={14}/></button>
        </div>}
        {auto&&!blocked&&<div role="status" className="routeLine"><Route size={14}/>
          {!text.trim()?'Type a prompt to choose a local model.':recommendation?<><strong>{recommendation.task}</strong><span>· {recommendation.reason}</span></>:'Choose or load a local model. Auto never sends to the cloud.'}
          <button onClick={()=>open('memory')}>How Auto chooses</button>
        </div>}
        <div className="composer">
          <textarea aria-label="Message" ref={input} rows={2} placeholder={compare?'Ask the same question across models…':chat?'Ask a follow-up…':'Ask a question, paste code, or attach a file…'} maxLength={64000} value={text} onChange={e=>draft(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}}}/>
          <div className="row controls">
            <input ref={file} type="file" hidden accept=".txt,.md,.csv,.json,.ts,.js,.py,.log,.html,.css,.yml,.yaml,.sql,.xml,.rs" onChange={e=>{attach(e.target.files?.[0]);e.target.value=''}}/>
            <button title="Insert text file" aria-label="Insert text file" className="icon attach" onClick={()=>file.current?.click()}><Paperclip size={18}/></button>
            <button title="Add skill to prompt" aria-label="Add skill" disabled={blocked} className="icon attach" onClick={()=>open('skills')}><BookOpen size={17}/></button>
            <div className="row modes">
              <button aria-pressed={!compare&&!auto} className={'row '+(!compare&&!auto?'selected':'')} disabled={blocked} onClick={()=>mode(false)}><MessageSquare size={15}/>Chat</button>
              <button aria-pressed={auto} className={'row '+(auto?'selected':'')} title="Choose a local model for this task"
                disabled={blocked} onClick={()=>{setCompare(false);route(true);focus()}}><Route size={15}/>Auto</button>
              <button aria-pressed={compare} className={'row '+(compare?'selected':'')} disabled={blocked} onClick={()=>mode(true)}><Columns2 size={15}/>Compare</button>
            </div>
            {chat&&<button aria-label="Include previous messages" aria-pressed={history} className={'icon '+(history?'include':'')} title={history?'Including recent messages. Click to send only this prompt.':'Sending only this prompt. Click to include recent messages.'} onClick={()=>setHist(!history)}><History size={17}/></button>}
            <button className="row picker ml-auto" title={mac?'Select models (⌘ Shift M)':'Select models (Ctrl M)'} aria-label="Select models" onClick={()=>open('models')} disabled={blocked}>
              {auto&&!busy&&!text.trim()?<Route size={16}/>:compare?<Columns2 size={16}/>:selected?<Glyph id={selected.id} size={18}/>:<Cpu size={17}/>}<span className="truncate">{title}</span><ChevronDown size={14}/></button>
            {busy?<button className="send stop" aria-label="Stop" onClick={()=>api.stop()}><Square size={16} fill="currentColor"/></button>:
              <button className="send" disabled={sending||!text.trim()||loadingSelected||needsChoice} title={needsChoice?'Choose a reply or turn off history.':loadingSelected?'Local model is busy. Open the picker for details.':'Send (Enter)'} aria-label="Send" onClick={()=>send()}><span>Send</span><ArrowUp strokeWidth={2} size={17}/></button>}
          </div>
        </div>
        {!chat&&!compare&&<>
          <div className="row sectionTitle"><h2>Start with a prompt</h2>
            <button className="row link ml-auto" onClick={()=>open('providers')} disabled={blocked}><Cloud size={15}/>{only?'Connect subscriptions':'Manage providers'}</button></div>
          <div className="chips">{chips.map((c,index)=><button key={c.label} className="card" aria-label={c.label} onClick={()=>{draft(text.trim()?text+'\n'+c.prompt:c.prompt);focus()}}>
            <CodePrint index={index}/><div><b>{c.label}</b><ArrowUpRight size={15}/><small>{c.hint}</small></div>
          </button>)}</div>
          {!!chats.length&&<>
            <div className="row sectionTitle"><h2>Recent chats</h2><button className="row link ml-auto" onClick={()=>open('search')}>View all <ArrowRight size={15}/></button></div>
            <div className="recentRows">{chats.slice(0,4).map(c=><button key={c.id} className="row" disabled={blocked} onClick={()=>navigate(c.id)}>
              <MessageSquare size={17}/><span className="truncate">{c.title}</span><small className="ml-auto">{fmt(c.changed)}</small>
            </button>)}</div>
          </>}
        </>}
        {!!cloud.length?<div className="row footnote cloudLine" role="status">
          <Cloud size={13}/>{[...new Set(cloud.map(t=>visible(t.id)?.name))].join(', ')} · {chat&&history?'Includes recent history':'Message only'} · Charges may apply
        </div>:chat&&<div className="row footnote">{needsChoice?'':(history?'Recent context included':'Current prompt only')+' · '}Local inference</div>}
      </div>
    </div>
  </main>
  {panel&&<Overlay key={panel} close={close} kind={panel} title={({checks:'Check JavaScript',memory:'Model memory',escalate:'Ask a cloud model',license:'About & license',backup:'History & backups',models:compare?'Compare models':'Select model',providers:'Providers',usage:'Usage & limits',search:'Search chats',skills:'Skill library',manage:'Manage chat',rename:'Rename chat',activity:'Agent activity',retry:'Replace your draft?'})[panel]}>
    {panel==='checks'&&testing&&<Checks answers={completed(testing)} busy={sending} errors={v.checkErrors}
      names={a=>(visible(a.provider)?.name??a.provider)+' · '+modelLabel(visible(a.provider),a.model)}
      run={async(ids,tests)=>{post(true);try{set(await api.checkSolutions(v.id!,ids,tests))}finally{post(false)}}}/>}
    {panel==='memory'&&<Memory scores={v.scores??[]} label={s=>(visible(s.id)?.name??s.id)+' · '+modelLabel(visible(s.id),s.model)}
      reset={async()=>{try{set(await api.resetScores(v.id));close()}catch(e){close();showError(e)}}}/>}
    {panel==='escalate'&&<>
      {only||!eligible.length?<><p className="note">{only?'Local only is on. Turn it off in Providers and check the connection you want.':'Check a cloud provider to list its models.'} Then choose Ask a cloud model again. Nothing has been sent.</p>
        <div className="row actions"><button data-focus className="minor" onClick={close}>Cancel</button>
          <button className="primary ml-auto" onClick={()=>open('providers')}>Open providers</button></div></>:<>
        <div className="scroll results">
          <p className="note">Only the text below will be sent. Review any pasted code or files. Earlier replies, tests and ratings stay here.</p>
          <label htmlFor="cloudModel">Cloud model</label>
          <select id="cloudModel" data-focus value={destination} onChange={e=>setDestination(e.target.value)}>
            <option value="">Choose a connected model</option>
            {eligible.map(r=><option key={r.key} value={r.key}>{r.name}</option>)}
          </select>
          <label htmlFor="cloudQuestion">Message to send</label>
          <textarea id="cloudQuestion" value={cloudPrompt} maxLength={64000} rows={6} onChange={e=>updateCloud(e.target.value)}/>
          <p className="note">This uses your account. Your provider may store the message and charge for overages.</p>
        </div>
        <div className="row actions"><button className="minor ml-auto" onClick={close}>Cancel</button>
          <button className="primary" disabled={!remote||!cloudPrompt.trim()||blocked} onClick={escalate}>Send to cloud</button></div>
      </>}
    </>}
    {panel==='retry'&&<>
      <p className="note">This will replace your unsent text with the earlier prompt and exclude previous messages.</p>
      <div className="row actions"><button className="minor ml-auto" data-focus onClick={close}>Keep draft</button><button className="primary" onClick={()=>retry(retryPrompt,true)}>Replace draft</button></div>
    </>}
    {panel==='license'&&<LicensePanel/>}
    {panel==='backup'&&<HistoryBackup backup={api.backup} legacy={!!v.legacyHistory}/>}
    {panel==='activity'&&inspected&&selectedRun&&<RunDetails turn={inspected} selected={selectedRun} select={setRunId} providers={providers} messages={messages}/>}
    {panel==='search'&&<><label className="row finder"><Search size={16}/><input autoComplete="off" placeholder="Search by chat title" data-focus value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <div className="scroll results">{recent(filter).length?recent(filter):<p className="note">No chats found.</p>}</div></>}
    {panel==='manage'&&editing&&<><p className="note truncate">{editing.title}</p><div className="row actions">
      <button className="row minor" onClick={()=>{open('rename');setFilter(editing.title)}}><PenLine size={15}/>Rename</button>
      <button className="row minor danger" onClick={async()=>{const chats=await api.remove(editing.id);if(chats){changeDraft(blank,editing.id);if(editing.id===v.id)await navigate();else set(await api.open(v.id??undefined))}close()}}><Trash2 size={15}/>Delete</button>
    </div></>}
    {panel==='rename'&&editing&&<form onSubmit={async e=>{e.preventDefault();set({...v,chats:await api.rename(editing.id,filter)});close()}}><label className="row finder"><input aria-label="Chat title" data-focus value={filter} maxLength={100} onChange={e=>setFilter(e.target.value)}/></label><div className="row actions"><button className="primary" disabled={!filter.trim()}>Save</button></div></form>}
    {panel==='models'&&<>
      <div className="row cloudChoice">{privacy}<small>{only?'Turn off to show Codex, Claude Code, Antigravity and Vibe.':'Send goes directly to selected models. Charges may apply. AI replies may be incomplete, wrong or out of date. Verify factual claims independently before use.'}</small></div>
      {v.protectedHistory&&<p className="note">{protection} protects saved conversation text. Exports and clipboard copies are plain text.</p>}
      <label className="row finder"><Search size={16}/><input data-focus placeholder="Find a provider or model" aria-label="Filter models" value={filter} onChange={e=>setFilter(e.target.value)}/>{filter&&<button className="icon" aria-label="Clear filter" onClick={()=>setFilter('')}><X size={14}/></button>}</label>
      <div className="scroll results">
        {!filter&&<FirstModel providers={providers.filter(p=>p.local)} blocked={blocked} select={choose} filter={setFilter} compare={compare}/>}
        {shown.map(p=>{
          const all=allModels(p)
          const models=p.models.filter(m=>!m.direct&&(all||modelMatches(m)))
          return <section key={p.id} className="modelGroup">
            <div className="row modelBrand"><Glyph id={p.id}/><b>{p.name}</b><small>{tools[p.id]}</small>
            <button disabled={p.checking||!p.installed||blocked||occupied(p)} className="row check ml-auto" onClick={()=>probe(p.id)}><RefreshCw size={13} className={p.checking?'spin':''}/>{p.checking?'Checking':p.checked?'Refresh':'Check'}</button></div>
            {p.id!=='unsloth'&&(p.id==='claude'||!p.models.length||p.checking)&&<p className="note">{conn(p)}{!p.checking&&!p.models.length&&hints[p.id]?' '+hints[p.id]:''}</p>}
            {p.id==='unsloth'&&<LocalModels p={p} blocked={blocked} match={f=>all||fileMatches(f)}
              selected={targets.filter(t=>t.id===p.id).map(t=>t.model)} mode={compare?'compare':undefined}
              full={compare&&targets.length>=6} choose={model=>choose({id:p.id,model})}/>} 
            {p.id==='unsloth'&&models.length>0&&<div className="readyLabel">Available in Studio</div>}
            {models.map(m=>{
              const t={id:p.id,model:m.id},on=matches(targets,t)
              return <button className={'row option '+(on?'chosen':'')} aria-pressed={on} key={m.id} disabled={p.checking||(!on&&targets.length>=6&&compare)} onClick={()=>choose(t)} title={m.id}>
                {short(m.name)}{on&&<Check size={17} className="ml-auto"/>}</button>
            })}
          </section>
        })}
        {!shown.length&&<p className="note">No matching model or local file.</p>}
        {filter&&<p className="note">Clear the filter to see every provider.</p>}
      </div>
      <div className="row actions"><button className="row minor" onClick={()=>open('providers')}>Manage providers</button>
        {compare&&<button disabled={!valid||loadingSelected} className="primary ml-auto" onClick={()=>{close();focus()}}>Done ({targets.length}/6)</button>}
      </div></>}
    {panel==='providers'&&<>
      <div className="row cloudChoice">{privacy}<small>{only?'Turn off to show Codex, Claude Code, Antigravity and Vibe.':'Send goes directly to selected models. Charges may apply. AI replies may be incomplete, wrong or out of date. Verify factual claims independently before use.'}</small></div>
      <p className="note">Check each provider through its own app or signed-in agent. No prompts are sent during a check.</p>
      <div className="scroll results">{allowed.map(p=><div key={p.id} className="providerRow">
        <div className="row"><Glyph id={p.id}/><b>{p.name}</b><small>{tools[p.id]}</small>
          <button className="row minor ml-auto" disabled={blocked||p.checking||!p.installed} onClick={()=>probe(p.id)}><RefreshCw size={14} className={p.checking?'spin':''}/>{p.checked?'Refresh':'Check'}</button>
        </div>
        <p className="note">{conn(p)}{!p.models.length&&!p.checking&&!p.local?' '+hints[p.id]:''}</p>
        {(!!p.models.length||!!p.inventory?.length)&&<button className="link" disabled={blocked} onClick={()=>{open('models');setFilter(p.name)}}>{p.inventory?.length?'View local models and files':'Browse models'}</button>}
      </div>)}</div>
      <div className="row actions"><button className="minor" onClick={()=>open('usage')}>Usage & limits</button><button className="primary ml-auto" onClick={refresh} disabled={blocked||allowed.some(p=>p.checking)}>Check all</button></div>
    </>}
    {panel==='usage'&&<>
      {only&&<p className="note">Open Providers and turn off Local only to see subscriptions.</p>}
      <div className="scroll results">{allowed.map(p=><section className="usageItem" key={p.id}>
        <div className="row"><Glyph id={p.id} size={18}/><b>{p.name}</b>
          {p.canRefreshUsage?
            <button disabled={blocked||p.checking||p.refreshingUsage||!p.installed} title={'Refresh '+p.name+' limits'} aria-label={'Refresh '+p.name+' limits'} className="icon ml-auto" onClick={()=>refreshLimits(p)}><RefreshCw size={14} className={p.refreshingUsage?'spin':''}/></button>:
            <button className="link ml-auto" disabled={blocked||p.checking||!p.installed} onClick={()=>probe(p.id)}>{p.local?'Check connection':'Check sign-in'}</button>}
        </div>
        {p.local?<p className="note">{conn(p)}{p.models.length?' · No plan limit':''}</p>:
          <UsageMeters p={p} now={now} empty={p.models.length?'Plan limit not reported':conn(p)}/>}
      </section>)}</div>
      <div className="row actions"><button className="row minor" onClick={()=>open('providers')}>Providers</button>
        {withLimits.length?
          <button className="row primary ml-auto" title={withLimits.map(p=>p.name).join(', ')} onClick={()=>withLimits.forEach(refreshLimits)} disabled={blocked||withLimits.some(p=>p.checking||p.refreshingUsage)}><RefreshCw size={14}/>Refresh limits</button>:
          <button className="row primary ml-auto" onClick={refresh} disabled={blocked||allowed.some(p=>p.checking)}><RefreshCw size={14}/>Check connections</button>}</div>
    </>}
    {panel==='skills'&&<Library copy={api.copy} apply={prefix=>{
      if(prefix.length+text.length>64000){close();warn('Shorten the message to make room for this skill.');return}
      draft(prefix+text);close();warn('');focus()
    }}/>}
  </Overlay>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
