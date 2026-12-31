import {
  ACESFilmicToneMapping, AmbientLight, BufferGeometry, DirectionalLight,
  Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial,
  PerspectiveCamera, PMREMGenerator, Scene, SphereGeometry, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const turn = Math.PI * 2;

// Sweep a rounded, tapered cross section over a curved radial path.
function sweptBand({ start, sweep, radius, rise, height, bank, width, depth, segments = 100 }) {
  const sides = 12;
  const positions = [];
  const indices = [];
  for (let step = 0; step <= segments; step++) {
    const t = step / segments;
    const angle = start + t * sweep;
    const arc = Math.sin(t * Math.PI);
    const lift = height + rise * arc ** 1.3;
    const twist = bank + .45 * Math.sin(t * turn);
    const taper = Math.max(.002, Math.min(1, t * 13, (1 - t) * 13)) ** .65;
    const radial = radius + .14 * Math.cos(t * Math.PI);
    for (let side = 0; side < sides; side++) {
      const phase = side * turn / sides;
      const u = Math.cos(phase);
      const v = Math.sin(phase);
      const wide = Math.sign(u) * Math.abs(u) ** .60 * width * taper;
      const thin = Math.sign(v) * Math.abs(v) ** .60 * depth * taper;
      const offset = wide * Math.cos(twist) - thin * Math.sin(twist);
      const y = wide * Math.sin(twist) + thin * Math.cos(twist);
      positions.push((radial + offset) * Math.cos(angle), lift + y, (radial + offset) * Math.sin(angle));
      if (step < segments) {
        const a = step * sides + side;
        const b = step * sides + (side + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function growthSculpture() {
  const sculpture = new Group();
  const gold = new MeshStandardMaterial({ color: 0xd3aa56, metalness: .83, roughness: .33 });
  const navy = new MeshStandardMaterial({ color: 0x244a70, metalness: .77, roughness: .28 });
  const green = new MeshStandardMaterial({ color: 0x62d3ad, emissive: 0x127a60, emissiveIntensity: .45, metalness: .48, roughness: .27 });
  const coreMaterial = new MeshStandardMaterial({
    color: 0xe9b754, metalness: .66, roughness: .32, emissive: 0xb36f18, emissiveIntensity: .29,
  });
  const core = new Mesh(new SphereGeometry(.43, 40, 24), coreMaterial);
  core.position.y = .25;
  sculpture.add(core);

  for (const start of [.12, Math.PI + .12]) {
    const ribbons = [
      { start, sweep: 2.82, radius: 1.91, rise: .98, height: -.44, bank: 1.12, width: .24, depth: .043, material: navy },
      { start: start + .05, sweep: 2.76, radius: 1.97, rise: .98, height: -.25, bank: 1.12, width: .026, depth: .019, material: gold },
      { start: start + .53, sweep: 2.75, radius: 1.29, rise: .49, height: -.45, bank: .48, width: .21, depth: .046, material: gold },
      { start: start + .74, sweep: 2.92, radius: .88, rise: .31, height: -.28, bank: .67, width: .079, depth: .03, material: navy },
      { start: start + .96, sweep: 1.16, radius: .75, rise: .25, height: -.23, bank: .54, width: .018, depth: .014, material: green, segments: 36 },
      { start: start - .41, sweep: 2.64, radius: 2.31, rise: .11, height: -.55, bank: .18, width: .042, depth: .017, material: gold, segments: 64 },
    ];
    for (const path of ribbons) sculpture.add(new Mesh(sweptBand(path), path.material));
  }
  return { sculpture, core, gold, navy, green, coreMaterial };
}

export function mountGrowthCore(host, reduced) {
  if (reduced.matches) return;
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  const scene = new Scene();
  const camera = new PerspectiveCamera(37, 1, .1, 25);
  renderer.toneMapping = ACESFilmicToneMapping;
  const environment = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  let reflections;
  try {
    reflections = pmrem.fromScene(environment, .06, .1, 40, { size: 128 });
  } catch (error) {
    renderer.dispose();
    throw error;
  } finally {
    environment.dispose();
    pmrem.dispose();
  }
  scene.environment = reflections.texture;

  const { sculpture, core, gold, navy, green, coreMaterial } = growthSculpture();
  scene.add(sculpture);
  const ambient = new AmbientLight(0xffefd8);
  const key = new DirectionalLight(0xffead2, 2.0);
  const fill = new DirectionalLight(0xc9dfff, .8);
  const rim = new DirectionalLight(0xffd189, 2.4);
  key.position.set(-4, 7, 4);
  fill.position.set(4, 2, 2);
  rim.position.set(-1, 3, -5);
  scene.add(ambient, key, fill, rim);
  host.append(canvas);

  let visible = false;
  let frame = 0;
  let elapsed = 0;
  camera.position.set(0, 3.8, 6.25);
  let last = 0;
  let x = 0;
  let y = 0;

  function draw(time) {
    frame = 0;
    if (!visible || document.hidden) return;
    const delta = Math.min(.06, (time - (last || time)) / 1000);
    last = time;
    elapsed += delta;
    if (reduced.matches) {
      sculpture.rotation.set(.02, -.32, -.07);
      sculpture.position.y = 0;
      core.position.y = .25;
      camera.position.set(0, 3.8, 6.25);
    } else {
      sculpture.rotation.x = MathUtils.damp(sculpture.rotation.x, .02 + y * .11, 3.1, delta);
      sculpture.rotation.y = MathUtils.damp(sculpture.rotation.y, -.32 + x * .19 + Math.sin(elapsed * .35) * .13, 3.1, delta);
      sculpture.rotation.z = -.07;
      sculpture.position.y = Math.sin(elapsed * .72) * .065;
      core.position.y = .25 + Math.sin(elapsed * .72 + .45) * .035;
      camera.position.x = MathUtils.damp(camera.position.x, x * .15, 2.8, delta);
      camera.position.y = MathUtils.damp(camera.position.y, 3.8 - y * .14, 2.8, delta);
    }
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    host.dataset.rendered = '';
    if (!reduced.matches) schedule();
  }

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function updateVisibility() {
    if (visible && !document.hidden) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
  }
  function setTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    gold.color.set(dark ? 0xd7a953 : 0xc49a4e);
    navy.color.set(dark ? 0x345c80 : 0x143654);
    green.emissiveIntensity = dark ? .67 : .25;
    coreMaterial.emissiveIntensity = dark ? .41 : .24;
    ambient.intensity = dark ? .38 : .64;
    scene.environmentIntensity = dark ? .72 : .96;
    renderer.toneMappingExposure = dark ? 1.07 : .99;
    schedule();
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateVisibility();
  });
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 450 ? 1.15 : 1.5));
    renderer.setSize(width, height, false);
    schedule();
  });
  const theme = new MutationObserver(setTheme);
  const geometries = new Set();
  const materials = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) materials.add(object.material);
  });

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  function dispose() {
    listeners.abort();
    cancelAnimationFrame(frame);
    visibility.disconnect();
    resize.disconnect();
    theme.disconnect();
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    reflections.dispose();
    renderer.dispose();
    canvas.remove();
    delete host.dataset.rendered;
  }
  host.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    const rect = host.getBoundingClientRect();
    x = 2 * (event.clientX - rect.left) / rect.width - 1;
    y = 2 * (event.clientY - rect.top) / rect.height - 1;
  }, options);
  host.addEventListener('pointerleave', () => { x = 0; y = 0; }, options);
  document.addEventListener('visibilitychange', updateVisibility, options);
  reduced.addEventListener('change', schedule, options);
  canvas.addEventListener('webglcontextlost', dispose, options);
  window.addEventListener('pagehide', event => {
    if (!event.persisted) dispose();
  }, options);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  setTheme();
  visibility.observe(host);
  resize.observe(host);
}
