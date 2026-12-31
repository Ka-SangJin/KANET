import {lstatSync} from 'node:fs';
import {relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const PUBLIC_RESOURCES=Object.freeze([
  'assets/tilesets/home-v1.png',
  'maps/houses/home-v1.json'
]);

const native=root=>root instanceof URL
  ?fileURLToPath(root):root;

export function assertPublicResources(root){
  const base=resolve(native(root));

  for(const file of PUBLIC_RESOURCES){
    let current=base;

    for(const part of file.split('/')){
      current=resolve(current,part);

      const info=lstatSync(current);

      if(info.isSymbolicLink())
        throw Error('Symlink rejected: '+file);
    }

    if(!lstatSync(current).isFile())
      throw Error('Invalid resource: '+file);
  }
}

export function createPublicResourceFilter(root){
  const base=resolve(native(root));

  return source=>{
    const rel=relative(base,source)
      .split(sep).join('/');

    if(rel.startsWith('../')||rel==='..')
      return false;

    const info=lstatSync(source);

    if(info.isSymbolicLink())return false;

    if(info.isDirectory()){
      return rel===''||
        PUBLIC_RESOURCES.some(
          file=>file.startsWith(rel+'/')
        );
    }

    return info.isFile()&&
      PUBLIC_RESOURCES.includes(rel);
  };
}
