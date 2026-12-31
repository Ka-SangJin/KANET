import assert from 'node:assert/strict';

import {
  withAPIMetrics
} from '../server/api-metrics.mjs';

import {
  summarizeMetrics
} from './ops-report.mjs';

export async function verifyOperations(){
  const logs=[];
  let sequence=0;

  const cases=[
    ['gemini',200,{success:true},'OK'],
    ['gemini',429,{reason:'minute-limit'},'AI_MINUTE_LIMIT'],
    ['gemini',503,{reason:'limiter-unavailable'},'AI_LIMITER_UNAVAILABLE'],
    ['cloud',200,{success:true},'OK'],
    ['cloud',429,{code:'RATE_LIMIT'},'RATE_LIMIT'],
    ['cloud',409,{code:'REVISION_CONFLICT'},'REVISION_CONFLICT'],
    ['cloud',404,{code:'NOT_FOUND'},'NOT_FOUND']
  ];

  for(const [endpoint,status,body,expected] of cases){
    const headers={};

    const response={
      setHeader(name,value){
        headers[name]=value;
        return this;
      },
      status(value){
        assert.equal(value,status);
        return this;
      },
      json(value){
        return value;
      }
    };

    const measured=withAPIMetrics(
      endpoint,
      async (_req,res)=>res.status(status).json(body),
      {
        id:()=>`fixture-${++sequence}`,
        log:line=>logs.push(line)
      }
    );

    await measured({
      body:endpoint==='gemini'
        ?{type:'hint',secret:'DO_NOT_LOG_315'}
        :{action:'read',secret:'DO_NOT_LOG_315'},
      headers:{
        authorization:'DO_NOT_LOG_TOKEN_315'
      }
    },response);

    assert.equal(
      headers['X-KANET-Error-Code'],expected
    );

    assert.ok(headers['Server-Timing']);
    assert.ok(headers['X-KANET-Request-Id']);
  }

  const text=logs.join('\n');

  assert.equal(text.includes('DO_NOT_LOG_315'),false);
  assert.equal(text.includes('DO_NOT_LOG_TOKEN_315'),false);

  const summary=summarizeMetrics(text);

  assert.equal(summary.requests,cases.length);
  assert.equal(summary.endpoints.gemini.rateLimited,1);
  assert.equal(summary.endpoints.cloud.rateLimited,1);

  return {
    status:'PASS',
    scope:'local-metrics-fixture',
    upstreamCalls:0,
    testedAt:new Date().toISOString(),
    privacyCheck:'PASS',
    summary
  };
}

console.log(JSON.stringify(
  await verifyOperations(),null,2
));