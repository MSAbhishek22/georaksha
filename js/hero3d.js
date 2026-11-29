/* GeoRaksha — 3D geofence terrain (the stage).
 * Classic script, Three.js r160 UMD from jsDelivr (window.THREE).
 * Auto-inits on first load. Drag to rotate. One still frame under
 * prefers-reduced-motion (or the page's Animation toggle); pauses
 * off-screen. Guarded no-op if the CDN or WebGL is unavailable.
 *
 * SIGNATURE MOMENT (Design Constitution §12): the terrain answers the
 * product's real events. app.js dispatches a 'georaksha:alert' window
 * event for every alert the engine raises from the stream; when one
 * lands, the fence line flashes the event's colour and a ripple ring
 * lands on the ground at that zone. There is NO decorative pulse —
 * red fires only when an event earns it. This is a stylised picture
 * of the watch floor; the live map below runs on the labelled sample
 * stream. Engine, adapters and sample stream are untouched. */
(function () {
  'use strict';
  var canvas = document.getElementById('hero3d');
  if (!canvas || typeof THREE === 'undefined') return;
  function motionReduced() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.getAttribute('data-motion') === 'reduced';
  }
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 5.2, 6.9);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  var key = new THREE.DirectionalLight(0xffe6b0, 1.2);
  key.position.set(4, 8, 5);
  scene.add(key);

  var world = new THREE.Group();
  world.scale.set(1.55, 1, 1.55);
  scene.add(world);

  /* Extruded ground plane + grid. */
  var ground = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 0.3, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 0.9 })
  );
  ground.position.y = -0.15;
  world.add(ground);
  var grid = new THREE.GridHelper(7, 14, 0x2a4a63, 0x1d3245);
  grid.position.y = 0.01;
  world.add(grid);

  /* Gentle relief in the ground's corners only — the factor is zero
   * across the whole patrol/fence area (normalised ellipse < 2.2), so
   * posts and asset dots stay grounded; the corners rise so the slab
   * reads as terrain, not a board. */
  var reliefGeo = new THREE.PlaneGeometry(7.4, 5.2, 44, 32);
  reliefGeo.rotateX(-Math.PI / 2);
  var rp = reliefGeo.attributes.position;
  for (var vi = 0; vi < rp.count; vi++) {
    var vx = rp.getX(vi), vz = rp.getZ(vi);
    var e = (vx / 2.95) * (vx / 2.95) + (vz / 2.05) * (vz / 2.05);
    var f = Math.min(1, Math.max(0, (e - 2.2) / 0.9));
    f = f * f * (3 - 2 * f);
    rp.setY(vi, 0.22 * f * (0.6 + 0.4 * Math.sin(vx * 2.1) * Math.cos(vz * 1.7)));
  }
  reliefGeo.computeVertexNormals();
  var relief = new THREE.Mesh(
    reliefGeo,
    new THREE.MeshStandardMaterial({ color: 0x182836, roughness: 1 })
  );
  relief.position.y = 0.012;
  world.add(relief);

  /* Glowing polygon fence: translucent walls + bright top edge. */
  var fencePts = [
    [-2.6, -1.4], [-0.6, -1.9], [1.8, -1.2], [2.7, 0.4],
    [1.4, 1.7], [-1.2, 1.8], [-2.8, 0.6]
  ];
  var FENCE_AMBER = new THREE.Color(0xffc84d);
  var WALL_AMBER = 0xffb020;
  var wallMat = new THREE.MeshBasicMaterial({ color: WALL_AMBER, transparent: true, opacity: 0.16, side: THREE.DoubleSide });
  var edgeMat = new THREE.LineBasicMaterial({ color: 0xffc84d });
  var topPts = [];
  fencePts.forEach(function (p, i) {
    var q = fencePts[(i + 1) % fencePts.length];
    var wallGeo = new THREE.BufferGeometry();
    wallGeo.setFromPoints([
      new THREE.Vector3(p[0], 0, p[1]),
      new THREE.Vector3(q[0], 0, q[1]),
      new THREE.Vector3(q[0], 0.85, q[1]),
      new THREE.Vector3(p[0], 0.85, p[1])
    ]);
    wallGeo.setIndex([0, 1, 2, 0, 2, 3]);
    wallGeo.computeVertexNormals();
    world.add(new THREE.Mesh(wallGeo, wallMat));
    topPts.push(new THREE.Vector3(p[0], 0.86, p[1]));
  });
  topPts.push(topPts[0].clone());
  world.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(topPts), edgeMat
  ));
  /* Fence corner posts. */
  var postMat = new THREE.MeshBasicMaterial({ color: 0xffc84d });
  fencePts.forEach(function (p) {
    var post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8),
      postMat
    );
    post.position.set(p[0], 0.45, p[1]);
    world.add(post);
  });

  /* Moving asset dots on patrol loops. */
  var assets = [];
  var assetDefs = [
    { color: 0x7dd3fc, r: 2.6, speed: 0.35, phase: 0, y: 0.12 },
    { color: 0x86efac, r: 1.9, speed: -0.5, phase: 2.1, y: 0.12 },
    { color: 0xfbbf24, r: 3.1, speed: 0.22, phase: 4.0, y: 0.12 }
  ];
  assetDefs.forEach(function (d) {
    var dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({ color: d.color })
    );
    dot.position.y = d.y;
    world.add(dot);
    assets.push({ mesh: dot, def: d });
  });

  /* ---- Event reaction: ripple pool + fence flash + one event light ---- */
  var EVENT_COLORS = {
    EXIT: 0xff3b30, SILENCE: 0xff3b30,
    ENTER: 0x3ddc97, RECOVERED: 0x3ddc97
  };
  /* Where each zone sits on the stylised ground. 'yard' is the fenced
   * polygon itself (its centroid); 'depot' is the north-east corner the
   * sample stream's traffic circles; a user-drawn zone lands on the
   * fence vertex its id hashes to. Asset-level events (no zone) land
   * on the depot corner for silence, the yard otherwise. */
  var ZONE_SPOTS = { yard: [-0.2, 0.0], depot: [2.7, 0.4] };
  function spotFor(detail) {
    if (detail.zoneId && ZONE_SPOTS[detail.zoneId]) return ZONE_SPOTS[detail.zoneId];
    if (detail.zoneId) {
      var h = 0;
      for (var i = 0; i < detail.zoneId.length; i++) h = (h * 31 + detail.zoneId.charCodeAt(i)) >>> 0;
      return fencePts[h % fencePts.length];
    }
    return detail.type === 'SILENCE' ? ZONE_SPOTS.depot : ZONE_SPOTS.yard;
  }

  var ripples = [];
  for (var ri = 0; ri < 3; ri++) {
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 40),
      new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.visible = false;
    world.add(ring);
    ripples.push({ mesh: ring, start: -1 });
  }
  var rippleSeq = 0;
  var eventLight = new THREE.PointLight(0xff3b30, 0, 7);
  eventLight.position.y = 0.7;
  world.add(eventLight);

  /* Fence flash state: { color: THREE.Color, until: seconds } */
  var flash = null;
  var FLASH_SECONDS = 1.5;

  function reactToAlert(detail) {
    if (!detail || !EVENT_COLORS.hasOwnProperty(detail.type)) return;
    var color = new THREE.Color(EVENT_COLORS[detail.type]);
    var spot = spotFor(detail);
    var now = clock.getElapsedTime();
    flash = { color: color, hex: EVENT_COLORS[detail.type], until: now + FLASH_SECONDS };
    eventLight.color.copy(color);
    eventLight.position.x = spot[0];
    eventLight.position.z = spot[1];
    if (motionReduced()) {
      /* Motion off: the reaction becomes a steady state — the fence
       * holds the event colour and a still ring marks the ground —
       * until the next event replaces it. Nothing animates. */
      edgeMat.color.copy(color);
      postMat.color.copy(color);
      var r0 = ripples[0];
      r0.mesh.material.color.copy(color);
      r0.mesh.position.x = spot[0];
      r0.mesh.position.z = spot[1];
      r0.mesh.scale.set(2.2, 2.2, 1);
      r0.mesh.material.opacity = 0.75;
      r0.mesh.visible = true;
      eventLight.intensity = 5;
      frame();
      return;
    }
    var r = ripples[rippleSeq % ripples.length];
    rippleSeq += 1;
    r.mesh.material.color.copy(color);
    r.mesh.position.x = spot[0];
    r.mesh.position.z = spot[1];
    r.start = now;
    r.mesh.visible = true;
    kick();
  }
  window.addEventListener('georaksha:alert', function (ev) { reactToAlert(ev.detail); });
  /* Test/debug hook: lets the interaction test prove the reaction fired. */
  window.__georakshaAlertHook = reactToAlert;

  var rotY = 0, targetRotY = 0, dragging = false, lastX = 0;
  canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    targetRotY += (e.clientX - lastX) * 0.008;
    lastX = e.clientX;
  });
  function endDrag() { dragging = false; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* Buffer is sized from the CANVAS element itself (clientWidth/Height),
   * never from a wrapper — a wrapper-sized buffer squashes the scene. */
  function resize() {
    var w = canvas.clientWidth || 800, h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  resize();

  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }, { threshold: 0.02 }).observe(canvas);
  }

  var clock = new THREE.Clock();
  var raf = null;
  var wasReduced = motionReduced();
  function frame() {
    raf = null;
    var t = clock.getElapsedTime();
    if (!dragging) targetRotY += 0.0016;
    rotY += (targetRotY - rotY) * 0.08;
    world.rotation.y = rotY;
    assets.forEach(function (a) {
      var ang = a.def.phase + t * a.def.speed;
      a.mesh.position.x = Math.cos(ang) * a.def.r * 0.9;
      a.mesh.position.z = Math.sin(ang) * a.def.r * 0.62;
    });
    /* Ripples: each expands and fades over 1.5 s from its event. */
    ripples.forEach(function (r) {
      if (r.start < 0) return;
      var cyc = (t - r.start) / 1.5;
      if (cyc >= 1) { r.start = -1; r.mesh.visible = false; return; }
      var s = 1 + cyc * 4;
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = 0.9 * (1 - cyc);
    });
    /* Fence flash: hold the event colour, then settle back to amber. */
    if (!motionReduced()) {
      if (flash && t < flash.until) {
        var k = 1 - (flash.until - t) / FLASH_SECONDS; /* 0 -> 1 */
        edgeMat.color.copy(flash.color);
        postMat.color.copy(flash.color);
        wallMat.color.setHex(flash.hex);
        wallMat.opacity = 0.16 + 0.2 * Math.sin(k * Math.PI);
        eventLight.intensity = 9 * Math.sin(k * Math.PI);
      } else {
        flash = null;
        edgeMat.color.copy(FENCE_AMBER);
        postMat.color.copy(FENCE_AMBER);
        wallMat.color.setHex(WALL_AMBER);
        wallMat.opacity = 0.16;
        eventLight.intensity = 0;
      }
    }
    renderer.render(scene, camera);
    if (!motionReduced() && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (raf === null) { clock.getDelta(); raf = requestAnimationFrame(frame); } }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
  /* The page's motion toggle flips data-motion; re-check it. */
  var motionBtn = document.getElementById('motionBtn');
  if (motionBtn) motionBtn.addEventListener('click', function () {
    setTimeout(function () {
      if (motionReduced()) { if (raf !== null) { cancelAnimationFrame(raf); raf = null; } frame(); }
      else kick();
    }, 60);
  });
  if (wasReduced) { frame(); } else { kick(); }
  window.__georaksha3DReady = true;
})();
