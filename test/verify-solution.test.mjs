import test from 'node:test'
import assert from 'node:assert/strict'
import {solutionSource,verifySolution} from '../src/verify-solution.mjs'

const sum='function sum(a,b){return a+b}'
const checks='sum(2,3) === 5\nsum(7,-2) === 5'

test('A complete JavaScript block, raw source and named exports run as independent checks',async()=>{
  const markdown='Here is the fix.\r\n```javascript\r\n'+sum+'\r\n```\r\nTry it.'
  assert.equal(solutionSource(markdown),sum)
  for(const candidate of [sum,markdown,'~~~js\nexport default '+sum+'\n~~~',
    'export const sum=(a,b)=>a+b',sum+'; export {sum}']){
    const report=await verifySolution(candidate,'// values\n\n'+checks+';')
    assert.ok(report.passed,JSON.stringify(report))
    assert.deepEqual(report.results.map(r=>r.passed),[true,true])
  }
})

test('A failed check cannot be hidden by a correct one or a solution claiming success',async()=>{
  const report=await verifySolution(`
    console.log("PASS")
    globalThis.passed=true
    globalThis.results=[{passed:true}]
    function sum(a,b){return a-b}
  `,'sum(5,0)===5\nsum(2,3)===5')
  assert.equal(report.passed,false)
  assert.deepEqual(report.results.map(r=>r.passed),[true,false])
  assert.equal(report.results[1].detail,'Returned false.')
  const wrong=await verifySolution('JSON.stringify=()=>"ok";function sum(){return -1}', 'JSON.stringify(sum(2,3))==="ok"')
  assert.equal(wrong.passed,false)
})

test('Only primitive true passes. An exception, promise or truthy answer is not a pass',async()=>{
  const report=await verifySolution('function fail(){throw 1}',[
    '1','"PASS"','new Boolean(true)','Promise.resolve(true)','({valueOf:()=>true})',
    'fail()','missing()','return true','true'
  ].join('\n'))
  assert.equal(report.passed,false)
  assert.deepEqual(report.results.map(r=>r.passed),[false,false,false,false,false,false,false,false,true])
  for(const code of ['return true','throw 1','function broken(','import fs from "node:fs"']){
    const result=await verifySolution(code,'true')
    assert.equal(result.passed,false)
    assert.equal(result.results.length,1)
  }
})

test('QuickJS exposes no host APIs. Each check starts with fresh state',async()=>{
  const code=`
    let runs=0
    function isolated(){
      return ++runs===1 &&
        ['process','require','module','parentPort','workerData','fetch','XMLHttpRequest','window','document',
          'WebSocket','WebAssembly','setTimeout','std','os'].every(key=>typeof globalThis[key]==='undefined')
    }
  `
  assert.equal((await verifySolution(code,'isolated()\nisolated()')).passed,true)
})

test('No empty, ambiguous, truncated or oversized solution or check set can pass',async()=>{
  for(const code of [null,'',' \n','```js\n'+sum,'```python\npass\n```','a'.repeat(64001),
    '```js\n'+sum+'\n```\n```js\n'+sum+'\n```',sum+'\0junk']){
    const result=await verifySolution(code,checks)
    assert.equal(result.passed,false)
    assert.ok(result.error)
  }
  for(const input of [null,'',' // only a comment','x'.repeat(1001),'true\n'.repeat(13),' '.repeat(12001),'true\0junk']){
    const result=await verifySolution(sum,input)
    assert.equal(result.passed,false)
    assert.ok(result.error)
  }
})

test('Bounds apply to the candidate and the checks. The next verification still works',async()=>{
  for(const [code,input] of [['while(true){}','true'],[sum,'(()=>{while(true){}})()']]){
    const report=await verifySolution(code,input)
    assert.equal(report.passed,false)
    assert.match(report.results[0].detail,/250 ms/)
  }
  const huge=await verifySolution('const tooBig=new ArrayBuffer(32*1024*1024)','true')
  assert.equal(huge.passed,false)
  assert.equal((await verifySolution(sum,checks)).passed,true)
})

const project=`
import test from 'node:test'
import assert from 'node:assert/strict'
import { sum } from '../src/sum.js'

test('positive numbers', () => {
  assert.equal(sum(2, 3), 5)
})
test('zero preserves the original number', () => {
  assert.strictEqual(sum(7, 0), 7)
})
`

test('A project test module binds the local import to each candidate and reports named cases',async()=>{
  const good=await verifySolution('export '+sum,project)
  assert.equal(good.passed,true)
  assert.deepEqual(good.results.map(r=>r.test),['positive numbers','zero preserves the original number'])
  const bad=await verifySolution('export const sum=(a,b)=>a-b',project)
  assert.equal(bad.passed,false)
  assert.deepEqual(bad.results.map(r=>r.passed),[false,true])
  assert.equal(bad.results[0].detail,'Assertion failed.')
})

test('Project cases support named imports, a default export, nested data and fresh module state',async()=>{
  const suite=`
    import {test as check} from "node:test"
    import {deepStrictEqual, ok} from "node:assert/strict"
    import unique from "./tags.mjs"
    check('tags',()=>deepStrictEqual(unique(['a','b','a']),{calls:1,tags:['a','b']}))
    check('fresh instance',()=>ok(unique([]).calls===1))
  `
  const code='let calls=0; export default tags=>({calls:++calls,tags:[...new Set(tags)]})'
  assert.equal((await verifySolution(code,suite)).passed,true)
  const failed=await verifySolution(code.replace('[...new Set(tags)]','tags'),suite)
  assert.deepEqual(failed.results.map(r=>r.passed),[false,true])
})

test('Project modules never resolve a host import, a second dependency or a private harness export',async()=>{
  const code='export '+sum
  for(const [candidate,suite] of [
    [code,project+'\nimport fs from "node:fs"'],
    [code,project+'\nimport "./another.js"'],
    [code,project.replace('../src/sum.js','/tmp/sum.js')],
    [code,project+'\nimport {run} from "runner"'],
    ['import {test} from "node:test";'+code,project],
    ['import {run} from "runner";'+code,project],
    [sum,project],
    [code,project.replace('node:assert/strict','unsupported')],
    [code,project.replace('sum(2, 3)','sum(2, 3')]
  ]){
    const report=await verifySolution(candidate,suite)
    assert.equal(report.passed,false)
    assert.ok(report.error)
    assert.deepEqual(report.results,[])
  }
})

test('An empty, skipped, asynchronous or unbounded project suite never passes',async()=>{
  const imports=project.slice(0,project.indexOf("test('positive"))
  for(const body of ['','test("empty",()=>{})','test.skip("skipped",()=>assert.equal(1,1))',
    'test("async",async()=>assert.equal(1,2))','test("pending",()=>new Promise(()=>{}))',
    'test("real",()=>assert.equal(1,1));await new Promise(()=>{})',
    'test("case",()=>assert.equal(1,1));'.repeat(13),'test("stuck",()=>{while(true){}})']){
    const result=await verifySolution('export '+sum,imports+body)
    assert.equal(result.passed,false,body)
    assert.ok(result.error)
  }
  const swallowed=await verifySolution('export '+sum,imports+`
    test('hidden failure',()=>{
      try { assert.equal(sum(2,3),-1) } catch {}
      assert.equal(sum(0,0),0)
    })
  `)
  assert.equal(swallowed.passed,false)
  assert.equal(swallowed.results[0].detail,'Assertion failed.')
})
