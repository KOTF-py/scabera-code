import {memoryStore} from './model-memory.mjs'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {writeBackup,editionName} from './backup.mjs'
export function openHistory(path,{codec,importRows}={}){
  const db=new DatabaseSync(path,{allowExtension:false})
  const identity=x=>x
  db.function('sc_pack',{directOnly:true},codec?.pack??identity)
  db.function('sc_read',{directOnly:true},codec?.read??identity)
  try{
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2000; PRAGMA temp_store=MEMORY; BEGIN IMMEDIATE')
    const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()
    const fresh=!tables.length
    if(codec){
      if(fresh){
        db.exec('CREATE TABLE protected_profile(edition TEXT NOT NULL, marker TEXT NOT NULL)')
        db.prepare('INSERT INTO protected_profile VALUES(?,sc_pack(?))').run(editionName,'scabera-v1')
      }
      const header=db.prepare('SELECT edition,sc_read(marker) marker FROM protected_profile').get()
      if(header?.marker!=='scabera-v1'||header.edition!==editionName)throw Error('Incorrect protected profile')
    }else if(tables.some(t=>t.name==='protected_profile'))throw Error('Protected profile requires OS storage.')
    db.exec("CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY,title TEXT,changed INTEGER);"+
      "CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,thread TEXT REFERENCES chats(id) ON DELETE CASCADE,role TEXT,provider TEXT,model TEXT,text TEXT,state TEXT,error TEXT,stats TEXT);"+
      "CREATE INDEX IF NOT EXISTS byThread ON messages(thread)")
    if(fresh&&importRows)importRows(db)
    for(const row of db.prepare("SELECT id,sc_read(stats) stats FROM messages WHERE state='pending'").all()){
      const stats=JSON.parse(row.stats||'{}')
      stats.trace=[...(stats.trace||[]),{state:'interrupted',at:Date.now()}]
      db.prepare("UPDATE messages SET state='stopped',error=sc_pack('Interrupted when the app closed.'),stats=sc_pack(?) WHERE id=?").run(JSON.stringify(stats),row.id)
    }
    db.exec('COMMIT')
  }catch(e){db.close();throw e}
  const run=(s,...args)=>db.prepare(s).run(...args)
  const get=id=>db.prepare("SELECT id,role,provider,model,sc_read(text) text,state,sc_read(error) error,sc_read(stats) stats FROM messages WHERE thread=? ORDER BY rowid").all(id).map(m=>({...m,stats:JSON.parse(m.stats||'{}')}))
  const list=()=>db.prepare('SELECT id,sc_read(title) title,changed FROM chats ORDER BY changed DESC,rowid DESC').all()
  function begin(id,text,targets){
    db.exec('BEGIN IMMEDIATE')
    try{
      if(!id){id=randomUUID();run('INSERT INTO chats VALUES(?,sc_pack(?),?)',id,text.trim().replace(/\s+/g,' ').slice(0,70),Date.now())}
      else if(!run('UPDATE chats SET changed=? WHERE id=?',Date.now(),id).changes)throw Error('This chat is unavailable.')
      const add=(role,p,m,t,state,stats=null)=>{
        const mid=randomUUID()
        run('INSERT INTO messages VALUES(?,?,?,?,?,sc_pack(?),?,NULL,sc_pack(?))',mid,id,role,p,m,t,state,stats?JSON.stringify(stats):null)
        return mid
      }
      add('user',null,null,text,'done')
      const pending=targets.map(t=>({...t,mid:add('assistant',t.id,t.model,'','pending',t.stats)}))
      db.exec('COMMIT')
      return {id,pending}
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  const memory=memoryStore(db)
  return {get,list,begin,memory,protectedHistory:!!codec,
    backup:(profile,folder)=>{
      if(!codec)throw Error('Protected history is required.')
      return writeBackup(db,profile,folder)
    },
    save:(mid,text,state,error=null,stats={})=>run('UPDATE messages SET text=sc_pack(?),state=?,error=sc_pack(?),stats=sc_pack(?) WHERE id=?',text,state,error,JSON.stringify(stats),mid),
    remove:id=>{run('DELETE FROM chats WHERE id=?',id);memory.invalidate()},
    rename:(id,title)=>run('UPDATE chats SET title=sc_pack(?) WHERE id=?',title,id),
    close:()=>{db.close();codec?.close()}}
}
// Only completed question/answer pairs can enter a follow-up. Persisted IDs
// describe the actual branch without storing another copy of the message text.
export function context(rows,replyTo){
  const turns=[]
  for(const row of rows){
    if(row.role==='user')turns.push({prompt:row,answers:[]})
    else if(row.role==='assistant'&&row.state==='done')turns.at(-1)?.answers.push(row)
  }
  const explicit=replyTo!==undefined
  const index=turns.findLastIndex(t=>explicit?t.answers.some(a=>a.id===replyTo):t.answers.length)
  if(index<0){
    if(explicit)throw Error('Choose a completed response from this chat.')
    return []
  }
  const {prompt,answers}=turns[index]
  if(!explicit&&answers.length>1)throw Error('Choose a response to continue from, or turn off history.')
  const answer=explicit?answers.find(a=>a.id===replyTo):answers[0]
  const ids=answer.stats.contextIds
  const branch=[]
  if(Array.isArray(ids)){
    const included=new Set(ids)
    for(const row of rows){
      if(row===prompt)break
      if(included.has(row.id)&&row.state==='done')branch.push(row)
    }
  }else{
    // Older chats stored a count. Stop at a comparison whose choice is unknown.
    for(let i=index-1;i>=0&&branch.length<14;i--){
      if(turns[i+1].answers[0]?.stats.contextCount===0)break
      const prior=turns[i]
      if(prior.answers.length!==1)break
      branch.unshift(prior.prompt,prior.answers[0])
    }
  }
  branch.push(prompt,answer)
  let total=0,start=branch.length
  while(start>=2&&branch.length-start<16){
    const q=branch[start-2],a=branch[start-1]
    if(q.role!=='user'||a.role!=='assistant')break
    total+=q.text.length+a.text.length
    if(total>24000)break
    start-=2
  }
  if(explicit&&start===branch.length)throw Error('This response and prompt exceed the 24,000 character history limit. Paste a shorter excerpt instead.')
  return branch.slice(start)
}
