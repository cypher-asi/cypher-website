// Reconstruct the reviewed media from bounded GitHub upload parts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const index=JSON.parse(fs.readFileSync(path.join(repo,'drop-media/manifest.json'),'utf8'));
const destinationArg=process.argv.indexOf('--destination');
const destination=destinationArg<0?repo:path.resolve(process.argv[destinationArg+1]);
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
let checked=0,written=0;
for(const archive of index.archives){
  const expected=new Map(archive.files.map(file=>[file.path,file]));
  for(const file of archive.files){
    if(!/^public\/drops\/(?:003-roam-drifter|queue)\/[a-zA-Z0-9_./-]+$/.test(file.path)||file.path.split('/').includes('..'))throw Error('Invalid media path: '+file.path);
  }
  const complete=archive.files.every(file=>{
    const local=path.join(destination,file.path);
    return fs.existsSync(local)&&fs.statSync(local).size===file.bytes&&sha(fs.readFileSync(local))===file.sha256;
  });
  if(complete){checked+=archive.files.length;continue;}
  const compressed=Buffer.concat(archive.parts.map(part=>{
    if(!/^drop-media\/[a-z0-9.-]+\.tgz\.part$/.test(part.path))throw Error('Invalid archive part');
    const bytes=fs.readFileSync(path.join(repo,part.path));
    if(bytes.length!==part.bytes||sha(bytes)!==part.sha256)throw Error('Media part checksum mismatch: '+part.path);
    return bytes;
  }));
  const tar=gunzipSync(compressed);const seen=new Set();
  for(let offset=0;offset+512<=tar.length;){
    const header=tar.subarray(offset,offset+512);
    if(header.every(byte=>byte===0))break;
    const filename=header.toString('utf8',0,100).replace(/\0.*$/s,'');
    const size=parseInt(header.toString('ascii',124,136).replace(/\0.*$/s,'').trim(),8);
    const file=expected.get(filename);
    if(!file||seen.has(filename)||![0,48].includes(header[156])||!Number.isSafeInteger(size)||size!==file.bytes)throw Error('Invalid archive entry: '+filename);
    const bytes=tar.subarray(offset+512,offset+512+size);
    if(bytes.length!==size||sha(bytes)!==file.sha256)throw Error('Media checksum mismatch: '+filename);
    const local=path.join(destination,filename);fs.mkdirSync(path.dirname(local),{recursive:true});
    const temporary=local+'.partial';fs.writeFileSync(temporary,bytes);fs.renameSync(temporary,local);
    seen.add(filename);written++;checked++;
    offset+=512+Math.ceil(size/512)*512;
  }
  if(seen.size!==expected.size)throw Error('Incomplete media archive: '+archive.name);
}
console.log(`Daily drop media: ${checked} files verified, ${written} reconstructed.`);
