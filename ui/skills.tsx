import React,{useState} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,Search,Check,Copy} from 'lucide-react'
import skills from '../skills/catalog.json'
import './skills.css'

export const guideCount=skills.length
export function Library({apply,copy}:{apply:(text:string)=>void,copy:(s:string)=>Promise<void>}){
  const [query,search]=useState(''), [category,choose]=useState('All')
  const [skill,inspect]=useState<typeof skills[number]>()
  const [copied,result]=useState('')
  const found=skills.filter(s=>(category==='All'||s.category===category)&&
    (s.title+' '+s.description+' '+s.author+' '+s.id).toLowerCase().includes(query.trim().toLowerCase()))
  if(skill)return <section className="guideDetail">
    <button autoFocus className="row link" onClick={()=>inspect(undefined)}><ArrowLeft size={15}/>All skills</button>
    <div className="scroll guideText" tabIndex={0} role="region" aria-label={skill.title}>
      <h3>{skill.title}</h3>
      <p>{skill.description}</p>
      <div className="guideBody">{skill.instructions}</div>
      <p className="note">You can edit these instructions before sending. Skills can read only what you share in the conversation.</p>
    </div>
    <div className="row guideCredit">
      <span>{skill.author} · {skill.license}</span>
      <button className="row link" aria-live="polite" title={skill.source} onClick={async()=>{
        try{await copy(skill.source);result('Copied')}catch{result('Copy failed')}
      }}>{copied==='Copied'?<Check size={14}/>:<Copy size={14}/>}{copied||'Copy source URL'}</button>
      <button className="primary row" onClick={()=>apply(skill.title+'\n'+skill.instructions+'\n\n')}>Add to prompt <ArrowRight size={16}/></button>
    </div>
  </section>
  return <section className="guideList">
    <label className="row guideSearch"><Search size={16}/><input aria-label="Search skills" data-focus autoFocus placeholder="Search skills" value={query} onChange={e=>search(e.target.value)}/></label>
    <div className="guideTabs row">{['All',...new Set(skills.map(s=>s.category))].map(c=><button key={c} aria-pressed={category===c} onClick={()=>choose(c)}>{c}</button>)}</div>
    <div className="scroll guideResults">{found.map(s=>
      <button className="row" key={s.id} onClick={()=>{result('');inspect(s)}}><BookOpen size={16}/><span><b>{s.title}</b><small>{s.description}</small></span><ArrowRight size={16}/></button>)}
      {!found.length&&<p>No skills match this search. Try another task or category.</p>}
    </div>
  </section>
}
