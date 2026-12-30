(function () {
  window.TofuGame = window.TofuGame || {};

  // =========================================================================
  // Shared Procedural Texture Helpers (Three.js r128 UMD compatible)
  // =========================================================================

  function makeCanvas(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    return c;
  }

  function makeTexture(w, h, drawFn, isLinear, repeatX, repeatY) {
    const canvas = makeCanvas(w, h, drawFn);
    const tex = new THREE.CanvasTexture(canvas);
    if (!isLinear && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    tex.needsUpdate = true;
    return tex;
  }

  function createGlintTexture() {
    return makeTexture(128, 128, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.28, 'rgba(255,250,220,0.85)');
      grad.addColorStop(0.65, 'rgba(255,215,150,0.2)');
      grad.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.moveTo(cx, 6);
      ctx.lineTo(cx + 8, cy - 8);
      ctx.lineTo(122, cy);
      ctx.lineTo(cx + 8, cy + 8);
      ctx.lineTo(cx, 122);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.lineTo(6, cy);
      ctx.lineTo(cx - 8, cy - 8);
      ctx.closePath();
      ctx.fill();
    }, true);
  }

  function createAuraRingTexture(innerColor, midColor, outerColor, style) {
    return makeTexture(256, 256, (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      // Base glowing ring
      const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 124);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.32, innerColor);
      grad.addColorStop(0.6, midColor);
      grad.addColorStop(0.86, outerColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 124, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);

      if (style === 'flame') {
        for (let i = 0; i < 16; i++) {
          ctx.save();
          ctx.rotate((i / 16) * Math.PI * 2);
          ctx.fillStyle = i % 2 === 0 ? innerColor : midColor;
          ctx.beginPath();
          ctx.moveTo(-14, -76);
          ctx.quadraticCurveTo(6, -108, 0, -124);
          ctx.quadraticCurveTo(-8, -102, 14, -76);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (style === 'water') {
        ctx.strokeStyle = 'rgba(224,242,254,0.85)';
        ctx.lineWidth = 4;
        for (let i = 0; i < 6; i++) {
          const a0 = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, 82 + (i % 2) * 14, a0, a0 + 0.72);
          ctx.stroke();
        }
        ctx.strokeStyle = innerColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.stroke();
      } else if (style === 'lightning') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        const segs = 28;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const r = 88 + ((i % 2 === 0) ? 14 : -11) + Math.sin(i * 3.1) * 6;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = midColor;
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.7;
        ctx.stroke();
      } else if (style === 'haki') {
        for (let i = 0; i < 12; i++) {
          ctx.save();
          ctx.rotate((i / 12) * Math.PI * 2);
          ctx.strokeStyle = i % 2 === 0 ? '#4ade80' : '#c084fc';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(0, -68);
          ctx.lineTo(10, -88);
          ctx.lineTo(-8, -104);
          ctx.lineTo(4, -122);
          ctx.stroke();
          ctx.restore();
        }
      } else if (style === 'shrine') {
        ctx.strokeStyle = 'rgba(255,60,60,0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.fillStyle = '#ff2a2a';
          ctx.save();
          ctx.rotate(a);
          ctx.fillRect(-3, -102, 6, 36);
          ctx.restore();
        }
      }

      ctx.restore();
    }, true);
  }

  function createTsukaWrapTexture(baseHex, diamondHex) {
    return makeTexture(128, 256, (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = diamondHex;
      const rows = 9;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.5) * rowH;
        for (let c = 0; c < 4; c++) {
          const x = (c + 0.5) * (w / 4);
          ctx.beginPath();
          ctx.moveTo(x, y - rowH * 0.34);
          ctx.lineTo(x + w * 0.08, y);
          ctx.lineTo(x, y + rowH * 0.34);
          ctx.lineTo(x - w * 0.08, y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Crisp cord cross sheen
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 2;
      for (let r = 0; r <= rows; r++) {
        const y = r * rowH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }, false, 1, 1);
  }

  function createIchimatsuTexture() {
    // Tanjiro's iconic green-black checkered haori
    return makeTexture(256, 256, (ctx, w, h) => {
      const cells = 4;
      const cw = w / cells;
      const ch = h / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#1d8a5e' : '#141414';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        }
      }
      // Subtle woven fabric grain
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1);
      }
    }, false, 2, 2);
  }

  function createHanafudaTexture() {
    // Tanjiro's iconic white-and-red rectangular hanafuda earrings
    return makeTexture(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#faf8f2';
      ctx.fillRect(0, 0, w, h);

      // Dark outer border
      ctx.strokeStyle = '#1f1b1b';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, w - 12, h - 12);

      // Radiating crimson sun rays
      const cx = w / 2;
      const cy = h * 0.42;
      ctx.save();
      ctx.beginPath();
      ctx.rect(12, 12, w - 24, h - 24);
      ctx.clip();

      ctx.fillStyle = '#c81e1e';
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2 - 0.1;
        const a1 = a0 + 0.18;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * 180, cy + Math.sin(a0) * 180);
        ctx.lineTo(cx + Math.cos(a1) * 180, cy + Math.sin(a1) * 180);
        ctx.closePath();
        ctx.fill();
      }

      // Solid red rising sun disk
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx, cy, 31, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner white ring highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.stroke();

      // Classic lower ground stripe (dark green/gray foothills)
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(10, h * 0.80, w - 20, h * 0.16);
      ctx.fillStyle = '#1d8a5e';
      ctx.fillRect(10, h * 0.77, w - 20, h * 0.05);

      ctx.restore();
    }, false, 1, 1);
  }

  function createGiyuKikkoTexture() {
    // Giyu's iconic geometric kikkō pattern (sage green, mustard yellow, burnt orange)
    return makeTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3a5f3c';
      ctx.fillRect(0, 0, w, h);

      const s = 64;
      const colors = ['#4d7c4f', '#eab308', '#c2410c', '#65a30d', '#b45309', '#3f6212'];

      for (let row = -1; row < h / s + 2; row++) {
        for (let col = -1; col < w / s + 2; col++) {
          const cx = col * s + (row % 2 === 0 ? 0 : s * 0.5);
          const cy = row * s * 0.866;
          const r = s * 0.52;

          // Split hexagon into 6 triangles (classic Bishamon-kikkō / Asanoha mix)
          for (let i = 0; i < 6; i++) {
            const a0 = (i / 6) * Math.PI * 2 - Math.PI / 6;
            const a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 6;
            const x0 = cx + Math.cos(a0) * r;
            const y0 = cy + Math.sin(a0) * r;
            const x1 = cx + Math.cos(a1) * r;
            const y1 = cy + Math.sin(a1) * r;

            // Color index matching Giyu's sage/mustard/orange pattern
            let fill = colors[0];
            if (i === 0 || i === 3) fill = '#eab308'; // mustard yellow
            else if (i === 1 || i === 4) fill = '#4d7c4f'; // sage green
            else fill = '#c2410c'; // orange

            if ((row + col) % 2 === 0 && i % 2 === 1) {
              fill = '#3f6c42';
            }

            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#1f2920';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }

          // Inner yellow diamond core
          ctx.fillStyle = (row + col) % 2 === 0 ? '#eab308' : '#c2410c';
          ctx.beginPath();
          ctx.arc(cx, cy, s * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }, false, 1.8, 1.8);
  }

  function createZenitsuHaoriTexture() {
    // Yellow-to-orange gradient haori with crisp white triangles
    return makeTexture(256, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, '#fde047');
      grad.addColorStop(0.42, '#facc15');
      grad.addColorStop(0.75, '#fb923c');
      grad.addColorStop(1.0, '#ea580c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Crisp white equilateral triangles (uroko pattern)
      ctx.fillStyle = '#ffffff';
      const cols = 4;
      const rows = 4;
      const cw = w / cols;
      const ch = h / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = (r % 2 === 1) ? cw * 0.5 : 0;
          const cx = ((c * cw + offset) % w) + cw * 0.5;
          const cy = r * ch + ch * 0.52;
          const triW = cw * 0.42;
          const triH = ch * 0.40;

          ctx.beginPath();
          ctx.moveTo(cx, cy - triH * 0.55);
          ctx.lineTo(cx + triW * 0.55, cy + triH * 0.45);
          ctx.lineTo(cx - triW * 0.55, cy + triH * 0.45);
          ctx.closePath();
          ctx.fill();

          // Wrap edge triangle if offset pushed near right border
          if (cx + triW * 0.55 > w) {
            ctx.beginPath();
            ctx.moveTo(cx - w, cy - triH * 0.55);
            ctx.lineTo(cx - w + triW * 0.55, cy + triH * 0.45);
            ctx.lineTo(cx - w - triW * 0.55, cy + triH * 0.45);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }, false, 1.5, 1.2);
  }

  function createZenitsuBladeTexture() {
    // Bright golden-yellow Nichirin blade with crisp jagged lightning line
    return makeTexture(64, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#fde047');
      grad.addColorStop(1, '#ffffff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Jagged black-and-amber lightning bolt running up blade length
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 22) {
        const x = w * 0.48 + ((y / 22) % 2 === 0 ? -12 : 12);
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }, false, 1, 1);
  }

  function createHaramakiTexture() {
    // Zoro's ribbed dark green haramaki waist wrap
    return makeTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1e5631';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 3, h);
        ctx.fillStyle = 'rgba(134,239,172,0.12)';
        ctx.fillRect(x + 3, 0, 3, h);
      }
    }, false, 2, 1);
  }

  function createZoroChestTexture() {
    // Muscular tanned chest with iconic diagonal scar
    return makeTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e8b892';
      ctx.fillRect(0, 0, w, h);

      // Subtle pec shading
      ctx.strokeStyle = 'rgba(148,92,56,0.38)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.46);
      ctx.quadraticCurveTo(w * 0.5, h * 0.54, w * 0.75, h * 0.46);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.22);
      ctx.lineTo(w * 0.5, h * 0.85);
      ctx.stroke();

      // Iconic diagonal Mihawk scar across chest (from left shoulder to right hip)
      ctx.strokeStyle = '#9c5243';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.16);
      ctx.lineTo(w * 0.78, h * 0.82);
      ctx.stroke();

      ctx.strokeStyle = '#c47260';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.16);
      ctx.lineTo(w * 0.78, h * 0.82);
      ctx.stroke();
    }, false, 1, 1);
  }

  function createSukunaFaceTexture() {
    // Fair skin with iconic curved black Sukuna curse tattoos + smirk
    // Applied to sphere rotated -PI/2 so u=0.5 (x=128) is dead center facing +Z
    return makeTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f2d0be';
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      ctx.strokeStyle = '#141114';
      ctx.fillStyle = '#141114';
      ctx.lineCap = 'round';

      // Forehead curved horns / double band marks
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 48, 86);
      ctx.quadraticCurveTo(cx - 18, 60, cx, 78);
      ctx.quadraticCurveTo(cx + 18, 60, cx + 48, 86);
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 32, 62);
      ctx.quadraticCurveTo(cx, 38, cx + 32, 62);
      ctx.stroke();

      // Central nose-bridge horizontal curse stripe
      ctx.fillRect(cx - 26, 122, 52, 8);
      // Tiny vertical tick on nose tip
      ctx.fillRect(cx - 4, 134, 8, 12);

      // Iconic cheek curved tribal lines framing both eyes/cheeks
      ctx.lineWidth = 7;
      for (const s of [-1, 1]) {
        // Upper temple-to-cheek sweep
        ctx.beginPath();
        ctx.moveTo(cx + s * 76, 98);
        ctx.quadraticCurveTo(cx + s * 64, 134, cx + s * 42, 168);
        ctx.stroke();

        // Outer curved jaw mark
        ctx.beginPath();
        ctx.moveTo(cx + s * 92, 128);
        ctx.quadraticCurveTo(cx + s * 78, 164, cx + s * 54, 190);
        ctx.stroke();

        // Under-eye short slash
        ctx.beginPath();
        ctx.moveTo(cx + s * 18, 152);
        ctx.quadraticCurveTo(cx + s * 36, 162, cx + s * 44, 178);
        ctx.stroke();
      }

      // Menacing slight smirk mouth
      ctx.strokeStyle = '#6b2c2c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 20, 180);
      ctx.quadraticCurveTo(cx + 2, 188, cx + 26, 170);
      ctx.stroke();
    }, false, 1, 1);
  }

  function createSukunaChestTexture() {
    // Muscular pale torso with curved black curse tattoos
    return makeTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f2d0be';
      ctx.fillRect(0, 0, w, h);

      // Subtle muscle definition
      ctx.strokeStyle = 'rgba(155,105,88,0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.44);
      ctx.quadraticCurveTo(w * 0.5, h * 0.52, w * 0.8, h * 0.44);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.16);
      ctx.lineTo(w * 0.5, h * 0.88);
      ctx.stroke();

      // Bold black Sukuna torso curse marks
      ctx.strokeStyle = '#141114';
      ctx.fillStyle = '#141114';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';

      // Collarbone sweeping lines
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + s * 18, h * 0.18);
        ctx.quadraticCurveTo(w * 0.5 + s * 58, h * 0.28, w * 0.5 + s * 86, h * 0.16);
        ctx.stroke();

        // Pectoral diamond-curve bands
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + s * 22, h * 0.44);
        ctx.quadraticCurveTo(w * 0.5 + s * 62, h * 0.34, w * 0.5 + s * 96, h * 0.48);
        ctx.stroke();

        // Rib / ab stripes
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + s * 26, h * 0.64);
        ctx.quadraticCurveTo(w * 0.5 + s * 58, h * 0.72, w * 0.5 + s * 88, h * 0.60);
        ctx.stroke();
      }

      // Upper chest circular mark
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.32, 10, 0, Math.PI * 2);
      ctx.fill();
    }, false, 1, 1);
  }

  function createSukunaArmTexture() {
    return makeTexture(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f2d0be';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#141114';
      // Iconic double ring bands on forearms/wrists
      ctx.fillRect(0, 48, w, 18);
      ctx.fillRect(0, 96, w, 14);
      ctx.fillRect(0, 178, w, 20);
      ctx.fillRect(0, 212, w, 12);
    }, false, 1, 1);
  }

  function createCreamKimonoTexture() {
    return makeTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f5efe0';
      ctx.fillRect(0, 0, w, h);
      // Subtle linen weave
      ctx.fillStyle = 'rgba(180,164,138,0.14)';
      for (let y = 0; y < h; y += 6) {
        ctx.fillRect(0, y, w, 1.5);
      }
      for (let x = 0; x < w; x += 8) {
        ctx.fillRect(x, 0, 1, h);
      }
    }, false, 2, 2);
  }

  // =========================================================================
  // Base Articulated Anime Boss Class (100% ChefBoss API parity + dispose())
  // =========================================================================

  class AnimeBossBase {
    constructor(scene, bossId) {
      this.scene = scene;
      this.bossId = bossId;

      const CONFIG = window.TofuGame.CONFIG;
      this.baseZ = CONFIG ? CONFIG.CHEF_Z : -4.8;
      this.baseY = 0.0;

      this.root = new THREE.Group();
      this.root.position.set(0, this.baseY, this.baseZ);

      this._geometries = [];
      this._materials = [];
      this._textures = [];

      this.dualWield = false;
      this.stormMode = false;
      this.defeated = false;
      this.elapsed = 0;

      this.leftWeaponScale = 0.001;
      this.rightGlintIntensity = 0;
      this.leftGlintIntensity = 0;
      this.poseTimer = 0;
      this.poseState = 'idle'; // 'idle' | 'telegraph' | 'strike'
      this.activeSide = 'right';

      // References optionally populated by subclasses
      this.rightWeaponObj = null;
      this.leftWeaponObj = null;
      this.eyeGlowMeshes = [];
      this.eyeGlowMat = null;
      this.auraMeshes = [];
      this.auraParticles = [];
      this.swayParts = [];

      // Joint targets matching ChefBoss framing & articulation
      this.targets = {
        torsoY: 0,
        torsoX: 0.04,
        torsoZ: 0,
        headX: 0.06,
        headY: 0,
        headZ: 0,
        browAngle: 0.16,
        rShoulderX: -0.45,
        rShoulderY: 0.22,
        rShoulderZ: -0.28,
        rElbowX: -0.85,
        rWristZ: 0.12,
        rWristX: 0.1,
        lShoulderX: -0.28,
        lShoulderY: -0.1,
        lShoulderZ: 0.22,
        lElbowX: -0.62,
        lWristZ: -0.12,
        lWristX: 0.1,
        rootX: 0,
        rootZ: this.baseZ
      };
      this.current = Object.assign({}, this.targets);

      this.glintTex = this._trackTex(createGlintTexture());

      if (this.scene) {
        this.scene.add(this.root);
      }
    }

    _trackGeo(g) {
      this._geometries.push(g);
      return g;
    }

    _trackMat(m) {
      this._materials.push(m);
      return m;
    }

    _trackTex(t) {
      this._textures.push(t);
      return t;
    }

    _mesh(geo, mat, parent, opts) {
      const m = new THREE.Mesh(this._trackGeo(geo), mat);
      if (opts) {
        if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
        if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
        if (opts.scale) m.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
        if (opts.castShadow) m.castShadow = true;
        if (opts.receiveShadow) m.receiveShadow = true;
      }
      if (parent) parent.add(m);
      return m;
    }

    _matStd(params) {
      return this._trackMat(new THREE.MeshStandardMaterial(params));
    }

    _matBasic(params) {
      return this._trackMat(new THREE.MeshBasicMaterial(params));
    }

    // Shared spiky anime hair tuft builder
    _addSpike(parent, radius, height, colorMat, pos, rot, scale) {
      const geo = new THREE.ConeGeometry(radius, height, 6);
      geo.translate(0, height * 0.42, 0);
      return this._mesh(geo, colorMat, parent, {
        pos: pos,
        rot: rot,
        scale: scale || [1, 1, 0.85],
        castShadow: true
      });
    }

    // Shared stylized anime katana builder
    _buildKatana(opts) {
      const group = new THREE.Group();
      const wrapTex = this._trackTex(createTsukaWrapTexture(opts.hiltColor || '#1e1e24', opts.diamondColor || '#dc2626'));
      const hiltMat = this._matStd({ map: wrapTex, roughness: 0.72, metalness: 0.08 });
      const metalTrimMat = this._matStd({ color: opts.trimColor || 0xd9aa4c, roughness: 0.3, metalness: 0.85 });
      const tsubaMat = this._matStd({ color: opts.tsubaColor || 0x1a1a1f, roughness: 0.36, metalness: 0.72 });

      const bladeMatParams = {
        color: opts.bladeColor !== undefined ? opts.bladeColor : 0x1a1d24,
        roughness: 0.16,
        metalness: 0.9,
        emissive: opts.bladeEmissive !== undefined ? opts.bladeEmissive : 0x000000,
        emissiveIntensity: opts.bladeEmissiveIntensity || 0
      };
      if (opts.bladeMap) bladeMatParams.map = opts.bladeMap;
      const bladeMat = this._matStd(bladeMatParams);

      const edgeMat = this._matBasic({
        color: opts.edgeColor !== undefined ? opts.edgeColor : 0xe2e8f0,
        transparent: true,
        opacity: opts.edgeOpacity !== undefined ? opts.edgeOpacity : 0.92
      });

      // Hilt (tsuka)
      this._mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.62, 10), hiltMat, group, {
        pos: [0, -0.08, -0.01],
        scale: [0.85, 1, 1.2],
        castShadow: true
      });

      // Pommel cap (kashira)
      this._mesh(new THREE.CylinderGeometry(0.049, 0.046, 0.06, 10), metalTrimMat, group, {
        pos: [0, -0.4, -0.01],
        scale: [0.88, 1, 1.22]
      });

      // Collar ferrule (fuchi)
      this._mesh(new THREE.CylinderGeometry(0.049, 0.046, 0.06, 10), metalTrimMat, group, {
        pos: [0, 0.22, -0.01],
        scale: [0.9, 1, 1.24]
      });

      // Handguard (tsuba)
      const tsubaStyle = opts.tsubaStyle || 'round';
      if (tsubaStyle === 'hex') {
        this._mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.03, 6), tsubaMat, group, {
          pos: [0, 0.26, -0.01]
        });
        this._mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.034, 6), metalTrimMat, group, {
          pos: [0, 0.26, -0.01]
        });
      } else if (tsubaStyle === 'floral') {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          this._mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.028, 10), tsubaMat, group, {
            pos: [Math.cos(a) * 0.075, 0.26, Math.sin(a) * 0.075 - 0.01]
          });
        }
        this._mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.032, 12), metalTrimMat, group, {
          pos: [0, 0.26, -0.01]
        });
      } else if (tsubaStyle === 'sunwheel') {
        this._mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 18), tsubaMat, group, {
          pos: [0, 0.26, -0.01],
          rot: [Math.PI / 2, 0, 0]
        });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this._mesh(new THREE.BoxGeometry(0.024, 0.024, 0.22), tsubaMat, group, {
            pos: [0, 0.26, -0.01],
            rot: [0, a, 0]
          });
        }
      } else if (tsubaStyle === 'trefoil') {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          this._mesh(new THREE.TorusGeometry(0.068, 0.018, 8, 14), metalTrimMat, group, {
            pos: [Math.cos(a) * 0.065, 0.26, Math.sin(a) * 0.065 - 0.01],
            rot: [Math.PI / 2, 0, 0]
          });
        }
      } else {
        this._mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.028, 18), tsubaMat, group, {
          pos: [0, 0.26, -0.01]
        });
        this._mesh(new THREE.TorusGeometry(0.132, 0.014, 6, 18), metalTrimMat, group, {
          pos: [0, 0.26, -0.01],
          rot: [Math.PI / 2, 0, 0]
        });
      }

      // Blade habaki collar
      this._mesh(new THREE.BoxGeometry(0.056, 0.11, 0.095), metalTrimMat, group, {
        pos: [0, 0.32, 0]
      });

      // Gently curved tapered katana blade extending along +Y
      const length = opts.bladeLength || 2.15;
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.04, 0);
      bladeShape.lineTo(0.075, 0);
      bladeShape.quadraticCurveTo(0.095, length * 0.55, 0.035, length * 0.92);
      bladeShape.lineTo(-0.025, length); // sharp kissaki tip
      bladeShape.quadraticCurveTo(-0.058, length * 0.65, -0.04, 0);
      bladeShape.closePath();

      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2
      });
      bladeGeo.translate(0, 0, -0.01);

      const bladeMesh = this._mesh(bladeGeo, bladeMat, group, {
        pos: [0, 0.34, 0],
        rot: [0, Math.PI / 2, 0],
        castShadow: true
      });

      // Razor-bright edge strip (hamon)
      const edgeMesh = this._mesh(
        new THREE.BoxGeometry(0.012, length * 0.92, 0.022),
        edgeMat,
        group,
        { pos: [0, 0.34 + length * 0.45, -0.064] }
      );

      // Tip glint sprite
      const glintMat = this._trackMat(new THREE.SpriteMaterial({
        map: this.glintTex,
        color: opts.glintColor !== undefined ? opts.glintColor : 0xffffff,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      const glint = new THREE.Sprite(glintMat);
      glint.position.set(0, 0.34 + length * 0.92, -0.02);
      glint.scale.set(0.95, 0.95, 1);
      group.add(glint);

      return {
        group: group,
        bladeMesh: bladeMesh,
        bladeMat: bladeMat,
        edgeMesh: edgeMesh,
        edgeMat: edgeMat,
        glint: glint,
        glintMat: glintMat
      };
    }

    // Shared standard Demon Slayer Corps base torso + waist + open haori panels
    _buildCorpsTorsoWithHaori(leftHaoriMat, rightHaoriMat, collarMat, beltColor) {
      const uniformMat = this._matStd({ color: 0x1e1b20, roughness: 0.78, metalness: 0.04 });
      const buttonMat = this._matStd({ color: 0xd9a84c, roughness: 0.28, metalness: 0.85 });
      const beltMat = this._matStd({ color: beltColor !== undefined ? beltColor : 0xf4f4f0, roughness: 0.62 });
      const buckleMat = this._matStd({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });

      // Lower hidden waist/hips tucked behind counter
      this._mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.9, 16), uniformMat, this.torsoPivot, {
        pos: [0, 0.05, 0],
        castShadow: true
      });

      // Torso inner Corps uniform
      this._mesh(new THREE.CylinderGeometry(0.80, 0.66, 1.48, 18), uniformMat, this.torsoPivot, {
        pos: [0, 1.12, 0],
        scale: [1.08, 1, 0.72],
        castShadow: true,
        receiveShadow: true
      });

      // Standing high Corps collar
      this._mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.26, 16), uniformMat, this.torsoPivot, {
        pos: [0, 1.88, 0.08]
      });

      // Brass buttons down center chest
      for (let i = 0; i < 4; i++) {
        this._mesh(new THREE.SphereGeometry(0.046, 8, 8), buttonMat, this.torsoPivot, {
          pos: [0, 1.62 - i * 0.24, 0.56],
          scale: [1, 1, 0.5]
        });
      }

      // Crisp white leather belt + buckle
      this._mesh(new THREE.CylinderGeometry(0.70, 0.70, 0.14, 18), beltMat, this.torsoPivot, {
        pos: [0, 0.64, 0.02],
        scale: [1.08, 1, 0.74]
      });
      this._mesh(new THREE.BoxGeometry(0.18, 0.16, 0.06), buckleMat, this.torsoPivot, {
        pos: [0, 0.64, 0.52]
      });

      // Open haori back panel (split left/right so Giyu's split haori is flawless)
      this._mesh(new THREE.BoxGeometry(0.95, 1.54, 0.22), rightHaoriMat, this.torsoPivot, {
        pos: [-0.47, 1.06, -0.45],
        castShadow: true
      });
      this._mesh(new THREE.BoxGeometry(0.95, 1.54, 0.22), leftHaoriMat, this.torsoPivot, {
        pos: [0.47, 1.06, -0.45],
        castShadow: true
      });

      // Open haori front right panel (character right = world -X)
      this._mesh(new THREE.BoxGeometry(0.56, 1.50, 0.20), rightHaoriMat, this.torsoPivot, {
        pos: [-0.56, 1.08, 0.43],
        rot: [0, 0.18, -0.05],
        castShadow: true
      });
      // Open haori front left panel (character left = world +X)
      this._mesh(new THREE.BoxGeometry(0.56, 1.50, 0.20), leftHaoriMat, this.torsoPivot, {
        pos: [0.56, 1.08, 0.43],
        rot: [0, -0.18, 0.05],
        castShadow: true
      });

      // Side wrap connecting front & back haori
      this._mesh(new THREE.BoxGeometry(0.24, 1.48, 0.96), rightHaoriMat, this.torsoPivot, {
        pos: [-0.82, 1.08, 0.0],
        castShadow: true
      });
      this._mesh(new THREE.BoxGeometry(0.24, 1.48, 0.96), leftHaoriMat, this.torsoPivot, {
        pos: [0.82, 1.08, 0.0],
        castShadow: true
      });

      // Haori shoulders
      this._mesh(new THREE.SphereGeometry(0.56, 14, 10), rightHaoriMat, this.torsoPivot, {
        pos: [-0.56, 1.66, 0.0],
        scale: [1.1, 0.46, 0.96],
        castShadow: true
      });
      this._mesh(new THREE.SphereGeometry(0.56, 14, 10), leftHaoriMat, this.torsoPivot, {
        pos: [0.56, 1.66, 0.0],
        scale: [1.1, 0.46, 0.96],
        castShadow: true
      });

      // Front lapels
      if (collarMat) {
        this._mesh(new THREE.BoxGeometry(0.11, 1.38, 0.08), collarMat, this.torsoPivot, {
          pos: [-0.30, 1.12, 0.55],
          rot: [0, 0.1, -0.05]
        });
        this._mesh(new THREE.BoxGeometry(0.11, 1.38, 0.08), collarMat, this.torsoPivot, {
          pos: [0.30, 1.12, 0.55],
          rot: [0, -0.1, 0.05]
        });
      }
    }

    // Shared haori arm builder (with wide flared Japanese sleeves!)
    _buildArmWithHaoriSleeve(side, sleeveMat, skinMat, cuffInnerMat) {
      const sign = side === 'right' ? -1 : 1;
      const shoulder = new THREE.Group();
      shoulder.position.set(sign * 1.02, 1.62, 0.05);
      this.torsoPivot.add(shoulder);

      this._mesh(new THREE.SphereGeometry(0.26, 12, 10), sleeveMat, shoulder, { castShadow: true });

      // Upper arm sleeve
      this._mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 12), sleeveMat, shoulder, {
        pos: [0, -0.34, 0],
        castShadow: true
      });

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.74, 0);
      shoulder.add(elbow);

      // Wide rectangular hanging Japanese haori sleeve drapery!
      this._mesh(new THREE.BoxGeometry(0.46, 0.68, 0.44), sleeveMat, elbow, {
        pos: [sign * 0.02, -0.28, -0.04],
        castShadow: true
      });
      if (cuffInnerMat) {
        this._mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.16, 10), cuffInnerMat, elbow, {
          pos: [0, -0.58, 0]
        });
      }

      const wrist = new THREE.Group();
      wrist.position.set(0, -0.68, 0.02);
      elbow.add(wrist);

      this._mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat, wrist, { castShadow: true });

      return { shoulder: shoulder, elbow: elbow, wrist: wrist };
    }

    _buildAnimeHead(skinMat, faceTex, opts) {
      this.headPivot = new THREE.Group();
      this.headPivot.position.set(0, 1.98, 0.04);
      this.torsoPivot.add(this.headPivot);

      // Neck
      this._mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.34, 14), skinMat, this.headPivot, {
        pos: [0, 0.06, 0]
      });

      // Head sphere (rotated -PI/2 so procedural face texture u=0.5 faces +Z!)
      const headMat = faceTex
        ? this._matStd({ map: faceTex, roughness: 0.62, metalness: 0.02 })
        : skinMat;

      this._mesh(new THREE.SphereGeometry(0.54, 24, 20), headMat, this.headPivot, {
        pos: [0, 0.56, 0],
        rot: [0, faceTex ? -Math.PI / 2 : 0, 0],
        scale: [0.94, 1.04, 0.94],
        castShadow: true,
        receiveShadow: true
      });

      // Ears
      const earGeo = new THREE.SphereGeometry(0.11, 10, 8);
      this._mesh(earGeo, skinMat, this.headPivot, {
        pos: [-0.49, 0.52, -0.02],
        scale: [0.55, 0.95, 0.72]
      });
      this._mesh(earGeo, skinMat, this.headPivot, {
        pos: [0.49, 0.52, -0.02],
        scale: [0.55, 0.95, 0.72]
      });

      // Subtle sculpted nose
      this._mesh(new THREE.ConeGeometry(0.055, 0.14, 6), skinMat, this.headPivot, {
        pos: [0, 0.49, 0.51],
        rot: [Math.PI * 0.42, 0, 0]
      });

      // Stylized anime eyes
      const scleraMat = this._matStd({ color: 0xffffff, roughness: 0.18 });
      const irisMat = this._matStd({
        color: opts.irisColor || 0x1e293b,
        emissive: opts.irisEmissive || 0x000000,
        emissiveIntensity: opts.irisEmissiveIntensity || 0,
        roughness: 0.15
      });
      const pupilMat = this._matBasic({ color: 0x0f0f12 });
      const shineMat = this._matBasic({ color: 0xffffff });

      this.eyeGlowMat = this._matBasic({
        color: opts.eyeGlowColor || 0xff3b30,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const eyeY = opts.eyeY !== undefined ? opts.eyeY : 0.60;
      const eyeX = opts.eyeX !== undefined ? opts.eyeX : 0.185;
      const eyeScaleY = opts.eyeScaleY !== undefined ? opts.eyeScaleY : 0.92;

      for (const side of [-1, 1]) {
        if (opts.skipLeftEye && side === 1) continue; // e.g., Zoro's closed scarred left eye

        // Sclera
        this._mesh(new THREE.SphereGeometry(0.102, 12, 10), scleraMat, this.headPivot, {
          pos: [side * eyeX, eyeY, 0.445],
          scale: [1.08, eyeScaleY, 0.45]
        });
        // Colored iris
        this._mesh(new THREE.SphereGeometry(0.068, 12, 10), irisMat, this.headPivot, {
          pos: [side * eyeX, eyeY - 0.004, 0.478],
          scale: [0.95, 1.0, 0.45]
        });
        // Pupil
        this._mesh(new THREE.SphereGeometry(0.036, 10, 8), pupilMat, this.headPivot, {
          pos: [side * eyeX, eyeY - 0.004, 0.498],
          scale: [0.85, 1.0, 0.4]
        });
        // Catchlight highlight
        this._mesh(new THREE.SphereGeometry(0.022, 8, 6), shineMat, this.headPivot, {
          pos: [side * eyeX - 0.022, eyeY + 0.026, 0.506]
        });
        // Storm eye glow halo
        const glow = this._mesh(new THREE.SphereGeometry(0.135, 10, 8), this.eyeGlowMat, this.headPivot, {
          pos: [side * eyeX, eyeY, 0.49],
          scale: [1.1, 0.85, 0.5]
        });
        this.eyeGlowMeshes.push(glow);
      }

      // Expressive anime eyebrows
      const browMat = this._matStd({ color: opts.browColor || 0x1a1618, roughness: 0.8 });
      const browGeo = new THREE.BoxGeometry(0.24, 0.045, 0.06);
      this.leftBrow = this._mesh(browGeo, browMat, this.headPivot, {
        pos: [-0.195, eyeY + 0.13, 0.48],
        rot: [0, 0, -0.16]
      });
      this.rightBrow = this._mesh(browGeo, browMat, this.headPivot, {
        pos: [0.195, eyeY + 0.13, 0.48],
        rot: [0, 0, 0.16]
      });

      this.irisMat = irisMat;
    }

    _buildAuraRing(tex, radius, pos, rot, spinSpeed, baseScale) {
      const mat = this._matBasic({
        map: tex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const mesh = this._mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat, this.torsoPivot, {
        pos: pos,
        rot: rot
      });
      this.auraMeshes.push({
        mesh: mesh,
        mat: mat,
        spinSpeed: spinSpeed,
        baseScale: baseScale || 1.0,
        baseRotX: rot[0],
        baseRotY: rot[1]
      });
      return mesh;
    }

    _buildAuraParticlePool(count, colorHex, size, radiusMin, radiusMax) {
      const mat = this._matBasic({
        color: colorHex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const geo = new THREE.SphereGeometry(size, 6, 6);
      for (let i = 0; i < count; i++) {
        const mesh = this._mesh(geo, mat, this.torsoPivot);
        this.auraParticles.push({
          mesh: mesh,
          mat: mat,
          angle: (i / count) * Math.PI * 2,
          speed: 1.4 + (i % 5) * 0.35,
          radius: radiusMin + ((i * 37) % 100) / 100 * (radiusMax - radiusMin),
          height: 0.4 + ((i * 53) % 100) / 100 * 2.4,
          phase: i * 0.7
        });
      }
    }

    _setIdleTargets() {
      this.targets.torsoY = 0;
      this.targets.torsoX = 0.04;
      this.targets.torsoZ = 0;
      this.targets.headX = 0.06;
      this.targets.headY = 0;
      this.targets.headZ = 0;
      this.targets.browAngle = this.stormMode ? 0.36 : 0.16;

      this.targets.rShoulderX = -0.45;
      this.targets.rShoulderY = 0.22;
      this.targets.rShoulderZ = -0.28;
      this.targets.rElbowX = -0.85;
      this.targets.rWristZ = 0.12;
      this.targets.rWristX = 0.1;

      this.targets.lShoulderX = this.dualWield ? -0.45 : -0.28;
      this.targets.lShoulderY = this.dualWield ? -0.22 : -0.1;
      this.targets.lShoulderZ = this.dualWield ? 0.28 : 0.22;
      this.targets.lElbowX = this.dualWield ? -0.85 : -0.62;
      this.targets.lWristZ = -0.12;
      this.targets.lWristX = 0.1;

      this.targets.rootX = 0;
      this.targets.rootZ = this.baseZ;
    }

    _onStormChange(_active) {}
    _onUpdateExtra(_effDt, _safeDt) {}
    _onDualWieldChange(_enabled) {}
    _onResetExtra() {}

    // ---------------- Public API (Exact match with ChefBoss) ----------------

    reset() {
      this.dualWield = false;
      this.stormMode = false;
      this.defeated = false;
      this.poseState = 'idle';
      this.poseTimer = 0;
      this.leftWeaponScale = 0.001;
      if (this.leftWeaponObj && this.leftWeaponObj.group) {
        this.leftWeaponObj.group.visible = false;
        this.leftWeaponObj.group.scale.set(0.001, 0.001, 0.001);
      }
      this.rightGlintIntensity = 0;
      this.leftGlintIntensity = 0;
      if (this.eyeGlowMat) this.eyeGlowMat.opacity = 0;
      for (const a of this.auraMeshes) a.mat.opacity = 0;
      for (const p of this.auraParticles) p.mat.opacity = 0;

      this.root.position.set(0, this.baseY, this.baseZ);
      this.root.rotation.set(0, 0, 0);
      this._onStormChange(false);
      this._onDualWieldChange(false);
      this._onResetExtra();
      this._setIdleTargets();
      this.current = Object.assign({}, this.targets);
    }

    setDualWield(enabled) {
      const next = Boolean(enabled);
      if (next && !this.dualWield) {
        if (this.leftWeaponObj && this.leftWeaponObj.group) {
          this.leftWeaponObj.group.visible = true;
        }
        this.leftGlintIntensity = 1.0;
        this.targets.lShoulderX = -1.6;
        this.targets.lShoulderZ = 0.72;
        this.targets.lElbowX = -0.45;
        this.poseTimer = 0.45;
        this.poseState = 'telegraph';
      }
      this.dualWield = next;
      if (!next && this.leftWeaponObj && this.leftWeaponObj.group) {
        this.leftWeaponScale = 0.001;
        this.leftWeaponObj.group.visible = false;
      }
      this._onDualWieldChange(next);
    }

    telegraphPose(attackType, targetX, angle, isSecondKnife) {
      if (this.defeated) return;
      const tx = typeof targetX === 'number' ? Math.max(-2.6, Math.min(2.6, targetX)) : 0;
      const ang = typeof angle === 'number' ? angle : 0;
      const useLeft = Boolean(isSecondKnife) && this.dualWield;

      this.poseState = 'telegraph';
      this.poseTimer = 0.9;
      this.activeSide = useLeft ? 'left' : 'right';

      this.targets.rootX = tx * 0.28;
      this.targets.rootZ = this.baseZ - 0.15;
      this.targets.torsoY = tx * 0.14;
      this.targets.torsoX = -0.08;
      this.targets.torsoZ = Math.max(-0.2, Math.min(0.2, ang * 0.22));
      this.targets.headY = tx * 0.11;
      this.targets.headX = 0.1;
      this.targets.browAngle = 0.36;

      // Iconic signature attack stances
      if (attackType === 'thunderclap_flash' || attackType === 'thunder_sixfold') {
        // Low coiled iaijutsu lightning draw
        this.targets.torsoX = 0.28;
        this.targets.torsoY = -0.42;
        this.targets.headX = -0.14;
        this.targets.rShoulderX = -0.45;
        this.targets.rShoulderY = 0.65;
        this.targets.rShoulderZ = 0.42;
        this.targets.rElbowX = -1.25;
        this.targets.rWristZ = 0.72;
        this.rightGlintIntensity = 1.4;
        return;
      }

      if (attackType === 'giyu_dead_calm') {
        // Stoic flat horizontal guard stance
        this.targets.torsoX = 0.04;
        this.targets.torsoY = 0.22;
        this.targets.rShoulderX = -1.05;
        this.targets.rShoulderY = -0.2;
        this.targets.rShoulderZ = 0.25;
        this.targets.rElbowX = -0.65;
        this.targets.rWristZ = 1.35;
        this.rightGlintIntensity = 1.15;
        return;
      }

      if (attackType === 'oni_giri') {
        // Crossed twin sword Oni Giri stance
        this.targets.torsoX = 0.18;
        this.targets.headX = 0.2;
        this.targets.rShoulderX = -1.45;
        this.targets.rShoulderZ = 0.68;
        this.targets.rElbowX = -0.6;
        this.targets.rWristZ = -0.5;
        this.rightGlintIntensity = 1.25;
        if (this.dualWield) {
          this.targets.lShoulderX = -1.45;
          this.targets.lShoulderZ = -0.68;
          this.targets.lElbowX = -0.6;
          this.targets.lWristZ = 0.5;
          this.leftGlintIntensity = 1.25;
        }
        return;
      }

      if (attackType === 'malevolent_shrine') {
        // Raised twin hands domain expansion pose
        this.targets.torsoX = -0.14;
        this.targets.rShoulderX = -1.75;
        this.targets.rShoulderY = -0.45;
        this.targets.rShoulderZ = 0.52;
        this.targets.rElbowX = -0.85;
        this.targets.lShoulderX = -1.75;
        this.targets.lShoulderY = 0.45;
        this.targets.lShoulderZ = -0.52;
        this.targets.lElbowX = -0.85;
        this.rightGlintIntensity = 1.35;
        this.leftGlintIntensity = 1.35;
        return;
      }

      if (attackType === 'xcross' || attackType === 'dual' || attackType === 'dice_grid' || attackType === 'scissor_pinch') {
        this.targets.rShoulderX = -2.42;
        this.targets.rShoulderY = 0.35;
        this.targets.rShoulderZ = -0.68;
        this.targets.rElbowX = -0.22;
        this.targets.rWristZ = ang * 0.65 - 0.25;
        this.targets.rWristX = -0.25;
        this.rightGlintIntensity = 1.05;

        if (this.dualWield || this.bossId === 'sukuna') {
          this.targets.lShoulderX = -2.42;
          this.targets.lShoulderY = -0.35;
          this.targets.lShoulderZ = 0.68;
          this.targets.lElbowX = -0.22;
          this.targets.lWristZ = -ang * 0.65 + 0.25;
          this.targets.lWristX = -0.25;
          this.leftGlintIntensity = 1.05;
        }
        return;
      }

      if (useLeft) {
        this.targets.lShoulderX = -2.48;
        this.targets.lShoulderY = -0.25 - tx * 0.08;
        this.targets.lShoulderZ = 0.58 - ang * 0.38;
        this.targets.lElbowX = -0.18;
        this.targets.lWristZ = -ang * 0.72;
        this.targets.lWristX = -0.28;
        this.leftGlintIntensity = attackType === 'invisible' ? 1.35 : 1.05;
      } else {
        this.targets.rShoulderX = -2.48;
        this.targets.rShoulderY = 0.25 - tx * 0.08;
        this.targets.rShoulderZ = -0.58 - ang * 0.38;
        this.targets.rElbowX = -0.18;
        this.targets.rWristZ = -ang * 0.72;
        this.targets.rWristX = -0.28;
        this.rightGlintIntensity = attackType === 'invisible' ? 1.35 : 1.05;
      }
    }

    strikePose(attackType, side) {
      if (this.defeated) return;
      this.poseState = 'strike';
      this.poseTimer = 0.34;

      const strikeBoth = side === 'both' || attackType === 'xcross' || attackType === 'dual' || attackType === 'oni_giri' || attackType === 'malevolent_shrine';
      const strikeLeft = side === 'left' && this.dualWield;

      this.targets.torsoX = 0.26;
      this.targets.rootZ = this.baseZ + 0.42;
      this.targets.browAngle = 0.44;

      if (strikeBoth || !strikeLeft) {
        this.targets.rShoulderX = -0.78;
        this.targets.rShoulderY = -0.4;
        this.targets.rShoulderZ = 0.42;
        this.targets.rElbowX = -0.14;
        this.targets.rWristX = 0.65;
        this.targets.rWristZ = 0.38;
        this.rightGlintIntensity = 0.72;
        if (!strikeBoth) this.targets.torsoY = 0.30;
      }

      if ((strikeBoth && (this.dualWield || this.bossId === 'sukuna')) || strikeLeft) {
        this.targets.lShoulderX = -0.78;
        this.targets.lShoulderY = 0.4;
        this.targets.lShoulderZ = -0.42;
        this.targets.lElbowX = -0.14;
        this.targets.lWristX = 0.65;
        this.targets.lWristZ = -0.38;
        this.leftGlintIntensity = 0.72;
        if (!strikeBoth) this.targets.torsoY = -0.30;
      }
    }

    setStormMode(active) {
      this.stormMode = Boolean(active);
      this._onStormChange(this.stormMode);
    }

    setDefeated(defeated) {
      this.defeated = Boolean(defeated);
      if (this.defeated) {
        this.poseState = 'idle';
        this.rightGlintIntensity = 0;
        this.leftGlintIntensity = 0;
        this.targets.torsoX = 0.42;
        this.targets.torsoZ = 0.14;
        this.targets.headX = 0.38;
        this.targets.headZ = -0.24;
        this.targets.browAngle = -0.22;
        this.targets.rShoulderX = -0.12;
        this.targets.rShoulderZ = -0.15;
        this.targets.rElbowX = -0.25;
        this.targets.lShoulderX = -0.12;
        this.targets.lShoulderZ = 0.15;
        this.targets.lElbowX = -0.25;
      } else {
        this._setIdleTargets();
      }
    }

    update(dt, timeScale) {
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      const scale = timeScale !== undefined ? timeScale : 1;
      const effDt = safeDt * Math.max(0.2, scale);
      this.elapsed += effDt;

      if (!this.defeated && this.poseTimer > 0) {
        this.poseTimer -= effDt;
        if (this.poseTimer <= 0) {
          this.poseState = 'idle';
          this._setIdleTargets();
        }
      }

      const lerpRate = this.poseState === 'strike' ? 21.0 : (this.poseState === 'telegraph' ? 11.5 : 5.5);
      const k = Math.min(1, effDt * lerpRate);
      for (const key in this.targets) {
        this.current[key] += (this.targets[key] - this.current[key]) * k;
      }

      const breatheSpeed = this.stormMode ? 4.6 : 2.2;
      const breatheAmt = this.defeated ? 0.02 : (this.stormMode ? 0.068 : 0.04);
      const bob = Math.sin(this.elapsed * breatheSpeed) * breatheAmt;
      const dizzySway = this.defeated ? Math.sin(this.elapsed * 2.4) * 0.08 : 0;

      this.root.position.set(this.current.rootX, this.baseY + bob, this.current.rootZ);
      this.torsoPivot.rotation.set(this.current.torsoX, this.current.torsoY, this.current.torsoZ + dizzySway);

      if (this.headPivot) {
        this.headPivot.rotation.set(
          this.current.headX + (this.poseState === 'idle' ? Math.sin(this.elapsed * 1.45) * 0.032 : 0),
          this.current.headY,
          this.current.headZ + dizzySway * 1.2
        );
      }

      if (this.leftBrow) this.leftBrow.rotation.z = -this.current.browAngle;
      if (this.rightBrow) this.rightBrow.rotation.z = this.current.browAngle;

      if (this.rShoulderPivot) {
        this.rShoulderPivot.rotation.set(this.current.rShoulderX, this.current.rShoulderY, this.current.rShoulderZ);
        this.rElbowPivot.rotation.x = this.current.rElbowX;
        this.rWristPivot.rotation.set(this.current.rWristX, 0, this.current.rWristZ);
      }
      if (this.lShoulderPivot) {
        this.lShoulderPivot.rotation.set(this.current.lShoulderX, this.current.lShoulderY, this.current.lShoulderZ);
        this.lElbowPivot.rotation.x = this.current.lElbowX;
        this.lWristPivot.rotation.set(this.current.lWristX, 0, this.current.lWristZ);
      }

      // Dual-wield pop-in animation
      if (this.dualWield && this.leftWeaponObj && this.leftWeaponObj.group) {
        this.leftWeaponScale += (1.0 - this.leftWeaponScale) * Math.min(1, safeDt * 12.0);
        this.leftWeaponObj.group.scale.set(this.leftWeaponScale, this.leftWeaponScale, this.leftWeaponScale);
      }

      // Weapon glint pulsing
      const glintDecay = this.poseState === 'telegraph' ? 0.55 : 2.8;
      this.rightGlintIntensity = Math.max(0, this.rightGlintIntensity - safeDt * glintDecay);
      this.leftGlintIntensity = Math.max(0, this.leftGlintIntensity - safeDt * glintDecay);
      const glintPulse = 0.8 + Math.sin(this.elapsed * 22) * 0.25;

      if (this.rightWeaponObj && this.rightWeaponObj.glintMat) {
        this.rightWeaponObj.glintMat.opacity = Math.min(1, this.rightGlintIntensity * glintPulse);
        const rg = 0.55 + this.rightGlintIntensity * 0.9;
        this.rightWeaponObj.glint.scale.set(rg, rg, 1);
      }
      if (this.leftWeaponObj && this.leftWeaponObj.glintMat) {
        this.leftWeaponObj.glintMat.opacity = Math.min(1, this.leftGlintIntensity * glintPulse);
        const lg = 0.55 + this.leftGlintIntensity * 0.9;
        this.leftWeaponObj.glint.scale.set(lg, lg, 1);
      }

      // Secondary gentle sway (earrings, ponytail, bandana ribbons)
      for (const s of this.swayParts) {
        s.mesh.rotation.z = s.baseRotZ + Math.sin(this.elapsed * s.freq + s.phase) * s.amp;
      }

      // Storm eye glow & aura rings & orbiting particles
      if (this.stormMode && !this.defeated) {
        const sp = 0.6 + Math.sin(this.elapsed * 9.5) * 0.4;
        if (this.eyeGlowMat) {
          this.eyeGlowMat.opacity = 0.48 + sp * 0.38;
          const gs = 0.92 + sp * 0.35;
          for (const g of this.eyeGlowMeshes) g.scale.set(gs * 1.1, gs * 0.85, 0.5);
        }
        for (const a of this.auraMeshes) {
          a.mat.opacity = 0.46 + sp * 0.32;
          a.mesh.rotation.z += effDt * a.spinSpeed;
          const s = a.baseScale * (0.96 + sp * 0.12);
          a.mesh.scale.set(s, s, 1);
        }
        for (const p of this.auraParticles) {
          p.mat.opacity = 0.65 + sp * 0.3;
          p.angle += effDt * p.speed;
          const py = ((p.height + this.elapsed * 1.35 + p.phase) % 2.8) + 0.35;
          p.mesh.position.set(Math.cos(p.angle) * p.radius, py, Math.sin(p.angle) * p.radius * 0.65 - 0.1);
        }
      } else {
        if (this.eyeGlowMat) this.eyeGlowMat.opacity = Math.max(0, this.eyeGlowMat.opacity - safeDt * 4);
        for (const a of this.auraMeshes) a.mat.opacity = Math.max(0, a.mat.opacity - safeDt * 3.5);
        for (const p of this.auraParticles) p.mat.opacity = Math.max(0, p.mat.opacity - safeDt * 4);
      }

      this._onUpdateExtra(effDt, safeDt);
    }

    dispose() {
      if (this.scene && this.root) {
        this.scene.remove(this.root);
      }
      for (const g of this._geometries) {
        if (g && typeof g.dispose === 'function') g.dispose();
      }
      for (const m of this._materials) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
      for (const t of this._textures) {
        if (t && typeof t.dispose === 'function') t.dispose();
      }
      this._geometries.length = 0;
      this._materials.length = 0;
      this._textures.length = 0;
    }
  }

  // =========================================================================
  // 1. Kamado Tanjiro (Kimetsu no Yaiba)
  // =========================================================================

  class TanjiroBoss extends AnimeBossBase {
    constructor(scene) {
      super(scene, 'tanjiro');

      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      const skinMat = this._matStd({ color: 0xf6cfb0, roughness: 0.6 });
      const ichimatsuTex = this._trackTex(createIchimatsuTexture());
      const haoriMat = this._matStd({ map: ichimatsuTex, roughness: 0.78 });
      const lapelMat = this._matStd({ color: 0x161616, roughness: 0.75 });
      const hairDarkMat = this._matStd({ color: 0x240b0e, roughness: 0.75 });
      const hairBurgundyMat = this._matStd({ color: 0x4a151d, roughness: 0.72 });

      // Body with iconic green-black checkered haori
      this._buildCorpsTorsoWithHaori(haoriMat, haoriMat, lapelMat, 0xf2f2ee);

      // Head + crimson eyes
      this._buildAnimeHead(skinMat, null, {
        irisColor: 0xb91c1c,
        irisEmissive: 0x450a0a,
        irisEmissiveIntensity: 0.25,
        eyeGlowColor: 0xff3b30,
        browColor: 0x2d0d12
      });

      // Iconic forehead scar (upper LEFT forehead = world +X!)
      this.scarMat = this._matStd({
        color: 0x8b1e24,
        emissive: 0x3b070a,
        emissiveIntensity: 0.15,
        roughness: 0.55
      });
      this._mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), this.scarMat, this.headPivot, {
        pos: [0.22, 0.80, 0.45],
        rot: [0.2, -0.35, -0.35]
      });
      this._mesh(new THREE.ConeGeometry(0.05, 0.12, 5), this.scarMat, this.headPivot, {
        pos: [0.29, 0.86, 0.42],
        rot: [0.1, -0.3, -0.65]
      });
      this._mesh(new THREE.ConeGeometry(0.04, 0.1, 5), this.scarMat, this.headPivot, {
        pos: [0.17, 0.87, 0.46],
        rot: [0.1, -0.25, 0.4]
      });

      // Burgundy-black spiky hair crown + sweeping bangs
      this._mesh(new THREE.SphereGeometry(0.56, 18, 14), hairDarkMat, this.headPivot, {
        pos: [0, 0.68, -0.05],
        scale: [1.02, 0.96, 1.02]
      });
      // Swept spiky tufts around crown & back
      const crownSpikes = [
        { pos: [0, 1.06, 0.05], rot: [0.25, 0, 0], r: 0.18, h: 0.52, m: hairBurgundyMat },
        { pos: [-0.22, 1.02, 0.1], rot: [0.35, 0, 0.38], r: 0.17, h: 0.48, m: hairBurgundyMat },
        { pos: [0.22, 1.02, 0.1], rot: [0.35, 0, -0.38], r: 0.17, h: 0.48, m: hairBurgundyMat },
        { pos: [-0.42, 0.84, 0.04], rot: [0.15, 0, 0.82], r: 0.17, h: 0.46, m: hairDarkMat },
        { pos: [0.42, 0.84, 0.04], rot: [0.15, 0, -0.82], r: 0.17, h: 0.46, m: hairDarkMat },
        { pos: [-0.48, 0.62, -0.14], rot: [-0.25, 0, 1.05], r: 0.15, h: 0.45, m: hairBurgundyMat },
        { pos: [0.48, 0.62, -0.14], rot: [-0.25, 0, -1.05], r: 0.15, h: 0.45, m: hairBurgundyMat },
        { pos: [0, 0.94, -0.32], rot: [-0.85, 0, 0], r: 0.22, h: 0.56, m: hairBurgundyMat },
        { pos: [-0.26, 0.82, -0.36], rot: [-0.95, 0, 0.35], r: 0.18, h: 0.48, m: hairDarkMat },
        { pos: [0.26, 0.82, -0.36], rot: [-0.95, 0, -0.35], r: 0.18, h: 0.48, m: hairDarkMat },
        { pos: [0, 0.56, -0.44], rot: [-1.85, 0, 0], r: 0.2, h: 0.44, m: hairDarkMat },
        // Front bangs swept upward/sideways leaving scar visible
        { pos: [-0.14, 0.88, 0.42], rot: [1.15, -0.25, 0.35], r: 0.12, h: 0.36, m: hairBurgundyMat },
        { pos: [-0.32, 0.82, 0.34], rot: [1.05, -0.4, 0.62], r: 0.12, h: 0.38, m: hairDarkMat },
        { pos: [0.02, 0.94, 0.42], rot: [0.95, 0.15, -0.15], r: 0.12, h: 0.32, m: hairBurgundyMat },
        { pos: [0.36, 0.80, 0.30], rot: [0.95, 0.45, -0.58], r: 0.12, h: 0.36, m: hairDarkMat }
      ];
      for (const s of crownSpikes) this._addSpike(this.headPivot, s.r, s.h, s.m, s.pos, s.rot);

      // Iconic white-and-red rectangular Hanafuda Earrings!
      const hanaTex = this._trackTex(createHanafudaTexture());
      const hanaMat = this._matStd({ map: hanaTex, roughness: 0.42, metalness: 0.08 });
      const ringMat = this._matStd({ color: 0x333333, metalness: 0.8, roughness: 0.3 });

      for (const side of [-1, 1]) {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.51, 0.40, 0.05);
        this.headPivot.add(earPivot);

        this._mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12), ringMat, earPivot, {
          pos: [0, -0.02, 0]
        });
        this._mesh(new THREE.BoxGeometry(0.115, 0.25, 0.022), hanaMat, earPivot, {
          pos: [0, -0.17, 0]
        });
        this.swayParts.push({ mesh: earPivot, baseRotZ: side * -0.08, freq: 3.1, amp: 0.09, phase: side });
      }

      // Articulated haori arms
      const rArm = this._buildArmWithHaoriSleeve('right', haoriMat, skinMat, lapelMat);
      this.rShoulderPivot = rArm.shoulder;
      this.rElbowPivot = rArm.elbow;
      this.rWristPivot = rArm.wrist;

      const lArm = this._buildArmWithHaoriSleeve('left', haoriMat, skinMat, lapelMat);
      this.lShoulderPivot = lArm.shoulder;
      this.lElbowPivot = lArm.elbow;
      this.lWristPivot = lArm.wrist;

      // Right hand: Jet-black Nichirin Katana (turns blazing crimson-red in Storm Mode!)
      this.rightWeaponObj = this._buildKatana({
        hiltColor: '#171717',
        diamondColor: '#b91c1c',
        tsubaColor: 0x171717,
        trimColor: 0xd9a84c,
        tsubaStyle: 'sunwheel',
        bladeColor: 0x15171c,
        edgeColor: 0x94a3b8,
        bladeEmissive: 0x0f172a,
        bladeEmissiveIntensity: 0.15,
        glintColor: 0xfb923c,
        bladeLength: 2.2
      });
      this.rightWeaponObj.group.position.set(0, 0.02, 0.10);
      this.rightWeaponObj.group.rotation.x = 0.65;
      this.rWristPivot.add(this.rightWeaponObj.group);

      // Storm Mode: Fiery Flame Aura Rings & Embers!
      const flameTex = this._trackTex(createAuraRingTexture(
        'rgba(255,210,80,0.85)',
        'rgba(249,115,22,0.72)',
        'rgba(220,38,38,0.45)',
        'flame'
      ));
      this._buildAuraRing(flameTex, 2.0, [0, 1.85, -0.58], [0, 0, 0], 1.2, 1.0);
      this._buildAuraRing(flameTex, 1.55, [0, 1.9, -0.45], [0, 0, 0.5], -1.8, 0.95);
      this._buildAuraParticlePool(18, 0xfb923c, 0.068, 1.05, 1.85);

      this.reset();
    }

    _onStormChange(active) {
      if (!this.rightWeaponObj) return;
      if (active) {
        // Crimson Red Nichirin Blade!
        this.rightWeaponObj.bladeMat.color.setHex(0xdc2626);
        this.rightWeaponObj.bladeMat.emissive.setHex(0xf97316);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 1.45;
        this.rightWeaponObj.edgeMat.color.setHex(0xfef08a);
        this.scarMat.emissive.setHex(0xff3b30);
        this.scarMat.emissiveIntensity = 1.8;
        this.irisMat.emissive.setHex(0xff4500);
        this.irisMat.emissiveIntensity = 1.5;
      } else {
        this.rightWeaponObj.bladeMat.color.setHex(0x15171c);
        this.rightWeaponObj.bladeMat.emissive.setHex(0x0f172a);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 0.15;
        this.rightWeaponObj.edgeMat.color.setHex(0x94a3b8);
        this.scarMat.emissive.setHex(0x3b070a);
        this.scarMat.emissiveIntensity = 0.15;
        this.irisMat.emissive.setHex(0x450a0a);
        this.irisMat.emissiveIntensity = 0.25;
      }
    }
  }

  // =========================================================================
  // 2. Tomioka Giyu — Thủy Trụ (Kimetsu no Yaiba)
  // =========================================================================

  class GiyuBoss extends AnimeBossBase {
    constructor(scene) {
      super(scene, 'giyu');

      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      const skinMat = this._matStd({ color: 0xf5d2b8, roughness: 0.58 });
      // Split haori: RIGHT side (-X) solid dark maroon/crimson, LEFT side (+X) geometric kikkō pattern!
      const maroonMat = this._matStd({ color: 0x6b1d2f, roughness: 0.76 });
      const kikkoTex = this._trackTex(createGiyuKikkoTexture());
      const kikkoMat = this._matStd({ map: kikkoTex, roughness: 0.76 });
      const collarMat = this._matStd({ color: 0x1a1c22, roughness: 0.78 });
      const hairMat = this._matStd({ color: 0x141720, roughness: 0.72 });

      // Notice order: _buildCorpsTorsoWithHaori(leftHaoriMat, rightHaoriMat, ...)
      this._buildCorpsTorsoWithHaori(kikkoMat, maroonMat, collarMat, 0xf2f2ee);

      // Head + stoic deep-blue eyes
      this._buildAnimeHead(skinMat, null, {
        irisColor: 0x1d4ed8,
        irisEmissive: 0x0c4a6e,
        irisEmissiveIntensity: 0.3,
        eyeGlowColor: 0x38bdf8,
        browColor: 0x141720,
        eyeScaleY: 0.80 // sharper stoic eyes
      });

      // Messy spiky jet-black hair + low ponytail behind head!
      this._mesh(new THREE.SphereGeometry(0.55, 18, 14), hairMat, this.headPivot, {
        pos: [0, 0.68, -0.05],
        scale: [1.03, 0.96, 1.03]
      });

      const spikes = [
        { pos: [0, 1.02, -0.08], rot: [-0.45, 0, 0], r: 0.2, h: 0.54 },
        { pos: [-0.26, 0.95, 0.0], rot: [-0.2, 0, 0.52], r: 0.18, h: 0.52 },
        { pos: [0.26, 0.95, 0.0], rot: [-0.2, 0, -0.52], r: 0.18, h: 0.52 },
        { pos: [-0.46, 0.78, -0.05], rot: [-0.25, 0, 0.95], r: 0.17, h: 0.50 },
        { pos: [0.46, 0.78, -0.05], rot: [-0.25, 0, -0.95], r: 0.17, h: 0.50 },
        { pos: [-0.44, 0.54, -0.18], rot: [-0.4, 0, 1.25], r: 0.15, h: 0.48 },
        { pos: [0.44, 0.54, -0.18], rot: [-0.4, 0, -1.25], r: 0.15, h: 0.48 },
        // Long sweeping bangs framing face
        { pos: [-0.18, 0.88, 0.40], rot: [2.4, -0.15, 0.28], r: 0.11, h: 0.34 },
        { pos: [0.06, 0.90, 0.43], rot: [2.45, 0.12, -0.18], r: 0.10, h: 0.34 },
        { pos: [0.28, 0.84, 0.35], rot: [2.35, 0.3, -0.45], r: 0.12, h: 0.38 },
        { pos: [-0.36, 0.82, 0.30], rot: [2.3, -0.35, 0.48], r: 0.12, h: 0.38 }
      ];
      for (const s of spikes) this._addSpike(this.headPivot, s.r, s.h, hairMat, s.pos, s.rot);

      // Iconic low ponytail tied at the back of his head
      const ponyPivot = new THREE.Group();
      ponyPivot.position.set(0, 0.36, -0.48);
      this.headPivot.add(ponyPivot);

      const tieMat = this._matStd({ color: 0x0f172a, roughness: 0.6 });
      this._mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 14), tieMat, ponyPivot, {
        rot: [Math.PI / 2, 0, 0]
      });
      this._addSpike(ponyPivot, 0.16, 0.86, hairMat, [0, -0.05, -0.06], [-2.75, 0, 0]);
      this._addSpike(ponyPivot, 0.11, 0.62, hairMat, [-0.10, -0.08, -0.08], [-2.68, 0, 0.25]);
      this._addSpike(ponyPivot, 0.11, 0.62, hairMat, [0.10, -0.08, -0.08], [-2.68, 0, -0.25]);
      this.swayParts.push({ mesh: ponyPivot, baseRotZ: 0, freq: 2.2, amp: 0.08, phase: 0 });

      // Articulated split-haori sleeves!
      const rArm = this._buildArmWithHaoriSleeve('right', maroonMat, skinMat, collarMat);
      this.rShoulderPivot = rArm.shoulder;
      this.rElbowPivot = rArm.elbow;
      this.rWristPivot = rArm.wrist;

      const lArm = this._buildArmWithHaoriSleeve('left', kikkoMat, skinMat, collarMat);
      this.lShoulderPivot = lArm.shoulder;
      this.lElbowPivot = lArm.elbow;
      this.lWristPivot = lArm.wrist;

      // Right hand: Deep-blue Nichirin Katana with hexagonal bronze/orange tsuba
      this.rightWeaponObj = this._buildKatana({
        hiltColor: '#171717',
        diamondColor: '#0284c7',
        tsubaColor: 0xc2410c,
        trimColor: 0xd97706,
        tsubaStyle: 'hex',
        bladeColor: 0x1e40af,
        edgeColor: 0x7dd3fc,
        bladeEmissive: 0x0c4a6e,
        bladeEmissiveIntensity: 0.35,
        glintColor: 0x38bdf8,
        bladeLength: 2.25
      });
      this.rightWeaponObj.group.position.set(0, 0.02, 0.10);
      this.rightWeaponObj.group.rotation.x = 0.65;
      this.rWristPivot.add(this.rightWeaponObj.group);

      // Storm Mode: Serene swirling cyan/ocean-blue water mist aura rings
      const waterTex = this._trackTex(createAuraRingTexture(
        'rgba(224,242,254,0.85)',
        'rgba(56,189,248,0.68)',
        'rgba(2,132,199,0.42)',
        'water'
      ));
      this._buildAuraRing(waterTex, 2.05, [0, 1.82, -0.58], [0, 0, 0], 0.85, 1.0);
      this._buildAuraRing(waterTex, 1.65, [0, 1.45, 0.05], [Math.PI * 0.42, 0, 0], -1.35, 1.02);
      this._buildAuraParticlePool(18, 0x38bdf8, 0.062, 1.05, 1.9);

      this.reset();
    }

    _onStormChange(active) {
      if (!this.rightWeaponObj) return;
      if (active) {
        this.rightWeaponObj.bladeMat.color.setHex(0x0ea5e9);
        this.rightWeaponObj.bladeMat.emissive.setHex(0x38bdf8);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 1.25;
        this.rightWeaponObj.edgeMat.color.setHex(0xe0f2fe);
        this.irisMat.emissive.setHex(0x38bdf8);
        this.irisMat.emissiveIntensity = 1.45;
      } else {
        this.rightWeaponObj.bladeMat.color.setHex(0x1e40af);
        this.rightWeaponObj.bladeMat.emissive.setHex(0x0c4a6e);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 0.35;
        this.rightWeaponObj.edgeMat.color.setHex(0x7dd3fc);
        this.irisMat.emissive.setHex(0x0c4a6e);
        this.irisMat.emissiveIntensity = 0.3;
      }
    }
  }

  // =========================================================================
  // 3. Agatsuma Zenitsu (Kimetsu no Yaiba)
  // =========================================================================

  class ZenitsuBoss extends AnimeBossBase {
    constructor(scene) {
      super(scene, 'zenitsu');

      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      const skinMat = this._matStd({ color: 0xf7d2b4, roughness: 0.6 });
      const haoriTex = this._trackTex(createZenitsuHaoriTexture());
      const haoriMat = this._matStd({ map: haoriTex, roughness: 0.72 });
      const lapelMat = this._matStd({ color: 0xfacc15, roughness: 0.65 });
      const hairGoldMat = this._matStd({ color: 0xfacc15, roughness: 0.62 });
      const hairOrangeMat = this._matStd({ color: 0xf97316, roughness: 0.6 });

      // Body with iconic yellow-to-orange gradient white-triangle haori
      this._buildCorpsTorsoWithHaori(haoriMat, haoriMat, lapelMat, 0xf4f4f0);

      // Head + fierce golden eyes (sleeping Thunder Breathing posture!)
      this._buildAnimeHead(skinMat, null, {
        irisColor: 0xeab308,
        irisEmissive: 0xca8a04,
        irisEmissiveIntensity: 0.35,
        eyeGlowColor: 0xfef08a,
        browColor: 0xb45309,
        eyeScaleY: 0.86
      });

      // Iconic spiky golden-yellow bowl hair with orange-dipped tips!
      this._mesh(new THREE.SphereGeometry(0.55, 18, 14), hairGoldMat, this.headPivot, {
        pos: [0, 0.69, -0.04],
        scale: [1.03, 0.96, 1.03]
      });

      // Two-tone hair blocks framing face cleanly (gold top -> orange flared tips)
      const hairBlocks = [
        { pos: [0, 1.02, 0.08], rot: [0.22, 0, 0], r: 0.22, h: 0.38 },
        { pos: [-0.26, 0.92, 0.14], rot: [0.32, 0, 0.5], r: 0.19, h: 0.42 },
        { pos: [0.26, 0.92, 0.14], rot: [0.32, 0, -0.5], r: 0.19, h: 0.42 },
        { pos: [-0.46, 0.72, 0.05], rot: [0.1, 0, 1.15], r: 0.18, h: 0.44 },
        { pos: [0.46, 0.72, 0.05], rot: [0.1, 0, -1.15], r: 0.18, h: 0.44 },
        { pos: [-0.38, 0.70, -0.25], rot: [-0.55, 0, 0.9], r: 0.20, h: 0.45 },
        { pos: [0.38, 0.70, -0.25], rot: [-0.55, 0, -0.9], r: 0.20, h: 0.45 },
        { pos: [0, 0.74, -0.44], rot: [-1.1, 0, 0], r: 0.24, h: 0.46 },
        // Straight blunt bangs across forehead
        { pos: [-0.22, 0.88, 0.41], rot: [2.75, -0.15, 0.12], r: 0.13, h: 0.24 },
        { pos: [0.0, 0.90, 0.43], rot: [2.78, 0, 0], r: 0.14, h: 0.24 },
        { pos: [0.22, 0.88, 0.41], rot: [2.75, 0.15, -0.12], r: 0.13, h: 0.24 }
      ];
      for (const s of hairBlocks) {
        this._addSpike(this.headPivot, s.r, s.h * 0.72, hairGoldMat, s.pos, s.rot);
        // Orange tip cone cap!
        const tipGrp = new THREE.Group();
        tipGrp.position.set(s.pos[0], s.pos[1], s.pos[2]);
        tipGrp.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
        this.headPivot.add(tipGrp);
        this._addSpike(tipGrp, s.r * 0.62, s.h * 0.56, hairOrangeMat, [0, s.h * 0.48, 0], [0, 0, 0]);
      }

      // Articulated haori arms
      const rArm = this._buildArmWithHaoriSleeve('right', haoriMat, skinMat, lapelMat);
      this.rShoulderPivot = rArm.shoulder;
      this.rElbowPivot = rArm.elbow;
      this.rWristPivot = rArm.wrist;

      const lArm = this._buildArmWithHaoriSleeve('left', haoriMat, skinMat, lapelMat);
      this.lShoulderPivot = lArm.shoulder;
      this.lElbowPivot = lArm.elbow;
      this.lWristPivot = lArm.wrist;

      // Right hand: Bright golden-yellow Nichirin Katana with jagged lightning line
      const zBladeTex = this._trackTex(createZenitsuBladeTexture());
      this.rightWeaponObj = this._buildKatana({
        hiltColor: '#f8fafc',
        diamondColor: '#eab308',
        tsubaColor: 0xf8fafc,
        trimColor: 0xfacc15,
        tsubaStyle: 'floral',
        bladeMap: zBladeTex,
        bladeColor: 0xfef08a,
        edgeColor: 0xffffff,
        bladeEmissive: 0xfacc15,
        bladeEmissiveIntensity: 0.35,
        glintColor: 0xfef08a,
        bladeLength: 2.2
      });
      this.rightWeaponObj.group.position.set(0, 0.02, 0.10);
      this.rightWeaponObj.group.rotation.x = 0.65;
      this.rWristPivot.add(this.rightWeaponObj.group);

      // Storm Mode: Crackling golden-yellow & sky-blue electric lightning rings!
      const boltGoldTex = this._trackTex(createAuraRingTexture(
        'rgba(254,240,138,0.9)',
        'rgba(250,204,21,0.75)',
        'rgba(234,179,8,0.4)',
        'lightning'
      ));
      const boltBlueTex = this._trackTex(createAuraRingTexture(
        'rgba(224,242,254,0.85)',
        'rgba(56,189,248,0.7)',
        'rgba(14,165,233,0.35)',
        'lightning'
      ));
      this._buildAuraRing(boltGoldTex, 2.0, [0, 1.78, -0.52], [0, 0, 0], 4.2, 1.0);
      this._buildAuraRing(boltBlueTex, 1.75, [0, 1.55, 0.0], [Math.PI * 0.38, 0.35, 0], -5.2, 1.02);
      this._buildAuraRing(boltGoldTex, 1.45, [0, 1.92, -0.2], [-0.45, 0.2, 0.8], 6.4, 0.96);
      this._buildAuraParticlePool(20, 0xfef08a, 0.058, 0.95, 1.95);

      // Flickering 3D jagged lightning bolts in storm mode
      this.boltMat = this._matBasic({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending
      });
      this.bolts3D = [];
      for (let i = 0; i < 6; i++) {
        const bGroup = new THREE.Group();
        const seg = this._mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), this.boltMat, bGroup, {
          pos: [0, 0.22, 0],
          rot: [0, 0, 0.45]
        });
        this._mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), this.boltMat, bGroup, {
          pos: [0.16, -0.15, 0],
          rot: [0, 0, -0.55]
        });
        seg.name = 'bolt';
        const ang = (i / 6) * Math.PI * 2;
        bGroup.position.set(Math.cos(ang) * 1.45, 1.45 + (i % 2) * 0.6, Math.sin(ang) * 0.5 - 0.15);
        this.torsoPivot.add(bGroup);
        this.bolts3D.push(bGroup);
      }

      this.reset();
    }

    _onStormChange(active) {
      if (!this.rightWeaponObj) return;
      if (active) {
        this.rightWeaponObj.bladeMat.emissive.setHex(0xfde047);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 1.65;
        this.irisMat.emissive.setHex(0xfef08a);
        this.irisMat.emissiveIntensity = 1.8;
      } else {
        this.rightWeaponObj.bladeMat.emissive.setHex(0xfacc15);
        this.rightWeaponObj.bladeMat.emissiveIntensity = 0.35;
        this.irisMat.emissive.setHex(0xca8a04);
        this.irisMat.emissiveIntensity = 0.35;
        this.boltMat.opacity = 0;
      }
    }

    _onUpdateExtra(_effDt, safeDt) {
      if (this.stormMode && !this.defeated) {
        const flicker = Math.sin(this.elapsed * 42) > 0.05 ? 0.92 : 0.25;
        this.boltMat.opacity = flicker;
        for (let i = 0; i < this.bolts3D.length; i++) {
          this.bolts3D[i].rotation.z = Math.sin(this.elapsed * 18 + i * 2.1) * 1.2;
          this.bolts3D[i].visible = ((Math.floor(this.elapsed * 20) + i) % 3 !== 0);
        }
      } else {
        this.boltMat.opacity = Math.max(0, this.boltMat.opacity - safeDt * 6);
      }
    }
  }

  // =========================================================================
  // 4. Roronoa Zoro (One Piece) — Three-Sword Style (Santoryu)
  // =========================================================================

  class ZoroBoss extends AnimeBossBase {
    constructor(scene) {
      super(scene, 'zoro');

      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      const skinMat = this._matStd({ color: 0xe8b892, roughness: 0.62 });
      const chestTex = this._trackTex(createZoroChestTexture());
      const chestMat = this._matStd({ map: chestTex, roughness: 0.6 });
      const coatMat = this._matStd({ color: 0x1b4332, roughness: 0.78 });
      const coatTrimMat = this._matStd({ color: 0x2d6a4f, roughness: 0.72 });
      const haramakiTex = this._trackTex(createHaramakiTexture());
      const haramakiMat = this._matStd({ map: haramakiTex, roughness: 0.82 });
      const sashMat = this._matStd({ color: 0xdc2626, roughness: 0.7 });
      const hairMat = this._matStd({ color: 0x2f855a, roughness: 0.76 });
      const hairHiMat = this._matStd({ color: 0x38a169, roughness: 0.72 });
      const bandanaMat = this._matStd({ color: 0x111318, roughness: 0.75 });
      const goldMat = this._matStd({ color: 0xfacc15, roughness: 0.25, metalness: 0.88 });

      // Broad muscular waist & haramaki wrap + bright red sash
      this._mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.9, 16), coatMat, this.torsoPivot, {
        pos: [0, 0.05, 0],
        castShadow: true
      });
      this._mesh(new THREE.CylinderGeometry(0.82, 0.76, 0.54, 18), haramakiMat, this.torsoPivot, {
        pos: [0, 0.64, 0.02],
        scale: [1.14, 1, 0.78],
        castShadow: true
      });
      // Bright red sash tied over haramaki
      this._mesh(new THREE.CylinderGeometry(0.84, 0.83, 0.18, 18), sashMat, this.torsoPivot, {
        pos: [0, 0.66, 0.03],
        scale: [1.15, 1, 0.80]
      });
      this._mesh(new THREE.BoxGeometry(0.24, 0.22, 0.18), sashMat, this.torsoPivot, {
        pos: [0.18, 0.66, 0.66],
        rot: [0, 0.2, 0.2]
      });

      // Broad muscular chest (showing diagonal chest scar! rotY=PI puts canvas center u=0.5 at +Z)
      this._mesh(new THREE.CylinderGeometry(0.92, 0.74, 1.32, 18), chestMat, this.torsoPivot, {
        pos: [0, 1.34, 0.02],
        rot: [0, Math.PI, 0],
        scale: [1.14, 1, 0.74],
        castShadow: true
      });

      // Open dark-green coat panels framing broad muscular chest
      this._mesh(new THREE.BoxGeometry(1.96, 1.46, 0.24), coatMat, this.torsoPivot, {
        pos: [0, 1.18, -0.44],
        castShadow: true
      });
      for (const side of [-1, 1]) {
        this._mesh(new THREE.BoxGeometry(0.56, 1.44, 0.22), coatMat, this.torsoPivot, {
          pos: [side * 0.68, 1.18, 0.42],
          rot: [0, side * -0.22, side * 0.06],
          castShadow: true
        });
        this._mesh(new THREE.BoxGeometry(0.14, 1.40, 0.08), coatTrimMat, this.torsoPivot, {
          pos: [side * 0.42, 1.22, 0.54],
          rot: [0, side * -0.15, side * 0.08]
        });
        this._mesh(new THREE.BoxGeometry(0.28, 1.42, 0.96), coatMat, this.torsoPivot, {
          pos: [side * 0.92, 1.18, 0.0],
          castShadow: true
        });
      }
      this._mesh(new THREE.SphereGeometry(0.95, 16, 12), coatMat, this.torsoPivot, {
        pos: [0, 1.72, -0.02],
        scale: [1.22, 0.42, 0.76],
        castShadow: true
      });

      // 3 iconic angled scabbards tucked at his RIGHT waist (-X world)
      const scabbardColors = [0xf8fafc, 0x1e1b2e, 0x991b1b];
      for (let i = 0; i < 3; i++) {
        const sMat = this._matStd({ color: scabbardColors[i], roughness: 0.4, metalness: 0.2 });
        this._mesh(new THREE.CylinderGeometry(0.04, 0.038, 1.65, 8), sMat, this.torsoPivot, {
          pos: [-0.88 - i * 0.06, 0.56 + i * 0.08, -0.18 + i * 0.14],
          rot: [0.35 + i * 0.08, 0.15, -0.78]
        });
      }

      // Head + sharp grey/amber right eye + closed scarred LEFT eye (+X world!)
      this._buildAnimeHead(skinMat, null, {
        irisColor: 0x4b5563,
        irisEmissive: 0x14532d,
        irisEmissiveIntensity: 0.2,
        eyeGlowColor: 0x22c55e,
        browColor: 0x1e5631,
        eyeScaleY: 0.76,
        skipLeftEye: true
      });

      // Closed LEFT eye lid & crisp vertical scar line (+X world = viewer's right!)
      const scarMat = this._matStd({ color: 0x8f4338, roughness: 0.65 });
      this._mesh(new THREE.BoxGeometry(0.20, 0.03, 0.04), this._matStd({ color: 0x261a14 }), this.headPivot, {
        pos: [0.19, 0.59, 0.48],
        rot: [0, 0, 0.1]
      });
      this._mesh(new THREE.BoxGeometry(0.04, 0.34, 0.045), scarMat, this.headPivot, {
        pos: [0.19, 0.58, 0.495],
        rot: [0, 0, 0.06]
      });

      // 3 iconic golden drop earrings on LEFT earlobe (+X)
      for (let i = 0; i < 3; i++) {
        this._mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.11, 6), goldMat, this.headPivot, {
          pos: [0.51, 0.41, 0.04 - i * 0.05]
        });
      }

      // Spiky moss-green hair (Marimo!)
      this._mesh(new THREE.SphereGeometry(0.54, 16, 12), hairMat, this.headPivot, {
        pos: [0, 0.70, -0.04],
        scale: [1.02, 0.96, 1.02]
      });
      const zSpikes = [
        { pos: [0, 1.04, 0.05], rot: [0.18, 0, 0], r: 0.16, h: 0.34, m: hairHiMat },
        { pos: [-0.22, 0.99, 0.12], rot: [0.3, 0, 0.35], r: 0.15, h: 0.34, m: hairMat },
        { pos: [0.22, 0.99, 0.12], rot: [0.3, 0, -0.35], r: 0.15, h: 0.34, m: hairMat },
        { pos: [-0.40, 0.85, 0.06], rot: [0.15, 0, 0.75], r: 0.14, h: 0.32, m: hairHiMat },
        { pos: [0.40, 0.85, 0.06], rot: [0.15, 0, -0.75], r: 0.14, h: 0.32, m: hairHiMat },
        { pos: [0, 0.96, -0.28], rot: [-0.7, 0, 0], r: 0.18, h: 0.34, m: hairMat },
        { pos: [-0.28, 0.86, -0.28], rot: [-0.65, 0, 0.4], r: 0.16, h: 0.32, m: hairMat },
        { pos: [0.28, 0.86, -0.28], rot: [-0.65, 0, -0.4], r: 0.16, h: 0.32, m: hairMat },
        { pos: [-0.14, 0.90, 0.40], rot: [0.9, -0.2, 0.2], r: 0.11, h: 0.26, m: hairHiMat },
        { pos: [0.14, 0.90, 0.40], rot: [0.9, 0.2, -0.2], r: 0.11, h: 0.26, m: hairHiMat }
      ];
      for (const s of zSpikes) this._addSpike(this.headPivot, s.r, s.h, s.m, s.pos, s.rot);

      // Storm Mode BLACK BANDANA on head (hidden initially!)
      this.headBandana = new THREE.Group();
      this.headPivot.add(this.headBandana);
      this._mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.24, 20), bandanaMat, this.headBandana, {
        pos: [0, 0.84, -0.02]
      });
      // Fluttering bandana tails behind head
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.82, -0.56);
      this.headBandana.add(tailPivot);
      this._mesh(new THREE.BoxGeometry(0.11, 0.52, 0.04), bandanaMat, tailPivot, {
        pos: [-0.08, -0.22, -0.08],
        rot: [0.45, 0, 0.25]
      });
      this._mesh(new THREE.BoxGeometry(0.11, 0.52, 0.04), bandanaMat, tailPivot, {
        pos: [0.08, -0.22, -0.08],
        rot: [0.45, 0, -0.25]
      });
      this.swayParts.push({ mesh: tailPivot, baseRotZ: 0, freq: 4.5, amp: 0.14, phase: 1 });
      this.headBandana.visible = false;

      // SANTORYU #1: Wado Ichimonji (WHITE hilt & gleaming blade literally held across his MOUTH!)
      this.mouthSword = this._buildKatana({
        hiltColor: '#ffffff',
        diamondColor: '#cbd5e1',
        tsubaColor: 0xffffff,
        trimColor: 0xeab308,
        tsubaStyle: 'round',
        bladeColor: 0xf1f5f9,
        edgeColor: 0xffffff,
        bladeEmissive: 0x334155,
        bladeEmissiveIntensity: 0.12,
        bladeLength: 2.05
      });
      this.mouthSword.group.position.set(0.08, 0.34, 0.54);
      this.mouthSword.group.rotation.set(0, 0.04, -Math.PI / 2);
      this.headPivot.add(this.mouthSword.group);

      // Muscular arms with open coat sleeves
      const rArm = this._buildArmWithHaoriSleeve('right', coatMat, skinMat, null);
      this.rShoulderPivot = rArm.shoulder;
      this.rElbowPivot = rArm.elbow;
      this.rWristPivot = rArm.wrist;

      const lArm = this._buildArmWithHaoriSleeve('left', coatMat, skinMat, null);
      this.lShoulderPivot = lArm.shoulder;
      this.lElbowPivot = lArm.elbow;
      this.lWristPivot = lArm.wrist;

      // Black bandana tied around his upper-left arm while NOT in storm mode
      this.armBandana = this._mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.22, 14), bandanaMat, this.lShoulderPivot, {
        pos: [0, -0.28, 0]
      });

      // SANTORYU #2 (Right Hand): Enma (purple-gold hilt, dark obsidian-violet blade!)
      this.rightWeaponObj = this._buildKatana({
        hiltColor: '#581c87',
        diamondColor: '#eab308',
        tsubaColor: 0xeab308,
        trimColor: 0xfacc15,
        tsubaStyle: 'trefoil',
        bladeColor: 0x1e1b2e,
        edgeColor: 0xa855f7,
        bladeEmissive: 0x581c87,
        bladeEmissiveIntensity: 0.45,
        glintColor: 0x4ade80,
        bladeLength: 2.28
      });
      this.rightWeaponObj.group.position.set(0, 0.02, 0.10);
      this.rightWeaponObj.group.rotation.x = 0.65;
      this.rWristPivot.add(this.rightWeaponObj.group);

      // SANTORYU #3 (Left Hand): Sandai Kitetsu (crimson-red hilt, steel blade!)
      this.leftWeaponObj = this._buildKatana({
        hiltColor: '#b91c1c',
        diamondColor: '#1f1f24',
        tsubaColor: 0xeab308,
        trimColor: 0xd97706,
        tsubaStyle: 'round',
        bladeColor: 0xd1d5db,
        edgeColor: 0xf87171,
        bladeEmissive: 0x7f1d1d,
        bladeEmissiveIntensity: 0.25,
        glintColor: 0x22c55e,
        bladeLength: 2.22
      });
      this.leftWeaponObj.group.position.set(0, 0.02, 0.10);
      this.leftWeaponObj.group.rotation.x = 0.65;
      this.leftWeaponObj.group.visible = false;
      this.leftWeaponObj.group.scale.set(0.001, 0.001, 0.001);
      this.lWristPivot.add(this.leftWeaponObj.group);

      // Storm Mode: Glowing Emerald-Green & Violet Conqueror's Haki Aura Rings!
      const hakiTex = this._trackTex(createAuraRingTexture(
        'rgba(74,222,128,0.88)',
        'rgba(147,51,234,0.68)',
        'rgba(22,163,74,0.38)',
        'haki'
      ));
      this._buildAuraRing(hakiTex, 2.15, [0, 1.85, -0.58], [0, 0, 0], 1.6, 1.0);
      this._buildAuraRing(hakiTex, 1.72, [0, 1.9, -0.42], [0, 0, 0.65], -2.4, 0.96);
      this._buildAuraParticlePool(18, 0x22c55e, 0.068, 1.1, 1.95);
      this._buildAuraParticlePool(10, 0xa855f7, 0.062, 1.0, 1.8);

      this.reset();
    }

    _onStormChange(active) {
      this.headBandana.visible = active;
      this.armBandana.visible = !active;
      if (this.rightWeaponObj) {
        if (active) {
          this.rightWeaponObj.bladeMat.emissive.setHex(0x9333ea);
          this.rightWeaponObj.bladeMat.emissiveIntensity = 1.6;
          this.rightWeaponObj.edgeMat.color.setHex(0x4ade80);
          this.irisMat.emissive.setHex(0x22c55e);
          this.irisMat.emissiveIntensity = 1.8;
        } else {
          this.rightWeaponObj.bladeMat.emissive.setHex(0x581c87);
          this.rightWeaponObj.bladeMat.emissiveIntensity = 0.45;
          this.rightWeaponObj.edgeMat.color.setHex(0xa855f7);
          this.irisMat.emissive.setHex(0x14532d);
          this.irisMat.emissiveIntensity = 0.2;
        }
      }
    }
  }

  // =========================================================================
  // 5. Ryomen Sukuna — Vua Lời Nguyền (Jujutsu Kaisen)
  // =========================================================================

  class SukunaBoss extends AnimeBossBase {
    constructor(scene) {
      super(scene, 'sukuna');

      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      const skinMat = this._matStd({ color: 0xf2d0be, roughness: 0.58 });
      const chestTex = this._trackTex(createSukunaChestTexture());
      const chestMat = this._matStd({ map: chestTex, roughness: 0.56 });
      const armTex = this._trackTex(createSukunaArmTexture());
      const armMat = this._matStd({ map: armTex, roughness: 0.58 });
      const faceTex = this._trackTex(createSukunaFaceTexture());
      const kimonoTex = this._trackTex(createCreamKimonoTexture());
      const kimonoMat = this._matStd({ map: kimonoTex, roughness: 0.8 });
      const sashMat = this._matStd({ color: 0x262930, roughness: 0.82 });
      const hairPinkMat = this._matStd({ color: 0xf48fb1, roughness: 0.65 });
      const hairUnderMat = this._matStd({ color: 0x2a1f24, roughness: 0.8 });

      // Lower waist kimono & dark charcoal obi sash
      this._mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.92, 16), kimonoMat, this.torsoPivot, {
        pos: [0, 0.05, 0],
        castShadow: true
      });
      this._mesh(new THREE.CylinderGeometry(0.79, 0.77, 0.34, 18), sashMat, this.torsoPivot, {
        pos: [0, 0.62, 0.02],
        scale: [1.14, 1, 0.78]
      });

      // Muscular torso showing black curse tattoos through loose open cream kimono! (rotY=PI puts u=0.5 at +Z)
      this._mesh(new THREE.CylinderGeometry(0.90, 0.72, 1.38, 18), chestMat, this.torsoPivot, {
        pos: [0, 1.32, 0.02],
        rot: [0, Math.PI, 0],
        scale: [1.14, 1, 0.74],
        castShadow: true
      });

      // Loose open cream kimono robe draped back & off shoulders
      this._mesh(new THREE.BoxGeometry(1.94, 1.52, 0.24), kimonoMat, this.torsoPivot, {
        pos: [0, 1.16, -0.44],
        castShadow: true
      });
      for (const side of [-1, 1]) {
        this._mesh(new THREE.BoxGeometry(0.56, 1.46, 0.22), kimonoMat, this.torsoPivot, {
          pos: [side * 0.66, 1.16, 0.41],
          rot: [0, side * -0.24, side * 0.08],
          castShadow: true
        });
        this._mesh(new THREE.BoxGeometry(0.28, 1.42, 0.94), kimonoMat, this.torsoPivot, {
          pos: [side * 0.90, 1.16, 0.0],
          castShadow: true
        });
        // Cream shoulder drape
        this._mesh(new THREE.SphereGeometry(0.48, 12, 10), kimonoMat, this.torsoPivot, {
          pos: [side * 0.72, 1.66, -0.02],
          scale: [0.95, 0.42, 0.92],
          castShadow: true
        });
      }

      // Head with procedural curse tattoos & smirk + 2 main glowing crimson eyes
      this._buildAnimeHead(skinMat, faceTex, {
        irisColor: 0xdc2626,
        irisEmissive: 0xdc2626,
        irisEmissiveIntensity: 0.9,
        eyeGlowColor: 0xff1e1e,
        browColor: 0x3b1f29,
        eyeY: 0.63,
        eyeX: 0.18,
        eyeScaleY: 0.78
      });

      // Iconic SECOND PAIR of smaller glowing crimson eyes below/outward!
      const subEyeMat = this._matStd({
        color: 0xff1e1e,
        emissive: 0xff0000,
        emissiveIntensity: 1.35,
        roughness: 0.2
      });
      this.subEyeMat = subEyeMat;
      for (const side of [-1, 1]) {
        this._mesh(new THREE.SphereGeometry(0.056, 10, 8), subEyeMat, this.headPivot, {
          pos: [side * 0.26, 0.50, 0.445],
          scale: [1.3, 0.52, 0.4]
        });
        const subGlow = this._mesh(new THREE.SphereGeometry(0.09, 8, 6), this.eyeGlowMat, this.headPivot, {
          pos: [side * 0.26, 0.50, 0.47],
          scale: [1.2, 0.6, 0.4]
        });
        this.eyeGlowMeshes.push(subGlow);
      }

      // Spiky swept-up salmon-pink hair + dark undercut
      this._mesh(new THREE.CylinderGeometry(0.49, 0.47, 0.36, 16), hairUnderMat, this.headPivot, {
        pos: [0, 0.56, -0.08]
      });
      this._mesh(new THREE.SphereGeometry(0.54, 18, 14), hairPinkMat, this.headPivot, {
        pos: [0, 0.76, -0.04],
        scale: [1.02, 0.94, 1.04]
      });
      const sSpikes = [
        { pos: [0, 1.08, 0.08], rot: [-0.32, 0, 0], r: 0.19, h: 0.48 },
        { pos: [-0.24, 1.02, 0.12], rot: [-0.28, 0, 0.36], r: 0.17, h: 0.46 },
        { pos: [0.24, 1.02, 0.12], rot: [-0.28, 0, -0.36], r: 0.17, h: 0.46 },
        { pos: [-0.42, 0.90, -0.02], rot: [-0.4, 0, 0.72], r: 0.16, h: 0.46 },
        { pos: [0.42, 0.90, -0.02], rot: [-0.4, 0, -0.72], r: 0.16, h: 0.46 },
        { pos: [0, 0.98, -0.28], rot: [-0.92, 0, 0], r: 0.22, h: 0.52 },
        { pos: [-0.28, 0.88, -0.32], rot: [-0.9, 0, 0.42], r: 0.17, h: 0.45 },
        { pos: [0.28, 0.88, -0.32], rot: [-0.9, 0, -0.42], r: 0.17, h: 0.45 }
      ];
      for (const s of sSpikes) this._addSpike(this.headPivot, s.r, s.h, hairPinkMat, s.pos, s.rot);

      // Bare tattooed muscular arms with wide draped kimono sleeves!
      const rArm = this._buildArmWithHaoriSleeve('right', kimonoMat, armMat, null);
      this.rShoulderPivot = rArm.shoulder;
      this.rElbowPivot = rArm.elbow;
      this.rWristPivot = rArm.wrist;
      this._mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.56, 12), armMat, this.rElbowPivot, {
        pos: [0, -0.36, 0.08],
        castShadow: true
      });

      const lArm = this._buildArmWithHaoriSleeve('left', kimonoMat, armMat, null);
      this.lShoulderPivot = lArm.shoulder;
      this.lElbowPivot = lArm.elbow;
      this.lWristPivot = lArm.wrist;
      this._mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.56, 12), armMat, this.lElbowPivot, {
        pos: [0, -0.36, 0.08],
        castShadow: true
      });

      // Cursed cutting hands + glowing crimson energy blades at fingertips!
      this.rightWeaponObj = this._buildCursedHand(this.rWristPivot);
      this.leftWeaponObj = this._buildCursedHand(this.lWristPivot);
      // Sukuna always shows faint menacing cursed energy around BOTH hands!
      this.leftWeaponObj.group.visible = true;
      this.leftWeaponObj.group.scale.set(1, 1, 1);

      // Storm Mode: Ominous Floating Mini Malevolent Shrine Torii / Aura Halo!
      this._buildMalevolentShrineHalo();

      const shrineTex = this._trackTex(createAuraRingTexture(
        'rgba(255,60,60,0.9)',
        'rgba(185,28,28,0.72)',
        'rgba(88,12,18,0.45)',
        'shrine'
      ));
      this._buildAuraRing(shrineTex, 2.25, [0, 1.9, -0.78], [0, 0, 0], 0.55, 1.0);
      this._buildAuraParticlePool(20, 0xef4444, 0.068, 1.05, 2.05);

      this.reset();
    }

    _buildCursedHand(wristPivot) {
      const group = new THREE.Group();
      wristPivot.add(group);

      // Swirling dark-crimson curse aura sphere around palm
      const auraMat = this._matBasic({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this._mesh(new THREE.SphereGeometry(0.26, 12, 10), auraMat, group, {
        pos: [0, 0.02, 0.08]
      });

      // Razor-sharp dark-crimson fingertip slash blades (ignite fiercely on telegraph/strike!)
      const bladeMat = this._matBasic({
        color: 0xef4444,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const coreMat = this._matBasic({
        color: 0xffd0d4,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const claws = [];
      for (let i = -1; i <= 1; i++) {
        const claw = this._mesh(new THREE.ConeGeometry(0.055, 1.35, 4), bladeMat, group, {
          pos: [i * 0.11, 0.72, 0.12],
          rot: [0.35, 0, i * -0.14]
        });
        this._mesh(new THREE.ConeGeometry(0.022, 1.15, 4), coreMat, claw, {
          pos: [0, 0.05, 0]
        });
        claws.push(claw);
      }

      const glintMat = this._trackMat(new THREE.SpriteMaterial({
        map: this.glintTex,
        color: 0xff2a2a,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      const glint = new THREE.Sprite(glintMat);
      glint.position.set(0, 0.55, 0.18);
      glint.scale.set(1.05, 1.05, 1);
      group.add(glint);

      return {
        group: group,
        auraMat: auraMat,
        bladeMat: bladeMat,
        coreMat: coreMat,
        claws: claws,
        glint: glint,
        glintMat: glintMat
      };
    }

    _buildMalevolentShrineHalo() {
      this.shrineHalo = new THREE.Group();
      this.shrineHalo.position.set(0, 2.25, -0.82);
      this.torsoPivot.add(this.shrineHalo);

      const darkMat = this._matStd({ color: 0x241013, roughness: 0.68, metalness: 0.25 });
      const bloodMat = this._matStd({
        color: 0xb91c1c,
        emissive: 0xdc2626,
        emissiveIntensity: 1.2,
        roughness: 0.4
      });
      this.shrineBloodMat = bloodMat;

      // Twin torii pillars
      this._mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.75, 8), darkMat, this.shrineHalo, {
        pos: [-0.95, 0.0, 0]
      });
      this._mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.75, 8), darkMat, this.shrineHalo, {
        pos: [0.95, 0.0, 0]
      });
      // Lower crossbeam (nuki)
      this._mesh(new THREE.BoxGeometry(2.45, 0.15, 0.16), bloodMat, this.shrineHalo, {
        pos: [0, 0.56, 0]
      });
      // Curved upper roof beam (kasagi)
      this._mesh(new THREE.BoxGeometry(2.95, 0.22, 0.24), darkMat, this.shrineHalo, {
        pos: [0, 0.88, 0]
      });
      this._mesh(new THREE.BoxGeometry(0.65, 0.20, 0.26), darkMat, this.shrineHalo, {
        pos: [-1.52, 0.98, 0],
        rot: [0, 0, -0.32]
      });
      this._mesh(new THREE.BoxGeometry(0.65, 0.20, 0.26), darkMat, this.shrineHalo, {
        pos: [1.52, 0.98, 0],
        rot: [0, 0, 0.32]
      });
      // Glowing crimson central tablet / shrine crest
      this._mesh(new THREE.BoxGeometry(0.28, 0.34, 0.18), bloodMat, this.shrineHalo, {
        pos: [0, 0.72, 0.04]
      });

      this.shrineHalo.visible = false;
      this.shrineHalo.scale.set(0.01, 0.01, 0.01);
    }

    _onResetExtra() {
      if (this.leftWeaponObj && this.leftWeaponObj.group) {
        this.leftWeaponObj.group.visible = true;
        this.leftWeaponObj.group.scale.set(1, 1, 1);
      }
      if (this.shrineHalo) {
        this.shrineHalo.visible = false;
        this.shrineHalo.scale.set(0.01, 0.01, 0.01);
      }
    }

    _onDualWieldChange(enabled) {
      if (!enabled && this.leftWeaponObj && this.leftWeaponObj.group) {
        this.leftWeaponObj.group.visible = true;
        this.leftWeaponObj.group.scale.set(1, 1, 1);
      }
    }

    _onStormChange(active) {
      if (active) {
        this.shrineHalo.visible = true;
        this.irisMat.emissive.setHex(0xff1e1e);
        this.irisMat.emissiveIntensity = 1.9;
        this.subEyeMat.emissiveIntensity = 2.2;
      } else {
        this.irisMat.emissive.setHex(0xdc2626);
        this.irisMat.emissiveIntensity = 0.9;
        this.subEyeMat.emissiveIntensity = 1.35;
      }
    }

    _onUpdateExtra(effDt, safeDt) {
      // Animate Sukuna's glowing fingertip cursed energy blades on telegraph/strike!
      const isAction = this.poseState === 'telegraph' || this.poseState === 'strike';
      const targetOpacity = isAction ? 0.92 : (this.stormMode ? 0.58 : 0.24);
      const targetScale = isAction ? 1.18 : (this.stormMode ? 0.92 : 0.55);

      for (const h of [this.rightWeaponObj, this.leftWeaponObj]) {
        if (!h || !h.bladeMat) continue;
        h.bladeMat.opacity += (targetOpacity - h.bladeMat.opacity) * Math.min(1, safeDt * 12);
        h.coreMat.opacity += (targetOpacity * 0.72 - h.coreMat.opacity) * Math.min(1, safeDt * 12);
        h.auraMat.opacity = 0.36 + (isAction ? 0.38 : 0) + Math.sin(this.elapsed * 12) * 0.12;
        for (const c of h.claws) {
          const curY = c.scale.y;
          c.scale.y = curY + (targetScale - curY) * Math.min(1, safeDt * 14);
        }
      }

      // Floating Malevolent Shrine halo rise & sinister hover
      if (this.shrineHalo) {
        if (this.stormMode && !this.defeated) {
          const s = this.shrineHalo.scale.x + (1.0 - this.shrineHalo.scale.x) * Math.min(1, safeDt * 6);
          this.shrineHalo.scale.set(s, s, s);
          this.shrineHalo.position.y = 2.28 + Math.sin(this.elapsed * 2.6) * 0.12;
        } else {
          const s = this.shrineHalo.scale.x + (0.01 - this.shrineHalo.scale.x) * Math.min(1, safeDt * 8);
          this.shrineHalo.scale.set(s, s, s);
          if (s < 0.04) this.shrineHalo.visible = false;
        }
      }

      // Ensure left cursed hand stays visible even outside dualWield
      if (this.leftWeaponObj && this.leftWeaponObj.group && !this.dualWield) {
        this.leftWeaponObj.group.visible = true;
        this.leftWeaponObj.group.scale.set(1, 1, 1);
      }
      void effDt;
    }
  }

  // =========================================================================
  // Public Factory
  // =========================================================================

  const AnimeBossFactory = {
    create(bossId, scene) {
      switch (bossId) {
        case 'tanjiro':
          return new TanjiroBoss(scene);
        case 'giyu':
          return new GiyuBoss(scene);
        case 'zenitsu':
          return new ZenitsuBoss(scene);
        case 'zoro':
          return new ZoroBoss(scene);
        case 'sukuna':
          return new SukunaBoss(scene);
        default:
          // Fallback to Tanjiro if unknown id
          return new TanjiroBoss(scene);
      }
    }
  };

  window.TofuGame.AnimeBossFactory = AnimeBossFactory;
})();
