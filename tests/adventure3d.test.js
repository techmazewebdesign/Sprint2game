const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const A=require('../data/adventure'),window={RescueAdventure:A,THREE:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../client/adventure3d.js'),'utf8'),{window});
const V=window.Rescue3D;
test('3D views have unique presentation modes and six mission-specific architectures',()=>{
 assert.deepEqual(Array.from(V.cameraModes),['survey','follow','eye','map']);
 assert.equal(new Set(A.missions.map(m=>V.worlds[m.zone].architecture)).size,A.missions.length);
 assert.equal(new Set(A.missions.map(m=>V.worlds[m.zone].floor)).size,A.missions.length);
});
test('camera-relative directions are consistent at every heading',()=>{
 for(let h=-4;h<=8;h++){const up=Array.from(V.direction(0,-1,h)),right=Array.from(V.direction(1,0,h));assert.equal(Math.abs(up[0])+Math.abs(up[1]),1);assert.equal(Math.abs(up[0]*right[0]+up[1]*right[1]),0);}
 assert.deepEqual(Array.from(V.direction(0,-1,1)),[1,0]);assert.deepEqual(Array.from(V.direction(0,-1,2)),[0,1]);assert.deepEqual(Array.from(V.direction(0,-1,3)),[-1,0]);
});
