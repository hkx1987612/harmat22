import {test} from 'node:test';
import assert from 'node:assert/strict';
import {labelOffset} from './marker.mjs';

test('clear both phone rails without moving the actual hit point',()=>{
 const rails=[{left:7,right:47,top:117,bottom:342},{left:343,right:387,top:130,bottom:390}];
 assert.deepEqual(labelOffset(61,205,393,588,rails),{dx:28,dy:-38});
 assert.deepEqual(labelOffset(321,205,393,588,rails),{dx:-20,dy:-38});
 assert.equal(labelOffset(40,205,393,588,rails),null);
 assert.equal(labelOffset(360,205,393,588,rails),null);
});

test('place below a top bar but never under an apartment card',()=>{
 const header={top:0,left:0,right:375,bottom:86};
 const card={top:335,left:10,right:365,bottom:485};
 assert.equal(labelOffset(134,117,375,500,[header,card]).dy,38);
 assert.equal(labelOffset(134,319,375,500,[header,card]).dy,-38);
 assert.equal(labelOffset(134,371,375,500,[header,card]),null);
 assert.equal(labelOffset(134,117,375,500,[header,{...card,top:138}]),null);
});

test('a zoomed or clipped point never creates a detached leader',()=>{
 for(const [x,y] of [[-1,200],[900,200],[380,329],[18,1]]){
  assert.equal(labelOffset(x,y,768,328,[]),null);
 }
 assert.equal(labelOffset(65,200,768,328,[]).dy,-50);
});
