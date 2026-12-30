(function () {
  window.TofuGame = window.TofuGame || {};

  function createCanvasTexture(width, height, drawFn, repeatX, repeatY) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    if (repeatX || repeatY) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    tex.needsUpdate = true;
    return tex;
  }

  function buildHinokiWoodTexture() {
    return createCanvasTexture(512, 1024, (ctx, w, h) => {
      // Base warm golden hinoki tone
      const base = ctx.createLinearGradient(0, 0, w, 0);
      base.addColorStop(0, '#ecc998');
      base.addColorStop(0.5, '#f2d3a5');
      base.addColorStop(1, '#e8c18b');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical planks (end-grain / long-grain look)
      const plankCount = 5;
      const plankW = w / plankCount;
      for (let p = 0; p < plankCount; p++) {
        const px = p * plankW;
        const shade = (p % 2 === 0 ? 10 : -8) + Math.sin(p * 1.9) * 5;
        ctx.fillStyle = shade >= 0
          ? `rgba(255, 244, 222, ${(shade / 160).toFixed(3)})`
          : `rgba(148, 96, 48, ${(-shade / 145).toFixed(3)})`;
        ctx.fillRect(px, 0, plankW, h);

        // Long organic grain lines inside each plank
        for (let i = 0; i < 42; i++) {
          const gx = px + (i / 42) * plankW + Math.sin(i * 3.1 + p) * 2.2;
          const alpha = 0.045 + (Math.sin(i * 1.7 + p * 2.3) * 0.5 + 0.5) * 0.08;
          ctx.strokeStyle = i % 3 === 0
            ? `rgba(165, 112, 58, ${alpha.toFixed(3)})`
            : `rgba(196, 142, 78, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1 + (i % 3) * 0.7;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          const wave = Math.sin(p * 2 + i * 0.4) * 5;
          for (let y = 0; y <= h; y += 64) {
            const dx = Math.sin((y / h) * Math.PI * 2 + i * 0.28 + p) * wave;
            ctx.lineTo(gx + dx, y);
          }
          ctx.stroke();
        }

        // Subtle plank seam
        if (p > 0) {
          ctx.fillStyle = 'rgba(130, 82, 38, 0.20)';
          ctx.fillRect(px - 1, 0, 2, h);
          ctx.fillStyle = 'rgba(255, 245, 225, 0.16)';
          ctx.fillRect(px + 1, 0, 1.5, h);
        }
      }

      // Very gentle knife cut marks near the center for authentic sushi board feel
      ctx.strokeStyle = 'rgba(130, 85, 42, 0.055)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 38; i++) {
        const y = 140 + ((i * 89) % (h - 260));
        const x0 = 60 + ((i * 53) % (w - 180));
        const len = 40 + ((i * 37) % 120);
        const angle = ((i % 5) - 2) * 0.035;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + Math.cos(angle) * len, y + Math.sin(angle) * len);
        ctx.stroke();
      }
    }, 1, 1);
  }

  function buildDarkWoodTexture() {
    return createCanvasTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#c89e70';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 70; i++) {
        const y = (i / 70) * h;
        const alpha = 0.06 + (Math.sin(i * 1.4) * 0.5 + 0.5) * 0.11;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(92, 54, 24, ${alpha.toFixed(3)})`
          : `rgba(145, 92, 46, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1 + (i % 4) * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 64) {
          ctx.lineTo(x, y + Math.sin(x * 0.014 + i * 0.45) * 3.5);
        }
        ctx.stroke();
      }
    }, 2, 1);
  }

  function buildWallTexture() {
    return createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f8f2e7';
      ctx.fillRect(0, 0, w, h);
      // Warm handmade plaster flecks
      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % w;
        const y = (i * 139) % h;
        const r = 1 + (i % 3);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(210, 185, 148, 0.10)' : 'rgba(255, 252, 244, 0.18)';
        ctx.fillRect(x, y, r, r);
      }
    }, 3, 2);
  }

  function buildShojiTexture() {
    return createCanvasTexture(512, 512, (ctx, w, h) => {
      // Bright sunlit washi paper
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fffef9');
      grad.addColorStop(0.5, '#fff8e6');
      grad.addColorStop(1, '#ffefd0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft paper fiber streaks
      ctx.strokeStyle = 'rgba(235, 215, 180, 0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 60; i++) {
        const y = (i / 60) * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + Math.sin(i) * 4);
        ctx.stroke();
      }

      // Soft warm daylight glow in center-top
      const sun = ctx.createRadialGradient(w * 0.5, h * 0.35, 20, w * 0.5, h * 0.4, w * 0.58);
      sun.addColorStop(0, 'rgba(255, 255, 240, 0.65)');
      sun.addColorStop(1, 'rgba(255, 240, 210, 0.0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      // Clean cedar kumiko lattice bars
      ctx.fillStyle = '#a87643';
      const cols = 4;
      const rows = 5;
      const bar = 10;
      for (let c = 0; c <= cols; c++) {
        const x = (c / cols) * w - bar / 2;
        ctx.fillRect(x, 0, bar, h);
      }
      for (let r = 0; r <= rows; r++) {
        const y = (r / rows) * h - bar / 2;
        ctx.fillRect(0, y, w, bar);
      }

      // Inner frame bevel
      ctx.strokeStyle = '#7e5229';
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, w, h);
    }, 1, 1);
  }

  function buildStoveMetalTexture() {
    return createCanvasTexture(256, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#cfd6dc');
      grad.addColorStop(0.5, '#e2e7ec');
      grad.addColorStop(1, '#bcc4cb');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(60,70,80,0.05)';
        ctx.fillRect(0, y, w, 1);
      }
    }, 1, 1);
  }

  function buildTileTexture() {
    return createCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ede3d4';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const cols = 4;
      const rh = h / rows;
      const cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + offset;
          const y = r * rh;
          ctx.fillStyle = (r + c) % 3 === 0 ? '#faf4ea' : '#f4ecdf';
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
        }
      }
    }, 4, 2);
  }

  function buildSoftCircleTexture(innerColor, outerColor) {
    return createCanvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, innerColor);
      g.addColorStop(0.55, innerColor);
      g.addColorStop(1, outerColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }, 1, 1);
  }

  class SceneManager {
    constructor() {
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.canvas = null;

      this.baseCamPos = new THREE.Vector3(0, 3.65, 8.2);
      this.baseCamLook = new THREE.Vector3(0, 0.78, -2.0);
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeAmount = 0;

      this.elapsed = 0;
      this.lightingMode = 'night';
      this.currentLevelConfig = null;
      this.slowMoActive = false;
      this.stormActive = false;
      this.slowMoBlend = 0;
      this.stormBlend = 0;

      // Saved theme colors for smooth tint blending
      this.themeColors = {
        sky: new THREE.Color(0xfff5e4),
        fog: new THREE.Color(0xfae8cd),
        ambient: new THREE.Color(0xfff8eb),
        ambientIntensity: 0.92,
        sun: new THREE.Color(0xfff2d6),
        sunIntensity: 1.08,
        accent: new THREE.Color(0xffd08a),
        lantern: new THREE.Color(0xffb74d),
        shoji: new THREE.Color(0xfff9ec)
      };

      // Shared materials updated by applyLevelTheme
      this.materials = {};
      this.lights = {};
      this.lanterns = [];
      this.burnerRings = [];
      this.steamPuffs = [];
      this.dustMotes = null;
      this.textures = [];
    }

    init(canvas) {
      this.canvas = canvas;

      const width = canvas.clientWidth || window.innerWidth || 1280;
      const height = canvas.clientHeight || window.innerHeight || 720;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xfff5e4);
      this.scene.fog = new THREE.Fog(0xfae8cd, 15, 38);

      this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(this.baseCamLook);

      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(width, height, false);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this._createMaterials();
      this._createLights();
      this._buildKitchen();
      this._buildAtmosphere();

      const CONFIG = window.TofuGame.CONFIG;
      if (CONFIG && CONFIG.LEVELS && CONFIG.LEVELS[0]) {
        this.applyLevelTheme(CONFIG.LEVELS[0]);
      }

      this.resize();
      return this;
    }

    _createMaterials() {
      const hinokiTex = buildHinokiWoodTexture();
      const darkWoodTex = buildDarkWoodTexture();
      const wallTex = buildWallTexture();
      const shojiTex = buildShojiTexture();
      const stoveTex = buildStoveMetalTexture();
      const tileTex = buildTileTexture();
      this.textures.push(hinokiTex, darkWoodTex, wallTex, shojiTex, stoveTex, tileTex);

      this.materials.board = new THREE.MeshStandardMaterial({
        color: 0xe3ba84,
        map: hinokiTex,
        roughness: 0.56,
        metalness: 0.04
      });

      this.materials.boardEdge = new THREE.MeshStandardMaterial({
        color: 0xb98952,
        map: darkWoodTex,
        roughness: 0.62,
        metalness: 0.05
      });

      this.materials.counter = new THREE.MeshStandardMaterial({
        color: 0xd9a86c,
        map: hinokiTex,
        roughness: 0.58,
        metalness: 0.04
      });

      this.materials.woodDark = new THREE.MeshStandardMaterial({
        color: 0xb98952,
        map: darkWoodTex,
        roughness: 0.68,
        metalness: 0.05
      });

      this.materials.shelf = new THREE.MeshStandardMaterial({
        color: 0xa67c52,
        map: darkWoodTex,
        roughness: 0.65,
        metalness: 0.04
      });

      this.materials.wall = new THREE.MeshStandardMaterial({
        color: 0xf4e3c8,
        map: wallTex,
        roughness: 0.92,
        metalness: 0.0
      });

      this.materials.tileWall = new THREE.MeshStandardMaterial({
        color: 0xf8f0e2,
        map: tileTex,
        roughness: 0.42,
        metalness: 0.05
      });

      this.materials.shoji = new THREE.MeshStandardMaterial({
        color: 0xfff9ec,
        map: shojiTex,
        emissive: 0xfff2d2,
        emissiveIntensity: 0.58,
        roughness: 0.85,
        metalness: 0.0
      });

      this.materials.lantern = new THREE.MeshStandardMaterial({
        color: 0xffd180,
        emissive: 0xffb74d,
        emissiveIntensity: 0.92,
        roughness: 0.65,
        metalness: 0.0,
        transparent: true,
        opacity: 0.96
      });

      this.materials.stoveMetal = new THREE.MeshStandardMaterial({
        color: 0xd8dfe6,
        map: stoveTex,
        roughness: 0.28,
        metalness: 0.78
      });

      this.materials.copper = new THREE.MeshStandardMaterial({
        color: 0xd9804b,
        roughness: 0.28,
        metalness: 0.82
      });

      this.materials.ceramicCream = new THREE.MeshStandardMaterial({
        color: 0xfbf4e8,
        roughness: 0.25,
        metalness: 0.04
      });

      this.materials.ceramicIndigo = new THREE.MeshStandardMaterial({
        color: 0x3b5978,
        roughness: 0.24,
        metalness: 0.08
      });

      this.materials.ceramicSage = new THREE.MeshStandardMaterial({
        color: 0x8ea98d,
        roughness: 0.28,
        metalness: 0.04
      });

      this.materials.ceramicTerracotta = new THREE.MeshStandardMaterial({
        color: 0xc97b5d,
        roughness: 0.42,
        metalness: 0.04
      });

      this.materials.darkLacquer = new THREE.MeshStandardMaterial({
        color: 0x2c221d,
        roughness: 0.22,
        metalness: 0.14
      });

      this.materials.bamboo = new THREE.MeshStandardMaterial({
        color: 0x6f9e4c,
        roughness: 0.55,
        metalness: 0.02
      });
    }

    _createLights() {
      // Warm hemisphere fill — bright sunlit ceiling, warm wooden bounce below
      const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd8ab76, 0.92);
      hemi.position.set(0, 14, 0);
      this.scene.add(hemi);
      this.lights.hemi = hemi;

      // Primary warm daylight key from upper-left front
      const sun = new THREE.DirectionalLight(0xfff2d6, 1.08);
      sun.position.set(-5.8, 11.5, 6.2);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 30;
      const d = 9.5;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.025;
      this.scene.add(sun);
      this.lights.sun = sun;

      // Soft warm rim/fill from the right so nothing ever looks muddy or dark
      const fill = new THREE.DirectionalLight(0xffe9c7, 0.48);
      fill.position.set(7.5, 6.0, 2.5);
      this.scene.add(fill);
      this.lights.fill = fill;

      // Gentle shoji backlight on the chef's shoulders
      const shojiLight = new THREE.PointLight(0xfff2d4, 0.65, 16, 1.5);
      shojiLight.position.set(0, 3.6, -7.8);
      this.scene.add(shojiLight);
      this.lights.shojiLight = shojiLight;

      // Warm left & right lantern glows
      const lanternLeft = new THREE.PointLight(0xffb74d, 0.55, 12, 1.6);
      lanternLeft.position.set(-5.0, 4.1, -1.6);
      this.scene.add(lanternLeft);
      this.lights.lanternLeft = lanternLeft;

      const lanternRight = new THREE.PointLight(0xffb74d, 0.55, 12, 1.6);
      lanternRight.position.set(5.0, 4.1, -1.6);
      this.scene.add(lanternRight);
      this.lights.lanternRight = lanternRight;

      // Cool blue gas burner accent on back stove
      const stoveGlow = new THREE.PointLight(0x4fc3f7, 0.62, 6.5, 1.8);
      stoveGlow.position.set(3.4, 0.7, -6.7);
      this.scene.add(stoveGlow);
      this.lights.stoveGlow = stoveGlow;

      // Subtle cool-blue time-slow glow overhead
      const slowMoLight = new THREE.PointLight(0x60a5fa, 0.0, 18, 1.2);
      slowMoLight.position.set(0, 5.2, 2.0);
      this.scene.add(slowMoLight);
      this.lights.slowMoLight = slowMoLight;
    }

    _buildKitchen() {
      const CONFIG = window.TofuGame.CONFIG;
      const bw = CONFIG ? CONFIG.BOARD_WIDTH : 6;
      const bl = CONFIG ? CONFIG.BOARD_LENGTH : 14;
      const bt = CONFIG ? CONFIG.BOARD_THICKNESS : 0.4;

      // --- 1. Main Hinoki Cutting Board (top surface at EXACTLY y = 0) ---
      const boardGeo = new THREE.BoxGeometry(bw, bt, bl);
      const boardMesh = new THREE.Mesh(boardGeo, this.materials.board);
      boardMesh.position.set(0, -bt / 2, 0);
      boardMesh.receiveShadow = true;
      boardMesh.castShadow = true;
      this.scene.add(boardMesh);

      // Subtle dark wood side trim strips framing the cutting board
      const trimGeoX = new THREE.BoxGeometry(0.14, bt + 0.02, bl + 0.08);
      const leftTrim = new THREE.Mesh(trimGeoX, this.materials.boardEdge);
      leftTrim.position.set(-bw / 2 - 0.07, -bt / 2 - 0.01, 0);
      leftTrim.receiveShadow = true;
      this.scene.add(leftTrim);

      const rightTrim = new THREE.Mesh(trimGeoX, this.materials.boardEdge);
      rightTrim.position.set(bw / 2 + 0.07, -bt / 2 - 0.01, 0);
      rightTrim.receiveShadow = true;
      this.scene.add(rightTrim);

      const trimGeoZ = new THREE.BoxGeometry(bw + 0.28, bt + 0.02, 0.14);
      const frontTrim = new THREE.Mesh(trimGeoZ, this.materials.boardEdge);
      frontTrim.position.set(0, -bt / 2 - 0.01, bl / 2 + 0.07);
      frontTrim.receiveShadow = true;
      this.scene.add(frontTrim);

      const backTrim = new THREE.Mesh(trimGeoZ, this.materials.boardEdge);
      backTrim.position.set(0, -bt / 2 - 0.01, -bl / 2 - 0.07);
      backTrim.receiveShadow = true;
      this.scene.add(backTrim);

      // Subtle carved lane guide lines on the hinoki board for clean readability
      const guideMat = new THREE.MeshBasicMaterial({
        color: 0x8d5b2b,
        transparent: true,
        opacity: 0.12
      });
      for (const lx of [-1.65, 0, 1.65]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.03, bl - 1.4), guideMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(lx, 0.004, 0.2);
        this.scene.add(line);
      }

      // Soft front wooden border rail (where tofu sits nearby)
      const railGeo = new THREE.BoxGeometry(16, 0.14, 0.45);
      const frontCounterBase = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, bl + 4.5), this.materials.counter);
      frontCounterBase.position.set(0, -bt - 1.1, -0.5);
      frontCounterBase.receiveShadow = true;
      this.scene.add(frontCounterBase);

      // Counter side ledge wings framing the cutting board
      const wingGeo = new THREE.BoxGeometry(5.5, 0.36, bl + 2);
      const leftWing = new THREE.Mesh(wingGeo, this.materials.counter);
      leftWing.position.set(-bw / 2 - 2.9, -bt / 2 - 0.14, -0.5);
      leftWing.receiveShadow = true;
      this.scene.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, this.materials.counter);
      rightWing.position.set(bw / 2 + 2.9, -bt / 2 - 0.14, -0.5);
      rightWing.receiveShadow = true;
      this.scene.add(rightWing);

      const backRail = new THREE.Mesh(railGeo, this.materials.woodDark);
      backRail.position.set(0, -bt - 0.04, -bl / 2 - 0.4);
      this.scene.add(backRail);

      // --- 2. Walls, Shoji Windows & Wooden Beams ---
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 0.4), this.materials.wall);
      backWall.position.set(0, 4.2, -9.2);
      backWall.receiveShadow = true;
      this.scene.add(backWall);

      // Lower tiled kitchen backsplash behind chef & stove
      const backsplash = new THREE.Mesh(new THREE.BoxGeometry(22, 2.8, 0.15), this.materials.tileWall);
      backsplash.position.set(0, 0.9, -8.92);
      backsplash.receiveShadow = true;
      this.scene.add(backsplash);

      // Large bright central shoji window panels letting warm daylight pour in
      const centerShoji = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.8), this.materials.shoji);
      centerShoji.position.set(0, 4.1, -8.88);
      this.scene.add(centerShoji);

      // Left & right secondary shoji panels
      const sideShojiGeo = new THREE.PlaneGeometry(4.2, 4.2);
      const leftShoji = new THREE.Mesh(sideShojiGeo, this.materials.shoji);
      leftShoji.position.set(-7.2, 4.1, -8.88);
      this.scene.add(leftShoji);

      const rightShoji = new THREE.Mesh(sideShojiGeo, this.materials.shoji);
      rightShoji.position.set(7.2, 4.1, -8.88);
      this.scene.add(rightShoji);

      // Vertical timber pillars framing the shoji windows
      const pillarGeo = new THREE.BoxGeometry(0.36, 11, 0.42);
      for (const px of [-9.4, -4.2, 4.2, 9.4]) {
        const pillar = new THREE.Mesh(pillarGeo, this.materials.woodDark);
        pillar.position.set(px, 3.8, -8.78);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        this.scene.add(pillar);
      }

      // Side kitchen walls enclosing the sunlit room cleanly
      const sideWallGeo = new THREE.BoxGeometry(0.4, 12, 24);
      const leftWall = new THREE.Mesh(sideWallGeo, this.materials.wall);
      leftWall.position.set(-9.5, 4.2, 1.5);
      leftWall.receiveShadow = true;
      this.scene.add(leftWall);

      const rightWall = new THREE.Mesh(sideWallGeo, this.materials.wall);
      rightWall.position.set(9.5, 4.2, 1.5);
      rightWall.receiveShadow = true;
      this.scene.add(rightWall);

      // Slatted wooden side wall accents & bright upper side shoji windows
      const sideWindowGeo = new THREE.PlaneGeometry(5.6, 3.5);
      const leftWin = new THREE.Mesh(sideWindowGeo, this.materials.shoji);
      leftWin.rotation.y = Math.PI / 2;
      leftWin.position.set(-9.25, 4.3, 0.8);
      this.scene.add(leftWin);

      const rightWin = new THREE.Mesh(sideWindowGeo, this.materials.shoji);
      rightWin.rotation.y = -Math.PI / 2;
      rightWin.position.set(9.25, 4.3, 0.8);
      this.scene.add(rightWin);

      // Overhead warm ceiling beams
      const beamGeo = new THREE.BoxGeometry(20, 0.42, 0.46);
      for (const bz of [-7.2, -3.2, 1.2]) {
        const beam = new THREE.Mesh(beamGeo, this.materials.woodDark);
        beam.position.set(0, 6.7, bz);
        this.scene.add(beam);
      }

      // Subtle warm cream ceiling plane
      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 24),
        new THREE.MeshStandardMaterial({ color: 0xf7ecd9, roughness: 0.95 })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(0, 6.95, 0);
      this.scene.add(ceiling);

      // --- 3. Back Stove with Glowing Blue Gas Burner Rings & Copper Pot ---
      this._buildBackStove();

      // --- 4. Left & Right Wall Shelves with Sake Bottles, Bowls & Copper Pots ---
      this._buildShelfUnit(-6.5, 2.35, -7.8, 0);
      this._buildShelfUnit(6.5, 2.35, -7.8, 1);
      this._buildSideRack(-8.55, 1.8, -1.8, Math.PI / 2);
      this._buildSideRack(8.55, 1.8, -1.8, -Math.PI / 2);

      // --- 5. Counter Edge Props (safely outside gameplay lanes |x| >= 3.6) ---
      this._buildCounterProps();

      // --- 6. Hanging Warm Paper Lanterns (Chochin) ---
      this._createLantern(-5.0, 4.55, -2.0, 0.56);
      this._createLantern(5.0, 4.55, -2.0, 0.56);
      this._createLantern(-3.0, 5.2, -6.2, 0.46);
      this._createLantern(3.0, 5.2, -6.2, 0.46);

      // --- 7. Subtle Warm Noren Curtain Panels at top of shoji frame ---
      this._buildNorenBanner();
    }

    _buildBackStove() {
      const stoveGroup = new THREE.Group();
      stoveGroup.position.set(3.8, -0.36, -6.8);

      // Stove counter deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 2.2), this.materials.stoveMetal);
      deck.receiveShadow = true;
      deck.castShadow = true;
      stoveGroup.add(deck);

      // Burner control front lip
      const frontLip = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.22, 0.14), this.materials.darkLacquer);
      frontLip.position.set(0, 0.15, 1.12);
      stoveGroup.add(frontLip);

      // Metallic control knobs
      const knobGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14);
      for (let i = 0; i < 4; i++) {
        const knob = new THREE.Mesh(knobGeo, this.materials.copper);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(-1.3 + i * 0.86, 0.15, 1.22);
        stoveGroup.add(knob);
      }

      // Two glowing blue gas burner rings
      const grateMat = this.materials.darkLacquer;
      const positions = [-1.05, 0.85];
      positions.forEach((bx, idx) => {
        // Dark cast iron ring base
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.08, 20), grateMat);
        base.position.set(bx, 0.38, 0);
        stoveGroup.add(base);

        // Glowing blue flame ring
        const flameMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.92
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 28), flameMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(bx, 0.44, 0);
        stoveGroup.add(ring);
        this.burnerRings.push({ mesh: ring, mat: flameMat, phase: idx * 2.1, baseY: 0.44 });

        // Bright inner blue flame core
        const innerRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.29, 0.032, 6, 22),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
        );
        innerRing.rotation.x = Math.PI / 2;
        innerRing.position.set(bx, 0.46, 0);
        stoveGroup.add(innerRing);

        // Cross iron grate bars
        for (let a = 0; a < 4; a++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), grateMat);
          bar.position.set(bx, 0.49, 0);
          bar.rotation.y = (a * Math.PI) / 4;
          stoveGroup.add(bar);
        }
      });

      // Steaming copper stockpot on the right burner
      const pot = this._createCopperPot(0.56, 0.62);
      pot.position.set(0.85, 0.52, 0);
      stoveGroup.add(pot);

      // Smaller copper saucepan on left burner
      const saucePot = this._createCopperPot(0.42, 0.36);
      saucePot.position.set(-1.05, 0.52, 0);
      stoveGroup.add(saucePot);

      this.scene.add(stoveGroup);

      // Second matching left-side back counter shelf for kitchen balance (rice cooker / ceramic jars)
      const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 2.2), this.materials.woodDark);
      leftDeck.position.set(-3.8, -0.36, -6.8);
      leftDeck.receiveShadow = true;
      this.scene.add(leftDeck);

      // Wooden sushi rice tub (hangiri)
      const hangiri = new THREE.Group();
      hangiri.position.set(-3.6, 0.0, -6.7);
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.34, 24), this.materials.board);
      tub.position.y = 0.17;
      tub.castShadow = true;
      hangiri.add(tub);
      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.025, 8, 28), this.materials.copper);
      band1.rotation.x = Math.PI / 2;
      band1.position.y = 0.26;
      hangiri.add(band1);
      const band2 = band1.clone();
      band2.position.y = 0.09;
      hangiri.add(band2);
      const rice = new THREE.Mesh(
        new THREE.CylinderGeometry(0.61, 0.61, 0.06, 22),
        new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.7 })
      );
      rice.position.y = 0.33;
      hangiri.add(rice);
      this.scene.add(hangiri);

      // Ceramic tea pot next to hangiri
      const kyusu = this._createSakeBottle(this.materials.ceramicIndigo, 0.9);
      kyusu.position.set(-4.85, 0, -6.6);
      this.scene.add(kyusu);
    }

    _createCopperPot(radius, height) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 0.96, height, 22),
        this.materials.copper
      );
      body.position.y = height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.03, 8, 24),
        this.materials.copper
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = height;
      group.add(rim);

      const handleGeo = new THREE.TorusGeometry(0.11, 0.022, 6, 12, Math.PI);
      const hL = new THREE.Mesh(handleGeo, this.materials.darkLacquer);
      hL.position.set(-radius - 0.02, height * 0.72, 0);
      hL.rotation.z = Math.PI / 2;
      group.add(hL);

      const hR = new THREE.Mesh(handleGeo, this.materials.darkLacquer);
      hR.position.set(radius + 0.02, height * 0.72, 0);
      hR.rotation.z = -Math.PI / 2;
      group.add(hR);

      return group;
    }

    _createSakeBottle(mat, scale) {
      const g = new THREE.Group();
      const s = scale || 1;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.19 * s, 0.42 * s, 14), mat);
      body.position.y = 0.21 * s;
      body.castShadow = true;
      g.add(body);

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 12, 10), mat);
      shoulder.position.y = 0.41 * s;
      g.add(shoulder);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.24 * s, 12), mat);
      neck.position.y = 0.56 * s;
      g.add(neck);

      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.065 * s, 0.015 * s, 6, 12), mat);
      lip.rotation.x = Math.PI / 2;
      lip.position.y = 0.68 * s;
      g.add(lip);

      return g;
    }

    _createBowlStack(mat, count, radius) {
      const g = new THREE.Group();
      const r = radius || 0.24;
      for (let i = 0; i < count; i++) {
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r * 0.58, 0.18, 16),
          mat
        );
        bowl.position.y = 0.09 + i * 0.13;
        bowl.castShadow = true;
        g.add(bowl);

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.014, 6, 18),
          this.materials.darkLacquer
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.175 + i * 0.13;
        g.add(rim);
      }
      return g;
    }

    _buildShelfUnit(x, y, z, variant) {
      const g = new THREE.Group();
      g.position.set(x, y, z);

      const plankGeo = new THREE.BoxGeometry(3.4, 0.14, 0.86);
      const topPlank = new THREE.Mesh(plankGeo, this.materials.shelf);
      topPlank.position.y = 1.05;
      topPlank.castShadow = true;
      topPlank.receiveShadow = true;
      g.add(topPlank);

      const botPlank = new THREE.Mesh(plankGeo, this.materials.shelf);
      botPlank.position.y = 0;
      botPlank.castShadow = true;
      botPlank.receiveShadow = true;
      g.add(botPlank);

      // Wooden support brackets
      const bracketGeo = new THREE.BoxGeometry(0.14, 1.5, 0.68);
      for (const bx of [-1.25, 1.25]) {
        const br = new THREE.Mesh(bracketGeo, this.materials.woodDark);
        br.position.set(bx, 0.42, -0.05);
        g.add(br);
      }

      if (variant === 0) {
        // Sake bottles & ceramic bowls
        const b1 = this._createSakeBottle(this.materials.ceramicCream, 1.08);
        b1.position.set(-1.0, 0.07, 0.05);
        g.add(b1);

        const b2 = this._createSakeBottle(this.materials.ceramicIndigo, 0.92);
        b2.position.set(-0.52, 0.07, 0.08);
        g.add(b2);

        const b3 = this._createSakeBottle(this.materials.ceramicTerracotta, 1.0);
        b3.position.set(0.0, 0.07, 0.0);
        g.add(b3);

        const bowls = this._createBowlStack(this.materials.ceramicCream, 3, 0.28);
        bowls.position.set(0.95, 0.07, 0.0);
        g.add(bowls);

        const topPot = this._createCopperPot(0.32, 0.34);
        topPot.position.set(-0.82, 1.12, 0.02);
        g.add(topPot);

        const topBowls = this._createBowlStack(this.materials.ceramicSage, 4, 0.25);
        topBowls.position.set(0.28, 1.12, 0.04);
        g.add(topBowls);

        const jar = this._createSakeBottle(this.materials.ceramicCream, 0.8);
        jar.position.set(1.05, 1.12, 0.0);
        g.add(jar);
      } else {
        // Copper pots, tea canisters & sake flasks
        const bowls = this._createBowlStack(this.materials.ceramicIndigo, 3, 0.27);
        bowls.position.set(-0.98, 0.07, 0.02);
        g.add(bowls);

        const pot = this._createCopperPot(0.36, 0.38);
        pot.position.set(0.08, 0.07, 0.02);
        g.add(pot);

        const s1 = this._createSakeBottle(this.materials.ceramicSage, 1.05);
        s1.position.set(1.05, 0.07, 0.05);
        g.add(s1);

        const t1 = this._createSakeBottle(this.materials.ceramicCream, 0.96);
        t1.position.set(-0.95, 1.12, 0.04);
        g.add(t1);

        const t2 = this._createSakeBottle(this.materials.ceramicTerracotta, 1.12);
        t2.position.set(-0.35, 1.12, 0.0);
        g.add(t2);

        const tBowls = this._createBowlStack(this.materials.ceramicCream, 3, 0.28);
        tBowls.position.set(0.76, 1.12, 0.02);
        g.add(tBowls);
      }

      this.scene.add(g);
    }

    _buildSideRack(x, y, z, rotY) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;

      const plank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.95), this.materials.shelf);
      plank.castShadow = true;
      plank.receiveShadow = true;
      g.add(plank);

      const upperPlank = plank.clone();
      upperPlank.position.y = 1.15;
      g.add(upperPlank);

      const mats = [
        this.materials.ceramicCream,
        this.materials.ceramicIndigo,
        this.materials.ceramicSage,
        this.materials.ceramicTerracotta
      ];

      for (let i = 0; i < 4; i++) {
        const bx = -1.9 + i * 1.25;
        if (i % 2 === 0) {
          const bottle = this._createSakeBottle(mats[i % mats.length], 0.95 + (i * 0.08));
          bottle.position.set(bx, 0.08, 0.05);
          g.add(bottle);

          const topBowls = this._createBowlStack(mats[(i + 1) % mats.length], 3, 0.26);
          topBowls.position.set(bx, 1.23, 0.0);
          g.add(topBowls);
        } else {
          const bowls = this._createBowlStack(mats[(i + 2) % mats.length], 2, 0.28);
          bowls.position.set(bx, 0.08, 0.02);
          g.add(bowls);

          const pot = this._createCopperPot(0.32, 0.34);
          pot.position.set(bx, 1.23, 0.02);
          g.add(pot);
        }
      }

      this.scene.add(g);
    }

    _buildCounterProps() {
      // Left foreground edge props (strictly outside x < -3.7)
      const leftTray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 1.8), this.materials.darkLacquer);
      leftTray.position.set(-4.15, -0.02, 2.5);
      leftTray.castShadow = true;
      leftTray.receiveShadow = true;
      this.scene.add(leftTray);

      const sakeL = this._createSakeBottle(this.materials.ceramicCream, 1.1);
      sakeL.position.set(-4.2, 0.04, 2.1);
      this.scene.add(sakeL);

      const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 14), this.materials.ceramicIndigo);
      cupL.position.set(-3.95, 0.12, 2.9);
      cupL.castShadow = true;
      this.scene.add(cupL);

      // Left mid props — bowl + bamboo plant sprig
      const bowlL = this._createBowlStack(this.materials.ceramicCream, 2, 0.36);
      bowlL.position.set(-4.35, -0.04, -0.8);
      this.scene.add(bowlL);

      const soyBottle = this._createSakeBottle(this.materials.darkLacquer, 0.78);
      soyBottle.position.set(-3.82, -0.04, -2.5);
      this.scene.add(soyBottle);

      // Potted mini bamboo accent left back
      const potL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.44, 14), this.materials.ceramicTerracotta);
      potL.position.set(-5.2, 0.18, -4.4);
      potL.castShadow = true;
      this.scene.add(potL);
      for (let i = 0; i < 3; i++) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.15 + i * 0.26, 8), this.materials.bamboo);
        stalk.position.set(-5.2 + (i - 1) * 0.11, 0.85, -4.4 + (i % 2) * 0.07);
        stalk.rotation.z = (i - 1) * 0.09;
        this.scene.add(stalk);

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.14), this.materials.bamboo);
        leaf.position.set(stalk.position.x + 0.18, stalk.position.y + 0.46, stalk.position.z);
        leaf.rotation.z = -0.35;
        this.scene.add(leaf);
      }

      // Right foreground edge props (strictly outside x > 3.7)
      const rightPlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 1.6), this.materials.boardEdge);
      rightPlate.position.set(4.15, -0.03, 2.6);
      rightPlate.castShadow = true;
      this.scene.add(rightPlate);

      // Tiny decorative wasabi & pickled ginger mounds on the side plate
      const wasabi = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.24, 10),
        new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.72 })
      );
      wasabi.position.set(4.02, 0.13, 2.25);
      this.scene.add(wasabi);

      const ginger = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xf9a8b8, roughness: 0.55 })
      );
      ginger.scale.set(1.2, 0.65, 1.0);
      ginger.position.set(4.32, 0.08, 2.75);
      this.scene.add(ginger);

      // Right ceramic sake & bowls
      const sakeR = this._createSakeBottle(this.materials.ceramicSage, 1.08);
      sakeR.position.set(4.35, -0.04, -0.2);
      this.scene.add(sakeR);

      const copperR = this._createCopperPot(0.42, 0.34);
      copperR.position.set(4.55, -0.04, -2.2);
      this.scene.add(copperR);

      // Bamboo sushi rolling mat resting on right side
      const matRoll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 1.25, 14),
        new THREE.MeshStandardMaterial({ color: 0xdcb46e, roughness: 0.78 })
      );
      matRoll.rotation.x = Math.PI / 2;
      matRoll.position.set(4.15, 0.1, 0.95);
      matRoll.castShadow = true;
      this.scene.add(matRoll);
    }

    _createLantern(x, y, z, radius) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 6.65, z);

      const cordLen = Math.max(0.5, 6.65 - y - radius);
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, cordLen, 6),
        this.materials.darkLacquer
      );
      cord.position.y = -cordLen / 2;
      pivot.add(cord);

      const bodyY = -cordLen - radius * 1.1;
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 18, 14),
        this.materials.lantern
      );
      body.scale.set(0.92, 1.18, 0.92);
      body.position.y = bodyY;
      pivot.add(body);

      // Wooden top & bottom rims
      const capGeo = new THREE.CylinderGeometry(radius * 0.44, radius * 0.48, 0.11, 16);
      const topCap = new THREE.Mesh(capGeo, this.materials.darkLacquer);
      topCap.position.y = bodyY + radius * 1.12;
      pivot.add(topCap);

      const botCap = new THREE.Mesh(capGeo, this.materials.darkLacquer);
      botCap.position.y = bodyY - radius * 1.12;
      pivot.add(botCap);

      // Decorative horizontal bamboo ribs
      const ribMat = new THREE.MeshBasicMaterial({
        color: 0xb85d19,
        transparent: true,
        opacity: 0.32
      });
      for (let i = -2; i <= 2; i++) {
        const t = i / 3;
        const rr = radius * 0.93 * Math.cos(t * 1.15);
        const rib = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 6, 20), ribMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = bodyY + t * radius * 0.95;
        pivot.add(rib);
      }

      this.scene.add(pivot);
      this.lanterns.push({
        pivot,
        phase: x * 0.7 + z * 0.4
      });
    }

    _buildNorenBanner() {
      // Classic short cream/indigo Japanese noren curtain across high top of back frame
      const norenMatA = new THREE.MeshStandardMaterial({ color: 0x394b63, roughness: 0.85, side: THREE.DoubleSide });
      const norenMatB = new THREE.MeshStandardMaterial({ color: 0x4b627f, roughness: 0.85, side: THREE.DoubleSide });

      const panelCount = 5;
      const totalW = 7.0;
      const pw = totalW / panelCount - 0.1;
      for (let i = 0; i < panelCount; i++) {
        const px = -totalW / 2 + (i + 0.5) * (totalW / panelCount);
        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(pw, 0.85),
          i % 2 === 0 ? norenMatA : norenMatB
        );
        panel.position.set(px, 6.22, -7.85);
        this.scene.add(panel);

        // Simple warm gold circular crest motif
        const crest = new THREE.Mesh(
          new THREE.RingGeometry(0.14, 0.19, 18),
          new THREE.MeshBasicMaterial({ color: 0xf7e3b5, side: THREE.DoubleSide })
        );
        crest.position.set(px, 6.18, -7.83);
        this.scene.add(crest);
      }
    }

    _buildAtmosphere() {
      // Soft rising steam puffs above the back copper stockpot
      const steamTex = buildSoftCircleTexture('rgba(255,255,255,0.65)', 'rgba(255,255,255,0.0)');
      this.textures.push(steamTex);

      for (let i = 0; i < 6; i++) {
        const mat = new THREE.SpriteMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0.25,
          depthWrite: false
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(4.65 + (Math.random() - 0.5) * 0.25, 0.95 + i * 0.36, -6.8);
        const s = 0.5 + i * 0.1;
        sprite.scale.set(s, s, 1);
        this.scene.add(sprite);
        this.steamPuffs.push({
          sprite,
          mat,
          life: i / 6,
          baseX: 4.65,
          baseZ: -6.8
        });
      }

      // Floating warm sunlit dust motes
      const moteCount = 48;
      const positions = new Float32Array(moteCount * 3);
      for (let i = 0; i < moteCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 14;
        positions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
        positions[i * 3 + 2] = -7 + Math.random() * 13;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const moteTex = buildSoftCircleTexture('rgba(255,244,200,0.9)', 'rgba(255,244,200,0.0)');
      this.textures.push(moteTex);
      const moteMat = new THREE.PointsMaterial({
        size: 0.16,
        map: moteTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      this.dustMotes = new THREE.Points(moteGeo, moteMat);
      this.scene.add(this.dustMotes);
    }

    setLightingMode(mode) {
      this.lightingMode = mode === 'day' ? 'day' : 'night';
      if (this.currentLevelConfig) {
        this.applyLevelTheme(this.currentLevelConfig);
      }
    }

    getLightingMode() {
      return this.lightingMode;
    }

    applyLevelTheme(levelConfig) {
      if (!levelConfig) return;
      this.currentLevelConfig = levelConfig;
      const t = levelConfig.theme || levelConfig;
      if (!t) return;

      const isNight = this.lightingMode === 'night';

      if (isNight) {
        // Moody warm-dark Japanese sushi bar matching the reference video
        this.themeColors.sky.setHex(0x14100d);
        this.themeColors.fog.setHex(0x1c1510);
        this.themeColors.ambient.setHex(0x8c7058);
        this.themeColors.ambientIntensity = 0.36;
        this.themeColors.sun.setHex(0xffe1b8);
        this.themeColors.sunIntensity = 0.88;
        this.themeColors.accent.setHex(t.accentColor !== undefined ? t.accentColor : 0xff9d4a);
        this.themeColors.lantern.setHex(t.lanternColor !== undefined ? t.lanternColor : 0xff8a3d);
        this.themeColors.shoji.setHex(0x4f3b2b);

        this.scene.background.copy(this.themeColors.sky);
        if (this.scene.fog) this.scene.fog.color.copy(this.themeColors.fog);

        this.materials.wall.color.setHex(0x2b2019);
        // Slightly richer warm hinoki so glowing slashes pop vividly against the board
        this.materials.board.color.setHex(0xa87c4f);
        this.materials.boardEdge.color.setHex(0x4d3420);
        this.materials.woodDark.color.setHex(0x3a2617);
        this.materials.counter.color.setHex(0x6b4a2f);
        this.materials.shelf.color.setHex(0x3a281c);
        this.materials.shoji.color.setHex(0x6e523a);
        this.materials.shoji.emissive.setHex(0x523922);
        this.materials.lantern.color.setHex(this.themeColors.lantern.getHex());
        this.materials.lantern.emissive.setHex(this.themeColors.lantern.getHex());

        if (this.lights.hemi) {
          this.lights.hemi.color.copy(this.themeColors.ambient);
          this.lights.hemi.intensity = this.themeColors.ambientIntensity;
        }
        if (this.lights.sun) {
          this.lights.sun.color.copy(this.themeColors.sun);
          this.lights.sun.intensity = this.themeColors.sunIntensity;
        }
        if (this.lights.lanternLeft) {
          this.lights.lanternLeft.color.copy(this.themeColors.lantern);
          this.lights.lanternLeft.intensity = 1.65;
        }
        if (this.lights.lanternRight) {
          this.lights.lanternRight.color.copy(this.themeColors.lantern);
          this.lights.lanternRight.intensity = 1.65;
        }
        if (this.lights.shojiLight) {
          this.lights.shojiLight.color.setHex(0xffb470);
          this.lights.shojiLight.intensity = 0.42;
        }
        return;
      }

      if (t.sky !== undefined) this.themeColors.sky.setHex(t.sky);
      if (t.fog !== undefined) this.themeColors.fog.setHex(t.fog);
      if (t.ambientColor !== undefined) this.themeColors.ambient.setHex(t.ambientColor);
      if (t.ambientIntensity !== undefined) this.themeColors.ambientIntensity = t.ambientIntensity;
      if (t.sunColor !== undefined) this.themeColors.sun.setHex(t.sunColor);
      if (t.sunIntensity !== undefined) this.themeColors.sunIntensity = t.sunIntensity;
      if (t.accentColor !== undefined) this.themeColors.accent.setHex(t.accentColor);
      if (t.lanternColor !== undefined) this.themeColors.lantern.setHex(t.lanternColor);
      if (t.shojiTint !== undefined) this.themeColors.shoji.setHex(t.shojiTint);

      this.scene.background.copy(this.themeColors.sky);
      if (this.scene.fog) this.scene.fog.color.copy(this.themeColors.fog);

      if (t.wallColor !== undefined) this.materials.wall.color.setHex(t.wallColor);
      if (t.woodColor !== undefined) this.materials.board.color.setHex(t.woodColor);
      if (t.woodDark !== undefined) {
        this.materials.boardEdge.color.setHex(t.woodDark);
        this.materials.woodDark.color.setHex(t.woodDark);
      }
      if (t.counterColor !== undefined) this.materials.counter.color.setHex(t.counterColor);
      if (t.shelfColor !== undefined) this.materials.shelf.color.setHex(t.shelfColor);
      if (t.shojiTint !== undefined) {
        this.materials.shoji.color.setHex(t.shojiTint);
        this.materials.shoji.emissive.setHex(t.shojiTint);
      }
      if (t.lanternColor !== undefined) {
        this.materials.lantern.color.setHex(t.lanternColor);
        this.materials.lantern.emissive.setHex(t.lanternColor);
      }

      if (this.lights.hemi) {
        this.lights.hemi.color.copy(this.themeColors.ambient);
        this.lights.hemi.intensity = this.themeColors.ambientIntensity;
      }
      if (this.lights.sun) {
        this.lights.sun.color.copy(this.themeColors.sun);
        this.lights.sun.intensity = this.themeColors.sunIntensity;
      }
      if (this.lights.lanternLeft) {
        this.lights.lanternLeft.color.copy(this.themeColors.lantern);
        this.lights.lanternLeft.intensity = 0.72;
      }
      if (this.lights.lanternRight) {
        this.lights.lanternRight.color.copy(this.themeColors.lantern);
        this.lights.lanternRight.intensity = 0.72;
      }
      if (this.lights.shojiLight) {
        this.lights.shojiLight.color.copy(this.themeColors.shoji);
        this.lights.shojiLight.intensity = 0.65;
      }
    }

    shake(amount, duration) {
      this.shakeAmount = Math.max(this.shakeAmount, amount || 0.12);
      this.shakeDuration = Math.max(this.shakeDuration, duration || 0.18);
      this.shakeTime = this.shakeDuration;
    }

    setSlowMoTint(active) {
      this.slowMoActive = Boolean(active);
    }

    setStormTint(active) {
      this.stormActive = Boolean(active);
    }

    resize() {
      if (!this.renderer || !this.camera || !this.canvas) return;
      const parent = this.canvas.parentElement;
      const width = (parent ? parent.clientWidth : this.canvas.clientWidth) || window.innerWidth || 1280;
      const height = (parent ? parent.clientHeight : this.canvas.clientHeight) || window.innerHeight || 720;
      const aspect = width / Math.max(1, height);
      this.camera.aspect = aspect;

      // Adapt FOV and camera framing for portrait/narrow screens so the tofu & board stay above the HUD
      if (aspect < 1.1) {
        const t = Math.min(1, (1.1 - aspect) / 0.55);
        this.camera.fov = 52 + t * 14;
        this.baseCamPos.set(0, 4.05 + t * 1.15, 8.2 + t * 2.75);
        this.baseCamLook.set(0, 0.35 - t * 0.25, -0.5);
      } else {
        this.camera.fov = 52;
        this.baseCamPos.set(0, 3.65, 8.2);
        this.baseCamLook.set(0, 0.78, -2.0);
      }

      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }

    update(dt, timeScale) {
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      const scale = timeScale !== undefined ? timeScale : 1;
      const worldDt = safeDt * scale;
      this.elapsed += safeDt;

      // Lantern gentle sway
      for (let i = 0; i < this.lanterns.length; i++) {
        const l = this.lanterns[i];
        l.pivot.rotation.z = Math.sin(this.elapsed * 0.9 + l.phase) * 0.032;
        l.pivot.rotation.x = Math.cos(this.elapsed * 0.65 + l.phase) * 0.018;
      }

      // Blue gas burner ring subtle flicker
      for (let i = 0; i < this.burnerRings.length; i++) {
        const b = this.burnerRings[i];
        const flicker = 0.88 + Math.sin(this.elapsed * 18 + b.phase) * 0.07 + Math.sin(this.elapsed * 29 + b.phase) * 0.05;
        b.mesh.scale.set(1, 1, 0.85 + Math.sin(this.elapsed * 16 + b.phase) * 0.15);
        b.mat.opacity = Math.min(1, Math.max(0.65, flicker));
      }

      if (this.lights.stoveGlow) {
        this.lights.stoveGlow.intensity = 0.56 + Math.sin(this.elapsed * 14) * 0.08;
      }

      // Rising steam puffs above copper pot
      for (let i = 0; i < this.steamPuffs.length; i++) {
        const p = this.steamPuffs[i];
        p.life = (p.life + worldDt * 0.34) % 1;
        const t = p.life;
        p.sprite.position.set(
          p.baseX + Math.sin(t * Math.PI * 2 + i) * 0.22,
          0.95 + t * 2.2,
          p.baseZ + Math.cos(t * Math.PI * 1.5 + i) * 0.12
        );
        const s = 0.48 + t * 0.95;
        p.sprite.scale.set(s, s, 1);
        p.mat.opacity = Math.sin(t * Math.PI) * 0.28;
      }

      // Floating sunlit dust motes
      if (this.dustMotes) {
        this.dustMotes.rotation.y = Math.sin(this.elapsed * 0.06) * 0.05;
        this.dustMotes.position.y = Math.sin(this.elapsed * 0.28) * 0.14;
      }

      // Smoothly blend slow-mo blue tint and storm crimson pulse
      const targetSlow = this.slowMoActive ? 1 : 0;
      const targetStorm = this.stormActive ? 1 : 0;
      this.slowMoBlend += (targetSlow - this.slowMoBlend) * Math.min(1, safeDt * 6.0);
      this.stormBlend += (targetStorm - this.stormBlend) * Math.min(1, safeDt * 4.5);

      const bgColor = this.themeColors.sky.clone();
      const fogColor = this.themeColors.fog.clone();
      const sunColor = this.themeColors.sun.clone();
      const hemiColor = this.themeColors.ambient.clone();
      const lanternColor = this.themeColors.lantern.clone();

      if (this.slowMoBlend > 0.005) {
        const slowSky = new THREE.Color(0xdbeafe);
        const slowFog = new THREE.Color(0xc7dffd);
        const slowLight = new THREE.Color(0x93c5fd);
        bgColor.lerp(slowSky, this.slowMoBlend * 0.42);
        fogColor.lerp(slowFog, this.slowMoBlend * 0.45);
        sunColor.lerp(slowLight, this.slowMoBlend * 0.35);
        hemiColor.lerp(slowLight, this.slowMoBlend * 0.25);
      }

      if (this.stormBlend > 0.005) {
        const pulse = 0.55 + Math.sin(this.elapsed * 5.2) * 0.45;
        const stormAmount = this.stormBlend * (0.28 + pulse * 0.16);
        const stormSky = new THREE.Color(0xffbfa8);
        const stormFog = new THREE.Color(0xf79b83);
        const stormLantern = new THREE.Color(0xff3b30);
        bgColor.lerp(stormSky, stormAmount);
        fogColor.lerp(stormFog, stormAmount);
        lanternColor.lerp(stormLantern, this.stormBlend * (0.65 + pulse * 0.3));
        sunColor.lerp(new THREE.Color(0xffc09e), stormAmount * 0.85);
      }

      this.scene.background.copy(bgColor);
      if (this.scene.fog) this.scene.fog.color.copy(fogColor);
      if (this.lights.sun) this.lights.sun.color.copy(sunColor);
      if (this.lights.hemi) this.lights.hemi.color.copy(hemiColor);
      if (this.lights.lanternLeft) this.lights.lanternLeft.color.copy(lanternColor);
      if (this.lights.lanternRight) this.lights.lanternRight.color.copy(lanternColor);
      if (this.lights.slowMoLight) {
        this.lights.slowMoLight.intensity = this.slowMoBlend * 1.15;
      }

      if (this.stormBlend > 0.005) {
        const pulse = 0.5 + Math.sin(this.elapsed * 6.5) * 0.5;
        this.materials.lantern.emissive.copy(lanternColor);
        this.materials.lantern.emissiveIntensity = 0.92 + this.stormBlend * (0.4 + pulse * 0.38);
      } else {
        this.materials.lantern.emissive.copy(this.themeColors.lantern);
        this.materials.lantern.emissiveIntensity = 0.92;
      }

      // Camera shake decay
      let offsetX = 0;
      let offsetY = 0;
      let offsetRoll = 0;
      if (this.shakeTime > 0 && this.shakeDuration > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - safeDt);
        const fade = this.shakeTime / this.shakeDuration;
        const mag = this.shakeAmount * fade * fade;
        offsetX = (Math.random() - 0.5) * 2 * mag;
        offsetY = (Math.random() - 0.5) * 2 * mag;
        offsetRoll = (Math.random() - 0.5) * mag * 0.04;
        if (this.shakeTime === 0) {
          this.shakeAmount = 0;
          this.shakeDuration = 0;
        }
      }

      this.camera.position.set(
        this.baseCamPos.x + offsetX,
        this.baseCamPos.y + offsetY,
        this.baseCamPos.z
      );
      this.camera.lookAt(this.baseCamLook);
      this.camera.rotation.z += offsetRoll;
    }

    getScene() {
      return this.scene;
    }

    getCamera() {
      return this.camera;
    }

    getRenderer() {
      return this.renderer;
    }
  }

  window.TofuGame.SceneManager = SceneManager;
})();
