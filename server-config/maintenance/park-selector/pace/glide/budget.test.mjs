import {test} from 'node:test';
import assert from 'node:assert/strict';
import {motionBudget} from './budget.mjs';

test('one slow frame does not lower a fast orbit',()=>{
 const budget=motionBudget();
 for(const t of [0,16,32,93,110,126,142,158,174,190,206]){
  assert.equal(budget(true,t,false),425000);
 }
});

test('a sustained slow orbit downshifts once and restores full detail on release',()=>{
 const budget=motionBudget();
 for(const t of [0,34,68,84,100,134])assert.equal(budget(true,t,false),425000);
 for(const t of [168,184,200,216,232,248,264,280])assert.equal(budget(true,t,false),318000);
 assert.equal(budget(false,300,false),2160000);
 assert.equal(budget(true,301,false),425000);
});

test('separate drags and low memory budgets stay independent',()=>{
 const budget=motionBudget();
 for(const t of [0,41,82,123,164,350,391,432,473]){
  assert.equal(budget(true,t,false),425000);
 }
 assert.equal(budget(false,480,true),1350000);
 assert.equal(budget(true,500,true),318000);
});

test('iPad tracks CSS dimensions within a bounded motion budget',()=>{
 const budget=motionBudget();
 for(let i=0;i<12;i++)assert.equal(budget(true,i*46,false,768*912),768*912);
 assert.equal(budget(true,600,false,1024*1200),850000);
 assert.equal(budget(true,632,true,768*912),318000);
 assert.equal(budget(false,700,false,768*912),2160000);
});
