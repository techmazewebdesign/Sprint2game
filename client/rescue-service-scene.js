/* 3D tool manipulation workbench. Rendered with the mission's existing WebGL context. */
(function(g){
'use strict';
const T=g.THREE,M=g.RescueMission;
function create(kind,state,canvas){
const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.6,2.6,3,-3,.1,30),parts=new Map(),geos=[],mats=[],textures=[],ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),0),point=new T.Vector3();
scene.background=new T.Color(0x101c25);camera.position.set(.55,.38,10);camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xd3e8fa,0x293443,.65));const key=new T.DirectionalLight(0xffeed9,1.30);key.position.set(-4,5,7);scene.add(key);const rim=new T.DirectionalLight(0x81bfff,.45);rim.position.set(4,-2,3);scene.add(rim);
function g0(geo){geos.push(geo);return geo;}
const cube=g0(new T.BoxGeometry(1,1,1)),cylinder=g0(new T.CylinderGeometry(1,1,1,32)),sphere=g0(new T.SphereGeometry(1,20,12)),torus=g0(new T.TorusGeometry(1,.08,8,40)),ringG=g0(new T.RingGeometry(.88,1,40));
function material(c,metal=.35,rough=.48,em=0){let m=new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,emissive:em,emissiveIntensity:em?.6:0});mats.push(m);return m;}
const steel=material(0x899ca8,.72,.24),alloy=material(0x3d4c55,.46,.48),dark=material(0x101c25,.29,.62),black=material(0x10171c,.2,.83),rubber=material(0x26323b,.05,.92),orange=material(0xc26619,.25,.49),red=material(0xe45548,.35,.48,0xb02b24),green=material(0x65e5b3,.25,.35,0x30a37d),blue=material(0x56b5d7,.35,.36,0x194868),copper=material(0xb5794c,.7,.27),ivory=material(0xe4e3d6,.18,.5);
const brushed=document.createElement('canvas');brushed.width=256;brushed.height=128;const ctx=brushed.getContext('2d');ctx.fillStyle='#c1c8cc';ctx.fillRect(0,0,256,128);let seed=21;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}for(let i=0;i<4600;i++){ctx.fillStyle=random()>.5?'rgba(52,70,82,.10)':'rgba(255,255,255,.13)';ctx.fillRect(random()*256,random()*128,random()*24+1,1);}let brushTex=new T.CanvasTexture(brushed);brushTex.encoding=T.sRGBEncoding;textures.push(brushTex);steel.map=brushTex;alloy.map=brushTex;
function m(geo,mat,parent,x,y,z,sx,sy,sz,rot=null){let o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);if(rot)o.rotation.set(...rot);parent.add(o);return o;}
const b=(mat,p,x,y,z,w,h,d)=>m(cube,mat,p,x,y,z,w,h,d);
const cyl=(mat,p,x,y,z,r,h,rot=[Math.PI/2,0,0])=>m(cylinder,mat,p,x,y,z,r,h,r,rot);
function beveled(w,h,d,r=.075){let s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return g0(new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025,curveSegments:4}));}
function plate(mat,p,x,y,z,w,h,d,r){return m(beveled(w,h,d,r),mat,p,x,y,z,1,1,1);}
function group(id,x,y,z=.18){let a=new T.Group();a.position.set(x,y,z);scene.add(a);if(id)parts.set(id,a);return a;}
function label(text,x,y,w=.7,color='#b5d2df',parent=scene,z=.45){let c=document.createElement('canvas');c.width=512;c.height=100;let ctx=c.getContext('2d');ctx.clearRect(0,0,512,100);let font=54;ctx.font='bold '+font+'px system-ui, sans-serif';let width=ctx.measureText(text).width;if(width>470){font=Math.floor(font*470/width);ctx.font='bold '+font+'px system-ui, sans-serif';}ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,51);let t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;textures.push(t);let ma=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});mats.push(ma);let q=new T.Mesh(g0(new T.PlaneGeometry(w,w*.195)),ma);q.position.set(x,y,z);parent.add(q);return q;}
function screw(parent,x,y,z=.32,rad=.08){let a= new T.Group();a.position.set(x,y,z);parent.add(a);cyl(steel,a,0,0,0,rad,.07);b(black,a,0,0,.043,rad*1.35,.025,.02);b(black,a,0,0,.043,.025,rad*1.35,.02);return a;}
function frame(){plate(dark,scene,0,0,-.32,4.32,4.38,.22,.16);plate(alloy,scene,0,0,-.11,4.16,4.23,.12,.13);plate(dark,scene,0,.33,.03,3.8,2.9,.12,.08);plate(black,scene,0,-1.55,.02,3.8,.78,.12,.08);for(let x of [-1.96,1.96])for(let y of [-1.99,1.99])screw(scene,x,y,.095,.075);for(let x of [-1.72,1.72]){b(steel,scene,x,.31,.16,.07,2.64,.08);for(let i=0;i<8;i++)b(black,scene,x,.31+i*.155-.54,.22,.055,.052,.025);}label(kind==='circuit'?'AUX BUS  /  A7':'O₂ REGULATOR  /  B2',0,1.99,3.1,'#e3eff4',scene,.27);label('SERVICE TRAY',0,-2.02,1.2,'#acbdc6',scene,.27);}
frame();
let lever,failed,spare,driver,probe,lock,indicator,valve,wrench,needle,gauge;
function cartridge(id,x,y,isFailed){let a=group(id,x,y,.32);plate(isFailed?dark:alloy,a,0,0,0,.83,1.02,.16,.08);plate(isFailed?black:steel,a,0,0,.17,.69,.83,.09,.06);for(let i=0;i<5;i++){b(isFailed?rubber:copper,a,-.24+i*.12,.41,.19,.076,.13,.10);b(black,a,-.24+i*.12,-.36,.24,.065,.09,.03);}plate(isFailed?red:green,a,0,.13,.28,.40,.16,.025);label(isFailed?'FAULT':'SPARE',0,-.16,.60,'#dfecf2',a,.31);return a;}
if(kind==='circuit'){
b(black,scene,-1.21,.84,.15,.57,.99,.12);b(steel,scene,-1.21,.83,.23,.09,.81,.07);label('ISOLATOR',-1.21,1.52,1.00);label('ON',-1.21,1.30,.45);label('OFF',-1.21,.28,.45);
lever=group('lever',-1.21,1.12,.33);plate(orange,lever,0,0,0,.43,.27,.11,.06);for(let i=0;i<4;i++)b(dark,lever,-.13+i*.085,0,.13,.035,.16,.025);
plate(black,scene,.07,.45,.17,1.04,1.25,.1);for(let x of [-.29,.43])for(let y of [-.02,.91])cyl(copper,scene,x,y,.28,.065,.08);label('CARTRIDGE BAY',.07,1.23,1.5);
failed=cartridge('failed',.07,.45,true);spare=cartridge('spare',.07,-1.43,false);failed.scale.setScalar(.9);spare.scale.setScalar(.9);
plate(dark,scene,-1.16,-1.42,.16,.91,.72,.09);label('DISCARD',-1.16,-1.94,.83);label('REPLACEMENT',.07,-1.94,1.25);
lock=screw(scene,1.18,.45,.38,.16);label('LOCK',1.18,.85,.66);plate(black,scene,1.18,1.25,.17,.52,.52,.12);cyl(copper,scene,1.18,1.25,.30,.15,.08);cyl(dark,scene,1.18,1.25,.365,.075,.05);label('TEST',1.18,1.60,.58);
driver=group('driver',1.18,-1.38,.37);cyl(steel,driver,0,-.13,.02,.055,.43,[0,0,0]);plate(orange,driver,0,-.47,.05,.25,.36,.15,.05);for(let i=0;i<3;i++)b(rubber,driver,0,-.38-i*.095,.22,.21,.043,.025);label('DRIVER',1.18,-1.94,.86);
probe=group('probe',1.18,-1.38,.42);cyl(steel,probe,0,-.11,.02,.036,.25,[0,0,0]);plate(red,probe,0,-.31,.04,.22,.32,.13,.05);b(black,probe,0,-.53,.08,.08,.14,.08);indicator=plate(red,scene,-1.14,-.27,.20,.63,.18,.035);label('BUS STATUS',-1.14,-.57,.96);
for(let x of [-.55,.69]){b(copper,scene,x,-.4,.15,.055,.63,.05);b(steel,scene,x,-.68,.22,.21,.09,.03);}
}else{
for(let x of [-1.38,1.38]){cyl(steel,scene,x,.15,.16,.29,2.2,[0,0,0]);for(let y of [-.66,.92])cyl(alloy,scene,x,y,.17,.35,.17,[0,0,0]);b(copper,scene,x,-.76,.21,.55,.16,.12);}
b(steel,scene,0,.26,.18,2.6,.38,.2);cyl(alloy,scene,0,.26,.31,.54,.24);cyl(steel,scene,0,.26,.48,.38,.16);
valve=group('valve',0,.26,.62);m(torus,orange,valve,0,0,0,.42,.42,.42);for(let i=0;i<3;i++){let q=b(orange,valve,0,0,.01,.78,.066,.085);q.rotation.z=i*Math.PI/3;}cyl(steel,valve,0,0,.06,.12,.12);
gauge=group('gauge',0,1.30,.33);cyl(steel,gauge,0,0,0,.61,.17);cyl(ivory,gauge,0,0,.11,.54,.05);for(let i=0;i<11;i++){let a=(-Math.PI*.75+i*Math.PI*1.5/10),x=Math.sin(a)*.42,y=Math.cos(a)*.42;let q=b(i>7?green:black,gauge,x,y,.15,.035,.10,.018);q.rotation.z=-a;}needle=new T.Group();needle.position.z=.19;gauge.add(needle);b(red,needle,0,.20,0,.035,.43,.025);cyl(dark,gauge,0,0,.20,.057,.055);label('O₂ PRESSURE',0,1.98,1.65);label('SAFE RANGE',0,.68,.92,'#93e7bc',gauge,.18);
wrench=group('wrench',0,-1.34,.4);plate(steel,wrench,0,-.48,0,.24,.96,.15,.075);m(torus,steel,wrench,0,0,.08,.22,.22,.22);plate(rubber,wrench,0,-.55,.15,.19,.56,.035,.05);cyl(steel,wrench,0,-.94,.10,.078,.075);label('PRESSURE WRENCH',0,-1.97,1.75);
}
const ringMat=new T.MeshBasicMaterial({color:0xffcb79,toneMapped:false,transparent:true,opacity:.9,depthWrite:false});mats.push(ringMat);const targetMat=new T.MeshBasicMaterial({color:0x7de3bd,toneMapped:false,transparent:true,opacity:.85,depthWrite:false});mats.push(targetMat);let sourceRing=new T.Mesh(ringG,ringMat),destRing=new T.Mesh(ringG,targetMat);scene.add(sourceRing,destRing);sourceRing.position.z=1.15;destRing.position.z=1.14;
let drag=null,lastInfo='',feedback='',feedbackUntil=0;
function spec(){
if(kind==='circuit'){let op=M.powerSequence[state.power.length],data={
isolate:{id:'lever',a:[-1.21,1.12],b:[-1.21,.55],r:.28,step:'1 / 6',tool:'Isolator',hint:'Drag the orange lever down into OFF.'},
fitDriver:{id:'driver',a:[1.18,-1.38],b:[1.18,.45],r:.72,step:'2 / 6',tool:'Insulated driver',hint:'Drag the screwdriver tip onto the lock.'},
unlock:{id:'driver',a:[1.18,.45],r:.85,turn:true,step:'3 / 6',tool:'Insulated driver',hint:'Drag the screwdriver handle around the lock to loosen it.'},
remove:{id:'failed',a:[.07,.45],b:[-1.16,-1.42],r:.48,step:'4 / 6',tool:'Module extraction',hint:'Pull the faulty cartridge into the discard tray.'},
insert:{id:'spare',a:[.07,-1.43],b:[.07,.45],r:.48,step:'5 / 6',tool:'Replacement cartridge',hint:'Slide the spare cartridge into the empty bay.'},
verify:{id:'probe',a:[1.18,-1.38],b:[1.18,1.25],r:.55,step:'6 / 6',tool:'Diagnostic probe',hint:'Connect the red diagnostic probe to the TEST port.'}
}[op];return data?{op,...data}:null;}
return !state.wrench?{op:'fitWrench',id:'wrench',a:[0,-1.34],b:[0,.26],r:.98,step:'1 / 2',tool:'Pressure wrench',hint:'Drag the wrench head onto the regulator valve.'}:{op:'turn',id:'wrench',a:[0,.26],r:1.15,turn:true,step:'2 / 2',tool:'Pressure wrench',hint:'Drag the wrench handle around the valve until the gauge is in the safe range.'};
}
function pos(o,x,y){o.position.x=x;o.position.y=y;}
function sync(){let s=spec();if(kind==='circuit'){
const n=state.power.length;pos(lever,-1.21,n>=1?.55:1.12);pos(failed,n>=4?-1.16:.07,n>=4?-1.42:.45);pos(spare,.07,n>=5?.45:-1.43);pos(driver,1.18,n>=2&&n<3?.45:-1.38);driver.rotation.z=n>=3?0:state.driverTurn*3.4;driver.visible=n<5;probe.visible=n>=5;pos(probe,1.18,n>=6?1.25:-1.38);lock.rotation.z=state.driverTurn*3.4;indicator.material=n>=6?green:n>=5?blue:red;spare.visible=true;failed.visible=true;
}else{pos(wrench,0,state.wrench?.26:-1.34);wrench.rotation.z=state.wrench?-state.pressure*5.2:0;valve.rotation.z=-state.pressure*5.2;needle.rotation.z=Math.PI*.75-state.pressure*Math.PI*1.5;}
if(drag&&!drag.turn){let o=parts.get(drag.spec.id);pos(o,drag.x,drag.y);}
sourceRing.visible=!!s&&!drag;destRing.visible=!!s&&!!s.b;if(s){sourceRing.position.set(s.a[0],s.a[1],1.15);sourceRing.scale.setScalar(s.turn?.55:Math.min(.42,s.r));if(s.b){destRing.position.set(s.b[0],s.b[1],1.14);destRing.scale.setScalar(.29);}}
}
function resize(){let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;let a=w/h,halfW=Math.max(2.42,a*(h<500?2.62:2.83)),halfH=halfW/a;camera.left=-halfW;camera.right=halfW;camera.top=halfH;camera.bottom=-halfH;camera.updateProjectionMatrix();camera.updateMatrixWorld();}
function worldXY(e){let r=canvas.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},camera);ray.ray.intersectPlane(plane,point);return [point.x,point.y];}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function down(e){let s=spec(),q=worldXY(e);if(!s||dist(q,s.a)>s.r+(s.turn?.12:.08))return false;if(s.turn&&dist(q,s.a)<.12)return false;drag={spec:s,turn:!!s.turn,start:q,x:s.a[0],y:s.a[1],angle:Math.atan2(q[1]-s.a[1],q[0]-s.a[0])};return true;}
function move(e){if(!drag)return;let q=worldXY(e),s=drag.spec;if(drag.turn){let angle=Math.atan2(q[1]-s.a[1],q[0]-s.a[0]),delta=Math.atan2(Math.sin(angle-drag.angle),Math.cos(angle-drag.angle));drag.angle=angle;if(dist(q,s.a)>.14&&Math.abs(delta)<1.9){M.service(state,s.op,Math.abs(delta)/(s.op==='unlock'?3.4:5.2));if(spec()?.op!==s.op){drag=null;feedback='Locked in position.';feedbackUntil=performance.now()+1200;}}}else{drag.x=s.a[0]+q[0]-drag.start[0];drag.y=s.a[1]+q[1]-drag.start[1];}}
function up(cancel=false){if(!drag)return;let d=drag;drag=null;if(cancel||d.turn)return;let ok=dist([d.x,d.y],d.spec.b)<.37&&M.service(state,d.spec.op);feedback=ok?'Component seated.':'Align with the green target and release.';feedbackUntil=performance.now()+1700;}
function px(a){let v=new T.Vector3(a[0],a[1],0).project(camera),rect=canvas.getBoundingClientRect();return {x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2};}
function diagnostics(){let s=spec();if(!s)return null;return {op:s.op,from:px(s.a),to:s.b?px(s.b):null,turn:s.turn?Array.from({length:25},(_,i)=>px([s.a[0]+Math.sin(i*.32)*.64,s.a[1]-Math.cos(i*.32)*.64])):null};}
function info(){let s=spec();return {step:s?.step||'Complete',tool:s?.tool||'Service complete',hint:performance.now()<feedbackUntil?feedback:s?.hint||'Returning to deck',progress:kind==='pressure'?state.pressure:state.power.length/6};}
function render(r,t){sync();sourceRing.material.opacity=.65+.25*Math.sin(t*.005);r.render(scene,camera);}
resize();sync();return {resize,render,down,move,up,info,diagnostics,dispose:()=>{geos.forEach(o=>o.dispose());mats.forEach(o=>o.dispose());textures.forEach(o=>o.dispose());}};
}
g.RescueServiceScene={create};
})(window);

