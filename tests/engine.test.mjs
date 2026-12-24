import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLab,execute,evaluate,claim,initialProgress,ping,prefix,ipNumber} from '../src/engine.mjs';
const run=(lab,id,cmds)=>cmds.forEach(c=>execute(lab,id,c));
test('invalid IPv4 and masks rejected',()=>{assert.equal(ipNumber('256.1.1.1'),null);assert.equal(prefix('255.0.255.0'),null);assert.equal(prefix('255.255.255.252'),30);});
test('link mission requires both connectivity and saving',()=>{
 const l=makeLab('link');assert.equal(evaluate(l).success,false);
 run(l,'R1',['en','conf t','int g0/0','no shut','end']);assert.equal(evaluate(l).connected,true);assert.equal(evaluate(l).success,false);
 execute(l,'R1','copy r s');assert.equal(evaluate(l).success,true);
 const p=initialProgress();assert.equal(claim(p,l),true);assert.equal(claim(p,l),false);assert.equal(p.xp,150);
});
test('IP mission needs exact subnet configuration',()=>{
 const l=makeLab('address');assert.equal(evaluate(l).connected,false);
 run(l,'R1',['enable','configure terminal','interface g0/1','ip address 192.168.40.1 255.255.255.0','end','copy running-config startup-config']);
 assert.equal(evaluate(l).success,true);
});
test('two sites need forward and return routes plus save on both',()=>{
 const l=makeLab('routing');
 run(l,'R1',['en','conf t','ip route 192.168.60.0 255.255.255.0 10.0.0.2','end','copy r s']);
 assert.equal(evaluate(l).connected,false);
 run(l,'R2',['en','conf t','ip route 192.168.50.0 255.255.255.0 10.0.0.1','end']);
 assert.equal(evaluate(l).connected,true);assert.equal(evaluate(l).success,false);
 execute(l,'R2','copy r s');assert.equal(evaluate(l).success,true);
 assert.deepEqual(ping(l,'PC-A','192.168.60.10').path,['PC-A','R1','R2','FILE-SRV']);
});
test('wrong mode and invalid IP do not mutate configuration',()=>{
 const l=makeLab('link');execute(l,'R1','no shutdown');assert.equal(l.routers[0].ports[0].up,false);
 run(l,'R1',['en','conf t','int g0/0','ip address 999.0.0.1 255.255.255.0']);assert.equal(l.routers[0].ports[0].ip,'192.168.10.1');
});

test('default route changes actual forwarding and requires save',()=>{
 const l=makeLab('default-route');
 assert.equal(evaluate(l).connected,false);
 run(l,'R1',['en','conf t','ip route 0.0.0.0 0.0.0.0 10.0.1.2','end']);
 assert.equal(evaluate(l).connected,true);
 assert.match(execute(l,'R1','sh ip route').join('\n'),/S\*  0\.0\.0\.0\/0/);
 assert.equal(evaluate(l).success,false);
 assert.match(execute(l,'R1','traceroute 203.0.113.10').join('\n'),/R2[\s\S]*FILE-SRV/);
 assert.match(execute(l,'R1','ping 203.0.113.10').join('\n'),/100 percent/);
 execute(l,'R1','wr');
 assert.equal(evaluate(l).success,true);
});
test('wrong-route mission rejects connectivity alone and requires removal',()=>{
 const l=makeLab('wrong-route');
 run(l,'R1',['en','conf t','ip route 192.168.90.0 255.255.255.0 10.0.2.2','end','wr']);
 assert.equal(evaluate(l).connected,true);
 assert.equal(evaluate(l).configOK,false);
 run(l,'R1',['conf t','no ip route 0.0.0.0 0.0.0.0 10.0.2.3','end','wr']);
 assert.equal(evaluate(l).success,true);
});
test('hostname and port descriptions update state and startup snapshot',()=>{
 const l=makeLab('inventory');
 assert.equal(evaluate(l).connected,true);
 assert.equal(evaluate(l).configOK,false);
 run(l,'R1',['en','conf t','hostname HQ-R1','int gi0/0','description SALES-LAN','exit','int gigabitethernet 0/1','description SERVER-LAN']);
 assert.equal(l.routers[0].hostname,'HQ-R1');
 assert.equal(l.sessions.R1.mode,'interface');
 assert.equal(evaluate(l).configOK,true);
 assert.match(execute(l,'R1','do sh int desc').join('\n'),/SALES-LAN[\s\S]*SERVER-LAN/);
 assert.equal(l.sessions.R1.mode,'interface');
 assert.equal(l.sessions.R1.port,'g0/1');
 run(l,'R1',['end','wr mem','conf t','int g0/1','description temporary','end']);
 assert.equal(evaluate(l).saved,false);
 assert.match(execute(l,'R1','show running-config').join('\n'),/temporary/);
 assert.match(execute(l,'R1','show startup-config').join('\n'),/SERVER-LAN/);
 assert.doesNotMatch(execute(l,'R1','show startup-config').join('\n'),/temporary/);
 run(l,'R1',['conf t','int g0/1','description SERVER-LAN','end','copy r s']);
 assert.equal(evaluate(l).success,true);
});
test('removing IP breaks communication and restoring it repairs the path',()=>{
 const l=makeLab('address');
 run(l,'R1',['en','conf t','int g0/1','ip address 192.168.40.1 255.255.255.0']);
 assert.equal(evaluate(l).connected,true);
 execute(l,'R1','no ip address');
 assert.equal(l.routers[0].ports[1].ip,null);
 assert.equal(evaluate(l).connected,false);
 assert.match(execute(l,'R1','do sh int g0/1').join('\n'),/unassigned/);
 run(l,'R1',['ip address 192.168.40.1 255.255.255.0','end','wr']);
 assert.equal(evaluate(l).success,true);
});
test('longest prefix overrides default (no silent fallback when selected next hop fails)',()=>{
 const l=makeLab('default-route');
 run(l,'R1',['en','conf t','ip route 0.0.0.0 0.0.0.0 10.0.1.2','ip route 203.0.113.0 255.255.255.0 10.0.1.3','end']);
 assert.equal(evaluate(l).connected,false);
 run(l,'R1',['conf t','no ip route 203.0.113.0 255.255.255.0 10.0.1.3','end']);
 assert.equal(evaluate(l).connected,true);
});
test('legacy saved lab is upgraded without losing existing progress or settings',()=>{
 const l=makeLab('link');
 run(l,'R1',['en','conf t','int g0/0','no shut','end','copy r s']);
 // Emulate object shape stored in v0.1.
 delete l.routers[0].hostname;delete l.routers[0].startup;
 l.routers[0].ports.forEach(p=>delete p.description);
 assert.equal(evaluate(l).success,true);
 const recovered=execute(l,'R1','show startup-config').join('\n');
 assert.match(recovered,/hostname R1/);assert.match(recovered,/no shutdown/);
 assert.equal(evaluate(l).success,true);
});
test('mode help, prefix help and invalid commands are safe',()=>{
 const l=makeLab('link');
 assert.match(execute(l,'R1','?').join('\n'),/enable/);
 run(l,'R1',['en','conf t']);
 assert.match(execute(l,'R1','ip ?').join('\n'),/ip route/);
 assert.match(execute(l,'R1','do show ip int br').join('\n'),/administratively down/);
 assert.equal(l.sessions.R1.mode,'config');
 assert.match(execute(l,'R1','hostname invalid!').join('\n'),/Invalid/);
 assert.equal(l.routers[0].hostname,'R1');
 assert.match(execute(l,'R1','do configure terminal').join('\n'),/Invalid/);
});
