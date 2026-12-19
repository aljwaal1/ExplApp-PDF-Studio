const {test}=require('node:test');
const assert=require('node:assert/strict');
const {editOrder}=require('./modules/pdf-merge-order.js');
test('moves or removes a file in the planned output without mutating inputs',()=>{
 const files=['first','second','third'];
 assert.deepEqual(editOrder(files,2,'earlier'),['first','third','second']);
 assert.deepEqual(editOrder(files,0,'later'),['second','first','third']);
 assert.deepEqual(editOrder(files,1,'remove'),['first','third']);
 assert.deepEqual(editOrder(files,0,'earlier'),files);
 assert.deepEqual(editOrder(files,-1,'remove'),files);
 assert.deepEqual(files,['first','second','third']);
});
