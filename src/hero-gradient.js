/* Hero gradient — a raw-WebGL "mesh" gradient (three drifting Gaussian colour
 * blobs, reproducing gradflow's mesh look) with a cursor warp baked into the
 * shader: the field drags toward the pointer and ripples on movement, settling
 * back when the cursor is still. No React/gradflow — plain WebGL. */
const mount = document.getElementById("hero-gradient");

if (mount) {
  const canvas = document.createElement("canvas");
  mount.appendChild(canvas);
  const gl =
    canvas.getContext("webgl", { antialias: false, alpha: false }) ||
    canvas.getContext("experimental-webgl");

  if (gl) {
    // Config (gradflow values): colours ÷255, speed/scale/noise as given.
    const C1 = [0.114, 0.122, 0.282]; // navy  #1d1f48
    const C2 = [0.016, 0.365, 0.486]; // teal  #045d7c
    const C3 = [0.259, 0.765, 0.325]; // green #42c353
    const SPEED = 0.9;
    const SCALE = 2.0;
    const NOISE = 0.14;

    const VS = `attribute vec2 aPos; varying vec2 vUv;
      void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

    const FS = `precision highp float;
      uniform float u_time;
      uniform vec2  u_resolution;
      uniform vec2  u_mouse;   // eased pointer, uv space (0..1)
      uniform float u_warp;    // ripple strength, from pointer velocity
      uniform vec3  u_color1;
      uniform vec3  u_color2;
      uniform vec3  u_color3;
      uniform float u_speed;
      uniform float u_scale;
      uniform float u_noise;
      varying vec2 vUv;

      float noise(vec2 st){ return fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453); }

      void main(){
        vec2 uv = vUv;
        float time = u_time * u_speed;
        float ratio = u_resolution.x / u_resolution.y;
        vec2 p = vec2(uv.x * ratio, uv.y);

        // --- Cursor warp: localized drag + ripple around the pointer ---
        vec2 mp = vec2(u_mouse.x * ratio, u_mouse.y);
        vec2 d = p - mp;
        float dist = length(d);
        float infl = exp(-dist * dist * 6.0);
        p -= d * infl * 0.20;                                   // drag toward the cursor
        p += normalize(d + 1e-4) * sin(dist * 16.0 - time * 4.0) * infl * 0.06 * u_warp; // ripple

        // --- Mesh gradient (gradflow) ---
        float t = time * 0.6;
        vec2 c1 = vec2((0.3 + 0.25 * sin(t * 0.9)) * ratio, 0.4 + 0.3 * cos(t * 0.7));
        vec2 c2 = vec2((0.7 + 0.25 * cos(t * 0.8)) * ratio, 0.6 + 0.3 * sin(t * 1.1));
        vec2 c3 = vec2((0.5 + 0.3 * sin(t * 0.6 + 2.0)) * ratio, 0.5 + 0.35 * cos(t * 0.9 + 4.0));
        float falloff = 1.5 + u_scale * 2.5;
        float w1 = exp(-falloff * dot(p - c1, p - c1));
        float w2 = exp(-falloff * dot(p - c2, p - c2));
        float w3 = exp(-falloff * dot(p - c3, p - c3));
        float wBase = 0.08;
        vec3 base = mix(u_color1, u_color3, uv.y);
        vec3 color = clamp((u_color1 * w1 + u_color2 * w2 + u_color3 * w3 + base * wBase)
                           / (w1 + w2 + w3 + wBase), 0.0, 1.0);

        // Grain
        if (u_noise > 0.001) {
          float grain = noise(uv * 200.0 + time * 0.1);
          color *= (1.0 - u_noise * 0.4 + u_noise * grain * 0.4);
        }
        gl_FragColor = vec4(color, 1.0);
      }`;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(sh));
      }
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const U = {};
    ["u_time", "u_resolution", "u_mouse", "u_warp", "u_color1", "u_color2", "u_color3", "u_speed", "u_scale", "u_noise"]
      .forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    gl.uniform3fv(U.u_color1, C1);
    gl.uniform3fv(U.u_color2, C2);
    gl.uniform3fv(U.u_color3, C3);
    gl.uniform1f(U.u_speed, SPEED);
    gl.uniform1f(U.u_scale, SCALE);
    gl.uniform1f(U.u_noise, NOISE);

    // Render below native resolution for a soft look + performance.
    const RES = 0.6;
    const resize = () => {
      const w = Math.max(1, Math.floor(canvas.clientWidth * RES));
      const h = Math.max(1, Math.floor(canvas.clientHeight * RES));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    window.addEventListener("resize", resize);
    resize();

    // Pointer: target (raw) → eased mouse; velocity drives the ripple strength.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tmx = 0.5, tmy = 0.5; // target (uv)
    let mx = 0.5, my = 0.5;   // eased (uv)
    let warp = 0;             // eased ripple strength
    window.addEventListener(
      "pointermove",
      (e) => {
        const nx = e.clientX / window.innerWidth;
        const ny = 1 - e.clientY / window.innerHeight; // flip: uv y is bottom-up
        // Velocity from the jump to the new target feeds the ripple.
        const vel = Math.hypot(nx - tmx, ny - tmy);
        warp = Math.min(1, warp + vel * 6);
        tmx = nx;
        tmy = ny;
      },
      { passive: true }
    );

    const start = performance.now();
    const frame = (now) => {
      resize();
      mx += (tmx - mx) * 0.08; // ease so it drags like a fluid
      my += (tmy - my) * 0.08;
      warp += (0 - warp) * 0.06; // decay the ripple when the cursor is still
      const elapsed = reduce ? 0 : (now - start) / 1000;

      gl.uniform1f(U.u_time, elapsed);
      gl.uniform2f(U.u_resolution, canvas.width, canvas.height);
      gl.uniform2f(U.u_mouse, mx, my);
      gl.uniform1f(U.u_warp, reduce ? 0 : warp);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
