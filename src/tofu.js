(function () {
  window.TofuGame = window.TofuGame || {};

  // ---- 2D Convex Polygon Slicing Helpers (CCW vertices in XY plane) ----
  function makeRectPoly(halfW, height) {
    return [
      { x: -halfW, y: 0 },
      { x: halfW, y: 0 },
      { x: halfW, y: height },
      { x: -halfW, y: height }
    ];
  }

  function polyArea(poly) {
    if (!poly || poly.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      sum += a.x * b.y - b.x * a.y;
    }
    return Math.abs(sum) * 0.5;
  }

  function polyStats(poly) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let cx = 0, cy = 0, signed = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
      const cross = a.x * b.y - b.x * a.y;
      signed += cross;
      cx += (a.x + b.x) * cross;
      cy += (a.y + b.y) * cross;
    }
    const denom = 3 * signed;
    if (Math.abs(denom) > 1e-6) {
      cx /= denom;
      cy /= denom;
    } else {
      cx = (minX + maxX) * 0.5;
      cy = (minY + maxY) * 0.5;
    }
    return { area: Math.abs(signed) * 0.5, cx, cy, minX, maxX, minY, maxY };
  }

  function clipPolyHalfPlane(poly, px, py, nx, ny, keepPositive) {
    const out = [];
    const n = poly.length;
    if (n < 3) return out;
    const sign = keepPositive ? 1 : -1;
    const eps = 1e-5;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const da = ((a.x - px) * nx + (a.y - py) * ny) * sign;
      const db = ((b.x - px) * nx + (b.y - py) * ny) * sign;
      const aIn = da >= -eps;
      const bIn = db >= -eps;
      if (aIn && bIn) {
        out.push({ x: b.x, y: b.y });
      } else if (aIn && !bIn) {
        const t = da / (da - db);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      } else if (!aIn && bIn) {
        const t = da / (da - db);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        out.push({ x: b.x, y: b.y });
      }
    }
    return out;
  }

  function buildExtrudedPolyGeo(poly, depth, baseHalfW, baseH, offsetX, offsetY) {
    const shape = new THREE.Shape();
    shape.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) {
      shape.lineTo(poly[i].x, poly[i].y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 1
    });
    geo.translate(0, 0, -depth * 0.5);

    // Remap UVs from normalized (x, y) coordinates so textures stay aligned across slices!
    const hw = baseHalfW || 0.42;
    const hh = baseH || 0.84;
    const ox = offsetX || 0;
    const oy = offsetY || 0;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    if (pos && uv) {
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i) + ox;
        const py = pos.getY(i) + oy;
        const u = Math.max(0, Math.min(1, (px + hw) / (hw * 2)));
        const v = Math.max(0, Math.min(1, py / hh));
        uv.setXY(i, u, v);
      }
      uv.needsUpdate = true;
    }

    geo.computeVertexNormals();
    return geo;
  }

  function makeCanvasTex(size, drawFn) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeSparkleTexture() {
    return makeCanvasTex(64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(32, 4);
      ctx.lineTo(36, 28);
      ctx.lineTo(60, 32);
      ctx.lineTo(36, 36);
      ctx.lineTo(32, 60);
      ctx.lineTo(28, 36);
      ctx.lineTo(4, 32);
      ctx.lineTo(28, 28);
      ctx.closePath();
      ctx.fill();
    });
  }

  function buildSkinTextures() {
    return {
      matcha: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#8bc34a';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
          const x = (i * 97) % w;
          const y = (i * 53) % h;
          const r = 1.2 + (i % 3) * 1.1;
          ctx.fillStyle = i % 3 === 0 ? '#33691e' : (i % 2 === 0 ? '#558b2f' : '#c5e1a5');
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }),
      sesame: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#62676d';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 360; i++) {
          const x = (i * 71) % w;
          const y = (i * 113) % h;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((i * 0.7) % Math.PI);
          ctx.fillStyle = i % 5 === 0 ? '#e5e0d5' : '#1f2328';
          ctx.beginPath();
          ctx.ellipse(0, 0, 3.8, 2.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }),
      tamago: makeCanvasTex(256, (ctx, w, h) => {
        const layers = 8;
        const lh = h / layers;
        for (let i = 0; i < layers; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ffd54f' : '#ffca28';
          ctx.fillRect(0, i * lh, w, lh);
          ctx.fillStyle = 'rgba(217, 119, 6, 0.25)';
          ctx.fillRect(0, i * lh + lh - 3, w, 3);
        }
      }),
      rice: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#fcf9f2';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          const x = (i * 43) % w;
          const y = (i * 89) % h;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((i * 1.3) % Math.PI);
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ede6d8';
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }),
      salmon: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#ff7e52');
        g.addColorStop(1, '#f45d31');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255, 240, 228, 0.72)';
        ctx.lineWidth = 8;
        for (let i = -1; i < 8; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * 38);
          ctx.bezierCurveTo(w * 0.35, i * 38 + 20, w * 0.65, i * 38 - 16, w, i * 38 + 26);
          ctx.stroke();
        }
      }),
      tuna: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#e03e4b');
        g.addColorStop(0.5, '#c92a38');
        g.addColorStop(1, '#a61e2b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255, 196, 204, 0.25)';
        ctx.lineWidth = 4;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * 32);
          ctx.quadraticCurveTo(w * 0.5, i * 32 + 12, w, i * 32 - 8);
          ctx.stroke();
        }
      }),
      agedashi: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#d99b4c';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 480; i++) {
          const x = (i * 83) % w;
          const y = (i * 61) % h;
          const r = 2 + (i % 5);
          ctx.fillStyle = i % 3 === 0 ? '#a96b24' : (i % 2 === 0 ? '#e5b067' : '#c78436');
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }),
      wagyu: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#992228';
        ctx.fillRect(0, 0, w, h);
        // Lush A5 white marbling veins
        ctx.strokeStyle = 'rgba(252, 224, 224, 0.78)';
        for (let i = 0; i < 18; i++) {
          ctx.lineWidth = 2.5 + (i % 3) * 2.2;
          ctx.beginPath();
          let x = (i * 37) % w;
          let y = (i * 29) % h;
          ctx.moveTo(x, y);
          for (let s = 0; s < 5; s++) {
            x += Math.sin(i * 1.9 + s * 1.4) * 34;
            y += 28;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }),
      goldLeaf: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#f59e0b');
        g.addColorStop(0.35, '#fde047');
        g.addColorStop(0.65, '#facc15');
        g.addColorStop(1, '#d97706');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          const x = (i * 59) % w;
          const y = (i * 97) % h;
          const s = 12 + (i % 20);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,205,0.22)' : 'rgba(180,100,10,0.16)';
          ctx.fillRect(x, y, s, s * 0.7);
        }
      }),
      // Composite profile textures so sliced blocks & flying wedges retain full layered skins!
      nigiriSalmonProfile: makeCanvasTex(256, (ctx, w, h) => {
        // Note: canvas Y=0 is top (v=1), Y=h is bottom (v=0)
        // Top 38%: Salmon with fat stripes
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.42);
        g.addColorStop(0, '#ff8559');
        g.addColorStop(1, '#f45d31');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h * 0.4);
        ctx.strokeStyle = 'rgba(255, 240, 228, 0.78)';
        ctx.lineWidth = 7;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * 20);
          ctx.quadraticCurveTo(w * 0.5, i * 20 + 10, w, i * 20 - 6);
          ctx.stroke();
        }
        // Bottom 60%: Rice
        ctx.fillStyle = '#fcf9f2';
        ctx.fillRect(0, h * 0.4, w, h * 0.6);
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e6dcc8';
          ctx.beginPath();
          ctx.ellipse((i * 43) % w, h * 0.42 + ((i * 71) % (h * 0.56)), 8, 4, (i * 0.9) % Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        // Center nori band
        ctx.fillStyle = '#1e2b1d';
        ctx.fillRect(w * 0.37, 0, w * 0.26, h);
      }),
      nigiriTunaProfile: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.42);
        g.addColorStop(0, '#e63946');
        g.addColorStop(1, '#a61e2b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h * 0.4);
        ctx.strokeStyle = 'rgba(255, 200, 210, 0.3)';
        ctx.lineWidth = 4;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * 22);
          ctx.quadraticCurveTo(w * 0.5, i * 22 + 8, w, i * 22 - 4);
          ctx.stroke();
        }
        ctx.fillStyle = '#fcf9f2';
        ctx.fillRect(0, h * 0.4, w, h * 0.6);
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#e6dcc8';
          ctx.beginPath();
          ctx.ellipse((i * 47) % w, h * 0.42 + ((i * 67) % (h * 0.56)), 8, 4, (i * 1.1) % Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#1e2b1d';
        ctx.fillRect(w * 0.38, 0, w * 0.24, h);
      }),
      tamagoProfile: makeCanvasTex(256, (ctx, w, h) => {
        const layers = 8;
        const lh = h / layers;
        for (let i = 0; i < layers; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ffd54f' : '#ffca28';
          ctx.fillRect(0, i * lh, w, lh);
          ctx.fillStyle = 'rgba(217, 119, 6, 0.28)';
          ctx.fillRect(0, i * lh + lh - 3, w, 3);
        }
        ctx.fillStyle = '#1e2b1d';
        ctx.fillRect(w * 0.33, 0, w * 0.34, h);
      }),
      sakuraProfile: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#f8a5c2';
        ctx.fillRect(0, 0, w, h);
        // Subtle mochi highlight
        ctx.fillStyle = 'rgba(255, 232, 240, 0.5)';
        ctx.fillRect(0, 0, w, h * 0.22);
        // Green sakura leaf wrapping bottom 44%
        ctx.fillStyle = '#558b2f';
        ctx.fillRect(0, h * 0.56, w, h * 0.44);
        ctx.strokeStyle = '#33691e';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(w * (i / 6), h);
          ctx.lineTo(w * ((i + 0.6) / 6), h * 0.58);
          ctx.stroke();
        }
      }),
      cyberProfile: makeCanvasTex(256, (ctx, w, h) => {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 5;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        for (let i = 1; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo((w * i) / 4, 0);
          ctx.lineTo((w * i) / 4, h);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, (h * i) / 4);
          ctx.lineTo(w, (h * i) / 4);
          ctx.stroke();
        }
      }),
      jadeProfile: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, w * 0.72);
        g.addColorStop(0, '#5eead4');
        g.addColorStop(0.55, '#14b8a6');
        g.addColorStop(1, '#0f766e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }),
      diamondProfile: makeCanvasTex(256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#e0f2fe');
        g.addColorStop(0.45, '#7dd3fc');
        g.addColorStop(1, '#38bdf8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.25); ctx.lineTo(w * 0.55, 0);
        ctx.moveTo(w * 0.15, h); ctx.lineTo(w, h * 0.35);
        ctx.moveTo(0, h * 0.7); ctx.lineTo(w * 0.7, h * 0.1);
        ctx.stroke();
      }),
      sparkle: makeSparkleTexture()
    };
  }

  class PlayerTofu {
    constructor(scene) {
      this.scene = scene;
      const CONFIG = window.TofuGame.CONFIG;
      this.baseZ = CONFIG ? CONFIG.PLAYER_Z : 4.2;
      this.maxX = CONFIG ? CONFIG.PLAYER_MAX_X : 2.45;
      this.baseHalfW = CONFIG ? CONFIG.PLAYER_HALF_W : 0.42;
      this.moveSpeed = CONFIG ? CONFIG.PLAYER_SPEED : 7.4;
      this.jumpVel = CONFIG ? CONFIG.PLAYER_JUMP_VEL : 6.2;
      this.gravity = CONFIG ? CONFIG.GRAVITY : 18.0;

      // Full tofu base dimensions
      this.baseW = this.baseHalfW * 2;
      this.baseH = 0.84;
      this.baseD = 0.84;

      // State
      this.posX = 0;
      this.posY = 0; // height of bottom face above board (y = 0)
      this.velX = 0;
      this.velY = 0;
      this.grounded = true;
      this.targetDir = 0;
      this.integrity = 100;
      this.invulnTimer = 0;
      this.hitFlashTimer = 0;
      this.shieldCharges = 0;
      this.shieldFlashTimer = 0;
      this.elapsed = 0;

      // Visual spring/squash state
      this.squashX = 1;
      this.squashY = 1;
      this.squashZ = 1;
      this.leanZ = 0;
      this.skinId = 'silken_tofu';
      this.skinSliceColor = 0xfaf6ee;

      // Dynamic VFX pools
      this.slices = [];
      this.particles = [];
      this.rippleRings = [];
      this.burstSphereGeo = new THREE.SphereGeometry(0.065, 6, 6);

      this.textures = buildSkinTextures();

      // Root group sits on board at (posX, posY, baseZ)
      this.root = new THREE.Group();
      this.root.position.set(0, 0, this.baseZ);
      if (this.scene) this.scene.add(this.root);

      // Ground contact shadow right on board y = 0.008
      const shadowGeo = new THREE.CircleGeometry(0.56, 20);
      this.shadowMat = new THREE.MeshBasicMaterial({
        color: 0x3b2310,
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      });
      this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
      this.shadowMesh.rotation.x = -Math.PI / 2;
      this.shadowMesh.position.set(0, 0.009, this.baseZ);
      if (this.scene) this.scene.add(this.shadowMesh);

      // Scale pivot kept at bottom center (y = 0) so tofu stays flush on board!
      this.visualPivot = new THREE.Group();
      this.root.add(this.visualPivot);

      this.skinGroup = new THREE.Group();
      this.visualPivot.add(this.skinGroup);

      // Live directional slicing state
      this.poly = makeRectPoly(this.baseHalfW, this.baseH);
      this.fullArea = polyArea(this.poly);
      this.isSliced = false;
      this.slicedBodyGroup = new THREE.Group();
      this.slicedBodyGroup.visible = false;
      this.visualPivot.add(this.slicedBodyGroup);
      this.slicedMesh = null;
      this.slicedMats = [];
      this.slicedFaceGroup = null;
      this.slicedWheelAnchor = null;
      this.cutFlashes = [];
      this.skinBodyMatInfo = { color: 0xfaf6ee, roughness: 0.38, metalness: 0.04, cutColor: 0xfffaf0 };

      // Track skin materials so we can flash them on hit
      this.skinFlashMaterials = [];
      this.dharmaWheel = null;
      this.sparkleSprites = [];
      this.cyberEdges = null;
      this.jadeCore = null;

      // Build persistent shield visual outside skinGroup
      this._buildShieldVisual();

      this.applySkin(this.skinId);
    }

    _buildShieldVisual() {
      this.shieldGroup = new THREE.Group();
      this.shieldGroup.visible = false;
      this.shieldGroup.position.set(0, this.baseH * 0.52, 0);

      this.shieldOuterMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
        metalness: 0.2,
        depthWrite: false
      });
      this.shieldSphere = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.76, 1),
        this.shieldOuterMat
      );
      this.shieldGroup.add(this.shieldSphere);

      this.shieldWireMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
        depthWrite: false
      });
      this.shieldWire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.79, 1),
        this.shieldWireMat
      );
      this.shieldGroup.add(this.shieldWire);

      // Extra bright ring visible when charges >= 2
      this.shieldRingMat = new THREE.MeshBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.shieldRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.032, 8, 32),
        this.shieldRingMat
      );
      this.shieldRing.rotation.x = Math.PI / 2;
      this.shieldRing.visible = false;
      this.shieldGroup.add(this.shieldRing);

      this.root.add(this.shieldGroup);
    }

    _clearSkinGroup() {
      if (this.dharmaWheel && this.dharmaWheel.parent) {
        this.dharmaWheel.parent.remove(this.dharmaWheel);
      }
      if (this.sparkleSprites && this.sparkleSprites.length) {
        for (let i = 0; i < this.sparkleSprites.length; i++) {
          const sp = this.sparkleSprites[i];
          if (sp && sp.sprite && sp.sprite.parent) {
            sp.sprite.parent.remove(sp.sprite);
          }
        }
      }
      while (this.skinGroup.children.length > 0) {
        const child = this.skinGroup.children[0];
        this.skinGroup.remove(child);
      }
      this.skinFlashMaterials = [];
      this.dharmaWheel = null;
      this.sparkleSprites = [];
      this.cyberEdges = null;
      this.jadeCore = null;
    }

    _registerMat(mat) {
      this.skinFlashMaterials.push({
        mat: mat,
        baseEmissive: mat.emissive ? mat.emissive.getHex() : 0x000000,
        baseEmissiveInt: mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 0
      });
      return mat;
    }

    _addCuteFace(zPos, yPos, eyeColor, cheekColor) {
      const faceGroup = new THREE.Group();
      faceGroup.position.set(0, yPos, zPos);

      const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor !== undefined ? eyeColor : 0x26201b });
      const eyeGeo = new THREE.SphereGeometry(0.056, 10, 8);
      const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(-0.15, 0.04, 0);
      eyeL.scale.set(1, 1.15, 0.45);
      faceGroup.add(eyeL);

      const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeR.position.set(0.15, 0.04, 0);
      eyeR.scale.set(1, 1.15, 0.45);
      faceGroup.add(eyeR);

      // Tiny glossy eye highlights
      const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const hiGeo = new THREE.SphereGeometry(0.02, 8, 6);
      const hiL = new THREE.Mesh(hiGeo, hiMat);
      hiL.position.set(-0.165, 0.06, 0.022);
      faceGroup.add(hiL);
      const hiR = new THREE.Mesh(hiGeo, hiMat);
      hiR.position.set(0.135, 0.06, 0.022);
      faceGroup.add(hiR);

      // Soft rosy cheeks
      if (cheekColor !== null) {
        const cheekMat = new THREE.MeshBasicMaterial({
          color: cheekColor !== undefined ? cheekColor : 0xff9aa2,
          transparent: true,
          opacity: 0.72
        });
        const cheekGeo = new THREE.CircleGeometry(0.06, 12);
        const cL = new THREE.Mesh(cheekGeo, cheekMat);
        cL.position.set(-0.24, -0.04, 0.01);
        faceGroup.add(cL);
        const cR = new THREE.Mesh(cheekGeo, cheekMat);
        cR.position.set(0.24, -0.04, 0.01);
        faceGroup.add(cR);
      }

      // Cute subtle determined smile
      const mouth = new THREE.Mesh(
        new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI),
        eyeMat
      );
      mouth.position.set(0, -0.035, 0.01);
      mouth.rotation.z = Math.PI;
      faceGroup.add(mouth);

      this.skinGroup.add(faceGroup);
    }

    _addSparkles(colorHex, count, radius) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.sparkle,
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      for (let i = 0; i < count; i++) {
        const s = new THREE.Sprite(mat.clone());
        s.scale.set(0.22, 0.22, 1);
        this.skinGroup.add(s);
        this.sparkleSprites.push({
          sprite: s,
          angle: (i / count) * Math.PI * 2,
          height: 0.18 + (i % 3) * 0.28,
          radius: radius,
          speed: 1.5 + (i % 2) * 0.65,
          phase: i * 1.4
        });
      }
    }

    _buildDharmaWheel() {
      const wheel = new THREE.Group();
      wheel.position.set(0, this.baseH + 0.42, 0);

      const goldMat = this._registerMat(new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.92
      }));

      // Outer golden rim
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.038, 10, 32), goldMat);
      rim.rotation.x = Math.PI / 2;
      rim.castShadow = true;
      wheel.add(rim);

      // Inner hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.075, 16), goldMat);
      wheel.add(hub);

      const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), goldMat);
      hubCap.position.y = 0.04;
      wheel.add(hubCap);

      // 8 spokes + 8 iconic spherical outer handle knobs
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 8), goldMat);
        spoke.rotation.z = Math.PI / 2;
        spoke.rotation.y = a;
        spoke.position.set(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28);
        wheel.add(spoke);

        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), goldMat);
        knob.position.set(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56);
        wheel.add(knob);
      }

      this.skinGroup.add(wheel);
      this.dharmaWheel = wheel;
    }

    applySkin(skinId) {
      const CONFIG = window.TofuGame.CONFIG;
      let skin = CONFIG ? CONFIG.getSkin(skinId) : null;
      // Allow lookup by style name as fallback
      if (CONFIG && skin && skin.id !== skinId) {
        const byStyle = CONFIG.SKINS.find(s => s.style === skinId);
        if (byStyle) skin = byStyle;
      }

      this.skinId = skin ? skin.id : 'silken_tofu';
      const style = skin ? skin.style : 'tofu';
      this.skinSliceColor = skin ? new THREE.Color(skin.color).getHex() : 0xfaf6ee;

      // Full per-skin material presets so sliced tofu & falling wedges preserve the exact skin!
      const tex = this.textures;
      const presets = {
        tofu:          { color: 0xfaf6ee, cutColor: 0xfffaf0, map: null,                    roughness: 0.36, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x2a211b, wireframeAccent: false },
        matcha:        { color: 0xa5d66b, cutColor: 0x9ccc65, map: tex.matcha,              roughness: 0.42, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x223612, wireframeAccent: false },
        sesame:        { color: 0x737980, cutColor: 0x52575c, map: tex.sesame,              roughness: 0.48, metalness: 0.04, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x14171a, wireframeAccent: false },
        tamago:        { color: 0xffe066, cutColor: 0xffd54f, map: tex.tamagoProfile,       roughness: 0.38, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0xfafafa, wireframeAccent: false },
        nigiri_salmon: { color: 0xffffff, cutColor: 0xff9e7d, map: tex.nigiriSalmonProfile, roughness: 0.42, metalness: 0.03, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x26201b, wireframeAccent: false },
        nigiri_tuna:   { color: 0xffffff, cutColor: 0xe85d68, map: tex.nigiriTunaProfile,   roughness: 0.34, metalness: 0.05, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x26201b, wireframeAccent: false },
        agedashi:      { color: 0xe6ad60, cutColor: 0xfaf3e3, map: tex.agedashi,            roughness: 0.72, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x3b2310, wireframeAccent: false },
        sakura:        { color: 0xffffff, cutColor: 0xfcc8da, map: tex.sakuraProfile,       roughness: 0.38, metalness: 0.02, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0x4a1d31, wireframeAccent: false },
        wagyu:         { color: 0xffffff, cutColor: 0xc24145, map: tex.wagyu,               roughness: 0.32, metalness: 0.06, emissive: 0x000000, emissiveIntensity: 0,    transparent: false, opacity: 1.0,  eyeColor: 0xfff5f5, wireframeAccent: false },
        jade:          { color: 0xffffff, cutColor: 0x5eead4, map: tex.jadeProfile,         roughness: 0.16, metalness: 0.18, emissive: 0x0f766e, emissiveIntensity: 0.22, transparent: true,  opacity: 0.88, eyeColor: 0x064e3b, wireframeAccent: false },
        cyber:         { color: 0xffffff, cutColor: 0x22d3ee, map: tex.cyberProfile,        roughness: 0.26, metalness: 0.52, emissive: 0x06b6d4, emissiveIntensity: 0.22, transparent: false, opacity: 1.0,  eyeColor: 0x67e8f9, wireframeAccent: true  },
        diamond:       { color: 0xffffff, cutColor: 0xe0f2fe, map: tex.diamondProfile,      roughness: 0.1,  metalness: 0.38, emissive: 0x38bdf8, emissiveIntensity: 0.18, transparent: true,  opacity: 0.86, eyeColor: 0x0c4a6e, wireframeAccent: false },
        mahoraga:      { color: 0xfff8eb, cutColor: 0xfffdf5, map: null,                    roughness: 0.32, metalness: 0.06, emissive: 0xf59e0b, emissiveIntensity: 0.05, transparent: false, opacity: 1.0,  eyeColor: 0x2a211b, wireframeAccent: false },
        gold_leaf:     { color: 0xffffff, cutColor: 0xfde047, map: tex.goldLeaf,            roughness: 0.18, metalness: 0.84, emissive: 0xd97706, emissiveIntensity: 0.14, transparent: false, opacity: 1.0,  eyeColor: 0x451a03, wireframeAccent: false }
      };
      this.skinBodyMatInfo = presets[style] || presets.tofu;

      this._clearSlicedBody();
      this.poly = makeRectPoly(this.baseHalfW, this.baseH);
      this.isSliced = false;
      this.skinGroup.visible = true;

      this._clearSkinGroup();

      const w = this.baseW;
      const h = this.baseH;
      const d = this.baseD;
      const boxGeo = new THREE.BoxGeometry(w, h, d);
      const noriMat = this._registerMat(new THREE.MeshStandardMaterial({
        color: 0x1e2b1d,
        roughness: 0.78,
        metalness: 0.02
      }));

      switch (style) {
        case 'matcha': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xa5d66b,
            map: this.textures.matcha,
            roughness: 0.42,
            metalness: 0.02
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Tiny matcha powder dusting rim on top
          const topDust = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.92, 0.04, d * 0.92),
            new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 0.9 })
          );
          topDust.position.y = h + 0.015;
          this.skinGroup.add(topDust);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0x223612, 0xf48fb1);
          break;
        }

        case 'sesame': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0x737980,
            map: this.textures.sesame,
            roughness: 0.48,
            metalness: 0.04
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0x14171a, 0xef9a9a);
          break;
        }

        case 'tamago': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xffe066,
            map: this.textures.tamago,
            roughness: 0.38,
            metalness: 0.02
          }));
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.96, d), mat);
          mesh.position.y = h * 0.48;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Classic black nori seaweed belt
          const belt = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h * 1.01, d + 0.04), noriMat);
          belt.position.y = h * 0.48;
          this.skinGroup.add(belt);
          this._addCuteFace(d / 2 + 0.024, h * 0.5, 0xfafafa, 0xf48fb1);
          break;
        }

        case 'nigiri_salmon': {
          // Rice base
          const riceMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.textures.rice,
            roughness: 0.68
          }));
          const rice = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.62, d * 0.94), riceMat);
          rice.position.y = h * 0.31;
          rice.castShadow = true;
          rice.receiveShadow = true;
          this.skinGroup.add(rice);

          // Plump orange salmon topping with fat stripes
          const salmonMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xff8a65,
            map: this.textures.salmon,
            roughness: 0.24,
            metalness: 0.04
          }));
          const top = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, h * 0.4, d * 1.08), salmonMat);
          top.position.y = h * 0.78;
          top.castShadow = true;
          this.skinGroup.add(top);

          // Cute nori wrap band
          const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, h * 0.98, d * 1.11), noriMat);
          band.position.y = h * 0.49;
          this.skinGroup.add(band);
          this._addCuteFace(d * 0.56, h * 0.34, 0x26201b, 0xff8a80);
          break;
        }

        case 'nigiri_tuna': {
          // Rice base
          const riceMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.textures.rice,
            roughness: 0.68
          }));
          const rice = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.62, d * 0.94), riceMat);
          rice.position.y = h * 0.31;
          rice.castShadow = true;
          rice.receiveShadow = true;
          this.skinGroup.add(rice);

          // Glossy crimson tuna topping
          const tunaMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xef4754,
            map: this.textures.tuna,
            roughness: 0.14,
            metalness: 0.08
          }));
          const top = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, h * 0.4, d * 1.08), tunaMat);
          top.position.y = h * 0.78;
          top.castShadow = true;
          this.skinGroup.add(top);

          // Thin nori band
          const band = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, h * 0.98, d * 1.11), noriMat);
          band.position.y = h * 0.49;
          this.skinGroup.add(band);
          this._addCuteFace(d * 0.56, h * 0.34, 0x26201b, 0xff8a80);
          break;
        }

        case 'agedashi': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xe6ad60,
            map: this.textures.agedashi,
            roughness: 0.78,
            metalness: 0.02
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Chopped green scallion bits scattered on top
          const scallionMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.6 });
          const scGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.035, 8);
          const scPositions = [
            [-0.18, 0.02, 0.12],
            [0.14, 0.02, 0.16],
            [0.02, 0.03, -0.14],
            [-0.12, 0.025, -0.18],
            [0.2, 0.02, -0.05]
          ];
          scPositions.forEach((p, idx) => {
            const sc = new THREE.Mesh(scGeo, scallionMat);
            sc.position.set(p[0], h + p[1], p[2]);
            sc.rotation.z = idx * 0.35;
            this.skinGroup.add(sc);
          });

          // Tiny grated ginger tuft
          const ginger = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.12, 8),
            new THREE.MeshStandardMaterial({ color: 0xf4e3b8, roughness: 0.8 })
          );
          ginger.position.set(0.02, h + 0.06, 0.02);
          this.skinGroup.add(ginger);

          this._addCuteFace(d / 2 + 0.008, h * 0.48, 0x3b2310, 0xffab91);
          break;
        }

        case 'sakura': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xf8a5c2,
            roughness: 0.38,
            metalness: 0.02
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Green sakura leaf wrapped around lower half
          const leafMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0x558b2f,
            roughness: 0.62
          }));
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h * 0.44, d + 0.05), leafMat);
          leaf.position.y = h * 0.22;
          this.skinGroup.add(leaf);

          // Tiny 5-petal sakura blossom on top corner
          const petalMat = new THREE.MeshBasicMaterial({ color: 0xffe4ec });
          const blossom = new THREE.Group();
          blossom.position.set(0.24, h + 0.03, 0.2);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            const p = new THREE.Mesh(new THREE.CircleGeometry(0.065, 8), petalMat);
            p.rotation.x = -Math.PI / 2;
            p.position.set(Math.cos(a) * 0.065, 0, Math.sin(a) * 0.065);
            blossom.add(p);
          }
          const center = new THREE.Mesh(
            new THREE.SphereGeometry(0.035, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b })
          );
          blossom.add(center);
          this.skinGroup.add(blossom);

          this._addCuteFace(d / 2 + 0.008, h * 0.62, 0x4a1d31, 0xff6b9d);
          break;
        }

        case 'wagyu': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xc23539,
            map: this.textures.wagyu,
            roughness: 0.28,
            metalness: 0.08
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Sleek gold foil trim edges
          const goldTrim = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            roughness: 0.22,
            metalness: 0.92
          }));
          const trimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.035, 0.05, d + 0.035), goldTrim);
          trimTop.position.y = h - 0.02;
          this.skinGroup.add(trimTop);
          const trimBot = trimTop.clone();
          trimBot.position.y = 0.025;
          this.skinGroup.add(trimBot);

          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0xfff8e1, 0xf59e0b);
          break;
        }

        case 'jade': {
          // Outer translucent emerald jade cube
          const outerMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0x26a69a,
            emissive: 0x0f766e,
            emissiveIntensity: 0.35,
            roughness: 0.14,
            metalness: 0.18,
            transparent: true,
            opacity: 0.82
          }));
          const outer = new THREE.Mesh(boxGeo, outerMat);
          outer.position.y = h / 2;
          outer.castShadow = true;
          this.skinGroup.add(outer);

          // Glowing bright emerald inner core
          const coreMat = new THREE.MeshBasicMaterial({
            color: 0xa7f3d0,
            transparent: true,
            opacity: 0.85
          });
          this.jadeCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
          this.jadeCore.position.y = h / 2;
          this.skinGroup.add(this.jadeCore);

          this._addSparkles(0x6ee7b7, 4, 0.62);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0xe6fffa, null);
          break;
        }

        case 'cyber': {
          // Dark indigo futuristic block
          const bodyMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0x1e1b4b,
            emissive: 0x0e7490,
            emissiveIntensity: 0.25,
            roughness: 0.22,
            metalness: 0.72
          }));
          const body = new THREE.Mesh(boxGeo, bodyMat);
          body.position.y = h / 2;
          body.castShadow = true;
          this.skinGroup.add(body);

          // Bright glowing cyan wireframe edges
          const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.025, h + 0.025, d + 0.025));
          const edgesMat = new THREE.LineBasicMaterial({ color: 0x22d3ee });
          this.cyberEdges = new THREE.LineSegments(edgesGeo, edgesMat);
          this.cyberEdges.position.y = h / 2;
          this.skinGroup.add(this.cyberEdges);

          // Glowing visor eye band
          const visor = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.72, 0.13, 0.04),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee })
          );
          visor.position.set(0, h * 0.56, d / 2 + 0.01);
          this.skinGroup.add(visor);
          break;
        }

        case 'diamond': {
          // Faceted sky-blue crystal block
          const bodyMat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xb3e5fc,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.28,
            roughness: 0.06,
            metalness: 0.42,
            transparent: true,
            opacity: 0.86,
            flatShading: true
          }));
          const mesh = new THREE.Mesh(boxGeo, bodyMat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          this.skinGroup.add(mesh);

          // Inner shimmering octahedron prism
          const inner = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: false, transparent: true, opacity: 0.78 })
          );
          inner.position.y = h / 2;
          this.skinGroup.add(inner);
          this.jadeCore = inner;

          // Bright crystal edge lines
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.012, h + 0.012, d + 0.012)),
            new THREE.LineBasicMaterial({ color: 0xe1f5fe, transparent: true, opacity: 0.85 })
          );
          edges.position.y = h / 2;
          this.skinGroup.add(edges);

          this._addSparkles(0xffffff, 5, 0.68);
          this._addCuteFace(d / 2 + 0.012, h * 0.5, 0x0c4a6e, null);
          break;
        }

        case 'mahoraga': {
          // Pristine sacred silken tofu
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xfffaf0,
            emissive: 0xfef3c7,
            emissiveIntensity: 0.14,
            roughness: 0.26,
            metalness: 0.04
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Iconic rotating 8-spoked golden Dharma wheel hovering above!
          this._buildDharmaWheel();
          this._addSparkles(0xfde047, 4, 0.72);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0x1f2937, 0xfbbf24);
          break;
        }

        case 'gold_leaf': {
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xffd54f,
            map: this.textures.goldLeaf,
            emissive: 0xb45309,
            emissiveIntensity: 0.22,
            roughness: 0.18,
            metalness: 0.94
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          this._addSparkles(0xfef08a, 5, 0.68);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0x451a03, 0xf59e0b);
          break;
        }

        case 'tofu':
        default: {
          // Classic silken white tofu
          const mat = this._registerMat(new THREE.MeshStandardMaterial({
            color: 0xfbf7f0,
            roughness: 0.34,
            metalness: 0.02
          }));
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.y = h / 2;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.skinGroup.add(mesh);

          // Subtle glossy sheen top highlight
          const topSheen = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.96, 0.025, d * 0.96),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, transparent: true, opacity: 0.55 })
          );
          topSheen.position.y = h + 0.006;
          this.skinGroup.add(topSheen);
          this._addCuteFace(d / 2 + 0.008, h * 0.5, 0x2a211b, 0xff9aa2);
          break;
        }
      }

      this._syncIntegrityScale();
    }

    _clearSlicedBody() {
      if (this.slicedBodyGroup) {
        while (this.slicedBodyGroup.children.length > 0) {
          const ch = this.slicedBodyGroup.children[0];
          this.slicedBodyGroup.remove(ch);
          if (ch.traverse) {
            ch.traverse(obj => {
              if (obj.geometry) obj.geometry.dispose();
              if (obj.material && obj !== this.slicedMesh && !Array.isArray(obj.material)) {
                obj.material.dispose();
              }
            });
          } else if (ch.geometry) {
            ch.geometry.dispose();
          }
        }
      }
      if (this.slicedMats && this.slicedMats.length) {
        for (let i = 0; i < this.slicedMats.length; i++) {
          if (this.slicedMats[i]) this.slicedMats[i].dispose();
        }
      }
      this.slicedMats = [];
      this.slicedMesh = null;
      this.slicedFaceGroup = null;
      this.skinFlashMaterials = this.skinFlashMaterials.filter(e => !e.isSliced);
    }

    _rebuildSlicedBody() {
      this._clearSlicedBody();
      if (!this.isSliced || !this.poly || this.poly.length < 3) {
        this.skinGroup.visible = true;
        this.slicedBodyGroup.visible = false;
        return;
      }

      const st = polyStats(this.poly);
      if (st.area < 0.025) {
        this.skinGroup.visible = false;
        this.slicedBodyGroup.visible = false;
        return;
      }

      const info = this.skinBodyMatInfo || { color: this.skinSliceColor, cutColor: 0xfffaf0, roughness: 0.4, metalness: 0.04, emissive: 0, emissiveIntensity: 0 };
      const depth = this.baseD * Math.max(0.72, Math.min(1, st.area / this.fullArea + 0.25));
      const geo = buildExtrudedPolyGeo(this.poly, depth, this.baseHalfW, this.baseH, 0, 0);

      const frontMat = new THREE.MeshStandardMaterial({
        color: info.color,
        map: info.map || null,
        roughness: info.roughness,
        metalness: info.metalness,
        emissive: info.emissive || 0x000000,
        emissiveIntensity: info.emissiveIntensity || 0,
        transparent: Boolean(info.transparent),
        opacity: info.opacity !== undefined ? info.opacity : 1.0
      });
      // Side & fresh cut faces keep the skin texture so the top/sides never turn flat white!
      const cutMat = new THREE.MeshStandardMaterial({
        color: info.map ? info.color : info.cutColor,
        map: info.map || null,
        roughness: Math.max(0.16, info.roughness * 0.78),
        metalness: Math.min(0.6, info.metalness),
        emissive: info.emissive || 0xffffff,
        emissiveIntensity: info.emissive ? Math.max(0.12, info.emissiveIntensity) : 0.1,
        transparent: Boolean(info.transparent),
        opacity: info.opacity !== undefined ? info.opacity : 1.0
      });
      this.slicedMats = [frontMat, cutMat];
      this.skinFlashMaterials.push(
        { mat: frontMat, baseEmissive: info.emissive || 0x000000, baseEmissiveInt: info.emissiveIntensity || 0, isSliced: true },
        { mat: cutMat, baseEmissive: info.emissive || 0xffffff, baseEmissiveInt: info.emissive ? Math.max(0.12, info.emissiveIntensity) : 0.08, isSliced: true }
      );

      this.slicedMesh = new THREE.Mesh(geo, this.slicedMats);
      this.slicedMesh.castShadow = true;
      this.slicedMesh.receiveShadow = true;
      this.slicedBodyGroup.add(this.slicedMesh);

      if (info.wireframeAccent) {
        const edgeMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92 });
        const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
        this.slicedBodyGroup.add(wire);
      }

      // Re-attach a compact cute face centered on the remaining sliced piece
      const w = st.maxX - st.minX;
      const h = st.maxY - st.minY;
      if (w >= 0.24 && h >= 0.22) {
        const face = new THREE.Group();
        const faceZ = depth * 0.5 + 0.022;
        face.position.set(st.cx, Math.max(0.14, st.cy), faceZ);
        const fScale = Math.min(1, Math.min(w / 0.65, h / 0.62));
        face.scale.set(fScale, fScale, 1);

        const eyeMat = new THREE.MeshBasicMaterial({ color: info.eyeColor !== undefined ? info.eyeColor : 0x2a211b });
        const eyeGeo = new THREE.CircleGeometry(0.055, 12);
        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(-0.14, 0.03, 0);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(0.14, 0.03, 0);
        face.add(lEye, rEye);

        const mouthGeo = new THREE.CircleGeometry(0.04, 10, 0, Math.PI);
        const mouth = new THREE.Mesh(mouthGeo, eyeMat);
        mouth.rotation.z = Math.PI;
        mouth.position.set(0, -0.05, 0);
        face.add(mouth);

        this.slicedBodyGroup.add(face);
        this.slicedFaceGroup = face;
      }

      this.skinGroup.visible = false;
      this.slicedBodyGroup.visible = true;

      // Keep Mahoraga Dharma wheel & orbiting sparkles visible above the sliced piece!
      if (this.dharmaWheel && this.dharmaWheel.parent !== this.visualPivot) {
        this.visualPivot.add(this.dharmaWheel);
      }
      if (this.dharmaWheel) {
        this.dharmaWheel.position.set(st.cx, st.maxY + 0.36, 0);
      }
      if (this.sparkleSprites && this.sparkleSprites.length) {
        for (let i = 0; i < this.sparkleSprites.length; i++) {
          const sp = this.sparkleSprites[i];
          if (sp.sprite && sp.sprite.parent !== this.visualPivot) {
            this.visualPivot.add(sp.sprite);
          }
        }
      }
    }

    _spawnSlicedWedge(cutPoly, nx, ny, pushSign, slashAngle) {
      if (!this.scene || !cutPoly || cutPoly.length < 3) return;
      const st = polyStats(cutPoly);
      if (st.area < 0.015) return;

      // Recenter polygon around its centroid so it tumbles naturally, while offsetting UVs to match!
      const centered = cutPoly.map(p => ({ x: p.x - st.cx, y: p.y - st.cy }));
      const depth = this.baseD * 0.92;
      const geo = buildExtrudedPolyGeo(centered, depth, this.baseHalfW, this.baseH, st.cx, st.cy);
      const info = this.skinBodyMatInfo || { color: this.skinSliceColor, cutColor: 0xfffaf0, roughness: 0.4, metalness: 0.04 };

      const skinMat = new THREE.MeshStandardMaterial({
        color: info.color,
        map: info.map || null,
        roughness: info.roughness,
        metalness: info.metalness,
        emissive: info.emissive || 0x000000,
        emissiveIntensity: info.emissiveIntensity || 0,
        transparent: true,
        opacity: info.opacity !== undefined ? info.opacity : 1.0
      });
      const cutMat = new THREE.MeshStandardMaterial({
        color: info.map ? info.color : info.cutColor,
        map: info.map || null,
        roughness: Math.max(0.16, info.roughness * 0.78),
        metalness: Math.min(0.6, info.metalness),
        emissive: info.emissive || 0xffffff,
        emissiveIntensity: info.emissive ? Math.max(0.12, info.emissiveIntensity) : 0.14,
        transparent: true,
        opacity: info.opacity !== undefined ? info.opacity : 1.0
      });

      const mesh = new THREE.Mesh(geo, [skinMat, cutMat]);
      mesh.position.set(
        this.posX + st.cx,
        this.posY + st.cy,
        this.baseZ
      );
      mesh.castShadow = true;
      this.scene.add(mesh);

      const radius = Math.max(0.14, Math.min(0.42, Math.max(st.maxX - st.minX, st.maxY - st.minY) * 0.36));
      this.slices.push({
        mesh: mesh,
        mats: [skinMat, cutMat],
        vx: nx * pushSign * (2.2 + Math.random() * 1.4),
        vy: Math.max(1.8, ny * pushSign * 2.2 + 2.4 + Math.random() * 1.1),
        vz: (Math.random() - 0.5) * 1.6,
        rx: (Math.random() - 0.5) * 4.5,
        ry: (Math.random() - 0.5) * 4.5,
        rz: -pushSign * (4.2 + Math.random() * 3.5),
        life: 1.65,
        maxLife: 1.65,
        radius: radius
      });
    }

    _spawnCutSeamFlash(x, y, slashAngle) {
      if (!this.scene) return;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.85, 1.1), mat);
      mesh.position.set(x, y, this.baseZ + 0.05);
      mesh.rotation.z = slashAngle;
      this.scene.add(mesh);
      this.cutFlashes.push({ mesh, mat, life: 0.22, maxLife: 0.22 });
    }

    _getIntegrityScales() {
      if (this.isSliced) {
        return { sx: 1, sy: 1, sz: 1 };
      }
      const frac = Math.max(0, Math.min(1, this.integrity / 100));
      // Smoothly shrink/narrow tofu according to integrity while staying readable
      return {
        sx: 0.42 + 0.58 * frac,
        sy: 0.62 + 0.38 * frac,
        sz: 0.65 + 0.35 * frac
      };
    }

    _syncIntegrityScale() {
      const s = this._getIntegrityScales();
      this.visualPivot.scale.set(
        s.sx * this.squashX,
        s.sy * this.squashY,
        s.sz * this.squashZ
      );
    }

    reset(skinId) {
      this.posX = 0;
      this.posY = 0;
      this.velX = 0;
      this.velY = 0;
      this.grounded = true;
      this.targetDir = 0;
      this.integrity = 100;
      this.invulnTimer = 0;
      this.hitFlashTimer = 0;
      this.shieldCharges = 0;
      this.shieldFlashTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.squashZ = 1;
      this.leanZ = 0;

      // Clear active debris & particles
      for (const sl of this.slices) {
        this.scene.remove(sl.mesh);
        if (sl.mesh.geometry) sl.mesh.geometry.dispose();
        if (sl.mats) sl.mats.forEach(m => m && m.dispose());
        else if (sl.mat) sl.mat.dispose();
      }
      this.slices = [];
      for (const cf of this.cutFlashes) {
        this.scene.remove(cf.mesh);
        if (cf.mesh.geometry) cf.mesh.geometry.dispose();
        if (cf.mat) cf.mat.dispose();
      }
      this.cutFlashes = [];
      this._clearSlicedBody();
      this.poly = makeRectPoly(this.baseHalfW, this.baseH);
      this.isSliced = false;
      this.skinGroup.visible = true;
      for (const p of this.particles) {
        this.scene.remove(p.mesh);
        if (!p.sharedGeo && p.mesh.geometry) p.mesh.geometry.dispose();
        if (p.mat) p.mat.dispose();
      }
      this.particles = [];
      for (const r of this.rippleRings) {
        this.scene.remove(r.mesh);
        if (r.mesh.geometry) r.mesh.geometry.dispose();
        if (r.mat) r.mat.dispose();
      }
      this.rippleRings = [];

      this.shieldGroup.visible = false;
      this.shieldRing.visible = false;

      this.root.position.set(0, 0, this.baseZ);
      this.root.rotation.set(0, 0, 0);
      this.root.visible = true;

      if (skinId) {
        this.applySkin(skinId);
      } else {
        this._syncIntegrityScale();
      }
    }

    setTargetDirection(dir) {
      this.targetDir = Math.max(-1, Math.min(1, dir || 0));
    }

    move(dt, inputDir) {
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      const dir = Math.max(-1, Math.min(1, inputDir || 0));
      const targetVx = dir * this.moveSpeed;
      const accel = dir !== 0 ? 18.0 : 20.0;
      this.velX += (targetVx - this.velX) * Math.min(1, safeDt * accel);
      this.posX += this.velX * safeDt;

      if (this.posX < -this.maxX) {
        this.posX = -this.maxX;
        this.velX = Math.max(0, this.velX);
      } else if (this.posX > this.maxX) {
        this.posX = this.maxX;
        this.velX = Math.min(0, this.velX);
      }
    }

    jump() {
      if (!this.grounded) return false;
      this.velY = this.jumpVel;
      this.grounded = false;
      this.squashX = 0.82;
      this.squashY = 1.24;
      this.squashZ = 0.82;
      return true;
    }

    teleportTo(newX) {
      const oldX = this.posX;
      const clampedX = Math.max(-this.maxX, Math.min(this.maxX, newX || 0));

      // Purple burst at origin and destination
      this._spawnBurst(oldX, this.posY + 0.42, this.baseZ, 0xa855f7, 14, 3.6);
      this._spawnRipple(oldX, this.baseZ, 0x9333ea);

      this.posX = clampedX;
      this.velX = 0;
      this.root.position.x = this.posX;
      this.squashX = 0.72;
      this.squashY = 1.32;
      this.squashZ = 0.72;

      this._spawnBurst(clampedX, this.posY + 0.42, this.baseZ, 0xc084fc, 16, 4.0);
      this._spawnRipple(clampedX, this.baseZ, 0xa855f7);
    }

    getIntegrity() {
      return this.integrity;
    }

    setIntegrity(v) {
      this.integrity = Math.max(0, Math.min(100, v || 0));
      this._syncIntegrityScale();
    }

    heal(amount) {
      const prev = this.integrity;
      this.integrity = Math.min(100, this.integrity + Math.max(0, amount || 0));
      const gained = this.integrity - prev;
      if (gained > 0 || amount > 0) {
        this._spawnHealSparkles(16);
        this._spawnRipple(this.posX, this.baseZ, 0x22c55e);
        this.squashX = 1.18;
        this.squashY = 0.86;
        this.squashZ = 1.18;
        if (this.isSliced) {
          if (this.integrity >= 92) {
            this._clearSlicedBody();
            this.poly = makeRectPoly(this.baseHalfW, this.baseH);
            this.isSliced = false;
            this.skinGroup.visible = true;
            if (this.dharmaWheel && this.dharmaWheel.parent !== this.skinGroup) {
              this.skinGroup.add(this.dharmaWheel);
            }
          } else {
            // Gently restore sliced vertices partway back toward full rectangle
            const st = polyStats(this.poly);
            const targetHalfW = this.baseHalfW;
            const targetH = this.baseH;
            this.poly = this.poly.map(p => ({
              x: p.x + (Math.sign(p.x - st.cx || 1) * targetHalfW - p.x) * 0.25,
              y: p.y > st.cy ? Math.min(targetH, p.y + (targetH - p.y) * 0.3) : p.y
            }));
            this._rebuildSlicedBody();
          }
        }
      }
      this._syncIntegrityScale();
      return gained;
    }

    takeSliceDamage(amount, slashX, slashAngle) {
      if (this.invulnTimer > 0) return false;

      const dmg = Math.max(0, amount || 0);
      this.integrity = Math.max(0, this.integrity - dmg);
      this.hitFlashTimer = 0.22;
      this.invulnTimer = 0.48;

      // Crisp squash bounce on slice impact
      this.squashX = 1.2;
      this.squashY = 0.8;
      this.squashZ = 1.12;

      const angle = typeof slashAngle === 'number' ? slashAngle : 0;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);

      const curSt = polyStats(this.poly);
      let px = typeof slashX === 'number' ? (slashX - this.posX) : curSt.cx;
      let py = curSt.cy;

      // Try splitting along the exact slash line
      let posPoly = clipPolyHalfPlane(this.poly, px, py, nx, ny, true);
      let negPoly = clipPolyHalfPlane(this.poly, px, py, nx, ny, false);
      let posArea = polyArea(posPoly);
      let negArea = polyArea(negPoly);

      // Ensure a dramatic visible wedge (~26–36% of current tofu) is always carved off along slashAngle
      const minKeep = curSt.area * 0.14;
      if (posArea < minKeep || negArea < minKeep || Math.abs(posArea - negArea) < curSt.area * 0.08) {
        let minP = Infinity, maxP = -Infinity;
        for (let i = 0; i < this.poly.length; i++) {
          const proj = this.poly[i].x * nx + this.poly[i].y * ny;
          if (proj < minP) minP = proj;
          if (proj > maxP) maxP = proj;
        }
        const hitProj = px * nx + py * ny;
        const cutFromMax = hitProj >= (minP + maxP) * 0.5;
        const cutProj = cutFromMax
          ? maxP - (maxP - minP) * 0.32
          : minP + (maxP - minP) * 0.32;
        px = nx * cutProj;
        py = ny * cutProj;
        posPoly = clipPolyHalfPlane(this.poly, px, py, nx, ny, true);
        negPoly = clipPolyHalfPlane(this.poly, px, py, nx, ny, false);
        posArea = polyArea(posPoly);
        negArea = polyArea(negPoly);
      }

      if (posPoly.length >= 3 && negPoly.length >= 3 && posArea > 0.015 && negArea > 0.015) {
        const keepPos = posArea >= negArea;
        let remainPoly = keepPos ? posPoly : negPoly;
        const cutPoly = keepPos ? negPoly : posPoly;
        const pushSign = keepPos ? -1 : 1;

        // Spawn the exact cut-off 3D wedge tumbling away!
        this._spawnSlicedWedge(cutPoly, nx, ny, pushSign, angle);

        // Settle the remaining sliced tofu flush on the cutting board (y = 0)
        const rSt = polyStats(remainPoly);
        if (rSt.minY > 0.015) {
          remainPoly = remainPoly.map(p => ({ x: p.x, y: p.y - rSt.minY }));
        }
        // Recenter gently if tofu got pushed very far off center inside local frame
        const rSt2 = polyStats(remainPoly);
        if (Math.abs(rSt2.cx) > 0.14) {
          remainPoly = remainPoly.map(p => ({ x: p.x - rSt2.cx * 0.65, y: p.y }));
        }

        this.poly = remainPoly;
        this.isSliced = true;
        this._rebuildSlicedBody();
        this._spawnCutSeamFlash(this.posX + px, this.posY + Math.max(0.28, py), angle);
      } else {
        const pushDir = (typeof slashX === 'number' && Math.abs(this.posX - slashX) > 0.05)
          ? Math.sign(this.posX - slashX)
          : 1;
        this._spawnSlicePiece(pushDir, angle);
      }

      // Crisp hit sparks
      this._spawnBurst(this.posX, this.posY + curSt.cy, this.baseZ, 0xffffff, 10, 3.8);
      this._syncIntegrityScale();
      return true;
    }

    setInvulnerable(duration) {
      this.invulnTimer = Math.max(this.invulnTimer, Math.max(0, duration || 0));
    }

    isInvulnerable() {
      return this.invulnTimer > 0;
    }

    setShieldVisual(charges) {
      this.shieldCharges = Math.max(0, charges || 0);
      this.shieldGroup.visible = this.shieldCharges > 0;
      this.shieldRing.visible = this.shieldCharges >= 2;
      if (this.shieldCharges > 0) {
        this.shieldOuterMat.opacity = this.shieldCharges >= 2 ? 0.34 : 0.24;
        this.shieldWireMat.opacity = this.shieldCharges >= 2 ? 0.6 : 0.42;
      }
    }

    playShieldBlockEffect() {
      this.shieldFlashTimer = 0.35;
      this._spawnRipple(this.posX, this.baseZ, 0x22d3ee);
      this._spawnBurst(this.posX, this.posY + 0.48, this.baseZ, 0x67e8f9, 14, 4.6);
      this.squashX = 1.15;
      this.squashY = 0.88;
      this.squashZ = 1.15;
    }

    getBounds() {
      if (this.isSliced && this.poly && this.poly.length >= 3) {
        const st = polyStats(this.poly);
        return {
          x: this.posX + st.cx,
          y: this.posY + st.cy,
          z: this.baseZ,
          halfW: Math.max(0.18, (st.maxX - st.minX) * 0.5),
          halfH: Math.max(0.18, (st.maxY - st.minY) * 0.5)
        };
      }
      const s = this._getIntegrityScales();
      const halfW = this.baseHalfW * s.sx;
      const halfH = (this.baseH * s.sy) * 0.5;
      return {
        x: this.posX,
        y: this.posY + halfH,
        z: this.baseZ,
        halfW: halfW,
        halfH: halfH
      };
    }

    _spawnSlicePiece(pushDir, slashAngle) {
      if (!this.scene) return;
      const w = 0.16 + Math.random() * 0.14;
      const h = 0.45 + Math.random() * 0.32;
      const d = 0.32 + Math.random() * 0.36;

      const mat = new THREE.MeshStandardMaterial({
        color: this.skinSliceColor,
        roughness: 0.42,
        metalness: 0.05,
        transparent: true,
        opacity: 1.0
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(
        this.posX + pushDir * 0.26,
        this.posY + 0.42 + Math.random() * 0.15,
        this.baseZ + (Math.random() - 0.5) * 0.25
      );
      mesh.rotation.set(
        Math.random() * 0.6,
        Math.random() * 0.6,
        slashAngle * 0.4
      );
      mesh.castShadow = true;
      this.scene.add(mesh);

      this.slices.push({
        mesh: mesh,
        mat: mat,
        vx: pushDir * (2.6 + Math.random() * 2.4),
        vy: 3.4 + Math.random() * 2.2,
        vz: (Math.random() - 0.3) * 2.4,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 8,
        rz: pushDir * (-6 - Math.random() * 6),
        life: 1.45,
        maxLife: 1.45,
        radius: h * 0.36
      });
    }

    _spawnBurst(x, y, z, colorHex, count, speed) {
      if (!this.scene) return;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.95
        });
        const mesh = new THREE.Mesh(this.burstSphereGeo, mat);
        mesh.position.set(x, y, z);
        this.scene.add(mesh);

        const theta = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.2) * Math.PI * 0.65;
        const spd = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          mesh: mesh,
          mat: mat,
          vx: Math.cos(theta) * Math.cos(elev) * spd,
          vy: Math.sin(elev) * spd + 1.4,
          vz: Math.sin(theta) * Math.cos(elev) * spd,
          gravity: 8.5,
          life: 0.5 + Math.random() * 0.25,
          maxLife: 0.75,
          rise: false,
          sharedGeo: true
        });
      }
    }

    _spawnHealSparkles(count) {
      if (!this.scene) return;
      for (let i = 0; i < count; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this.textures.sparkle,
          color: i % 2 === 0 ? 0x4ade80 : 0xbbf7d0,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const sprite = new THREE.Sprite(mat);
        const angle = (i / count) * Math.PI * 2;
        const r = 0.28 + Math.random() * 0.35;
        sprite.position.set(
          this.posX + Math.cos(angle) * r,
          this.posY + 0.1 + Math.random() * 0.6,
          this.baseZ + Math.sin(angle) * r
        );
        const s = 0.22 + Math.random() * 0.18;
        sprite.scale.set(s, s, 1);
        this.scene.add(sprite);

        this.particles.push({
          mesh: sprite,
          mat: mat,
          vx: Math.cos(angle) * 0.55,
          vy: 1.8 + Math.random() * 1.4,
          vz: Math.sin(angle) * 0.55,
          gravity: 0,
          life: 0.7 + Math.random() * 0.35,
          maxLife: 1.0,
          rise: true,
          sharedGeo: true
        });
      }
    }

    _spawnRipple(x, z, colorHex) {
      if (!this.scene) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.52, 28), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.025, z);
      this.scene.add(ring);
      this.rippleRings.push({ mesh: ring, mat: mat, life: 0.42, maxLife: 0.42 });
    }

    update(dt, inputDir, wantsJump) {
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      this.elapsed += safeDt;

      // Support both update(dt, dir, jump) and setTargetDirection(dir) + update(dt)
      const dir = typeof inputDir === 'number' ? inputDir : this.targetDir;
      this.move(safeDt, dir);

      if (wantsJump) {
        this.jump();
      }

      // Vertical jump & gravity physics
      if (!this.grounded || this.velY > 0) {
        this.velY -= this.gravity * safeDt;
        this.posY += this.velY * safeDt;
        if (this.posY <= 0) {
          this.posY = 0;
          if (this.velY < -2.2) {
            this.squashX = 1.22;
            this.squashY = 0.78;
            this.squashZ = 1.22;
          }
          this.velY = 0;
          this.grounded = true;
        }
      }

      // Smooth spring recovery for squash-and-stretch
      const sk = Math.min(1, safeDt * 12.0);
      this.squashX += (1 - this.squashX) * sk;
      this.squashY += (1 - this.squashY) * sk;
      this.squashZ += (1 - this.squashZ) * sk;

      // Subtle lean into lateral movement
      const targetLean = -this.velX * 0.032;
      this.leanZ += (targetLean - this.leanZ) * Math.min(1, safeDt * 14.0);

      // Gentle idle jelly wobble
      const jiggle = Math.sin(this.elapsed * 4.5) * 0.015;
      this.visualPivot.rotation.z = this.leanZ;
      this.visualPivot.rotation.x = Math.cos(this.elapsed * 3.8) * 0.012;

      this.root.position.set(this.posX, this.posY, this.baseZ);
      const s = this._getIntegrityScales();
      this.visualPivot.scale.set(
        s.sx * (this.squashX + jiggle),
        s.sy * (this.squashY - jiggle),
        s.sz * (this.squashZ + jiggle)
      );

      // Ground contact shadow responds to jump height & integrity width
      const hFade = Math.max(0.35, 1 - this.posY * 0.25);
      this.shadowMesh.position.set(this.posX, 0.009, this.baseZ);
      this.shadowMesh.scale.set(s.sx * hFade, s.sz * hFade, 1);
      this.shadowMat.opacity = 0.28 * hFade;

      // Invulnerability & hit flash visuals
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - safeDt);
      }
      if (this.hitFlashTimer > 0) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - safeDt);
      }

      const blink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;
      for (let i = 0; i < this.skinFlashMaterials.length; i++) {
        const entry = this.skinFlashMaterials[i];
        if (!entry.mat.emissive) continue;
        if (this.hitFlashTimer > 0) {
          entry.mat.emissive.setHex(this.hitFlashTimer > 0.1 ? 0xffffff : 0xef4444);
          entry.mat.emissiveIntensity = 0.72;
        } else if (blink) {
          entry.mat.emissive.setHex(0xffffff);
          entry.mat.emissiveIntensity = 0.26;
        } else {
          entry.mat.emissive.setHex(entry.baseEmissive);
          entry.mat.emissiveIntensity = entry.baseEmissiveInt;
        }
      }

      // Mahoraga rotating golden Dharma wheel!
      if (this.dharmaWheel) {
        this.dharmaWheel.rotation.y += safeDt * 1.45;
        const wheelTop = this.isSliced && this.poly.length >= 3 ? polyStats(this.poly).maxY : this.baseH;
        this.dharmaWheel.position.y = wheelTop + 0.4 + Math.sin(this.elapsed * 3.0) * 0.06;
      }

      // Jade / Diamond inner prism spin
      if (this.jadeCore) {
        this.jadeCore.rotation.y += safeDt * 1.8;
        this.jadeCore.rotation.x += safeDt * 0.9;
      }

      // Orbiting sparkles for Jade / Diamond / Mahoraga / Gold Leaf
      for (let i = 0; i < this.sparkleSprites.length; i++) {
        const sp = this.sparkleSprites[i];
        const a = this.elapsed * sp.speed + sp.angle;
        sp.sprite.position.set(
          Math.cos(a) * sp.radius,
          sp.height + Math.sin(this.elapsed * 3.2 + sp.phase) * 0.08,
          Math.sin(a) * sp.radius
        );
        const tw = 0.55 + Math.sin(this.elapsed * 7.0 + sp.phase) * 0.45;
        sp.sprite.material.opacity = tw;
        const sc = 0.14 + tw * 0.14;
        sp.sprite.scale.set(sc, sc, 1);
      }

      // Shield idle rotation & block flash pulse
      if (this.shieldGroup.visible) {
        this.shieldSphere.rotation.y += safeDt * 0.9;
        this.shieldWire.rotation.y -= safeDt * 1.3;
        this.shieldRing.rotation.z += safeDt * 2.1;
        this.shieldGroup.position.y = (this.baseH * s.sy) * 0.54;

        if (this.shieldFlashTimer > 0) {
          this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - safeDt);
          const f = this.shieldFlashTimer / 0.35;
          this.shieldOuterMat.emissiveIntensity = 0.65 + f * 2.0;
          this.shieldOuterMat.opacity = 0.34 + f * 0.45;
          const sc = 1 + f * 0.25;
          this.shieldGroup.scale.set(sc, sc, sc);
        } else {
          this.shieldOuterMat.emissiveIntensity = 0.65 + Math.sin(this.elapsed * 4) * 0.15;
          this.shieldOuterMat.opacity = this.shieldCharges >= 2 ? 0.34 : 0.24;
          this.shieldGroup.scale.set(1, 1, 1);
        }
      }

      // Update tumbling sliced-off tofu pieces
      for (let i = this.slices.length - 1; i >= 0; i--) {
        const sl = this.slices[i];
        sl.life -= safeDt;
        if (sl.life <= 0) {
          this.scene.remove(sl.mesh);
          sl.mesh.geometry.dispose();
          if (sl.mats) sl.mats.forEach(m => m && m.dispose());
          else if (sl.mat) sl.mat.dispose();
          this.slices.splice(i, 1);
          continue;
        }
        sl.vy -= this.gravity * safeDt;
        sl.mesh.position.x += sl.vx * safeDt;
        sl.mesh.position.y += sl.vy * safeDt;
        sl.mesh.position.z += sl.vz * safeDt;
        sl.mesh.rotation.x += sl.rx * safeDt;
        sl.mesh.rotation.y += sl.ry * safeDt;
        sl.mesh.rotation.z += sl.rz * safeDt;

        // Bounce cleanly off cutting board top y = 0
        if (sl.mesh.position.y < sl.radius) {
          sl.mesh.position.y = sl.radius;
          sl.vy = Math.abs(sl.vy) * 0.42;
          sl.vx *= 0.72;
          sl.vz *= 0.72;
          sl.rx *= 0.68;
          sl.ry *= 0.68;
          sl.rz *= 0.68;
        }

        if (sl.life < 0.45) {
          const op = sl.life / 0.45;
          if (sl.mats) sl.mats.forEach(m => { if (m) m.opacity = op; });
          else if (sl.mat) sl.mat.opacity = op;
        }
      }

      // Update directional cut-seam flashes
      for (let i = this.cutFlashes.length - 1; i >= 0; i--) {
        const cf = this.cutFlashes[i];
        cf.life -= safeDt;
        if (cf.life <= 0) {
          this.scene.remove(cf.mesh);
          cf.mesh.geometry.dispose();
          cf.mat.dispose();
          this.cutFlashes.splice(i, 1);
          continue;
        }
        const t = cf.life / cf.maxLife;
        cf.mat.opacity = t;
        cf.mesh.scale.set(1 + (1 - t) * 1.4, 1, 1);
      }

      // Update burst & heal particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= safeDt;
        if (p.life <= 0) {
          this.scene.remove(p.mesh);
          if (!p.sharedGeo && p.mesh.geometry) p.mesh.geometry.dispose();
          p.mat.dispose();
          this.particles.splice(i, 1);
          continue;
        }
        if (!p.rise) {
          p.vy -= p.gravity * safeDt;
        }
        p.mesh.position.x += p.vx * safeDt;
        p.mesh.position.y += p.vy * safeDt;
        p.mesh.position.z += p.vz * safeDt;
        if (!p.rise && p.mesh.position.y < 0.05) {
          p.mesh.position.y = 0.05;
          p.vy = Math.abs(p.vy) * 0.35;
        }
        p.mat.opacity = Math.max(0, p.life / p.maxLife);
      }

      // Update expanding ripple rings
      for (let i = this.rippleRings.length - 1; i >= 0; i--) {
        const r = this.rippleRings[i];
        r.life -= safeDt;
        if (r.life <= 0) {
          this.scene.remove(r.mesh);
          r.mesh.geometry.dispose();
          r.mat.dispose();
          this.rippleRings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        const sc = 1 + t * 2.2;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = (1 - t) * 0.85;
      }
    }
  }

  window.TofuGame.PlayerTofu = PlayerTofu;
})();
