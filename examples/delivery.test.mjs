import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {delivery} from './delivery.mjs';

function setup() {
  const db = new DatabaseSync(':memory:');
  const spec = readFileSync(new URL('../SPEC.md', import.meta.url),'utf8');
  db.exec(spec.match(/CREATE TABLE checklist[\s\S]*?\n\);/)[0]);
  for (const statement of spec.match(/ALTER TABLE checklist[^;]+;/g)) db.exec(statement);
  db.exec("INSERT INTO checklist(body,is_fixed,created_at,updated_at) VALUES('test',0,0,0)");
  const events = [];
  const handlers = {message:()=>events.push('message'),call:()=>events.push('call')};
  return {db,api:delivery(db),events,handlers};
}

for (const mode of ['message','call','alarm']) test(mode+' fires once even with concurrent ticks', async()=>{
  const {api,events,handlers}=setup();
  api.schedule(1,100,mode,0);
  await api.tick(handlers,99);
  assert.deepEqual(events,[]);
  await Promise.all([api.tick(handlers,100),api.tick(handlers,100)]);
  assert.deepEqual(events,[mode==='alarm'?'message':mode]);
});

test('only current alarm can acknowledge, confirmed alarm suppresses server delivery',async()=>{
  const {api,handlers,events}=setup();
  api.schedule(1,100,'alarm',0);
  const [old]=api.feed(1);
  api.schedule(1,100,'alarm',2);
  assert.equal(api.acknowledge(old,3),false);
  const [current]=api.feed(4);
  assert.equal(api.acknowledge(current,5),true);
  assert.equal(api.acknowledge(current,6),true);
  await api.tick(handlers,100);
  assert.deepEqual(events,[]);
});

test('completed items are excluded',async()=>{
  const {api,db,events,handlers}=setup();
  const row=api.schedule(1,100,'alarm',0);
  db.exec('UPDATE checklist SET done=1');
  assert.deepEqual(api.feed(1),[]);
  assert.equal(api.acknowledge(row,2),false);
  await api.tick(handlers,101);
  assert.deepEqual(events,[]);
});

test('failed call retries with the same key',async()=>{
  const {api}=setup();
  api.schedule(1,100,'call',0);
  const keys=[];
  const call=(_,key)=>{keys.push(key); if(keys.length===1) throw Error('offline')};
  assert.equal((await api.tick({call},100))[0].status,'rejected');
  await api.tick({call},101);
  assert.deepEqual(keys,['1/100/1','1/100/1']);
});
