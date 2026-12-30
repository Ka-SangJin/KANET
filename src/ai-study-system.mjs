import {
  AI_TOPICS,
  AI_STUDY_LIMIT,
  validateAIStudyContext,
  validateAIQuestion,
  isValidAIStudyState,
  questionFingerprint,
  parseAIQuestion
} from './ai-study-schema.mjs';

import {
  CERTIFICATION_KEY,
  getQuestions,
  isValidCertificationState,
  createCertificationStore,
  noteStudy
} from './certification-system.mjs';

import {
  generateCertificationQuestion
} from './ai-client.mjs';

export const AI_REQUEST_INTERVAL=15000;

export function createAIStudyStore(storage){
  function read(){
    try{
      const raw=storage.getItem(CERTIFICATION_KEY);

      if(raw===null){
        return {records:{},history:[],earned:{},ai:{questions:[]}};
      }

      const data=JSON.parse(raw);

      if(!isValidCertificationState(data)) return null;

      data.ai??={questions:[]};

      return data;
    }catch{
      return null;
    }
  }

  function save(data){
    try{
      if(!isValidCertificationState(data)||
         !isValidAIStudyState(data.ai)) return false;

      storage.setItem(CERTIFICATION_KEY,JSON.stringify(data));
      return true;
    }catch{
      return false;
    }
  }

  const base=createCertificationStore(storage);

  return {
    list(cert=null,topic=null,difficulty=null){
      const data=read();

      return (data?.ai.questions??[]).filter(q=>
        (cert===null||q.cert===cert)&&
        (topic===null||q.topic===topic)&&
        (difficulty===null||q.difficulty===difficulty)
      );
    },

    add(context,question,at=Date.now()){
      const safe=validateAIStudyContext(context);

      if(!safe||!validateAIQuestion(question)||
         !Number.isSafeInteger(at)||at<0){
        return {ok:false,reason:'invalid'};
      }

      const data=read();

      if(!data) return {ok:false,reason:'storage'};

      const fingerprint=questionFingerprint(question.title);

      const duplicate=data.ai.questions.some(q=>
        q.cert===safe.cert&&
        questionFingerprint(q.title)===fingerprint
      )||getQuestions(safe.cert).some(q=>
        questionFingerprint(q.title)===fingerprint
      );

      if(duplicate) return {ok:false,reason:'duplicate'};

      if(data.ai.questions.length>=AI_STUDY_LIMIT){
        return {ok:false,reason:'full'};
      }

      const id='ai-'+at.toString(36)+'-'+
        Math.random().toString(36).slice(2,12)+'-0';

      if(data.ai.questions.some(q=>q.id===id)){
        return {ok:false,reason:'duplicate'};
      }

      const q={
        id,...safe,
        title:question.title.trim(),
        options:question.options.map(v=>v.trim()),
        correctIndex:question.correctIndex,
        explanation:question.explanation.trim(),
        createdAt:at,
        attempts:0,
        correct:0,
        lastCorrect:false,
        flagged:false
      };

      data.ai.questions.unshift(q);

      return save(data)
        ?{ok:true,question:q}
        :{ok:false,reason:'storage'};
    },

    answer(id,index){
      const data=read();

      const q=data?.ai.questions.find(q=>q.id===id);

      if(!q||q.flagged||!Number.isInteger(index)||
         index<0||index>3) return null;

      const correct=index===q.correctIndex;

      q.attempts++;
      q.correct+=Number(correct);
      q.lastCorrect=correct;

      noteStudy(data,q.cert,'ai',q.id);

      return {correct,saved:save(data)};
    },

    flag(id,value=true){
      const data=read();
      const q=data?.ai.questions.find(q=>q.id===id);

      if(!q) return false;

      q.flagged=Boolean(value);

      return save(data);
    },

    remove(id){
      const data=read();

      if(!data||!data.ai.questions.some(q=>q.id===id)){
        return false;
      }

      data.ai.questions=data.ai.questions.filter(q=>q.id!==id);

      return save(data);
    },

    weaknesses(cert){
      if(!Object.hasOwn(AI_TOPICS,cert)) return [];

      const questions=this.list(cert).filter(q=>!q.flagged);

      return AI_TOPICS[cert].map((name,topic)=>{
        const list=questions.filter(q=>q.topic===topic);

        const known=cert==='network'
          ?{attempts:0,correct:0}
          :base.summary(cert,topic);

        const attempts=list.reduce(
          (n,q)=>n+q.attempts,known.attempts
        );

        const correct=list.reduce(
          (n,q)=>n+q.correct,known.correct
        );

        return {
          topic,name,attempts,correct,
          accuracy:attempts
            ?Math.round(correct/attempts*100)
            :null
        };
      });
    },

    recommend(cert){
      const areas=this.weaknesses(cert);

      const weak=areas
        .filter(a=>a.attempts>0&&a.accuracy<100)
        .sort((a,b)=>a.accuracy-b.accuracy||
          b.attempts-a.attempts);

      return weak[0]??
        areas.find(a=>a.attempts===0)??
        areas[0]??null;
    }
  };
}

export function getStaticFallback(cert,topic,storage){
  const base=createCertificationStore(storage);
  const records=base.snapshot().records;

  const questions=getQuestions(cert,topic)
    .filter(q=>q.type==='choice')
    .sort((a,b)=>
      (records[a.id]?.attempts??0)-
      (records[b.id]?.attempts??0)
    );

  const q=questions[0];

  if(!q) return null;

  return {
    ...q,
    correctIndex:q.options.indexOf(q.answers[0]),
    source:'local'
  };
}

export function createAIQuestionService({
  request=generateCertificationQuestion,
  now=Date.now,
  online=()=>globalThis.navigator?.onLine!==false
}={}){
  let pending=false;
  let blockedUntil=0;

  return {
    async generate(context){
      const safe=validateAIStudyContext(context);

      if(!safe) return {ok:false,reason:'invalid'};
      if(!online()) return {ok:false,reason:'offline'};
      if(pending) return {ok:false,reason:'pending'};

      if(now()<blockedUntil){
        return {
          ok:false,
          reason:'cooldown',
          retryAfter:Math.ceil((blockedUntil-now())/1000)
        };
      }

      pending=true;
      blockedUntil=now()+AI_REQUEST_INTERVAL;

      try{
        const result=await request(safe);

        if(!result?.success){
          if(result?.status===429){
            let wait=Number(result.retryAfter)*1000;

            if(!Number.isFinite(wait)||wait<=0){
              const parsed=Date.parse(result.retryAfter);
              wait=Number.isFinite(parsed)?parsed-now():60000;
            }

            blockedUntil=Math.max(
              blockedUntil,
              now()+Math.max(15000,Math.min(wait,86400000))
            );
          }

          return {
            ok:false,
            reason:result?.status===429
              ?'rate-limit'
              :result?.reason??'unavailable'
          };
        }

        if(result.source!=='gemini'){
          return {ok:false,reason:'invalid-response'};
        }

        const question=parseAIQuestion(result.text);

        if(!question){
          return {ok:false,reason:'invalid-response'};
        }

        return {ok:true,question};
      }catch{
        return {ok:false,reason:'unavailable'};
      }finally{
        pending=false;
      }
    }
  };
}