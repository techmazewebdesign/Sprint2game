/* Rescue Protocol: original real-time 3D renderer for the existing rescue simulation.
   The simulation remains authoritative; this module handles only camera, geometry and picking. */
(function(root){
'use strict';
const A=root.RescueAdventure, T=root.THREE, CELL=2;
const cameraModes=['survey','follow','eye','map'];
const worlds={
 ocean:{sky:0x061924,fog:0x15434b,floor:0x4f6b70,alternate:0x3c5960,wall:0x496b72,trim:0x55e1dc,metal:0x536d76,light:0xa8e5e3,accent:0x55e1dc,architecture:'Hadal • submerged pressure chambers and pump assemblies'},
 wind:{sky:0x8da3b6,fog:0xa2b4c0,floor:0x6b737a,alternate:0x505c63,wall:0x65727a,trim:0xf2ce86,metal:0x647580,light:0xffe6c6,accent:0xf2ce86,architecture:'Tempest • mountain turbine and generator hall'},
 studio:{sky:0x151c29,fog:0x253147,floor:0x876f66,alternate:0x715b58,wall:0x5c5364,trim:0xfab9a2,metal:0x4c566c,light:0xffe0c9,accent:0xfab9a2,architecture:'Interview studio • desks & feedback consoles'},
 machine:{sky:0x101927,fog:0x253744,floor:0x42545b,alternate:0x36464e,wall:0x4b6269,trim:0xffcf69,metal:0x405b66,light:0xe9f3f5,accent:0xffcf69,architecture:'Intelligence engine • intake, retrieval, tool bus, QA chambers'},
 city:{sky:0x18202d,fog:0x263344,floor:0x765d4c,alternate:0x665145,wall:0x65514a,trim:0xf9bd79,metal:0x3e5260,light:0xffdaa8,accent:0xffbd6b,architecture:'Bellwether • timber & brick'},
 archive:{sky:0x101e29,fog:0x132e37,floor:0x2d4d53,alternate:0x29434b,wall:0x3c6567,trim:0x6ab8a0,metal:0x334a54,light:0xa6fbe3,accent:0x68e9bd,architecture:'Data center • racks & coolant'},
 bridge:{sky:0x344c65,fog:0x5c7893,floor:0x52667c,alternate:0x42566b,wall:0x374b61,trim:0xffc15e,metal:0x526e89,light:0xbfe3ff,accent:0x83caff,architecture:'Harbor • steel & water'},
 clinic:{sky:0x28213b,fog:0x34304a,floor:0x697b87,alternate:0x586976,wall:0x718797,trim:0xd9b7ff,metal:0x4d6374,light:0xdde8ff,accent:0xd6aeff,architecture:'Research wing • glass & clinical modules'},
 station:{sky:0x050b1b,fog:0x15233e,floor:0x455b70,alternate:0x36485e,wall:0x576a85,trim:0x80e5ff,metal:0x5b7188,light:0x9fe5ff,accent:0x7ee8ff,architecture:'Asteria • pressurized modules'},
 satellite:{sky:0x060b1e,fog:0x111f38,floor:0x616d86,alternate:0x4e5e75,wall:0x6e7c91,trim:0xffd184,metal:0x7b879e,light:0xc2dcff,accent:0xffdf85,architecture:'Helios • orbital service deck'}
};
function direction(dx,dy,heading){let a=heading*Math.PI/2,c=Math.cos(a),s=Math.sin(a);return [dx*c-dy*s,dx*s+dy*c].map(n=>Math.abs(n)<1e-10?0:n);}

function mount(parent,mission,callbacks={}){
 const {w:W,h:H}=A.sizes(mission);function point(x,y){return [(x-(W-1)/2)*CELL,(y-(H-1)/2)*CELL];}
 if(!T||!T.WebGLRenderer||!parent)throw Error('WebGL renderer unavailable');
 let renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
 renderer.setPixelRatio(Math.min(1.5,root.devicePixelRatio||1));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=false;
 let canvas=renderer.domElement;canvas.className='rp-webgl';canvas.tabIndex=0;canvas.setAttribute('aria-label','Interactive 3D environment. Tap a floor tile or objective to move; use arrow keys and camera controls.');parent.appendChild(canvas);
 let scene=new T.Scene(),theme=worlds[mission.zone]||worlds.city,space=mission.zone==='station'||mission.zone==='satellite',outdoor=mission.zone==='bridge'||mission.zone==='satellite';scene.background=new T.Color(theme.sky).convertSRGBToLinear();scene.fog=new T.FogExp2(new T.Color(theme.fog).convertSRGBToLinear(),space?.005:.007);
 let camera=new T.PerspectiveCamera(54,1,.08,300),ray=new T.Raycaster(),pointer=new T.Vector2(),floorPlane=new T.Plane(new T.Vector3(0,1,0),-.025),floorHit=new T.Vector3(),grid=A.grid(mission);
 let geometry=new Map(),materials=new Map(),textures=[],pickables=[],walls=[],all=[],animated=[],markers=[],fieldModels=[],gateModels=[],obstacleModels=[],hazards=[],special=[],actor,crew,destroyed=false,lastWidth=0,lastHeight=0,mode='survey',heading=0,lastMode='',lastHeading=-1,viewReady=false,previousPos=null,face=0,lastState=null,frameCount=0,drag=null;
 const terrain=new T.Group();scene.add(terrain);
 // Original procedural surface maps: brushed steel, rubber tread and painted panel wear.
 function surface(kind){let c=document.createElement('canvas');c.width=c.height=128;let x=c.getContext('2d'),seed=kind==='deck'?527:kind==='wall'?892:721;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};x.fillStyle='#b8b8b8';x.fillRect(0,0,128,128);for(let i=0;i<1800;i++){let px=rnd()*128,py=rnd()*128,v=Math.floor(110+rnd()*100);x.fillStyle='rgba('+v+','+v+','+v+',.20)';x.fillRect(px,py,kind==='steel'?4+rnd()*22:1+rnd()*3,1);}if(kind==='deck'){x.strokeStyle='#858585';x.lineWidth=2;for(let i=0;i<128;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,128);x.stroke();}for(let a=8;a<128;a+=16)for(let b=8;b<128;b+=16){x.fillStyle='#e2e2e2';x.fillRect(a-3,b-1,6,2);}}else if(kind==='wall'){x.strokeStyle='#757575';x.strokeRect(4,4,120,120);for(let a of [9,119])for(let b of [9,119]){x.fillStyle='#656565';x.beginPath();x.arc(a,b,3,0,Math.PI*2);x.fill();}}else{for(let i=0;i<128;i+=6){x.fillStyle='rgba(255,255,255,.14)';x.fillRect(0,i,128,1);}}let tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textures.push(tex);return tex;}
 const deckTex=surface('deck'),wallTex=surface('wall'),steelTex=surface('steel');
 // A small original studio-light environment provides metallic reflections without downloading assets.
 let faces=[];for(let i=0;i<6;i++){let c=document.createElement('canvas');c.width=c.height=64;let x=c.getContext('2d'),g=x.createLinearGradient(0,0,64,64);g.addColorStop(0,i===2?'#e7edf1':'#4d6779');g.addColorStop(.54,'#8596a0');g.addColorStop(1,'#172a38');x.fillStyle=g;x.fillRect(0,0,64,64);x.fillStyle='rgba(255,249,230,.8)';x.fillRect(i%2?7:37,7,18,3);faces.push(c);}let reflection=new T.CubeTexture(faces);reflection.needsUpdate=true;scene.environment=reflection;textures.push(reflection);
 function finishMaterial(m,tex,metal,bump){m.map=tex;m.bumpMap=tex;m.bumpScale=bump;m.metalness=metal;m.roughness=metal>.4?.34:.68;m.envMapIntensity=metal>.4?.60:.24;m.needsUpdate=true;return m;}

 const mat=(color,emissive=0,opacity=1,rough=.8)=>{let key=[color,emissive,opacity,rough].join(':');if(!materials.has(key)){let m=new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:rough,metalness:rough<.5?.24:.08,emissive:new T.Color(emissive).convertSRGBToLinear(),emissiveIntensity:emissive?.85:0,transparent:opacity<1,opacity,depthWrite:opacity>=1});if(!emissive&&opacity===1){if(color===theme.floor||color===theme.alternate)finishMaterial(m,deckTex,.28,.022);else if(color===theme.wall)finishMaterial(m,wallTex,.18,.018);else if(color===theme.metal||[0x718792,0x80939a,0x9cb0bc,0xb7cad5,0xa6bac4,0x6d8895,0x596c74,0x62747f,0x8897a5].includes(color))finishMaterial(m,steelTex,.56,.014);}materials.set(key,m);}return materials.get(key);};
 const G=(type,...args)=>{let key=type+args.join(':');if(!geometry.has(key)){let C={box:T.BoxGeometry,cyl:T.CylinderGeometry,sphere:T.SphereGeometry,torus:T.TorusGeometry,plane:T.PlaneGeometry,cone:T.ConeGeometry}[type];geometry.set(key,new C(...args));}return geometry.get(key);};
 function mesh(geo,material,x,y,z,parent=terrain){let o=new T.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o;}
 const box=(x,y,z,w,h,d,color,em=0,parent=terrain,opacity=1)=>mesh(G('box',w,h,d),mat(color,em,opacity),x,y,z,parent);
 const cyl=(x,y,z,r,h,color,em=0,parent=terrain,r2=r)=>mesh(G('cyl',r,r2,h,10,1),mat(color,em),x,y,z,parent);
 const sphere=(x,y,z,r,color,em=0,parent=terrain)=>mesh(G('sphere',r,14,9),mat(color,em),x,y,z,parent);
 const ring=(x,y,z,r,t,color,parent=terrain)=>{let o=mesh(G('torus',r,t,5,32),mat(color,color),x,y,z,parent);o.rotation.x=-Math.PI/2;return o;};
 const group=(x,y,z,parent=terrain)=>{let o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;};
 const light=new T.HemisphereLight(theme.light,0x243146,.85);scene.add(light);
 let key=new T.DirectionalLight(theme.light,1.45);key.position.set(-11,20,13);scene.add(key);
 let rim=new T.DirectionalLight(space?0x729cff:0x87b2cd,.85);rim.position.set(13,9,-14);scene.add(rim);let headlamp=new T.SpotLight(0xfff0cf,1.8,14,Math.PI/5,.62,1.5);scene.add(headlamp,headlamp.target);
 // Instanced slabs keep a whole map under a few hundred draw calls even on small phones.
 function floorBatch(cells,color){if(!cells.length)return;let o=new T.InstancedMesh(G('box',CELL-.045,.16,CELL-.045),mat(color),cells.length),dummy=new T.Object3D();cells.forEach(([x,y],i)=>{let [X,Z]=point(x,y);dummy.position.set(X,-.08,Z);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});o.instanceMatrix.needsUpdate=true;terrain.add(o);}
 let even=[],odd=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(grid[y][x]==='wall')continue;((x+y)%2?even:odd).push([x,y]);}
 floorBatch(even,theme.floor);floorBatch(odd,theme.alternate);
 // A beveled foundation and distant scenery make the facility a real place, not a floating grid.
 box(0,-.52,0,W*CELL-.4,.75,H*CELL-.4,space?0x222e43:theme.metal);
 if(mission.zone==='bridge'){
  let water=mesh(G('plane',180,180),mat(0x244962,0x07121c,1,.3),0,-2.1,0);water.rotation.x=-Math.PI/2;
  for(let i=0;i<18;i++){let x=i%9*13-52,z=Math.floor(i/9)*34-34;box(x,-1.7,z,9,.035,.15,0x597c93,0x122937);}
  for(let side of [-1,1]){for(let x of [-11,0,11]){box(x,-2,side*9.5,.9,3.8,.9,0x273b4f);box(x,-.95,side*9.5,3.8,.35,1.3,0x43596b);}}
  for(let i=0;i<9;i++){let x=-40+i*10,h=4+(i*7%11);box(x,h/2-2,-30,6,h,8,0x34506b);}
 }
 if(mission.zone==='ocean'){
  let waterfloor=mesh(G('plane',150,150),mat(0x1d4147),0,-5,0);waterfloor.rotation.x=-Math.PI/2;
  for(let i=0;i<16;i++){let a=i*2.39996,x=Math.cos(a)*(23+i%4*3),z=Math.sin(a)*(22+i%3*3),rock=mesh(G('sphere',2+i%3,9,6),mat(0x20363d),x,-4.5,z);rock.scale.set(1.7,.75,1.3);}
  let bubbles=[];for(let i=0;i<120;i++){let a=i*2.39996,b=i%17/17;bubbles.push(Math.cos(a)*(17+i%8),b*14-3,Math.sin(a)*(16+i%7));}let bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(bubbles,3));let cloud=new T.Points(bg,new T.PointsMaterial({color:0x9fe5e8,size:.16,transparent:true,opacity:.38}));scene.add(cloud);all.push(cloud);
 }
 if(mission.zone==='wind'){
  for(let i=0;i<11;i++){let x=-40+i*8,z=-28-(i%3)*7,h=12+i%4*4,c=cyl(x,h/2-4,z,0,h,0x71899a,0,terrain,8+i%4);c.rotation.y=i*.4;}
  for(let i=0;i<4;i++){let x=-30+i*20,z=-18-i%2*9,g=group(x,0,z);cyl(0,7,0,.32,14,0xb9c9d2,0,g,.7);let hub=group(0,14,0,g);let rotor=cyl(0,0,0,.35,.55,0xd4e0e5,0,hub);rotor.rotation.x=Math.PI/2;for(let k=0;k<3;k++){let blade=group(0,0,0,hub);blade.rotation.z=k*Math.PI*2/3;let arm=box(0,2.1,0,.34,4.0,.11,0xdce5ea,0,blade);arm.rotation.z=.12;}animated.push(hub);}
 }
 if(!space&&!outdoor&&mission.zone!=='ocean'&&mission.zone!=='wind'){box(0,-.82,0,160,.28,160,mission.zone==='city'?0x29303c:0x172b38);for(let i=0;i<9;i++){let h=3+i%4*2;box(-26+i*7,h/2,-25,5,h,5,0x263745);}}
 if(space){
  let positions=[];for(let i=0;i<340;i++){let theta=i*2.399963,cy=1-2*(i+.5)/340,r=Math.sqrt(1-cy*cy);positions.push(Math.cos(theta)*r*110,cy*90+18,Math.sin(theta)*r*110);}
  let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));let stars=new T.Points(geo,new T.PointsMaterial({color:0xcce7ff,size:.45,sizeAttenuation:true}));scene.add(stars);all.push(stars);
  let earthGroup=group(-48,-34,-48,scene);sphere(0,0,0,29,0x306aa3,0x101b50,earthGroup);let atmosphere=mesh(G('sphere',29.5,28,18),new T.MeshBasicMaterial({color:0x62baff,transparent:true,opacity:.11,side:T.BackSide}),0,0,0,earthGroup);all.push(atmosphere);
  // Sparse original continents and cloud streaks on the globe.
  for(let i=0;i<15;i++){let a=i*2.4,b=.3+((i*37)%120)/100,r=29.2;let o=mesh(G('sphere',1.8+i%4,8,6),mat(i%2?0x6d937c:0xc2d7d9),Math.sin(b)*Math.cos(a)*r,Math.cos(b)*r,Math.sin(b)*Math.sin(a)*r,earthGroup);o.scale.set(1,.38,.9);}
  if(mission.zone==='satellite'){
   // Real silhouette: a central bus and extended solar arrays outside the walkable deck.
   for(let side of [-1,1]){let arm=group(side*19,-.4,0);box(0,0,0,10,.5,1.1,0xb7c7d7,0,arm);for(let i=0;i<3;i++){box(side*(3+i*4.4),.15,0,4.2,.22,10.6,0x536e9a,0,arm);for(let j=0;j<5;j++)for(let k=0;k<2;k++)box(side*(3+i*4.4)+(k-.5)*1.95,.29,(j-2)*2.02,1.83,.08,1.88,0x28588c,0x142954,arm);}}
  }
 }
 // Walls: tall segmented panels in close views and low cutaway geometry in survey.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(grid[y][x]!=='wall')continue;let [X,Z]=point(x,y),edge=x===0||x===W-1||y===0||y===H-1;
  let g=group(X,0,Z),h=(outdoor&&edge)?.85:mission.zone==='machine'?3.2:edge&&space?2.45:2.55;
  box(0,h/2,0,CELL-.06,h,CELL-.06,theme.wall,0,g);
  box(0,h-.06,0,CELL-.025,.1,CELL-.025,theme.trim,0,g);
  box(0,.14,0,CELL-.02,.13,CELL-.02,theme.metal,0,g);
  if(!outdoor||!edge){
   // Inset wall fascias, not excessive decor. Window banks on exterior orbital walls.
   if((space||mission.zone==='ocean')&&edge&&((x+y)%3!==0)){let front=y===0||y===H-1;let inset=box(0,1.44,0,front?1.63:1.99,.92,front?1.99:1.63,0x153950,0x16465c,g);box(0,2.02,0,front?1.8:1.99,.08,front?1.99:1.8,theme.trim,theme.trim,g);}
   else if(mission.zone==='city'){box(0,.75,0,2.01,.07,2.01,0x3c302d,0,g);box(0,1.5,0,2.01,.07,2.01,0x3c302d,0,g);}
   else if(mission.zone==='clinic'){box(0,1.4,0,2.01,.08,2.01,0x9ebbc3,0,g);}
   else if(mission.zone==='archive'||space){box(0,1.85,0,2.01,.065,2.01,theme.trim,theme.trim,g);}
  }
  walls.push({g,h,x,y,edge});
 }
 if(mission.zone==='machine'){
  for(let x of [5,11,17]){let [X,Z]=point(x,6);for(let k of [-1,1]){let g=group(X,0,Z+k*9);let cylinder=cyl(0,2.4,0,.48,4.8,0x80939a,0,g);let cap=cyl(0,4.8,0,.76,.35,theme.accent,0,g);for(let z of [1.4,2.7,4.1])cyl(0,z,0,.56,.14,0x33444d,0,g);}let overhead=cyl(X,4.9,0,.44,H*CELL-4,0x81979e);overhead.rotation.x=Math.PI/2;walls.push({g:overhead,edge:true});}
  for(let x of [3,8,14,20]){let [X,Z]=point(x,1);let g=group(X,0,Z);box(0,1.4,0,2.1,2.8,1.2,theme.metal,0,g);box(0,2.1,.65,1.6,.38,.15,theme.accent,theme.accent,g);for(let k=0;k<4;k++)box(-.7+k*.46,.95,.66,.28,.7,.13,0x1e3741,0x0d2935,g);}
 }
 // Overhead structures appear in the eye-level view; survey and follow remain navigable cutaways.
 let ceiling=group(0,0,0);ceiling.visible=false;
 if(!outdoor){let y=mission.zone==='machine'?4.6:3.05;box(0,y+.18,0,W*CELL-.4,.26,H*CELL-.4,theme.wall,0,ceiling);
  for(let xx=1;xx<W-1;xx+=3){let [X,Z]=point(xx,Math.floor(H/2));box(X,y-.05,Z,.30,.13,H*CELL-4,theme.metal,0,ceiling);for(let zz=2;zz<H-1;zz+=4){let [U,V]=point(xx,zz);box(U,y-.15,V,.9,.09,1.35,theme.light,theme.light,ceiling);}}
 }
 if(mission.zone==='station'||mission.zone==='ocean'){
  // Pressure bulkheads and conduit trays frame the actual walkable connections.
  for(let [x,y] of mission.doors){if(![5,10,15].includes(x))continue;let [X,Z]=point(x,y),g=group(X,0,Z);for(let k of [-1,1]){box(0,1.48,k*.94,.48,2.96,.14,0xa5b7c3,0,g);box(0,2.74,k*.86,.52,.45,.32,theme.metal,0,g);}box(0,3.0,0,.49,.18,2.04,0xa5b7c3,0,g);box(0,2.89,0,.51,.08,1.3,0x8ddfff,0x4ab7df,g);}
  for(let x of [3,8,13,18]){let [X,Z]=point(x,7),g=group(X,0,Z,ceiling);for(let k of [-1,1]){let pipe=cyl(k*.42,2.75,0,.12,22,0x9fb8c8,0,g);pipe.rotation.x=Math.PI/2;for(let z=-10;z<=10;z+=4)box(k*.42,2.75,z,.34,.30,.15,0x435565,0,g);}}
 }
 if(mission.zone==='machine'){
  // Industrial processing chambers: physical bus bars, axles, pressure cylinders and animated gears.
  for(let x of [3,8,14,20]){let [X,Z]=point(x,6);let aisle=group(X,0,Z);
   for(let z of [-3,3]){box(0,.045,z,5.1,.07,.17,0xe4b969,0x7d4920,aisle);box(0,.045,z+.3,5.1,.07,.10,0xa9bbc0,0,aisle);}
   let motor=group(X-1.6,1.65,Z-3.8);let hub=cyl(0,0,0,.68,.30,0x6d8895,0,motor);hub.rotation.x=Math.PI/2;for(let i=0;i<10;i++){let g=group(0,0,0,motor);g.rotation.z=i*Math.PI/5;box(0,.79,0,.22,.35,.32,theme.accent,0,g);}let center=cyl(0,0,.2,.26,.23,0x30414d,0,motor);center.rotation.x=Math.PI/2;animated.push(motor);
  }
  for(const [x,z] of [[4,2],[9,9],[16,2],[20,10]]){let [X,Z]=point(x,z);let stack=group(X-.4,0,Z-.45);let c=cyl(0,1.3,0,.44,2.6,0x6e8d95,0,stack);for(let y of [.4,1.4,2.4])cyl(0,y,0,.49,.11,theme.accent,0,stack);box(0,2.9,0,1.0,.38,.65,0x405969,0,stack);}
 }
 // Door frames are open. Beacons emphasize passable connections rather than obstructing them.
 mission.doors.forEach(([x,y])=>{let [X,Z]=point(x,y);let side=grid[y]&&grid[y][x-1]==='wall'&&grid[y][x+1]==='wall';let g=group(X,0,Z);for(let k of [-1,1]){box(side?k*.91:0,1.05,side?0:k*.91,.15,2.1,.15,theme.metal,0,g);box(side?k*.91:0,.35,side?0:k*.91,.18,.10,.18,theme.accent,theme.accent,g);}});
 // Threshold plates, illuminated stripes and props tell six different environmental stories.
 function prop(x,y,kind){let [X,Z]=point(x,y),g=group(X-.48,0,Z-.48);let metal=theme.metal,accent=theme.accent;
  if(kind==='intake'||kind==='turbine'){
   let body=cyl(0,.82,0,.7,1.58,0x596c74,0,g);body.rotation.z=Math.PI/2;let axle=cyl(0,.82,0,.22,1.85,0xb7cad5,0,g);axle.rotation.z=Math.PI/2;for(let i=0;i<8;i++){let wheel=box(0,.82,0,.17,1.56,.19,theme.accent,0,g);wheel.rotation.x=i*Math.PI/4;}box(0,.12,0,1.62,.24,1.2,0x2d3f48,0,g);for(let n=0;n<3;n++){let pipe=cyl(-.68+n*.66,1.62,0,.105,1.05,0xa0b9bd,0,g);pipe.rotation.z=Math.PI/2;}
  }else if(kind==='desk'){
   box(0,.82,0,1.15,.12,.75,0x9b766d,0,g);for(let k of [-1,1])box(k*.48,.4,0,.10,.75,.65,0x42505e,0,g);box(0,1.17,-.22,.72,.48,.07,0x213e50,theme.accent,g);box(0,.93,.1,.58,.04,.22,0x465b68,0,g);box(0,.42,.64,.44,.10,.40,0x7d5965,0,g);box(0,.69,.83,.44,.45,.09,0x7d5965,0,g);
  }else if(kind==='table'){
   box(0,.82,0,1.12,.16,.9,0xb99163,0,g);for(let side of [-1,1])for(let b of [-1,1])box(side*.45,.4,b*.34,.09,.75,.09,0x4b3932,0,g);cyl(0,.94,0,.24,.055,0xe9e1d4,0,g);box(.29,.98,.18,.12,.1,.12,0xaec8d0,0,g);for(let side of [-1,1]){box(side*.78,.46,0,.37,.09,.48,0x654b3e,0,g);box(side*.93,.78,0,.10,.60,.48,0x725743,0,g);}
  }else if(kind==='server'){
   box(0,1.05,0,.95,2.1,.75,0x1b2b36,0,g);for(let j=0;j<7;j++){box(0,.27+j*.25,.395,.78,.16,.045,0x435464,0,g);box(-.27,.27+j*.25,.426,.07,.045,.02,j%3?accent:0xffaa6b,j%3?accent:0xffaa6b,g);}
  }else if(kind==='bed'){
   box(0,.35,0,1.04,.44,1.45,metal,0,g);box(0,.67,0,1.04,.22,1.42,0xc3d8e1,0,g);box(0,.83,-.44,.72,.10,.35,0xf1f6fc,0,g);box(0,.82,.22,1.02,.08,.75,mission.zone==='clinic'?0x8e88ae:0x456f95,0,g);box(-.56,.68,0,.08,.12,1.3,0x93afc4,0,g);
  }else if(kind==='crate'){
   box(0,.38,0,.86,.75,.86,0x9a7850,0,g);box(0,.76,0,.9,.09,.9,0xebbc79,0,g);for(let k of [-1,1])box(k*.30,.4,.45,.09,.75,.055,0x4f453b,0,g);
  }else if(kind==='solar'){
   box(0,.45,0,.17,.9,.17,metal,0,g);box(0,.92,0,1.28,.13,1.08,0x5774a1,0,g);for(let i=0;i<3;i++)for(let j=0;j<3;j++)box((i-1)*.39,1.01,(j-1)*.32,.36,.04,.30,0x28548e,0x15294b,g);
  }else if(kind==='reactor'){
   cyl(0,.48,0,.55,.95,metal,0,g);cyl(0,.99,0,.44,.16,0x3e7680,accent,g);cyl(0,1.10,0,.22,.11,accent,accent,g);ring(0,.92,0,.48,.035,accent,g);
  }else if(kind==='antenna'||kind==='crane'){
   cyl(0,.48,0,.13,.95,metal,0,g);if(kind==='antenna'){let d=mesh(G('sphere',.64,16,8),mat(0xa6b6c8),0,1.1,0,g);d.scale.set(1,.19,1);d.rotation.x=.45;let r=ring(0,1.12,0,.62,.045,accent,g);r.rotation.x=-1.12;cyl(0,1.35,0,.06,.36,0xc4d8ec,0,g);}else{box(.5,1.65,0,1.4,.15,.15,0xf7b64f,0,g);box(1.1,1.15,0,.06,1.0,.07,0xa5b7c8,0,g);}
  }else if(kind==='kitchen'){
   box(0,.5,0,1.35,.97,.86,0x9eaead,0,g);box(0,1.0,0,1.39,.10,.89,0xe4e8e4,0,g);for(let k of [-1,1])cyl(k*.32,1.07,0,.21,.065,0x263746,0,g);box(0,.52,.45,.92,.6,.04,0x2f434a,0,g);
  }else{
   box(0,.52,0,1.05,1.02,.68,metal,0,g);box(0,1.06,0,1.10,.12,.74,0x263a50,0,g);let monitor=box(0,1.39,-.15,.84,.48,.10,0x193747,accent,g);monitor.rotation.x=-.19;box(0,1.16,.22,.68,.06,.27,0x374858,0,g);for(let j=0;j<3;j++)box(-.22+j*.22,.80,.36,.07,.07,.04,accent,accent,g);
  }
  return g;
 }
 mission.props.forEach(p=>prop(...p));
 // Low-profile floor hazard panels; color is not the only signal (stripes & warning icon).
 mission.hazards.forEach(([x,y])=>{let [X,Z]=point(x,y);let g=group(X,.02,Z);box(0,.02,0,1.78,.045,1.78,0x622b38,0x441829,g);for(let i=0;i<4;i++){let st=box(-.68+i*.45,.055,0,.13,.03,1.66,0xe88162,0x8c321e,g);st.rotation.y=.35;}let beacon=cyl(.70,.17,.70,.12,.30,0xff755f,0xff3f30,g);hazards.push(beacon);});
 // Exit gate and objective markers are actual geometry plus crisp, world-space labels.
 function label(text,color,scale=3.2){
  let c=document.createElement('canvas');c.width=512;c.height=112;let ctx=c.getContext('2d');ctx.clearRect(0,0,512,112);ctx.fillStyle='rgba(12,24,39,.95)';ctx.beginPath();if(ctx.roundRect)ctx.roundRect(6,7,500,98,19);else ctx.rect(6,7,500,98);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#f0f7ff';ctx.font='700 36px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';let fit=text.length>25?29:36;ctx.font='700 '+fit+'px system-ui';ctx.fillText(text,256,57,466);let tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;tex.minFilter=T.LinearFilter;textures.push(tex);let spr=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false,depthWrite:false,transparent:true}));spr.scale.set(scale,scale*112/512,1);spr.renderOrder=900;return spr;
 }
 let discoveries3d=[];for(let e of mission.expeditions||[]){let [X,Z]=point(...e.at),g=group(X,0,Z),accent=e.kind==='aid'?0x71e3ba:0xffcb76;box(0,.15,0,1.1,.24,.89,0x24394b,0,g);box(0,.48,0,.94,.46,.73,0x7d919e,0,g);for(let a of [-1,1]){box(a*.38,.48,.39,.09,.43,.06,0x293f4b,0,g);box(a*.38,.76,0,.09,.09,.63,0x384f5c,0,g);}box(0,.76,0,1,.09,.78,0x526c7c,0,g);box(0,.53,.40,.32,.15,.035,accent,accent,g);let tag=label(e.name,'#'+accent.toString(16),2.6);tag.position.set(0,1.37,0);g.add(tag);g.userData.target={x:e.at[0],y:e.at[1],action:'exp:'+e.id};pickables.push(g);discoveries3d.push({e,g,tag});}
 let surge=null;if(mission.patrol?.length){surge=group(0,0,0);box(0,.09,0,1.82,.12,1.82,0x8c2932,0xff3a2a,surge);ring(0,.26,0,.73,.11,0xff8653,surge);cyl(0,.5,0,.12,.8,0xffcc66,0xff6a20,surge);}
 // Interlocked industrial shutters: closed doors actually block passage in the simulation.
 for(let gate of mission.gates||[]){let [X,Z]=point(...gate.at),g=group(X,0,Z),horizontal=grid[gate.at[1]]?.[gate.at[0]-1]==='wall'&&grid[gate.at[1]]?.[gate.at[0]+1]==='wall';if(!horizontal)g.rotation.y=Math.PI/2;
  for(let k of [-1,1])box(k*.92,1.3,0,.18,2.6,.5,theme.metal,0,g);
  box(0,2.64,0,2.1,.23,.5,theme.metal,0,g);let shutter=group(0,0,0,g);
  for(let i=0;i<5;i++)box(0,.27+i*.47,0,1.62,.45,.28,0x596a76,0,shutter);
  for(let k of [-1,1])box(k*.58,1.15,.17,.13,1.9,.05,0xd39844,0,shutter);
  let lamp=box(0,2.65,.3,.43,.12,.1,0xf57b62,0xf57b62,g);gateModels.push({gate,shutter,lamp});
 }
 // Equipment occupies actual moving tiles; motion is not just decorative.
 for(let obstacle of mission.obstacles||[]){let q=point(...obstacle.route[0]),g=group(q[0],0,q[1]);let rotors=[];
  box(0,.29,0,1.38,.22,1.28,0x394857,0,g);for(let x of [-.54,.54])for(let z of [-.45,.45]){let wheel=cyl(x,.18,z,.22,.16,0x151f2c,0,g);wheel.rotation.z=Math.PI/2;rotors.push(wheel);}
  if(obstacle.kind==='cart'){box(0,.69,0,1.12,.64,.85,0xbd8b45,0,g);box(0,1.05,0,1.16,.11,.9,0xd9ae6e,0,g);for(let x of [-.4,.4])box(x,.68,.45,.10,.65,.1,0x334450,0,g);}
  else if(obstacle.kind==='press'){box(0,.75,0,1.1,.66,1.0,0x6a747e,0,g);for(let x of [-.4,.4])cyl(x,1.36,0,.16,1.0,0xb8c3cc,0,g);box(0,1.87,0,1.32,.22,.86,0xc58a44,0,g);cyl(0,1.46,0,.23,.60,0x8897a5,0,g);}
  else{cyl(0,.68,0,.38,.65,0x70818a,0,g);let arm=group(0,.96,0,g);let shoulder=box(.2,.48,0,.24,1.1,.25,0xe6a348,0,arm);shoulder.rotation.z=-.42;let reach=box(.62,.85,0,1.0,.22,.24,0xc48e45,0,arm);box(1.02,.52,0,.15,.65,.15,0x9caab5,0,arm);for(let z of [-.2,.2])box(1.02,.26,z,.13,.30,.13,0x839bab,0,arm);rotors.push(arm);}
  let light=box(0,obstacle.kind==='press'?2.04:1.28,.13,.3,.10,.20,0xff9a5d,0xff6633,g);obstacleModels.push({obstacle,g,rotors,light,last:null});
 }
 function conduit(a,b,groupParent){let [x,z]=point(...a),[u,v]=point(...b),delta=new T.Vector3(u-x,0,v-z),len=delta.length();if(len<.01)return null;let cable=mesh(G('cyl',.055,.055,len,6),mat(0x536675), (x+u)/2,.115,(z+v)/2,groupParent);cable.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return cable;}
 let exitPos=point(...mission.exit),ex=group(exitPos[0],0,exitPos[1]);box(0,.04,0,1.8,.08,1.8,0x276653,0x123e2d,ex);let exitRing=ring(0,.12,0,.72,.045,0x8efdc5,ex);let el=label('SAFE EXIT','#8efdc5',2.55);el.position.set(0,1.55,0);ex.add(el);ex.userData.target={x:mission.exit[0],y:mission.exit[1],action:'exit'};pickables.push(ex);
 mission.tasks.forEach((v,i)=>{let first=v.field?.kind==='route'?v.field.nodes[0].at:v.at,[X,Z]=point(...first),g=group(X,0,Z),base=box(0,.055,0,1.38,.10,1.38,0x25394b,0x1a3246,g),halo=ring(0,.15,0,.65,.055,theme.accent,g),stand=group(.35,0,.35,g);let kind=v.kind==='escort'?'crew':v.kind==='pickup'?'kit':'console';
  if(v.field?.kind==='route'){let f={task:v,nodes:[],cables:[]};for(let j=0;j<v.field.nodes.length;j++){let node=v.field.nodes[j],[U,V]=point(...node.at),part=group(U+.38,0,V+.30);box(0,.10,0,.92,.19,.80,0x344c58,0,part);
   let moving=group(0,.56,0,part),tool=node.tool;
   if(/LEVER|SWITCH|DIAL|WRENCH|LOCKOUT/.test(tool)){cyl(0,-.16,0,.31,.4,0x62747f,0,part);cyl(0,.13,0,.10,.33,0x9cb0bc,0,moving);let handle=box(0,.33,0,.64,.12,.15,0xe7b75d,0,moving);for(let k of [-1,1])cyl(k*.27,.33,0,.10,.13,0x91643b,0,moving);}
   else if(/MODULE|CARTRIDGE|DRIVER/.test(tool)){box(0,.28,0,.76,.45,.67,0x253d4d,0,part);box(0,.13,0,.52,.33,.50,0x9db4bf,0,moving);box(0,.31,0,.56,.07,.53,theme.accent,0,moving);box(0,.07,.29,.26,.08,.04,0x3f5865,0,moving);}
   else{box(0,.30,0,.73,.60,.50,0x445663,0,part);for(let k of [-1,1]){cyl(k*.19,.07,0,.09,.16,0x9db7c7,0,moving);box(k*.19,.22,.03,.13,.13,.16,0xd1a665,0,moving);}box(0,.34,0,.53,.08,.12,0x384b59,0,moving);}
   let lamp=box(0,.94,.06,.27,.12,.15,0xe78367,0xe78367,part);let sparks=group(0,.8,0,part);for(let k=0;k<4;k++){let spark=sphere(Math.cos(k*1.57)*.22,.13+(.06*(k%2)),Math.sin(k*1.57)*.22,.045,0xffdf8b,0xffbd49,sparks);}sparks.visible=false;part.userData.target={x:node.at[0],y:node.at[1],action:'task:'+v.id};pickables.push(part);f.nodes.push({node,part,moving,lamp,sparks});if(j>0)f.cables.push(conduit(v.field.nodes[j-1].at,node.at,terrain));}fieldModels.push(f);}
  else if(v.field?.kind==='align'){let pivot=group(0,.78,0,stand);cyl(0,.3,0,.25,.60,0x718792,0,stand);let bowl=mesh(G('sphere',.64,16,10),mat(0xa6bac4),0,0,0,pivot);bowl.scale.set(1,.18,1);bowl.rotation.x=.45;let rim=ring(0,.04,0,.64,.045,theme.accent,pivot);rim.rotation.x=-1.12;cyl(0,.36,0,.065,.54,0xc5d7de,0,pivot);box(0,.56,0,.20,.14,.20,0x49606e,0,pivot);fieldModels.push({task:v,pivot});}
  else if(v.field?.kind==='balance'){box(0,.64,0,1.02,1.28,.58,0x506671,0,stand);box(0,1.14,.32,.88,.28,.05,0x172b38,0,stand);let dials=[];for(let j=0;j<2;j++){let pivot=group((j-.5)*.43,.77,.34,stand);let bezel=cyl(0,0,0,.17,.12,0xb9cbd0,0,pivot);bezel.rotation.x=Math.PI/2;let knob=group(0,0,.075,pivot);let dial=cyl(0,0,0,.115,.10,0x263e50,0,knob);dial.rotation.x=Math.PI/2;box(0,.073,.065,.035,.12,.02,0xffcf69,0,knob);let lamp=box(0,.24,.05,.12,.065,.06,0xe46c57,0xe46c57,pivot);dials.push({knob,lamp});}fieldModels.push({task:v,dials});}
  else if(v.field?.kind==='switch'){box(0,.55,0,.94,1.1,.48,0x435762,0,stand);let relays=[];for(let j=0;j<v.puzzle.switches.length;j++){let x=(j%3-1)*.27,y=.4+Math.floor(j/3)*.40;let pivot=group(x,y,.27,stand);box(0,0,0,.18,.27,.08,0x263542,0,pivot);let lever=box(0,0,.07,.11,.20,.10,0xb2c0c6,0,pivot);let lamp=box(0,.16,.08,.12,.065,.06,0xe46c57,0xe46c57,pivot);relays.push({lever,lamp});}fieldModels.push({task:v,relays});}

  if(v.field){}else if(kind==='kit'){box(0,.25,0,.60,.43,.48,0x8c6642,0,stand);box(0,.48,0,.63,.08,.50,theme.accent,theme.accent,stand);box(0,.56,0,.17,.07,.13,0xc5d7e4,0,stand);}
  else if(kind==='crew'){let person=character(true);stand.add(person);person.position.set(0,0,0);special.push({kind:'person',obj:person,task:v.id});}
  else {box(0,.48,0,.56,.9,.53,theme.metal,0,stand);box(0,.98,0,.74,.15,.60,0x344b60,0,stand);let screen=box(0,1.13,-.08,.61,.27,.11,0x15334a,theme.accent,stand);screen.rotation.x=-.19;box(0,.70,.29,.15,.15,.035,theme.accent,theme.accent,stand);}
  let tag=label((i+1)+' · '+v.name,'#'+theme.accent.toString(16).padStart(6,'0'),v.name.length>20?4.0:3.3);tag.position.set(0,kind==='crew'?2.15:1.75,0);g.add(tag);
  g.userData.target={x:first[0],y:first[1],action:'task:'+v.id};pickables.push(g);markers.push({task:v,g,base,halo,tag,stand});
 });
 function character(isCrew){let g=new T.Group(),suit=isCrew?0xcadfe7:0xf4ae57,helmet=isCrew?0xe9e9ee:0xe9f3f5;
  let shadow=mesh(G('cyl',.46,.46,.025,16),mat(0x0b1626,0,.45),0,.025,0,g);
  let legs=[group(-.15,.07,0,g),group(.15,.07,0,g)];legs.forEach(l=>{box(0,.30,0,.22,.53,.26,suit,0,l);box(0,.06,-.07,.24,.12,.40,0x344b5c,0,l);});
  box(0,.95,0,.60,.62,.38,suit,0,g);box(0,.94,.27,.39,.45,.18,0x3a5369,0,g);box(0,.98,-.21,.31,.16,.045,0x21384e,0,g);box(0,1.00,-.24,.13,.06,.025,isCrew?0xe4a3ff:0x8ee8c6,isCrew?0xe4a3ff:0x8ee8c6,g);
  for(let k of [-1,1]){box(k*.41,.95,0,.20,.49,.23,suit,0,g);box(k*.41,.69,0,.22,.13,.24,0x536d82,0,g);}
  sphere(0,1.42,0,.34,helmet,0,g);let visor=box(0,1.45,-.25,.43,.21,.19,0x1d3d5c,0x12283e,g);box(0,1.49,-.355,.31,.035,.013,0xb4e9f9,0x70b9de,g);g.userData.legs=legs;return g;
 }
 actor=character(false);scene.add(actor);crew=character(true);crew.visible=false;scene.add(crew);
 let initial=point(...mission.start);actor.position.set(initial[0],0,initial[1]);let target=new T.Vector3(initial[0],0,initial[1]),desired=new T.Vector3(),look=new T.Vector3(),lookNow=new T.Vector3(),cameraPos=new T.Vector3();
 // Fixed cardinal orientation keeps camera-relative keyboard/touch controls deterministic.
 function setCamera(v,h){mode=cameraModes.includes(v)&&v!=='map'?v:'survey';heading=((h%4)+4)%4;}
 function size(){let w=Math.max(1,parent.clientWidth||640),h=Math.max(1,parent.clientHeight||410);if(w!==lastWidth||h!==lastHeight){lastWidth=w;lastHeight=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}}
 function camBehind(p,fx,fz){let d=5.1;for(let k=.7;k<=5.1;k+=.35){let gx=Math.round((p.x-fx*k)/CELL+(W-1)/2),gy=Math.round((p.z-fz*k)/CELL+(H-1)/2);if(!grid[gy]||grid[gy][gx]==='wall'||(mission.gates||[]).some(g=>g.at[0]===gx&&g.at[1]===gy&&lastState&&A.gateClosed(g,lastState))){d=Math.max(.65,k-.5);break;}}return d;}
 function update(state,now=0,view='survey',h=0){
  if(destroyed||!state)return;lastState=state;setCamera(view,h);size();let dt=now-(update.last||now);update.last=now;let lerp=Math.min(1,Math.max(.22,dt/90)),pos=point(state.pos.x,state.pos.y);target.set(pos[0],0,pos[1]);let moved=actor.position.distanceTo(target)>.06;
  if(lastMode!==mode||!viewReady){actor.position.copy(target);viewReady=false;}else actor.position.lerp(target,lerp);
  if(previousPos&&state.pos.x!==previousPos.x||previousPos&&state.pos.y!==previousPos.y){let dx=state.pos.x-previousPos.x,dy=state.pos.y-previousPos.y;if(Math.hypot(dx,dy)>.0001)face=Math.atan2(-dx,-dy);}
  previousPos={...state.pos};actor.rotation.y=mode==='eye'?-heading*Math.PI/2:face;actor.visible=mode!=='eye';if(state.ghost&&!actor.userData.ghost){actor.userData.ghost=true;actor.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.setHex(0x71daff);o.material.emissive.setHex(0x174d75);o.material.transparent=true;o.material.opacity=.55;o.material.depthWrite=false;}});}if(surge){let q=A.patrolPosition(mission,state);if(q){let pos=point(q.x,q.y);surge.position.set(pos[0],.02+Math.sin(now/140)*.025,pos[1]);}}actor.userData.legs.forEach((l,i)=>{l.rotation.x=moved?Math.sin(now/80+i*Math.PI)*.32:0;});
  let crewWas=crew.visible;crew.visible=!!state.escort;if(crew.visible){let p=point(state.escort.pos.x,state.escort.pos.y),ct=new T.Vector3(p[0],0,p[1]);if(!crewWas)crew.position.copy(ct);else crew.position.lerp(ct,Math.min(1,lerp*1.25));crew.rotation.y=face;}
  let cut=mode==='survey';ceiling.visible=mode==='eye'&&!outdoor;for(let i=0;i<animated.length;i++)animated[i].rotation.z=now/1400*(i%2?-1:1);for(let w of walls){let s=cut?(w.edge?.34:.53):1;w.g.scale.y=s;}
  for(let gm of gateModels){let closed=A.gateClosed(gm.gate,state),y=closed?0:3.0;gm.shutter.position.y+=(y-gm.shutter.position.y)*.18;gm.shutter.visible=gm.shutter.position.y<2.85;gm.lamp.material=closed?mat(0xf57b62,0xf57b62):mat(0x78e9ad,0x78e9ad);}
  for(let o of obstacleModels){let q=A.obstaclePosition(o.obstacle,state);if(q){let pos=point(q.x,q.y);o.g.visible=true;o.g.position.x+=(pos[0]-o.g.position.x)*.24;o.g.position.z+=(pos[1]-o.g.position.z)*.24;o.light.material=mat(0xff9a5d,0xff6633);if(o.obstacle.kind==='arm'||o.obstacle.kind==='crane'){let arm=o.rotors[o.rotors.length-1];arm.rotation.y=Math.sin(now/600)*.65;}}else{o.g.visible=false;}}
  for(let f of fieldModels){let w=A.fieldState(f.task,state),done=state.done.includes(f.task.id);
   if(f.nodes){for(let j=0;j<f.nodes.length;j++){let n=f.nodes[j],repaired=done||j<w.index,active=!done&&j===w.index&&A.unlocked(f.task,state);n.lamp.material=repaired?mat(0x79f6ae,0x79f6ae):active?mat(theme.accent,theme.accent):mat(0x925c53);n.moving.rotation.y=repaired?Math.PI/2:active&&w.running?w.progress*2:0;n.moving.position.y=.56+(active&&w.running?Math.sin(now/90)*.06:repaired?-.09:0);n.sparks.visible=active&&w.running;n.sparks.rotation.y=now/140;if(j>0&&f.cables[j-1])f.cables[j-1].material=repaired?mat(0x67d9b2,0x3d9879):mat(0x536675);}
   }else if(f.dials){f.dials.forEach((v,i)=>{v.knob.rotation.z=-w.value[i]*Math.PI/50;let ok=Math.abs(w.value[i]-f.task.puzzle.target[i])<=f.task.puzzle.tolerance;v.lamp.material=ok?mat(0x7be6ae,0x7be6ae):mat(0xf39a61,0xf39a61);});}else if(f.pivot)f.pivot.rotation.y=(w.value||0)*Math.PI/50;else if(f.relays)f.relays.forEach((v,i)=>{let on=w.value[i];v.lever.rotation.x=on?-.65:.65;v.lamp.material=on?mat(0x7be6ae,0x7be6ae):mat(0xe46c57,0xe46c57);});
  }
  for(let mark of markers){let loc=A.fieldTarget(mark.task,state),world=point(...loc);mark.g.position.set(world[0],0,world[1]);mark.g.userData.target={x:loc[0],y:loc[1],action:'task:'+mark.task.id};let done=state.done.includes(mark.task.id),enabled=A.unlocked(mark.task,state),color=done?0x79f6ae:enabled?theme.accent:0x65768b;
   if(mark.lastColor!==color){mark.halo.material=mat(color,color);mark.lastColor=color;}mark.halo.scale.setScalar(done?1:1+.08*Math.sin(now/270));mark.tag.visible=!done&&(mode==='survey'?(enabled||actor.position.distanceTo(mark.g.position)<6):actor.position.distanceTo(mark.g.position)<14);mark.stand.visible=mark.task.field?.kind==='route'?false:!done||mark.task.kind!=='escort'&&mark.task.kind!=='pickup';mark.base.visible=true;
  }
  for(let z of special)if(z.kind==='person')z.obj.visible=!state.done.includes(z.task);
  exitRing.material=mat(state.done.length===mission.tasks.length?0x8efdc5:0x4d8d85,state.done.length===mission.tasks.length?0x8efdc5:0x244c50);
  let a=heading*Math.PI/2,fx=Math.sin(a),fz=-Math.cos(a);let kit=A.loadout(state);headlamp.visible=mode!=='survey';headlamp.position.set(actor.position.x,1.72,actor.position.z);headlamp.target.position.set(actor.position.x+fx*8,.8,actor.position.z+fz*8);headlamp.distance=kit.lamp?21:10;headlamp.intensity=kit.lamp?2.65:1.55;for(let d of discoveries3d){d.g.visible=!(state.discoveries||[]).includes(d.e.id);d.tag.visible=actor.position.distanceTo(d.g.position)<(kit.lamp?12:6); }
  if(mode==='survey'){let sideX=Math.cos(a),sideZ=Math.sin(a);let scale=Math.max(W/15,H/11),dist=(lastWidth<520?27:25)*scale;desired.set(-fx*dist+sideX*dist*.48,dist*.92,-fz*dist+sideZ*dist*.48);look.set(0,0,0);camera.fov=lastWidth<520?59:50;}
  else if(mode==='follow'){let p=actor.position,d=camBehind(p,fx,fz);desired.set(p.x-fx*d,p.y+Math.max(2.6,d*.75),p.z-fz*d);look.set(p.x+fx*1.1,.84,p.z+fz*1.1);camera.fov=68;}
  else{let p=actor.position;desired.set(p.x,1.54,p.z);look.set(p.x+fx*8,1.21,p.z+fz*8);camera.fov=76;}
  camera.updateProjectionMatrix();if(!viewReady){camera.position.copy(desired);lookNow.copy(look);viewReady=true;}else{camera.position.lerp(desired,mode==='eye'?.55:.23);lookNow.lerp(look,mode==='eye'?.62:.25);}camera.lookAt(lookNow);
  // Size the floating labels in screen space, so nearby signs never cover the view.
  let labelWorld=new T.Vector3(),unit=2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,lastHeight),pixelWidth=lastWidth<520?104:145;
  for(let tag of [el,...markers.map(k=>k.tag),...discoveries3d.map(k=>k.tag)]){tag.getWorldPosition(labelWorld);let d=Math.max(1,camera.position.distanceTo(labelWorld));let w=Math.min(5.3,d*unit*pixelWidth);tag.scale.set(w,w*112/512,1);}
  lastMode=mode;lastHeading=heading;renderer.render(scene,camera);frameCount++;
 }
 function pick(e){if(destroyed||!lastState)return;let r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);
  // Markers are first-class pick targets; finished objects no longer steal navigation taps.
  let targets=pickables.filter(o=>o.visible&&!markers.some(k=>k.g===o&&lastState.done.includes(k.task.id))&&!fieldModels.some(f=>f.nodes?.some((n,i)=>n.part===o&&(lastState.done.includes(f.task.id)||A.fieldState(f.task,lastState).index!==i))));let hits=ray.intersectObjects(targets,true);if(hits.length){for(let hit of hits){let o=hit.object;while(o&&!o.userData.target)o=o.parent;if(o&&o.userData.target){let t=o.userData.target;callbacks.onPick?.(t.x,t.y,t.action);return;}}}
  if(ray.ray.intersectPlane(floorPlane,floorHit)){let x=floorHit.x/CELL+(W-1)/2,y=floorHit.z/CELL+(H-1)/2;if(A.clearPosition(mission,lastState,{x,y}))callbacks.onPick?.(x,y,null);}
 }
 function down(e){drag={x:e.clientX,y:e.clientY,lastX:e.clientX,moved:false,id:e.pointerId};try{canvas.setPointerCapture(e.pointerId);}catch(_){}}
 function lookDrag(e){if(!drag||drag.id!==e.pointerId)return;let dx=e.clientX-drag.lastX;if(Math.abs(e.clientX-drag.x)>10||drag.moved){drag.moved=true;callbacks.onTurn?.(-dx/100);}drag.lastX=e.clientX;}
 function up(e){if(!drag)return;let moved=drag.moved,dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;if(!moved&&Math.hypot(dx,dy)<15)pick(e);}
 function cancel(){drag=null;}
 function loss(e){e.preventDefault();callbacks.onFallback?.();}
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',lookDrag);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('webglcontextlost',loss,false);
 function dispose(){if(destroyed)return;destroyed=true;canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',lookDrag);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);canvas.removeEventListener('webglcontextlost',loss);let gs=new Set(geometry.values()),ms=new Set(materials.values());scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>ms.add(m));else ms.add(o.material);}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();try{renderer.forceContextLoss();}catch(_){}canvas.remove();}
 return {update,dispose,direction:(dx,dy,h)=>direction(dx,dy,h),info:()=>({world:mission.id,architecture:theme.architecture,width:W,height:H,mode,heading,frames:frameCount,objects:scene.children.length,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,physicalParts:fieldModels.reduce((n,f)=>n+(f.nodes?.length||1),0),gates:gateModels.length,movingMachines:obstacleModels.length,discoveries:discoveries3d.length})};
}
root.Rescue3D={mount,direction,cameraModes,worlds};
})(typeof window==='undefined'?globalThis:window);
