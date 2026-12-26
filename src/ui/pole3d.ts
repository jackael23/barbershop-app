import { AmbientLight, CanvasTexture, CylinderGeometry, DirectionalLight, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, Scene, SplineCurve, Vector2, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { animate } from 'animejs';

const TURN = Math.PI * 2;

function stripes() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
  const band = (at: number, color: string) => {
    g.fillStyle = color;
    for (const k of [-1, 0, 1]) { const x = (at + k) * n; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + n / 4, 0); g.lineTo(x + n / 4 + n, n); g.lineTo(x + n, n); g.fill(); }
  };
  band(0, '#dc1626'); band(0.5, '#1c3fe6');
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** 3D na barber pole. Kusang umiikot, sumusunod sa scroll, at puwedeng paikutin ng daliri. Ibinabalik ang panlinis. */
export function mountPole(hero: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const pm = new PMREMGenerator(gl), room = new RoomEnvironment(), env = pm.fromScene(room, 0.03);
  scene.environment = env.texture; scene.environmentIntensity = 0.62;
  const key = new DirectionalLight('#fff', 1.75); key.position.set(-5, 3, 4); scene.add(key, new AmbientLight('#dfe6ff', 0.12));
  const cam = new PerspectiveCamera(26, 1, 1, 200);

  const tex = stripes();
  const glass = new MeshPhysicalMaterial({ map: tex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04 });
  const chrome = new MeshStandardMaterial({ color: '#eef2ff', metalness: 1, roughness: 0.14 });
  const tube = new Mesh(new CylinderGeometry(1, 1, 1, 72, 1, true), glass);
  // Hugis ng takip: singsing, balikat, leeg, bola
  const outline: [number, number][] = [[1.04, -0.12], [1.2, -0.06], [1.24, 0.1], [1.24, 0.42], [1.18, 0.52], [1.02, 0.56], [0.98, 0.7], [0.82, 0.86], [0.46, 0.96], [0.34, 1.08]];
  outline.splice(0, outline.length, ...new SplineCurve(outline.map(([x, y]) => new Vector2(x, y))).getPoints(56).map((p): [number, number] => [p.x, p.y]));
  for (let i = 0; i <= 14; i++) { const a = -1.15 + (i / 14) * (Math.PI / 2 + 1.15); outline.push([Math.max(0, Math.cos(a) * 0.52), 1.52 + Math.sin(a) * 0.52]); }
  const capGeo = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), 72);
  const top = new Mesh(capGeo, chrome), bottom = new Mesh(capGeo, chrome); bottom.rotation.x = Math.PI;
  const pole = new Group(); pole.add(tube, top, bottom); scene.add(pole);

  let base = 0;
  const fit = () => {
    const w = hero.clientWidth, h = hero.clientHeight; if (!w || !h) return;
    const phone = w < 700, r = phone ? Math.min(54, w * 0.135) : Math.min(104, w * 0.078);
    gl.setPixelRatio(Math.min(devicePixelRatio, phone ? 2 : 1.75)); gl.setSize(w, h, false);
    // 1 unit = radius ng pole; buong taas ng hero ang nakikita
    const tall = h / r; cam.aspect = w / h; cam.position.z = tall / 2 / Math.tan((13 * Math.PI) / 180); cam.updateProjectionMatrix();
    const len = tall * (phone ? 0.66 : 0.6);
    tube.scale.y = len; tex.repeat.set(2, len / 2.7); top.position.y = len / 2; bottom.position.y = -len / 2;
    base = (w / 2 - (phone ? r * 0.98 : Math.max(r * 1.9, w * 0.17))) / r; pole.position.x = base;
  };
  const sizer = new ResizeObserver(fit); sizer.observe(hero); fit();

  const s = { spin: 0, boost: 0, lift: 0, lean: 0 };
  const intro = animate(s, { boost: [9, 0], lift: [2.4, 0], duration: 1900, ease: 'outExpo' });
  let lean = 0, lastY = scrollY, drag: { x: number; t: number } | null = null, flick = 0;
  const down = (e: PointerEvent) => { if (!(e.target as Element).closest('button, a')) drag = { x: e.clientX, t: e.timeStamp }; };
  const move = (e: PointerEvent) => {
    lean = (e.clientX / innerWidth - 0.5) * 0.16;
    if (!drag) return;
    const dx = e.clientX - drag.x, dt = Math.max(8, e.timeStamp - drag.t);
    s.spin += dx * 0.012; flick = Math.max(-14, Math.min(14, (dx * 0.012) / (dt / 1000))); drag = { x: e.clientX, t: e.timeStamp };
  };
  const up = () => { drag = null; };
  const scroll = () => { flick += (scrollY - lastY) * 0.03; flick = Math.max(-14, Math.min(14, flick)); lastY = scrollY; };
  hero.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('scroll', scroll, { passive: true });

  let last = 0, on = true;
  const frame = (t: number) => {
    if (!canvas.offsetParent) return; // nakatago kapag may litrato ng shop sa phone
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    flick *= Math.exp(-dt * 1.6);
    if (!drag) s.spin += (1.05 + s.boost + flick) * dt;
    s.lean += (lean - s.lean) * Math.min(1, dt * 4);
    tube.rotation.y = s.spin % TURN;
    pole.rotation.set(0.1, 0, -0.11 + s.lean); pole.position.y = s.lift + Math.sin(t / 1500) * 0.05;
    gl.render(scene, cam);
  };
  const run = () => gl.setAnimationLoop(on && !document.hidden ? frame : null);
  const seen = new IntersectionObserver(([e]) => { on = e.isIntersecting; run(); }); seen.observe(hero);
  document.addEventListener('visibilitychange', run); run();

  return () => {
    gl.setAnimationLoop(null); intro.cancel(); sizer.disconnect(); seen.disconnect(); document.removeEventListener('visibilitychange', run);
    hero.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('scroll', scroll);
    [tube.geometry, capGeo, glass, chrome, tex, env, room, pm, gl].forEach((x) => x.dispose());
  };
}
