/* Fictional service controls; only local game state is affected. */
(function(g,f){const api=f();if(typeof module==='object')module.exports=api;else g.RescueMission=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
const stations=[{id:'power',x:-3.7,z:4.5,label:'Power distribution',tool:'Circuit diagnostic'},{id:'oxygen',x:3.7,z:-7,label:'Oxygen regulator',tool:'Pressure wrench'},{id:'crew',x:-2.7,z:-19,label:'Medical shelter',tool:'Rescue kit'},{id:'evac',x:0,z:10.4,label:'Evacuation airlock',tool:'Crew escort'}];
const steps=['Restore auxiliary power','Stabilize oxygen circulation','Reach the stranded crew','Escort the crew to the airlock'];
const barriers=[[-5.7,-3.65,2.1,6.4],[3.65,5.7,-9,-5],[-5.7,-3.7,-14,-10],[3.7,5.7,-19,-15],[-5.7,-4,-1.7,.1],[4,5.7,.8,2.6]];
const powerSequence=['isolate','fitDriver','unlock','remove','insert','verify'];
function create(){return {x:0,z:8.5,stage:0,remaining:300,started:false,failed:false,won:false,paused:false,power:[],driverTurn:0,wrench:false,pressure:0,crew:false,crewX:-2.7,crewZ:-19};}
function clear(x,z){return x>=-5.0&&x<=5.0&&z>=-23.4&&z<=11.7&&!barriers.some(b=>x>b[0]-.27&&x<b[1]+.27&&z>b[2]-.27&&z<b[3]+.27);}
function target(s){return stations[Math.min(3,s.stage)];}
function near(s){const t=target(s);return Math.hypot(s.x-t.x,s.z-t.z)<2.05;}
function move(s,dx,dz,dt){if(!s.started||s.paused||s.failed||s.won)return;const d=Math.hypot(dx,dz);if(d>1){dx/=d;dz/=d;}const n=Math.min(.05,Math.max(0,dt))*3.8, x=s.x+dx*n,z=s.z+dz*n;if(clear(x,s.z))s.x=x;if(clear(s.x,z))s.z=z;}
function tick(s,dt){if(!s.started||s.paused||s.failed||s.won)return;dt=Math.min(.1,Math.max(0,dt));s.remaining=Math.max(0,s.remaining-dt);if(s.remaining===0){s.failed=true;return;}if(s.crew){let dx=s.x-s.crewX,dz=s.z-s.crewZ,d=Math.hypot(dx,dz);if(d>1.45){let n=Math.min(d-1.45,3.8*dt);let nx=s.crewX+dx*n/d,nz=s.crewZ+dz*n/d;if(clear(nx,nz)){s.crewX=nx;s.crewZ=nz;}else if(clear(nx,s.crewZ))s.crewX=nx;else if(clear(s.crewX,nz))s.crewZ=nz;else {let nx=s.crewX-Math.sign(s.crewX)*n;if(clear(nx,s.crewZ))s.crewX=nx;}}}}
function active(s){return s.started&&!s.paused&&!s.failed&&!s.won&&near(s);}
function service(s,op,amount=0){if(!active(s))return false;
if(s.stage===0){if(powerSequence[s.power.length]!==op)return false;if(op==='unlock'){if(!Number.isFinite(amount)||amount<=0)return false;s.driverTurn=Math.min(1,s.driverTurn+Math.min(amount,.3));if(s.driverTurn<1)return true;}s.power.push(op);if(op==='verify')s.stage=1;return true;}
if(s.stage===1){if(op==='fitWrench'&&!s.wrench){s.wrench=true;return true;}if(op==='turn'&&s.wrench&&Number.isFinite(amount)&&amount>0){s.pressure=Math.min(1,s.pressure+Math.min(amount,.3));if(s.pressure>=1)s.stage=2;return true;}}
return false;}
function interact(s){if(!active(s))return 'far';if(s.stage===0)return 'circuit';if(s.stage===1)return 'pressure';if(s.stage===2){s.crew=true;s.stage=3;return 'escort';}if(Math.hypot(s.crewX-stations[3].x,s.crewZ-stations[3].z)>3.5)return 'wait';s.won=true;s.stage=4;return 'success';}
return {create,move,tick,service,interact,target,near,clear,stations,steps,barriers,powerSequence};
});

