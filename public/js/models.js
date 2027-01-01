// High-detail CS tactical character models & animated multi-part 1st-person weapon viewmodels

export function buildWeaponProp(THREE, weaponId) {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262b31, roughness: 0.38, metalness: 0.82, envMapIntensity: 1.25 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.42, metalness: 0.86, envMapIntensity: 1.2 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.72, metalness: 0.12 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x864c20, roughness: 0.62, metalness: 0.04 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c3112, roughness: 0.72, metalness: 0.04 });
  const awpGreen = new THREE.MeshStandardMaterial({ color: 0x3f5e3b, roughness: 0.58, metalness: 0.08 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.22, metalness: 0.94, envMapIntensity: 1.45 });
  const sightDot = new THREE.MeshBasicMaterial({ color: 0xe6ffee });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x2a6da8, roughness: 0.06, metalness: 0.2, clearcoat: 1.0, envMapIntensity: 1.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.95, metalness: 0.0 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc29a48, roughness: 0.32, metalness: 0.9 });

  const parts = { mag: null, bolt: null, slide: null, baseMagY: 0, baseBoltZ: 0, baseSlideZ: 0 };

  if (weaponId === 'awp') {
    // Thumbhole olive-green chassis & buttstock
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.145, 0.03), rubber);
    buttPad.position.set(0, -0.025, 0.42);
    const stockRear = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.115, 0.28), awpGreen);
    stockRear.position.set(0, -0.02, 0.27);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.04, 0.15), rubber);
    cheek.position.set(0, 0.052, 0.24);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.095, 0.46), awpGreen);
    chassis.position.set(0, -0.005, -0.08);
    const forendRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.24), darkSteel);
    forendRail.position.set(0, -0.058, -0.2);
    // Steel receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.068, 0.24), darkSteel);
    receiver.position.set(0, 0.045, -0.02);
    // Animated Bolt Handle
    const bolt = new THREE.Group();
    const boltRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8), chrome);
    boltRod.rotation.x = Math.PI / 2;
    const boltArm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.014), chrome);
    boltArm.position.set(0.035, -0.004, 0.02);
    boltArm.rotation.z = -0.35;
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), rubber);
    boltKnob.position.set(0.062, -0.018, 0.02);
    bolt.add(boltRod, boltArm, boltKnob);
    bolt.position.set(0.01, 0.045, 0.02);
    parts.bolt = bolt;
    parts.baseBoltZ = 0.02;

    // Fluted heavy barrel + slatted muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.024, 0.64, 12), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.54);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.095), gunMetal);
    brake.position.set(0, 0.025, -0.87);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), rubber);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.025, -0.92);

    // Folded bipod legs
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), darkSteel);
    bipodL.rotation.x = Math.PI / 2;
    bipodL.position.set(-0.045, -0.045, -0.26);
    const bipodR = bipodL.clone();
    bipodR.position.x = 0.045;

    // High-power Sniper Scope with dual mounts, turrets & coated lens
    const scopeRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.24), darkSteel);
    scopeRail.position.set(0, 0.082, -0.05);
    const ring1 = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.028), gunMetal);
    ring1.position.set(0, 0.108, 0.01);
    const ring2 = ring1.clone();
    ring2.position.z = -0.14;
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 12), darkSteel);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.125, -0.08);
    const eyepiece = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.08, 12), gunMetal);
    eyepiece.rotation.x = Math.PI / 2;
    eyepiece.position.set(0, 0.125, 0.12);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.025, 0.12, 12), gunMetal);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.125, -0.3);
    const lensMesh = new THREE.Mesh(new THREE.CircleGeometry(0.036, 12), lens);
    lensMesh.position.set(0, 0.125, -0.361);
    lensMesh.rotation.y = Math.PI;
    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 8), darkSteel);
    turretTop.position.set(0, 0.156, -0.06);
    const turretSide = turretTop.clone();
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(0.032, 0.125, -0.06);

    // Detachable Box Magazine
    const mag = new THREE.Group();
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.125, 0.098), darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.104), rubber);
    magBase.position.y = -0.068;
    mag.add(magBody, magBase);
    mag.position.set(0, -0.095, -0.06);
    parts.mag = mag;
    parts.baseMagY = -0.095;

    g.add(buttPad, stockRear, cheek, chassis, forendRail, receiver, bolt, barrel, brake, bore, bipodL, bipodR, scopeRail, ring1, ring2, scopeTube, eyepiece, bell, lensMesh, turretTop, turretSide, mag);
  } else if (weaponId === 'deagle') {
    // Heavy lower alloy frame + grip + trigger guard
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.038, 0.25), darkSteel);
    frame.position.set(0, -0.006, -0.035);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.11), gunMetal);
    rail.position.set(0, -0.028, -0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.145, 0.072), polymer);
    grip.position.set(0, -0.075, 0.065);
    grip.rotation.x = 0.24;
    const gripPanelL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.115, 0.058), rubber);
    gripPanelL.position.set(-0.028, -0.075, 0.065);
    gripPanelL.rotation.x = 0.24;
    const gripPanelR = gripPanelL.clone();
    gripPanelR.position.x = 0.028;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.036, 0.065), darkSteel);
    tGuard.position.set(0, -0.04, -0.005);

    // Animated Brushed Chrome Slide
    const slide = new THREE.Group();
    const slideMain = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.07, 0.285), chrome);
    const slideTop = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.016, 0.28), chrome);
    slideTop.position.y = 0.04;
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.024), darkSteel);
    rearSight.position.set(0, 0.054, 0.115);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.022), darkSteel);
    frontSight.position.set(0, 0.054, -0.125);
    const dotF = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.005), sightDot);
    dotF.position.set(0, 0.055, -0.114);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), rubber);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.008, -0.145);
    // Slide serrations
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.069, 0.055, 0.008), gunMetal);
      s.position.set(0, 0.0, 0.065 + i * 0.018);
      slide.add(s);
    }
    slide.add(slideMain, slideTop, rearSight, frontSight, dotF, muzzle);
    slide.position.set(0, 0.042, -0.055);
    parts.slide = slide;
    parts.baseSlideZ = -0.055;

    // Detachable Magazine inside grip
    const mag = new THREE.Group();
    const magTube = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.056), darkSteel);
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.066), chrome);
    magPlate.position.y = -0.064;
    mag.add(magTube, magPlate);
    mag.position.set(0, -0.095, 0.072);
    mag.rotation.x = 0.24;
    parts.mag = mag;
    parts.baseMagY = -0.095;

    g.add(frame, rail, grip, gripPanelL, gripPanelR, tGuard, slide, mag);
  } else if (weaponId === 'knife') {
    // Tactical bayonet / combat knife
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.17, 10), rubber);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, 0.04);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.026, 10), brass);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.set(0, 0, 0.13);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.022), brass);
    guard.position.set(0, 0.008, -0.048);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.052, 0.25), chrome);
    blade.position.set(0, 0.014, -0.18);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.17), gunMetal);
    fuller.position.set(0, 0.022, -0.16);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 4), chrome);
    tip.rotation.x = -Math.PI / 2;
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0.014, -0.345);
    g.add(handle, pommel, guard, blade, fuller, tip);
  } else if (weaponId === 'he') {
    // Classic M67 Spherical Fragmentation Hand Grenade (matches user's uploaded reference!)
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4f5a38, roughness: 0.62, metalness: 0.14 });
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x3b4328, roughness: 0.72, metalness: 0.12 });
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0x484d52, roughness: 0.36, metalness: 0.85, envMapIntensity: 1.3 });
    const spoonMat = new THREE.MeshStandardMaterial({ color: 0x767456, roughness: 0.48, metalness: 0.45 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xc8ced4, roughness: 0.25, metalness: 0.94, envMapIntensity: 1.4 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), oliveMat);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.0045, 6, 20), seamMat);
    seam.rotation.x = Math.PI / 2;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.033, 0.042, 12), oliveMat);
    neck.position.set(0, 0.082, 0);

    const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.052, 0.068), fuseMat);
    fuse.position.set(0, 0.122, -0.008);

    const strikerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.024, 8), fuseMat);
    strikerCap.rotation.z = Math.PI / 2;
    strikerCap.position.set(0, 0.142, -0.042);

    // Safety lever / spoon curving down the side
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.082), spoonMat);
    spoonTop.position.set(0, 0.15, 0.005);
    const spoonAng = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.065, 0.014), spoonMat);
    spoonAng.position.set(0, 0.122, 0.056);
    spoonAng.rotation.x = -0.32;
    const spoonTail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.115, 0.013), spoonMat);
    spoonTail.position.set(0, 0.036, 0.086);
    spoonTail.rotation.x = 0.06;

    // Bright silver pull ring + pin
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.064, 6), ringMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0.008, 0.125, -0.012);
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 8, 18), ringMat);
    pullRing.rotation.y = Math.PI / 2;
    pullRing.position.set(0.035, 0.095, -0.012);
    pullRing.rotation.x = 0.18;

    parts.bolt = pullRing; // allows pin-pull animation!
    g.add(body, seam, neck, fuse, strikerCap, spoonTop, spoonAng, spoonTail, pin, pullRing);
  } else if (weaponId === 'flash') {
    // Classic M-84 Flashbang / Stun Grenade (matches user's uploaded reference!)
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5344, roughness: 0.56, metalness: 0.22 });
    const hexMat = new THREE.MeshStandardMaterial({ color: 0x464d40, roughness: 0.48, metalness: 0.32 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf0edd2, roughness: 0.65, metalness: 0.04 });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x161210 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xa66242, roughness: 0.45, metalness: 0.5 });
    const redCoreMat = new THREE.MeshStandardMaterial({ color: 0x8a2024, roughness: 0.5 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x1f2224, roughness: 0.35, metalness: 0.85 });

    // Hexagonal bottom cap & top collar
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.046, 6), hexMat);
    botCap.position.set(0, -0.095, 0);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.044, 6), hexMat);
    topCap.position.set(0, 0.088, 0);

    // Main perforated olive body + cream center band
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.145, 16), oliveMat);
    body.position.set(0, -0.002, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0452, 0.0452, 0.046, 16), creamMat);
    band.position.set(0, 0.002, 0);

    // 3 rows of vent ports showing copper/red charge core inside!
    const holeGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10);
    for (const [ry, rMat] of [[0.042, copperMat], [0.002, copperMat], [-0.038, redCoreMat]]) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const h = new THREE.Mesh(holeGeo, i % 2 === 0 ? rMat : holeMat);
        h.rotation.z = Math.PI / 2;
        h.rotation.y = -a;
        h.position.set(Math.cos(a) * 0.043, ry, Math.sin(a) * 0.043);
        g.add(h);
      }
    }

    // Top fuse neck, striker housing, spoon & black pull ring
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.03, 12), hexMat);
    neck.position.set(0, 0.122, 0);
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.056), oliveMat);
    fuse.position.set(0, 0.15, -0.004);
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.068), oliveMat);
    spoonTop.position.set(0, 0.172, 0.008);
    const spoonSide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.175, 0.011), oliveMat);
    spoonSide.position.set(0, 0.088, 0.062);
    spoonSide.rotation.x = 0.08;
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 16), ringMat);
    pullRing.rotation.y = Math.PI / 2;
    pullRing.position.set(0.028, 0.145, 0.01);

    parts.bolt = pullRing;
    g.add(botCap, topCap, body, band, neck, fuse, spoonTop, spoonSide, pullRing);
  } else if (weaponId === 'smoke') {
    // Classic M18 SMOKE RED Canister Grenade (matches user's uploaded reference!)
    const lc = document.createElement('canvas');
    lc.width = 256; lc.height = 256;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#3d4a2f';
    lctx.fillRect(0, 0, 256, 256);
    // Subtle steel grime
    for (let i = 0; i < 600; i++) {
      lctx.fillStyle = i % 2 === 0 ? 'rgba(20,25,15,0.14)' : 'rgba(130,145,105,0.08)';
      lctx.fillRect((i * 73) % 256, (i * 41) % 256, 2, 2);
    }
    // Crisp white stripe band
    lctx.fillStyle = '#e8ebe6';
    lctx.fillRect(0, 178, 256, 14);
    // Stencil lettering
    lctx.fillStyle = '#eef1ec';
    lctx.font = 'bold 28px Arial, sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText('M18', 128, 76);
    lctx.font = 'bold 24px Arial, sans-serif';
    lctx.fillText('SMOKE', 128, 114);
    lctx.fillText('RED', 128, 152);
    lctx.font = 'bold 16px Courier New, monospace';
    lctx.fillText('PB-67G045-01', 128, 214);
    const labelTex = new THREE.CanvasTexture(lc);
    labelTex.colorSpace = THREE.SRGBColorSpace;

    const canMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.58, metalness: 0.28 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b4430, roughness: 0.45, metalness: 0.48 });
    const fuseMat = new THREE.MeshStandardMaterial({ color: 0x5c6870, roughness: 0.36, metalness: 0.82, envMapIntensity: 1.25 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.215, 20), canMat);
    body.rotation.y = Math.PI * 0.5;
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0055, 8, 22), rimMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.106;
    const botRim = topRim.clone();
    botRim.position.y = -0.106;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), fuseMat);
    dome.position.set(0, 0.114, 0);
    const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.072), fuseMat);
    fuse.position.set(0, 0.136, -0.006);
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.078), fuseMat);
    spoonTop.position.set(0, 0.158, 0.0);
    const spoonAng = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.012), fuseMat);
    spoonAng.position.set(0, 0.136, -0.05);
    spoonAng.rotation.x = 0.55;
    const spoonSide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.15, 0.011), fuseMat);
    spoonSide.position.set(0, 0.052, -0.068);

    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 14), fuseMat);
    pullRing.rotation.y = Math.PI / 2;
    pullRing.position.set(0.026, 0.132, -0.006);

    parts.bolt = pullRing;
    g.add(body, topRim, botRim, dome, fuse, spoonTop, spoonAng, spoonSide, pullRing);
  } else if (weaponId === 'pyro') {
    // Sleek Glass-Globe Pyro / Incendiary Grenade (matches user's uploaded reference!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff5f7, roughness: 0.08, metalness: 0.05,
      transparent: true, opacity: 0.42, clearcoat: 1.0, envMapIntensity: 1.6, depthWrite: false
    });
    const fuelMat = new THREE.MeshStandardMaterial({
      color: 0x6eaeb3, roughness: 0.18, metalness: 0.1,
      transparent: true, opacity: 0.65
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.45 });
    const blackCapMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.55, metalness: 0.25 });
    const accentMat = new THREE.MeshBasicMaterial({ color: 0xffb326 });

    // Outer glass sphere + inner liquid fuel half-sphere + central steel tube
    const glassGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), glassMat);
    const fuelCore = new THREE.Mesh(new THREE.SphereGeometry(0.076, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), fuelMat);
    const dipTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 8), chromeMat);
    dipTube.position.set(0, 0.01, 0);

    // Chrome base collar + burner igniter nozzle
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.022, 16), chromeMat);
    collar.position.set(0, 0.082, 0);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.052, 14), chromeMat);
    nozzle.position.set(0, 0.114, 0);

    // Flip-open black cap tilted back-left with yellow side oval
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.052, 14), blackCapMat);
    cap.position.set(-0.052, 0.132, 0.012);
    cap.rotation.z = 0.65;
    const capDot = new THREE.Mesh(new THREE.CircleGeometry(0.014, 10), accentMat);
    capDot.position.set(-0.072, 0.136, 0.034);
    capDot.rotation.y = -0.5;

    // Silver pull ring + black circular flame medallion tag!
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0038, 8, 16), chromeMat);
    pullRing.position.set(0, 0.078, -0.076);
    const fc = document.createElement('canvas');
    fc.width = 128; fc.height = 128;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#1b1d20';
    fctx.beginPath(); fctx.arc(64, 64, 60, 0, Math.PI * 2); fctx.fill();
    fctx.strokeStyle = '#ffbb2e'; fctx.lineWidth = 6;
    fctx.beginPath(); fctx.arc(64, 64, 54, 0, Math.PI * 2); fctx.stroke();
    // Yellow flame emblem
    fctx.fillStyle = '#ffbb2e';
    fctx.beginPath();
    fctx.moveTo(64, 22);
    fctx.quadraticCurveTo(96, 56, 86, 84);
    fctx.quadraticCurveTo(78, 102, 64, 102);
    fctx.quadraticCurveTo(44, 100, 42, 78);
    fctx.quadraticCurveTo(42, 54, 64, 22);
    fctx.fill();
    const tagTex = new THREE.CanvasTexture(fc);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    const tagMat = new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.45, metalness: 0.2, side: THREE.DoubleSide });
    const tag = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), tagMat);
    tag.position.set(-0.006, 0.026, -0.082);

    parts.bolt = pullRing;
    g.add(fuelCore, dipTube, glassGlobe, collar, nozzle, cap, capDot, pullRing, tag);
  } else {
    // Iconic Multi-Part AK-47
    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.125, 0.024), rubber);
    buttPlate.position.set(0, -0.038, 0.42);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.105, 0.28), wood);
    stock.position.set(0, -0.026, 0.28);
    stock.rotation.x = -0.11;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.088, 0.3), gunMetal);
    receiver.position.set(0, 0.008, 0.01);
    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.042, 0.28), darkSteel);
    dustCover.position.set(0, 0.064, 0.01);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.06), darkSteel);
    rearSight.position.set(0, 0.088, -0.1);
    const handLower = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.062, 0.22), wood);
    handLower.position.set(0, -0.004, -0.22);
    const handUpper = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.038, 0.19), woodDark);
    handUpper.position.set(0, 0.048, -0.22);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 10), darkSteel);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.056, -0.24);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.04), darkSteel);
    gasBlock.position.set(0, 0.038, -0.36);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 10), darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.49);
    const slantBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.018, 0.065, 8), gunMetal);
    slantBrake.rotation.x = Math.PI / 2;
    slantBrake.position.set(0, 0.02, -0.68);
    const frontSightBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.065, 0.03), darkSteel);
    frontSightBase.position.set(0, 0.048, -0.6);
    const frontPin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.008), sightDot);
    frontPin.position.set(0, 0.082, -0.6);
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.115, 0.056), woodDark);
    pistolGrip.position.set(0, -0.086, 0.125);
    pistolGrip.rotation.x = 0.28;
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.062), darkSteel);
    tGuard.position.set(0, -0.048, 0.06);

    // Animated Charging Handle / Bolt Carrier
    const bolt = new THREE.Group();
    const boltPlate = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.11), chrome);
    const boltKnob = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.018), chrome);
    boltKnob.position.set(0.026, 0.0, 0.02);
    bolt.add(boltPlate, boltKnob);
    bolt.position.set(0.036, 0.042, -0.03);
    parts.bolt = bolt;
    parts.baseBoltZ = -0.03;

    // Detachable Curved Banana Magazine
    const mag = new THREE.Group();
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.072), darkSteel);
    magTop.rotation.x = -0.22;
    const magMid = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.105, 0.068), gunMetal);
    magMid.position.set(0, -0.088, -0.032);
    magMid.rotation.x = -0.45;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.072), darkSteel);
    magBase.position.set(0, -0.145, -0.064);
    magBase.rotation.x = -0.58;
    mag.add(magTop, magMid, magBase);
    mag.position.set(0, -0.072, -0.09);
    parts.mag = mag;
    parts.baseMagY = -0.072;

    g.add(buttPlate, stock, receiver, dustCover, rearSight, handLower, handUpper, gasTube, gasBlock, barrel, slantBrake, frontSightBase, frontPin, pistolGrip, tGuard, bolt, mag);
  }

  g.userData.parts = parts;
  return g;
}

export function createViewmodels(THREE) {
  const root = new THREE.Group();
  root.position.set(0.3, -0.24, -0.44);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262b2f, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9ad88, roughness: 0.72 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2b4e7d, roughness: 0.85 });

  // Right tactical gloved hand & forearm
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.12), gloveMat);
  rHand.position.set(0.01, -0.085, 0.13);
  const rWrist = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.08), skinMat);
  rWrist.position.set(0.03, -0.1, 0.21);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.26), sleeveMat);
  rArm.position.set(0.055, -0.115, 0.35);
  rArm.rotation.y = 0.18;

  // Left support hand & forearm (animated during reload!)
  const lHandGroup = new THREE.Group();
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.12), gloveMat);
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.28), sleeveMat);
  lArm.position.set(-0.14, -0.085, 0.16);
  lArm.rotation.y = -0.48;
  lArm.rotation.x = 0.24;
  lHandGroup.add(lHand, lArm);
  lHandGroup.position.set(-0.04, -0.055, -0.14);

  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0 })
  );
  muzzle.position.set(0, 0.025, -0.71);

  const weapons = {
    ak47: buildWeaponProp(THREE, 'ak47'),
    awp: buildWeaponProp(THREE, 'awp'),
    deagle: buildWeaponProp(THREE, 'deagle'),
    knife: buildWeaponProp(THREE, 'knife'),
    he: buildWeaponProp(THREE, 'he'),
    flash: buildWeaponProp(THREE, 'flash'),
    smoke: buildWeaponProp(THREE, 'smoke'),
    pyro: buildWeaponProp(THREE, 'pyro')
  };

  Object.values(weapons).forEach(w => { w.visible = false; root.add(w); });
  weapons.ak47.visible = true;

  root.add(rHand, rWrist, rArm, lHandGroup, muzzle);

  let activeId = 'ak47';
  const baseLPos = { x: -0.04, y: -0.055, z: -0.14 };

  return {
    root,
    weapons,
    muzzle,
    sleeveMat,
    setWeapon(id) {
      activeId = id;
      Object.entries(weapons).forEach(([k, m]) => (m.visible = k === id));
      if (id === 'awp') {
        muzzle.position.set(0, 0.025, -0.94);
        baseLPos.x = -0.04; baseLPos.y = -0.06; baseLPos.z = -0.16;
      } else if (id === 'deagle') {
        muzzle.position.set(0, 0.045, -0.22);
        baseLPos.x = -0.03; baseLPos.y = -0.09; baseLPos.z = 0.08;
      } else if (id === 'knife' || id === 'he' || id === 'flash' || id === 'smoke' || id === 'pyro') {
        muzzle.position.set(0, 0, -0.35);
        lHandGroup.visible = false;
        return;
      } else {
        muzzle.position.set(0, 0.022, -0.71);
        baseLPos.x = -0.04; baseLPos.y = -0.055; baseLPos.z = -0.14;
      }
      lHandGroup.visible = true;
      lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
    },
    setTeam(team) {
      sleeveMat.color.setHex(team === 'CT' ? 0x2b4e7d : 0x8f622c);
    },
    // Procedural reload, recoil blowback, draw, knife slash, walk & turn sway animation!
    animate({
      reloadP = 0, isReloading = false, kick = 0, drawP = 1, slashP = 0,
      swayX = 0, swayY = 0, turnRoll = 0, strafeTilt = 0, landDip = 0, breath = 0
    }) {
      const wMesh = weapons[activeId];
      const parts = wMesh.userData.parts;

      // Reset moving parts cleanly
      if (parts.mag) {
        parts.mag.position.y = parts.baseMagY;
        parts.mag.rotation.z = 0;
        parts.mag.visible = true;
      }
      if (parts.bolt) parts.bolt.position.z = parts.baseBoltZ + kick * 0.9;
      if (parts.slide) parts.slide.position.z = parts.baseSlideZ + kick * 0.85;

      // Default stance + draw lift + turning lag/inertia + strafe bank
      const drawDrop = (1 - drawP) * (1 - drawP) * -0.28;
      let rotX = (1 - drawP) * -0.45 + kick * 1.4 + swayY * 0.85;
      let rotY = swayX * 1.15;
      let rotZ = turnRoll + strafeTilt;
      let posOffsetY = drawDrop + landDip + breath * 0.008;
      let posOffsetX = swayX * 0.35;

      // Knife swipe
      if (activeId === 'knife' && slashP > 0) {
        const s = Math.sin(slashP * Math.PI);
        rotY += s * 0.95;
        rotZ -= s * 0.65;
        posOffsetX -= s * 0.18;
      }

      // 5-beat mechanical reload choreography
      if (isReloading && parts.mag) {
        if (reloadP < 0.2) {
          // 1. Tilt weapon inward to expose mag well
          const t = reloadP / 0.2;
          rotZ = t * 0.42;
          rotX = t * 0.14;
          posOffsetY = -t * 0.04;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - t * 0.09, baseLPos.z + t * 0.05);
        } else if (reloadP < 0.46) {
          // 2. Pull mag out downward
          const t = (reloadP - 0.2) / 0.26;
          rotZ = 0.42;
          rotX = 0.14 + Math.sin(t * Math.PI) * 0.06;
          posOffsetY = -0.04;
          parts.mag.position.y = parts.baseMagY - t * 0.28;
          parts.mag.rotation.z = -t * 0.22;
          if (t > 0.88) parts.mag.visible = false;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.09 - t * 0.18, baseLPos.z + 0.05);
        } else if (reloadP < 0.72) {
          // 3. Insert fresh mag upward
          const t = (reloadP - 0.46) / 0.26;
          rotZ = 0.42;
          rotX = 0.14;
          posOffsetY = -0.04 + (t > 0.88 ? Math.sin(((t - 0.88) / 0.12) * Math.PI) * 0.025 : 0);
          parts.mag.position.y = parts.baseMagY - (1 - t) * 0.28;
          parts.mag.rotation.z = -(1 - t) * 0.22;
          lHandGroup.position.set(baseLPos.x, baseLPos.y - 0.27 + t * 0.18, baseLPos.z + 0.05);
        } else if (reloadP < 0.9) {
          // 4. Rack charging handle / bolt / slide
          const t = (reloadP - 0.72) / 0.18;
          const pull = Math.sin(t * Math.PI);
          rotZ = 0.42 * (1 - t * 0.65);
          rotX = 0.14 + pull * 0.08;
          posOffsetY = -0.04 * (1 - t);
          if (parts.bolt) parts.bolt.position.z = parts.baseBoltZ + pull * 0.11;
          if (parts.slide) parts.slide.position.z = parts.baseSlideZ + pull * 0.09;
          lHandGroup.position.set(baseLPos.x + pull * 0.05, baseLPos.y + pull * 0.04, baseLPos.z + pull * 0.08);
        } else {
          // 5. Return smoothly to ready aim
          const t = (reloadP - 0.9) / 0.1;
          rotZ = 0.42 * 0.35 * (1 - t);
          rotX = 0.14 * (1 - t);
          lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
        }
      } else if (activeId !== 'knife') {
        lHandGroup.position.set(baseLPos.x, baseLPos.y, baseLPos.z);
      }

      root.rotation.set(rotX, rotY, rotZ);
      root.position.x += posOffsetX;
      root.position.y += posOffsetY;
    }
  };
}

let ctVariantCounter = 0;
let tVariantCounter = 0;

function makeCamoTexture(THREE, base, colors) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 64, 64);
  const spots = [
    [12, 10, 16, 10], [42, 16, 18, 11], [22, 34, 20, 12], [50, 44, 16, 10],
    [8, 52, 18, 10], [32, 54, 14, 9], [54, 8, 12, 9], [6, 28, 14, 10], [38, 30, 14, 9]
  ];
  spots.forEach(([x, y, w, h], i) => {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.65, h * 0.6, 0.45, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDesertCamoTexture(THREE) {
  return makeCamoTexture(THREE, '#c4ae86', ['#6b5538', '#4a3c2a', '#8d7550', '#52432e']);
}

function buildM4Prop(THREE) {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.42, metalness: 0.78 });
  const gunM = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.36, metalness: 0.84 });
  const rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.28), gunM);
  const carry = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.16), black);
  carry.position.set(0, 0.062, 0.01);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.22), black);
  stock.position.set(0, -0.012, 0.24);
  const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), black);
  hand.rotation.x = Math.PI / 2;
  hand.position.set(0, 0.008, -0.24);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.28, 8), black);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.014, -0.46);
  const fsight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.025), black);
  fsight.position.set(0, 0.045, -0.38);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.15, 0.066), black);
  mag.position.set(0, -0.09, -0.08);
  mag.rotation.x = -0.18;
  g.add(rec, carry, stock, hand, barrel, fsight, mag);
  return g;
}

export function createCharacterMesh(THREE, team, variant = null) {
  const isCT = team === 'CT';
  const group = new THREE.Group();

  // 4 iconic CS 1.6 CT factions & 4 iconic CS 1.6 T factions matching both reference images!
  const ctFactions = [
    { name: 'SAS',  uniform: 0x262c34, pant: 0x21262d, vest: 0x16191e, pouch: 0x1d2128, helm: 0x1d2228, camo: false, gasMask: true,  groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'GSG9', uniform: 0x2c487d, pant: 0x253e6d, vest: 0x171a1f, pouch: 0x22262d, helm: 0xc2ab82, camo: true,  gasMask: false, groinPad: true,  bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'GIGN', uniform: 0x2c456e, pant: 0x253b5e, vest: 0x252a30, pouch: 0x323840, helm: 0x181b1f, camo: false, gasMask: false, groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xe0b692, boot: 0x141618 },
    { name: 'SEAL', uniform: 0x3a472e, pant: 0x313c27, vest: 0x191c18, pouch: 0x252924, helm: 0x242820, camo: false, gasMask: false, groinPad: false, bareArms: false, hasVest: true, hasHolster: true, skin: 0xb6825c, boot: 0x141618 }
  ];
  const tFactions = [
    { name: 'PHOENIX',  uniform: 0x1c284a, pant: 0xc6c9cc, pantCamo: 'urban',    topCamo: null,   vest: 0x16181c, pouch: 0x25282e, groinPad: false, bareArms: true,  hasVest: true,  hasHolster: true,  skin: 0xd9a882, boot: 0x141618 },
    { name: 'LEET',     uniform: 0x4b5c2a, pant: 0x7c6030, pantCamo: null,       topCamo: null,   vest: 0x3f4e22, pouch: 0x35401d, groinPad: false, bareArms: false, hasVest: false, hasHolster: true,  skin: 0xc99660, boot: 0x45301a },
    { name: 'GUERILLA', uniform: 0x494d28, pant: 0x766232, pantCamo: 'woodland', topCamo: null,   vest: 0x1a1c16, pouch: 0x2b2e22, groinPad: false, bareArms: true,  hasVest: true,  hasHolster: false, skin: 0xdba57e, boot: 0x141618 },
    { name: 'ARCTIC',   uniform: 0xd8dcde, pant: 0xd8dcde, pantCamo: 'snow',     topCamo: 'snow', vest: 0x2c3034, pouch: 0x3c4146, groinPad: false, bareArms: false, hasVest: true,  hasHolster: false, skin: 0xe0b692, boot: 0x141618 }
  ];
  const facList = isCT ? ctFactions : tFactions;
  const fIdx = (variant !== null ? variant : (isCT ? ctVariantCounter++ : tVariantCounter++)) % facList.length;
  const fac = facList[fIdx];

  const topTex = fac.topCamo === 'snow' ? makeCamoTexture(THREE, '#dfe2e5', ['#8a9096', '#2a2d30', '#b4b8bc']) : null;
  const pantTex = fac.pantCamo === 'urban'
    ? makeCamoTexture(THREE, '#cfd2d6', ['#72767c', '#26292d', '#9a9ea4'])
    : fac.pantCamo === 'woodland'
      ? makeCamoTexture(THREE, '#7c6838', ['#3b361a', '#4f401f', '#5c5928'])
      : fac.pantCamo === 'snow'
        ? makeCamoTexture(THREE, '#dfe2e5', ['#8a9096', '#2a2d30', '#b4b8bc'])
        : null;

  const uniformMat = new THREE.MeshStandardMaterial({ color: topTex ? 0xffffff : fac.uniform, map: topTex, roughness: 0.85 });
  const vestMat = new THREE.MeshStandardMaterial({ color: fac.vest, roughness: 0.78, metalness: 0.12 });
  const pouchMat = new THREE.MeshStandardMaterial({ color: fac.pouch, roughness: 0.75 });
  const pantMat = new THREE.MeshStandardMaterial({ color: pantTex ? 0xffffff : fac.pant, map: pantTex, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: fac.boot, roughness: 0.65, metalness: 0.12 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: fac.skin, roughness: 0.75 });
  const balaMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.9 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x16222c, roughness: 0.08, metalness: 0.6, clearcoat: 1.0 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.35, metalness: 0.8 });

  // Pelvis / Hips pivot
  const hips = new THREE.Group();
  hips.position.y = 0.76;
  group.add(hips);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.33), bootMat);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.05), rimMat);
  buckle.position.set(0, 0, -0.17);
  hips.add(belt, buckle);

  if (isCT && fac.groinPad) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.08), vestMat);
    pad.position.set(0, -0.12, -0.17);
    hips.add(pad);
  }

  // Upper body pivot (independent turn twist, strafe lean & forward run tilt!)
  const upperBody = new THREE.Group();
  upperBody.position.y = 0.04;
  hips.add(upperBody);

  // Tapered athletic torso & heavy modular tactical vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.64, 0.28), uniformMat);
  torso.position.y = 0.32;
  torso.castShadow = true;

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.59, 0.52, 0.34), vestMat);
  vest.position.y = 0.33;
  vest.castShadow = true;
  vest.visible = fac.hasVest;

  const vestBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.08), pouchMat);
  vestBack.position.set(0, 0.35, 0.19);
  vestBack.visible = fac.hasVest;

  // Chest MOLLE magazine pouches (3 across front when wearing vest!)
  if (fac.hasVest) {
    for (const px of [-0.16, 0, 0.16]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.07), pouchMat);
      p.position.set(px, 0.21, -0.19);
      upperBody.add(p);
    }
  }
  // Diagonal shoulder straps (when wearing vest)
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.36), bootMat);
  strapL.position.set(-0.18, 0.56, 0);
  strapL.visible = fac.hasVest;
  const strapR = strapL.clone();
  strapR.position.x = 0.18;
  strapR.visible = fac.hasVest;
  // High collar (tactical vests & Arctic hoodie)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 10), isCT ? balaMat : uniformMat);
  collar.position.y = 0.66;

  // Rounded tactical shoulder pauldrons
  const shL = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.24), uniformMat);
  shL.position.set(-0.34, 0.54, -0.02);
  const shR = shL.clone();
  shR.position.x = 0.34;

  // Sculpted two-segment arms (bare forearms on Phoenix & Guerilla!) + gloved hands
  const armMat = fac.bareArms ? skinMat : uniformMat;
  const sleeveMatArm = (fac.name === 'PHOENIX') ? uniformMat : armMat;
  const armL = new THREE.Group();
  armL.position.set(-0.32, 0.48, -0.02);
  const uArmL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 0.15), sleeveMatArm);
  uArmL.position.set(0, -0.1, -0.12);
  uArmL.rotation.x = 0.9;
  const fArmL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), armMat);
  fArmL.position.set(0.15, -0.12, -0.34);
  fArmL.rotation.set(1.45, 0, -0.58);
  const gHandL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.11), gloveMat);
  gHandL.position.set(0.24, -0.12, -0.46);
  armL.add(uArmL, fArmL, gHandL);

  const armR = new THREE.Group();
  armR.position.set(0.32, 0.48, -0.02);
  const uArmR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 0.15), sleeveMatArm);
  uArmR.position.set(0, -0.1, -0.1);
  uArmR.rotation.x = 0.85;
  const fArmR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.13), armMat);
  fArmR.position.set(-0.04, -0.12, -0.26);
  fArmR.rotation.set(1.48, 0, 0.16);
  const gHandR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.11), gloveMat);
  gHandR.position.set(-0.06, -0.13, -0.36);
  armR.add(uArmR, fArmR, gHandR);

  // Head with authentic CS 1.6 CT faction headgear!
  const head = new THREE.Group();
  head.position.y = 0.88;

  if (isCT) {
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), balaMat);
    cranium.castShadow = true;
    head.add(cranium);

    if (fac.gasMask) {
      // Iconic SAS twin-round gas mask + snout + side filter canister!
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.24, 0.37), uniformMat);
      hood.position.set(0, 0.08, 0.02);
      const lensGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.04, 14);
      const rimGeo = new THREE.TorusGeometry(0.068, 0.012, 6, 14);
      for (const lx of [-0.085, 0.085]) {
        const l = new THREE.Mesh(lensGeo, lensGlass);
        l.rotation.x = Math.PI / 2;
        l.position.set(lx, 0.03, -0.175);
        const r = new THREE.Mesh(rimGeo, rimMat);
        r.position.set(lx, 0.03, -0.195);
        head.add(l, r);
      }
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.11, 10), balaMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, -0.075, -0.2);
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 10), rimMat);
      canister.rotation.z = Math.PI / 2;
      canister.position.set(-0.14, -0.09, -0.16);
      head.add(hood, snout, canister);
    } else {
      // Visible eye-strip skin inside balaclava cutout (GSG-9, GIGN, SEAL)
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.085, 0.04), skinMat);
      eyes.position.set(0, 0.035, -0.162);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.024, 0.05), balaMat);
      brow.position.set(0, 0.068, -0.168);
      head.add(eyes, brow);

      if (fac.name === 'GSG9') {
        const camoMat = new THREE.MeshStandardMaterial({ map: makeDesertCamoTexture(THREE), roughness: 0.72 });
        const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.21, 0.4), camoMat);
        helmet.position.set(0, 0.125, 0.01);
        const goggleStrap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.41), bootMat);
        goggleStrap.position.set(0, 0.09, 0.0);
        const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.08), lensGlass);
        goggles.position.set(0, 0.095, -0.195);
        head.add(helmet, goggleStrap, goggles);
      } else if (fac.name === 'SEAL') {
        const helmMat = new THREE.MeshStandardMaterial({ color: fac.helm, roughness: 0.7 });
        const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), helmMat);
        helmet.position.set(0, 0.12, 0.01);
        const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.06), bootMat);
        nvgMount.position.set(0, 0.14, -0.21);
        head.add(helmet, nvgMount);
      }
      // GIGN wears the clean iconic tight black balaclava!
    }
  } else {
    // 4 iconic CS 1.6 Terrorist headgears matching the uploaded reference lineup!
    if (fac.name === 'PHOENIX' || fac.name === 'ARCTIC') {
      const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), balaMat);
      cranium.castShadow = true;
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.085, 0.04), skinMat);
      eyes.position.set(0, 0.035, -0.162);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.024, 0.05), balaMat);
      brow.position.set(0, 0.068, -0.168);
      head.add(cranium, eyes, brow);
      if (fac.name === 'ARCTIC') {
        const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.11, 0.38), uniformMat);
        hoodCollar.position.set(0, -0.15, 0.04);
        head.add(hoodCollar);
      }
    } else if (fac.name === 'LEET') {
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x241d15, roughness: 0.9 });
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
      skull.castShadow = true;
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.36), hairMat);
      hair.position.set(0, 0.16, 0.01);
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.075, 0.06), bootMat);
      shades.position.set(0, 0.04, -0.165);
      head.add(skull, hair, shades);
    } else {
      // GUERILLA: dark hair + iconic red bandana + jawline stubble!
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x221b14, roughness: 0.9 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0xc42820, roughness: 0.78 });
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
      skull.castShadow = true;
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), hairMat);
      hair.position.set(0, 0.16, 0.01);
      const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.095, 0.37), redMat);
      bandana.position.set(0, 0.1, 0);
      const stubble = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 0.18), hairMat);
      stubble.position.set(0, -0.12, -0.09);
      head.add(skull, hair, bandana, stubble);
    }
  }

  const bombPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x556028, roughness: 0.7 })
  );
  bombPack.position.set(0, 0.34, 0.24);
  const bombLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  bombLed.position.set(0, 0.04, 0.08);
  bombPack.add(bombLed);
  bombPack.visible = false;

  const gun = isCT ? buildM4Prop(THREE) : buildWeaponProp(THREE, 'ak47');
  gun.position.set(0.22, 0.37, -0.4);
  gun.scale.setScalar(0.95);

  upperBody.add(torso, vest, vestBack, strapL, strapR, collar, shL, shR, armL, armR, head, bombPack, gun);

  // Knee-jointed articulated legs with knee pads, thigh holster & tall combat boots!
  function makeLeg(x, hasHolster) {
    const hip = new THREE.Group();
    hip.position.set(x, -0.02, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.35, 0.23), pantMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hip.add(thigh);

    if (fac.hasHolster && hasHolster) {
      const hStrap = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.25), bootMat);
      hStrap.position.y = -0.18;
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.11), bootMat);
      holster.position.set(0.14, -0.18, 0.0);
      const pistolButt = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.09), rimMat);
      pistolButt.position.set(0.14, -0.07, 0.02);
      hip.add(hStrap, holster, pistolButt);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.13, 0.07), bootMat);
    kneePad.position.set(0, -0.02, -0.11);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.25, 0.21), pantMat);
    shin.position.y = -0.12;
    shin.castShadow = true;
    // Tall laced combat boot
    const bootShaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.23), bootMat);
    bootShaft.position.set(0, -0.25, -0.01);
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.33), bootMat);
    bootFoot.position.set(0, -0.35, -0.05);
    knee.add(kneePad, shin, bootShaft, bootFoot);
    hip.add(knee);
    return { hip, knee };
  }
  const legLObj = makeLeg(-0.145, false);
  const legRObj = makeLeg(0.145, true);
  hips.add(legLObj.hip, legRObj.hip);

  return {
    group,
    hips,
    upperBody,
    head,
    legL: legLObj.hip,
    legR: legRObj.hip,
    kneeL: legLObj.knee,
    kneeR: legRObj.knee,
    armL,
    armR,
    torso,
    vest,
    gun,
    bombPack,
    faction: fac.name,
    animState: {
      blend: 0,
      turnTwist: 0,
      turnLean: 0,
      phase: 0,
      facingYaw: 0,
      crouchBlend: 0
    }
  };
}

// Wrap angle delta into [-PI, PI] for smooth shortest-path turning
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function animateCharacter(model, {
  targetYaw = 0,
  pitch = 0,
  speed = 0,
  dt = 0.016,
  time = 0,
  crouch = false,
  grounded = true,
  spinAngle = null
}) {
  const st = model.animState;
  const clampDt = Math.min(0.06, dt);

  // Smooth shortest-path body turning + shoulder lead twist + slight banking lean
  const yawDiff = wrapAngle(targetYaw - st.facingYaw);
  const turnSpeed = Math.min(1, clampDt * 12);
  st.facingYaw = wrapAngle(st.facingYaw + yawDiff * turnSpeed);

  const desiredTwist = Math.max(-0.42, Math.min(0.42, yawDiff * 0.85));
  const desiredLean = Math.max(-0.12, Math.min(0.12, -yawDiff * 0.25));
  st.turnTwist += (desiredTwist - st.turnTwist) * Math.min(1, clampDt * 10);
  st.turnLean += (desiredLean - st.turnLean) * Math.min(1, clampDt * 9);

  if (spinAngle !== null) {
    model.group.rotation.y = spinAngle;
  } else {
    model.group.rotation.y = st.facingYaw;
  }

  // Smooth locomotion blend (0 = idle, 1 = full run)
  const targetBlend = Math.min(1, speed / 6.2);
  st.blend += (targetBlend - st.blend) * Math.min(1, clampDt * 10);
  st.crouchBlend += ((crouch ? 1 : 0) - st.crouchBlend) * Math.min(1, clampDt * 12);

  // Stride phase scales naturally with actual movement speed
  if (st.blend > 0.03 && grounded) {
    st.phase += speed * clampDt * 1.95;
  }

  const s = Math.sin(st.phase);
  const c = Math.cos(st.phase);
  const absS = Math.abs(s);

  // Hip vertical bounce (double-step rhythm) & crouch drop
  const walkBounce = absS * 0.075 * st.blend;
  const breath = Math.sin(time * 2.2) * 0.015 * (1 - st.blend);
  model.hips.position.y = 0.74 - st.crouchBlend * 0.24 + walkBounce + breath;

  // Knee-jointed leg swing (thigh swings forward/back, knee bends naturally on lift/back-swing!)
  const strideAmp = 0.72 * st.blend;
  const airPose = grounded ? 0 : 1;
  model.legL.rotation.x = s * strideAmp - st.crouchBlend * 0.45 - airPose * 0.35;
  model.legR.rotation.x = -s * strideAmp - st.crouchBlend * 0.45 + airPose * 0.18;
  model.kneeL.rotation.x = Math.max(0, -c) * 0.85 * st.blend + st.crouchBlend * 0.75 + airPose * 0.65;
  model.kneeR.rotation.x = Math.max(0, c) * 0.85 * st.blend + st.crouchBlend * 0.75 + airPose * 0.35;

  // Upper body: forward run lean, counter-twist stride, turn twist & banking tilt
  const forwardLean = 0.14 * st.blend + st.crouchBlend * 0.18;
  const torsoTwist = s * 0.1 * st.blend + st.turnTwist;
  model.upperBody.rotation.set(forwardLean, torsoTwist, st.turnLean);

  // Slight weapon & arm cadence matching the stride
  if (model.gun) {
    model.gun.position.y = 0.38 + Math.sin(st.phase * 2) * 0.02 * st.blend + breath;
    model.gun.rotation.x = Math.max(-0.55, Math.min(0.55, pitch * 0.65));
  }

  // Head tracks aim pitch smoothly and looks into turns slightly before hips
  model.head.rotation.x = Math.max(-0.6, Math.min(0.6, pitch * 0.7));
  model.head.rotation.y = st.turnTwist * 0.55;
}
