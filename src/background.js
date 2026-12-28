export const BACKGROUND_SETTINGS = Object.freeze({
  maxDpr: 2,
  desktopGalaxyParticles: 8500,
  mobileGalaxyParticles: 4200,
  desktopStars: 1200,
  mobileStars: 600,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const PLANET_VS = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const PLANET_FS = `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uResolution;
  uniform vec2 uParallax;
  uniform float uTime;
  uniform float uLightMode;
  uniform float uMobile;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * aspect;

    // Planet position (left-mid foreground, matching cosmic composition)
    vec2 center = mix(vec2(-0.56, -0.06), vec2(-0.24, -0.22), uMobile) + uParallax * 0.045;
    float radius = mix(0.125, 0.095, uMobile);

    vec2 d = p - center;
    float distSq = dot(d, d);
    float rSq = radius * radius;

    // Subtle atmospheric outer halo
    float dist = sqrt(distSq);
    float halo = exp(-max(dist - radius, 0.0) * 42.0) * 0.28;
    vec3 lightDir = normalize(vec3(0.86, 0.36, 0.35));

    if (distSq > rSq) {
      vec2 dir2d = normalize(d + 1e-5);
      float rimBias = pow(max(dot(dir2d, lightDir.xy), 0.0), 2.5);
      vec3 haloCol = mix(vec3(0.55, 0.72, 1.0), vec3(1.0, 0.78, 0.65), 0.35);
      float alpha = halo * rimBias * (1.0 - uLightMode * 0.7);
      gl_FragColor = vec4(haloCol * alpha, alpha);
      return;
    }

    float z = sqrt(max(rSq - distSq, 0.0));
    vec3 normal = normalize(vec3(d, z));

    // Slowly rotate planet surface
    float rot = uTime * 0.035;
    float cs = cos(rot);
    float sn = sin(rot);
    vec3 sp = vec3(normal.x * cs - normal.z * sn, normal.y, normal.x * sn + normal.z * cs);

    float continents = fbm(sp * 3.4);
    float clouds = fbm(sp * 5.2 + vec3(uTime * 0.018, 0.0, -uTime * 0.012));

    vec3 oceanCol = vec3(0.05, 0.08, 0.16);
    vec3 landCol = vec3(0.24, 0.28, 0.38);
    vec3 surface = mix(oceanCol, landCol, smoothstep(0.46, 0.58, continents));
    surface = mix(surface, vec3(0.75, 0.80, 0.90), smoothstep(0.55, 0.78, clouds) * 0.55);

    // Diffuse + crisp terminator + atmospheric Fresnel rim
    float diff = max(dot(normal, lightDir), 0.0);
    float terminator = smoothstep(-0.08, 0.45, dot(normal, lightDir));
    float fresnel = pow(1.0 - max(normal.z, 0.0), 3.2);
    float litRim = fresnel * (0.25 + 0.85 * smoothstep(-0.2, 0.6, dot(normal, lightDir)));

    vec3 keyLight = mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.78, 0.62), smoothstep(0.1, 0.9, diff));
    vec3 col = surface * (0.04 + 0.96 * terminator) * keyLight;
    col += vec3(0.55, 0.72, 1.0) * litRim * 0.85;

    // Anti-aliased edge
    float edgeAA = smoothstep(radius, radius - 1.5 / max(uResolution.y, 1.0), dist);
    float alpha = edgeAA * (1.0 - uLightMode * 0.35);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const PARTICLES_VS = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aKind; // 0 = galaxy, 1 = starfield
  attribute float aPhase;

  uniform vec2 uResolution;
  uniform vec2 uParallax;
  uniform float uScroll;
  uniform float uTime;
  uniform float uDpr;
  uniform float uMobile;
  uniform float uLightMode;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec3 pos = aPos;
    vKind = aKind;

    if (aKind < 0.5) {
      // Galaxy particle: differential swirl in local disk plane (XZ)
      float r = length(pos.xz);
      float swirl = uTime * (0.032 / (0.35 + r * 0.85));
      pos.xz = rot2(-swirl) * pos.xz;

      // Tilt galaxy disk dramatically like the reference image
      float tiltX = 0.92 + uParallax.y * 0.08 + uScroll * 0.06;
      float tiltZ = -0.52 + uParallax.x * 0.06;
      pos.yz = rot2(tiltX) * pos.yz;
      pos.xy = rot2(tiltZ) * pos.xy;

      // Position galaxy center on upper-right on desktop, centered-right on mobile
      vec3 offset = mix(vec3(0.32, 0.08, -0.35), vec3(0.05, 0.14, -0.55), uMobile);
      pos += offset;
      pos.xy += uParallax * 0.035;
      pos.y += uScroll * 0.08;
    } else {
      // 3D Starfield: gentle forward drift + subtle parallax
      float zDrift = mod(pos.z + uTime * 0.028 + 2.5, 4.0) - 2.5;
      pos.z = zDrift;
      pos.xy += uParallax * (0.02 + (pos.z + 2.5) * 0.015);
      pos.y += uScroll * 0.04;
    }

    // Perspective projection
    float fov = 1.65;
    float zCam = pos.z + 2.2;
    float invZ = 1.0 / max(zCam, 0.25);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 ndc = vec2(pos.x * fov * invZ / aspect, pos.y * fov * invZ);

    gl_Position = vec4(ndc, clamp(pos.z * 0.1, -0.99, 0.99), 1.0);

    float twinkle = aKind > 0.5
      ? (0.72 + 0.28 * sin(uTime * (1.4 + aPhase * 1.5) + aPhase * 6.2831))
      : 1.0;

    float baseSize = aSize * invZ * uDpr * mix(1.0, 0.85, uMobile);
    gl_PointSize = clamp(baseSize, 1.0, 48.0);

    vColor = aColor;
    vAlpha = aAlpha * twinkle * smoothstep(0.25, 0.8, zCam) * mix(1.0, 0.55, uLightMode);
  }
`;

const PARTICLES_FS = `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float d = length(uv);
    if (d > 1.0) discard;

    float core = exp(-d * d * (vKind > 0.5 ? 7.5 : 4.2));
    float halo = smoothstep(1.0, 0.0, d);
    float intensity = mix(halo * 0.55 + core * 0.45, core, vKind > 0.5 ? 0.65 : 0.25);

    gl_FragColor = vec4(vColor * intensity * vAlpha, intensity * vAlpha);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function buildParticleBuffers(galaxyCount, starCount) {
  const total = galaxyCount + starCount;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const alphas = new Float32Array(total);
  const kinds = new Float32Array(total);
  const phases = new Float32Array(total);

  // Palette matching the reference spiral galaxy:
  // Core warm white -> peach/rose -> violet -> outer cosmic blue
  const coreCol = [1.0, 0.96, 0.88];
  const innerCol = [1.0, 0.60, 0.48];
  const midCol = [0.85, 0.36, 0.56];
  const outerCol = [0.30, 0.48, 0.88];
  const deepCol = [0.14, 0.24, 0.48];

  const mix3 = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];

  // Deterministic PRNG for consistent crisp galaxy structure
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const randSigned = () => rand() * 2 - 1;

  const arms = 2;
  for (let i = 0; i < galaxyCount; i += 1) {
    const i3 = i * 3;
    // Concentrate particles near the core and along spiral arms
    const isNebula = i < galaxyCount * 0.22;
    const t = Math.pow(rand(), 1.45);
    const radius = 0.02 + t * 1.38;

    const armIndex = i % arms;
    const armAngle = (armIndex / arms) * Math.PI * 2;
    const spiralTwist = radius * 3.85;
    const scatterScale = (isNebula ? 0.34 : 0.16) * (0.3 + radius * 0.85);
    const angle = armAngle + spiralTwist + randSigned() * scatterScale;

    const thickness = (0.09 / (0.28 + radius * 1.6)) * (isNebula ? 1.4 : 1.0);
    positions[i3] = Math.cos(angle) * radius + randSigned() * 0.04 * radius;
    positions[i3 + 1] = (randSigned() + randSigned()) * 0.5 * thickness;
    positions[i3 + 2] = Math.sin(angle) * radius + randSigned() * 0.04 * radius;

    let col;
    if (radius < 0.16) {
      col = mix3(coreCol, innerCol, radius / 0.16);
    } else if (radius < 0.48) {
      col = mix3(innerCol, midCol, (radius - 0.16) / 0.32);
    } else if (radius < 0.92) {
      col = mix3(midCol, outerCol, (radius - 0.48) / 0.44);
    } else {
      col = mix3(outerCol, deepCol, Math.min(1, (radius - 0.92) / 0.48));
    }

    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];

    sizes[i] = isNebula ? 10.0 + rand() * 16.0 : 1.4 + Math.pow(rand(), 3) * 4.2;
    alphas[i] = isNebula
      ? (0.08 + 0.14 * (1.0 - t))
      : (0.28 + 0.65 * (1.0 - t * 0.55));
    kinds[i] = 0;
    phases[i] = rand();
  }

  for (let s = 0; s < starCount; s += 1) {
    const idx = galaxyCount + s;
    const i3 = idx * 3;
    positions[i3] = randSigned() * 2.8;
    positions[i3 + 1] = randSigned() * 1.8;
    positions[i3 + 2] = -2.5 + rand() * 4.0;

    // Hero warm amber star on the lower-right + varied white/blue/amber starlight
    if (s === 0) {
      positions[i3] = 1.05;
      positions[i3 + 1] = -0.32;
      positions[i3 + 2] = 0.25;
      colors[i3] = 1.0;
      colors[i3 + 1] = 0.52;
      colors[i3 + 2] = 0.24;
      sizes[idx] = 18.0;
      alphas[idx] = 0.95;
    } else {
      const tint = rand();
      const col = tint < 0.62
        ? [0.95, 0.97, 1.0]
        : tint < 0.85
          ? [0.68, 0.82, 1.0]
          : [1.0, 0.72, 0.48];
      colors[i3] = col[0];
      colors[i3 + 1] = col[1];
      colors[i3 + 2] = col[2];
      sizes[idx] = 1.4 + Math.pow(rand(), 4) * 5.0;
      alphas[idx] = 0.25 + rand() * 0.7;
    }
    kinds[idx] = 1;
    phases[idx] = rand();
  }

  return { positions, colors, sizes, alphas, kinds, phases, total };
}

function createFallback2D(canvas, { reducedMotion }) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { setTheme() {}, setReducedMotion() {}, destroy() {} };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let lightMode = document.documentElement.dataset.theme === 'light';
  let isReduced = reducedMotion;
  const stars = Array.from({ length: 160 }, (_, i) => ({
    x: (Math.sin(i * 12.9898) * 43758.5453) % 1,
    y: (Math.sin(i * 78.233) * 43758.5453) % 1,
    r: 0.6 + (i % 4) * 0.45,
    a: 0.25 + (i % 5) * 0.14,
  })).map((s) => ({ ...s, x: Math.abs(s.x), y: Math.abs(s.y) }));

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (time) => {
    ctx.clearRect(0, 0, width, height);
    const gx = width * 0.68;
    const gy = height * 0.42;
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(width, height) * 0.45);
    grad.addColorStop(0, lightMode ? 'rgba(163, 15, 38, 0.12)' : 'rgba(255, 190, 150, 0.22)');
    grad.addColorStop(0.35, lightMode ? 'rgba(90, 60, 140, 0.08)' : 'rgba(160, 80, 140, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const drift = isReduced ? 0 : time * 0.00002;
    for (const star of stars) {
      const x = ((star.x + drift) % 1) * width;
      const y = star.y * height;
      ctx.fillStyle = lightMode ? `rgba(48, 40, 58, ${star.a * 0.5})` : `rgba(242, 238, 247, ${star.a})`;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (now) => {
    draw(now);
    if (!isReduced && !document.hidden) rafId = requestAnimationFrame(loop);
  };

  resize();
  draw(0);
  if (!isReduced) rafId = requestAnimationFrame(loop);

  window.addEventListener('resize', resize, { passive: true });
  return {
    setTheme(next) {
      lightMode = next === 'light';
      if (isReduced) draw(0);
    },
    setReducedMotion(next) {
      isReduced = next;
      cancelAnimationFrame(rafId);
      if (isReduced) draw(0);
      else rafId = requestAnimationFrame(loop);
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    },
  };
}

export function createBackground(canvas, { reducedMotion = false } = {}) {
  if (!canvas) return { setTheme() {}, setReducedMotion() {}, destroy() {} };

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return createFallback2D(canvas, { reducedMotion });

  const planetProgram = createProgram(gl, PLANET_VS, PLANET_FS);
  const particlesProgram = createProgram(gl, PARTICLES_VS, PARTICLES_FS);
  if (!planetProgram || !particlesProgram) return createFallback2D(canvas, { reducedMotion });

  const isMobileViewport = () => window.innerWidth < 768;
  const data = buildParticleBuffers(
    isMobileViewport() ? BACKGROUND_SETTINGS.mobileGalaxyParticles : BACKGROUND_SETTINGS.desktopGalaxyParticles,
    isMobileViewport() ? BACKGROUND_SETTINGS.mobileStars : BACKGROUND_SETTINGS.desktopStars,
  );

  // Fullscreen quad for procedural planet
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // Interleaved or separate buffers for particles
  const makeBuf = (arr) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return b;
  };
  const posBuf = makeBuf(data.positions);
  const colBuf = makeBuf(data.colors);
  const sizeBuf = makeBuf(data.sizes);
  const alphaBuf = makeBuf(data.alphas);
  const kindBuf = makeBuf(data.kinds);
  const phaseBuf = makeBuf(data.phases);

  const pLoc = {
    aPos: gl.getAttribLocation(planetProgram, 'aPos'),
    uResolution: gl.getUniformLocation(planetProgram, 'uResolution'),
    uParallax: gl.getUniformLocation(planetProgram, 'uParallax'),
    uTime: gl.getUniformLocation(planetProgram, 'uTime'),
    uLightMode: gl.getUniformLocation(planetProgram, 'uLightMode'),
    uMobile: gl.getUniformLocation(planetProgram, 'uMobile'),
  };

  const gLoc = {
    aPos: gl.getAttribLocation(particlesProgram, 'aPos'),
    aColor: gl.getAttribLocation(particlesProgram, 'aColor'),
    aSize: gl.getAttribLocation(particlesProgram, 'aSize'),
    aAlpha: gl.getAttribLocation(particlesProgram, 'aAlpha'),
    aKind: gl.getAttribLocation(particlesProgram, 'aKind'),
    aPhase: gl.getAttribLocation(particlesProgram, 'aPhase'),
    uResolution: gl.getUniformLocation(particlesProgram, 'uResolution'),
    uParallax: gl.getUniformLocation(particlesProgram, 'uParallax'),
    uScroll: gl.getUniformLocation(particlesProgram, 'uScroll'),
    uTime: gl.getUniformLocation(particlesProgram, 'uTime'),
    uDpr: gl.getUniformLocation(particlesProgram, 'uDpr'),
    uMobile: gl.getUniformLocation(particlesProgram, 'uMobile'),
    uLightMode: gl.getUniformLocation(particlesProgram, 'uLightMode'),
  };

  let dpr = 1;
  let width = 1;
  let height = 1;
  let rafId = 0;
  let isReduced = reducedMotion;
  let lightMode = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let currentScroll = 0;
  let targetScroll = 0;
  const startTime = performance.now();

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, BACKGROUND_SETTINGS.maxDpr);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const render = (now) => {
    const elapsed = isReduced ? 0 : (now - startTime) * 0.001;
    currentX += (targetX - currentX) * 0.05;
    currentY += (targetY - currentY) * 0.05;
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    targetScroll = clamp(window.scrollY / maxScroll, 0, 1);
    currentScroll += (targetScroll - currentScroll) * 0.06;

    const mobile = isMobileViewport() ? 1.0 : 0.0;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);

    // 1. Draw galaxy + 3D starfield
    gl.useProgram(particlesProgram);
    if (lightMode > 0.5) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.blendFunc(gl.ONE, gl.ONE);
    }

    gl.uniform2f(gLoc.uResolution, canvas.width, canvas.height);
    gl.uniform2f(gLoc.uParallax, currentX, currentY);
    gl.uniform1f(gLoc.uScroll, currentScroll);
    gl.uniform1f(gLoc.uTime, elapsed);
    gl.uniform1f(gLoc.uDpr, dpr);
    gl.uniform1f(gLoc.uMobile, mobile);
    gl.uniform1f(gLoc.uLightMode, lightMode);

    const bindAttr = (buf, loc, size) => {
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bindAttr(posBuf, gLoc.aPos, 3);
    bindAttr(colBuf, gLoc.aColor, 3);
    bindAttr(sizeBuf, gLoc.aSize, 1);
    bindAttr(alphaBuf, gLoc.aAlpha, 1);
    bindAttr(kindBuf, gLoc.aKind, 1);
    bindAttr(phaseBuf, gLoc.aPhase, 1);

    gl.drawArrays(gl.POINTS, 0, data.total);

    // 2. Draw foreground rim-lit planet on top of starfield
    gl.useProgram(planetProgram);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(pLoc.uResolution, canvas.width, canvas.height);
    gl.uniform2f(pLoc.uParallax, currentX, currentY);
    gl.uniform1f(pLoc.uTime, elapsed);
    gl.uniform1f(pLoc.uLightMode, lightMode);
    gl.uniform1f(pLoc.uMobile, mobile);
    bindAttr(quadBuf, pLoc.aPos, 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const loop = (now) => {
    render(now);
    if (!isReduced && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  };

  const onPointerMove = (event) => {
    if (isReduced) return;
    targetX = clamp((event.clientX / Math.max(width, 1)) * 2 - 1, -1, 1);
    targetY = clamp(-((event.clientY / Math.max(height, 1)) * 2 - 1), -1, 1);
  };

  const onVisibilityChange = () => {
    cancelAnimationFrame(rafId);
    if (!document.hidden && !isReduced) {
      rafId = requestAnimationFrame(loop);
    }
  };

  resize();
  render(startTime);
  if (!isReduced) rafId = requestAnimationFrame(loop);

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    setTheme(next) {
      lightMode = next === 'light' ? 1 : 0;
      if (isReduced) render(performance.now());
    },
    setReducedMotion(next) {
      isReduced = Boolean(next);
      cancelAnimationFrame(rafId);
      if (isReduced) {
        render(performance.now());
      } else {
        rafId = requestAnimationFrame(loop);
      }
    },
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
