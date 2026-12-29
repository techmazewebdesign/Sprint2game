import {DurableObject} from 'cloudflare:workers';
import {fresh,apply} from './world.mjs';
const allowed=new Set(['https://huumalaya.com','https://www.huumalaya.com','http://127.0.0.1:8777']);
const json=(body,status=200,origin='')=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',...(allowed.has(origin)?{'Access-Control-Allow-Origin':origin}:{})}});
export class Station extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS station (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');}
 // Synchronous read, validate and write: one object per pilot room.
 action(a){const row=this.sql.exec('SELECT data FROM station WHERE id=1').toArray()[0];let s=row?JSON.parse(row.data):fresh();let now=Date.now(),day=new Date(now).toISOString().slice(0,10);if(s.day!==day){s.day=day;s.requests=0;}if(s.requests>=20000)return {status:429,body:{ok:false,message:'Pilot daily activity limit reached. Try tomorrow.'}};s.requests++;let r=apply(s,a,now);this.sql.exec('INSERT INTO station(id,data) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',JSON.stringify(s));return r;}
}
export default {async fetch(req,env){const origin=req.headers.get('Origin')||'',url=new URL(req.url);
 if(origin&&!allowed.has(origin))return json({ok:false,message:'Origin not available'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Access-Control-Max-Age':'3600'}});
 if(url.pathname==='/health'&&req.method==='GET')return json({ok:true,world:'Asteria pilot'},200,origin);
 if(url.pathname!=='/world'||req.method!=='POST')return json({ok:false,message:'Not found'},404,origin);
 try{if(Number(req.headers.get('Content-Length')||0)>2048)return json({ok:false,message:'Request too large'},413,origin);let reader=req.body.getReader(),size=0,chunks=[];for(;;){let {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();return json({ok:false,message:'Request too large'},413,origin)}chunks.push(value);}let data=new Uint8Array(size),offset=0;for(let v of chunks){data.set(v,offset);offset+=v.length;}let a=JSON.parse(new TextDecoder().decode(data));let stub=env.STATION.getByName('asteria-pilot-v1'),r=await stub.action(a);return json(r.body,r.status,origin);}catch(e){return json({ok:false,message:'Station temporarily unavailable. Reconnect.'},503,origin);}
}};
