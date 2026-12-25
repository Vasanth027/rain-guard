import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate} from './rain.mjs'
const now = 1700000000
const h = {time:[now-900,now+2700,now+6300,now+9900], precipitation_probability:[99,70,50,99],wind_gusts_10m:[0,39,20,0],temperature_2m:[0,29,33,0]}
test('two upcoming hours and inclusive threshold',()=> {
  const {lines,next}=evaluate(h,now)
  assert.equal(lines.length,1)
  assert.match(lines[0],/70%/)
  assert.deepEqual(evaluate(h,now+900,next).lines,[])
  assert.equal(evaluate(h,now,{precipitation_probability:now-7200}).lines.length,1)
})
test('independent alerts',()=>assert.equal(evaluate({...h,temperature_2m:[0,41,30],wind_gusts_10m:[0,40,20]},now).lines.length,3))
test('stale or missing data',()=>{
  assert.throws(()=>evaluate(h,now+10000))
  assert.throws(()=>evaluate({...h,temperature_2m:[]},now))
})
