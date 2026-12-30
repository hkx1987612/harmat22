const test=require('node:test');
const assert=require('node:assert/strict');
const hit=require('./touch.cjs');
const a={code:'A1-1-L1',level:1},b={code:'A1-1-L2',level:1};
const e={pointerType:'touch',clientX:130,clientY:100,width:12};
const edge={floor:1,covered:true,unit:null};
const run=(list,over={})=>hit({...edge,...over},e,()=>list.shift()||{}).unit;
test('exact picks, public landings, filtered units and other buildings are final',()=>{
 for(const mask of [{unit:a},{common:true},{blocked:true},{covered:false},{floor:null}]){
  const first={...edge,...mask};
  assert.equal(hit(first,e,()=>assert.fail()),first);
 }
 assert.equal(hit(edge,{...e,pointerType:'mouse'},()=>assert.fail()),edge);
});
test('agreed balcony edge on current level; no one-ray guesses',()=>{
 assert.equal(run([{unit:a},{unit:a}]),a);
 assert.equal(run([{unit:a}]),null);
 assert.equal(run([{unit:a},{unit:a}],{floor:0}),null);
 assert.equal(run([{unit:a},{unit:a}],{surface:b}),null);
});
test('never jump across neighbouring, shared or excluded space',()=>{
 for(const rival of [{unit:b},{unit:{...a,level:2}},{common:true},{blocked:true}]){
  assert.equal(run([{unit:a},{unit:a},{},rival]),null);
 }
});
