// A Phoenix-inspired animated arena rendered with the laptop's existing WebGL context.
export function createPhoenixGame(THREE, {renderer, preview = false, width = 1280, height = 720, onSound = () => {}} = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#a9cdd5'); scene.fog = new THREE.Fog('#bccdc6', 23, 62);
  const camera = new THREE.PerspectiveCamera(67, width / height, .045, 90); camera.rotation.order = 'YXZ'; scene.add(camera);
  const target = new THREE.WebGLRenderTarget(width, height, {generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  target.texture.colorSpace = THREE.SRGBColorSpace; target.samples = preview ? 0 : 2;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  const cube = new THREE.BoxGeometry(1,1,1); geometries.add(cube);
  const solids = [], bounds = [], bots = [], fields = [], projectiles = [], tracers = [], effects = [];
  const ray = new THREE.Raycaster(), temp = new THREE.Vector3(), forward = new THREE.Vector3();
  const clamp = THREE.MathUtils.clamp;
  const mat = (color, extra={}) => {const m=new THREE.MeshStandardMaterial({color,roughness:.85,...extra});materials.add(m);return m;};
  const basic = (color, extra={}) => {const m=new THREE.MeshBasicMaterial({color,...extra});materials.add(m);return m;};
  const sand=mat('#d6bda4'), shade=mat('#baa18d'), trim=mat('#ece0c5'), roof=mat('#92665d'), dark=mat('#263440'), metal=mat('#3d4d5b',{metalness:.45,roughness:.4}), teal=mat('#59c8a5',{emissive:'#23634f',emissiveIntensity:.6});
  function box(parent,size,pos,finish,solid=false){const m=new THREE.Mesh(cube,finish);m.scale.set(...size);m.position.set(...pos);parent.add(m);if(solid){solids.push(m);bounds.push(new THREE.Box3(new THREE.Vector3(pos[0]-size[0]/2,pos[1]-size[1]/2,pos[2]-size[2]/2),new THREE.Vector3(pos[0]+size[0]/2,pos[1]+size[1]/2,pos[2]+size[2]/2)));}return m;}
  scene.add(new THREE.HemisphereLight('#fff0d5','#61798a',2.3));
  const sun=new THREE.DirectionalLight('#ffe4ba',2.5);sun.position.set(-12,20,8);scene.add(sun);
  box(scene,[24,.2,46],[0,-.12,-8],mat('#aaa995'));
  const seam=mat('#919a89');for(let z=-29;z<15;z+=3)box(scene,[19,.01,.025],[0,-.012,z],seam);
  for(let x=-9;x<10;x+=2)box(scene,[.025,.01,43],[x,-.012,-7],seam);
  for(const side of [-1,1]){
    box(scene,[2,7,44],[side*10,3.5,-8],side<0?shade:sand,true);
    box(scene,[2.4,.22,44.3],[side*10,7.1,-8],roof);
    box(scene,[.2,.3,44],[side*8.96,.15,-8],trim);
    for(const z of [-24,-18,-12,-6,0,6]){
      box(scene,[.08,1.7,1.2],[side*8.95,4,z],dark);
      box(scene,[.22,.13,1.5],[side*8.84,3.1,z],trim);
      box(scene,[.15,1.8,.08],[side*8.82,4,z],metal);
    }
  }
  box(scene,[20,6,1],[0,3,14],sand,true);
  for(const side of [-1,1])box(scene,[7.5,6,1],[side*6.25,3,-29],sand,true);
  box(scene,[5,2,1],[0,5,-29],sand,true);
  const archGeo=new THREE.TorusGeometry(2.45,.25,6,24,Math.PI);geometries.add(archGeo);
  const arch=new THREE.Mesh(archGeo,trim);arch.position.set(0,2,-28.4);scene.add(arch);
  box(scene,[5,4,1],[0,2,-34],shade,true);
  box(scene,[3,12,3],[-5,6,-36],sand);
  const roofGeo=new THREE.ConeGeometry(2.7,2.1,4);geometries.add(roofGeo);
  const cap=new THREE.Mesh(roofGeo,roof);cap.rotation.y=Math.PI/4;cap.position.set(-5,13,-36);scene.add(cap);
  box(scene,[.9,1.8,.1],[-5,10,-34.45],dark);
  // Mid cover creates readable lanes and corners for curving utility.
  for(const [x,z,w,h,d] of [[-3,-3,2.4,2.2,2.5],[3.8,-10,2.4,2.2,2.4],[-5,-18,3,2,2],[1,-22,2,1.2,2]]){
    box(scene,[w,h,d],[x,h/2,z],metal,true);
    box(scene,[w*.85,h*.75,.03],[x,h/2,z+d/2+.02],teal);
    for(const direction of [-1,1]){const brace=box(scene,[.1,h*1.1,.05],[x,h/2,z+d/2+.05],dark);brace.rotation.z=direction*.7;}
  }
  box(scene,[2,3,5],[6,1.5,-2],sand,true);
  const signCanvas=document.createElement('canvas');signCanvas.width=128;signCanvas.height=128;
  const sc=signCanvas.getContext('2d');sc.fillStyle='#9c6057';sc.font='bold 105px Arial';sc.fillText('A',22,109);
  const signTexture=new THREE.CanvasTexture(signCanvas);textures.add(signTexture);signTexture.colorSpace=THREE.SRGBColorSpace;
  const signGeo=new THREE.PlaneGeometry(2,2);geometries.add(signGeo);
  const sign=new THREE.Mesh(signGeo,basic('#ffffff',{map:signTexture,transparent:true}));sign.position.set(5,3,-28.45);scene.add(sign);
  const torso=mat('#773d56'), enemyAccent=mat('#ff6c89',{emissive:'#771b35',emissiveIntensity:.7}), skin=mat('#c89577'), sleeve=mat('#303c4d');
  const headGeo=new THREE.SphereGeometry(.16,10,8);geometries.add(headGeo);
  const training = [[-1.4,-8],[5,-16],[-4,-24],[2,-26]];
  // Straight paths through the courtyard, each with room to move beside cover.
  const roster = [
    [-7.6,-21,'Iso'], [-1,-19,'Skye'], [2,-24,'Reyna'],
    [6.9,-23,'Neon'], [-5.5,-14,'Raze'],
    [-5.6,4,'Raze'], [-1.2,3,'Skye'], [2,4.8,'Reyna'], [4,2.8,'Neon']
  ];
  // Share finishes across both squads. Silhouettes identify agents from behind too.
  const styles = preview && {
    Iso:   [mat('#e3e7fa'),mat('#805aff'),mat('#242036')],
    Raze:  [mat('#467651'),mat('#ff841a'),mat('#39212a')],
    Reyna: [mat('#372052'),mat('#d64cfa'),mat('#29133c')],
    Skye:  [mat('#416338'),mat('#8bd453'),mat('#e86a29')],
    Neon:  [mat('#123594'),mat('#fff159'),mat('#139afa')]
  };
  function dressAgent(root,name,stripe){
    const [,accent,hair]=styles[name];
    const piece=(size,pos,material)=>box(root,size,pos,material);
    piece([.51,.1,.34],[0,1.32,0],stripe);
    piece([.49,.08,.33],[0,.84,0],accent);
    piece([.31,.14,.31],[0,1.73,-.025],hair);
    piece([.31,.2,.13],[0,1.62,-.11],hair);
    if(name==='Raze'){
      piece([.36,.13,.36],[0,1.8,0],accent);
      piece([.33,.04,.22],[0,1.75,-.21],accent);
      piece([.34,.38,.18],[0,1.13,-.23],accent);
      for(const side of [-1,1])piece([.1,.2,.18],[side*.18,1.62,0],dark);
    }else if(name==='Skye'){
      piece([.35,.08,.35],[0,1.71,0],accent);
      piece([.19,.51,.16],[0,1.49,-.25],hair).rotation.x=.32;
      for(const side of [-1,1])piece([.09,.51,.36],[side*.15,1.14,0],dark);
    }else if(name==='Reyna'){
      piece([.34,.62,.18],[0,1.42,-.2],hair);
      piece([.34,.15,.18],[0,1.06,-.2],accent);
      piece([.23,.18,.4],[-.28,1.4,0],accent).rotation.z=.48;
      piece([.13,.13,.04],[0,1.22,.16],accent).rotation.z=.785;
    }else if(name==='Neon'){
      for(const side of [-1,1]){
        piece([.14,.39,.15],[side*.21,1.78,-.15],hair).rotation.z=-side*.62;
        piece([.14,.08,.16],[side*.17,1.73,-.15],accent).rotation.z=-side*.62;
        piece([.07,.45,.35],[side*.13,1.1,0],accent).rotation.z=-side*.36;
      }
    }else{
      piece([.44,.2,.43],[0,1.46,0],accent);
      piece([.5,.15,.45],[0,1.39,0],styles.Iso[0]);
      piece([.23,.23,.05],[0,1.11,-.17],accent).rotation.z=.785;
      piece([.13,.13,.05],[0,1.11,-.2],dark).rotation.z=.785;
    }
  }
  const allies=[], rivals=[];
  const cyan=basic('#52ffe0'), coral=basic('#ff5370');
  for(const [index,start] of (preview ? roster : training).entries()){
    const root=new THREE.Group();scene.add(root);
    const bot={root,start:new THREE.Vector3(start[0],0,start[1]),hp:150,blind:0,shot:1+index*.2,dead:0,parts:[],legs:[],index};
    bot.ally=index>=5;
    bot.name=start[2];
    (bot.ally ? allies : rivals).push(bot);
    const uniform=preview ? styles[bot.name][0] : torso;
    if(preview){
      const stripe=bot.ally ? cyan : coral;
      root.name=bot.name;
      dressAgent(root,bot.name,stripe);
      const marker=new THREE.Mesh(new THREE.ConeGeometry(.13,.18,4),stripe);
      geometries.add(marker.geometry);marker.rotation.x=Math.PI;marker.position.y=2.18;root.add(marker);
    }
    const body=box(root,[.48,.68,.3],[0,1.1,0],uniform);body.userData.bot=bot;bot.parts.push(body);
    const head=new THREE.Mesh(headGeo,skin);head.position.y=1.62;head.userData.bot=bot;head.userData.head=true;root.add(head);bot.parts.push(head);
    box(root,[.3,.07,.18],[0,1.65,.1],bot.ally ? cyan : enemyAccent);
    for(const side of [-1,1]){bot.legs.push(box(root,[.17,.68,.22],[side*.14,.43,0],dark));const arm=box(root,[.14,.5,.18],[side*.29,1.17,.17],uniform);arm.rotation.x=-.9;}
    bot.prop=new THREE.Group();
    bot.prop.position.set(-.09,1.35,.39);
    root.add(bot.prop);
    box(bot.prop,[.095,.12,.62],[0,0,0],dark);
    if(preview){
      box(bot.prop,[.075,.075,.26],[0,.01,.39],metal);
      box(bot.prop,[.101,.028,.39],[0,.025,.04],bot.ally?cyan:coral);
      box(bot.prop,[.07,.14,.085],[0,-.1,-.06],dark).rotation.x=-.18;
    }
    bots.push(bot);
    const shadowGeo=new THREE.CircleGeometry(.46,12);geometries.add(shadowGeo);
    const shadow=new THREE.Mesh(shadowGeo,basic('#203b34',{transparent:true,opacity:.22,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);bot.shadow=shadow;
  }
  const rifle=new THREE.Group();camera.add(rifle);
  box(rifle,[.13,.17,.68],[0,0,-.2],dark);box(rifle,[.1,.065,.5],[0,.11,-.25],metal);
  box(rifle,[.045,.045,.46],[0,.025,-.77],dark);box(rifle,[.16,.19,.32],[0,-.01,.27],dark);
  const mag=box(rifle,[.1,.28,.16],[0,-.18,-.13],dark);mag.rotation.x=-.18;
  box(rifle,[.145,.022,.55],[0,.025,-.18],mat('#a44954'));box(rifle,[.026,.08,.03],[0,.16,-.45],dark);
  box(rifle,[.13,.1,.2],[-.04,-.12,-.35],skin);const arm=box(rifle,[.16,.18,.55],[-.18,-.27,-.06],sleeve);arm.rotation.z=-.5;
  box(rifle,[.14,.15,.2],[0,-.17,.15],skin);box(rifle,[.21,.24,.55],[.1,-.32,.4],sleeve);
  const fireOrange=basic('#ff7d25',{transparent:true,opacity:.83,depthWrite:false}),fireCore=basic('#ffe0a0',{transparent:true,opacity:.92,depthWrite:false});
  const cone=new THREE.ConeGeometry(1,1,6);geometries.add(cone);
  const flash=new THREE.Mesh(cone,fireCore);flash.rotation.x=-Math.PI/2;flash.position.set(0,.025,-1.1);flash.scale.set(.11,.25,.11);rifle.add(flash);
  const hand=new THREE.Group();camera.add(hand);box(hand,[.16,.18,.4],[0,-.13,.18],sleeve);box(hand,[.14,.09,.17],[0,0,-.03],skin);
  for(let i=0;i<4;i++){const f=box(hand,[.025,.035,.12],[-.048+i*.032,.035,-.12],skin);f.rotation.x=-.45;}
  const ballGeo=new THREE.SphereGeometry(.12,10,8);geometries.add(ballGeo);
  const heldBall=new THREE.Mesh(ballGeo,fireCore);heldBall.position.set(0,.12,-.08);hand.add(heldBall);
  const fireLight=new THREE.PointLight('#ff9b42',0,8,2);scene.add(fireLight);
  const particleGeo=new THREE.BufferGeometry();const particleData=new Float32Array(72*3);particleGeo.setAttribute('position',new THREE.BufferAttribute(particleData,3));geometries.add(particleGeo);
  const sparks=new THREE.Points(particleGeo,new THREE.PointsMaterial({color:'#ffc773',size:.06,transparent:true,opacity:.8,depthWrite:false}));materials.add(sparks.material);sparks.frustumCulled=false;scene.add(sparks);
  const flameDummy=new THREE.Object3D();
  const ringGeo=new THREE.RingGeometry(.48,.59,24);geometries.add(ringGeo);
  const anchor=new THREE.Mesh(ringGeo,fireCore);anchor.rotation.x=-Math.PI/2;scene.add(anchor);
  const hudCanvas=document.createElement('canvas');hudCanvas.width=width;hudCanvas.height=height;
  const hud=hudCanvas.getContext('2d');const hudTexture=new THREE.CanvasTexture(hudCanvas);hudTexture.colorSpace=THREE.SRGBColorSpace;textures.add(hudTexture);
  const modelDisposers=[];
  const hudScene=new THREE.Scene(),hudCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);hudCamera.position.z=1;
  const hudGeo=new THREE.PlaneGeometry(2,2);geometries.add(hudGeo);
  hudScene.add(new THREE.Mesh(hudGeo,basic('#ffffff',{map:hudTexture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false})));
  const keys=new Set();let trigger=false,bendHeld=false,curveDirection=-1,time=0,shotTimer=0,lastShot=-100,footTimer=0,fireSound=0,lastHud=-1;
  let yaw=0,pitch=0,vy=0,grounded=true,crouched=false,recoil=0,kick=0,flashTime=0,hurtTime=0,hitTime=0,deadTime=0,wallBend=0;
  let demoTarget=null,demoBurst=0,demoRestUntil=0;
  const position=new THREE.Vector3(0,0,8);let ultimate=null;
  const state={health:100,armor:50,ammo:25,kills:0,equipped:'rifle',reload:0,blind:0,alive:true,message:'',cooldowns:{C:0,Q:0,E:0,X:0},charges:{C:1,Q:2,E:1,X:1}};
  const match={score:[0,0],remaining:22,result:'',pause:0,feed:[]};
  if(preview)state.match=match;
  const player={name:'Phoenix',ally:true,root:{position},get hp(){return state.health;}};
  const squad=[player,...allies];
  const living=team=>team.filter(member=>member.hp>0).length;
  let bannerStart = -Infinity;
  function record(source,victim){
    if(source===player)bannerStart=time;
    match.feed.unshift({source,victim,until:time+3});
    match.feed.length=Math.min(3,match.feed.length);
  }
  function sound(name){if(!preview)onSound(name);}
  function cameraPose(){camera.position.set(position.x,position.y+(crouched?1.03:1.65),position.z);camera.rotation.set(pitch+recoil,yaw,0,'YXZ');camera.updateMatrixWorld(true);}
  function obstructed(a,b,includeFire=true){temp.subVectors(b,a);const distance=temp.length();ray.set(a,temp.normalize());ray.far=Math.max(0,distance-.1);if(ray.intersectObjects(solids,false).length)return true;
    if(includeFire)for(const field of fields)if(field.type==='wall')for(const p of field.points){temp.subVectors(b,a);const fraction=clamp(new THREE.Vector3().subVectors(p,a).dot(temp)/temp.lengthSq(),0,1);if(temp.multiplyScalar(fraction).add(a).distanceTo(new THREE.Vector3(p.x,clamp(a.y,0,2.5),p.z))<.6)return true;}return false;}
  function blocked(x,z){return bounds.some(b=>position.y<b.max.y-.04&&position.y+(crouched?1.1:1.7)>b.min.y&&x>b.min.x-.28&&x<b.max.x+.28&&z>b.min.z-.28&&z<b.max.z+.28);}
  function returnToAnchor(){if(!ultimate)return;position.copy(ultimate.position);yaw=ultimate.yaw;pitch=ultimate.pitch;vy=0;state.health=100;state.alive=true;state.blind=0;ultimate=null;state.message='RUN IT BACK / RETURNED';sound('return');}
  function damage(amount){if(!state.alive)return;const absorbed=Math.min(state.armor,amount*.66);state.armor-=absorbed;state.health-=amount-absorbed;hurtTime=.18;if(state.health<=0){if(ultimate)returnToAnchor();else{state.health=0;state.alive=false;deadTime=3;trigger=false;state.message='ELIMINATED / N TO RESTART';}}}
  function hurtBot(bot,amount,source=player){
    if(bot.hp<=0)return;
    bot.hp-=amount;
    if(source===player)hitTime=.13;
    if(bot.hp<=0){
      bot.dead=6;
      if(preview){bot.root.visible=bot.shadow.visible=false;record(source,bot);}
      if(source===player){state.kills++;state.message='TARGET DOWN';sound('hit');}
    }
  }
  function tracer(a,b,color='#ffe4a4'){const g=new THREE.BufferGeometry().setFromPoints([a,b]);const m=new THREE.LineBasicMaterial({color,transparent:true,opacity:.85});const line=new THREE.Line(g,m);line.frustumCulled=false;scene.add(line);tracers.push({line,life:.065});}
  function shoot(){if(!state.alive||state.equipped!=='rifle'||state.reload>0||shotTimer>0)return;if(!state.ammo){reload();return;}
    if(preview&&(!demoTarget||demoTarget.hp<=0||state.blind>0))return;
    const rested=time-lastShot>.32;const moving=keys.has('KeyW')||keys.has('KeyA')||keys.has('KeyS')||keys.has('KeyD');
    const spread=(!grounded?.07:moving?.025:rested?0:.0025+kick*.002);cameraPose();camera.getWorldDirection(forward);
    forward.x+=(Math.random()-.5)*spread;forward.y+=(Math.random()-.5)*spread;forward.normalize();ray.set(camera.position,forward);ray.far=70;
    scene.updateMatrixWorld(true);const hits=ray.intersectObjects([...solids,...rivals.filter(b=>b.hp>0).flatMap(b=>b.parts)],false);const hit=hits[0];
    // Do not spend a preview round unless the actual shot ray intersects the acquired enemy.
    if(preview&&hit?.object.userData.bot!==demoTarget)return;
    const end=hit?hit.point.clone():camera.position.clone().addScaledVector(forward,65);
    if(hit?.object.userData.bot)hurtBot(hit.object.userData.bot,hit.object.userData.head?160:40);
    const muzzle=new THREE.Vector3(0,.025,-1.1);rifle.localToWorld(muzzle);tracer(muzzle,end);state.ammo--;shotTimer=.105;flashTime=.045;
    kick=rested?1:Math.min(12,kick+1);recoil=Math.min(.16,recoil+.012+kick*.002);yaw+=Math.sin(kick*1.8)*.0015;lastShot=time;sound('gun');return true;}
  function reload(){if(state.reload||state.ammo===25||state.equipped!=='rifle'||!state.alive)return;state.reload=2.25;trigger=false;sound('reload');}
  function equip(key){if(!state.alive||state.reload>0)return;if(key==='1'){state.equipped='rifle';bendHeld=false;return;}if(!(key in state.charges)||!state.charges[key])return;
    if(key==='X'){if(ultimate)return;ultimate={position:position.clone(),yaw,pitch,life:10};state.charges.X=0;state.cooldowns.X=30;state.message='RUN IT BACK / 10 SECONDS';sound('ult');return;}
    state.equipped=key;bendHeld=false;wallBend=0;trigger=false;}
  function consume(key){state.charges[key]--;state.cooldowns[key]=key==='Q'?8:key==='C'?14:12;state.equipped='rifle';}
  function flameField(type,points,life){const count=type==='wall'?points.length:22;const group=new THREE.Group();scene.add(group);
    const flame=new THREE.InstancedMesh(cone,fireOrange,count),core=new THREE.InstancedMesh(cone,fireCore,count);for(const mesh of [flame,core]){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);}
    let floor=null;if(type==='pool'){const g=new THREE.CircleGeometry(2.2,32);const m=basic('#ff7c27',{transparent:true,opacity:.4,depthWrite:false});floor=new THREE.Mesh(g,m);floor.rotation.x=-Math.PI/2;floor.position.copy(points[0]);floor.position.y=.013;group.add(floor);}
    fields.push({type,points,life,total:life,group,flame,core,count,floor});sound('fire');}
  function cast(direction=-1){if(!state.alive)return;const key=state.equipped;if(!['C','Q','E'].includes(key)||!state.charges[key])return;
    cameraPose();camera.getWorldDirection(forward);
    if(key==='C'){const points=[],origin=position.clone();let heading=yaw;for(let i=1;i<=26;i++){heading+=wallBend*.035;const p=origin.clone().add(new THREE.Vector3(-Math.sin(heading)*i*.48,0,-Math.cos(heading)*i*.48));if(blocked(p.x,p.z))break;points.push(p);}if(points.length)flameField('wall',points,7);bendHeld=false;}
    else{const mesh=new THREE.Mesh(ballGeo,fireCore);scene.add(mesh);mesh.position.copy(camera.position).addScaledVector(forward,.65);const velocity=forward.clone().multiplyScalar(key==='E'?11:7.5);if(key==='E')velocity.y+=3.5;
      projectiles.push({kind:key,mesh,velocity,life:key==='Q'?.72:4,age:0,direction,heading:yaw});sound('cast');}
    consume(key);}
  function detonateFlash(p){const check=(eye,look)=>{temp.subVectors(p,eye);return temp.length()<20&&temp.normalize().dot(look)>.2&&!obstructed(eye,p,false);};
    camera.getWorldDirection(forward);if(check(camera.position,forward))state.blind=1.65;
    for(const bot of bots)if(bot.hp>0){const eye=bot.root.position.clone();eye.y=1.6;const look=camera.position.clone().sub(eye).normalize();if(check(eye,look))bot.blind=2.6;}
    const m=basic('#fff0c4',{transparent:true,opacity:.65,depthWrite:false});const mesh=new THREE.Mesh(ballGeo,m);mesh.position.copy(p);mesh.scale.setScalar(4);scene.add(mesh);effects.push({mesh,life:.18,total:.18});sound('flash');}
  function reset(){position.set(0,0,8);yaw=0;pitch=0;vy=0;recoil=0;kick=0;ultimate=null;trigger=false;bendHeld=false;keys.clear();state.health=100;state.armor=50;state.ammo=25;state.alive=true;state.equipped='rifle';state.reload=0;state.blind=0;state.kills=0;state.message='';deadTime=0;
    for(const k of ['C','Q','E','X']){state.charges[k]=k==='Q'?2:1;state.cooldowns[k]=0;}for(const bot of bots){bot.hp=150;bot.blind=0;bot.shot=1+bot.index*.3;bot.root.position.copy(bot.start);bot.root.visible=true;bot.dead=0;
      bot.shadow.visible=true;bot.shadow.position.set(bot.start.x,.005,bot.start.z);
      bot.facing=bot.root.rotation.y=bot.ally?Math.PI:0;
      if(preview)bot.shot=1.1+(bot.index%5)*.24;
    }
    for(const field of fields){scene.remove(field.group);field.flame.dispose();field.core.dispose();if(field.floor){field.floor.geometry.dispose();field.floor.material.dispose();materials.delete(field.floor.material);}}fields.length=0;
    for(const p of projectiles)scene.remove(p.mesh);projectiles.length=0;state.message=preview?'':'PHOENIX / TRAINING';
    if(preview){
      if(Math.max(...match.score)>=3)match.score.fill(0);
      Object.assign(match,{remaining:22,result:'',pause:0,feed:[]});
      demoTarget=null;demoBurst=0;demoRestUntil=0;shotTimer=0;
      bannerStart=-Infinity;
    }}
  function pointerDown(button){if(state.equipped==='rifle'){if(button===0)trigger=true;}else if(state.equipped==='C'){if(button===0)bendHeld=true;}else cast(button===2?1:-1);}
  function pointerUp(button){if(button===0){trigger=false;if(bendHeld)cast();}}
  function look(dx,dy){yaw-=dx*.0021;pitch=clamp(pitch-dy*.0021,-1.35,1.35);if(bendHeld)wallBend=clamp(wallBend-dx*.012,-1,1);}
  function updateTeams(dt){
    const t=22-match.remaining;
    for(const bot of bots){
      bot.root.visible=bot.shadow.visible=bot.hp>0;
      if(bot.hp<=0)continue;
      const p=bot.root.position;
      const oldX=p.x, oldZ=p.z;
      const advance=Math.min(t*(1.65+bot.index%3*.25),[9,8,11,16,5,12,9,12,10][bot.index]);
      const x=bot.start.x+.42*Math.sin(t*1.9+bot.index);
      const z=bot.start.z+(bot.ally?-advance:advance);
      const nextX=p.x+clamp(x-p.x,-2*dt,2*dt);
      if(!blocked(nextX,p.z))p.x=nextX;
      const nextZ=p.z+clamp(z-p.z,-3*dt,3*dt);
      const walking=Math.abs(nextZ-p.z)>.001&&!blocked(p.x,nextZ);
      if(walking)p.z=nextZ;
      bot.shadow.position.set(p.x,.005,p.z);
      const turn=bot.facing-bot.root.rotation.y;
      bot.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-10*dt));
      const distance=Math.hypot(p.x-oldX,p.z-oldZ);
      bot.animate?.(dt,distance);
      bot.legs.forEach((leg,i)=>leg.rotation.x=walking?Math.sin(t*8+i*Math.PI)*.28:0);
      bot.blind=Math.max(0,bot.blind-dt);
      bot.shot-=dt;
      if(bot.shot>0||bot.blind)continue;
      const eye=p.clone();eye.y=1.35;
      const targets=(bot.ally?rivals:squad).filter(other=>other.hp>0);
      targets.sort((a,b)=>p.distanceToSquared(a.root.position)-p.distanceToSquared(b.root.position));
      bot.shot=.25;
      for(const other of targets){
        const goal=other.root.position.clone();goal.y=1.25;
        if(obstructed(eye,goal))continue;
        bot.facing=Math.atan2(goal.x-p.x,goal.z-p.z);
        bot.shot=.55+Math.random()*.45;
        const hit=Math.random()<.64;
        if(!hit)goal.x+=.85;
        tracer(eye,goal,bot.ally?'#52ffe0':'#ff5370');
        if(hit&&other===player){
          damage(24);
          if(!state.alive)record(bot,player);
        }else if(hit)hurtBot(other,bot.ally?22:32,bot);
        break;
      }
    }
  }
  function finishRound(){
    const won=!living(rivals);
    match.score[won?0:1]++;
    match.result=(Math.max(...match.score)===3?'MATCH':'ROUND')+(won?' WON':' LOST');
    match.pause=2.2;
    trigger=false;
  }
  function attract(dt){
    match.remaining=Math.max(0,match.remaining-dt);
    const t=22-match.remaining;
    if(!state.alive){trigger=false;return;}
    position.z=8-Math.min(17,t*1.55);
    position.x=.64*Math.sin(t*1.55);
    if(t>=2&&t<3&&state.charges.E&&state.equipped==='rifle'&&demoTarget){
      equip('E');cast();
    }
    cameraPose();
    const visible=rivals.filter(bot=>{
      if(bot.hp<=0)return false;
      const head=bot.root.position.clone();head.y+=1.62;
      return !obstructed(camera.position,head,true);
    });
    if(!visible.includes(demoTarget)){
      demoTarget=visible.sort((a,b)=>a.root.position.distanceToSquared(camera.position)-b.root.position.distanceToSquared(camera.position))[0]||null;
      demoBurst=0;
    }
    if(demoTarget){
      const dx=demoTarget.root.position.x-position.x,dz=demoTarget.root.position.z-position.z;
      const wanted=Math.atan2(-dx,-dz),wantedPitch=Math.atan2(demoTarget.root.position.y+1.14-camera.position.y,Math.hypot(dx,dz));
      yaw+=Math.atan2(Math.sin(wanted-yaw),Math.cos(wanted-yaw))*Math.min(1,dt*5);
      pitch+=(wantedPitch-recoil-pitch)*Math.min(1,dt*6);
    }
    trigger=!!demoTarget&&t>3.5&&state.equipped==='rifle'&&state.blind<=0&&time>=demoRestUntil;
  }
  function update(dt){dt=clamp(dt,0,.05);time+=dt;
    if(preview&&match.pause>0){
      match.pause-=dt;
      if(match.pause>0)return;
      reset();cameraPose();
    }
    if(preview)attract(dt);shotTimer=Math.max(0,shotTimer-dt);flashTime=Math.max(0,flashTime-dt);hurtTime=Math.max(0,hurtTime-dt);hitTime=Math.max(0,hitTime-dt);state.blind=Math.max(0,state.blind-dt);
    for(const k of ['C','Q','E','X'])if(state.cooldowns[k]>0){state.cooldowns[k]=Math.max(0,state.cooldowns[k]-dt);if(!state.cooldowns[k])state.charges[k]=k==='Q'?2:1;}
    if(ultimate){ultimate.life-=dt;if(ultimate.life<=0)returnToAnchor();}
    if(state.reload>0){state.reload=Math.max(0,state.reload-dt);if(!state.reload)state.ammo=25;}
    if(!preview&&!state.alive){deadTime-=dt;if(deadTime<=0)reset();}
    crouched=keys.has('ControlLeft')||keys.has('ControlRight');const speed=crouched?2.1:4.8;
    if(state.alive&&!preview){let x=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),z=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);const length=Math.hypot(x,z)||1;x/=length;z/=length;
      const nextX=position.x+(Math.cos(yaw)*x-Math.sin(yaw)*z)*speed*dt,nextZ=position.z+(-Math.sin(yaw)*x-Math.cos(yaw)*z)*speed*dt;
      if(!blocked(nextX,position.z))position.x=nextX;if(!blocked(position.x,nextZ))position.z=nextZ;
      if(keys.has('Space')&&grounded){vy=5.4;grounded=false;}
      const oldY=position.y;vy-=15*dt;position.y+=vy*dt;let floor=0;
      for(const b of bounds)if(position.x>b.min.x-.25&&position.x<b.max.x+.25&&position.z>b.min.z-.25&&position.z<b.max.z+.25&&oldY>=b.max.y-.04)floor=Math.max(floor,b.max.y);
      if(position.y<=floor){position.y=floor;vy=0;grounded=true;}else grounded=false;
      footTimer-=dt;if((x||z)&&grounded&&footTimer<=0){sound('step');footTimer=crouched?.55:.34;}
    }
    recoil*=Math.exp(-dt*8);if(time-lastShot>.32)kick=Math.max(0,kick-dt*12);cameraPose();
    if(preview&&!state.alive){
      camera.position.set(0,6,5);camera.lookAt(0,0,-8);
    }
    rifle.visible=state.alive&&state.equipped==='rifle';rifle.position.set(.29,-.28+(state.reload?-.2:0),-.45);rifle.rotation.set(recoil*.5,state.reload?Math.sin(time*4)*.3:-.08,-.035);
    hand.visible=state.alive&&!rifle.visible;hand.position.set(.23,-.23,-.55);hand.rotation.z=-.2;flash.visible=flashTime>0;
    if(trigger&&shoot()&&preview){
      demoBurst++;
      if(demoBurst>=3||demoTarget.hp<=0){demoBurst=0;demoRestUntil=time+.45;}
    }
    for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i],old=p.mesh.position.clone();p.life-=dt;p.age+=dt;
      if(p.kind==='Q'){const angle=p.direction*dt*2.8;p.velocity.applyAxisAngle(new THREE.Vector3(0,1,0),-angle);}else p.velocity.y-=12*dt;
      p.mesh.position.addScaledVector(p.velocity,dt);const hitWall=obstructed(old,p.mesh.position,false);if(hitWall)p.mesh.position.copy(old);
      if(p.kind==='E'&&hitWall){p.velocity.x*=-.35;p.velocity.z*=-.35;}
      if(p.kind==='E'&&(p.mesh.position.y<=.12||p.life<=0)){const landing=p.mesh.position.clone();landing.y=0;flameField('pool',[landing],6);scene.remove(p.mesh);projectiles.splice(i,1);}
      else if(p.kind==='Q'&&(p.life<=0||hitWall)){detonateFlash(p.mesh.position);scene.remove(p.mesh);projectiles.splice(i,1);}
    }
    for(let i=fields.length-1;i>=0;i--){const field=fields[i];field.life-=dt;if(field.life<=0){scene.remove(field.group);field.flame.dispose();field.core.dispose();if(field.floor){field.floor.geometry.dispose();field.floor.material.dispose();materials.delete(field.floor.material);}fields.splice(i,1);continue;}
      const strength=Math.min(1,(field.total-field.life)*5,field.life*2);
      for(let j=0;j<field.count;j++){const point=field.type==='wall'?field.points[j]:field.points[0];const angle=j*2.399,radius=Math.sqrt((j+.5)/field.count)*2;const x=point.x+(field.type==='wall'?0:Math.cos(angle)*radius),z=point.z+(field.type==='wall'?0:Math.sin(angle)*radius);const h=(field.type==='wall'?2.5:.65)*strength*(1+Math.sin(time*7+j)*.12);flameDummy.position.set(x,h/2,z);flameDummy.rotation.set(0,0,Math.sin(time*4+j)*.1);flameDummy.scale.set(field.type==='wall'?.35:.22,h,field.type==='wall'?.35:.22);flameDummy.updateMatrix();field.flame.setMatrixAt(j,flameDummy.matrix);flameDummy.scale.multiplyScalar(.6);flameDummy.position.y=h*.3;flameDummy.updateMatrix();field.core.setMatrixAt(j,flameDummy.matrix);}
      field.flame.instanceMatrix.needsUpdate=true;field.core.instanceMatrix.needsUpdate=true;if(field.floor)field.floor.material.opacity=.4*strength;
      const inside=p=>field.type==='wall'?p.y<2.5&&field.points.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<.55):p.y<.8&&Math.hypot(p.x-field.points[0].x,p.z-field.points[0].z)<2.2;
      if(inside(position)&&state.alive)state.health=Math.min(100,state.health+25*dt);for(const bot of rivals)if(bot.hp>0&&inside(bot.root.position))hurtBot(bot,45*dt);
    }
    if(preview){
      updateTeams(dt);
      if(!living(squad)||!living(rivals)||match.remaining<=0)finishRound();
    }else for(const bot of bots){if(bot.hp<=0){bot.dead-=dt;bot.root.visible=false;bot.shadow.visible=false;if(bot.dead<=0){bot.hp=150;bot.shot=1;bot.root.visible=true;}continue;}bot.shadow.visible=true;bot.blind=Math.max(0,bot.blind-dt);
      const candidate=bot.start.x+(bot.index%2?Math.sin(time*.9+bot.index)*1.4:0);bot.root.position.set(candidate,0,bot.start.z);bot.root.lookAt(position.x,0,position.z);bot.shadow.position.set(candidate,.005,bot.start.z);
      bot.legs.forEach((leg,j)=>{leg.rotation.x=bot.index%2?Math.sin(time*4+j*Math.PI)*.2:0;});bot.shot-=dt;
      const eye=bot.root.position.clone();eye.y=1.6;if(!preview&&state.alive&&bot.shot<=0&&!bot.blind&&eye.distanceTo(camera.position)<28&&!obstructed(eye,camera.position)){bot.shot=.75+Math.random()*.5;tracer(eye,camera.position.clone().add(new THREE.Vector3((Math.random()-.5)*.7,0,0)),'#ff7f72');if(Math.random()<.52)damage(14);sound('enemy');}
    }
    for(let i=tracers.length-1;i>=0;i--){const t=tracers[i];t.life-=dt;if(t.life<=0){scene.remove(t.line);t.line.geometry.dispose();t.line.material.dispose();tracers.splice(i,1);}}
    for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;e.mesh.material.opacity=Math.max(0,e.life/e.total*.65);if(e.life<=0){scene.remove(e.mesh);e.mesh.material.dispose();materials.delete(e.mesh.material);effects.splice(i,1);}}
    anchor.visible=!!ultimate;if(ultimate){anchor.position.copy(ultimate.position);anchor.position.y+=.02;anchor.rotation.z=time;}
    const origin=fields[0]?.points[0]||projectiles[0]?.mesh.position;sparks.visible=!!origin;
    if(origin){for(let i=0;i<72;i++){const age=(time*.65+i*.037)%1;particleData[i*3]=origin.x+Math.sin(i*2.4)*age*.7;particleData[i*3+1]=age*2.8;particleData[i*3+2]=origin.z+Math.cos(i*2.4)*age*.7;}particleGeo.attributes.position.needsUpdate=true;fireLight.position.copy(origin);fireLight.position.y=1;}
    fireLight.intensity=origin?2:0;fireSound-=dt;if(origin&&fireSound<=0){sound('flame');fireSound=.45;}
  }
  function label(value,x,y,size=18,color='#eef5ec',align='left'){hud.font=`600 ${size}px Arial`;hud.fillStyle=color;hud.textAlign=align;hud.fillText(value,x,y);}
  function drawKillBanner(){
    const age=time-bannerStart;
    if(age>=1.45)return;
    const pop=Math.min(1,age/.22);
    const scale=.72+.28*pop+.19*Math.sin(Math.PI*pop);
    const gold=state.kills===5?'#ffe878':'#ff9647';
    hud.save();
    hud.translate(480,368);
    hud.scale(scale,scale);
    hud.globalAlpha=Math.min(1,(1.45-age)/.32);
    function shape(color, ...points){
      hud.fillStyle=color;
      hud.beginPath();
      for(let i=0;i<points.length;i+=2)hud.lineTo(points[i],points[i+1]);
      hud.closePath();
      hud.fill();
    }
    // Mirrored flame feathers and a short expanding pulse.
    for(const side of [-1,1]){
      hud.save();
      hud.scale(side,1);
      shape('#10202c',24,-18,105,-33,76,-5,86,-5,44,22,24,21);
      shape(gold,32,-14,92,-26,72,-10,32,-2);
      shape('#ff6241',33,3,73,-4,48,13,31,16);
      hud.restore();
    }
    hud.beginPath();
    hud.arc(0,0,36,0,Math.PI*2);
    hud.fillStyle='#101e2c';
    hud.fill();
    hud.strokeStyle=gold;
    hud.lineWidth=4;
    hud.stroke();
    if(age<.38){
      hud.beginPath();
      hud.arc(0,0,38+age*59,0,Math.PI*2);
      hud.strokeStyle='rgba(255,215,144,'+(1-age/.38)+')';
      hud.stroke();
    }
    shape('#fff6de',-19,-11,-10,-21,10,-21,19,-11,18,6,11,10,9,19,-9,19,-11,10,-18,6);
    for(const side of [-1,1]){
      shape('#142331',side*15,-7,side*3,-2,side*6,4,side*13,2);
      hud.fillStyle='#142331';
      hud.fillRect(side*4-1,12,2,8);
    }
    for(let i=0;i<5;i++){
      const x=(i-2)*17,y=45-Math.abs(i-2)*3;
      shape('#101e2c',x-9,y,x,y-9,x+9,y,x,y+9);
      shape(i<state.kills?gold:'#526174',x-6,y,x,y-6,x+6,y,x,y+6);
    }
    hud.restore();
  }
  function matchHud(){
    drawKillBanner();
    const blue='#63ffe1', red='#ff788c';
    hud.fillStyle='#091827ec';hud.fillRect(227,0,506,57);
    label('US   '+living(squad),250,37,25,blue);
    label('THEM   '+living(rivals),710,37,25,red,'right');
    label(match.score[0]+'    0:'+String(Math.ceil(match.remaining)).padStart(2,'0')+'    '+match.score[1],480,38,28,'white','center');
    hud.fillStyle='#091827cc';hud.fillRect(18,18,125,159);
    for(const b of bounds){
      hud.fillStyle='#637684';
      hud.fillRect(80+b.min.x*5,122+b.min.z*3,(b.max.x-b.min.x)*5,(b.max.z-b.min.z)*3);
    }
    for(const member of [...squad,...rivals]){
      if(member.hp<=0)continue;
      const p=member.root.position;
      hud.fillStyle=member===player?'#ffcc75':member.ally?blue:red;
      hud.beginPath();hud.arc(80+p.x*5,122+p.z*3,member===player?5:3.5,0,Math.PI*2);hud.fill();
    }
    match.feed.forEach(({source,victim,until},i)=>{
      if(time>until)return;
      hud.fillStyle='#091827da';hud.fillRect(745,18+i*33,205,30);
      label(source.name,831,40+i*33,18,source.ally?blue:red,'right');
      label('›',847,40+i*33,20,'white','center');
      label(victim.name,863,40+i*33,18,victim.ally?blue:red);
    });
    if(match.result){
      hud.fillStyle='#091827ef';hud.fillRect(292,170,376,87);
      label(match.result,480,225,38,match.result.endsWith('WON')?blue:red,'center');
    }
  }
  function drawHud(){hud.clearRect(0,0,width,height);hud.save();hud.scale(width/960,height/540);
    if(preview)matchHud();else{
    hud.fillStyle='#10202ccb';hud.fillRect(340,0,280,43);label('PHOENIX',360,29,18,'#ffc087');label(`${state.kills} TARGETS`,595,29,18,'#9eead1','right');
    hud.fillStyle='#142833d9';hud.fillRect(20,20,128,128);hud.strokeStyle='#93aaa3';hud.lineWidth=5;hud.strokeRect(37,36,93,92);hud.beginPath();hud.moveTo(67,36);hud.lineTo(67,82);hud.lineTo(109,82);hud.lineTo(109,128);hud.stroke();
    const mx=84+position.x*4,mz=121-(8-position.z)*2;hud.fillStyle='#9eead1';hud.beginPath();hud.arc(mx,clamp(mz,40,130),4,0,Math.PI*2);hud.fill();label('ASCENT / TRAINING',20,170,12);}
    hud.fillStyle='#10202cdd';hud.fillRect(202,479,556,61);label(String(Math.ceil(state.health)),226,520,29,state.health<30?'#ff887c':'#eef5ec');label(`${Math.ceil(state.armor)} ARMOR`,294,520,13,'#a8bfc3');
    for(const [i,k] of ['C','Q','E','X'].entries()){const x=400+i*50;const active=state.equipped===k;hud.fillStyle=active?'#a95337':'#28404d';hud.fillRect(x,489,36,32);label(k,x+18,511,16,state.charges[k]?'#ffc087':'#7e929e','center');if(state.cooldowns[k])label(String(Math.ceil(state.cooldowns[k])),x+18,478,12,'#d6e4e1','center');else if(k==='Q')label(String(state.charges.Q),x+18,478,12,'#d6e4e1','center');}
    label(state.reload?'RELOADING':String(state.ammo),724,520,24,'#eef5ec','right');
    if(preview)label('PHOENIX    /    '+state.kills+' KO',480,451,18,'#ffc087','center');
    else label(state.equipped==='rifle'?'VANDAL / TRAINING':({C:'BLAZE / HOLD FIRE, AIM TO BEND, RELEASE',Q:'CURVEBALL / LEFT OR RIGHT CLICK',E:'HOT HANDS / CLICK TO THROW'}[state.equipped]||''),480,451,14,'#ffc087','center');
    const gap=4+recoil*100+(keys.size?3:0);hud.strokeStyle=hitTime?'#ff9367':'#a9ffdf';hud.lineWidth=2;for(const [a,b,c,d] of [[-gap-7,0,-gap,0],[gap,0,gap+7,0],[0,-gap-7,0,-gap],[0,gap,0,gap+7]]){hud.beginPath();hud.moveTo(480+a,270+b);hud.lineTo(480+c,270+d);hud.stroke();}
    if(ultimate)label(`RUN IT BACK  ${Math.ceil(ultimate.life)}s`,480,84,20,'#ffbc78','center');
    if(hurtTime){hud.fillStyle='#a5322538';hud.fillRect(0,0,960,540);}if(!state.alive&&!match.result)label(preview?'TEAM VIEW':'ELIMINATED / RESTARTING',480,220,28,'#ffad94','center');

    if(state.blind){hud.fillStyle=`rgba(255,246,224,${Math.min(1,state.blind*1.4)})`;hud.fillRect(0,0,960,540);label('FLASHED',480,285,20,'#927865','center');}
    hud.restore();hudTexture.needsUpdate=true;
  }
  function render(){if(lastHud!==time){drawHud();lastHud=time;}const oldTarget=renderer.getRenderTarget(),oldClear=renderer.autoClear;try{renderer.setRenderTarget(target);renderer.autoClear=true;renderer.render(scene,camera);renderer.autoClear=false;renderer.clearDepth();renderer.render(hudScene,hudCamera);}finally{renderer.setRenderTarget(oldTarget);renderer.autoClear=oldClear;}}
  function pause(){keys.clear();trigger=false;bendHeld=false;}
  function dispose(){for(const release of modelDisposers)release();for(const t of tracers){t.line.geometry.dispose();t.line.material.dispose();}for(const f of fields){f.flame.dispose();f.core.dispose();if(f.floor)f.floor.geometry.dispose();}geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());target.dispose();}
  reset();cameraPose();scene.updateMatrixWorld(true);
  return {texture:target.texture,update,render,equip,cast,shoot,reload,look,pointerDown,pointerUp,pause,reset,dispose,keys,state,
    // Read-only integration/test access to scene objects and player position.
    scene,camera,previewRig:preview ? {bots,hudScene,modelDisposers} : null,get position(){return position.clone();},get ultimate(){return ultimate;}};
}
