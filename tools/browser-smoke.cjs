// Optional real-browser integration test. Install Playwright only if running this test:
// npm install --no-save playwright && npx playwright install chromium
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const serverUrl = 'http://127.0.0.1:5173';
const standalone = pathToFileURL(path.resolve(__dirname,'../dist/Router_Academy.html')).href;
const root=path.resolve(__dirname,'..');
const missions=[
 [['en','conf t','int g0/0','no shut','end','copy r s']],
 [['en','conf t','int g0/1','ip address 192.168.40.1 255.255.255.0','end','copy r s']],
 [['en','conf t','ip route 192.168.60.0 255.255.255.0 10.0.0.2','end','copy r s'],['en','conf t','ip route 192.168.50.0 255.255.255.0 10.0.0.1','end','copy r s']],
 [['en','conf t','ip route 0.0.0.0 0.0.0.0 10.0.1.2','end','wr']],
 [['en','conf t','no ip route 0.0.0.0 0.0.0.0 10.0.2.3','ip route 192.168.90.0 255.255.255.0 10.0.2.2','end','wr']],
 [['en','conf t','hostname HQ-R1','int g0/0','description SALES-LAN','exit','int g0/1','description SERVER-LAN','end','wr']]
];
async function exercise(browser,url,label){
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('#mission-title').waitFor();
 assert.equal(await page.locator('.mission').count(),6);
 assert.equal(await page.locator('#claim-btn').isDisabled(),true);
 const cmd=async text=>{
  await page.locator('#command').fill(text);
  await page.locator('#command').press('Enter');
 };
 await page.locator('#cli-help').click();
 assert.match(await page.locator('#terminal').innerText(),/traceroute/);
 for(let i=0;i<missions.length;i++){
  await page.locator('.mission').nth(i).click();
  for(let r=0;r<missions[i].length;r++){
   // Select the second router by its topology device, not by command shortcuts.
   if(r)await page.locator('.topology-art .device').nth(r).click();
   for(const text of missions[i][r])await cmd(text);
  }
  await page.locator('#test-btn').click();
  assert.match(await page.locator('#path-result').innerText(),/PING 성공/);
  assert.equal(await page.locator('#claim-btn').isEnabled(),true);
  await page.locator('#claim-btn').click();
 }
 assert.match(await page.locator('#completion-count').innerText(),/6\/6/);
 assert.equal(await page.locator('#xp').innerText(),'1900 XP');
 assert.equal(await page.locator('#prompt').innerText(),'HQ-R1#');
 assert.equal(await page.locator('.router-tab').first().innerText(),'HQ-R1');
 assert.match(await page.locator('#topology').textContent(),/HQ-R1/);
 await page.reload();
 assert.equal(await page.locator('#xp').innerText(),'1900 XP');
 assert.equal(await page.locator('#prompt').innerText(),'HQ-R1#');
 await cmd('show startup-config');
 assert.match(await page.locator('#terminal').innerText(),/SALES-LAN[\s\S]*SERVER-LAN/);
 await page.locator('#command').press('ArrowUp');
 assert.equal(await page.locator('#command').inputValue(),'show startup-config');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'mobile overflow');
 await page.locator('#reset-lab').click();
 await page.locator('#modal-confirm').click();
 assert.equal(await page.locator('#xp').innerText(),'1900 XP');
 assert.equal(await page.locator('#prompt').innerText(),'R1>');
 await page.locator('#reset-progress').click();
 await page.locator('#modal-confirm').click();
 assert.equal(await page.locator('#xp').innerText(),'0 XP');
 assert.equal(await page.locator('.mission').nth(1).isDisabled(),true);
 assert.deepEqual(errors,[]);
 await context.close();
 console.log('PASS '+label+': six missions, topology selection, save/reload, help, keyboard history, mobile width, reset, no JS errors');
}
(async()=>{
 const launch={headless:true};
 if(process.env.CHROMIUM_PATH)launch.executablePath=process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(launch);
 let server;
 try{
  await exercise(browser,standalone,'offline HTML');
  server=spawn(process.execPath,['tools/server.mjs'],{cwd:root,stdio:['ignore','pipe','pipe']});
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(new Error('Server startup timeout')),5000);
   server.stdout.on('data',data=>{if(String(data).includes(serverUrl)){clearTimeout(timeout);resolve();}});
   server.on('error',err=>{clearTimeout(timeout);reject(err);});
   server.on('exit',code=>{clearTimeout(timeout);reject(new Error('Server exited: '+code));});
  });
  await exercise(browser,serverUrl,'module server');
 }finally{if(server)server.kill();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
