import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const E0 = 507142, N0 = 5451578;                 // origen_utm.txt (EPSG:32720)
const $ = i => document.getElementById(i);
const r = new T.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.prepend(r.domElement);
const esc = new T.Scene(); esc.background = new T.Color(0x1d2226);
const cam = new T.PerspectiveCamera(50, 1, .1, 3000), ctl = new OrbitControls(cam, r.domElement);
ctl.zoomToCursor = true; ctl.minDistance = .5; ctl.maxDistance = 700;
const pinta = () => r.render(esc, cam); ctl.addEventListener('change', pinta);
// x = Este, y = altura, z = -Norte. La cara del acantilado mira al mar, hacia el SSE.
const C = new T.Vector3(8, 38, -31), U = new T.Vector3(.939, 0, -.344), W = new T.Vector3(.344, 0, .939);
const en = (u, y, w) => C.clone().addScaledVector(U, u).addScaledVector(W, w).setY(y);
function vista(p, t) { cam.position.copy(p); ctl.target.copy(t); ctl.update(); pinta(); }
const inicio = () => vista(en(-105, 58, 62), en(-25, 36, 0));
const frente = () => vista(en(0, 38, Math.min(330, 185 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect))), en(0, 38, 0));
function tam() { r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); pinta(); }
addEventListener('resize', tam);

let actual = null; const listos = {};
async function trae(n) {
  if (listos[n]) return listos[n];
  await new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'modelo_' + n + '.js'; s.onload = ok; s.onerror = () => mal(new Error('No se encontró modelo_' + n + '.js')); document.head.append(s); });
  const b = Uint8Array.from(atob(window.MODELO[n]), c => c.charCodeAt(0)); delete window.MODELO[n];
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer, '');
  g.scene.traverse(o => { if (o.isMesh) { const m = o.material.map; m.anisotropy = r.capabilities.getMaxAnisotropy(); o.material = new T.MeshBasicMaterial({map: m, side: T.DoubleSide}); } });
  g.scene.updateMatrixWorld(true); return listos[n] = g.scene;
}
async function muestra(n) {
  $('carga').hidden = false; $('carga').textContent = 'Cargando el modelo…'; $('detalle').disabled = true;
  try { const s = await trae(n); if (actual) esc.remove(actual); esc.add(actual = s); $('detalle').setAttribute('aria-pressed', n === 'detalle'); $('carga').hidden = true; pinta(); }
  catch (e) { $('carga').textContent = 'No se pudo cargar el modelo. ' + e.message; }
  $('detalle').disabled = false;
}

// UTM 20S -> latitud y longitud (WGS84)
function geo(E, N) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), k = .9996, ep = e2 / (1 - e2), x = E - 5e5, M = (N - 1e7) / k;
  const mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, c1 = ep * c * c, n = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = x / (n * k);
  const la = p - n * Math.tan(p) / R * (D ** 2 / 2 - (5 + 3 * t + 10 * c1 - 4 * c1 ** 2 - 9 * ep) * D ** 4 / 24);
  const lo = (D - (1 + 2 * t + c1) * D ** 3 / 6) / c; return [la * 180 / Math.PI, -63 + lo * 180 / Math.PI];
}
let mide = false, pts = []; const marcas = new T.Group(); esc.add(marcas);
const nf = (x, d) => x.toLocaleString('es-AR', {minimumFractionDigits: d, maximumFractionDigits: d});
function panel() {
  $('datos').hidden = !mide; marcas.clear();
  const punto = (p, i) => { const g = geo(p.x + E0, N0 - p.z); return `<div><b>Punto ${'AB'[i]}</b><br><span class="n">Este ${nf(p.x + E0, 2)}<br>Norte ${nf(N0 - p.z, 2)}<br>Altura ${nf(p.y, 2)} m<br>${g[0].toFixed(7)}, ${g[1].toFixed(7)}</span></div>`; };
  $('datos').innerHTML = (pts.length ? pts.map(punto).join('') : 'Hacé clic en el acantilado para ver sus coordenadas. Con un segundo clic, medís la distancia.') +
    (pts[1] ? `<div><b>Distancia: ${nf(pts[0].distanceTo(pts[1]), 2)} m</b></div>` : '') + '<small>UTM 20S y altura elipsoidal. Sin puntos de control: la posición absoluta puede estar corrida algunos metros.</small>';
  for (const p of pts) { const s = new T.Sprite(new T.SpriteMaterial({map: disco, depthTest: false, sizeAttenuation: false})); s.scale.setScalar(.022); s.position.copy(p); s.renderOrder = 9; marcas.add(s); }
  if (pts[1]) { const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: 0xffc83d, depthTest: false})); l.renderOrder = 8; marcas.add(l); }
  pinta();
}
const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.beginPath(); x.arc(32, 32, 24, 0, 7); x.fillStyle = '#ffc83d'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#1b1605'; x.stroke();
const disco = new T.CanvasTexture(cv);
let baja = null; const rc = new T.Raycaster();
r.domElement.addEventListener('pointerdown', e => { baja = e.button === 0 ? [e.clientX, e.clientY] : null; });
r.domElement.addEventListener('pointerup', e => {
  if (!mide || !actual || !baja || Math.hypot(e.clientX - baja[0], e.clientY - baja[1]) > 5) return;
  rc.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
  const h = rc.intersectObject(actual, true)[0]; if (!h) return;
  if (pts.length > 1) pts = []; pts.push(h.point.clone()); panel();
});
$('inicio').onclick = inicio; $('frente').onclick = frente;
$('medir').onclick = () => { mide = !mide; if (!mide) pts = []; $('medir').setAttribute('aria-pressed', mide); panel(); };
$('detalle').onclick = () => muestra(actual === listos.detalle ? 'liviano' : 'detalle');
window.visor = {geo, cam, E0, N0};
tam(); inicio(); muestra('liviano');
