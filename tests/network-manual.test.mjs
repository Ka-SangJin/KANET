import test from 'node:test';
import assert from 'node:assert/strict';

import {
  NETWORK_COMMANDS,
  MANUAL_CATEGORIES,
  searchCommands,
  createManualStore
} from '../src/network-manual.mjs';

function storage() {
  const data=new Map();

  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value)
  };
}

test('36 command definitions',()=>{
  assert.equal(NETWORK_COMMANDS.length,36);
});

test('Unique command IDs',()=>{
  assert.equal(
    new Set(NETWORK_COMMANDS.map(c=>c.id)).size,
    NETWORK_COMMANDS.length
  );
});

test('Complete command information',()=>{
  for(const c of NETWORK_COMMANDS) {
    assert.ok(c.command);
    assert.ok(c.abbreviation);
    assert.ok(c.mode);
    assert.ok(c.description);
    assert.ok(c.example);
    assert.ok(MANUAL_CATEGORIES[c.category]);
  }
});

test('Search by command',()=>{
  assert.ok(searchCommands('no shutdown')
    .some(c=>c.command==='no shutdown'));
});

test('Search by abbreviation',()=>{
  assert.ok(searchCommands('conf t')
    .some(c=>c.command==='configure terminal'));
});

test('Korean description search',()=>{
  assert.ok(searchCommands('정적 경로')
    .some(c=>c.command==='ip route'));
});

test('Case insensitive search',()=>{
  assert.deepEqual(
    searchCommands('PING'),
    searchCommands('ping')
  );
});

test('Category filtering',()=>{
  const items=searchCommands('','routing');
  assert.ok(items.length>0);
  assert.ok(items.every(c=>c.category==='routing'));
});

test('Combined search and category',()=>{
  assert.ok(searchCommands('shutdown','interface')
    .some(c=>c.command==='no shutdown'));
});

test('Empty results',()=>{
  assert.equal(searchCommands('invalid-xyz').length,0);
});

test('Favorites toggle',()=>{
  const store=createManualStore(storage());
  const id=NETWORK_COMMANDS[0].id;

  assert.equal(store.toggle(id),true);
  assert.equal(store.has(id),true);
  assert.equal(store.toggle(id),false);
  assert.equal(store.has(id),false);
});

test('Favorites persist',()=>{
  const disk=storage();
  const id=NETWORK_COMMANDS[0].id;

  createManualStore(disk).toggle(id);

  assert.equal(createManualStore(disk).has(id),true);
});

test('Unknown favorite rejected',()=>{
  const store=createManualStore(storage());

  assert.equal(store.toggle('unknown'),false);
  assert.equal(store.getFavorites().length,0);
});

test('Invalid saved data handled',()=>{
  const store=createManualStore({
    getItem:()=>'{invalid',
    setItem(){}
  });

  assert.deepEqual(store.getFavorites(),[]);
});