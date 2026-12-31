import fs from 'node:fs';
import path from 'node:path';
import {
  spawnSync,
  execFileSync
} from 'node:child_process';

import {createHash} from 'node:crypto';

const folder='verification-evidence';
const suites=['unit','ops','pwa','game'];

fs.mkdirSync(folder,{recursive:true});

function git(args){
  return execFileSync('git',args,{
    encoding:'utf8'
  }).trim();
}

function fingerprint(){
  const files=git([
    'ls-files','-z','--cached',
    '--others','--exclude-standard'
  ]).split('\0').filter(Boolean);

  const hash=createHash('sha256');

  for(const file of [...new Set(files)].sort()){
    if(file==='docs/KANET-315-318-verification.json')
      continue;

    if(!fs.existsSync(file))continue;
    if(!fs.statSync(file).isFile())continue;

    if(
      file.startsWith('private-art/')||
      /^\.env(?:\.|$)/.test(file)
    )continue;

    hash.update(file+'\0');
    hash.update(
      createHash('sha256')
        .update(fs.readFileSync(file))
        .digest()
    );
  }

  return hash.digest('hex');
}

if(process.argv.includes('--summary')){
  const results=suites.map(suite=>{
    const file=path.join(folder,suite+'.json');

    if(!fs.existsSync(file))
      throw Error('Missing result: '+suite);

    return JSON.parse(
      fs.readFileSync(file,'utf8')
    );
  });

  const current=fingerprint();

  if(results.some(r=>r.status!=='PASS'))
    throw Error('Some verification suites failed');

  if(results.some(r=>r.fingerprint!==current))
    throw Error('Source changed since verification');

  const report={
    schemaVersion:1,
    status:'PASS',
    scope:'local-release-verification',
    generatedAt:new Date().toISOString(),
    fingerprint:current,
    results
  };

  fs.writeFileSync(
    'docs/KANET-315-318-verification.json',
    JSON.stringify(report,null,2)+'\n'
  );

  console.log('[PASS] Release evidence recorded');
  process.exit(0);
}

const suite=process.argv[2];

if(!suites.includes(suite))
  throw Error('Use unit, ops, pwa, game or --summary');

const env={...process.env};

for(const key of Object.keys(env)){
  if(
    key.startsWith('GEMINI_')||
    key.startsWith('UPSTASH_REDIS_')
  )delete env[key];
}

const result={
  suite,
  status:'FAIL',
  startedAt:new Date().toISOString(),
  commit:git(['rev-parse','HEAD']),
  dirty:git(['status','--porcelain'])!=='',
  fingerprint:fingerprint(),
  node:process.version,
  platform:process.platform
};

function run(label,args,timeout=900000){
  console.log('[RUN] '+label);

  const started=Date.now();

  const r=spawnSync(
    process.execPath,args,{
      env,
      encoding:'utf8',
      timeout,
      maxBuffer:64*1024*1024
    }
  );

  fs.writeFileSync(
    path.join(folder,label+'.log'),
    (r.stdout??'')+'\n'+(r.stderr??'')
  );

  result[label]={
    exitCode:r.status,
    durationMs:Date.now()-started
  };

  if(r.status!==0||r.error){
    console.log(
      ((r.stdout??'')+'\n'+(r.stderr??''))
        .split(/\r?\n/).slice(-60).join('\n')
    );

    throw Error(label+' failed');
  }

  return r.stdout??'';
}

try{
  if(suite==='unit'){
    run('unit-build',['tools/build.mjs']);

    const files=fs.readdirSync('tests')
      .filter(f=>f.endsWith('.test.mjs'))
      .sort().map(f=>'tests/'+f);

    const output=run('unit-tests',[
      '--test','--test-reporter=tap',...files
    ]);

    const count=key=>Number(
      output.match(
        new RegExp('^# '+key+' (\\d+)\\s*$','m')
      )?.[1]??0
    );

    result.tests=count('tests');
    result.passed=count('pass');
    result.failed=count('fail');

    if(!result.tests||result.failed)
      throw Error('Invalid unit test summary');

  }else if(suite==='ops'){
    const output=run('operations',[
      'tools/verify-operations.mjs'
    ]);

    result.operations=JSON.parse(output);

    if(result.operations.status!=='PASS')
      throw Error('Operations verification failed');

  }else{
    run(suite+'-build',[
      'tools/build.mjs','--deploy'
    ]);

    const offline=JSON.parse(
      fs.readFileSync('dist/offline-assets.json','utf8')
    );

    result.offline={
      version:offline.version,
      assets:offline.files.length
    };

    const output=run(suite+'-browser',[
      'node_modules/@playwright/test/cli.js',
      'test',
      '--project='+suite,
      '--reporter=json',
      '--workers=1',
      '--global-timeout=900000'
    ],960000);

    const report=JSON.parse(output);

    result.browser=report.stats;

    if(
      !report.stats?.expected||
      report.stats.unexpected||
      report.errors?.length
    )throw Error('Invalid browser result');
  }

  result.status='PASS';
}catch(error){
  result.error=error.message;
  process.exitCode=1;
}finally{
  result.finishedAt=new Date().toISOString();

  fs.writeFileSync(
    path.join(folder,suite+'.json'),
    JSON.stringify(result,null,2)
  );

  console.log(JSON.stringify(result,null,2));
}