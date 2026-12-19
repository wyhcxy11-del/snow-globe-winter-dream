import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { VolumetricSnowPass } from './systems/volumetrics/VolumetricSnowPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createFilmFinish } from './systems/FilmFinish.js';
import { createChristmasTree } from './components/ChristmasTree.js';
import { createCottage } from './components/Cottage.js';
import { createPedestal } from './components/Pedestal.js';
import { createBrassPlaque } from './components/BrassPlaque.js';
import { createWindupKey } from './components/WindupKey.js';
import { createTerrain, terrainHeight } from './components/Terrain.js';
import { createTreeGifts } from './components/TreeGifts.js';
import { createMiniatureTrain } from './components/MiniatureTrain.js';
import { createSnowman } from './components/Snowman.js';
import { createSantaSleigh } from './components/SantaSleigh.js';
import { createGlass } from './components/Glass.js';
import { createAtmosphere, createEnvironment } from './systems/Atmosphere.js';
import { createInteriorSnow } from './systems/InteriorSnow.js';
import { createWarmFireflies } from './systems/WarmFireflies.js';
import { createWishOrbs } from './systems/WishOrbs.js';
import { createThemeController, THEMES } from './systems/Themes.js';
import { createMusicBoxAudio } from './systems/MusicBoxAudio.js';
import { parseGreetingParams, buildShareUrl, copyText, DEFAULT_GREETING } from './systems/GreetingShare.js';
import { createPostcardCapture } from './systems/PostcardCapture.js';
import { createAmbientHUD } from './systems/AmbientHUD.js';
import { createInteraction } from './systems/Interaction.js';
import { createMotionShake } from './systems/MotionShake.js';
import { createWinterIntro } from './systems/WinterIntro.js';
import { createWeather } from './systems/Weather.js';
import { createControlDock } from './systems/ControlDock.js';
import { disposeScene } from './utils.js';

const canvas=document.querySelector('#scene');
const mobile=matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
let renderer;
try { renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false}); }
catch { document.querySelector('#fallback').hidden=false; }

if(renderer) {
  const initialGreeting = parseGreetingParams();
  const introGreetingEl = document.querySelector('#winter-intro .intro-greeting');
  const introSignatureEl = document.querySelector('#winter-intro .intro-signature');

  function applyIntroText(msg, sig) {
    const cleanMsg = (msg || DEFAULT_GREETING).trim() || DEFAULT_GREETING;
    const cleanSig = (sig || '').trim();
    if (introGreetingEl) introGreetingEl.textContent = cleanMsg;
    if (introSignatureEl) {
      introSignatureEl.textContent = cleanSig ? `— ${cleanSig} —` : '';
      introSignatureEl.hidden = !cleanSig;
    }
  }
  applyIntroText(initialGreeting.message, initialGreeting.signature);

  const scene=new THREE.Scene();scene.background=new THREE.Color(0x030911);
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.4:1.75));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  // The tiny window frames and fir needles need a full-size transmission
  // capture to stay crisp through the glass at the default product view.
  renderer.transmissionResolutionScale=mobile?.6:1;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;renderer.outputColorSpace=THREE.SRGBColorSpace;
  const environment=createEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.56;
  const camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,90);
  const hemi=new THREE.HemisphereLight(0xb7cce2,0x66564b,.88);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xe2ebff,2.85);key.position.set(-3.7,4.8,-4.3);key.castShadow=true;key.shadow.mapSize.set(mobile?768:2048,mobile?768:2048);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=5;key.shadow.camera.bottom=-4;key.shadow.camera.near=.5;key.shadow.camera.far=18;key.shadow.normalBias=.014;key.shadow.bias=-.00015;key.shadow.radius=4;key.shadow.intensity=.69;key.target.position.set(0,1.3,0);scene.add(key,key.target);
  const rim=new THREE.DirectionalLight(0xb8cfe6,1.12);rim.position.set(-3.8,4.6,4.2);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xffdfc2,.79);fill.position.set(1,3,6);scene.add(fill);
  // Grazing bounce at the wood/snow contact reveals the carved ridges and brass plaque.
  const bronzeBounce = new THREE.SpotLight(0xffc79b, 16, 7, .59, .95, 2);
  bronzeBounce.position.set(-3.4, 1.75, 2.4);
  bronzeBounce.target.position.set(-.45, .54, .89);
  scene.add(bronzeBounce, bronzeBounce.target);
  const snowPool=new THREE.PointLight(0xb3d3eb,7.6,9,2);snowPool.position.set(-1.8,1.35,-2.5);scene.add(snowPool);
  let musicBoxRef = null;
  const atmosphere=createAtmosphere(scene,{
    mobile,
    onFireworkLaunch:()=>musicBoxRef?.playChime('firework-launch'),
    onFireworkBurst:()=>musicBoxRef?.playChime('firework-burst'),
  });
  const pivot=new THREE.Group();pivot.name='SnowGlobe pivot';pivot.position.y=2.05;scene.add(pivot);
  const globe=new THREE.Group();globe.name='SnowGlobe';globe.position.y=-2.05;pivot.add(globe);
  const pedestal=createPedestal();pedestal.scale.y=1.7;
  const brassPlaque=createBrassPlaque({message:initialGreeting.message,signature:initialGreeting.signature});
  const windupKey=createWindupKey();
  globe.add(pedestal,brassPlaque.group,windupKey.group,createTerrain(),createTreeGifts());
  const tree=createChristmasTree({height:2.90,radius:.99,seed:73,detailScale:mobile?.62:1});tree.group.position.set(-.30,terrainHeight(-.30,-.19),-.19);globe.add(tree.group);
  const house=createCottage({seed:27,mobile});house.group.position.set(.83,terrainHeight(.83,.30),.30);house.group.rotation.y=-.30;house.group.scale.setScalar(.91);globe.add(house.group);
  const snowman=createSnowman();globe.add(snowman.group);
  const evergreens=[];
  // Outer decorative firs sit cleanly inside the curved miniature railway corridor.
  for(const [x,z,height,radius,seed] of [[-.98,-.46,1.55,.39,13],[.92,-.68,1.62,.39,18],[.10,-1.08,1.39,.35,24],[-.96,.46,.67,.23,52],[.84,.92,.54,.22,42],[.24,1.16,.36,.17,93]]) {
    const pine=createChristmasTree({height,radius,decorated:false,seed,detailScale:mobile?.56:1});pine.group.position.set(x,terrainHeight(x,z),z);globe.add(pine.group);evergreens.push(pine);
  }
  const train=createMiniatureTrain({mobile});globe.add(train.group);
  const sleigh=createSantaSleigh({mobile});globe.add(sleigh.group);
  const interiorSnow=createInteriorSnow({count:mobile?1100:2000});
  const fireflies=createWarmFireflies({mobile});
  const glass=createGlass({mobile});
  globe.add(interiorSnow.points,fireflies.points,glass);
  const wishOrbs=createWishOrbs({bannerElement:document.querySelector('#winter-wish-banner')});
  scene.add(wishOrbs.points);
  const snowLighting = { tree: 1, house: 1 };
  tree.update(0, 0);
  const baseTreeLight = tree.light.intensity, baseHouseLight = house.light.intensity;
  for(const child of globe.children)if(child!==pedestal&&child!==brassPlaque.group&&child!==windupKey.group)child.position.y+=.47;

  const LIGHT_MODE_ORDER = ['steady', 'breathe', 'chase'];
  const themes = createThemeController(initialGreeting.theme || 'polar');
  let controlDock = null;
  let ambientHud = null;
  let postcard = null;

  const musicBox = createMusicBoxAudio({
    onStateChange: state => controlDock?.syncAudio(state),
  });
  musicBoxRef = musicBox;

  function triggerFireworks() {
    atmosphere.launchFireworks(3);
    tree.triggerStarPulse();
    atmosphere.triggerTreeStarPulse();
    wishOrbs.showNotice('✦ 圣诞礼花升空，愿此刻如星火璀璨', 3800);
  }

  function triggerAllShakeEffects() {
    interiorSnow.shake();
    house.shake();
    fireflies.shake();
    musicBox.playChime('shake');
    controlDock?.pulseShake();
  }

  function triggerWishShower() {
    atmosphere.triggerMeteorShower();
    tree.triggerStarPulse();
    atmosphere.triggerTreeStarPulse();
    musicBox.playChime('wish');
  }

  function releaseWishOrb(text) {
    wishOrbs.release(text);
    tree.triggerStarPulse();
    atmosphere.triggerTreeStarPulse();
    musicBox.playChime('wish');
  }

  function selectLightMode(mode) {
    tree.setLightMode(mode);
    atmosphere.setTreeLightMode(mode);
    controlDock?.syncLightMode(tree.lightMode);
    if (atmosphere.exteriorTree) {
      controlDock?.syncExteriorTreeMode(atmosphere.exteriorTree.lightMode, atmosphere.exteriorTree.lightModeLabel);
    }
  }

  function cycleLightMode() {
    const next = LIGHT_MODE_ORDER[(LIGHT_MODE_ORDER.indexOf(tree.lightMode) + 1) % LIGHT_MODE_ORDER.length];
    selectLightMode(next);
  }

  function cycleExteriorTreeMode() {
    const ext = atmosphere.exteriorTree;
    if (!ext) return;
    const { mode, label } = ext.cycleLightMode();
    musicBox.playChime('grand-tree');
    controlDock?.syncExteriorTreeMode(mode, label);
    wishOrbs.showNotice(`✦ 极地蓝杉 · ${label}`, 3400);
  }

  function triggerExteriorStarCeremony() {
    atmosphere.exteriorTree?.triggerCeremony();
    atmosphere.triggerMeteorShower();
    tree.triggerStarPulse();
    musicBox.playChime('wish');
    wishOrbs.showNotice('✦ 摩拉维亚星冠已点亮，极夜流星为你而来', 4200);
  }

  function triggerExteriorGiftSurprise() {
    const ext = atmosphere.exteriorTree;
    if (!ext) return;
    const fortune = ext.bounceGifts();
    musicBox.playChime('gift');
    wishOrbs.showNotice(`「${fortune}」`, 4600);
  }

  function cycleStreetLampMode() {
    const lamp = atmosphere.streetLamp;
    if (!lamp) return;
    const { mode, label, isLit } = lamp.cycleMode();
    musicBox.playChime(isLit ? 'lamp-on' : 'lamp-off');
    controlDock?.syncStreetLampMode(mode, label, isLit);
    wishOrbs.showNotice(`✦ 维多利亚街灯 · ${label}`, 3200);
  }

  function triggerStagGreeting() {
    atmosphere.stag?.greet();
    musicBox.playChime('stag');
    wishOrbs.showNotice('✦ 冬夜白鹿轻晃鹿角，向你致以雪夜问候', 3400);
  }

  function cycleStarMode() {
    const { mode, label } = atmosphere.cycleStarMode();
    musicBox.playChime('tap');
    controlDock?.syncStarMode(mode, label);
    wishOrbs.showNotice(`✦ 极夜天穹 · ${label}`, 3200);
  }

  function selectTheme(id) {
    themes.select(id);
    controlDock?.syncTheme(themes.mode);
  }

  const treeTarget = {
    group: tree.group,
    activate() {
      tree.activate();
      atmosphere.exteriorTree?.activate();
    },
  };

  const houseTarget = {
    group: house.group,
    activate() {
      house.activate();
      controlDock?.syncHouseWarm(house.isWarm);
    },
  };

  const trainTarget = {
    group: train.loco,
    activate() {
      const running = train.toggleRunning();
      musicBox.playChime('train');
      controlDock?.syncTrainRunning(running);
    },
  };

  const snowmanTarget = {
    group: snowman.group,
    activate() {
      snowman.activate();
      musicBox.playChime('snowman');
    },
  };

  const windupTarget = {
    group: windupKey.group,
    activate() {
      windupKey.windBoost();
      musicBox.toggle();
      musicBox.playChime('windup');
    },
  };

  const exteriorStarTarget = {
    group: atmosphere.exteriorTree.starGroup,
    activate: triggerExteriorStarCeremony,
  };

  const exteriorGiftsTarget = {
    group: atmosphere.exteriorTree.giftsGroup,
    activate: triggerExteriorGiftSurprise,
  };

  const exteriorTreeTarget = {
    group: atmosphere.exteriorTree.treeGroup,
    activate: cycleExteriorTreeMode,
  };

  const streetLampTarget = {
    group: atmosphere.streetLamp.group,
    activate: cycleStreetLampMode,
  };

  const stagTarget = {
    group: atmosphere.stag.group,
    activate: triggerStagGreeting,
  };

  const interaction=createInteraction({
    canvas,camera,pivot,
    targets:[
      treeTarget,houseTarget,trainTarget,snowmanTarget,windupTarget,
      exteriorStarTarget,exteriorGiftsTarget,exteriorTreeTarget,streetLampTarget,stagTarget,
    ],
    onShake:triggerAllShakeEffects,
    onPresetChange:id=>controlDock?.syncPreset(id),
    onAutoOrbitChange:on=>controlDock?.syncAutoOrbit(on),
    onLightModeCycle:cycleLightMode,
    onStreetLampCycle:cycleStreetLampMode,
    onGiftSurprise:triggerExteriorGiftSurprise,
    onStarModeCycle:cycleStarMode,
    onGlassTap:pt=>{ glass.tap(pt); musicBox.playChime('tap'); },
    onMeteorShower:triggerWishShower,
    onFireworks:triggerFireworks,
    onAudioToggle:()=>{ musicBox.toggle(); },
    onPostcard:()=>{ if (!intro?.active) postcard?.capture(); },
    onZenToggle:()=>{ if (!intro?.active) ambientHud?.toggleZen(); },
  });

  const motionShake = createMotionShake({
    onShake: () => { if (!intro?.active) interaction.shake(); },
    onStateChange: state => controlDock?.syncMotionState(state),
  });

  const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:mobile?0:2}));
  const params=new URLSearchParams(location.search),fogConfig={};
  for(const key of ['density','groundDensity','scattering','anisotropy','windSpeed','warp','groundHeight','maxDistance']){
    const value=params.get(key);if(value!==null&&Number.isFinite(Number(value)))fogConfig[key]=Number(value);
  }
  const selectedQuality=['high','medium','low'].includes(params.get('fog'))?params.get('fog'):undefined;
  const volume=new VolumetricSnowPass(scene,camera,{atmosphere,globe,mobile,quality:selectedQuality,config:fogConfig});
  const fogDebug={scatter:1,density:2,transmittance:2,depth:3,ground:4}[params.get('fogDebug')]||0;
  volume.setDebug(fogDebug);
  composer.addPass(volume);
  if(!fogDebug){
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.145,.18,1.7));
    composer.addPass(createFilmFinish());
  }
  const intro = fogDebug || params.get('intro') === 'off' ? null : createWinterIntro({
    camera, canvas, composer, volume, mobile, interaction,
    button: document.querySelector('#winter-intro'),
    replayButton: document.querySelector('#winter-replay'),
    star: tree.group.getObjectByName('Faceted amber star'),
    ribbonLanding: atmosphere.ribbonLanding,
  });
  if (!intro) canvas.parentElement.dataset.intro = 'complete';
  const weather = createWeather(matchMedia('(prefers-reduced-motion: reduce)'));
  if (initialGreeting.light) {
    tree.setLightMode(initialGreeting.light);
    atmosphere.setTreeLightMode(initialGreeting.light);
  }
  if (initialGreeting.weather) weather.select(initialGreeting.weather);

  composer.addPass(new OutputPass());

  postcard = fogDebug ? null : createPostcardCapture({
    canvas,
    renderFrame: () => composer.render(),
    modalElement: document.querySelector('#winter-postcard-modal'),
    getMetadata: () => ({
      message: brassPlaque.message,
      signature: brassPlaque.signature,
      themeLabel: THEMES[themes.mode]?.label || '极夜蓝调',
    }),
  });

  ambientHud = fogDebug ? null : createAmbientHUD({
    hudElement: document.querySelector('#winter-ambient-hud'),
    zenExitButton: document.querySelector('#winter-zen-exit'),
    onHudChange: enabled => controlDock?.syncHud(enabled),
    onZenChange: zen => {
      controlDock?.setVisible(!intro?.active && !zen);
    },
  });
  ambientHud?.setWeather(weather.mode);

  controlDock = fogDebug ? null : createControlDock({
    element: document.querySelector('#winter-dock'),
    onShake: () => interaction.shake(),
    onAudioToggle: () => { musicBox.toggle(); },
    onPostcard: () => { postcard?.capture(); },
    onSongSelect: songId => { musicBox.setSong(songId); },
    onAmbienceToggle: on => { musicBox.setAmbience(on); },
    onTheme: selectTheme,
    onStarModeCycle: cycleStarMode,
    onPreset: id => interaction.setPreset(id),
    onAutoOrbit: enabled => interaction.setAutoOrbit(enabled),
    onLightMode: selectLightMode,
    onHouseToggle: () => houseTarget.activate(),
    onTrainToggle: () => trainTarget.activate(),
    onMeteorShower: triggerWishShower,
    onFireworks: triggerFireworks,
    onExteriorTreeCycle: cycleExteriorTreeMode,
    onStreetLampCycle: cycleStreetLampMode,
    onWeather: mode => {
      weather.select(mode);
      ambientHud?.setWeather(weather.mode);
      controlDock?.syncWeather(weather.mode);
    },
    onWishRelease: releaseWishOrb,
    onGreetingChange: (msg, sig) => {
      brassPlaque.setText(msg, sig);
      applyIntroText(msg, sig);
    },
    onShareCopy: () => {
      const shareUrl = buildShareUrl({
        message: brassPlaque.message,
        signature: brassPlaque.signature,
        theme: themes.mode,
        light: tree.lightMode,
        weather: weather.mode,
      });
      return copyText(shareUrl);
    },
    onHudToggle: () => { ambientHud?.toggleHud(); },
    onZenToggle: () => { ambientHud?.toggleZen(); },
    onMotionToggle: () => { motionShake.toggle(); },
  });
  controlDock?.syncTheme(themes.mode);
  controlDock?.syncStarMode(atmosphere.starMode, atmosphere.starModeLabel);
  controlDock?.syncLightMode(tree.lightMode);
  controlDock?.syncExteriorTreeMode(atmosphere.exteriorTree.lightMode, atmosphere.exteriorTree.lightModeLabel);
  controlDock?.syncStreetLampMode(atmosphere.streetLamp.mode, atmosphere.streetLamp.modeLabel, atmosphere.streetLamp.isLit);
  controlDock?.syncWeather(weather.mode);
  controlDock?.syncTrainRunning(train.running);
  controlDock?.syncHud(ambientHud?.hudEnabled);
  controlDock?.syncAudio({ playing: musicBox.playing, song: musicBox.song, ambience: musicBox.ambience });
  controlDock?.syncGreeting(
    initialGreeting.message === DEFAULT_GREETING ? '' : initialGreeting.message,
    initialGreeting.signature,
  );

  let sceneWasRevealed = !intro?.active;
  controlDock?.setVisible(sceneWasRevealed && !ambientHud?.zenMode);
  ambientHud?.setSceneRevealed(sceneWasRevealed);

  function applyThemeFrame(t) {
    scene.background.copy(t.bg);
    hemi.color.copy(t.hemiSky);
    hemi.groundColor.copy(t.hemiGround);
    key.color.copy(t.key);
    rim.color.copy(t.rim);
    fill.color.copy(t.fill);
    snowPool.color.copy(t.snowPool);
    atmosphere.setTheme(t);
    volume.setThemeTint(t.fogTint);
  }
  applyThemeFrame(themes.current);

  function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();
    // Keep the whole snow globe and monumental exterior blue-spruce framed cleanly.
    const distance=Math.max(12.85,8.6/camera.aspect);interaction.resize(new THREE.Vector3(0,.9,distance));if(intro?.active)intro.resize();renderer.setSize(w,h);composer.setSize(w,h);atmosphere.resize(h*renderer.getPixelRatio(),w/h);interiorSnow.resize(h*renderer.getPixelRatio());}
  resize();window.addEventListener('resize',resize);
  let frame=0,last=performance.now(),time=0,disposed=false,contextLost=false,slowFrames=0,frames=0,diagnosticStart=performance.now(),diagnosticFrames=0,shadowYaw=NaN,shadowPitch=NaN;
  renderer.info.autoReset=false;
  // The first RAF timestamp can precede the performance.now() captured during
  // setup in that frame. Negative time makes exponential damping diverge.
  function animate(now){frame=0;if(disposed||contextLost||document.hidden)return;frame=requestAnimationFrame(animate);const elapsed=Math.max(0,(now-last)/1000);const dt=Math.min(elapsed,.045);last=now;time+=dt;
    interaction.update(time,dt);if(intro?.active)intro.update(elapsed);
    const sceneRevealed = !intro?.active;
    if (sceneWasRevealed !== sceneRevealed) {
      sceneWasRevealed = sceneRevealed;
      ambientHud?.setSceneRevealed(sceneRevealed);
      controlDock?.setVisible(sceneRevealed && !ambientHud?.zenMode);
    }
    const conditions = weather.update(dt);
    const frostTarget = weather.mode === 'blizzard' ? 0.86 : weather.mode === 'heavy' ? 0.36 : 0;
    glass.setFrost(frostTarget);
    const activeTheme = themes.update(dt);
    applyThemeFrame(activeTheme);
    musicBox.setWind(conditions.wind);
    tree.update(time,dt);house.update(time,dt);snowman.update(time,dt);train.update(time,dt);sleigh.update(time,dt);windupKey.update(dt,musicBox.playing);glass.update(dt);
    wishOrbs.update(time,dt);
    atmosphere.update(time,dt,conditions);
    volume.setWeather(conditions,dt,time);
    volume.update(time,dt);
    snowLighting.tree = tree.light.intensity / baseTreeLight;
    snowLighting.house = house.light.intensity / baseHouseLight;
    interiorSnow.update(time,dt,snowLighting);
    fireflies.update(time,dt,snowLighting);
    if(!Number.isFinite(shadowYaw)||Math.abs(pivot.rotation.y-shadowYaw)>.003||Math.abs(pivot.rotation.x-shadowPitch)>.003){renderer.shadowMap.needsUpdate=true;shadowYaw=pivot.rotation.y;shadowPitch=pivot.rotation.x;}
    renderer.info.reset();composer.render();frames++;diagnosticFrames++;if(dt>.036)slowFrames++;
    if(diagnosticFrames>=30){
      const view=interaction.state;
      canvas.dataset.renderStats=JSON.stringify({
        fps:Math.round(diagnosticFrames*1000/Math.max(1,now-diagnosticStart)),
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        rotation:+view.yaw.toFixed(3),zoom:+view.zoom.toFixed(3),
        preset:view.preset,autoOrbit:view.autoOrbit,theme:themes.mode,starMode:atmosphere.starMode,lightMode:tree.lightMode,
        exteriorLightMode:atmosphere.exteriorTree.lightMode,streetLampMode:atmosphere.streetLamp.mode,
        activeFireworks:atmosphere.fireworks.activeCount,glassFrost:+glass.frost.toFixed(2),
        trainRunning:train.running,musicPlaying:musicBox.playing,activeWishes:wishOrbs.activeCount,
        azimuthDeg:Math.round(THREE.MathUtils.radToDeg(view.azimuth))%360,
        elevationDeg:Math.round(THREE.MathUtils.radToDeg(view.elevation)),
        storm:+interiorSnow.storm.toFixed(3),treeLight:+tree.light.intensity.toFixed(2),houseLight:+house.light.intensity.toFixed(2),
        weather:weather.mode,weatherWind:+conditions.wind.toFixed(2),outdoorSnow:atmosphere.snowCount,
        fogQuality:volume.quality,fogSize:[volume.fogTarget.width,volume.fogTarget.height],fogSteps:volume.fogMaterial.uniforms.uSteps.value
      });
      diagnosticStart=now;diagnosticFrames=0;
    }
    if(frames===240&&slowFrames>130&&renderer.getPixelRatio()>1){renderer.setPixelRatio(1);composer.setPixelRatio(1);resize();}
  }
  function stop(){cancelAnimationFrame(frame);frame=0;}
  function start(){if(disposed||contextLost||document.hidden||frame)return;last=performance.now();diagnosticStart=last;diagnosticFrames=0;frame=requestAnimationFrame(animate);}
  function visibility(){document.hidden?stop():start();}
  function pagehide(e){e.persisted?stop():dispose();}
  function pageshow(){start();}
  function contextlost(e){e.preventDefault();contextLost=true;stop();}
  function contextrestored(){location.reload();}
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',pagehide);window.addEventListener('pageshow',pageshow);
  canvas.addEventListener('webglcontextlost',contextlost);canvas.addEventListener('webglcontextrestored',contextrestored);
  function dispose(){if(disposed)return;disposed=true;stop();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pagehide);window.removeEventListener('pageshow',pageshow);canvas.removeEventListener('webglcontextlost',contextlost);canvas.removeEventListener('webglcontextrestored',contextrestored);wishOrbs.dispose();postcard?.dispose();ambientHud?.dispose();musicBox.dispose();motionShake.dispose();controlDock?.dispose();intro?.dispose();interaction.dispose();for(const pass of composer.passes)pass.dispose?.();disposeScene(scene);environment.dispose();composer.dispose();renderer.dispose();delete window.__snowGlobe;}
  start();
  if(import.meta.hot)import.meta.hot.dispose(dispose);
  // Developer controls and diagnostics, without additional on-screen UI.
  window.__snowGlobe={scene,camera,renderer,globe,tree,house,snowman,train,sleigh,brassPlaque,windupKey,glass,interiorSnow,fireflies,wishOrbs,exteriorTree:atmosphere.exteriorTree,stag:atmosphere.stag,streetLamp:atmosphere.streetLamp,themes,musicBox,postcard,ambientHud,interaction,volume,motionShake,controlDock,triggerWishShower,releaseWishOrb,ready:true,get stats(){return {drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures};}};
}
