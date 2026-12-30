export function taskKind(text){
  const q=text.slice(0,2000)
  if(/\b(?:write|add|create|generate|build|design|cover|draft|écris|ajoute)\b.{0,65}\b(?:tests?|fixtures?|specs?|assertions?)\b/i.test(q))return 'Tests'
  if(/\b(?:debug|bug|broken|fix|error|exception|fails?|failing|traceback|crash|repair|corrige|erreur|panne)\b/i.test(q))return 'Debugging'
  if(/\b(?:refactor|refactoring|review|simplify|rewrite|optimize|optimise|clean up|relis|améliore)\b/i.test(q))return 'Review'
  if(/\b(?:explain|understand|describe|compare|why|how does|explique|pourquoi)\b/i.test(q))return 'Explanation'
  if(/\b(?:function|implement|build|write|create|generate|class|script|query|code|component|api|écris|fonction|crée)\b/i.test(q))return 'Coding'
  return 'General'
}
// Rank only runnable local choices. Scoring never triggers I/O or loads a file from disk.
export function routeLocal(providers,scores,text,preferred){
  const task=taskKind(text)
  const rows=[]
  for(const p of providers){
    if(!p.local||p.checking||!['ollama','unsloth','lmstudio'].includes(p.id))continue
    for(const m of p.models){
      if(m.direct&&(p.runtime?.state!=='ready'||p.runtime.modelId!==m.id))continue
      const row=scores.find(s=>s.id===p.id&&s.model===m.id&&s.task===task)
      const n=row?.count??0
      // One prior win and one prior loss temper sparse ratings.
      const estimate=((row?.wins??0)+1)/(n+2)
      const coder=!['Explanation','General'].includes(task)&&/coder|codegemma|code[-_.]|codestral|starcoder|devstral/i.test(m.name)
      const selected=preferred?.id===p.id&&preferred.model===m.id
      const name=m.name
      const reason=n?row.wins+' of '+n+' replies rated helpful or passed checks':
        coder?'Coding model by name. No results yet.':selected?'Your selected local model. No results yet.':'Available locally. No results yet.'
      rows.push({id:p.id,model:m.id,name,task,reason,estimate,coder,selected})
    }
  }
  return rows.sort((a,b)=>b.estimate-a.estimate||Number(b.coder)-Number(a.coder)||Number(b.selected)-Number(a.selected))[0]
}
