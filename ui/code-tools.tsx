import React,{useState} from 'react'
import {CheckCircle2, CircleX, FileInput, FlaskConical, ThumbsDown, ThumbsUp} from 'lucide-react'
import type {Score} from '../src/routing.mjs'
import './code-tools.css'

type Review={pass:boolean,tests?:string,results?:{test:string,passed:boolean,detail:string}[]}
export type Evidence={task?:string,review?:Review}
type Reply={id:string,provider:string,model:string,stats:Evidence}
type PanelProps={names:(a:Reply)=>string,answers:Reply[],errors?:{id:string,error:string}[],busy:boolean,run:(ids:string[],checks:string)=>Promise<void>}

export function Feedback({reply,rate,verify,disabled}:{reply:Reply,rate:(rating:boolean|null)=>void,verify:()=>void,disabled:boolean}){
  const review=reply.stats.review
  return <div className="outcomes row">
    {review?.results?<button className={'row verdict '+(review.pass?'pass':'fail')} onClick={verify} disabled={disabled}>
      {review.pass?<CheckCircle2 size={14}/>:<CircleX size={14}/>}
      {review.results.filter(r=>r.passed).length}/{review.results.length} checks passed
    </button>:<>
      <button title="Helpful" aria-label="Helpful" disabled={disabled} aria-pressed={review?.pass===true}
        onClick={()=>rate(review?.pass===true?null:true)}><ThumbsUp size={14}/></button>
      <button title="Missed the mark" disabled={disabled} aria-label="Missed the mark" aria-pressed={review?.pass===false}
        onClick={()=>rate(review?.pass===false?null:false)}><ThumbsDown size={14}/></button>
      <span>{review?(review.pass?'Helpful':'Missed')+' · ':''}{reply.stats.task}</span>
    </>}
    {review?.results&&<button disabled={disabled} onClick={()=>rate(null)}>Clear result</button>}
  </div>
}
export function Checks({answers,names,errors,run,busy}:PanelProps){
  const [tests,edit]=useState(answers.find(a=>a.stats.review?.tests)?.stats.review?.tests??'')
  const [selected,pick]=useState(answers.map(a=>a.id))
  const [error,warn]=useState('')
  const [submitted,setSubmitted]=useState(false)
  const [updated,changed]=useState(false)
  function change(t:string){edit(t);changed(true);setSubmitted(false);warn('')}
  return <>
    <div className="scroll results checkBody">
      <p className="note">Select replies with one JavaScript function or module. Each check runs in a fresh QuickJS environment without disk or network access.</p>
      {answers.map(a=>{
        const error=submitted&&errors?.find(e=>e.id===a.id)?.error
        const review=a.stats.review
        return <div key={a.id} className="testRow">
          <label className="row"><input type="checkbox" checked={selected.includes(a.id)} disabled={busy}
            onChange={e=>pick(e.target.checked?[...selected,a.id]:selected.filter(id=>id!==a.id))}/>
            <b className="truncate">{names(a)}</b></label>
          {error?<p role="alert" className="problem">{error} Previous score unchanged.</p>:review?.tests===tests&&review?.results&&!updated&&<div aria-live="polite">
            {review.results.map((r,i)=><div key={i} className={r.passed?'pass':'fail'}><b>{r.passed?'Pass':'Fail'}</b> <code>{r.test}</code>
              {!r.passed&&<small> · {r.detail}</small>}</div>)}
          </div>}
        </div>
      })}
      <div className="row checkLabel"><label htmlFor="cases">JavaScript checks</label>
        <label className="row fileLabel"><FileInput size={14}/>Load checks
          <input type="file" accept=".txt,.js,.mjs" disabled={busy} onChange={async e=>{
            const file=e.target.files?.[0]
            e.target.value=''
            if(!file)return
            if(file.size>48000){warn('Choose a small text file with up to 12 checks.');return}
            try{const t=await file.text();if(t.length>12000)warn('Use up to 12,000 characters.');else change(t)}
            catch{warn('Could not read the file.')}
          }}/></label>
      </div>
      <textarea id="cases" data-focus spellCheck={false} rows={4} maxLength={12000} value={tests} disabled={busy}
        placeholder={'add(2, 3) === 5\nadd(-1, 1) === 0'} onChange={e=>change(e.target.value)}/>
      <p className="note">Enter up to 12 expressions that return true, one per line. Or load synchronous node:test cases using node:assert/strict and one relative import. Each reply must export the names you import. Results replace previous scores for these replies. Checks stay in this chat.</p>
      {error&&<p role="alert" className="problem">{error}</p>}
    </div>
    <div className="row actions"><small>Runs on this computer</small>
      <button className="row primary ml-auto" disabled={!selected.length||!tests.trim()||busy}
        onClick={async()=>{warn('');try{await run(selected,tests);setSubmitted(true);changed(false)}catch(e){warn(String(e).split('Error: ').at(-1)!)}}}>
        <FlaskConical size={16}/>{busy?'Checking…':'Run checks'}</button>
    </div>
  </>
}
export function Memory({scores,label,reset}:{scores:Score[],label:(s:Score)=>string,reset:()=>void}){
  const [ask,confirm]=useState(false)
  return <>
    <div className="scroll results">
      <p className="note">Auto chooses a local model for the task it detects in your prompt. It uses your ratings and JavaScript checks. A reply counts once. Test results replace a rating.</p>
      {!scores.length?<p className="testRow">No results yet. Rate a reply or run checks to start.</p>:
        scores.map(s=><div key={JSON.stringify([s.id,s.model,s.task])} className="testRow">
          <b>{label(s)}</b><div className="row"><span>{s.task}</span><strong>{s.wins} of {s.count} positive</strong></div>
          <small>{s.verified} tested · {s.count-s.verified} rated</small>
        </div>)}
      <p className="note">New models start neutral. To temper small samples, Auto adds one win and one loss when ranking. Ties favor coding models for code tasks, then your selection. Cloud models always require your choice.</p>
    </div>
    {!!scores.length&&<div className="row actions">{ask?<><span>Remove saved ratings and checks from all chats?</span>
      <button className="minor" onClick={()=>confirm(false)}>Cancel</button><button className="minor danger" onClick={reset}>Clear all</button></>:
      <button className="minor" onClick={()=>confirm(true)}>Clear ratings and checks</button>}</div>}
  </>
}
