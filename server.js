const http=require("http"),fs=require("fs"),{WebSocketServer}=require("ws"),{S,solid,find}=require("./map.js");
const files={"/":["index.html","text/html"],"/map.js":["map.js","text/javascript"]};
const web=http.createServer((q,r)=>{const f=files[q.url.split("?")[0]];if(!f){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":f[1]+";charset=utf-8"});fs.createReadStream(__dirname+"/"+f[0]).pipe(r)});
const start=find("R")[0],lair=find("M")[0],gold=find("G"),rooms={};let ids=0;
const fresh=()=>({bars:gold.map(()=>1),banked:0,it:0,ends:0,mon:{x:lair[0],z:lair[1]},target:null,over:0});
const send=(ws,o)=>ws.readyState==1&&ws.send(JSON.stringify(o));
const drop=p=>{for(const i of p.carry)p.room.bars[i]=1;p.carry=[]};
new WebSocketServer({server:web,maxPayload:32768}).on("connection",(ws,req)=>{
 const name=(new URL(req.url,"http://x").searchParams.get("room")||"public").slice(0,20);
 const room=rooms[name]||(rooms[name]=Object.assign(fresh(),{mode:"hunt",players:new Map()}));
 if(room.players.size>=8)return ws.close();
 const p={id:++ids,ws,room,carry:[],out:false,safe:Date.now()+4000,s:null};room.players.set(p.id,p);
 ws.on("message",m=>{try{const s=JSON.parse(m);
  if(s.t=="rtc"){const q=room.players.get(s.to);return q&&send(q.ws,{t:"rtc",from:p.id,data:s.data})}
  if(s.t=="mode"){room.mode=room.mode=="hunt"?"monster":"hunt";return reset(room,room.mode=="hunt"?"Gold hunt":"Be the monster")}
  if([s.x,s.z,s.yaw,s.noise].every(Number.isFinite)&&Array.isArray(s.hands))p.s=s}catch(e){}});
 ws.on("close",()=>{drop(p);if(room.it==p.id)room.it=0;room.players.delete(p.id);if(!room.players.size)delete rooms[name]})});
function reset(room,msg){Object.assign(room,fresh());for(const p of room.players.values()){p.carry=[];p.out=false;p.safe=Date.now()+5000;send(p.ws,{t:"spawn",msg})}}
const pay=(p,n)=>send(p.ws,{t:"coins",n});
const gore=(room,s)=>{for(const p of room.players.values())send(p.ws,{t:"gore",x:s.x,z:s.z})};
function monsterRound(room,all,now){
 if(!room.it){if(all.length<2)return;const k=all[Math.random()*all.length|0];reset(room,k.id+" is the monster. Run!");room.it=k.id;room.ends=now+128000;k.safe=now+8000;send(k.ws,{t:"spawn",msg:"You are the monster. Wait 8s",x:lair[0],z:lair[1]});return}
 const k=room.players.get(room.it);if(!k)return;
 if(now>k.safe)for(const p of all)if(p!=k&&!p.out&&Math.hypot(p.s.x-k.s.x,p.s.z-k.s.z)<1.6){p.out=true;gore(room,p.s);pay(k,10);send(p.ws,{t:"spawn",msg:"Caught! You are a ghost now"})}
 const alive=all.filter(p=>p!=k&&!p.out);
 if(!alive.length||now>room.ends){alive.forEach(p=>pay(p,25));room.over=now+8000;room.result=alive.length?"Runners win":"Monster wins"}}
// Breadth-first search: next cell from "from" toward "to"
function step(from,to){const a=[Math.round(from.x/S),Math.round(from.z/S)],g=[Math.round(to.x/S),Math.round(to.z/S)],q=[g],seen={[g]:g};
 while(q.length){const c=q.shift();if(c+""==a+""){const n=seen[c];return{x:n[0]*S,z:n[1]*S}}
  for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=[c[0]+i,c[1]+j];if(!seen[n]&&!solid(n[0]*S,n[1]*S)){seen[n]=c;q.push(n)}}}return from}
function sees(m,s){const dx=s.x-m.x,dz=s.z-m.z,d=Math.hypot(dx,dz);if(d>16)return false;for(let t=0;t<d;t++)if(solid(m.x+dx*t/d,m.z+dz*t/d))return false;return true}
const dt=1/15;
setInterval(()=>{for(const room of Object.values(rooms)){
 const now=Date.now(),all=[...room.players.values()].filter(p=>p.s),m=room.mon;
 if(room.over&&now>room.over){reset(room,"New round")}
 if(!room.over&&room.mode=="monster")monsterRound(room,all,now);
 if(!room.over&&room.mode=="hunt"){
  for(const p of all){
   gold.forEach((g,i)=>{if(room.bars[i]&&Math.hypot(p.s.x-g[0],p.s.z-g[1])<1.6){room.bars[i]=0;p.carry.push(i)}});
   if(p.carry.length&&Math.hypot(p.s.x-start[0],p.s.z-start[1])<2){room.banked+=p.carry.length;pay(p,p.carry.length*10);p.carry=[];if(room.banked>=gold.length)room.over=now+8000;room.result="You all got out!"}}
  const prey=all.filter(p=>p.s.x<150&&now>p.safe&&Math.hypot(p.s.x-start[0],p.s.z-start[1])>5);
  const dist=p=>Math.hypot(p.s.x-m.x,p.s.z-m.z);
  const seen=prey.filter(p=>sees(m,p.s)).sort((a,b)=>dist(a)-dist(b))[0];
  const heard=prey.filter(p=>p.s.noise>.35).sort((a,b)=>b.s.noise-a.s.noise)[0];
  const hunt=seen||heard;
  if(hunt){room.target={x:hunt.s.x,z:hunt.s.z};room.way=null}
  if(!room.target){const x=(1+Math.random()*13|0)*S,z=(1+Math.random()*13|0)*S;if(!solid(x,z))room.target={x,z}}
  if(room.target){if(!room.way||Math.hypot(room.way.x-m.x,room.way.z-m.z)<.3)room.way=step(m,room.target);
   if(seen&&dist(seen)<S)room.way={x:seen.s.x,z:seen.s.z};
   const dx=room.way.x-m.x,dz=room.way.z-m.z,d=Math.hypot(dx,dz)||1,v=Math.min(d,(seen?3.8:heard?3:1.8)*dt);
   m.x+=dx/d*v;m.z+=dz/d*v;m.yaw=Math.atan2(dx,dz);
   if(Math.hypot(room.target.x-m.x,room.target.z-m.z)<.5)room.target=null}
  for(const p of prey)if(dist(p)<1.5){gore(room,p.s);drop(p);p.safe=now+5000;room.target=null;send(p.ws,{t:"spawn",msg:"It got you"})}
 }
 const players=all.map(p=>({id:p.id,...p.s,carry:p.carry.length,out:p.out}));
 for(const p of all.length?room.players.values():[])send(p.ws,{t:"state",you:p.id,players,mon:m,bars:room.bars,banked:room.banked,won:!!room.over,result:room.result,mode:room.mode,it:room.it,left:Math.max(0,(room.ends-now)/1000|0)});
}},dt*1000);
setInterval(()=>{for(const r of Object.values(rooms))for(const p of r.players.values())send(p.ws,{t:"ping"})},25000);
web.listen(process.env.PORT||3000,()=>console.log("Sump Apes on http://localhost:"+(process.env.PORT||3000)));
