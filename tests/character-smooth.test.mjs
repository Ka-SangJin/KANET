import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(
  new URL('../src/character.mjs', import.meta.url),
  'utf8'
);

const context = vm.createContext({
  spriteCache: new Map()
});

for (const name of [
  'shadeColor',
  'buildDetailedSprite'
]) {
  const pattern = new RegExp(
    '^function ' + name + '\\([\\s\\S]*?^\\}',
    'm'
  );

  const match = source.match(pattern);

  assert.ok(match, name);

  vm.runInContext(match[0], context);
}

const render = context.buildDetailedSprite;

function expand(runs) {
  const pixels = new Map();

  for (const run of runs) {
    for (let i = 0; i < run.width; i++) {
      pixels.set(
        `${run.x+i},${run.y}`,
        run.color
      );
    }
  }

  return pixels;
}

for (const symbol of [
  'O','o','H','L','S','B','J','P','K','A','G','W','T'
]) {
  test(`${symbol}: no repeated interior shading`,()=>{
    const base = '#687889';

    const sprite = Array.from(
      {length:8},
      ()=>symbol.repeat(8)
    );

    const pixels = expand(
      render(sprite,{[symbol]:base},'down')
    );

    assert.equal(pixels.size,256);

    for(let y=2;y<14;y++) {
      for(let x=2;x<14;x++) {
        assert.equal(
          pixels.get(`${x},${y}`),
          base,
          `Interior shading at ${x},${y}`
        );
      }
    }
  });
}

test('Hair keeps outer edge shading',()=>{
  const pixels=expand(
    render(
      ['HHHH','HHHH','HHHH','HHHH'],
      {H:'#493329'},
      'down'
    )
  );

  assert.equal(pixels.get('3,3'),'#493329');

  assert.notEqual(
    pixels.get('3,0'),
    '#493329'
  );

  assert.notEqual(
    pixels.get('7,3'),
    '#493329'
  );
});

test('Outline remains solid',()=>{
  const runs=render(
    ['OOOO','OOOO','OOOO'],
    {O:'#272334'},
    'down'
  );

  assert.equal(runs.length,6);

  for(const run of runs) {
    assert.equal(run.width,8);
    assert.equal(run.color,'#272334');
  }
});

test('Transparent pixels remain transparent',()=>{
  const pixels=expand(
    render(
      ['.HH.','H..H','.HH.'],
      {H:'#493329'},
      'down'
    )
  );

  assert.equal(pixels.size,24);
  assert.equal(pixels.has('0,0'),false);
  assert.equal(pixels.has('2,2'),false);
});

test('Adjacent hair materials do not create grid edges',()=>{
  const pixels=expand(
    render(
      ['HHHH','HLLH','HLLH','HHHH'],
      {
        H:'#493329',
        L:'#805541'
      },
      'down'
    )
  );

  for(let y=2;y<6;y++) {
    for(let x=2;x<6;x++) {
      assert.equal(
        pixels.get(`${x},${y}`),
        '#805541'
      );
    }
  }
});

test('Identical sprites reuse cached runs',()=>{
  const sprite=['HH','HH'];
  const colors={H:'#493329'};

  assert.equal(
    render(sprite,colors,'down'),
    render(sprite,colors,'down')
  );
});