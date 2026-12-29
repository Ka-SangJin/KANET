import test from 'node:test';
import assert from 'node:assert/strict';
import {isMobilePhone,isTouchGameDevice} from '../src/mobile-controls.mjs';
import {isMobileLab,shouldEnableMobileLabControls} from '../src/mobile-lab.mjs';

const devices=[
  ['iPhone', 'iPhone Mobile', 5, true],
  ['Android phone', 'Android 15 Mobile', 5, true],
  ['iPad Safari', 'iPad Mobile', 5, true],
  ['iPadOS desktop Safari', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1.15', 5, true],
  ['Galaxy Tab', 'Mozilla/5.0 (Linux; Android 15; SM-X920) Chrome/130.0.0.0', 10, true],
  ['Android desktop mode', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0.0.0', 5, true, {platform:'Android',mobile:false}],
  ['Windows desktop', 'Windows NT 10.0', 0, false],
  ['Windows touch laptop', 'Windows NT 10.0', 10, false],
  ['Mac desktop', 'Macintosh', 0, false],
  ['Mac single touch', 'Macintosh', 1, false],
  ['Chromebook touch', 'CrOS', 5, false],
  ['Non-touch Android', 'Android 15', 0, false],
  ['Non-touch iPad UA', 'iPad Mobile', 0, false],
  ['Unidentified touch desktop', 'X11 Linux', 5, false]
];
for(const [name,userAgent,maxTouchPoints,expected,userAgentData] of devices){
  const nav={userAgent,maxTouchPoints,userAgentData};
  test(name+' auto game touch controls',()=>assert.equal(isTouchGameDevice(nav),expected));
  test(name+' auto lab touch controls',()=>assert.equal(shouldEnableMobileLabControls(nav),expected));
}

test('Original phone-only helper is backward compatible',()=>{
  const iPad={userAgent:'iPad Mobile',maxTouchPoints:5};
  assert.equal(isMobilePhone(iPad),false);
  assert.equal(isMobileLab(iPad),false);
  assert.equal(isTouchGameDevice(iPad),true);
  assert.equal(shouldEnableMobileLabControls(iPad),true);
});
test('Desktop forced mobile preview remains available',()=>{
  const pc={userAgent:'Windows NT 10.0',maxTouchPoints:0};
  assert.equal(shouldEnableMobileLabControls(pc,'?mobilePreview=1'),true);
  assert.equal(shouldEnableMobileLabControls(pc,'?mobilePreview=0'),false);
});
test('Missing navigator is rejected',()=>{
  assert.equal(isTouchGameDevice(null),false);
  assert.equal(shouldEnableMobileLabControls(null),false);
});
