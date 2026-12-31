// Procedural PBR texture sets (Albedo + Bump/Height + Roughness calibration)
export function createTextures(THREE) {
  function makeCanvas(size = 256) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return [c, c.getContext('2d')];
  }

  function configure(tex, rx, ry, isColor = true) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  }

  // Deterministic pseudo-random for rich, repeatable masonry
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // -------- 1. CS2 Sun-bleached Moroccan Plaster Wall --------
  const [wc, wctx] = makeCanvas(256);
  const [wb, wbctx] = makeCanvas(256);
  const wGrad = wctx.createLinearGradient(0, 0, 0, 256);
  wGrad.addColorStop(0.0, '#efe0c2');
  wGrad.addColorStop(0.66, '#dcc194');
  wGrad.addColorStop(0.68, '#b59262');
  wGrad.addColorStop(1.0, '#8f6e44');
  wctx.fillStyle = wGrad;
  wctx.fillRect(0, 0, 256, 256);

  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 256, 256);

  // Masonry joints
  wctx.strokeStyle = 'rgba(92, 66, 36, 0.28)';
  wbctx.strokeStyle = '#383838';
  wctx.lineWidth = 2;
  wbctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    wctx.beginPath(); wctx.moveTo(0, y); wctx.lineTo(256, y); wctx.stroke();
    wbctx.beginPath(); wbctx.moveTo(0, y); wbctx.lineTo(256, y); wbctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 256; x += 64) {
      wctx.beginPath(); wctx.moveTo(x, y); wctx.lineTo(x, y + 32); wctx.stroke();
      wbctx.beginPath(); wbctx.moveTo(x, y); wbctx.lineTo(x, y + 32); wbctx.stroke();
    }
  }
  // Top sandstone cornice
  wctx.fillStyle = '#cbb082';
  wctx.fillRect(0, 0, 256, 14);
  wctx.fillStyle = '#7c5d37';
  wctx.fillRect(0, 14, 256, 4);
  wbctx.fillStyle = '#d4d4d4';
  wbctx.fillRect(0, 0, 256, 14);
  wbctx.fillStyle = '#202020';
  wbctx.fillRect(0, 14, 256, 4);

  // Plaster grain & bottom grime
  for (let i = 0; i < 3200; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const a = y > 170 ? 0.16 : 0.055;
    wctx.fillStyle = rnd() > 0.5 ? `rgba(70,48,22,${a})` : `rgba(255,248,230,${a})`;
    wctx.fillRect(x, y, 2, 2);
    const bv = rnd() > 0.5 ? 168 : 92;
    wbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    wbctx.fillRect(x, y, 2, 2);
  }

  // -------- 2. CS2 Dusty Cobble / Sand Ground --------
  const [gc, gctx] = makeCanvas(256);
  const [gb, gbctx] = makeCanvas(256);
  gctx.fillStyle = '#d8be90';
  gctx.fillRect(0, 0, 256, 256);
  gbctx.fillStyle = '#606060';
  gbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 256; x += 32) {
      const s = Math.floor(rnd() * 18) - 9;
      gctx.fillStyle = `rgb(${215 + s}, ${188 + s}, ${142 + s})`;
      gctx.fillRect(x + off + 1, y + 1, 30, 30);
      const bv = 135 + Math.floor(rnd() * 35);
      gbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      gbctx.fillRect(x + off + 2, y + 2, 28, 28);
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    gctx.fillStyle = rnd() > 0.5 ? 'rgba(92,68,36,0.09)' : 'rgba(255,248,228,0.1)';
    gctx.fillRect(x, y, 2, 2);
  }

  // -------- 3. Concrete Raised Plat / Catwalk Tile --------
  const [pc, pctx] = makeCanvas(256);
  const [pb, pbctx] = makeCanvas(256);
  pctx.fillStyle = '#c2ae8b';
  pctx.fillRect(0, 0, 256, 256);
  pbctx.fillStyle = '#b0b0b0';
  pbctx.fillRect(0, 0, 256, 256);
  pctx.strokeStyle = 'rgba(65,52,35,0.42)';
  pbctx.strokeStyle = '#303030';
  pctx.lineWidth = 3;
  pbctx.lineWidth = 4;
  for (let i = 0; i < 256; i += 64) {
    pctx.strokeRect(i, 0, 64, 256);
    pctx.strokeRect(0, i, 256, 64);
    pbctx.strokeRect(i, 0, 64, 256);
    pbctx.strokeRect(0, i, 256, 64);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    pctx.fillStyle = rnd() > 0.5 ? 'rgba(55,44,28,0.1)' : 'rgba(255,248,232,0.08)';
    pctx.fillRect(x, y, 2, 2);
  }

  // -------- 4. Dark Tunnels Masonry Stone --------
  const [tc, tctx] = makeCanvas(256);
  const [tb, tbctx] = makeCanvas(256);
  tctx.fillStyle = '#73604a';
  tctx.fillRect(0, 0, 256, 256);
  tbctx.fillStyle = '#505050';
  tbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 256; x += 48) {
      const s = Math.floor(rnd() * 18) - 9;
      tctx.fillStyle = `rgb(${118 + s}, ${99 + s}, ${76 + s})`;
      tctx.fillRect(x + off + 1, y + 1, 46, 30);
      const bv = 130 + Math.floor(rnd() * 40);
      tbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      tbctx.fillRect(x + off + 2, y + 2, 44, 28);
    }
  }

  // -------- 5. Military Wooden Supply Crate --------
  const [cc, cctx] = makeCanvas(256);
  const [cb, cbctx] = makeCanvas(256);
  cctx.fillStyle = '#9b6c39';
  cctx.fillRect(0, 0, 256, 256);
  cbctx.fillStyle = '#989898';
  cbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    cctx.fillStyle = y % 64 === 0 ? '#a97942' : '#8a5f31';
    cctx.fillRect(0, y, 256, 30);
    cctx.fillStyle = '#4a2e14';
    cctx.fillRect(0, y + 30, 256, 2);
    cbctx.fillStyle = '#303030';
    cbctx.fillRect(0, y + 30, 256, 2);
  }
  cctx.strokeStyle = '#633c18';
  cbctx.strokeStyle = '#e8e8e8';
  cctx.lineWidth = 18;
  cbctx.lineWidth = 18;
  cctx.strokeRect(9, 9, 238, 238);
  cbctx.strokeRect(9, 9, 238, 238);
  cctx.beginPath();
  cctx.moveTo(16, 16); cctx.lineTo(240, 240);
  cctx.moveTo(240, 16); cctx.lineTo(16, 240);
  cctx.stroke();
  cbctx.beginPath();
  cbctx.moveTo(16, 16); cbctx.lineTo(240, 240);
  cbctx.moveTo(240, 16); cbctx.lineTo(16, 240);
  cbctx.stroke();
  cctx.fillStyle = '#251e16';
  for (const [nx, ny] of [[22,22],[234,22],[22,234],[234,234]]) {
    cctx.fillRect(nx - 4, ny - 4, 8, 8);
  }

  // -------- 6. CS2 Steel Double Doors --------
  const [dc, dctx] = makeCanvas(256);
  const [db, dbctx] = makeCanvas(256);
  dctx.fillStyle = '#3d5852';
  dctx.fillRect(0, 0, 256, 256);
  dbctx.fillStyle = '#a0a0a0';
  dbctx.fillRect(0, 0, 256, 256);
  dctx.strokeStyle = '#1f2e2b';
  dbctx.strokeStyle = '#e0e0e0';
  dctx.lineWidth = 12;
  dbctx.lineWidth = 12;
  dctx.strokeRect(6, 6, 244, 244);
  dbctx.strokeRect(6, 6, 244, 244);
  dctx.fillStyle = '#2e433f';
  dbctx.fillStyle = '#606060';
  dctx.fillRect(28, 28, 200, 90);
  dctx.fillRect(28, 138, 200, 90);
  dbctx.fillRect(28, 28, 200, 90);
  dbctx.fillRect(28, 138, 200, 90);
  for (let i = 0; i < 900; i++) {
    dctx.fillStyle = rnd() > 0.5 ? 'rgba(20,30,28,0.14)' : 'rgba(130,175,160,0.08)';
    dctx.fillRect(rnd() * 256, rnd() * 256, 3, 2);
  }

  // -------- 7. Outer Sunlit City Cliff Wall --------
  const [bc, bctx] = makeCanvas(256);
  const bGrad = bctx.createLinearGradient(0, 0, 0, 256);
  bGrad.addColorStop(0, '#f2e4c7');
  bGrad.addColorStop(0.74, '#cfb283');
  bGrad.addColorStop(1, '#9d7c4e');
  bctx.fillStyle = bGrad;
  bctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#b19162';
  bctx.fillRect(0, 0, 256, 16);

  // -------- 8. Site A / B Spray-Painted Decals --------
  function makeSiteMarker(letter, color) {
    const [sc, sctx] = makeCanvas(256);
    sctx.clearRect(0, 0, 256, 256);
    sctx.strokeStyle = color;
    sctx.lineWidth = 18;
    sctx.beginPath();
    sctx.arc(128, 128, 102, 0, Math.PI * 2);
    sctx.stroke();
    sctx.fillStyle = color;
    sctx.font = 'bold 152px Arial, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(letter, 128, 136);
    return configure(new THREE.CanvasTexture(sc), 1, 1, true);
  }

  // Shared PBR material factory helpers
  function pbr(colorCanvas, bumpCanvas, rx, ry, roughness, metalness = 0.0, bumpScale = 0.08) {
    return new THREE.MeshStandardMaterial({
      map: configure(new THREE.CanvasTexture(colorCanvas), rx, ry, true),
      bumpMap: bumpCanvas ? configure(new THREE.CanvasTexture(bumpCanvas), rx, ry, false) : null,
      bumpScale,
      roughness,
      metalness,
      envMapIntensity: metalness > 0.3 ? 1.15 : 0.48
    });
  }

  return {
    wallMat: () => pbr(wc, wb, 2, 1, 0.88, 0.02, 0.09),
    groundMat: (rx = 24, ry = 24) => pbr(gc, gb, rx, ry, 0.92, 0.0, 0.06),
    platMat: (rx = 2, ry = 2) => pbr(pc, pb, rx, ry, 0.82, 0.04, 0.07),
    tunnelMat: (rx = 2, ry = 1) => pbr(tc, tb, rx, ry, 0.94, 0.0, 0.12),
    roofMat: (rx = 3, ry = 3) => pbr(tc, tb, rx, ry, 0.95, 0.0, 0.1),
    crateMat: () => pbr(cc, cb, 1, 1, 0.78, 0.02, 0.1),
    doorMat: () => pbr(dc, db, 1, 1, 0.48, 0.58, 0.08),
    borderMat: () => pbr(bc, wb, 12, 1, 0.9, 0.0, 0.06),
    siteA: makeSiteMarker('A', '#d93829'),
    siteB: makeSiteMarker('B', '#d93829')
  };
}
