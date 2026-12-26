import gsap from 'gsap'
import works from './works.json'
import pages from './pages.js'
import { createScene, START } from './scene.js'

const $ = id => document.getElementById(id), N = works.length, root = document.documentElement
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (a, b, x) => Math.min(b, Math.max(a, x))
history.scrollRestoration = 'manual'

// ---------- layout
const h1 = document.querySelector('h1')
let heroLen = 1, step = 1
function layout() {
  h1.style.fontSize = '100px'; const m = parseFloat(getComputedStyle($('hero')).left)
  h1.style.fontSize = 100 * (innerWidth - 2 * m) / (h1.offsetWidth * 1.0) + 'px'
  const p = toPos(scrollY)
  heroLen = innerHeight * 1.1; step = innerHeight * .42
  $('space').style.height = heroLen + step * (N - 1) + innerHeight + 'px'
  scene?.resize(); return p
}
const toPos = y => y < heroLen ? START - START * y / heroLen : (y - heroLen) / step
const toY = t => t < 0 ? (t - START) / -START * heroLen : heroLen + t * step
const jump = t => scrollTo({ top: toY(t), behavior: 'instant' })

// ---------- clock
const clock = () => { $('clock').textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format() }
clock(); setInterval(clock, 5000)

// ---------- signature
const strokes = [...document.querySelectorAll('#sign path')], pen = document.querySelector('#sign circle')
const len = strokes.map(p => { const l = p.getTotalLength(); p.style.strokeDasharray = l + 1; p.style.strokeDashoffset = l + 1; return l }), total = len.reduce((a, b) => a + b)
let sig = null
function drawSign(k) {
  let d = k * total
  strokes.forEach((p, i) => { const u = clamp(0, len[i], d); p.style.strokeDashoffset = len[i] + 1 - u; p.style.opacity = u > 0 ? 1 : 0; if (d > 0 && d < len[i]) { const q = p.getPointAtLength(d); pen.setAttribute('cx', q.x); pen.setAttribute('cy', q.y) } d -= len[i] })
  pen.style.opacity = k > 0 && k < 1 ? 1 : 0
}
function sign(on, dur = 2.7) {
  sig?.kill(); const o = { k: 0 }
  if (!on) return sig = gsap.to('#sign', { opacity: 0, duration: .15, onComplete: () => drawSign(0) })
  $('sign').style.opacity = 1; if (calm) return drawSign(1)
  drawSign(0); sig = gsap.to(o, { k: 1, duration: dur, ease: 'sine.inOut', onUpdate: () => drawSign(o.k) })
}

// ---------- panel
let open = null, tl = null, last = null
function show(id) {
  const w = works.find(x => x.id === id), p = pages[id]; if (!w && !p) return
  const x = w || p
  $('ptitle').textContent = x.title; $('pcat').textContent = x.cat; $('pdesc').textContent = x.desc
  if (w) { const im = new Image(); im.src = `cards/${w.id}.webp`; im.alt = w.title; im.width = 1024; im.height = 768; im.style.cssText = 'width:auto;height:auto'; $('pbody').replaceChildren(im) } else $('pbody').innerHTML = p.html
  const go = $('go'); go.hidden = !(w?.live || w?.repo); go.style.display = go.hidden ? 'none' : ''
  if (!go.hidden) { go.href = w.live || w.repo; go.textContent = w.live ? 'Live site' : 'View code' }
  if (open) { open = id; return }
  last = document.activeElement; open = id; root.style.overflow = 'hidden'; $('panel').inert = false; $('tip').style.opacity = 0
  document.querySelector('.in').scrollTop = 0
  tl?.kill(); tl = gsap.timeline()
    .set('#panel', { visibility: 'visible', opacity: 1, x: 0 })
    .fromTo('#panel', { clipPath: 'inset(0 100% 0 0 round 18px)' }, { clipPath: 'inset(0 0% 0 0 round 18px)', duration: calm ? 0 : .8, ease: 'expo.out' })
    .fromTo('.in', { opacity: 0 }, { opacity: 1, duration: calm ? 0 : .32 }, calm ? 0 : .15)
  $('close').focus({ preventScroll: true })
}
function hide() {
  if (!open) return; open = null; root.style.overflow = ''; $('panel').inert = true
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  tl?.kill(); tl = gsap.to('#panel', { opacity: 0, x: -12, duration: calm ? 0 : .28, ease: 'power1.out', onComplete: () => gsap.set('#panel', { visibility: 'hidden' }) })
  last?.focus?.({ preventScroll: true })
}
function visit(id) { try { history.replaceState(null, '', '#' + id) } catch {} show(id) }
$('close').onclick = hide
$('copy').onclick = async () => {
  const s = $('copy').lastElementChild
  try { await navigator.clipboard.writeText(location.href); s.textContent = 'Copied' } catch { s.textContent = 'Copy from the address bar' }
  setTimeout(() => { s.textContent = 'Copy link' }, 1800)
}

// ---------- travel
let scene = null, flying = null, idle = 0, held = null, ready = false
addEventListener('scroll', () => { idle = performance.now() }, { passive: true })
function goTo(t, dur) {
  flying?.kill(); jump(t); idle = 0
  if (calm || !dur) return
  flying = gsap.to(scene, { t, duration: dur, ease: 'power2.inOut', onComplete: () => { flying = null } })
}
const goHome = () => { hide(); goTo(START, scene.t > 3 ? 2.2 : 1.4) }
const goWork = () => { hide(); if (scene.t < -.5) goTo(0, 1.9) }
$('explore').onclick = goWork; $('home').onclick = goHome
document.querySelector('.logo').onclick = e => { e.preventDefault(); goHome() }
document.querySelector('nav').onclick = e => { const h = e.target.hash?.slice(1); if (!h) return; e.preventDefault(); h === 'work' ? goWork() : visit(h) }
$('now').onclick = () => visit(works[scene.focus].id)
const cancel = () => { if (flying && !open) { flying.kill(); flying = null; jump(scene.t) } }
addEventListener('wheel', cancel, { passive: true }); addEventListener('touchstart', e => { if (!e.target.closest('button,a')) cancel() }, { passive: true })
addEventListener('keydown', e => {
  if (e.key === 'Escape') return hide()
  if (open) { // keep focus inside the dialog
    if (e.key === 'Tab') { const f = [...$('panel').querySelectorAll('button,a[href]')].filter(x => x.offsetParent), a = f[0], z = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
    return
  }
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d || !scene) return
  e.preventDefault(); cancel(); const cur = Math.round(toPos(scrollY)); const n = scene.t < -.6 ? (d > 0 ? 0 : START) : cur + d; jump(n < 0 ? START : Math.min(N - 1, n))
})

// ---------- pointer on the focused card
let mx = -1, my = -1, ptr = false
const over = () => { const r = scene?.rect; return ptr && !open && r && mx > r[0] && mx < r[2] && my > r[1] && my < r[3] }
addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; ptr = e.pointerType === 'mouse' && !e.target.closest?.('button,a,#panel') })
root.addEventListener('pointerleave', () => { ptr = false })
addEventListener('click', e => {
  if (!scene || open || e.target.closest('button,a,#panel')) return
  mx = e.clientX; my = e.clientY; const p = ptr; ptr = true; const hit = over(); ptr = p; if (hit) visit(works[scene.focus].id)
})

// ---------- frame loop
let hud = -1, signed = false, prev = 0
function label(i) { if (i === hud) return; hud = i; const w = works[i]; $('num').textContent = String(i + 1).padStart(3, '0'); $('ttl').textContent = w.title; $('cat').textContent = w.cat; $('count').textContent = `${i + 1} of ${N}`; $('tip').textContent = w.title }
function frame(ms) {
  const dt = Math.min(.05, (ms - prev) / 1000); prev = ms
  const damp = (a, b, l) => b + (a - b) * Math.exp(-l * dt)
  if (!flying) {
    let target = toPos(scrollY)
    if (ms - idle > 170) target = target > -.9 ? clamp(0, N - 1, Math.round(target)) : target < START * .72 ? START : 0   // settle on a card
    scene.t = calm ? target : damp(scene.t, target, target < 0 || scene.t < -.2 ? 3.2 : 4.6)
    if (Math.abs(scene.t - target) < .0005) scene.t = target
  }
  const o = (scene.t - START) / -START, small = innerWidth <= 800
  scene.panel = calm ? +(!!open && !small) : damp(scene.panel, open && !small ? 1 : 0, 5)
  scene.shift = .6
  const hx = ptr ? mx / innerWidth * 2 - 1 : 0, hy = ptr ? 1 - my / innerHeight * 2 : 0
  if (!calm) scene.mouse = [damp(scene.mouse[0], hx, 3), damp(scene.mouse[1], hy, 3)]
  const hit = over(); scene.hover = !!hit; root.style.cursor = hit ? 'pointer' : ''
  $('tip').style.opacity = hit ? 1 : 0; if (hit) $('tip').style.transform = `translate(${mx - $('tip').offsetWidth / 2}px,${my - 44}px)`
  label(scene.focus)
  if (ready) {
    const h = 1 - clamp(0, 1, (o - .03) / .24), hero = $('hero')
    hero.style.opacity = h; hero.style.transform = `translateY(${(1 - h) * 5}vh)`; hero.inert = h < .5
    const u = clamp(0, 1, (o - .72) / .2) * (open && !small ? 0 : 1); $('hud').style.opacity = clamp(0, 1, (o - .72) / .2); $('hud').inert = o < .8 || !!open
    $('now').style.opacity = open ? Math.max(0, 1 - scene.panel * 4) : clamp(0, 1, 1.4 - scene.panel * 2)
    if (o > .03 && signed) { signed = false; sign(false) } else if (o < .012 && !signed) { signed = true; sign(true) }
  }
  scene.render(calm ? 0 : ms / 1000); requestAnimationFrame(frame)
}

// ---------- start
async function start() {
  const marks = document.querySelectorAll('#load path'), t0 = performance.now()
  if (!calm) gsap.timeline().to(marks[0], { strokeDashoffset: 0, duration: .6, ease: 'power2.inOut' }, .15).to(marks[1], { strokeDashoffset: 0, duration: .35, ease: 'power2.out' }, .85).to(marks[2], { strokeDashoffset: 0, duration: .4, ease: 'power2.out' }, 1.05)
  else gsap.set(marks, { strokeDashoffset: 0 })
  const fonts = Promise.all([document.fonts.load('italic 100px "Instrument Serif"'), document.fonts.load('14px "Inter Variable"')]).catch(() => {})
  try { scene = await createScene($('gl')) } catch (e) { console.error(e) }
  await fonts; layout(); let w = innerWidth
  addEventListener('resize', () => { if (innerWidth === w && matchMedia('(pointer:coarse)').matches) { scene?.resize(); return } w = innerWidth; const p = layout(); jump(p) })
  await new Promise(r => setTimeout(r, calm ? 0 : Math.max(0, 1900 - (performance.now() - t0))))
  gsap.to('#load', { opacity: 0, duration: calm ? 0 : .55, onComplete: () => $('load').remove() })
  if (!scene) { // no WebGL: the name, text and panels still work
    $('hero').style.opacity = 1; sign(true); $('explore').onclick = () => open_()
    const open_ = () => visit(works[0].id); return
  }
  const id = location.hash.slice(1), i = works.findIndex(x => x.id === id)
  scrollTo(0, 0)
  if (i >= 0) { scene.t = i; jump(i); scene.form = 1; signed = false }
  else if (id === 'work') { scene.form = 1; scene.t = 0; jump(0) }
  else calm ? scene.form = 1 : gsap.to(scene, { form: 1, duration: 3, delay: .2, ease: 'power1.inOut' })
  if (scene.t > START) scene.form = 1; else { signed = true; gsap.fromTo($('hero'), { opacity: 0 }, { opacity: 1, duration: calm ? 0 : .6 }); gsap.delayedCall(calm ? 0 : .8, () => { if (signed) sign(true, 2.95) }) }
  gsap.delayedCall(calm ? 0 : .65, () => { ready = true })
  if (i >= 0 || pages[id]) gsap.delayedCall(.5, () => show(id))
  addEventListener('hashchange', () => { const k = location.hash.slice(1), j = works.findIndex(x => x.id === k); if (j >= 0) goTo(j, 0); if (j >= 0 || pages[k]) show(k); else if (!k) hide() })
  scene.preloadAll(); prev = performance.now(); requestAnimationFrame(frame)
}
start()
