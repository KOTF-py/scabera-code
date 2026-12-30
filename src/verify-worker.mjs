import {parentPort,workerData} from 'node:worker_threads'
import {newQuickJSWASMModuleFromVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-cjs-release-sync'

// Entirely guest-side. Examples may print to the console, but output never
// counts as a successful check and no host functions are exposed.
const setup=`(()=>{
  const quiet=()=>{}
  Object.defineProperty(globalThis,'console',{value:Object.freeze({log:quiet,info:quiet,warn:quiet,error:quiet})})
  for(const name of ['JSON','Object','Array','Number','String','Boolean','Math','RegExp','Map','Set','Date']){
    const builtin=globalThis[name]
    if(builtin.prototype) Object.freeze(builtin.prototype)
    Object.defineProperty(globalThis,name,{value:Object.freeze(builtin),writable:false,configurable:false})
  }
})()`

function execute(vm,source,filename,type='global'){
  const result=vm.evalCode(source,filename,{type})
  if(result.error){
    // Do not stringify exceptions or run getters supplied by a solution.
    result.error.dispose()
    return null
  }
  return result.value
}

function load(vm,code){
  const module=/(?:^|;)[ \t]*export\b/m.test(code)
  const solution=execute(vm,code,'solution.js',module?'module':'global')
  if(!solution)return false
  try{
    if(!module)return true
    // Let QuickJS parse real exports, without rewriting the candidate text.
    vm.setProp(vm.global,'__solutionExports',solution)
    const visible=execute(vm,`
      for (const [name,value] of Object.entries(__solutionExports)) {
        const key=name==='default' ? value?.name : name
        if (key && key!=='default') Object.defineProperty(globalThis,key,{value})
      }`,'exports.js')
    if(!visible)return false
    visible.dispose()
    return true
  }finally{solution.dispose()}
}

function isolated(quick,run){
  const vm=quick.newContext()
  const deadline=performance.now()+250
  const expired=()=>performance.now()>=deadline
  try{
    vm.runtime.removeModuleLoader()
    vm.runtime.setMemoryLimit(16*1024*1024)
    vm.runtime.setMaxStackSize(512*1024)
    vm.runtime.setInterruptHandler(expired)
    const initialized=execute(vm,setup,'setup.js')
    if(!initialized)throw Error('Runner setup failed')
    initialized.dispose()
    return run(vm,expired)
  }finally{vm.dispose()}
}

function check(quick,code,test){
  const fail=detail=>({test,passed:false,detail})
  const timeout=()=>fail('Exceeded 250 ms.')
  return isolated(quick,(vm,expired)=>{
    const loaded=load(vm,code)
    if(expired())return timeout()
    if(!loaded)return fail('Solution failed to load. Check syntax, imports and memory use.')
    if(vm.runtime.hasPendingJob())return fail('Use a synchronous function.')
    // The test is a separate evaluation. A candidate cannot return out of a
    // shared wrapper, comment out a check, or substitute its own pass signal.
    const answer=execute(vm,'(\n'+test.replace(/;$/,'')+'\n)','check.js')
    if(!answer)return expired()?timeout():fail('Check threw an error. Check the function name and expression.')
    try{
      if(expired())return timeout()
      if(vm.runtime.hasPendingJob())return fail('Use a synchronous check.')
      if(vm.eq(answer,vm.true))return {test,passed:true,detail:'Passed'}
      if(vm.eq(answer,vm.false))return fail('Returned false.')
      return fail('Expected a boolean. Compare the result to the expected value.')
    }finally{answer.dispose()}
  })
}

// A deliberately small node:test-compatible API, implemented inside QuickJS.
// Only the runner can import the private module that reads the results.
const harness=`
  const tests=[]
  let running=false,invalid=false,failed=false,assertions=0
  function reject(){invalid=true;throw 'Unsupported test'}
  export function test(name,fn){
    if(running||arguments.length!==2||typeof name!=='string'||!name.trim()||name.length>200||
      typeof fn!=='function'||Object.getPrototypeOf(fn)!==Object.getPrototypeOf(test)||tests.length>=12)reject()
    tests.push({name,fn})
  }
  function expect(pass){
    if(!running)reject()
    assertions++
    if(!pass){failed=true;throw 'Assertion failed'}
  }
  function same(a,b){
    if(Object.is(a,b))return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object')return false
    const proto=Object.getPrototypeOf(a)
    if(proto!==Object.getPrototypeOf(b))return false
    if(proto!==Object.prototype&&proto!==null&&proto!==Array.prototype)reject()
    if(Array.isArray(a)!==Array.isArray(b)||(Array.isArray(a)&&a.length!==b.length))return false
    if(Object.getOwnPropertySymbols(a).length||Object.getOwnPropertySymbols(b).length)reject()
    const keys=Object.keys(a)
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
  }
  export function ok(value){if(value&&typeof value.then==='function')reject();expect(!!value)}
  export function equal(a,b){if(arguments.length<2)reject();expect(Object.is(a,b))}
  export function notEqual(a,b){if(arguments.length<2)reject();expect(!Object.is(a,b))}
  export function deepEqual(a,b){if(arguments.length<2)reject();expect(same(a,b))}
  export function fail(){expect(false)}
  export const assert=Object.freeze(Object.assign(ok,{ok,equal,strictEqual:equal,notEqual,
    notStrictEqual:notEqual,deepEqual,deepStrictEqual:deepEqual,fail}))
  export function run(index){
    running=true
    const record=tests[index]
    let detail=''
    if(!invalid&&record){
      const fn=record.fn
      try{
        if(fn()!==undefined)invalid=true
      }catch{detail='Test threw an error.'}
      if(failed)detail='Assertion failed.'
      if(!detail&&!assertions)invalid=true
    }
    if(invalid||!record)return ''
    return JSON.stringify({names:tests.map(t=>t.name),detail})
  }
`

const syntax='Use 1 to 12 named synchronous node:test cases with node:assert/strict and one relative .js or .mjs import.'
function projectCheck(vm,expired,code,project,index){
  const modules=new Map([
    ['runner',harness],
    ['node:test',"export {test,test as default} from 'runner'"],
    ['node:assert/strict',`export {assert as default,assert as strict,ok,equal,equal as strictEqual,notEqual,
      notEqual as notStrictEqual,deepEqual,deepEqual as deepStrictEqual,fail} from 'runner'`],
    ['candidate',code]
  ])
  let local,unsupported=false
  const used=new Set()
  // Resolve only in memory. An import path labels the reply, never a path
  // to be read from disk. The candidate itself has no module dependencies.
  vm.runtime.setModuleLoader(name=>modules.get(name),(base,name)=>{
    if(['entry','node:test','node:assert/strict'].includes(base)&&name==='runner')return name
    if(base==='project'){
      if(name==='node:test'||name==='node:assert/strict'){used.add(name);return name}
      if((!local||local===name)&&/^\.{1,2}\/[\w./-]+\.m?js$/.test(name)){
        local=name
        return 'candidate'
      }
    }
    unsupported=true
    return {error:Error('Unsupported import')}
  })
  const entry=execute(vm,"export {run} from 'runner'",'entry','module')
  if(!entry)throw Error('Runner unavailable')
  const fn=vm.getProp(entry,'run')
  entry.dispose()
  try{
    const suite=execute(vm,project,'project','module')
    if(!suite)return {error:unsupported?syntax:expired()?'Loading the module exceeded 250 ms.':
      'Could not load the test file. Check syntax, supported assertions and matching solution exports.'}
    try{
      const state=vm.getPromiseState(suite)
      if(!state.notAPromise){
        if(state.type==='fulfilled')state.value.dispose()
        if(state.type==='rejected')state.error.dispose()
        return {error:syntax}
      }
    }finally{suite.dispose()}
    if(unsupported||!local||used.size!==2||vm.runtime.hasPendingJob())return {error:syntax}
    vm.runtime.removeModuleLoader()
    const id=vm.newNumber(index)
    const result=vm.callFunction(fn,vm.undefined,id)
    id.dispose()
    try{
      if(expired())return {error:'A project test exceeded 250 ms.'}
      if(result.error||vm.runtime.hasPendingJob()||vm.typeof(result.value)!=='string')return {error:syntax}
      const text=vm.getString(result.value)
      return text?JSON.parse(text):{error:syntax+' Each case needs an assertion.'}
    }finally{result.dispose()}
  }finally{fn.dispose()}
}

function projectSuite(quick,code,project){
  let names
  const results=[]
  for(let i=0;i<(names?.length??1);i++){
    const row=isolated(quick,(vm,expired)=>projectCheck(vm,expired,code,project,i))
    if(row.error)return row
    names??=row.names
    if(!names.length||names.length>12||JSON.stringify(names)!==JSON.stringify(row.names))
      return {error:'Use the same test names and order on each run.'}
    results.push({test:names[i],passed:row.detail==='',detail:row.detail||'Passed'})
  }
  return results
}

async function run(){
  const quick=await newQuickJSWASMModuleFromVariant(variant)
  const {code,tests,project}=workerData
  parentPort.postMessage(project?projectSuite(quick,code,project):tests.map(test=>check(quick,code,test)))
}
run().catch(()=>parentPort.postMessage(null))
