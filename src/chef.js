(function () {
  window.TofuGame = window.TofuGame || {};

  function createGlintTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const cx = 64;
    const cy = 64;

    // Radial glow
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,250,220,0.85)');
    grad.addColorStop(0.65, 'rgba(255,215,150,0.2)');
    grad.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // 4-point crisp glint star
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx + 7, cy - 7);
    ctx.lineTo(122, cy);
    ctx.lineTo(cx + 7, cy + 7);
    ctx.lineTo(cx, 122);
    ctx.lineTo(cx - 7, cy + 7);
    ctx.lineTo(6, cy);
    ctx.lineTo(cx - 7, cy - 7);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  class ChefBoss {
    constructor(scene) {
      this.scene = scene;
      const CONFIG = window.TofuGame.CONFIG;
      this.baseZ = CONFIG ? CONFIG.CHEF_Z : -4.8;
      this.baseY = 0.0;

      this.root = new THREE.Group();
      this.root.position.set(0, this.baseY, this.baseZ);

      this.dualWield = false;
      this.stormMode = false;
      this.defeated = false;
      this.elapsed = 0;

      this.leftKnifeScale = 0.001;
      this.rightGlintIntensity = 0;
      this.leftGlintIntensity = 0;
      this.poseTimer = 0;
      this.poseState = 'idle'; // 'idle' | 'telegraph' | 'strike'
      this.activeSide = 'right';

      // Target joint rotations for smooth interpolation
      this.targets = {
        torsoY: 0,
        torsoX: 0,
        torsoZ: 0,
        headX: 0,
        headY: 0,
        headZ: 0,
        browAngle: 0.14,
        rShoulderX: -0.35,
        rShoulderY: 0.15,
        rShoulderZ: -0.25,
        rElbowX: -0.65,
        rWristZ: 0,
        rWristX: 0,
        lShoulderX: -0.28,
        lShoulderY: -0.15,
        lShoulderZ: 0.25,
        lElbowX: -0.58,
        lWristZ: 0,
        lWristX: 0,
        rootX: 0,
        rootZ: this.baseZ
      };

      // Current interpolated values
      this.current = Object.assign({}, this.targets);

      this._buildMaterials();
      this._buildBody();
      this._buildHead();
      this._buildArmsAndKnives();

      if (this.scene) {
        this.scene.add(this.root);
      }

      this.reset();
    }

    _buildMaterials() {
      this.mats = {
        coat: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.72,
          metalness: 0.02
        }),
        coatTrim: new THREE.MeshStandardMaterial({
          color: 0xe6e9ee,
          roughness: 0.78,
          metalness: 0.02
        }),
        apron: new THREE.MeshStandardMaterial({
          color: 0x262f3d,
          roughness: 0.85,
          metalness: 0.05
        }),
        button: new THREE.MeshStandardMaterial({
          color: 0x1f2937,
          roughness: 0.4,
          metalness: 0.2
        }),
        skin: new THREE.MeshStandardMaterial({
          color: 0xf4c49c,
          roughness: 0.62,
          metalness: 0.02
        }),
        skinEar: new THREE.MeshStandardMaterial({
          color: 0xe8b288,
          roughness: 0.65,
          metalness: 0.02
        }),
        hair: new THREE.MeshStandardMaterial({
          color: 0x271e18,
          roughness: 0.85
        }),
        hat: new THREE.MeshStandardMaterial({
          color: 0xfcfcfc,
          roughness: 0.82,
          metalness: 0.0
        }),
        eyeWhite: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.2
        }),
        pupil: new THREE.MeshStandardMaterial({
          color: 0x151518,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.15
        }),
        mouth: new THREE.MeshStandardMaterial({
          color: 0x7d3d35,
          roughness: 0.75
        }),
        handle: new THREE.MeshStandardMaterial({
          color: 0x4b2e1b,
          roughness: 0.68,
          metalness: 0.08
        }),
        brass: new THREE.MeshStandardMaterial({
          color: 0xd9aa4c,
          roughness: 0.3,
          metalness: 0.85
        }),
        blade: new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.14,
          metalness: 0.94,
          emissive: 0x1e293b,
          emissiveIntensity: 0.1
        }),
        bladeEdge: new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92
        }),
        eyeGlow: new THREE.MeshBasicMaterial({
          color: 0xff2a2a,
          transparent: true,
          opacity: 0
        }),
        stormAura: new THREE.MeshBasicMaterial({
          color: 0xff3b30,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      };

      this.glintTex = createGlintTexture();
    }

    _buildBody() {
      this.torsoPivot = new THREE.Group();
      this.torsoPivot.position.set(0, 0.2, 0);
      this.root.add(this.torsoPivot);

      // Lower hidden legs/waist base grounded behind cutting board
      const hips = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.84, 0.9, 18),
        this.mats.apron
      );
      hips.position.y = 0.05;
      hips.castShadow = true;
      this.torsoPivot.add(hips);

      // Main crisp white chef coat torso
      const chest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.88, 0.72, 1.48, 20),
        this.mats.coat
      );
      chest.scale.set(1.12, 1, 0.76);
      chest.position.y = 1.12;
      chest.castShadow = true;
      chest.receiveShadow = true;
      this.torsoPivot.add(chest);

      // Rounded broad shoulders
      const shoulderBar = new THREE.Mesh(
        new THREE.SphereGeometry(0.92, 18, 12),
        this.mats.coat
      );
      shoulderBar.scale.set(1.18, 0.42, 0.72);
      shoulderBar.position.y = 1.68;
      shoulderBar.castShadow = true;
      this.torsoPivot.add(shoulderBar);

      // Crisp chef coat V-collar + dark neckerchief peeking out
      const neckInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.22, 14),
        this.mats.apron
      );
      neckInner.position.set(0, 1.88, 0.24);
      this.torsoPivot.add(neckInner);

      const collarGeo = new THREE.BoxGeometry(0.22, 0.56, 0.12);
      const collarL = new THREE.Mesh(collarGeo, this.mats.coatTrim);
      collarL.position.set(-0.22, 1.64, 0.58);
      collarL.rotation.z = 0.44;
      collarL.rotation.x = -0.18;
      this.torsoPivot.add(collarL);

      const collarR = new THREE.Mesh(collarGeo, this.mats.coatTrim);
      collarR.position.set(0.22, 1.64, 0.58);
      collarR.rotation.z = -0.44;
      collarR.rotation.x = -0.18;
      this.torsoPivot.add(collarR);

      // Double-breasted buttons (2 rows of 3)
      const btnGeo = new THREE.SphereGeometry(0.055, 10, 8);
      for (let row = 0; row < 3; row++) {
        for (const side of [-1, 1]) {
          const btn = new THREE.Mesh(btnGeo, this.mats.button);
          btn.position.set(side * 0.22, 1.44 - row * 0.28, 0.61);
          btn.scale.set(1, 1, 0.5);
          this.torsoPivot.add(btn);
        }
      }

      // Dark waist apron + sash knot
      const apronFront = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 1.05, 0.22),
        this.mats.apron
      );
      apronFront.position.set(0, 0.46, 0.53);
      apronFront.castShadow = true;
      this.torsoPivot.add(apronFront);

      const sash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.79, 0.79, 0.16, 20),
        this.mats.apron
      );
      sash.scale.set(1.1, 1, 0.79);
      sash.position.set(0, 0.72, 0.02);
      this.torsoPivot.add(sash);

      // Subtle glowing storm aura halo behind shoulders
      const auraGeo = new THREE.RingGeometry(1.25, 2.05, 32);
      this.stormAuraMesh = new THREE.Mesh(auraGeo, this.mats.stormAura);
      this.stormAuraMesh.position.set(0, 1.85, -0.58);
      this.torsoPivot.add(this.stormAuraMesh);
    }

    _buildHead() {
      this.headPivot = new THREE.Group();
      this.headPivot.position.set(0, 1.98, 0.05);
      this.torsoPivot.add(this.headPivot);

      // Neck
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.34, 14),
        this.mats.skin
      );
      neck.position.y = 0.06;
      this.headPivot.add(neck);

      // Head
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 22, 18),
        this.mats.skin
      );
      head.scale.set(0.96, 1.06, 0.94);
      head.position.y = 0.56;
      head.castShadow = true;
      head.receiveShadow = true;
      this.headPivot.add(head);

      // Ears
      const earGeo = new THREE.SphereGeometry(0.12, 10, 8);
      const earL = new THREE.Mesh(earGeo, this.mats.skinEar);
      earL.position.set(-0.52, 0.54, -0.02);
      earL.scale.set(0.55, 1.0, 0.75);
      this.headPivot.add(earL);

      const earR = new THREE.Mesh(earGeo, this.mats.skinEar);
      earR.position.set(0.52, 0.54, -0.02);
      earR.scale.set(0.55, 1.0, 0.75);
      this.headPivot.add(earR);

      // Dark headband/hair under chef hat
      const hair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.54, 0.28, 18),
        this.mats.hair
      );
      hair.position.set(0, 0.88, -0.04);
      this.headPivot.add(hair);

      // Nose
      const nose = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 10),
        this.mats.skinEar
      );
      nose.scale.set(0.9, 0.9, 1.3);
      nose.position.set(0, 0.48, 0.53);
      this.headPivot.add(nose);

      // Eyes (facing +Z toward player)
      const eyeGeo = new THREE.SphereGeometry(0.095, 12, 10);
      const pupilGeo = new THREE.SphereGeometry(0.052, 10, 8);

      this.leftEye = new THREE.Mesh(eyeGeo, this.mats.eyeWhite);
      this.leftEye.position.set(-0.19, 0.62, 0.46);
      this.leftEye.scale.set(1.05, 0.88, 0.55);
      this.headPivot.add(this.leftEye);

      this.rightEye = new THREE.Mesh(eyeGeo, this.mats.eyeWhite);
      this.rightEye.position.set(0.19, 0.62, 0.46);
      this.rightEye.scale.set(1.05, 0.88, 0.55);
      this.headPivot.add(this.rightEye);

      this.leftPupil = new THREE.Mesh(pupilGeo, this.mats.pupil);
      this.leftPupil.position.set(-0.19, 0.62, 0.515);
      this.headPivot.add(this.leftPupil);

      this.rightPupil = new THREE.Mesh(pupilGeo, this.mats.pupil);
      this.rightPupil.position.set(0.19, 0.62, 0.515);
      this.headPivot.add(this.rightPupil);

      // Storm mode eye glow halos
      const glowGeo = new THREE.SphereGeometry(0.14, 10, 8);
      this.leftEyeGlow = new THREE.Mesh(glowGeo, this.mats.eyeGlow);
      this.leftEyeGlow.position.set(-0.19, 0.62, 0.52);
      this.headPivot.add(this.leftEyeGlow);

      this.rightEyeGlow = new THREE.Mesh(glowGeo, this.mats.eyeGlow);
      this.rightEyeGlow.position.set(0.19, 0.62, 0.52);
      this.headPivot.add(this.rightEyeGlow);

      // Expressive thick eyebrows
      const browGeo = new THREE.BoxGeometry(0.24, 0.055, 0.08);
      this.leftBrow = new THREE.Mesh(browGeo, this.mats.hair);
      this.leftBrow.position.set(-0.2, 0.74, 0.49);
      this.leftBrow.rotation.z = -0.14;
      this.headPivot.add(this.leftBrow);

      this.rightBrow = new THREE.Mesh(browGeo, this.mats.hair);
      this.rightBrow.position.set(0.2, 0.74, 0.49);
      this.rightBrow.rotation.z = 0.14;
      this.headPivot.add(this.rightBrow);

      // Subtle mustache & determined mouth
      const mouth = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.045, 0.06),
        this.mats.mouth
      );
      mouth.position.set(0, 0.32, 0.49);
      this.headPivot.add(mouth);

      const stacheGeo = new THREE.BoxGeometry(0.19, 0.055, 0.06);
      const stacheL = new THREE.Mesh(stacheGeo, this.mats.hair);
      stacheL.position.set(-0.09, 0.385, 0.515);
      stacheL.rotation.z = 0.14;
      this.headPivot.add(stacheL);

      const stacheR = new THREE.Mesh(stacheGeo, this.mats.hair);
      stacheR.position.set(0.09, 0.385, 0.515);
      stacheR.rotation.z = -0.14;
      this.headPivot.add(stacheR);

      // Tall white pleated chef hat (toque)
      const hatBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.52, 0.46, 22),
        this.mats.hat
      );
      hatBand.position.set(0, 1.15, -0.02);
      hatBand.castShadow = true;
      this.headPivot.add(hatBand);

      const hatBandTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.535, 0.03, 8, 24),
        this.mats.coatTrim
      );
      hatBandTrim.rotation.x = Math.PI / 2;
      hatBandTrim.position.set(0, 0.94, -0.02);
      this.headPivot.add(hatBandTrim);

      // Tall pleated cylindrical column
      const hatBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.56, 0.72, 20),
        this.mats.hat
      );
      hatBody.position.set(0, 1.62, -0.02);
      hatBody.castShadow = true;
      this.headPivot.add(hatBody);

      // Puffy crown lobes
      const puffCount = 7;
      for (let i = 0; i < puffCount; i++) {
        const ang = (i / puffCount) * Math.PI * 2;
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 12, 10),
          this.mats.hat
        );
        puff.position.set(Math.cos(ang) * 0.36, 1.98, Math.sin(ang) * 0.34 - 0.02);
        puff.castShadow = true;
        this.headPivot.add(puff);
      }
      const centerPuff = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 14, 12),
        this.mats.hat
      );
      centerPuff.scale.set(1.1, 0.85, 1.0);
      centerPuff.position.set(0, 2.1, -0.02);
      this.headPivot.add(centerPuff);
    }

    _buildKnife() {
      const knife = new THREE.Group();

      // Dark wooden handle (pointing along -Y relative to grip, blade along +Z/+Y)
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.064, 0.52, 12),
        this.mats.handle
      );
      handle.position.set(0, -0.06, -0.02);
      handle.castShadow = true;
      knife.add(handle);

      // Brass bolster ferrule
      const bolster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.06, 0.09, 12),
        this.mats.brass
      );
      bolster.position.set(0, 0.22, -0.02);
      knife.add(bolster);

      // Gleaming wide sushi knife blade extending forward/up along +Y (for super clear reading!)
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.04, 0);
      bladeShape.lineTo(0.16, 0);
      bladeShape.lineTo(0.15, 1.55);
      bladeShape.lineTo(0.05, 1.95); // sharp chef tip
      bladeShape.lineTo(-0.04, 1.72);
      bladeShape.closePath();

      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2
      });
      bladeGeo.translate(0, 0, -0.013);

      const bladeMesh = new THREE.Mesh(bladeGeo, this.mats.blade);
      bladeMesh.position.set(0, 0.26, 0.0);
      bladeMesh.rotation.y = Math.PI / 2;
      bladeMesh.castShadow = true;
      knife.add(bladeMesh);

      // Razor bright highlight strip along the cutting edge
      const edgeStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 1.78, 0.032),
        this.mats.bladeEdge
      );
      edgeStrip.position.set(0, 1.16, -0.155);
      knife.add(edgeStrip);

      // Glint star sprite near blade tip for high-visibility telegraphs
      const glintMat = new THREE.SpriteMaterial({
        map: this.glintTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const glint = new THREE.Sprite(glintMat);
      glint.position.set(0, 1.92, -0.06);
      glint.scale.set(0.85, 0.85, 1);
      knife.add(glint);

      return { group: knife, glint: glint, glintMat: glintMat };
    }

    _buildArmsAndKnives() {
      // Note: Chef faces +Z, so character's RIGHT side is -X in world space, LEFT side is +X.
      // --- RIGHT ARM (Primary Knife, world -X side) ---
      this.rShoulderPivot = new THREE.Group();
      this.rShoulderPivot.position.set(-1.08, 1.62, 0.05);
      this.torsoPivot.add(this.rShoulderPivot);

      const rShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), this.mats.coat);
      rShoulderCap.castShadow = true;
      this.rShoulderPivot.add(rShoulderCap);

      const rUpperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.19, 0.78, 12),
        this.mats.coat
      );
      rUpperArm.position.y = -0.38;
      rUpperArm.castShadow = true;
      this.rShoulderPivot.add(rUpperArm);

      this.rElbowPivot = new THREE.Group();
      this.rElbowPivot.position.set(0, -0.78, 0);
      this.rShoulderPivot.add(this.rElbowPivot);

      const rForearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.15, 0.68, 12),
        this.mats.coat
      );
      rForearm.position.y = -0.32;
      rForearm.castShadow = true;
      this.rElbowPivot.add(rForearm);

      const rCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.16, 0.12, 12),
        this.mats.coatTrim
      );
      rCuff.position.y = -0.62;
      this.rElbowPivot.add(rCuff);

      this.rWristPivot = new THREE.Group();
      this.rWristPivot.position.set(0, -0.72, 0.02);
      this.rElbowPivot.add(this.rWristPivot);

      const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.mats.skin);
      rHand.castShadow = true;
      this.rWristPivot.add(rHand);

      this.rightKnifeObj = this._buildKnife();
      this.rightKnifeObj.group.position.set(0, 0.02, 0.12);
      this.rightKnifeObj.group.rotation.x = 0.65;
      this.rWristPivot.add(this.rightKnifeObj.group);

      // --- LEFT ARM (Secondary Knife for Dual Wield, world +X side) ---
      this.lShoulderPivot = new THREE.Group();
      this.lShoulderPivot.position.set(1.08, 1.62, 0.05);
      this.torsoPivot.add(this.lShoulderPivot);

      const lShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), this.mats.coat);
      lShoulderCap.castShadow = true;
      this.lShoulderPivot.add(lShoulderCap);

      const lUpperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.19, 0.78, 12),
        this.mats.coat
      );
      lUpperArm.position.y = -0.38;
      lUpperArm.castShadow = true;
      this.lShoulderPivot.add(lUpperArm);

      this.lElbowPivot = new THREE.Group();
      this.lElbowPivot.position.set(0, -0.78, 0);
      this.lShoulderPivot.add(this.lElbowPivot);

      const lForearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.15, 0.68, 12),
        this.mats.coat
      );
      lForearm.position.y = -0.32;
      lForearm.castShadow = true;
      this.lElbowPivot.add(lForearm);

      const lCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.16, 0.12, 12),
        this.mats.coatTrim
      );
      lCuff.position.y = -0.62;
      this.lElbowPivot.add(lCuff);

      this.lWristPivot = new THREE.Group();
      this.lWristPivot.position.set(0, -0.72, 0.02);
      this.lElbowPivot.add(this.lWristPivot);

      const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.mats.skin);
      lHand.castShadow = true;
      this.lWristPivot.add(lHand);

      this.leftKnifeObj = this._buildKnife();
      this.leftKnifeObj.group.position.set(0, 0.02, 0.12);
      this.leftKnifeObj.group.rotation.x = 0.65;
      this.leftKnifeObj.group.visible = false;
      this.leftKnifeObj.group.scale.set(0.001, 0.001, 0.001);
      this.lWristPivot.add(this.leftKnifeObj.group);
    }

    _setIdleTargets() {
      this.targets.torsoY = 0;
      this.targets.torsoX = 0.04;
      this.targets.torsoZ = 0;
      this.targets.headX = 0.08;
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

    reset() {
      this.dualWield = false;
      this.stormMode = false;
      this.defeated = false;
      this.poseState = 'idle';
      this.poseTimer = 0;
      this.leftKnifeScale = 0.001;
      this.leftKnifeObj.group.visible = false;
      this.leftKnifeObj.group.scale.set(0.001, 0.001, 0.001);
      this.rightGlintIntensity = 0;
      this.leftGlintIntensity = 0;
      this.mats.eyeWhite.emissive.setHex(0x000000);
      this.mats.eyeWhite.emissiveIntensity = 0;
      this.mats.pupil.emissive.setHex(0x000000);
      this.mats.pupil.emissiveIntensity = 0;
      this.mats.eyeGlow.opacity = 0;
      this.mats.stormAura.opacity = 0;
      this.root.position.set(0, this.baseY, this.baseZ);
      this.root.rotation.set(0, 0, 0);
      this._setIdleTargets();
      this.current = Object.assign({}, this.targets);
    }

    setDualWield(enabled) {
      const next = Boolean(enabled);
      if (next && !this.dualWield) {
        this.leftKnifeObj.group.visible = true;
        this.leftGlintIntensity = 1.0;
        // Brief flourishing draw pose
        this.targets.lShoulderX = -1.6;
        this.targets.lShoulderZ = 0.72;
        this.targets.lElbowX = -0.45;
        this.poseTimer = 0.45;
        this.poseState = 'telegraph';
      }
      this.dualWield = next;
      if (!next) {
        this.leftKnifeScale = 0.001;
        this.leftKnifeObj.group.visible = false;
      }
    }

    telegraphPose(attackType, targetX, angle, isSecondKnife) {
      if (this.defeated) return;
      const tx = typeof targetX === 'number' ? Math.max(-2.6, Math.min(2.6, targetX)) : 0;
      const ang = typeof angle === 'number' ? angle : 0;
      const useLeft = Boolean(isSecondKnife) && this.dualWield;

      this.poseState = 'telegraph';
      this.poseTimer = 0.9;
      this.activeSide = useLeft ? 'left' : 'right';

      // Subtle lean toward targetX so player reads lane even for invisible slashes
      this.targets.rootX = tx * 0.28;
      this.targets.rootZ = this.baseZ - 0.15;
      this.targets.torsoY = tx * 0.14;
      this.targets.torsoX = -0.1;
      this.targets.torsoZ = Math.max(-0.18, Math.min(0.18, ang * 0.22));
      this.targets.headY = tx * 0.11;
      this.targets.headX = 0.1;
      this.targets.browAngle = attackType === 'invisible' ? 0.44 : 0.34;

      if (attackType === 'xcross' || attackType === 'dual' || attackType === 'dice_grid') {
        // Dramatic raised pose on active knife(s)
        this.targets.rShoulderX = -2.42;
        this.targets.rShoulderY = 0.35;
        this.targets.rShoulderZ = -0.68;
        this.targets.rElbowX = -0.22;
        this.targets.rWristZ = ang * 0.65 - 0.25;
        this.targets.rWristX = -0.25;
        this.rightGlintIntensity = 1.0;

        if (this.dualWield) {
          this.targets.lShoulderX = -2.42;
          this.targets.lShoulderY = -0.35;
          this.targets.lShoulderZ = 0.68;
          this.targets.lElbowX = -0.22;
          this.targets.lWristZ = -ang * 0.65 + 0.25;
          this.targets.lWristX = -0.25;
          this.leftGlintIntensity = 1.0;
        }
        return;
      }

      if (useLeft) {
        // Raise left knife high and angle clearly toward targetX & slash angle
        this.targets.lShoulderX = -2.48;
        this.targets.lShoulderY = -0.25 - tx * 0.08;
        this.targets.lShoulderZ = 0.58 - ang * 0.38;
        this.targets.lElbowX = -0.18;
        this.targets.lWristZ = -ang * 0.72;
        this.targets.lWristX = -0.28;
        this.leftGlintIntensity = attackType === 'invisible' ? 1.35 : 1.0;
      } else {
        // Raise right knife high and angle clearly toward targetX & slash angle
        this.targets.rShoulderX = -2.48;
        this.targets.rShoulderY = 0.25 - tx * 0.08;
        this.targets.rShoulderZ = -0.58 - ang * 0.38;
        this.targets.rElbowX = -0.18;
        this.targets.rWristZ = -ang * 0.72;
        this.targets.rWristX = -0.28;
        this.rightGlintIntensity = attackType === 'invisible' ? 1.35 : 1.0;
      }
    }

    strikePose(attackType, side) {
      if (this.defeated) return;
      this.poseState = 'strike';
      this.poseTimer = 0.32;

      const strikeBoth = side === 'both' || attackType === 'xcross' || attackType === 'dual';
      const strikeLeft = side === 'left' && this.dualWield;

      this.targets.torsoX = 0.24;
      this.targets.rootZ = this.baseZ + 0.38;
      this.targets.browAngle = 0.42;

      if (strikeBoth || !strikeLeft) {
        this.targets.rShoulderX = -0.78;
        this.targets.rShoulderY = -0.35;
        this.targets.rShoulderZ = 0.38;
        this.targets.rElbowX = -0.15;
        this.targets.rWristX = 0.65;
        this.targets.rWristZ = 0.35;
        this.rightGlintIntensity = 0.6;
        if (!strikeBoth) this.targets.torsoY = 0.28;
      }

      if ((strikeBoth && this.dualWield) || strikeLeft) {
        this.targets.lShoulderX = -0.78;
        this.targets.lShoulderY = 0.35;
        this.targets.lShoulderZ = -0.38;
        this.targets.lElbowX = -0.15;
        this.targets.lWristX = 0.65;
        this.targets.lWristZ = -0.35;
        this.leftGlintIntensity = 0.6;
        if (!strikeBoth) this.targets.torsoY = -0.28;
      }
    }

    setStormMode(active) {
      this.stormMode = Boolean(active);
      if (this.stormMode) {
        this.mats.eyeWhite.emissive.setHex(0xff3b30);
        this.mats.eyeWhite.emissiveIntensity = 1.6;
        this.mats.pupil.emissive.setHex(0xffffff);
        this.mats.pupil.emissiveIntensity = 2.0;
        this.mats.blade.emissive.setHex(0x991b1b);
        this.mats.blade.emissiveIntensity = 0.38;
      } else {
        this.mats.eyeWhite.emissive.setHex(0x000000);
        this.mats.eyeWhite.emissiveIntensity = 0;
        this.mats.pupil.emissive.setHex(0x000000);
        this.mats.pupil.emissiveIntensity = 0;
        this.mats.blade.emissive.setHex(0x1e293b);
        this.mats.blade.emissiveIntensity = 0.1;
      }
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
        this.targets.headZ = -0.25;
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

      // Return to idle pose when telegraph/strike timer ends
      if (!this.defeated && this.poseTimer > 0) {
        this.poseTimer -= effDt;
        if (this.poseTimer <= 0) {
          this.poseState = 'idle';
          this._setIdleTargets();
        }
      }

      // Lerp speed depends on pose state (snappy on strike, smooth on telegraph/idle)
      const lerpRate = this.poseState === 'strike' ? 20.0 : (this.poseState === 'telegraph' ? 11.0 : 5.5);
      const k = Math.min(1, effDt * lerpRate);

      for (const key in this.targets) {
        this.current[key] += (this.targets[key] - this.current[key]) * k;
      }

      // Subtle breathing bob & idle sway
      const breatheSpeed = this.stormMode ? 4.4 : 2.1;
      const breatheAmt = this.defeated ? 0.02 : (this.stormMode ? 0.065 : 0.042);
      const bob = Math.sin(this.elapsed * breatheSpeed) * breatheAmt;
      const dizzySway = this.defeated ? Math.sin(this.elapsed * 2.4) * 0.08 : 0;

      this.root.position.set(this.current.rootX, this.baseY + bob, this.current.rootZ);

      this.torsoPivot.rotation.set(
        this.current.torsoX,
        this.current.torsoY,
        this.current.torsoZ + dizzySway
      );

      this.headPivot.rotation.set(
        this.current.headX + (this.poseState === 'idle' ? Math.sin(this.elapsed * 1.4) * 0.03 : 0),
        this.current.headY,
        this.current.headZ + dizzySway * 1.2
      );

      // Eyebrow angles
      this.leftBrow.rotation.z = -this.current.browAngle;
      this.rightBrow.rotation.z = this.current.browAngle;

      // Apply right arm pose
      this.rShoulderPivot.rotation.set(
        this.current.rShoulderX,
        this.current.rShoulderY,
        this.current.rShoulderZ
      );
      this.rElbowPivot.rotation.x = this.current.rElbowX;
      this.rWristPivot.rotation.set(this.current.rWristX, 0, this.current.rWristZ);

      // Apply left arm pose
      this.lShoulderPivot.rotation.set(
        this.current.lShoulderX,
        this.current.lShoulderY,
        this.current.lShoulderZ
      );
      this.lElbowPivot.rotation.x = this.current.lElbowX;
      this.lWristPivot.rotation.set(this.current.lWristX, 0, this.current.lWristZ);

      // Dual-wield left knife draw pop-in animation
      if (this.dualWield) {
        this.leftKnifeScale += (1.0 - this.leftKnifeScale) * Math.min(1, safeDt * 12.0);
        this.leftKnifeObj.group.scale.set(this.leftKnifeScale, this.leftKnifeScale, this.leftKnifeScale);
      }

      // Blade glint decay & pulsing during telegraph
      const glintDecay = this.poseState === 'telegraph' ? 0.55 : 2.8;
      this.rightGlintIntensity = Math.max(0, this.rightGlintIntensity - safeDt * glintDecay);
      this.leftGlintIntensity = Math.max(0, this.leftGlintIntensity - safeDt * glintDecay);

      const glintPulse = 0.8 + Math.sin(this.elapsed * 22) * 0.25;
      this.rightKnifeObj.glintMat.opacity = Math.min(1, this.rightGlintIntensity * glintPulse);
      const rgScale = 0.5 + this.rightGlintIntensity * 0.9;
      this.rightKnifeObj.glint.scale.set(rgScale, rgScale, 1);

      this.leftKnifeObj.glintMat.opacity = Math.min(1, this.leftGlintIntensity * glintPulse);
      const lgScale = 0.5 + this.leftGlintIntensity * 0.9;
      this.leftKnifeObj.glint.scale.set(lgScale, lgScale, 1);

      // Storm mode pulsing eye glow & shoulder aura
      if (this.stormMode && !this.defeated) {
        const sp = 0.6 + Math.sin(this.elapsed * 9.5) * 0.4;
        this.mats.eyeGlow.opacity = 0.52 + sp * 0.36;
        const gs = 0.9 + sp * 0.38;
        this.leftEyeGlow.scale.set(gs, gs, gs);
        this.rightEyeGlow.scale.set(gs, gs, gs);

        this.mats.stormAura.opacity = 0.18 + sp * 0.18;
        const as = 0.96 + sp * 0.1;
        this.stormAuraMesh.scale.set(as, as, 1);
      } else {
        this.mats.eyeGlow.opacity = Math.max(0, this.mats.eyeGlow.opacity - safeDt * 4);
        this.mats.stormAura.opacity = Math.max(0, this.mats.stormAura.opacity - safeDt * 3);
      }
    }
  }

  window.TofuGame.ChefBoss = ChefBoss;
})();
