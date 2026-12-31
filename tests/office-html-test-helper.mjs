import {readFileSync} from 'node:fs';

export function readOfficeHTMLForTest(
  root=new URL('../',import.meta.url)
){
  const html=readFileSync(
    new URL('index.html',root),'utf8'
  );

  return html.replace(
    /<link rel="stylesheet" href="\.\/src\/(office-[a-z-]+\.css)"([^>]*?) data-kanet-style="\d+">/g,
    (_,file,attrs)=>
      '<style'+attrs+'>'+
      readFileSync(
        new URL('src/'+file,root),'utf8'
      )+
      '</style>'
  );
}
