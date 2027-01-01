// Procedural PBR texture sets (512px Albedo + Bump/Height + Roughness calibration)
export function createTextures(THREE) {
  function makeCanvas(size = 512) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return [c, c.getContext('2d')];
  }

  function configure(tex, rx, ry, isColor = true) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return tex;
  }

  // Deterministic pseudo-random for rich, repeatable masonry
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function addGrain(ctx, size, count, darkAlpha = 0.08, lightAlpha = 0.08, w = 2, h = 2) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      ctx.fillStyle = rnd() > 0.5
        ? `rgba(55, 38, 18, ${darkAlpha * (0.4 + rnd() * 0.8)})`
        : `rgba(255, 246, 224, ${lightAlpha * (0.4 + rnd() * 0.8)})`;
      ctx.fillRect(x, y, w, h);
    }
  }

  // -------- 1. CS2 Sun-bleached Moroccan Plaster Wall --------
  const [wc, wctx] = makeCanvas(512);
  const [wb, wbctx] = makeCanvas(512);
  const [wr, wrctx] = makeCanvas(512);
  const wGrad = wctx.createLinearGradient(0, 0, 0, 512);
  wGrad.addColorStop(0.0, '#f0e0c0');
  wGrad.addColorStop(0.58, '#dec396');
  wGrad.addColorStop(0.64, '#c4a06d');
  wGrad.addColorStop(0.68, '#b28c5a');
  wGrad.addColorStop(1.0, '#85653d');
  wctx.fillStyle = wGrad;
  wctx.fillRect(0, 0, 512, 512);

  wbctx.fillStyle = '#848484';
  wbctx.fillRect(0, 0, 512, 512);
  wrctx.fillStyle = '#dcdcdc';
  wrctx.fillRect(0, 0, 512, 512);

  // Subtle stucco patches
  for (let i = 0; i < 42; i++) {
    const px = rnd() * 512, py = 40 + rnd() * 320;
    const rad = 22 + rnd() * 48;
    const pg = wctx.createRadialGradient(px, py, 2, px, py, rad);
    const warm = rnd() > 0.5;
    pg.addColorStop(0, warm ? 'rgba(248,236,208,0.16)' : 'rgba(130,96,56,0.12)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    wctx.fillStyle = pg;
    wctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Lower stone ashlar courses (skirt along bottom third)
  for (let y = 320; y < 512; y += 32) {
    const off = ((y - 320) / 32) % 2 === 0 ? 0 : 42;
    for (let x = -42; x < 512; x += 84) {
      const s = Math.floor(rnd() * 20) - 10;
      wctx.fillStyle = `rgb(${164 + s}, ${130 + s}, ${86 + s})`;
      wctx.fillRect(x + off + 2, y + 2, 80, 28);
      const bv = 135 + Math.floor(rnd() * 35);
      wbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      wbctx.fillRect(x + off + 2, y + 2, 80, 28);
    }
  }

  // Subtle upper masonry joints showing through worn plaster
  wctx.strokeStyle = 'rgba(92, 66, 36, 0.2)';
  wbctx.strokeStyle = '#383838';
  wctx.lineWidth = 2;
  wbctx.lineWidth = 3;
  for (let y = 48; y < 320; y += 48) {
    wctx.beginPath(); wctx.moveTo(0, y); wctx.lineTo(512, y); wctx.stroke();
    wbctx.beginPath(); wbctx.moveTo(0, y); wbctx.lineTo(512, y); wbctx.stroke();
    const off = ((y / 48) % 2 === 0) ? 0 : 48;
    for (let x = off; x < 512; x += 96) {
      wctx.beginPath(); wctx.moveTo(x, y); wctx.lineTo(x, y + 48); wctx.stroke();
      wbctx.beginPath(); wbctx.moveTo(x, y); wbctx.lineTo(x, y + 48); wbctx.stroke();
    }
  }

  // Ornate top sandstone cornice & ledge shadow
  wctx.fillStyle = '#c8aa7a';
  wctx.fillRect(0, 0, 512, 22);
  wctx.fillStyle = '#efe0c2';
  wctx.fillRect(0, 4, 512, 6);
  wctx.fillStyle = '#73532e';
  wctx.fillRect(0, 22, 512, 8);
  wctx.fillStyle = 'rgba(42,26,10,0.22)';
  wctx.fillRect(0, 30, 512, 16);
  wbctx.fillStyle = '#e0e0e0';
  wbctx.fillRect(0, 0, 512, 22);
  wbctx.fillStyle = '#202020';
  wbctx.fillRect(0, 22, 512, 8);

  // Subtle horizontal belt molding separating plaster & lower stone skirt
  wctx.fillStyle = '#d3b685';
  wctx.fillRect(0, 312, 512, 10);
  wctx.fillStyle = '#6c4f2b';
  wctx.fillRect(0, 322, 512, 4);
  wbctx.fillStyle = '#d8d8d8';
  wbctx.fillRect(0, 312, 512, 10);

  // Vertical rain/dust streaks from cornice
  for (let i = 0; i < 22; i++) {
    const sx = rnd() * 512;
    const sh = 40 + rnd() * 140;
    const sg = wctx.createLinearGradient(0, 30, 0, 30 + sh);
    sg.addColorStop(0, 'rgba(72, 50, 24, 0.22)');
    sg.addColorStop(1, 'rgba(72, 50, 24, 0)');
    wctx.fillStyle = sg;
    wctx.fillRect(sx, 30, 4 + rnd() * 10, sh);
  }

  // Fine plaster cracks
  wctx.strokeStyle = 'rgba(65, 45, 22, 0.35)';
  wctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    let cx = rnd() * 512, cy = 80 + rnd() * 200;
    wctx.beginPath();
    wctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rnd() - 0.5) * 26;
      cy += 10 + rnd() * 18;
      wctx.lineTo(cx, cy);
    }
    wctx.stroke();
  }

  addGrain(wctx, 512, 6500, 0.08, 0.06, 2, 2);
  addGrain(wbctx, 512, 4500, 0.14, 0.12, 2, 2);

  // Wall Top Cap (flat dusty sandstone coping stone, never stretched cornice)
  const [wtc, wtctx] = makeCanvas(256);
  const [wtb, wtbctx] = makeCanvas(256);
  wtctx.fillStyle = '#c4a879';
  wtctx.fillRect(0, 0, 256, 256);
  wtbctx.fillStyle = '#909090';
  wtbctx.fillRect(0, 0, 256, 256);
  wtctx.strokeStyle = 'rgba(75, 55, 30, 0.35)';
  wtctx.lineWidth = 4;
  wtbctx.strokeStyle = '#383838';
  wtbctx.lineWidth = 5;
  for (let i = 0; i < 256; i += 64) {
    wtctx.strokeRect(i, 0, 64, 256);
    wtctx.strokeRect(0, i, 256, 64);
    wtbctx.strokeRect(i, 0, 64, 256);
    wtbctx.strokeRect(0, i, 256, 64);
  }
  wtctx.strokeStyle = '#947448';
  wtctx.lineWidth = 14;
  wtctx.strokeRect(7, 7, 242, 242);
  addGrain(wtctx, 256, 1800, 0.1, 0.08, 2, 2);

  // -------- 2. CS2 Dusty Sandstone Cobble Ground (Lower Level) --------
  const [gc, gctx] = makeCanvas(512);
  const [gb, gbctx] = makeCanvas(512);
  gctx.fillStyle = '#d6bc8c';
  gctx.fillRect(0, 0, 512, 512);
  gbctx.fillStyle = '#484848';
  gbctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const off = (y / 64) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 512; x += 64) {
      const s = Math.floor(rnd() * 22) - 11;
      const w = rnd() > 0.72 ? 60 : 58;
      gctx.fillStyle = `rgb(${212 + s}, ${184 + s}, ${138 + s})`;
      gctx.fillRect(x + off + 3, y + 3, w, 58);
      // Slight bevel highlight on top-left of paving slab
      gctx.fillStyle = 'rgba(255,248,228,0.18)';
      gctx.fillRect(x + off + 3, y + 3, w, 3);
      gctx.fillRect(x + off + 3, y + 3, 3, 58);
      const bv = 140 + Math.floor(rnd() * 45);
      gbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      gbctx.fillRect(x + off + 4, y + 4, w - 2, 56);
    }
  }
  // Drifting sand dust patches
  for (let i = 0; i < 20; i++) {
    const sx = rnd() * 512, sy = rnd() * 512, sr = 36 + rnd() * 64;
    const sg = gctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
    sg.addColorStop(0, 'rgba(232, 208, 162, 0.28)');
    sg.addColorStop(1, 'rgba(232, 208, 162, 0)');
    gctx.fillStyle = sg;
    gctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  addGrain(gctx, 512, 7200, 0.09, 0.1, 2, 2);

  // -------- 3. Upper Deck Cool-Warm Travertine Concrete Tile --------
  const [pc, pctx] = makeCanvas(512);
  const [pb, pbctx] = makeCanvas(512);
  pctx.fillStyle = '#aeb4ba';
  pctx.fillRect(0, 0, 512, 512);
  pbctx.fillStyle = '#555555';
  pbctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const s = Math.floor(rnd() * 14) - 7;
      pctx.fillStyle = `rgb(${182 + s}, ${182 + s}, ${178 + s})`;
      pctx.fillRect(x + 3, y + 3, 122, 122);
      pctx.fillStyle = 'rgba(255,255,250,0.16)';
      pctx.fillRect(x + 3, y + 3, 122, 3);
      pctx.fillRect(x + 3, y + 3, 3, 122);
      const bv = 152 + Math.floor(rnd() * 24);
      pbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      pbctx.fillRect(x + 4, y + 4, 120, 120);
      // Warm desert dust tucked into tile corners
      pctx.fillStyle = 'rgba(186, 152, 102, 0.14)';
      pctx.fillRect(x + 3, y + 3, 18, 122);
    }
  }
  pctx.strokeStyle = 'rgba(55, 52, 48, 0.48)';
  pctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 128) {
    pctx.beginPath(); pctx.moveTo(i, 0); pctx.lineTo(i, 512); pctx.stroke();
    pctx.beginPath(); pctx.moveTo(0, i); pctx.lineTo(512, i); pctx.stroke();
  }
  addGrain(pctx, 512, 5000, 0.08, 0.06, 2, 2);

  // Upper Deck Side Face (architectural concrete fascia band + stone ribs)
  const [psc, psctx] = makeCanvas(256);
  const [psb, psbctx] = makeCanvas(256);
  const psGrad = psctx.createLinearGradient(0, 0, 0, 256);
  psGrad.addColorStop(0, '#c6c4bc');
  psGrad.addColorStop(0.16, '#9a968e');
  psGrad.addColorStop(0.84, '#7d7870');
  psGrad.addColorStop(1, '#58524a');
  psctx.fillStyle = psGrad;
  psctx.fillRect(0, 0, 256, 256);
  psbctx.fillStyle = '#909090';
  psbctx.fillRect(0, 0, 256, 256);
  // Top lip overhang shadow
  psctx.fillStyle = '#3d3934';
  psctx.fillRect(0, 26, 256, 8);
  psbctx.fillStyle = '#252525';
  psbctx.fillRect(0, 26, 256, 8);
  for (let x = 0; x < 256; x += 64) {
    psctx.fillStyle = 'rgba(42,38,34,0.3)';
    psctx.fillRect(x, 34, 4, 222);
    psbctx.fillStyle = '#3c3c3c';
    psbctx.fillRect(x, 34, 4, 222);
  }
  addGrain(psctx, 256, 1800, 0.1, 0.07, 2, 2);

  // -------- 4. Dark Tunnels Masonry Stone (Bridge Underside) --------
  const [tc, tctx] = makeCanvas(512);
  const [tb, tbctx] = makeCanvas(512);
  tctx.fillStyle = '#5c4c3a';
  tctx.fillRect(0, 0, 512, 512);
  tbctx.fillStyle = '#404040';
  tbctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const off = (y / 64) % 2 === 0 ? 0 : 48;
    for (let x = -48; x < 512; x += 96) {
      const s = Math.floor(rnd() * 20) - 10;
      tctx.fillStyle = `rgb(${108 + s}, ${90 + s}, ${68 + s})`;
      tctx.fillRect(x + off + 3, y + 3, 90, 58);
      const bv = 128 + Math.floor(rnd() * 48);
      tbctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      tbctx.fillRect(x + off + 4, y + 4, 88, 56);
    }
  }
  addGrain(tctx, 512, 4200, 0.14, 0.06, 2, 2);

  // -------- 4b. Overpass Bridge Top Deck (Weathered Asphalt + Orange/Yellow Edges) --------
  const [brc, brctx] = makeCanvas(512);
  const [brb, brbctx] = makeCanvas(512);
  brctx.fillStyle = '#595b5e';
  brctx.fillRect(0, 0, 512, 512);
  brbctx.fillStyle = '#888888';
  brbctx.fillRect(0, 0, 512, 512);
  addGrain(brctx, 512, 9000, 0.14, 0.1, 2, 2);
  addGrain(brbctx, 512, 6000, 0.18, 0.18, 2, 2);
  // Subtle concrete bridge edge lines
  brctx.fillStyle = '#e0a92d';
  brctx.fillRect(0, 48, 512, 14);
  brctx.fillRect(0, 450, 512, 14);
  // Worn dashed centerline
  brctx.fillStyle = 'rgba(240, 232, 210, 0.45)';
  for (let x = 20; x < 512; x += 96) {
    brctx.fillRect(x, 248, 54, 16);
  }

  // -------- 4c. Bridge Parapet Concrete w/ Subtle Hazard Trim --------
  const [prc, prctx] = makeCanvas(256);
  prctx.fillStyle = '#8f887d';
  prctx.fillRect(0, 0, 256, 256);
  prctx.fillStyle = '#c89b32';
  prctx.fillRect(0, 0, 256, 36);
  prctx.fillStyle = '#252422';
  for (let x = -32; x < 288; x += 48) {
    prctx.beginPath();
    prctx.moveTo(x, 0);
    prctx.lineTo(x + 22, 0);
    prctx.lineTo(x + 6, 36);
    prctx.lineTo(x - 16, 36);
    prctx.closePath();
    prctx.fill();
  }
  prctx.strokeStyle = 'rgba(42,38,34,0.35)';
  prctx.lineWidth = 4;
  prctx.strokeRect(2, 36, 252, 218);
  addGrain(prctx, 256, 1800, 0.12, 0.08, 2, 2);

  // -------- 4d. Stair Step Concrete w/ Grip Nosing --------
  const [stc, stctx] = makeCanvas(256);
  const [stb, stbctx] = makeCanvas(256);
  stctx.fillStyle = '#b9ad95';
  stctx.fillRect(0, 0, 256, 256);
  stbctx.fillStyle = '#909090';
  stbctx.fillRect(0, 0, 256, 256);
  stctx.fillStyle = '#d4b880';
  stctx.fillRect(0, 0, 256, 24);
  stctx.fillStyle = '#5c4e38';
  stctx.fillRect(0, 24, 256, 8);
  for (let y = 36; y < 256; y += 36) {
    stctx.fillStyle = 'rgba(65,56,42,0.24)';
    stctx.fillRect(0, y, 256, 4);
    stbctx.fillStyle = '#404040';
    stbctx.fillRect(0, y, 256, 5);
  }
  addGrain(stctx, 256, 2000, 0.1, 0.07, 2, 2);

  // -------- 5. Military Wooden Supply Crate (Low) --------
  const [cc, cctx] = makeCanvas(512);
  const [cb, cbctx] = makeCanvas(512);
  cctx.fillStyle = '#9b6c39';
  cctx.fillRect(0, 0, 512, 512);
  cbctx.fillStyle = '#989898';
  cbctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    cctx.fillStyle = y % 128 === 0 ? '#a87840' : '#8b5e30';
    cctx.fillRect(0, y, 512, 60);
    // Horizontal wood grain streaks
    for (let g = 0; g < 18; g++) {
      cctx.fillStyle = rnd() > 0.5 ? 'rgba(60,34,12,0.14)' : 'rgba(220,178,118,0.12)';
      cctx.fillRect(0, y + rnd() * 58, 512, 2 + rnd() * 2);
    }
    cctx.fillStyle = '#3c2410';
    cctx.fillRect(0, y + 60, 512, 4);
    cbctx.fillStyle = '#282828';
    cbctx.fillRect(0, y + 60, 512, 4);
  }
  // Raised wooden perimeter frame + diagonal cross-brace
  cctx.strokeStyle = '#683f1a';
  cbctx.strokeStyle = '#e8e8e8';
  cctx.lineWidth = 36;
  cbctx.lineWidth = 36;
  cctx.strokeRect(18, 18, 476, 476);
  cbctx.strokeRect(18, 18, 476, 476);
  cctx.beginPath();
  cctx.moveTo(32, 32); cctx.lineTo(480, 480);
  cctx.moveTo(480, 32); cctx.lineTo(32, 480);
  cctx.stroke();
  cbctx.beginPath();
  cbctx.moveTo(32, 32); cbctx.lineTo(480, 480);
  cbctx.moveTo(480, 32); cbctx.lineTo(32, 480);
  cbctx.stroke();
  // Dark corner steel brackets + rivets
  cctx.fillStyle = '#26292e';
  for (const [bx, by] of [[0,0],[468,0],[0,468],[468,468]]) {
    cctx.fillRect(bx, by, 44, 44);
    cctx.fillStyle = '#666b72';
    cctx.beginPath();
    cctx.arc(bx + 22, by + 22, 5, 0, Math.PI * 2);
    cctx.fill();
    cctx.fillStyle = '#26292e';
  }
  addGrain(cctx, 512, 2200, 0.09, 0.05, 2, 2);

  // -------- 5b. Reinforced Tall Cargo Box (Steel Banded Green-Olive / Tan) --------
  const [tcc, tcctx] = makeCanvas(512);
  tcctx.fillStyle = '#6f7354';
  tcctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    tcctx.fillStyle = y % 128 === 0 ? '#787c5b' : '#65694b';
    tcctx.fillRect(0, y, 512, 60);
    tcctx.fillStyle = '#383b28';
    tcctx.fillRect(0, y + 60, 512, 4);
  }
  // Frame & heavy horizontal steel strap bands
  tcctx.strokeStyle = '#484a36';
  tcctx.lineWidth = 34;
  tcctx.strokeRect(17, 17, 478, 478);
  tcctx.fillStyle = '#292d32';
  tcctx.fillRect(0, 128, 512, 22);
  tcctx.fillRect(0, 362, 512, 22);
  // Subtle military stencil
  tcctx.fillStyle = 'rgba(235, 224, 190, 0.55)';
  tcctx.font = 'bold 42px Arial, sans-serif';
  tcctx.textAlign = 'center';
  tcctx.fillText('SUPPLY-04', 256, 266);
  // Corner iron brackets
  tcctx.fillStyle = '#23262b';
  for (const [bx, by] of [[0,0],[468,0],[0,468],[468,468]]) tcctx.fillRect(bx, by, 44, 44);
  addGrain(tcctx, 512, 2400, 0.1, 0.06, 2, 2);

  // -------- 6. CS-Style Heavy Wooden Double Doors (bug fixed!) --------
  const [dc, dctx] = makeCanvas(512);
  const [db, dbctx] = makeCanvas(512);
  // Warm weathered cedar door planks
  dctx.fillStyle = '#6c492c';
  dctx.fillRect(0, 0, 512, 512);
  dbctx.fillStyle = '#909090';
  dbctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    dctx.fillStyle = x % 128 === 0 ? '#775031' : '#634127';
    dctx.fillRect(x, 0, 61, 512);
    for (let g = 0; g < 16; g++) {
      dctx.fillStyle = rnd() > 0.5 ? 'rgba(38,20,8,0.18)' : 'rgba(182,130,82,0.1)';
      dctx.fillRect(x + rnd() * 58, 0, 2, 512);
    }
    dctx.fillStyle = '#2e1c0e';
    dctx.fillRect(x + 61, 0, 3, 512);
    dbctx.fillStyle = '#2c2c2c';
    dbctx.fillRect(x + 61, 0, 4, 512);
  }
  // Recessed panels
  dctx.fillStyle = '#4e331d';
  dctx.fillRect(52, 52, 408, 174);
  dctx.fillRect(52, 286, 408, 174);
  dbctx.fillStyle = '#505050';
  dbctx.fillRect(52, 52, 408, 174);
  dbctx.fillRect(52, 286, 408, 174);
  // Heavy iron outer frame
  dctx.strokeStyle = '#2c2b28';
  dctx.lineWidth = 24;
  dctx.strokeRect(12, 12, 488, 488);
  dbctx.strokeStyle = '#e0e0e0';
  dbctx.lineWidth = 24;
  dbctx.strokeRect(12, 12, 488, 488);
  // Riveted horizontal iron strap hinges
  dctx.fillStyle = '#292c30';
  dctx.fillRect(0, 126, 512, 24);
  dctx.fillRect(0, 362, 512, 24);
  dctx.fillStyle = '#70757c';
  for (let x = 36; x < 500; x += 92) {
    dctx.beginPath(); dctx.arc(x, 138, 5, 0, Math.PI * 2); dctx.fill();
    dctx.beginPath(); dctx.arc(x, 374, 5, 0, Math.PI * 2); dctx.fill();
  }
  // Bottom dust wear
  const dGrad = dctx.createLinearGradient(0, 400, 0, 512);
  dGrad.addColorStop(0, 'rgba(182,150,104,0)');
  dGrad.addColorStop(1, 'rgba(182,150,104,0.38)');
  dctx.fillStyle = dGrad;
  dctx.fillRect(0, 400, 512, 112);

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
  addGrain(bctx, 256, 1800, 0.08, 0.06, 2, 2);

  // -------- 7b. Outer Wind-Rippled Desert Sand Apron --------
  const [sndc, sndctx] = makeCanvas(256);
  sndctx.fillStyle = '#cfb382';
  sndctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    sndctx.strokeStyle = y % 32 === 0 ? 'rgba(255,244,218,0.18)' : 'rgba(130,98,56,0.14)';
    sndctx.lineWidth = 4;
    sndctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 2) * 5;
      if (x === 0) sndctx.moveTo(x, wy);
      else sndctx.lineTo(x, wy);
    }
    sndctx.stroke();
  }
  addGrain(sndctx, 256, 2400, 0.08, 0.08, 2, 2);

  // -------- 7c. Distant Moroccan Skyline Facade (windows & ledges!) --------
  const [fc, fctx] = makeCanvas(256);
  fctx.fillStyle = '#d7ba8e';
  fctx.fillRect(0, 0, 256, 256);
  // Roof parapet & floor ledges
  fctx.fillStyle = '#b89464';
  for (let y = 0; y < 256; y += 64) {
    fctx.fillRect(0, y, 256, 8);
  }
  // Shaded recessed window grid
  for (let y = 18; y < 256; y += 64) {
    for (let x = 22; x < 240; x += 56) {
      fctx.fillStyle = '#6f5c43';
      fctx.fillRect(x - 2, y - 2, 32, 38);
      fctx.fillStyle = rnd() > 0.28 ? '#3b4a59' : '#263038';
      fctx.fillRect(x, y, 28, 34);
      fctx.fillStyle = 'rgba(205, 226, 242, 0.24)';
      fctx.fillRect(x + 2, y + 2, 10, 14);
    }
  }
  addGrain(fctx, 256, 1600, 0.07, 0.05, 2, 2);

  // -------- 8. Site A / B & Spawn Spray-Painted Decals --------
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

  function makeSpawnMarker(label, color) {
    const [sc, sctx] = makeCanvas(256);
    sctx.clearRect(0, 0, 256, 256);
    sctx.strokeStyle = color;
    sctx.lineWidth = 12;
    sctx.setLineDash([24, 14]);
    sctx.beginPath();
    sctx.arc(128, 128, 100, 0, Math.PI * 2);
    sctx.stroke();
    sctx.setLineDash([]);
    sctx.fillStyle = color;
    sctx.font = 'bold 74px Arial, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(label, 128, 132);
    return configure(new THREE.CanvasTexture(sc), 1, 1, true);
  }

  // Shared PBR material factory helpers
  function pbr(colorCanvas, bumpCanvas, rx, ry, roughness, metalness = 0.0, bumpScale = 0.08, roughCanvas = null) {
    return new THREE.MeshStandardMaterial({
      map: configure(new THREE.CanvasTexture(colorCanvas), rx, ry, true),
      bumpMap: bumpCanvas ? configure(new THREE.CanvasTexture(bumpCanvas), rx, ry, false) : null,
      roughnessMap: roughCanvas ? configure(new THREE.CanvasTexture(roughCanvas), rx, ry, false) : null,
      bumpScale,
      roughness,
      metalness,
      envMapIntensity: metalness > 0.3 ? 1.15 : 0.48
    });
  }

  return {
    wallMat: () => pbr(wc, wb, 1, 1, 0.9, 0.02, 0.11, wr),
    wallTopMat: () => pbr(wtc, wtb, 2, 2, 0.88, 0.02, 0.08),
    groundMat: (rx = 24, ry = 24) => pbr(gc, gb, rx, ry, 0.92, 0.0, 0.08),
    sandMat: (rx = 16, ry = 16) => pbr(sndc, null, rx, ry, 0.97, 0.0, 0.02),
    platMat: (rx = 1, ry = 1) => pbr(pc, pb, rx, ry, 0.82, 0.04, 0.08),
    platSideMat: () => pbr(psc, psb, 1, 1, 0.88, 0.04, 0.09),
    tunnelMat: (rx = 1, ry = 1) => pbr(tc, tb, rx, ry, 0.94, 0.0, 0.12),
    bridgeTopMat: () => pbr(brc, brb, 1, 1, 0.9, 0.03, 0.09),
    parapetMat: () => pbr(prc, null, 2, 1, 0.88, 0.04, 0.05),
    stairMat: () => pbr(stc, stb, 2, 1, 0.84, 0.02, 0.08),
    roofMat: (rx = 3, ry = 3) => pbr(tc, tb, rx, ry, 0.95, 0.0, 0.1),
    crateMat: () => pbr(cc, cb, 1, 1, 0.78, 0.02, 0.11),
    tallCrateMat: () => pbr(tcc, cb, 1, 1, 0.74, 0.12, 0.1),
    doorMat: () => pbr(dc, db, 1, 1, 0.66, 0.22, 0.12),
    borderMat: () => pbr(bc, wb, 14, 1, 0.9, 0.0, 0.06),
    facadeMat: (tint = 0xffffff) => {
      const m = pbr(fc, null, 1, 1, 0.9, 0.04, 0.04);
      m.color.setHex(tint);
      return m;
    },
    siteA: makeSiteMarker('A', '#d93829'),
    siteB: makeSiteMarker('B', '#d93829'),
    spawnCT: makeSpawnMarker('CT', 'rgba(66, 158, 255, 0.75)'),
    spawnT: makeSpawnMarker('T', 'rgba(245, 168, 42, 0.75)')
  };
}
