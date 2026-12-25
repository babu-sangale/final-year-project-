import * as THREE from './node_modules/three/build/three.module.js';
// OrbitControls uses a bare import; the local import map in index.html resolves it.
import { OrbitControls } from './node_modules/three/examples/jsm/controls/OrbitControls.js';
const $=id=>document.getElementById(id);
try { init(); } catch(error) { console.error(error); $('modelError').hidden=false; $('modelError').textContent='3D rendering unavailable: '+error.message; }
function init(){
 const host=$('motorCanvas'), scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(38,1,.1,100);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setClearColor(0x000000,0); renderer.outputColorSpace=THREE.SRGBColorSpace; host.append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.minDistance=4;controls.maxDistance=18;controls.maxPolarAngle=Math.PI*.92;
 function reset(){camera.position.set(6,4,7);controls.target.set(0,.1,0);controls.update();} reset();
 scene.add(new THREE.HemisphereLight(0xdceaff,0x394052,2.1));
 for(const [x,y,z,c,i] of [[3,6,4,0xffffff,3],[-4,2,-3,0x719dff,3],[0,3,-5,0x9deaff,1.8]]){const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);}
 const grid=new THREE.GridHelper(14,28,0x405976,0x263a50);grid.position.y=-1.42;scene.add(grid);
 const motor=new THREE.Group();scene.add(motor);
 const mat=(color,metalness=.55,roughness=.36)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
 const blue=mat(0x356998), fin=mat(0x467ca6), dark=mat(0x263b50), steel=mat(0xaabac9,.85,.25), copper=mat(0xc77b43,.75,.32), rubber=mat(0x18212a,.1,.8);
 const shell=new THREE.Group(), front=new THREE.Group(), rear=new THREE.Group(), internals=new THREE.Group(), rotor=new THREE.Group();motor.add(shell,front,rear,internals);internals.add(rotor);
 function mesh(g,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
 function cyl(r1,r2,len,m,p,x=0,y=0,z=0){const o=mesh(new THREE.CylinderGeometry(r1,r2,len,64),m,p,x,y,z);o.rotation.z=Math.PI/2;return o;}
 function box(w,h,d,m,p,x,y,z){return mesh(new THREE.BoxGeometry(w,h,d),m,p,x,y,z);}
 function ring(radius,tube,m,p,x){const o=mesh(new THREE.TorusGeometry(radius,tube,12,64),m,p,x);o.rotation.y=Math.PI/2;return o;}
 // Housing, longitudinal cooling fins, mounting feet and terminal enclosure.
 cyl(1,1,2.45,blue,shell); for(let i=0;i<24;i++){const a=i*Math.PI/12;const f=box(2.35,.24,.075,fin,shell,0,Math.cos(a)*1.06,Math.sin(a)*1.06);f.rotation.x=a;}
 for(const z of [-.72,.72]){box(2.2,.16,.48,dark,motor,0,-1.33,z);for(const x of [-.8,.8]){box(.38,.55,.24,blue,motor,x,-1.08,z);}}
 box(1.05,.36,.88,blue,shell,-.25,1.12,0);box(1.13,.09,.96,fin,shell,-.25,1.34,0);for(const x of [-.69,.19])for(const z of [-.35,.35]){const b=mesh(new THREE.CylinderGeometry(.045,.045,.035,8),steel,shell,x,1.4,z);}
 // End shields, bolt circles, fan shroud and bearing assemblies.
 const frontMat=blue.clone(), rearMat=dark.clone();cyl(1.04,1.04,.24,frontMat,front,1.32);cyl(.74,.86,.22,frontMat,front,1.53);cyl(.36,.36,.23,steel,front,1.68);ring(.9,.035,steel,front,1.45);
 cyl(1.04,1.04,.36,rearMat,rear,-1.4);ring(.88,.045,fin,rear,-1.6);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;for(const [p,x] of [[front,1.46],[rear,-1.6]])cyl(.065,.065,.06,steel,p,x,.91*Math.cos(a),.91*Math.sin(a));}
 // Internal stator with copper conductors; visible in cutaway/exploded mode.
 const stator=new THREE.Group();internals.add(stator);for(let i=0;i<24;i++){const a=i*Math.PI/12;const b=box(2.0,.19,.14,copper,stator,0,.83*Math.cos(a),.83*Math.sin(a));b.rotation.x=a;}
 for(const x of [-1.02,1.02])ring(.83,.105,copper,stator,x);
 cyl(.61,.61,2.06,steel,rotor);for(let i=0;i<16;i++){const a=i*Math.PI/8;const b=box(2.04,.045,.06,dark,rotor,0,.61*Math.cos(a),.61*Math.sin(a));b.rotation.x=a;}
 cyl(.19,.19,4.5,steel,rotor,.38);box(.7,.05,.10,dark,rotor,2.22,.19,0);for(const x of [-1.18,1.18]){ring(.29,.085,steel,internals,x);ring(.38,.035,dark,internals,x);}
 // Four schematic sensor locations, selectable by raycasting.
 const specs=[[0xe68b39,-.25,1.57,.25],[0x38bdf8,1.34,.78,.78],[0xa78bfa,-.9,-.45,1.27],[0x34d399,2.15,-.15,.49]];
 const markers=specs.map(([c,x,y,z],i)=>{const m=new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.7,roughness:.4});const o=mesh(new THREE.SphereGeometry(.095,24,16),m,motor,x,y,z);o.userData.sensor=i;return o;});
 const ray=new THREE.Raycaster(), pointer=new THREE.Vector2();let down;
 renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(markers)[0];if(hit)window.dispatchEvent(new CustomEvent('motor-sensor',{detail:hit.object.userData.sensor}));});
 let cut=false, exploded=false;function applyView(){shell.visible=!cut&&!exploded;front.position.x=exploded?.85:0;rear.position.x=exploded?-.85:0;stator.visible=true;$('cutaway').setAttribute('aria-pressed',String(cut));$('explode').setAttribute('aria-pressed',String(exploded));}
 $('resetCamera').onclick=reset;$('cutaway').onclick=()=>{cut=!cut;exploded=false;applyView();};$('explode').onclick=()=>{exploded=!exploded;cut=false;applyView();};$('fullMotor').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('motorViewport').requestFullscreen();}catch(e){console.warn(e);}};
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(host);resize();
 function update(){const s=window.motorState||{};const f=s.scenario;frontMat.emissive.setHex(f==='Bearing Fault'?0x9b1515:0);frontMat.emissiveIntensity=.65;blue.emissive.setHex(f==='Overload'?0x992400:0);blue.emissiveIntensity=.6;markers.forEach((o,i)=>{const bad=(f==='Overload'&&(i===0||i===2))||((f==='Imbalance'||f==='Bearing Fault')&&i===1);o.material.color.setHex(bad?0xff5555:specs[i][0]);o.material.emissive.copy(o.material.color);});}window.addEventListener('motor-state',update);update();
 let last=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.05);last=now;if(!host.clientWidth||!host.clientHeight)return;const s=window.motorState||{};if(s.active&&!matchMedia('(prefers-reduced-motion: reduce)').matches){rotor.rotation.x+=dt*(s.values?.[3]||0)/60*Math.PI*2*.055;motor.position.z=s.scenario==='Imbalance'?Math.sin(now*.025)*.035:0;}else motor.position.z=0;controls.update();renderer.render(scene,camera);}requestAnimationFrame(frame);
}
