import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.textContent = '';
    this.disabled = false;
    this.hidden = false;
    this.style = {};
    this.value = '';
    this.listeners = {};
    this.classList = {
      toggle() {}
    };
  }

  append(...x) {
    this.children.push(...x);
  }

  prepend(...x) {
    this.children.unshift(...x);
  }

  replaceChildren(...x) {
    this.children = x;
  }

  setAttribute() {}

  addEventListener(n, fn) {
    this.listeners[n] = fn;
  }

  focus() {}

  showModal() {}

  close() {}
}
test('standalone UI mission navigation and command submission',()=>{
 const html=readFileSync(new URL('../dist/KANET.html',import.meta.url),'utf8');
 const script=html.split('<script type="module">')[1].split('</script>')[0];
 const ids={};for(const m of html.matchAll(/id="([^"]+)"/g)) ids[m[1]]=new Element(m[1]);
 const store={};
 const document = {
  body: new Element('body'),

  getElementById: id => ids[id],

  createElement: t => new Element(t),

  createElementNS: (ns, t) => new Element(t)
};
 const ctx = {
  document,

  window: {
    location: {
      search: ''
    }
  },

  URLSearchParams,

  console,

  localStorage: {
    getItem: k => store[k] || null,

    setItem: (k, v) => {
      store[k] = v;
    },

    removeItem: k => {
      delete store[k];
    }
  }
};
 vm.createContext(ctx);vm.runInContext(script,ctx);
 assert.equal(ids['mission-title'].textContent,'영업부 연결 복구');
 const cmd=(s)=>{ids.command.value=s;ids['command-form'].listeners.submit({preventDefault(){}})};
 for(const c of ['en','conf t','int g0/0','no shut','end','copy r s'])cmd(c);
 ids['test-btn'].onclick();assert.match(ids['path-result'].textContent,/PING 성공/);
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'150 XP');
 ids['mission-list'].children[1].onclick();
 for(const c of ['en','conf t','int g0/1','ip address 192.168.40.1 255.255.255.0','end','copy r s'])cmd(c);
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'400 XP');
 ids['mission-list'].children[2].onclick();
 for(const c of ['en','conf t','ip route 192.168.60.0 255.255.255.0 10.0.0.2','end','copy r s'])cmd(c);
 ids['router-tabs'].children[1].onclick();
 for(const c of ['en','conf t','ip route 192.168.50.0 255.255.255.0 10.0.0.1','end','copy r s'])cmd(c);
 ids['test-btn'].onclick();assert.match(ids['path-result'].textContent,/PING 성공/);
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'800 XP');
 assert.equal(JSON.parse(store['router-academy-practice-v1']).completed.length,3);
 ids['mission-list'].children[3].onclick();
 for(const c of ['en','conf t','ip route 0.0.0.0 0.0.0.0 10.0.1.2','end','wr'])cmd(c);
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'1150 XP');
 ids['mission-list'].children[4].onclick();
 for(const c of ['en','conf t','no ip route 0.0.0.0 0.0.0.0 10.0.2.3','ip route 192.168.90.0 255.255.255.0 10.0.2.2','end','wr'])cmd(c);
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'1600 XP');
 ids['mission-list'].children[5].onclick();
 ids['cli-help'].onclick();
 for(const c of ['en','conf t','hostname HQ-R1','int g0/0','description SALES-LAN','exit','int g0/1','description SERVER-LAN','end','wr'])cmd(c);
 assert.equal(ids.prompt.textContent,'HQ-R1#');
 assert.equal(ids['router-tabs'].children[0].textContent,'HQ-R1');
 ids['claim-btn'].onclick();assert.equal(ids.xp.textContent,'1900 XP');
 assert.equal(JSON.parse(store['router-academy-practice-v1']).completed.length,6);
});
