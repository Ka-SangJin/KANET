
export const DEV_WORK_LABS=Object.freeze([
  {
    id:'git-branch',
    mapId:'hq-development',
    title:'Git 브랜치 및 커밋 관리',
    label:'Git 브랜치',
    task:'fix/api-timeout 브랜치를 생성하세요. 수정된 src/api.mjs 파일을 스테이징하고 커밋한 뒤 로그를 확인하세요. main은 변경하지 마세요.',
    help:[
      'git status',
      'git branch',
      'git switch -c BRANCH',
      'git switch BRANCH',
      'git add src/api.mjs',
      'git diff --cached',
      'git commit -m "MESSAGE"',
      'git log --oneline'
    ],
    x:152,y:288
  },
  {
    id:'git-merge',
    mapId:'hq-development',
    title:'Git 병합 충돌 해결',
    label:'Git 병합',
    task:'feature/retry를 main에 병합하세요. 충돌이 발생하면 main의 timeout=4500과 feature의 retries=3을 함께 보존한 뒤 커밋하고 로그를 확인하세요.',
    help:[
      'git status',
      'git merge feature/retry',
      'cat src/api.mjs',
      'vfs edit src/api.mjs timeout=VALUE retries=VALUE',
      'git add src/api.mjs',
      'git commit -m "MESSAGE"',
      'git merge --abort',
      'git log --oneline'
    ],
    x:312,y:288
  },
  {
    id:'ci-repair',
    mapId:'hq-development',
    title:'CI 파이프라인 장애 해결',
    label:'CI 테스트',
    task:'Health API가 HTTP 503을 반환하여 테스트에 실패합니다. 상태 코드를 200으로 수정한 후 테스트, 빌드 및 CI 상태 검증을 완료하세요.',
    help:[
      'cat src/health.mjs',
      'vfs edit src/health.mjs status=VALUE',
      'npm test',
      'npm run build',
      'ci status'
    ],
    x:800,y:288
  },
  {
    id:'deployment-recovery',
    mapId:'hq-development',
    title:'서비스 배포 장애 및 롤백',
    label:'CD 배포',
    task:'배포된 v2 서비스가 실패했습니다. v1으로 롤백하고 상태를 검증한 뒤, v3 테스트 및 재배포를 완료하고 정상 응답을 확인하세요.',
    help:[
      'deploy status',
      'deploy rollback v1',
      'deploy health',
      'ci test v3',
      'deploy release v3'
    ],
    x:960,y:288
  }
].map(d=>Object.freeze({
  ...d,help:Object.freeze(d.help)
})));

export function makeDevWorkState(id){
  if(id==='git-branch'){
    return {
      branch:'main',
      refs:{main:'base'},
      commits:[],
      modified:true,
      staged:false
    };
  }

  if(id==='git-merge'){
    return {
      phase:'ready',
      timeout:4500,retries:1,
      mergeCommit:null
    };
  }

  if(id==='ci-repair'){
    return {
      status:503,
      revision:1,
      testedRevision:null,
      builtRevision:null
    };
  }

  if(id==='deployment-recovery'){
    return {
      version:'v2',
      rollback:false,
      recovered:false,
      candidatePassed:false
    };
  }

  return null;
}

export function gradeDevWorkChecks(lab){
  const s=lab.state;

  if(lab.id==='git-branch'){
    const ref=s.refs['fix/api-timeout'];
    const commit=s.commits.find(c=>c.id===ref);

    return [
      ['작업 브랜치 생성',Object.hasOwn(s.refs,'fix/api-timeout')],
      ['main 브랜치 보존',s.refs.main==='base'],
      ['변경 파일 커밋',commit?.file==='src/api.mjs'],
      ['작업 트리 정리',!s.modified&&!s.staged],
      ['커밋 로그 검증',lab.verified===true&&s.branch==='fix/api-timeout']
    ];
  }

  if(lab.id==='git-merge'){
    return [
      ['병합 충돌 해결',s.phase==='merged'],
      ['main timeout 보존',s.timeout===4500],
      ['feature 재시도 설정 적용',s.retries===3],
      ['병합 커밋 생성',s.mergeCommit?.parents?.length===2],
      ['병합 로그 검증',lab.verified===true]
    ];
  }

  if(lab.id==='ci-repair'){
    return [
      ['Health API 수정',s.status===200],
      ['현재 버전 테스트',s.testedRevision===s.revision],
      ['현재 버전 빌드',s.builtRevision===s.revision],
      ['CI 결과 확인',lab.verified===true]
    ];
  }

  if(lab.id==='deployment-recovery'){
    return [
      ['안정 버전 롤백',s.rollback===true],
      ['롤백 후 정상 응답',s.recovered===true],
      ['v3 테스트',s.candidatePassed===true],
      ['v3 배포',s.version==='v3'],
      ['운영 서비스 검증',lab.verified===true]
    ];
  }

  return null;
}

export function executeDevWork(lab,command){
  const s=lab.state;

  if(lab.id==='git-branch'){
    if(command==='git status'){
      return [
        'On branch '+s.branch,
        s.staged?'Changes to be committed: src/api.mjs':
          s.modified?'Modified: src/api.mjs':'Working tree clean'
      ].join('\n');
    }

    if(command==='git branch'){
      return Object.keys(s.refs).map(b=>
        (b===s.branch?'* ':'  ')+b
      ).join('\n');
    }

    const create=command.match(
      /^git switch -c ([a-zA-Z0-9][a-zA-Z0-9/_-]{0,39})$/
    );

    if(create){
      const name=create[1];

      if(Object.hasOwn(s.refs,name)||name==='__proto__'){
        return '% Branch already exists or invalid';
      }

      s.refs[name]=s.refs[s.branch];
      s.branch=name;
      lab.verified=false;

      return 'Switched to new branch '+name;
    }

    const change=command.match(/^git switch ([a-zA-Z0-9/_-]+)$/);

    if(change){
      if(!Object.hasOwn(s.refs,change[1]))return '% Unknown branch';
      if(s.modified||s.staged)return '% Commit changes first';

      s.branch=change[1];
      lab.verified=false;

      return 'Switched to branch '+s.branch;
    }

    if(command==='git add src/api.mjs'){
      if(!s.modified)return '% No changes';

      s.staged=true;
      lab.verified=false;

      return 'OK: src/api.mjs staged';
    }

    if(command==='git diff --cached'){
      return s.staged
        ?'- timeout=3000\n+ timeout=5000'
        :'No staged changes';
    }

    const commit=command.match(/^git commit -m "(.+)"$/);

    if(commit){
      if(!s.staged)return '% No staged changes';

      const record={
        id:'c'+String(s.commits.length+1).padStart(4,'0'),
        parent:s.refs[s.branch],
        message:commit[1],
        file:'src/api.mjs'
      };

      s.commits.push(record);
      s.refs[s.branch]=record.id;
      s.modified=false;
      s.staged=false;
      lab.verified=false;

      return '['+s.branch+' '+record.id+'] '+record.message;
    }

    if(command==='git log --oneline'){
      const lines=[];
      let ref=s.refs[s.branch];

      for(let i=0;i<s.commits.length;i++){
        const record=s.commits.find(c=>c.id===ref);
        if(!record)break;

        lines.push(record.id+' '+record.message);
        ref=record.parent;
      }

      lab.verified=lines.length>0;

      return [...lines,'base Initial commit'].join('\n');
    }

    return '% Unsupported Git command';
  }

  if(lab.id==='git-merge'){
    if(command==='git status'){
      return 'On branch main\nMerge state: '+s.phase;
    }

    if(command==='git merge feature/retry'){
      if(s.phase!=='ready')return '% Merge already active or completed';

      s.phase='conflict';
      lab.verified=false;

      return 'CONFLICT: src/api.mjs\nResolve both changes before committing.';
    }

    if(command==='cat src/api.mjs'){
      if(s.phase==='conflict'){
        return [
          '<<<<<<< HEAD','timeout=4500 retries=1',
          '=======','timeout=5000 retries=3',
          '>>>>>>> feature/retry'
        ].join('\n');
      }

      return 'timeout='+s.timeout+' retries='+s.retries;
    }

    const edit=command.match(
      /^vfs edit src\/api\.mjs timeout=(\d+) retries=(\d+)$/
    );

    if(edit){
      if(!['conflict','resolved','staged'].includes(s.phase)){
        return '% Start merge first';
      }

      const timeout=Number(edit[1]);
      const retries=Number(edit[2]);

      if(timeout<1||timeout>60000||retries>9)return '% Invalid configuration';

      s.timeout=timeout;
      s.retries=retries;
      s.phase='resolved';
      lab.verified=false;

      return 'OK: Virtual file updated';
    }

    if(command==='git add src/api.mjs'){
      if(s.phase!=='resolved')return '% Resolve conflict first';

      s.phase='staged';
      return 'OK: Resolved file staged';
    }

    const commit=command.match(/^git commit -m "(.+)"$/);

    if(commit){
      if(s.phase!=='staged')return '% Stage resolved changes first';

      s.mergeCommit={
        id:'merge-001',
        parents:['main-v2','feature-v2'],
        message:commit[1]
      };

      s.phase='merged';
      lab.verified=false;

      return 'Merge commit created';
    }

    if(command==='git merge --abort'){
      if(!['conflict','resolved','staged'].includes(s.phase)){
        return '% No active merge';
      }

      Object.assign(s,makeDevWorkState('git-merge'));
      lab.verified=false;
      return 'Merge aborted';
    }

    if(command==='git log --oneline'){
      lab.verified=s.phase==='merged';

      return s.mergeCommit
        ?s.mergeCommit.id+' '+s.mergeCommit.message
        :'main-v2 Previous main commit';
    }

    return '% Unsupported merge command';
  }

  if(lab.id==='ci-repair'){
    if(command==='cat src/health.mjs'){
      return 'return {status:'+s.status+'};';
    }

    const edit=command.match(
      /^vfs edit src\/health\.mjs status=(\d{3})$/
    );

    if(edit){
      const status=Number(edit[1]);

      if(status<100||status>599)return '% Invalid HTTP status';

      s.status=status;
      s.revision++;
      s.testedRevision=null;
      s.builtRevision=null;
      lab.verified=false;

      return 'OK: Virtual source revision '+s.revision;
    }

    if(command==='npm test'){
      s.testedRevision=s.status===200?s.revision:null;
      lab.verified=false;

      return s.status===200
        ?'PASS: Health endpoint returns HTTP 200'
        :'FAIL: Expected HTTP 200, received '+s.status;
    }

    if(command==='npm run build'){
      s.builtRevision=s.revision;
      lab.verified=false;

      return 'Build generated for revision '+s.revision;
    }

    if(command==='ci status'){
      lab.verified=s.status===200&&
        s.testedRevision===s.revision&&
        s.builtRevision===s.revision;

      return lab.verified?'CI: PASS':'CI: INCOMPLETE';
    }

    return '% Unsupported CI command';
  }

  if(lab.id==='deployment-recovery'){
    if(command==='deploy status'){
      return 'Production: '+s.version+
        '\nCandidate v3: '+(s.candidatePassed?'tested':'untested');
    }

    if(command==='deploy rollback v1'){
      s.version='v1';
      s.rollback=true;
      lab.verified=false;

      return 'OK: Rolled back to v1';
    }

    if(command==='deploy health'){
      const healthy=s.version!=='v2';

      if(s.version==='v1'&&s.rollback)s.recovered=true;

      lab.verified=s.version==='v3'&&healthy;

      return healthy?'HTTP 200 OK':'HTTP 503 Service Unavailable';
    }

    if(command==='ci test v3'){
      s.candidatePassed=true;
      return 'PASS: v3 integration tests';
    }

    if(command==='deploy release v3'){
      if(!s.candidatePassed)return '% Candidate tests required';
      if(!s.recovered)return '% Verify stable recovery first';

      s.version='v3';
      lab.verified=false;

      return 'OK: v3 deployed';
    }

    return '% Unsupported deployment command';
  }

  return null;
}
