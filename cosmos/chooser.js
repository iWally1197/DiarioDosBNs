/* Diário dos BNs — tela de escolha entre as experiências do site (página inicial). As opções vêm de /experiences/registry.js.
   Aparece em toda visita nova (a escolha vale só para a visita, ver registry.js) e é obrigatória: não há
   "Decidir depois" nem Esc para fechar sem escolher. Se ela não conseguir abrir, o registro libera a página
   sozinho depois de alguns segundos. A cena 3D é descartada da memória ao fechar. */
import { Engine, Camera, rng } from './engine.js';
import * as S from './shaders.js';

const root = document.documentElement;
const remember = (id) => { try { window.DiarioExperiences?.remember?.(id); } catch {} };

/* As opções vêm de /experiences/registry.js: para ganhar uma nova experiência basta registrá-la lá. */
const ICONS = {
  atom: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="24" cy="24" r="6"/><ellipse cx="24" cy="24" rx="20" ry="7" transform="rotate(-20 24 24)"/><circle cx="41" cy="17" r="2.2" fill="currentColor"/></svg>',
  orbit: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="24" cy="24" r="6"/><ellipse cx="24" cy="24" rx="20" ry="7" transform="rotate(-20 24 24)"/><circle cx="41" cy="17" r="2.2" fill="currentColor"/></svg>',
  flask: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 7h10M21 7v13L9 40a3 3 0 0 0 2.7 4.4h24.6A3 3 0 0 0 39 40L27 20V7"/><path d="M15 31h18"/></svg>',
  page: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="9" y="8" width="30" height="32" rx="3"/><path d="M15 16h18M15 22h18M15 28h12"/></svg>'
};
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const options = (window.DiarioExperiences?.chooserList?.() || []);
function optionHtml(e) {
  const icon = e.iconSvg || ICONS[e.icon] || ICONS.page;
  return `
        <button type="button" class="xp-option${e.featured ? ' xp-option--3d' : ''}" data-choice="${esc(e.id)}">
          <span class="xp-option-icon" aria-hidden="true">${icon}</span>
          <span class="xp-option-text"><b>${esc(e.label)}</b><small>${esc(e.description)}</small></span>
          <span class="xp-option-go" aria-hidden="true">→</span>
        </button>`;
}

function start() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.matches('.a11y-motion-reduced, .a11y-motion-minimal, .a11y-stimulation-minimal');
  const opener = document.activeElement;
  const box = document.createElement('div');
  box.className = 'xp-choice';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'xp-title');
  box.innerHTML = `
    <canvas class="xp-canvas" aria-hidden="true"></canvas>
    <div class="xp-inner">
      <p class="xp-kicker">Física em outra dimensão</p>
      <h1 id="xp-title" class="xp-title"><span>Diário</span> <em>dos BNs</em></h1>
      <p class="xp-lede">Como você quer explorar o Diário hoje?</p>
      <div class="xp-options">${options.map(optionHtml).join('')}</div>
      <p class="xp-note">A escolha vale para esta visita. Para trocar, use <b>Modo interativo</b> ou <b>Modo clássico</b> no menu.</p>
    </div>`;
  document.body.append(box);
  root.classList.add('xp-open');
  requestAnimationFrame(() => box.classList.add('is-in'));
  const first = box.querySelector('.xp-option--3d') || box.querySelector('.xp-option');
  first?.focus({ preventScroll: true });

  // luz que acompanha o cursor nos botões
  box.querySelectorAll('.xp-option').forEach((b) => b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`);
    b.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));

  /* ---- cena: céu + estrelas que passam pela câmera ---- */
  let engine = null, raf = 0, warp = 0, warpTarget = reduced ? 0 : 0.15, t = 0, last = performance.now();
  try {
    const canvas = box.querySelector('.xp-canvas');
    engine = new Engine(canvas);
    const cam = new Camera();
    const sky = engine.program(S.sky.vs, S.sky.fs);
    const prog = engine.program(WARP.vs, WARP.fs);
    const R = rng(7), n = 2600, p = new Float32Array(n * 3), d = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const ang = R() * Math.PI * 2, rad = 30 + Math.sqrt(R()) * 760; p.set([Math.cos(ang) * rad, Math.sin(ang) * rad * 0.7, R()], i * 3); d.set([0.6 + R() * 1.8, R(), R(), R() < 0.05 ? 1 : 0], i * 4); }
    const geo = engine.geometry({ attributes: { aPos: { data: p, size: 3 }, aData: { data: d, size: 4 } }, mode: engine.gl.POINTS });
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
      cam.aspect = innerWidth / innerHeight;
    };
    resize(); addEventListener('resize', resize);
    cam.position = [0, 0, 0]; cam.target = [0, 0, -1]; cam.far = 5000;
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      warp += (warpTarget - warp) * (1 - Math.exp(-dt * 2.5));
      t += dt * (reduced ? 0 : 1);
      cam.update();
      engine.bind(null);
      const gl = engine.gl; gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      engine.draw(engine.quad, sky, { uInvViewProj: cam.invViewProj, uCamPos: [0, 0, 0], uTime: t, uDepth: t * 40 }, { depthTest: false, depthWrite: false, cull: 'none' });
      engine.draw(geo, prog, { uViewProj: cam.viewProj, uTime: t, uWarp: warp, uPx: Math.min(devicePixelRatio || 1, 1.5) }, { blend: 'add', depthTest: false, depthWrite: false, cull: 'none' });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
  } catch (error) { console.warn('[escolha] cena 3D indisponível:', error?.message || error); box.classList.add('xp-nogl'); }

  const dispose = () => { cancelAnimationFrame(raf); try { engine?.dispose(); } catch {} engine = null; };
  const close = (save) => {
    if (save) remember(save);
    // tira o ?modo=… do endereço para que recarregar a página não abra a escolha de novo
    try { const u = new URL(location.href); if (u.searchParams.has('modo')) { u.searchParams.delete('modo'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); } } catch {}
    root.classList.remove('needs-experience-choice');
    box.classList.remove('is-in'); box.classList.add('is-out');
    setTimeout(() => { dispose(); box.remove(); root.classList.remove('xp-open'); (opener && opener.focus) ? opener.focus({ preventScroll: true }) : document.getElementById('conteudo')?.focus?.(); }, reduced ? 0 : 520);
  };

  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-choice]');
    if (!b) return;
    const choice = b.dataset.choice;
    const exp = window.DiarioExperiences?.get?.(choice);
    if (exp && exp.type === 'interactive' && exp.route) {
      remember(exp.id);
      b.classList.add('is-chosen'); box.classList.add('is-launching');
      warpTarget = reduced ? 0 : 1.6;
      setTimeout(() => { dispose(); location.assign(exp.route); }, reduced ? 0 : 900);
    } else if (exp) close(exp.id);
  });
  box.addEventListener('keydown', (e) => {
    // escolha obrigatória: Esc não fecha (o foco fica nas opções)
    if (e.key === 'Escape') { e.preventDefault(); return; }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button')];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  addEventListener('pagehide', dispose, { once: true });
}

/* estrelas em túnel: a profundidade avança com o tempo e acelera no "salto" */
const WARP = {
  vs: `uniform mat4 uViewProj; uniform float uTime; uniform float uWarp; uniform float uPx;
in vec3 aPos; in vec4 aData; out float vA; out vec3 vC;
void main(){
  float z=fract(aPos.z-uTime*(0.02+uWarp*0.9));
  vec3 w=vec3(aPos.xy,-(z*1800.0+8.0));
  vec4 c=uViewProj*vec4(w,1.0); gl_Position=c;
  float near=1.0-z;
  gl_PointSize=clamp(aData.x*uPx*(1.0+near*near*6.0)*(1.0+uWarp*2.0),1.0,14.0*uPx);
  vA=smoothstep(0.0,0.15,z)*smoothstep(1.0,0.75,z)*(0.5+0.5*aData.z);
  vC=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.65),aData.y)*(1.0+aData.w*2.0);
}`,
  fs: `in float vA; in vec3 vC; out vec4 o; void main(){vec2 p=gl_PointCoord*2.0-1.0; float r=dot(p,p); if(r>1.0)discard; o=vec4(vC,exp(-r*4.0)*vA);}`
};

if (root.classList.contains('needs-experience-choice') && options.length) start();
