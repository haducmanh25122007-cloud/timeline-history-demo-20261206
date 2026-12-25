import {openSchoolDB} from './server/school-db.mjs';
import {schoolHandler} from './server/school-http.mjs';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAIService, readAIConfig, AIServiceError, AI_LIMITS } from './server/ai-service.mjs';
import { buildHistoryContext } from './server/history-context.mjs';
import { readGatewayConfig, readListenHost, verifyGatewayRequest, sendGatewayPreflight } from './server/gateway-config.mjs';

const folder=path.dirname(fileURLToPath(import.meta.url));
const ENV_NAMES=new Set(['DATABASE_URL','TIMELINE_SETUP_HASH','SCHOOL_ORIGIN','AI_PROVIDER','OPENAI_API_KEY','OPENAI_MODEL','GEMINI_API_KEY','GEMINI_MODEL','PORT','HOST','AI_PUBLIC_ORIGIN','AI_ALLOWED_ORIGINS']);

/** No interpolation, execution, or environment override when loading .env. */
export async function loadServerEnv(filename,target=process.env) {
  let content;
  try {content=await readFile(filename,'utf8');} catch(error) {if(error.code==='ENOENT')return;throw new Error('Không đọc được cấu hình .env của máy chủ.');}
  if(Buffer.byteLength(content,'utf8')>16384) throw new Error('Tệp cấu hình .env vượt giới hạn.');
  for(const line of content.replace(/^\uFEFF/,'').split(/\r?\n/)) {
    const match=line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if(!match || !ENV_NAMES.has(match[1]) || Object.hasOwn(target,match[1])) continue;
    let value=match[2];
    if(value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'")) value=value.slice(1,-1);
    else value=value.replace(/\s+#.*$/,'').trim();
    if(!/[\r\n\u0000]/.test(value)) target[match[1]]=value;
  }
}

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf','.webm':'video/webm','.mp4':'video/mp4'};
function sendJSON(res,status,value) {
  if(res.destroyed || res.writableEnded)return;
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(value));
}
async function readJSON(req) {
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) throw new AIServiceError('UNSUPPORTED_MEDIA_TYPE','Yêu cầu AI cần dùng application/json.',415);
  const length=Number(req.headers['content-length']);
  if(Number.isFinite(length) && length>AI_LIMITS.bodyBytes) {req.resume();throw new AIServiceError('BODY_TOO_LARGE','Câu hỏi và lịch sử hội thoại vượt giới hạn.',413);}
  const chunks=[];let size=0;
  for await(const chunk of req) {
    size+=chunk.length;
    if(size>AI_LIMITS.bodyBytes) throw new AIServiceError('BODY_TOO_LARGE','Câu hỏi và lịch sử hội thoại vượt giới hạn.',413);
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  catch{throw new AIServiceError('INVALID_JSON','Dữ liệu câu hỏi chưa đúng định dạng JSON.',400);}
}

export async function createTimelineServer({rootDir=folder,env=process.env,fetcher=globalThis.fetch,buildContext=buildHistoryContext,catalog,schoolDB}={}) {
  const root=path.resolve(rootDir);
  const gateway=readGatewayConfig(env);
  if(!catalog) {
    const [seed,curriculum]=await Promise.all(['seed','curriculum'].map(async name=>JSON.parse(await readFile(path.join(root,'assets/data',`${name}.json`),'utf8'))));
    catalog={events:Array.isArray(seed.events)?seed.events:[],lessons:Array.isArray(curriculum.lessons)?curriculum.lessons:[]};
  }
  const service=createAIService({config:readAIConfig(env),fetcher,buildContext,catalog});
  const school=schoolHandler(schoolDB,env,sendJSON);
  const clients=new Map();let active=0;
  const server=http.createServer(async(req,res)=>{
    let url;
    try{url=new URL(req.url,'http://localhost');}catch{return sendJSON(res,400,{error:{code:'INVALID_URL',message:'Địa chỉ yêu cầu chưa hợp lệ.'}});}
    if(url.pathname.startsWith('/api/school/')) return school(req,res,url);
    if(url.pathname.startsWith('/api/')) {
      let requestActive=false;let slot;
      const abort=new AbortController();
      const onAbort=()=>abort.abort();
      req.once('aborted',onAbort);
      res.once('close',()=>{if(!res.writableEnded)abort.abort();});
      try {
        verifyGatewayRequest(req,res,gateway);
        if(!['/api/ai/status','/api/ai/chat'].includes(url.pathname))throw new AIServiceError('NOT_FOUND','Không có API này.',404);
        if(req.method==='OPTIONS')return sendGatewayPreflight(req,res,url.pathname==='/api/ai/status'?'GET':'POST');
        if(url.pathname==='/api/ai/status') {
          if(req.method!=='GET')throw new AIServiceError('METHOD_NOT_ALLOWED','Phương thức chưa được hỗ trợ.',405);
          return sendJSON(res,200,service.status());
        }
        if(url.pathname!=='/api/ai/chat')throw new AIServiceError('NOT_FOUND','Không có API này.',404);
        if(req.method!=='POST')throw new AIServiceError('METHOD_NOT_ALLOWED','Gửi câu hỏi bằng POST.',405);
        const now=Date.now();
        for(const [key,value]of clients)if(now-value.start>60000 && !value.active)clients.delete(key);
        const address=req.socket.remoteAddress || 'loopback';
        slot=clients.get(address);
        if(!slot || now-slot.start>60000 && !slot.active) {slot={start:now,count:0,active:0};clients.set(address,slot);}
        if(slot.count>=12 || slot.active>=2 || active>=4) throw new AIServiceError('RATE_LIMITED','Đang có nhiều yêu cầu. Hãy đợi một chút rồi thử lại.',429);
        slot.count++;slot.active++;active++;requestActive=true;
        const value=await readJSON(req);
        return sendJSON(res,200,await service.chat(value,{signal:abort.signal}));
      }catch(error) {
        if(!req.readableEnded)req.resume();
        const safe=error instanceof AIServiceError?error:new AIServiceError('INTERNAL_ERROR','Máy chủ AI chưa xử lý được yêu cầu. Vui lòng thử lại.',500);
        return sendJSON(res,safe.status,{error:{code:safe.code,message:safe.message}});
      }finally {req.off('aborted',onAbort);if(requestActive){slot.active--;active--;}}
    }
    try {
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end('Method not allowed');}
      const relative=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
      const allowed=/^\/[a-z0-9-]+\.html$/.test(relative) || /^\/(?:assets|css|js)\//.test(relative);
      const file=path.resolve(root,`.${relative}`);
      if(!allowed || !file.startsWith(root+path.sep) || /(?:^|[\\/])\./.test(relative) || !Object.hasOwn(types,path.extname(file))){res.writeHead(403);return res.end('Forbidden');}
      const info=await stat(file);
      if(!info.isFile())throw new Error('Not a file');
      const body=await readFile(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
      res.end(req.method==='HEAD'?undefined:body);
    }catch{
      res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
      res.end('<!doctype html><html lang="vi"><meta charset="utf-8"><title>TimeLine — 404</title><p>Không tìm thấy tài nguyên. <a href="/index.html">Về TimeLine</a></p></html>');
    }
  });
  server.requestTimeout=135000;server.headersTimeout=10000;server.maxRequestsPerSocket=100;
  return {server,service};
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  await loadServerEnv(path.join(folder,'.env'));
  const portFlag=process.argv.indexOf('--port');
  const port=Number(portFlag>=0?process.argv[portFlag+1]:process.env.PORT || 4173);
  if(!Number.isInteger(port) || port<1 || port>65535)throw new Error('Cổng máy chủ cần nằm trong khoảng 1–65535.');
  const hostFlag=process.argv.indexOf('--host');
  if(hostFlag>=0 && !process.argv[hostFlag+1])throw new Error('Cần địa chỉ IP sau --host.');
  const host=readListenHost(hostFlag>=0?process.argv[hostFlag+1]:process.env.HOST);
  const useDB = process.env.DATABASE_URL || !process.env.RENDER_EXTERNAL_URL;
  const schoolDB = useDB ? await openSchoolDB({...process.env,HOST:host}) : null;
  const {server}=await createTimelineServer({schoolDB,rootDir:path.join(folder,process.argv.includes('--dist')?'dist':'.'),env:{...process.env,HOST:host}});
  server.listen(port,host,()=>console.log(`TimeLine ready: http://${host.includes(':')?`[${host}]`:host}:${port}`));
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await schoolDB?.close();process.exit(0);}));
}
