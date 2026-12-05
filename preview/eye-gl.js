// GPU ASCII eye. Pass 1 shades the eye once per character cell; pass 2 stamps each cell with a real glyph from a font atlas.
window.EyeGL = (() => {
const cv = document.getElementById('eye');
const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true });
if (!gl) return null;
const CW = 6, CH = 10;   // css px per character: small cells are what make it read as a photo
const CHARS = " .`',:;~-=+*<>!?|/(){}#%&@$";

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const EYE = `precision highp float;
uniform vec2 uCellPx,uCenter,uGaze;uniform float uR,uOpen,uTime,uRage;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-uCenter)*uCellPx/uR; float u=p.x;
  vec3 col=vec3(0.); float a=0.;
  if(abs(u)<1.15){
    float lid=.5*pow(max(0.,1.-u*u),.85), top=lid*uOpen*(1.-.08*u)+.004, bot=-lid*.78*uOpen-.004;
    if(p.y>top||p.y<bot){
      // skin: crease above, pores, lashes hanging off the upper lid
      float crease=exp(-pow((p.y-(lid*1.28+.03))/.025,2.))*max(0.,1.-abs(u));
      float skin=(fbm(p*38.)*.5+.25)*smoothstep(1.1,.2,length(p*vec2(1.,1.6)));
      float dy=p.y-top, lx=u*70.+fbm(vec2(u*9.,dy*5.))*3.+dy*25.*sign(u+.2);
      float lash=(p.y>top&&dy<.11*uOpen+.015)?smoothstep(.22,.0,abs(fract(lx)-.5))*(1.-dy/(.12*uOpen+.02)):0.;
      col=vec3(.5,.42,.4)*(skin*.35+crease*.5)*(1.-lash);
      a=max(skin*.35+crease*.5,0.);
    } else {
      vec2 q=p-uGaze*vec2(.3,.16); q.y*=1.04; float d=length(q), ang=atan(q.y,q.x);
      float ir=.29, pr=(.1+.012*sin(uTime*.7))*(1.+.7*uRage);
      float sh=.92-.42*u*u;
      vec3 scl=vec3(.42,.39,.38)*sh*(.8+.35*fbm(p*45.));
      float v1=pow(1.-abs(fbm(p*5.+3.)*2.-1.),14.), v2=pow(1.-abs(fbm(p*13.+9.)*2.-1.),20.);
      float reach=smoothstep(.2,.95,abs(u)+.15*fbm(p*3.));
      scl=mix(scl,vec3(.55,.05,.07),clamp((v1*1.3+v2)*reach,0.,1.));
      scl=mix(scl,vec3(.6,.25,.25)*sh,smoothstep(.75,1.,abs(u))*.5);   // pink, wet corners
      col=scl;
      if(d<ir+.03){
        float fib=.55*fbm(vec2(ang*14.,d*9.))+.45*(.5+.5*sin(ang*110.+fbm(vec2(ang*5.,d*22.))*7.));
        float crypt=smoothstep(.58,.78,fbm(vec2(ang*7.,d*16.)+31.));
        vec3 irc=mix(vec3(.3,.34,.38),vec3(1.,1.,1.),fib)*1.15;       // milky, pale grey-blue
        irc=mix(irc,irc*.35,crypt);
        irc=mix(irc,vec3(.78,.6,.42),exp(-pow((d-pr*1.75)/.03,2.))*.55);   // amber collarette
        irc*=mix(1.,.06,smoothstep(ir*.86,ir,d));                       // dark limbal ring
        irc=mix(irc,vec3(.95,.12,.14)*(.4+.8*fib),uRage*.9);   // summoned: the iris floods red
        col=mix(col,irc,smoothstep(ir+.02,ir-.01,d));
        col=mix(col,vec3(.01),smoothstep(pr+.012,pr-.006,d));          // pupil
      }
      col*=.3+.7*smoothstep(0.,.13*uOpen+.02,top-p.y);                 // upper lid shadow
      col*=.55+.45*smoothstep(0.,.05,p.y-bot);
      col+=vec3(.95,.92,.9)*smoothstep(.012,.0,abs(p.y-bot-.01))*.25;  // wet line on the lower lid
      vec2 s1=q-vec2(-.075,.075), s2=q-vec2(.06,-.05);
      col+=exp(-dot(s1,s1)/.0011)*.95+exp(-dot(s2,s2)/.00025)*.5;     // catchlights
      a=1.;
    }
  }
  gl_FragColor=vec4(clamp(col,0.,1.),clamp(a,0.,1.));
}`;
const ASCII = `precision mediump float;
uniform sampler2D uCells,uAtlas;uniform vec2 uGrid,uCell;uniform float uN,uAlpha;
void main(){
  vec2 cell=floor(gl_FragCoord.xy/uCell), f=fract(gl_FragCoord.xy/uCell);
  vec4 c=texture2D(uCells,(cell+.5)/uGrid);
  float L=pow(dot(c.rgb,vec3(.299,.587,.114)),.75);
  L=clamp(L+(fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453)-.5)*.12*step(.02,L),0.,1.);   // dither breaks up flat bands
  float gi=floor(L*(uN-1.)+.5);
  float g=texture2D(uAtlas,vec2((gi+f.x)/uN,1.-f.y)).a;
  vec3 rgb=clamp(c.rgb*1.5+.04,0.,1.);
  float a=g*c.a*uAlpha;
  gl_FragColor=vec4(rgb*a,a);
}`;
const prog = (fs) => { const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
  gl.linkProgram(p); return p; };
const pEye = prog(EYE), pAsc = prog(ASCII);
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
const U = (p, n) => gl.getUniformLocation(p, n);
const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t; };
const cellTex = tex(), atlasTex = tex(), fb = gl.createFramebuffer();
let dpr, cols, rows, N;

function resize() {
  dpr = devicePixelRatio || 1; cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  cols = Math.ceil(cv.width / (CW * dpr)); rows = Math.ceil(cv.height / (CH * dpr));
  gl.bindTexture(gl.TEXTURE_2D, cellTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cellTex, 0);
  // glyph atlas, ordered by how much ink each glyph has
  const gw = Math.round(CW * dpr), gh = Math.round(CH * dpr), c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = gw; c.height = gh; g.font = `${gh}px Menlo,Consolas,monospace`; g.textBaseline = 'top'; g.fillStyle = '#fff';
  const ink = [...CHARS].map((ch) => { g.clearRect(0, 0, gw, gh); g.fillText(ch, 0, 0); const d = g.getImageData(0, 0, gw, gh).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return [s, ch]; });
  const order = ink.sort((a, b) => a[0] - b[0]).map((x) => x[1]); N = order.length;
  c.width = gw * N; g.font = `${gh}px Menlo,Consolas,monospace`; g.textBaseline = 'top'; g.fillStyle = '#fff';
  order.forEach((ch, i) => g.fillText(ch, i * gw, 0));
  gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
}
resize(); addEventListener('resize', resize);

function quad(p) { gl.useProgram(p); const l = gl.getAttribLocation(p, 'p'); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }

return {
  clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
  // cx, cy, R in css px from the top-left of the viewport; gaze in -1..1
  draw(cx, cy, R, open, gx, gy, t, alpha, rage = 0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, cols, rows);
    gl.useProgram(pEye);
    gl.uniform2f(U(pEye, 'uCenter'), cx / CW, (innerHeight - cy) / CH); gl.uniform1f(U(pEye, 'uR'), R); gl.uniform2f(U(pEye, 'uCellPx'), CW, CH);
    gl.uniform2f(U(pEye, 'uGaze'), gx, -gy); gl.uniform1f(U(pEye, 'uOpen'), open); gl.uniform1f(U(pEye, 'uTime'), t); gl.uniform1f(U(pEye, 'uRage'), rage);
    quad(pEye);
    this.clear();
    gl.useProgram(pAsc);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cellTex); gl.uniform1i(U(pAsc, 'uCells'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(U(pAsc, 'uAtlas'), 1);
    gl.uniform2f(U(pAsc, 'uGrid'), cols, rows); gl.uniform2f(U(pAsc, 'uCell'), CW * dpr, CH * dpr);
    gl.uniform1f(U(pAsc, 'uN'), N); gl.uniform1f(U(pAsc, 'uAlpha'), alpha);
    quad(pAsc);
  },
};
})();
