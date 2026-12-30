import {Worker} from 'node:worker_threads'
import {join} from 'node:path'

const workerEntry=typeof __dirname==='string'?join(__dirname,'verify-worker.cjs'):new URL('./verify-worker.mjs',import.meta.url)
const failed=error=>({passed:false,results:[],error})

// Keep the exact code that will run available for inspection in the desktop app.
export function solutionSource(reply){
  if(typeof reply!=='string'||reply.length>64000||reply.includes('\0'))return ''
  const blocks=[]
  let block=null,fenced=false
  for(const raw of reply.split(/\r\n?|\n/)){
    const line=raw.trim()
    if(block){
      if(line===block.marker){
        if(block.js)blocks.push(block.lines.join('\n'))
        block=null
      }else block.lines.push(raw)
    }else{
      const start=/^(```|~~~)(.*)$/.exec(line)
      if(start){
        fenced=true
        block={marker:start[1],js:/^(?:js|javascript|mjs|ecmascript)?$/i.test(start[2].trim()),lines:[]}
      }
    }
  }
  if(!fenced)return reply.trim()
  return !block&&blocks.length===1?blocks[0].trim():''
}

export async function verifySolution(source,testsText){
  const code=solutionSource(source)
  if(!code)return failed('Use plain JavaScript or one complete JavaScript code block, up to 64,000 characters.')
  if(typeof testsText!=='string'||testsText.length>12000||testsText.includes('\0'))
    return failed('Enter JavaScript checks up to 12,000 characters in total.')
  const project=/(?:^|;)\s*import(?:\s|['"{*])/m.test(testsText)
  if(!project&&/\brequire\s*\(/.test(testsText))return failed('Use ES module imports with node:test and node:assert/strict.')
  const tests=project?null:testsText.split(/\r\n?|\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith('//'))
  if(tests&&(!tests.length||tests.length>12||tests.some(line=>line.length>1000)))
    return failed('Enter 1 to 12 boolean expressions, one per line, up to 1,000 characters each.')
  // Only trusted runner code runs in Node. Each model gets a short-lived worker.
  return new Promise(resolve=>{
    let worker,timer,settled=false
    const finish=value=>{
      if(settled)return
      settled=true
      clearTimeout(timer)
      worker?.terminate().catch(()=>{})
      resolve(value)
    }
    const unavailable=()=>finish(failed('The isolated JavaScript runner stopped. Try a smaller solution.'))
    try{
      worker=new Worker(workerEntry,{workerData:{code,tests,project:project?testsText:null},env:{},execArgv:[],
        resourceLimits:{maxOldGenerationSizeMb:64,maxYoungGenerationSizeMb:16,stackSizeMb:4}})
      timer=setTimeout(()=>finish(failed('Verification timed out.')),5000)
      worker.once('error',unavailable)
      worker.once('exit',unavailable)
      worker.once('message',results=>{
        if(typeof results?.error==='string')return finish(failed(results.error))
        if(!Array.isArray(results)||!results.length||results.length>12||
          results.some(r=>typeof r.test!=='string'||typeof r.passed!=='boolean'||typeof r.detail!=='string'))return unavailable()
        if(tests&&(results.length!==tests.length||results.some((r,i)=>r.test!==tests[i])))return unavailable()
        finish({passed:results.every(r=>r.passed===true),results})
      })
    }catch{unavailable()}
  })
}
