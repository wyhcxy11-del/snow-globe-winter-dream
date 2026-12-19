import * as THREE from 'three';
import { createSnowfall } from './Snowfall.js';
import { createLargeSnowflakes } from './LargeSnowflakes.js';
import { createWinterBackdrop } from './WinterBackdrop.js';
import { createWinterGround } from '../components/WinterGround.js';
import { createGiftRibbon } from '../components/GiftRibbon.js';
import { createFestiveSprig } from '../components/FestiveSprig.js';
import { createPolarForest } from '../components/PolarForest.js';
import { createExteriorChristmasTree } from '../components/ExteriorChristmasTree.js';
import { createWinterStag } from '../components/WinterStag.js';
import { createWinterStreetLamp } from '../components/WinterStreetLamp.js';
import { createPolarFireworks } from './PolarFireworks.js';
import { createSnowAir } from './SnowAir.js';
import { disposeScene } from '../utils.js';

export function createEnvironment(renderer){
  const scene = new THREE.Scene();
  scene.add(createWinterBackdrop({reflection:true}).mesh);
  scene.add(createSnowAir({mobile:true}).mesh);
  // Feathered diffusion panels give polished glass and lacquer a continuous
  // highlight rolloff. The small window panes retain their distinct divisions.
  const size=64, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const edge=Math.max(Math.abs((x+.5)/size*2-1),Math.abs((y+.5)/size*2-1));
    data[i]=data[i+1]=data[i+2]=255;
    data[i+3]=255*(1-THREE.MathUtils.smoothstep(edge,.42,1));
  }
  const diffuser=new THREE.DataTexture(data,size,size);
  diffuser.magFilter=diffuser.minFilter=THREE.LinearFilter;diffuser.needsUpdate=true;
  function reflector(position, size, tint, intensity, soft=true) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({color:new THREE.Color(tint).multiplyScalar(intensity),side:THREE.DoubleSide,
        map:soft?diffuser:null,transparent:soft,depthWrite:!soft}));
    panel.position.set(...position); panel.lookAt(0,0,0); scene.add(panel);
  }
  reflector([-3.7,4.8,-4.3],[1.35,4.8],0xe4efff,4.8);
  reflector([4,2,-3],[.65,3.9],0xd2e6ff,3.1);
  reflector([-4,.25,-.7],[.38,2.2],0xffc08b,2.1);
  reflector([1,-2.5,2.3],[5.6,1.3],0xb6cce5,1.7);
  for(let x=0;x<3;x++) for(let y=0;y<2;y++)
    reflector([3.4+x*.84,4.5+y*.79,4.8],[.78,.73],0xb0d3f6,2.3,false);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene,.018,.1,80);
  generator.dispose();
  disposeScene(scene);
  return target;
}

export function createAtmosphere(scene,{mobile=false,onFireworkLaunch=null,onFireworkBurst=null}={}){
  const group=new THREE.Group();group.name='Still winter night';scene.add(group);
  const environment=new THREE.Group();environment.name='Environment prepass';group.add(environment);
  const backdrop=createWinterBackdrop({mobile});
  const steadySky=matchMedia('(prefers-reduced-motion: reduce)');
  const contacts=[];
  const ribbon=createGiftRibbon(contacts), sprig=createFestiveSprig(contacts);
  const exteriorTree=createExteriorChristmasTree({mobile,contacts});
  const stag=createWinterStag({contacts});
  const streetLamp=createWinterStreetLamp({mobile,contacts});
  const fireworks=createPolarFireworks({mobile,onLaunch:onFireworkLaunch,onBurst:onFireworkBurst});
  const forest=createPolarForest({mobile});
  const winterGround=createWinterGround({mobile,contacts,forest});
  const groundPools=winterGround.userData.courtyardPools;
  groundPools?.treePoolPos.value.set(exteriorTree.position.x + 0.55, exteriorTree.position.z + 1.15);
  groundPools?.lampPoolPos.value.set(streetLamp.position.x - 0.15, streetLamp.position.z + 0.20);
  environment.add(
    backdrop.mesh,forest.group,winterGround,
    ribbon,sprig,exteriorTree.group,stag.group,streetLamp.group,fireworks.group,
  );
  const snowfall=createSnowfall({mobile,height:innerHeight});
  group.add(snowfall.points);
  const crystals=createLargeSnowflakes({mobile,aspect:innerWidth/innerHeight});
  group.add(crystals.group);
  let viewingCamera;
  return {
    environment,
    exteriorTree,
    stag,
    streetLamp,
    fireworks,
    ribbonLanding: ribbon.userData.landingPoint,
    bindAtmosphere(options){snowfall.bindAtmosphere(options);viewingCamera=options.camera;},
    setTheme(theme){backdrop.setTheme(theme);forest.setTheme?.(theme);},
    setStarMode(mode){backdrop.setStarMode(mode);},
    cycleStarMode(){return backdrop.cycleStarMode();},
    get starMode(){return backdrop.starMode;},
    get starModeLabel(){return backdrop.starModeLabel;},
    setTreeLightMode(mode){exteriorTree.setLightMode(mode);},
    triggerTreeStarPulse(){exteriorTree.triggerStarPulse();},
    triggerMeteorShower(){backdrop.triggerMeteorShower();},
    launchFireworks(count=3){fireworks.launchSalvo(count);},
    update(t,dt,weather) {
      const airTime=steadySky.matches ? 0 : t;
      backdrop.update(t,weather?.cloudCover,airTime,dt);
      forest.update(weather?.cloudCover,t,airTime);
      exteriorTree.update(t,dt);
      stag.update(t,dt);
      streetLamp.update(t,dt,weather);
      fireworks.update(t,dt,weather);
      if (groundPools) {
        const treeBoost = Math.min(1.6, exteriorTree.light.intensity / 4.2) * 0.135;
        groundPools.treePoolColor.value.set(
          exteriorTree.light.color.r * treeBoost,
          exteriorTree.light.color.g * treeBoost,
          exteriorTree.light.color.b * treeBoost,
        );
        const lampBoost = Math.min(2.0, streetLamp.light.intensity / 4.4) * 0.185;
        groundPools.lampPoolColor.value.set(
          streetLamp.light.color.r * lampBoost,
          streetLamp.light.color.g * lampBoost,
          streetLamp.light.color.b * lampBoost,
        );
      }
      snowfall.update(t,dt,weather);
      crystals.update(t,dt,viewingCamera,weather);
    },
    get snowCount() { return snowfall.points.geometry.drawRange.count; },
    resize(h,aspect){backdrop.resize(h);forest.resize(h);snowfall.resize(h);crystals.resize(aspect??innerWidth/innerHeight);}
  };
}



