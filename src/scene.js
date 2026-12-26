// WebGL scene: portrait tiles that scatter into a tunnel, plus the featured cards.
import * as T from 'three'
import works from './works.json'
import avg from './atlas.json'
import portrait from './portrait.png?inline'

export const START = -1.8            // travel position of the hero, in cards
const D0 = 10.72                     // distance of the portrait plane (viewport is 10 units tall there)
const REST = 13.7, GAP = 14.5, CARD = 2.6, DEPTH = 89
const N = works.length
const rnd = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const off = works.map((_, i) => i ? [(rnd(i, 1) - .5) * 5.4, (rnd(i, 2) - .5) * 3.4] : [-.4, 0])

const tileVS = `
attribute vec2 aHome; attribute float aL; attribute float aTile; attribute vec4 aR;
uniform float uForm,uOut,uTravel,uTime,uPx; uniform vec2 uCam,uMouse; uniform vec3 uP; uniform vec2 uPitch;
varying vec2 vUv; varying float vA;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  float f=smoothstep(0.,1.,clamp(uForm*1.7-aR.x*.7,0.,1.));
  float o=smoothstep(0.,1.,clamp(uOut*1.5-aR.z*.5,0.,1.));
  vec3 home=vec3(aHome*uP.z+uP.xy+uMouse*.05,D0_);
  float an=aR.y*6.283+aR.z*3.; float far=(1.-f);
  home+=vec3(cos(an)*far*far*(3.+9.*aR.w),sin(an)*far*far*(2.+7.*aR.w),far*aR.x*8.);
  float d0=9.+pow(aR.y,.7)*(DEPTH_-9.), q=d0-uTravel, lap=floor((q-1.)/DEPTH_), dep=q-lap*DEPTH_;
  vec2 xy=(aHome*uP.z+uP.xy)*d0/D0_;
  if(lap<0.){float k=aR.x*91.7+lap*17.3; float a=h(k)*6.283,r=1.6+pow(h(k+3.1),.75)*24.; xy=vec2(cos(a)*r*1.25,sin(a)*r);}
  vec3 tun=vec3(xy-uCam,dep);
  vec3 p=mix(home,tun,o);
  float sh=uPitch.y*uP.z*mix(.2,.97,pow(aL,.86))*(1.+.1*sin(uTime*1.6+aR.y*40.))*smoothstep(0.,.35,f);
  float keep=step(aR.w,.115);
  float st=keep*(.17+.2*aR.x);
  st*=mix(1.,smoothstep(2.2,3.1,length(tun.xy/vec2(1.3,1.))),1.-smoothstep(13.,17.,dep));  // keep clear of the focused card
  float s=mix(sh,st,o);
  vA=mix(mix(.4,1.,smoothstep(0.,.55,aL)),(.3+.7*aR.z)*(1.-smoothstep(DEPTH_*.55,DEPTH_,dep))*smoothstep(1.5,5.,dep),o);
  float cx=mod(aTile,8.),cy=floor(aTile/8.);
  vUv=vec2((cx+mix(.04,.96,uv.x))/8.,1.-(cy+mix(.96,.04,uv.y))/8.);
  gl_Position=projectionMatrix*vec4(p.xy+position.xy*s*vec2(1.3333,1.),-p.z,1.);
}`.replaceAll('D0_', D0.toFixed(3)).replaceAll('DEPTH_', DEPTH.toFixed(1))
const tileFS = `uniform sampler2D uTex; uniform float uOut; varying vec2 vUv; varying float vA;
void main(){vec3 c=texture2D(uTex,vUv).rgb; c=mix(c*1.12+.05,c,uOut); gl_FragColor=vec4(mix(vec3(.039),c,vA),1.);}`

const cardVS = `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
// Ordered (Bayer) dither instead of transparency, so cards dissolve into dots.
const cardFS = `uniform sampler2D uTex; uniform float uA,uHover,uReady; varying vec2 vUv;
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float b8(vec2 a){return b2(.25*a)*.0625+b2(.5*a)*.25+b2(a);}
void main(){
  vec2 p=(vUv-.5)*vec2(1.3333,1.), q=abs(p)-vec2(.6667,.5)+.05; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05;
  if(d>0.||uA<=b8(gl_FragCoord.xy)) discard;
  vec3 c=mix(vec3(.09),texture2D(uTex,vUv).rgb,uReady);
  c=mix(c,vec3(1.),uHover*step(-.009,d));
  gl_FragColor=vec4(c,1.);
}`

export async function createScene(canvas) {
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  r.outputColorSpace = T.LinearSRGBColorSpace
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .1, 200)
  const L = new T.TextureLoader()
  const [atlas, map] = await Promise.all([L.loadAsync('atlas.png'), new T.ImageLoader().loadAsync(portrait)])
  atlas.minFilter = T.LinearMipmapLinearFilter; atlas.anisotropy = 4

  // --- portrait tiles
  const c = document.createElement('canvas'); c.width = map.width; c.height = map.height
  const g = c.getContext('2d'); g.drawImage(map, 0, 0)
  const px = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height
  const PH = 11, pitch = [PH / H * 4 / 3, PH / H]
  const bright = avg.map((v, i) => [v, i]).filter(x => x[0] > .66).map(x => x[1])
  const colour = avg.map((v, i) => [v, i]).filter(x => x[0] > .3 && x[0] <= .66).map(x => x[1])
  const home = [], lum = [], tile = [], ran = []
  const put = (x, y, l, k) => {
    home.push(x, y); lum.push(l); ran.push(rnd(k, 3), rnd(k, 4), rnd(k, 5), rnd(k, 6))
    const u = rnd(k, 7), set = u < .86 ? bright : u < .98 ? colour : null
    tile.push(set ? set[Math.floor(rnd(k, 8) * set.length)] : Math.floor(rnd(k, 8) * N))
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = px[(y * W + x) * 4] / 255
    if (l > .024) put((x - W / 2 + .5) * pitch[0], (H / 2 - y - .5) * pitch[1], l, y * W + x)
  }
  for (let i = 0; i < 260; i++) put((rnd(i, 21) - .5) * 20, (rnd(i, 22) - .5) * 11, .015 + rnd(i, 23) * .03, 99999 + i)  // dust
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  const at = (n, a, s) => geo.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(a), s))
  at('aHome', home, 2); at('aL', lum, 1); at('aTile', tile, 1); at('aR', ran, 4); geo.instanceCount = lum.length
  const tu = { uTex: { value: atlas }, uForm: { value: 0 }, uOut: { value: 0 }, uTravel: { value: 0 }, uTime: { value: 0 }, uCam: { value: new T.Vector2() }, uMouse: { value: new T.Vector2() }, uP: { value: new T.Vector3(0, 0, 1) }, uPitch: { value: new T.Vector2(...pitch) } }
  const tiles = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: tileVS, fragmentShader: tileFS, uniforms: tu }))
  tiles.frustumCulled = false; scene.add(tiles)

  // --- featured cards
  const quad = new T.PlaneGeometry(CARD * 4 / 3, CARD), blank = new T.Texture()
  const cards = works.map((w, i) => {
    const m = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: cardVS, fragmentShader: cardFS, uniforms: { uTex: { value: blank }, uA: { value: 0 }, uHover: { value: 0 }, uReady: { value: 0 } } }))
    m.visible = false; scene.add(m); return m
  })
  const load = i => {
    const m = cards[i]; if (!m || m.userData.l) return; m.userData.l = 1
    L.load(`cards/${works[i].id}.webp`, t => { t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter; m.material.uniforms.uTex.value = t; m.material.uniforms.uReady.value = 1 }, undefined, () => { m.userData.l = 0 })
  }
  let vw = 1, vh = 1, rect = null
  const s = {
    form: 0, t: START, panel: 0, shift: 0, mouse: [0, 0], hover: false,
    resize() {
      vw = innerWidth; vh = innerHeight; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(vw, vh, false); cam.aspect = vw / vh
      const k = Math.min(1, cam.aspect * 1.25 + .06)         // keep the whole head on narrow screens
      tu.uP.value.set(0, 4.35 - 5 * k * 1.0 - (1 - k) * .9, k)
    },
    get focus() { return Math.max(0, Math.min(N - 1, Math.floor(s.t + .4))) },
    get rect() { return rect },
    preloadAll() { let i = 0; const go = () => { if (i < N) { load(i++); setTimeout(go, 60) } }; go() },
    render(time) {
      const out = smooth(0, 1, (s.t - START) / -START)
      const a = Math.max(0, Math.min(N - 1, Math.floor(s.t))), b = Math.min(N - 1, a + 1), f = smooth(0, 1, s.t - a)
      const cx = (off[a][0] + (off[b][0] - off[a][0]) * f) * .86 + s.mouse[0] * .25, cy = (off[a][1] + (off[b][1] - off[a][1]) * f) * .86 + s.mouse[1] * .18
      tu.uForm.value = s.form; tu.uOut.value = out; tu.uTravel.value = (s.t - START) * GAP; tu.uTime.value = time
      tu.uCam.value.set(cx, cy); tu.uMouse.value.set(-s.mouse[0], -s.mouse[1])
      cam.zoom = 1 - .49 * s.panel; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -s.shift * s.panel
      const show = smooth(.5, .85, out), foc = s.focus; rect = null
      for (let i = 0; i < N; i++) {
        const m = cards[i], rel = i - s.t, d = REST + rel * GAP, near = d > 2.6 && rel < 5.6 && show > 0
        m.visible = near; if (!near) continue
        load(i)
        const x = off[i][0] - cx, y = off[i][1] - cy
        m.position.set(x, y, -d)
        const u = m.material.uniforms
        u.uA.value = 1.01 * smooth(2.9, 5, d) * (1 - smooth(4.4, 5.4, rel)) * show; u.uHover.value = s.hover && i === foc ? 1 : 0
        if (i === foc && show > .9) {
          const k = vh / 2 / Math.tan(25 * Math.PI / 180) * cam.zoom / d, X = vw / 2 + x * k + s.shift * s.panel * vw / 2, Y = vh / 2 - y * k
          rect = [X - CARD * 2 / 3 * k, Y - CARD / 2 * k, X + CARD * 2 / 3 * k, Y + CARD / 2 * k]
        }
      }
      r.render(scene, cam)
    }
  }
  s.resize(); load(0); load(1); load(2)
  return s
}
