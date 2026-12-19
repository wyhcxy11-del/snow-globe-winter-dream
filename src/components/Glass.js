import * as THREE from 'three';

export function createGlass({ mobile = false } = {}) {
  const group=new THREE.Group(); group.name='Handblown glass';
  // Transmission already samples the scene behind the glass. Use full pixel
  // coverage so the refracted image replaces the direct view instead of
  // blending two displaced copies of the miniature. Keep the optical wall
  // thin and leave depth available for the snow particles drawn afterwards.
  const material=new THREE.MeshPhysicalMaterial({
    color:0xffffff,metalness:0,roughness:.014,transmission:1,
    thickness:.022,ior:1.51,specularIntensity:.32,
    clearcoat:0,envMapIntensity:1.08,
    attenuationColor:0xffffff,attenuationDistance:Infinity,
    side:THREE.FrontSide,depthWrite:false,
  });
  // The transmission capture is already antialiased. The default bicubic
  // filter softens thin window frames and fence slats even at the base mip.
  const clearTransmission = THREE.ShaderChunk.transmission_pars_fragment.replace(
    'return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );',
    'return textureLod( transmissionSamplerMap, fragCoord, lod );',
  );
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <transmission_pars_fragment>', clearTransmission,
    );
  };
  const geometry=new THREE.SphereGeometry(2.12,mobile?72:112,mobile?52:80,0,Math.PI*2,0,Math.acos((.69-2.15)/2.12));
  const sphere=new THREE.Mesh(geometry,material);
  sphere.position.y=2.15;sphere.renderOrder=4;group.add(sphere);

  // Broken grazing reflections on the actual spherical surface, rather than
  // a uniform luminous outline. The middle of the glass remains fully clear.
  const glintUniforms = {
    uTapPoint: { value: new THREE.Vector3(0, 2.62, 2.12) },
    uTapAge: { value: 99 },
    uFrost: { value: 0 },
  };
  const glintMaterial=new THREE.ShaderMaterial({
    uniforms: glintUniforms,
    transparent:true,depthWrite:false,side:THREE.FrontSide,
    blending:THREE.AdditiveBlending,premultipliedAlpha:true,
    vertexShader:`
      uniform vec3 uTapPoint;
      uniform float uTapAge;
      uniform float uFrost;
      varying vec3 vGlassNormal;
      varying vec3 vGlassPosition;
      float frostHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float frostNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(frostHash(i), frostHash(i + vec3(1,0,0)), f.x),
              mix(frostHash(i + vec3(0,1,0)), frostHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(frostHash(i + vec3(0,0,1)), frostHash(i + vec3(1,0,1)), f.x),
              mix(frostHash(i + vec3(0,1,1)), frostHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vGlassPosition=world.xyz;
        vGlassNormal=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform vec3 uTapPoint;
      uniform float uTapAge;
      uniform float uFrost;
      varying vec3 vGlassNormal;
      varying vec3 vGlassPosition;
      float frostHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float frostNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(frostHash(i), frostHash(i + vec3(1,0,0)), f.x),
              mix(frostHash(i + vec3(0,1,0)), frostHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(frostHash(i + vec3(0,0,1)), frostHash(i + vec3(1,0,1)), f.x),
              mix(frostHash(i + vec3(0,1,1)), frostHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      // The narrow second reflection from a thin glass wall is most visible
      // when it crosses the side lights. Its position follows the view ray.
      float reflectedPanel(vec3 ray,vec3 centre,vec2 extent){
        vec3 axis=normalize(centre);
        vec3 across=normalize(cross(axis,vec3(0.,1.,0.)));
        vec3 along=cross(across,axis);
        float forward=dot(ray,axis);
        vec2 q=abs(vec2(dot(ray,across),dot(ray,along)))/max(.01,forward);
        vec2 mask=1.-smoothstep(extent*.59,extent*1.24,q);
        return mask.x*mask.y*step(.01,forward);
      }
      float arc(vec2 normal, vec2 direction, float exponent){
        return pow(max(dot(normal,normalize(direction)),0.),exponent);
      }
      float band(float incidence,float centre,float width){
        float d=(incidence-centre)/width;
        return exp(-d*d);
      }
      // Sample the leaded window by reflected direction. Its reflection moves
      // with the eye and curves on the sphere; the dividers follow that curve.
      float windowReflection(vec3 ray){
        vec3 axis=normalize(vec3(.76,.91,-.13));
        vec3 across=normalize(cross(vec3(0.,1.,0.),axis));
        vec3 up=cross(axis,across);
        float forward=dot(ray,axis);
        vec2 uv=vec2(dot(ray,across),dot(ray,up))
          /(max(forward,.001)*vec2(.53,.33))+.5;
        vec2 border=min(uv,1.-uv);
        vec2 aperture=smoothstep(vec2(-.02),vec2(.16,.19),border);
        vec2 panes=fract(uv*vec2(3.,2.));
        vec2 bars=smoothstep(vec2(.012),vec2(.072),min(panes,1.-panes));
        return aperture.x*aperture.y*mix(.42,1.,bars.x*bars.y)
          *mix(.77,1.2,clamp(uv.y,0.,1.))*step(.001,forward);
      }
      void main(){
        vec3 n=normalize(vGlassNormal);
        vec3 view=normalize(cameraPosition-vGlassPosition);
        float facing=clamp(dot(n,view),0.,1.);
        // The studio lights occupy the XY meridian. Their grazing arcs
        // taper away at its poles, including in a side or overhead view.
        vec2 azimuth=n.xy/max(length(n.xy),.5);
        float crown=arc(azimuth,vec2(-.26,1.),13.);
        float key=arc(azimuth,vec2(-.86,.54),11.);
        float edgeLight=arc(azimuth,vec2(.86,.50),14.);
        float snow=arc(azimuth,vec2(.88,-.50),12.)
          +.73*arc(azimuth,vec2(-.86,-.52),17.);
        float bronze=arc(azimuth,vec2(-.92,-.37),27.)
          +.38*arc(azimuth,vec2(.71,-.70),32.);
        // At grazing incidence the front and inner wall resolve separately.
        // The snow reflection fans out as the cut foot approaches the base.
        float fresnel=pow(1.-facing,5.);
        float outer=band(facing,.068,.082);
        float inside=band(facing,.20+.028*n.y,.046);
        float slope=band(facing,.305+.045*n.x,.077);
        float silver=(.042+.97*crown+1.26*key+.72*edgeLight+1.0*snow)*outer
          +(.25*crown+.13*edgeLight+.41*snow)*inside
          +(.066*crown+.12*snow)*slope;
        float amber=bronze*(.36*inside+.43*band(facing,.29,.055)+.11*slope);
        vec3 ray=reflect(-view,n);
        float keyPanel=reflectedPanel(ray,vec3(-3.7,4.8,-4.3),vec2(.092,.34));
        float rightPanel=reflectedPanel(ray,vec3(4.,2.,-3.),vec2(.050,.38));
        float pane=windowReflection(ray)*.13;
        vec3 radiance=vec3(.75,1.03,1.48)*silver
          +vec3(1.10,.57,.24)*amber
          +vec3(.82,1.04,1.35)*(.30*keyPanel+.18*rightPanel)*pow(1.-facing,1.15)
          +vec3(.55,.82,1.2)*pane + vec3(.022,.032,.048)*fresnel;
        if (uFrost > 0.005) {
          // Delicate crystalline rim & base-collar frost during heavy snow / blizzard,
          // keeping the center of the globe 100% optically crystal clear.
          float rimMask = smoothstep(0.62, 0.14, facing);
          float collarMask = smoothstep(1.32, 0.74, vGlassPosition.y) * 0.85;
          float zone = clamp(rimMask + collarMask, 0.0, 1.0);
          vec3 fp = n * 7.5;
          float crystal = 0.54 * frostNoise(fp) + 0.30 * frostNoise(fp * 2.3 + 4.1) + 0.16 * frostNoise(fp * 5.2 - 2.7);
          float veins = smoothstep(0.42, 0.78, crystal);
          float sparkle = pow(frostNoise(n * 28.0 + 9.2), 4.0) * 0.65;
          // Warm finger touch melts a subtle clear halo around the tap point
          float tapMelt = uTapAge < 6.5
            ? (1.0 - smoothstep(0.18, 0.92, distance(vGlassPosition, uTapPoint))) * (1.0 - smoothstep(2.5, 6.5, uTapAge))
            : 0.0;
          float frostAmount = zone * (0.28 + 0.72 * veins) * uFrost * (1.0 - tapMelt * 0.92);
          radiance += vec3(0.58, 0.76, 0.98) * frostAmount * 0.42 + vec3(0.88, 0.96, 1.08) * sparkle * frostAmount * 0.55;
        }
        if (uTapAge < 1.35) {
          float dTap = distance(vGlassPosition, uTapPoint);
          float waveR = uTapAge * 2.15;
          float ring = exp(-pow((dTap - waveR) / 0.14, 2.0));
          float ring2 = exp(-pow((dTap - max(0.0, waveR - 0.34)) / 0.18, 2.0)) * 0.48;
          float spark = exp(-dTap * dTap * 12.0) * exp(-uTapAge * 5.2);
          float decay = exp(-uTapAge * 2.45) * (1.0 - smoothstep(0.95, 1.35, uTapAge));
          vec3 rippleCol = mix(vec3(.80, 1.05, 1.48), vec3(1.55, 1.24, .76), spark);
          radiance += rippleCol * ((ring + ring2) * 0.42 + spark * 0.72) * decay;
        }
        // The overlay adds reflected radiance but contributes no coverage.
        gl_FragColor=vec4(radiance,0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const glints=new THREE.Mesh(geometry,glintMaterial);
  glints.name='Narrow grazing glass reflections';
  glints.position.y=2.15;glints.scale.setScalar(1.0006);glints.renderOrder=6;
  group.add(glints);
  // The cut glass foot has real thickness, visible at grazing angles.
  const lip=new THREE.Mesh(new THREE.TorusGeometry(1.537,.023,mobile?8:12,mobile?64:112),material);lip.rotation.x=Math.PI/2;lip.position.y=.70;group.add(lip);
  let targetFrost = 0;
  let currentFrost = 0;
  group.tap = worldPoint => {
    if (worldPoint) glintUniforms.uTapPoint.value.copy(worldPoint);
    glintUniforms.uTapAge.value = 0;
  };
  group.setFrost = level => {
    targetFrost = THREE.MathUtils.clamp(level, 0, 1);
  };
  Object.defineProperty(group, 'frost', { get: () => currentFrost });
  group.update = dt => {
    if (dt > 0) {
      if (glintUniforms.uTapAge.value < 10) glintUniforms.uTapAge.value += dt;
      currentFrost += (targetFrost - currentFrost) * (1 - Math.exp(-dt * 1.4));
      glintUniforms.uFrost.value = currentFrost;
    }
  };
  return group;
}
