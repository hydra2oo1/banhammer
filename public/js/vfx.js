// Zero-allocation pooled real-time VFX system (sparks, dust puffs, tracers, 5-beat C4 explosion, sky dome)

export function createSkyDome(THREE) {
  const skyGeo = new THREE.SphereGeometry(165, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x2a75c7) },
      uMidColor: { value: new THREE.Color(0x8bc2e8) },
      uHorizonColor: { value: new THREE.Color(0xf2d7b0) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.62, -0.35).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos + vec3(1e-5));
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));
        float sunAmt = max(0.0, dot(dir, uSunDir));
        col += vec3(1.0, 0.92, 0.72) * pow(max(0.0001, sunAmt), 120.0) * 1.4;
        col += vec3(1.0, 0.84, 0.56) * pow(max(0.0001, sunAmt), 12.0) * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export class VfxManager {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;
    this.trauma = 0;

    // Pooled dynamic point light (muzzle flash / explosion)
    this.flashLight = new THREE.PointLight(0xffb84d, 0, 18);
    this.flashLife = 0;
    scene.add(this.flashLight);

    // Pooled burst particles (sparks, dust, blood, debris)
    this.particles = [];
    const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.poolSize = 90;
    for (let i = 0; i < this.poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd266, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.3,
        gravity: 16,
        scaleBase: 1
      });
    }
    this.cursor = 0;

    // 5-beat C4 Explosion Shockwave Dome + Fireball core
    this.shockwave = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffd89c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.shockwave.visible = false;
    scene.add(this.shockwave);

    this.fireball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    this.fireball.visible = false;
    scene.add(this.fireball);
    this.expTime = -1;

    // Pooled razor-thin tapered traveling bullet tracers (zero per-shot geometry allocs)
    this.tracers = [];
    this.tracerGeo = new THREE.CylinderGeometry(0.0055, 0.0015, 1, 5, 1, true);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.tracerPoolSize = 32;
    this.tracerCursor = 0;
    for (let i = 0; i < this.tracerPoolSize; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(0xffe066) },
          uOpacity: { value: 0.0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float t = clamp(vUv.y, 0.0, 1.0);
            float tail = pow(max(t, 0.0001), 2.1);
            float tipFade = smoothstep(1.0, 0.90, t);
            float alpha = tail * tipFade * uOpacity;
            vec3 col = mix(uColor, vec3(1.0, 0.97, 0.88), smoothstep(0.55, 0.98, t));
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      const mesh = new THREE.Mesh(this.tracerGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracers.push({
        mesh,
        mat,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        dist: 0,
        streakLen: 0,
        progress: 1,
        duration: 0.05
      });
    }
  }

  addTrauma(amt) {
    this.trauma = Math.min(1.0, this.trauma + amt);
  }

  triggerMuzzleLight(pos, color = 0xffc45a, intensity = 5.5, dur = 0.055) {
    this.flashLight.position.copy(pos);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = intensity;
    this.flashLife = dur;
  }

  spawnTracer(from, to, color = 0xffe066) {
    const dist = from.distanceTo(to);
    if (dist < 0.25) return;

    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracerPoolSize;

    t.from.copy(from);
    t.to.copy(to);
    t.dir.copy(to).sub(from).divideScalar(dist);
    t.dist = dist;
    // Fast short streak that zips to the target instead of lingering as a full-length rod
    t.streakLen = Math.min(dist, Math.max(2.2, Math.min(7.5, dist * 0.28)));
    // High-speed flight (clamped tight so flicking/strafing never leaves trails hanging behind)
    t.duration = Math.max(0.032, Math.min(0.085, dist / 260));
    t.progress = 0;

    t.mat.uniforms.uColor.value.setHex(color);
    t.mat.uniforms.uOpacity.value = 0.82;
    t.mesh.scale.set(1, 1, t.streakLen);
    t.mesh.position.copy(from).addScaledVector(t.dir, t.streakLen * 0.5);
    t.mesh.lookAt(to);
    t.mesh.visible = true;
  }

  spawnImpact(pos, isHit = false, count = 6) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.poolSize;
      p.mesh.position.copy(pos);
      p.mesh.visible = true;
      p.mesh.material.color.setHex(isHit ? (i % 2 === 0 ? 0xff2222 : 0xaa0000) : (i % 2 === 0 ? 0xffe099 : 0xc4a472));
      p.mesh.material.opacity = 1;
      p.vel.set(
        (Math.random() - 0.5) * (isHit ? 6.5 : 5.0),
        Math.random() * 4.5 + 1.2,
        (Math.random() - 0.5) * (isHit ? 6.5 : 5.0)
      );
      p.life = isHit ? 0.28 : 0.36;
      p.maxLife = p.life;
      p.gravity = isHit ? 14 : 11;
      p.scaleBase = isHit ? 1.1 : 1.3;
      p.mesh.scale.setScalar(p.scaleBase);
    }
  }

  triggerExplosion(pos) {
    this.expTime = 0;
    this.shockwave.position.copy(pos);
    this.fireball.position.copy(pos).add(new this.THREE.Vector3(0, 0.8, 0));
    this.shockwave.visible = true;
    this.fireball.visible = true;
    this.triggerMuzzleLight(pos, 0xff7722, 22, 0.65);
    this.addTrauma(0.95);

    // Big radial debris & ember burst
    for (let i = 0; i < 36; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.poolSize;
      p.mesh.position.copy(pos).add(new this.THREE.Vector3(0, 0.5, 0));
      p.mesh.visible = true;
      const colors = [0xffaa33, 0xff4411, 0x3b3530, 0xffee88];
      p.mesh.material.color.setHex(colors[i % colors.length]);
      p.mesh.material.opacity = 1;
      const ang = (i / 36) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 6 + Math.random() * 14;
      p.vel.set(Math.cos(ang) * spd, 5 + Math.random() * 11, Math.sin(ang) * spd);
      p.life = 0.8 + Math.random() * 0.5;
      p.maxLife = p.life;
      p.gravity = 15;
      p.scaleBase = 2.4 + Math.random() * 2.0;
      p.mesh.scale.setScalar(p.scaleBase);
    }
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.flashLife > 0) {
      this.flashLife -= dt;
      if (this.flashLife <= 0) this.flashLight.intensity = 0;
    }

    // Update burst particles
    for (let i = 0; i < this.poolSize; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio;
      p.mesh.scale.setScalar(p.scaleBase * (0.4 + 0.6 * ratio));
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
    }

    // Update pooled traveling bullet tracers
    for (let i = 0; i < this.tracerPoolSize; i++) {
      const t = this.tracers[i];
      if (!t.mesh.visible) continue;
      t.progress += dt / t.duration;
      if (t.progress >= 1.0) {
        t.mesh.visible = false;
        continue;
      }
      // Lead tip travels from muzzle to impact; clamp tail cleanly behind muzzle & target
      const headDist = Math.min(t.dist, t.streakLen * 0.4 + t.progress * (t.dist + t.streakLen * 0.1));
      const tailDist = Math.max(0, headDist - t.streakLen);
      const len = headDist - tailDist;
      if (len <= 0.08) {
        t.mesh.visible = false;
        continue;
      }
      t.mesh.scale.set(1, 1, len);
      t.mesh.position.copy(t.from).addScaledVector(t.dir, tailDist + len * 0.5);
      const fadeOut = t.progress > 0.65 ? (1.0 - t.progress) / 0.35 : 1.0;
      t.mat.uniforms.uOpacity.value = 0.82 * fadeOut;
    }

    // Update 5-beat C4 explosion
    if (this.expTime >= 0) {
      this.expTime += dt;
      const t = this.expTime;
      const swScale = 1 + t * 28;
      this.shockwave.scale.set(swScale, swScale * 0.55, swScale);
      this.shockwave.material.opacity = Math.max(0, 0.55 * (1 - t / 0.65));

      const fbScale = 1.5 + t * 14;
      this.fireball.scale.setScalar(fbScale);
      this.fireball.rotation.y += dt * 2.4;
      this.fireball.material.opacity = Math.max(0, 0.9 * (1 - t / 0.85));
      this.fireball.material.color.setHex(t < 0.2 ? 0xffdd77 : (t < 0.45 ? 0xff5511 : 0x3a322d));

      if (t > 0.9) {
        this.expTime = -1;
        this.shockwave.visible = false;
        this.fireball.visible = false;
      }
    }
  }
}
