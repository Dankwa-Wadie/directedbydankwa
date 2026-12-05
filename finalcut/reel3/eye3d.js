// FINAL CUT · the god's true form: a real 3D eyeball behind the page, ray-traced on the GPU and drawn as ASCII.
// The 2D game is a sheet of film at depth F in front of the camera: screen pixel (x, y) on the sheet is world (x - W/2, H/2 - y, -F).
// Anything flat on that sheet (the director, platforms, ink) blocks the light and casts a shadow onto the eye behind it.
window.EYE3D = (() => {
  const VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
  const FS = `precision highp float;
uniform vec2 uRes; uniform float uDpr, uF, uR, uT, uOpen, uDilate, uHit, uWide, uFlash, uSpot;
uniform vec3 uC, uG, uLight, uSpotPos; uniform vec4 uRects[12]; uniform sampler2D uGlyph; uniform vec2 uCell;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float shadow(vec3 P, vec2 S) {   // does anything on the film sheet sit between this point and the light?
  float s = (-uF - P.z) / (uLight.z - P.z); if (s <= 0.0 || s >= 1.0) return 1.0;
  vec3 X = P + s * (uLight - P); vec2 q = vec2(X.x + S.x * 0.5, S.y * 0.5 - X.y);
  for (int i = 0; i < 12; i++) { vec4 r = uRects[i]; if (r.z > 0.0 && q.x > r.x && q.x < r.x + r.z && q.y > r.y && q.y < r.y + r.w) return 0.22; }
  return 1.0;
}
vec4 shade(vec2 c, vec2 S) {   // returns colour and brightness for the cell centred at css pixel c
  vec3 d = normalize(vec3(c.x - S.x * 0.5, S.y * 0.5 - c.y, -uF));
  float b = dot(-uC, d), h = b * b - (dot(uC, uC) - uR * uR);
  if (h < 0.0) {   // the god's flesh around the eye: slow dark red ripples
    float n = sin(c.x * 0.02 + uT * 0.6) + cos(c.y * 0.03 - uT * 0.4) + sin((c.x + c.y) * 0.011 + uT);
    float k = max(0.0, n - 1.2) * 0.12; return vec4(vec3(0.55, 0.1, 0.12), k);
  }
  vec3 P = d * (-b - sqrt(h)), N = (P - uC) / uR;
  vec3 L = normalize(uLight - P); float lit = (0.3 + 0.95 * max(dot(N, L), 0.0) * shadow(P, S));
  vec3 Ls = uSpotPos - P; lit += uSpot * 1.4 * max(dot(N, normalize(Ls)), 0.0);
  float lidY = uOpen * 0.62 * sqrt(max(0.0, 1.0 - N.x * N.x)), edge = abs(N.y) - lidY;
  vec3 col;
  if (edge > 0.0) {   // eyelids: folded skin, lashes on the rim
    col = vec3(0.32, 0.09, 0.1) * (0.75 + 0.25 * sin(N.y * 60.0)); if (edge < 0.04) col = vec3(0.08, 0.03, 0.03);
  } else {
    float cg = dot(N, uG); vec3 ax = normalize(cross(uG, vec3(0.0, 1.0, 0.0001))), ay = cross(uG, ax);
    float ang = atan(dot(N, ay), dot(N, ax)), pc = mix(0.962, 0.925, uDilate);
    if (cg > pc) col = vec3(0.02) + vec3(0.6) * step(0.995, dot(reflect(-L, N), -d));   // the pupil, with a glint
    else if (cg > 0.83) { float st = 0.55 + 0.45 * sin(ang * 34.0 + hash(vec2(floor(ang * 34.0), 1.0)) * 3.0); col = mix(vec3(1.0, 0.2, 0.2), vec3(1.0, 0.88, 0.25), uWide) * (0.6 + 0.6 * st); }
    else { float vein = pow(abs(sin(ang * 11.0 + sin(cg * 18.0) * 1.2)), 60.0) * smoothstep(0.55, -0.4, cg); col = mix(vec3(0.93, 0.9, 0.84), vec3(0.85, 0.1, 0.12), vein); }
  }
  col *= lit; col = mix(col, vec3(1.0), max(uHit, uFlash));
  return vec4(col, clamp(dot(col, vec3(0.3, 0.59, 0.11)), 0.0, 1.0));
}
void main() {
  vec2 S = uRes / uDpr, css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 cell = floor(css / uCell), lc = (css - cell * uCell) / uCell;
  vec4 s = shade((cell + 0.5) * uCell, S);
  float idx = floor(clamp(s.a, 0.0, 0.999) * 10.0), m = texture2D(uGlyph, vec2((idx + lc.x) / 10.0, lc.y)).r;
  vec3 hue = s.rgb / max(max(s.r, max(s.g, s.b)), 0.15);
  gl_FragColor = vec4(mix(vec3(0.02, 0.012, 0.016), hue * (0.45 + 0.8 * s.a), m), 1.0);
}`;
  let gl, prog, U = {}, cv;
  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl', { antialias: false }); if (!gl) return false;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    'uRes uDpr uF uR uT uOpen uDilate uHit uWide uFlash uSpot uC uG uLight uSpotPos uRects uGlyph uCell'.split(' ').forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    // the glyph atlas: ten characters from empty to solid, one per brightness step
    const at = document.createElement('canvas'), cw = 32, ch = 56; at.width = cw * 10; at.height = ch; const x = at.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, at.width, ch); x.fillStyle = '#fff'; x.font = `bold ${ch * 0.8}px Menlo,monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
    ' .:-=+*#%@'.split('').forEach((c, i) => x.fillText(c, i * cw + cw / 2, ch / 2));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return true;
  }
  const W = () => innerWidth, H = () => innerHeight, F = () => innerHeight * 1.1;
  // screen <-> world on the shared camera
  const world = (sx, sy, dist) => { const z = -(F() + dist), k = -z / F(); return [(sx - W() / 2) * k, (H() / 2 - sy) * k, z]; };
  const project = (p) => [W() / 2 + p[0] * F() / -p[2], H() / 2 - p[1] * F() / -p[2]];
  function draw(o) {   // o: { C, R, G, open, dilate, hit, wide, flash, spot, spotPos, light, rects, t }
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(W() * dpr), h = Math.round(H() * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uF, F()); gl.uniform1f(U.uR, o.R); gl.uniform1f(U.uT, o.t);
    gl.uniform1f(U.uOpen, o.open); gl.uniform1f(U.uDilate, o.dilate); gl.uniform1f(U.uHit, o.hit); gl.uniform1f(U.uWide, o.wide); gl.uniform1f(U.uFlash, o.flash); gl.uniform1f(U.uSpot, o.spot);
    gl.uniform3fv(U.uC, o.C); gl.uniform3fv(U.uG, o.G); gl.uniform3fv(U.uLight, o.light); gl.uniform3fv(U.uSpotPos, o.spotPos);
    const r = new Float32Array(48); o.rects.slice(0, 12).forEach((q, i) => r.set([q.x, q.y, q.w, q.h], i * 4)); gl.uniform4fv(U.uRects, r);
    gl.uniform2f(U.uCell, 7, 12); gl.uniform1i(U.uGlyph, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { init, draw, world, project, F };
})();
