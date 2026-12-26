import test from 'node:test';
import assert from 'node:assert/strict';
import {activityWindow} from '../js/admin-activity.js';
const now = new Date(2026,11,26,12);
const attempts = [0,6,7,29,30,-1].map(offset=>({time:new Date(2026,11,26-offset).toISOString()}));
test('reports include today, exclude future attempts and respect calendar boundaries',()=>{
  for(const [range,total] of [[7,2],[30,4],[0,5]]) {
    const {bins,rows}=activityWindow(attempts,range,now);
    assert.equal(rows.length,total);
    assert.equal(bins.reduce((sum,b)=>sum+b.count,0),total);
    assert.ok(bins.length<=7);
  }
});
test('undated rows never generate a trend',()=>{
  assert.equal(activityWindow([{}],7,now).rows.length,0);
  assert.equal(activityWindow([{}],0,now).rows.length,1);
  assert.deepEqual(activityWindow([{}],0,now).bins,[]);
});
