import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesSale,alternatives} from './match.mjs';

const home=(code,fields={})=>Object.freeze({code,b:code.split('-')[0],status:'current',
 price:50000000,room:2,area:45,level:2,...fields});
const stock=Object.freeze([
 home('A2-2-L1'),home('A1-3-L2',{level:3}),home('A3-1-L3',{status:'unknown'}),
 home('A1-2-L3',{price:50000001}),home('A1-2-L5',{room:1}),
 home('A1-2-L6',{area:49}),home('A2-3-L4',{price:null}),
 home('A1-4-L3',{status:'reserved'}),home('A2-2-L2',{status:'sold'})
]);
test('gross price boundary is inclusive and excludes undisclosed or unverified prices',()=>{
 assert.ok(matchesSale(stock[0],2,50000000));
 for(const n of [2,3,4,6,7,8])assert.equal(matchesSale(stock[n],2,50000000),false);
 assert.ok(matchesSale(stock[6],2,0));
 assert.ok(!matchesSale(stock[2],0,0));
});
for(const status of ['sold','reserved']){
 const closed=home('A1-2-L1',{status,price:null});
 test(status+': room, indoor area and floor take priority over building',()=>{
  assert.deepEqual(alternatives(closed,stock,0,50000000),[stock[0],stock[1]]);
  assert.deepEqual(alternatives(closed,stock,0,0),[stock[3],stock[0]]);
 });
 test(status+': never fill missing places with out-of-filter or stale results',()=>{
  assert.deepEqual(alternatives(closed,stock,1,50000000),[stock[4]]);
  assert.deepEqual(alternatives(closed,stock,2,49000000),[]);
  assert.deepEqual(alternatives(closed,[...stock.slice(2),home('A2-2-L1',{status:'sold'})],2,50000000),[stock[5]]);
 });
}
test('no recommendations for current or unverified homes',()=>{
 for(const item of [stock[0],stock[2]])assert.deepEqual(alternatives(item,stock,0,0),[]);
});
