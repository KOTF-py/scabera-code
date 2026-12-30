import {verifySolution} from './verify-solution.mjs'

// A reply contributes at most one result. Removing the chat removes its evidence.
export function memoryStore(db){
  const outcomes=db.prepare("SELECT id,provider,model,sc_read(stats) stats FROM messages WHERE role='assistant' AND state='done' AND stats IS NOT NULL")
  const update=db.prepare("UPDATE messages SET stats=sc_pack(?) WHERE id=? AND thread=? AND role='assistant' AND state='done'")
  let cached
  function scores(){
    if(cached)return cached
    const map=new Map()
    for(const row of outcomes.iterate()){
      const {task,review}=JSON.parse(row.stats)
      if(!task||!review||typeof review.pass!=='boolean')continue
      const id=row.provider,model=row.model,key=JSON.stringify([id,model,task])
      const rec=map.get(key)??{id,model,task,wins:0,count:0,verified:0}
      rec.count++
      rec.wins+=Number(review.pass)
      if(review.tests)rec.verified++
      map.set(key,rec)
    }
    cached=[...map.values()]
    return cached
  }
  function save(thread,entries){
    db.exec('BEGIN IMMEDIATE')
    try{
      for(const row of entries){
        if(update.run(JSON.stringify(row.stats),row.id,thread).changes!==1)throw Error('Reply no longer available.')
      }
      db.exec('COMMIT')
      cached=undefined
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function reset(){
    db.exec('BEGIN IMMEDIATE')
    try{
      const clear=db.prepare("UPDATE messages SET stats=sc_pack(?) WHERE id=?")
      for(const row of outcomes.all()){
        const stats=JSON.parse(row.stats)
        if(!stats.review)continue
        delete stats.review
        clear.run(JSON.stringify(stats),row.id)
      }
      db.exec('COMMIT')
      cached=undefined
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  return {save,scores,reset,invalidate(){cached=undefined}}
}
export function codeTools(history,verify=verifySolution){
  let verifying=false
  const idle=()=>{if(verifying)throw Error('Wait for the current checks to finish.')}
  function completed(thread,mid){
    if(typeof thread!=='string'||typeof mid!=='string')throw Error('Select a reply.')
    const row=history.get(thread).find(m=>m.id===mid&&m.role==='assistant'&&m.state==='done')
    if(!row||!row.stats?.task)throw Error('Choose a completed reply from this version of Code.')
    return row
  }
  function rateReply(thread,mid,rating){
    idle()
    if(![true,false,null].includes(rating))throw Error('Choose a rating.')
    const row=completed(thread,mid)
    if(rating===null)delete row.stats.review
    else row.stats.review={pass:rating}
    history.memory.save(thread,[row])
  }
  async function checkSolutions(thread,ids,tests){
    idle()
    if(!Array.isArray(ids)||ids.length<1||ids.length>6||new Set(ids).size!==ids.length||
      typeof tests!=='string'||!tests.trim()||tests.length>12000)throw Error('Choose up to six replies and enter JavaScript checks.')
    const rows=ids.map(id=>completed(thread,id))
    verifying=true
    try{
      const errors=[]
      for(const row of rows){
        const result=await verify(row.text,tests)
        if(!result.results.length){errors.push({id:row.id,error:result.error||'No checks ran.'});continue}
        row.stats.review={pass:result.passed,tests,results:result.results}
      }
      const checked=rows.filter(row=>!errors.some(e=>e.id===row.id))
      if(checked.length)history.memory.save(thread,checked)
      return errors
    }finally{verifying=false}
  }
  return {checkSolutions,rateReply,resetScores(){idle();history.memory.reset()}}
}
export function reviewHandler(history,desk){
  const tools=codeTools(history)
  return name=>async(thread,...args)=>{
    if(desk.view().busy)throw Error('Wait until the model has finished.')
    const errors=await tools[name](thread,...args)
    return {...desk.view(thread),checkErrors:errors}
  }
}
