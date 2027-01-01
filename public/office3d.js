import * as T from '/vendor/three.module.min.js';
import {OrbitControls} from '/vendor/OrbitControls.js';
const bridge=window.jarvisOffice;
const viewport=document.getElementById('office');
const fallback=viewport.querySelector('img');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try{
 renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
}catch(e){document.getElementById('sceneStatus').textContent='WebGL недоступен — план офиса сохранён';throw e}
const smallScreen=matchMedia('(max-width: 700px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio,smallScreen?1.25:1.75));
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.2;
renderer.shadowMap.enabled=!smallScreen;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-label','Интерактивная трёхмерная модель офиса');
renderer.domElement.className='office-canvas';
const scene=new T.Scene();
scene.background=new T.Color(0x050b1b);
scene.fog=new T.FogExp2(0x050b1b,.008);
const camera=new T.PerspectiveCamera(42,1,.1,180);
const initial=new T.Vector3(3,26,32);
camera.position.copy(initial);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;controls.dampingFactor=.09;controls.enablePan=true;
controls.minDistance=7;controls.maxDistance=100;controls.maxPolarAngle=Math.PI*.47;controls.minPolarAngle=.12;
controls.target.set(0,0,0);controls.update();
scene.add(new T.HemisphereLight(0xbbdeff,0x59402c,2.6));
const sun=new T.DirectionalLight(0xffe1bf,3.3);
sun.position.set(-12,25,14);sun.castShadow=!smallScreen;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-18,right:18,top:16,bottom:-16,near:1,far:55});
sun.shadow.normalBias=.045;scene.add(sun);
const rim=new T.DirectionalLight(0x4bb6ff,2.0);rim.position.set(10,8,-20);scene.add(rim);
const color=[0x69b8ff,0x43e3ad,0x8a9dff,0xf58bfa,0x41e5ff,0xffba68,0xff7ca6,0x82c8ff,0xc49aff];
const mats=new Map(),geos=new Map();
function mat(c,{metalness=0,roughness=.7,emissive=0,emissiveIntensity=0}={}){
 const k=[c,metalness,roughness,emissive,emissiveIntensity].join(':');
 if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,metalness,roughness,emissive,emissiveIntensity}));
 return mats.get(k);
}
const dark=mat(0x142536,{metalness:.45,roughness:.42}),metal=mat(0x8399ac,{metalness:.7,roughness:.3}),wood=mat(0xb27b47),ivory=mat(0xf2e9dc,{roughness:.82}),white=mat(0xe7f1f9,{metalness:.22,roughness:.26}),black=mat(0x071923,{metalness:.3,roughness:.18});
function geo(key,fn){if(!geos.has(key))geos.set(key,fn());return geos.get(key)}
function mesh(p,g,m,x,y,z,shadow=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;p.add(o);return o}
function box(p,w,h,d,m,x,y,z,shadow=true){const o=mesh(p,geo('box',()=>new T.BoxGeometry(1,1,1)),m,x,y,z,shadow);o.scale.set(w,h,d);return o}
function ball(p,rx,ry,rz,m,x,y,z,shadow=true){let o=mesh(p,geo('sphere',()=>new T.SphereGeometry(1,18,12)),m,x,y,z,shadow);o.scale.set(rx,ry,rz);return o}
function cyl(p,r1,r2,h,m,x,y,z,n=20){return mesh(p,geo('cyl'+[r1,r2,h,n],()=>new T.CylinderGeometry(r1,r2,h,n)),m,x,y,z)}
function group(p,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);p.add(o);return o}
function tube(p,a,b,r,m){let a3=new T.Vector3(...a),b3=new T.Vector3(...b),v=b3.clone().sub(a3),c=cyl(p,r,r,v.length(),m,0,0,0,10);c.position.copy(a3.add(b3).multiplyScalar(.5));c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return c}
function glow(c){return mat(c,{emissive:c,emissiveIntensity:1.25,roughness:.4})}
const plants=[mat(0x307758),mat(0x58a76a),mat(0x8ab861)];
function plant(p,x,z){const g=group(p,x,0,z);cyl(g,.28,.19,.38,ivory,0,.19,0);cyl(g,.23,.22,.05,mat(0x35281c),0,.4,0);
 for(let i=0;i<7;i++){let a=i*2.4,y=.57+(i%3)*.16;let leaf=ball(g,.13,.33,.077,plants[i%3],Math.cos(a)*.18,y,Math.sin(a)*.18);leaf.rotation.z=-Math.cos(a)*.75;leaf.rotation.x=Math.sin(a)*.75}}
function screenTexture(i,j){
 const c=document.createElement('canvas');c.width=256;c.height=144;const ctx=c.getContext('2d');
 ctx.fillStyle='#08172a';ctx.fillRect(0,0,256,144);ctx.fillStyle='#193752';ctx.fillRect(0,0,256,20);
 ctx.fillStyle='#c4deed';ctx.font='bold 10px sans-serif';ctx.fillText(['ANALYTICS','PAPER TRADE','DEV CONSOLE','DESIGN','JARVIS','PLANNER','CAMPAIGN','CONTENT','TIMELINE'][i],9,13);ctx.fillStyle='#63879d';ctx.font='8px sans-serif';ctx.fillText('DEMO',223,13);
 let hue='#'+color[i].toString(16).padStart(6,'0');
 ctx.strokeStyle='#24415b';ctx.lineWidth=1;for(let y=35;y<=130;y+=19){ctx.beginPath();ctx.moveTo(9,y);ctx.lineTo(247,y);ctx.stroke()}
 if(i===1){for(let k=0;k<20;k++){const x=14+k*11,y=65+Math.sin(k*.78)*19+k*.7;ctx.strokeStyle=k%3?'#48e3ad':'#ff637b';ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.moveTo(x,y-11);ctx.lineTo(x,y+15);ctx.stroke();ctx.fillRect(x-3,y-5,6,12)}}
 else if(i===2||i===5){for(let k=0;k<9;k++){ctx.fillStyle=k%3===0?hue:'#6e8eaa';ctx.fillRect(13+(k%3)*13,30+k*11,65+((i+k*31)%95),3)}}
 else if(i===8){for(let k=0;k<5;k++){ctx.fillStyle=['#b187e8','#43b3c9','#466883'][k%3];ctx.fillRect(12+k*13,34+k*18,100+(k%2)*82,13)}}
 else if(i===3||i===7){let gr=ctx.createLinearGradient(10,20,245,130);gr.addColorStop(0,hue);gr.addColorStop(1,'#123f77');ctx.fillStyle=gr;ctx.fillRect(15,29,145,96);ctx.fillStyle='#102c42';ctx.fillRect(168,29,78,96);for(let k=0;k<6;k++){ctx.fillStyle=k%2?hue:'#658ca1';ctx.fillRect(175,38+k*13,48,5)}}
 else{ctx.fillStyle=hue;for(let k=0;k<10;k++){let h=14+((k*23+i*11)%70);ctx.fillRect(13+k*11,125-h,7,h)}ctx.strokeStyle=hue;ctx.lineWidth=3;ctx.beginPath();for(let k=0;k<10;k++){let x=128+k*12,y=96-Math.sin(k*.8+j)*24-k*2;ctx.lineTo(x,y)}ctx.stroke()}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function monitor(p,x,z,i,j){
 const g=group(p,x,1.47,z);
 // Display faces -X, while rear housing faces +X.
 box(g,.13,.72,1.15,dark,0,0,0);
 const sc=mesh(g,new T.PlaneGeometry(1.05,.62),new T.MeshBasicMaterial({map:screenTexture(i,j)}),-.073,0,0,false);sc.rotation.y=-Math.PI/2;
 box(g,.12,.3,.1,metal,.05,-.49,0);box(g,.37,.055,.46,metal,0,-.66,0);
}
const world=group(scene);
box(world,26,.46,18.8,dark,0,-.44,0);
box(world,25.8,.11,18.6,glow(0x24c3ef),0,-.25,0,false);
box(world,25.6,.18,18.4,mat(0x203547),0,-.12,0);
for(let i=-12;i<=12;i++)box(world,.026,.015,18.2,mat(0x2a4558),i,.005,0,false);
for(let z=-9;z<=9;z++)box(world,25.4,.015,.023,mat(0x2a4558),0,.005,z,false);
// Inset central promenade.
box(world,24.7,.025,2.25,mat(0x344958),0,.024,0,false);
for(let x=-11;x<=11;x+=2)box(world,.7,.022,.035,glow(0x2a8eab),x,.045,1.15,false);
function chair(p,x,z){
 const g=group(p,x,0,z);cyl(g,.22,.31,.12,dark,0,.09,0);cyl(g,.055,.055,.43,metal,0,.34,0);
 box(g,.63,.13,.64,mat(0x344c60),0,.57,0);box(g,.12,.57,.65,mat(0x344c60),-.32,.86,0);
}
function robot(parent,c,i){
 const root=group(parent),body=group(root);const headPivot=group(body,0,.54,0),light=glow(c);
 ball(body,.29,.37,.24,white,0,.0,0);ball(body,.18,.15,.09,dark,0,.04,.22);
 ball(body,.075,.075,.038,light,0,.04,.30);
 const shell=mat(c,{metalness:.28,roughness:.32});
 ball(headPivot,.40,.32,.32,white,0,.08,0);
 // Every employee has an individual silhouette, headset or trim.
 if(i===4){
  ball(headPivot,.36,.067,.30,shell,0,.34,0);
  box(headPivot,.21,.08,.08,light,0,.38,.09,false);
 }else if(i===3||i===8){
  for(const side of [-1,1])ball(headPivot,.14,.19,.16,shell,side*.36,.11,0);
  tube(headPivot,[-.34,.28,0],[0,.44,0],.045,shell);tube(headPivot,[0,.44,0],[.34,.28,0],.045,shell);
 }else if(i===2||i===7){
  tube(headPivot,[.22,.31,0],[.27,.46,0],.025,metal);
  ball(headPivot,.055,.055,.055,light,.27,.46,0,false);
 }else if(i===0||i===1){
  box(headPivot,.5,.045,.07,shell,0,.265,.29);
 }else{
  ball(headPivot,.12,.09,.12,shell,-.22,.345,0);
 }
 ball(body,.11,.15,.09,shell,-.25,.08,.1);ball(body,.11,.15,.09,shell,.25,.08,.1);
 ball(headPivot,.32,.23,.085,black,0,.08,.28);
 const eyes=[-.12,.12].map(x=>ball(headPivot,.055,.065,.026,light,x,.09,.354,false));
 for(const lr of [-1,1]){
 ball(headPivot,.066,.16,.15,metal,lr*.38,.08,0);ball(headPivot,.03,.085,.085,light,lr*.43,.08,0,false);
 }
 const arms=[],legs=[];
 for(const lr of [-1,1]){
 const a=group(body,lr*.29,.18,0),el=group(a,0,-.30,0);
 ball(a,.12,.12,.12,dark,0,0,0);ball(a,.087,.18,.087,white,0,-.16,0);ball(el,.083,.08,.083,metal,0,0,0);ball(el,.075,.15,.075,white,0,-.125,0);ball(el,.09,.07,.10,black,0,-.26,0);arms.push({upper:a,lower:el});
 const l=group(body,lr*.145,-.27,0),k=group(l,0,-.28,0);
 ball(l,.105,.17,.105,white,0,-.13,0);ball(k,.09,.09,.09,dark,0,0,0);ball(k,.085,.15,.085,white,0,-.12,0);ball(k,.115,.066,.19,black,0,-.265,.07);legs.push({upper:l,lower:k});
 }
 return {root,body,head:headPivot,arms,legs,eyes};
}
function props(g,i,a,w,d){
 const accent=mat(a,{roughness:.55}),x=-w/2+.92,z=d/2-.81;
 // Dedicated furniture and objects identify each role even when labels are hidden.
 if(i===0||i===1){
  const podium=group(g,x,.17,z);
  box(podium,.94,.12,.83,dark,0,.07,0);
  for(let k=0;k<5;k++){
   let h=.24+((k*3+i*5)%7)*.09;
   box(podium,.12,h,.38,k%2?accent:metal,-.34+.17*k,.13+h/2,0);
  }
 }else if(i===2){
  const rack=group(g,x,.17,z);
  box(rack,.72,1.16,.64,dark,0,.58,0);
  for(let k=0;k<5;k++){
   box(rack,.60,.13,.04,metal,0,.15+k*.19,.34);
   ball(rack,.045,.045,.025,glow(a),.19,.15+k*.19,.37,false);
  }
 }else if(i===3||i===6){
  const stand=group(g,x,.17,z);
  box(stand,.87,.08,.69,dark,0,.04,0);
  for(const side of [-1,1])tube(stand,[side*.3,.08,0],[side*.2,1.03,0],.035,metal);
  box(stand,1.0,.78,.07,ivory,0,1.02,0);
  for(let k=0;k<4;k++)box(stand,.16,.33,.035,mat([a,0xf5c079,0x5179b4,0xe8e8e1][k]),-.32+k*.21,1.03,.06);
 }else if(i===4){
  const base=group(g,x,.17,z);cyl(base,.33,.45,.14,dark,0,.07,0);
  const ring=mesh(base,new T.TorusGeometry(.37,.035,10,40),glow(a),0,.2,0,false);
  ring.rotation.x=Math.PI/2;ball(base,.19,.19,.19,metal,0,.4,0);
 }else if(i===5){
  box(g,.9,.68,.65,ivory,x,.51,z);
  for(let k=0;k<3;k++){box(g,.82,.17,.04,dark,x,.3+k*.20,z+.34);box(g,.28,.035,.045,metal,x,.3+k*.20,z+.38)}
 }else{
  const stand=group(g,x,.17,z);
  for(let k=0;k<3;k++){const ang=k*Math.PI*2/3;tube(stand,[0,.65,0],[Math.cos(ang)*.31,.03,Math.sin(ang)*.31],.025,metal)}
  box(stand,.51,.30,.38,dark,0,.80,0);
  const lens=cyl(stand,.15,.18,.21,accent,0,.80,.25);lens.rotation.x=Math.PI/2;
  ball(stand,.105,.105,.035,black,0,.80,.38);
 }
}
const rooms=[];
for(let i=0;i<9;i++){
 const director=i===4, col=i<4?i:i-5, x=director?0:-9.3+6.2*col,z=director?0:i<4?-5.75:5.75;
 const g=group(world,x,0,z);g.userData.agent=i;let a=color[i],floor=mat(director?0x8c643f:0xa5784e);
 const w=director?6:5.82,d=director?3.5:5.4;
 const slab=box(g,w,.115,d,floor,0,.09,0);slab.userData.agent=i;
 for(let k=-2;k<=2;k++)box(g,w-.12,.012,.023,mat(0x745036),0,.156,k*d/5,false);
 // Back wall and short side divisions with dark support, inset colored line.
 box(g,w,1.50,.15,ivory,0,.90,-d/2+.09);
 box(g,w,.085,.18,glow(a),0,1.68,-d/2+.09,false);
 const wallAccent=mat(a,{roughness:.85});
 box(g,w*.52,.96,.04,wallAccent,-w*.14,1.13,-d/2+.19);
 box(g,w*.52,.09,.24,wood,-w*.14,.76,-d/2+.24);
 for(let k=0;k<4;k++){
 const book=box(g,.13,.32+(k%3)*.08,.14,k%2?ivory:dark,-w*.35+k*.17,1.00,-d/2+.27);book.rotation.z=k===3?-.15:0;
 }
 box(g,1.51,.72,.035,mat(0x233e55),w*.30,1.12,-d/2+.19);
 for(let k=0;k<4;k++)box(g,.21,.08+k*.095,.045,glow(a),w*.30-.47+k*.30,.84+(.08+k*.095)/2,-d/2+.22,false);
 box(g,2.45,.028,2.46,mat(director?0x3e6076:0x6b655e),.24,.166,-.4,false);
 for(const side of [-1,1]){
   box(g,.11,.65,d*.45,mat(0x344c60),side*(w/2-.06),.48,-d*.25);
   box(g,.10,.04,d*.45,metal,side*(w/2-.06),.82,-d*.25,false);
 }
 const selected=box(g,w+.06,.034,d+.06,glow(a),0,.022,0,false);selected.visible=false;
 // Desk, triple slim metal legs, two displays and keyboard.
 const deskZ=-.40,deskX=.83;
 box(g,1.18,.13,1.93,wood,deskX,.84,deskZ);
 for(const dx of [-.48,.48])for(const dz of [-.82,.82])box(g,.09,.76,.09,dark,deskX+dx,.43,deskZ+dz);
 monitor(g,1.28,deskZ-.46,i,0);monitor(g,1.28,deskZ+.46,i,1);
 box(g,.32,.045,.65,black,.43,.925,deskZ);
 for(let k=0;k<5;k++)box(g,.022,.013,.55,metal,.3+k*.055,.951,deskZ,false);
 box(g,.18,.055,.12,black,.46,.93,deskZ+.53);
 chair(g,-.58,deskZ);
 plant(g,-w/2+.46,-d/2+.52);plant(g,w/2-.43,d/2-.48);
 // Wall decor, cabinet and task lights.
 box(g,.82,.68,.50,dark,w/2-.55,.48,-d/2+.38);box(g,.72,.045,.44,wood,w/2-.55,.84,-d/2+.38);
 for(let k=0;k<3;k++)box(g,.64,.04,.03,metal,w/2-.55,.30+k*.20,-d/2+.64);
 tube(g,[1.25,.98,deskZ-.78],[1.25,1.9,deskZ-.78],.035,metal);
 ball(g,.19,.075,.15,glow(0xffd9a1),1.16,1.88,deskZ-.78,false);
 if(director){
 const holo=group(g,2.1,1.04,-.1);const orb=ball(holo,.39,.39,.39,new T.MeshBasicMaterial({color:a,wireframe:true,transparent:true,opacity:.72}),0,.4,0,false);cyl(holo,.32,.4,.1,dark,0,0,0);g.userData.orb=orb;
 }
 props(g,i,a,w,d);
 const r=robot(g,a,i);r.root.position.set(-.58,0,deskZ);r.root.rotation.y=Math.PI/2;
 const label=group(g,0,2.52,-d/2+.45);
 rooms.push({g,r,label,selected,i,deskZ,phase:i*2.7});
}
// Lounge furniture surrounding the director.
for(const x of [-7.6,7.6]){
 const lounge=group(world,x,.02,0);
 for(const z of [-.95,.95]){
 box(lounge,2.6,.30,.66,mat(0x9aaab4),0,.32,z);
 box(lounge,2.6,.62,.16,mat(0x667d91),0,.55,z+Math.sign(z)*.25);
 }
 cyl(lounge,.56,.56,.12,wood,0,.48,0);cyl(lounge,.1,.23,.43,metal,0,.23,0);plant(lounge,1.78,.15);plant(lounge,-1.78,.15);
}
// Space environment: stars as real points and a distant luminous globe.
const starPos=[];let seed=17;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<900;i++){const a=rng()*Math.PI*2,y=(rng()-.5)*100,r=75+rng()*20;starPos.push(Math.cos(a)*r,y,Math.sin(a)*r)}
const stars=new T.BufferGeometry();stars.setAttribute('position',new T.Float32BufferAttribute(starPos,3));scene.add(new T.Points(stars,new T.PointsMaterial({color:0x9bb8df,size:.19,sizeAttenuation:true,transparent:true,opacity:.8})));
const globe=ball(scene,18,18,18,new T.MeshPhongMaterial({color:0x11386a,emissive:0x081324,shininess:30}),-25,-30,-34,false);
const atmosphere=ball(scene,18.35,18.35,18.35,new T.MeshBasicMaterial({color:0x196db7,side:T.BackSide,transparent:true,opacity:.18}),-25,-30,-34,false);
// Swap only after WebGL and full geometry have initialized.
viewport.prepend(renderer.domElement);fallback.hidden=true;viewport.classList.add('webgl-on');
const overviewDelta=()=>initial.clone().multiplyScalar(Math.max(1,1.35/camera.aspect));
const size=()=>{let w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(bridge.selected()<0){camera.position.copy(overviewDelta());controls.target.set(0,0,0);controls.update()}};
new ResizeObserver(size).observe(viewport);size();
let anim=!reduced,elapsed=0,last=performance.now(),goal=null;
const reset=document.getElementById('resetCamera'),focus=document.getElementById('focusCamera'),animate=document.getElementById('toggleAnimation');
function move(target,delta){goal={target:target.clone(),pos:target.clone().add(delta)}}
reset.onclick=()=>bridge.overview();
reset.addEventListener('office-overview',()=>move(new T.Vector3(0,0,0),overviewDelta()));
focus.onclick=()=>{const room=rooms[bridge.selected()];if(!room){reset.click();return}
 const delta=new T.Vector3(4.0,3.6,6.4),target=room.g.position.clone().add(new T.Vector3(-.35,.85,-.15));
 // Keep the employee clear of the desktop inspector, with the full cabin on narrow screens.
 if(!smallScreen)target.add(new T.Vector3(-delta.z,0,delta.x).normalize().multiplyScalar(1.35));
 move(target,delta);
};
animate.onclick=()=>{anim=!anim;animate.textContent=anim?'II':'>';animate.setAttribute('aria-pressed',String(!anim))};
animate.textContent=anim?'II':'>';
controls.addEventListener('start',()=>goal=null);
document.getElementById('zoomIn').onclick=()=>{goal=null;camera.position.lerp(controls.target,.16);controls.update()};
document.getElementById('zoomOut').onclick=()=>{goal=null;camera.position.sub(controls.target).multiplyScalar(1.18).add(controls.target);controls.update()};
const ray=new T.Raycaster();
let downX=0,downY=0,multiTouch=false;const pointers=new Set();
renderer.domElement.addEventListener('pointerdown',e=>{if(!pointers.size){downX=e.clientX;downY=e.clientY;multiTouch=false}pointers.add(e.pointerId);if(pointers.size>1)multiTouch=true});
renderer.domElement.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);multiTouch=true});
renderer.domElement.addEventListener('pointerup',e=>{
 pointers.delete(e.pointerId);if(multiTouch||Math.hypot(e.clientX-downX,e.clientY-downY)>7)return;
 const b=renderer.domElement.getBoundingClientRect();
 ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),camera);
 const hit=ray.intersectObjects(world.children,true);
 for(let h of hit){let o=h.object;while(o&&o.userData.agent===undefined)o=o.parent;if(o){bridge.select(o.userData.agent);break}}
});
// Seated agents: no autonomous walking. A real request changes the typing tempo.
function pose(room,t){
 const {r,deskZ,phase,i}=room;
 const busy=bridge.busy(i),chosen=bridge.selected()===i;
 r.root.position.set(-.58,0,deskZ);r.root.rotation.y=Math.PI/2;
 r.body.position.y=.88;
 r.head.rotation.y=(chosen?-.36:0)+.07*Math.sin(t*.8+phase);
 r.head.rotation.x=busy?.04*Math.sin(t*5):-.035;
 for(let k=0;k<2;k++){
 const sign=k?1:-1,a=r.arms[k],l=r.legs[k];
 a.upper.rotation.x=-.66+Math.sin(t*(busy?11:2.4)+k+phase)*(busy?.12:.035);
 a.lower.rotation.x=-.80;
 a.upper.rotation.z=sign*.10;l.upper.rotation.z=sign*.045;
 l.upper.rotation.x=-Math.PI/2.1;l.lower.rotation.x=Math.PI/2.1;
 }
 const blink=(t+phase)%5.3<.1;for(let eye of r.eyes)eye.scale.y=blink?.012:.065;
}
const v=new T.Vector3();
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();viewport.classList.remove('webgl-on');fallback.hidden=false;document.getElementById('sceneStatus').textContent='3D-контекст потерян — обновите страницу';renderer.domElement.hidden=true;document.getElementById('cameraControls').hidden=true;bridge.labels.forEach((b,i)=>{b.hidden=false;b.style.left=(i===4?50:12.5+25*((i>4?i-1:i)%4))+'%';b.style.top=(i<4?10:i===4?42:74)+'%'})});
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||renderer.domElement.hidden)return;
 const dt=Math.min((now-last)/1000,.05);last=now;if(anim)elapsed+=dt;
 if(goal){camera.position.lerp(goal.pos,.11);controls.target.lerp(goal.target,.11);if(camera.position.distanceTo(goal.pos)<.04&&controls.target.distanceTo(goal.target)<.04)goal=null}
 controls.update();
 for(const room of rooms){
 pose(room,elapsed);
 room.selected.visible=bridge.selected()===room.i;
 const label=bridge.labels[room.i];room.label.getWorldPosition(v);v.project(camera);
 label.style.left=((v.x+1)*50)+'%';label.style.top=((1-v.y)*50)+'%';
 label.hidden=(bridge.selected()>=0&&bridge.selected()!==room.i)||v.z>1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05;
 if(room.g.userData.orb)room.g.userData.orb.rotation.y=elapsed*.32;
 }
 renderer.render(scene,camera);
}
document.getElementById('sceneStatus').textContent='3D · анимация демонстрационная';
document.getElementById('cameraControls').hidden=false;
requestAnimationFrame(frame);
