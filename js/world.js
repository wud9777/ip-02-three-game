/*
 * 《拾光者 / LUMEN DRIFT》
 * 场景、相机、物体、灯光和视觉反馈。
 * 游戏规则和输入逻辑在 game.js。
 */

(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const CFG = LUMEN.CONFIG;
  const COLORS = CFG.colors;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /* 程序化圆形光晕：不需要外部图片，所有发光效果都从这张贴图来。 */
  function makeGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.22, 'rgba(255,255,255,.72)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,.24)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  /* 远处的“回声之月”：把作业一的日蚀图形带进三维场景。 */
  function makeEclipseTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256, 256);

    // 一圈细刻度
    ctx.strokeStyle = 'rgba(89,191,178,.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 245, 0, TAU);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const angle = (TAU * i) / 72;
      const major = i % 6 === 0;
      ctx.strokeStyle = major ? 'rgba(232,93,74,.72)' : 'rgba(242,228,199,.38)';
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * (major ? 246 : 251), Math.sin(angle) * (major ? 246 : 251));
      ctx.lineTo(Math.cos(angle) * 266, Math.sin(angle) * 266);
      ctx.stroke();
    }

    // 奶油色外盘
    ctx.fillStyle = COLORS.cream;
    ctx.beginPath();
    ctx.arc(0, 0, 214, 0, TAU);
    ctx.fill();

    // 错位的深色内盘
    ctx.fillStyle = COLORS.night;
    ctx.beginPath();
    ctx.arc(28, 22, 194, 0, TAU);
    ctx.fill();

    // 珊瑚色弧线
    ctx.strokeStyle = COLORS.coral;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(0, 0, 207, Math.PI * 0.56, Math.PI * 1.08);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  /* 圆盘顶部纹理：低对比度的同心刻度、放射线和虚线，给脚下一点细节。 */
  function makeArenaTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0c2137';
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.translate(512, 512);

    for (let i = 1; i <= 8; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(242,228,199,.14)' : 'rgba(89,191,178,.16)';
      ctx.lineWidth = i % 3 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, i * 58, 0, TAU);
      ctx.stroke();
    }

    // 边缘的放射刻度
    for (let i = 0; i < 96; i++) {
      const angle = (TAU * i) / 96;
      const major = i % 8 === 0;
      const inner = major ? 470 : 486;
      ctx.strokeStyle = major ? 'rgba(232,93,74,.45)' : 'rgba(242,228,199,.19)';
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * 505, Math.sin(angle) * 505);
      ctx.stroke();
    }

    // 径向细线
    ctx.strokeStyle = 'rgba(89,191,178,.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const angle = (TAU * i) / 24;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 90, Math.sin(angle) * 90);
      ctx.lineTo(Math.cos(angle) * 460, Math.sin(angle) * 460);
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
  }

  /* 中央潮池的发光纹样。 */
  function makePoolTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.translate(256, 256);

    const rings = [
      [38, 'rgba(242,228,199,.9)', 5],
      [76, 'rgba(89,191,178,.7)', 4],
      [118, 'rgba(242,228,199,.35)', 2],
      [160, 'rgba(89,191,178,.42)', 2],
      [202, 'rgba(232,93,74,.34)', 2]
    ];

    for (const [radius, color, width] of rings) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
    }

    for (let i = 0; i < 40; i++) {
      const angle = (TAU * i) / 40;
      const major = i % 5 === 0;
      ctx.strokeStyle = major ? 'rgba(232,93,74,.55)' : 'rgba(242,228,199,.28)';
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 212, Math.sin(angle) * 212);
      ctx.lineTo(Math.cos(angle) * 236, Math.sin(angle) * 236);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(232,93,74,.7)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  class World {
    constructor(container) {
      this.container = container;
      this.config = CFG;
      this.colors = COLORS;
      this.time = 0;

      this.cameraRig = {
        azimuth: CFG.camera.azimuth,
        polar: CFG.camera.polar,
        radius: CFG.camera.radius
      };
      this.cameraGoal = {
        azimuth: CFG.camera.azimuth,
        polar: CFG.camera.polar,
        radius: CFG.camera.radius
      };

      this.fx = [];
      this.skyRings = [];
      this.shards = [];
      this.shadows = [];
      this.moveMarker = null;
      this.shakeTime = 0;
      this.shakeStrength = 0;

      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      this.initRenderer();
      this.initScene();
      this.buildSky();
      this.buildArena();
      this.buildPillars();
      this.buildPlayer();
      this.buildShards();
      this.buildShadows();
      this.buildMoveMarker();

      this.shardLayout = LUMEN.createShardLayout();
      this.shadowLayout = LUMEN.createShadowLayout();
      this.resetEntities();

      this.updateCamera(0, false);
      window.addEventListener('resize', () => this.onResize());
    }

    initRenderer() {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.renderer.maxPixelRatio));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = CFG.renderer.exposure;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.setAttribute('aria-label', '《拾光者》三维游戏画面：点击地面移动，拖拽旋转视角，空格释放脉冲。');
      renderer.domElement.tabIndex = 0;
      this.container.appendChild(renderer.domElement);
      this.renderer = renderer;
    }

    initScene() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(COLORS.night);
      this.scene.fog = new THREE.FogExp2(new THREE.Color(COLORS.night), 0.009);

      this.camera = new THREE.PerspectiveCamera(
        CFG.camera.fov,
        window.innerWidth / window.innerHeight,
        CFG.camera.near,
        CFG.camera.far
      );

      this.glowTexture = makeGlowTexture();
      this.eclipseTexture = makeEclipseTexture();
      this.arenaTexture = makeArenaTexture();
      this.poolTexture = makePoolTexture();
      this.arenaTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

      this.setupLights();
    }

    setupLights() {
      const hemi = new THREE.HemisphereLight(0x9edbd3, 0x07111e, 0.72);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xf7ead4, 1.35);
      key.position.set(-14, 26, 16);
      key.target.position.set(0, 0, 0);
      key.castShadow = true;
      key.shadow.mapSize.set(CFG.renderer.shadowMapSize, CFG.renderer.shadowMapSize);
      key.shadow.camera.left = -24;
      key.shadow.camera.right = 24;
      key.shadow.camera.top = 24;
      key.shadow.camera.bottom = -24;
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 80;
      key.shadow.bias = -0.0007;
      key.shadow.normalBias = 0.025;
      key.shadow.camera.updateProjectionMatrix();
      this.scene.add(key);
      this.scene.add(key.target);
      this.keyLight = key;

      const fill = new THREE.DirectionalLight(0x59bfb2, 0.3);
      fill.position.set(18, 7, -16);
      this.scene.add(fill);

      const centerLight = new THREE.PointLight(0x59bfb2, 0.55, 18, 2);
      centerLight.position.set(0, 2.2, 0);
      this.scene.add(centerLight);
      this.centerLight = centerLight;
    }

    buildSky() {
      // 星野
      const starCount = 1100;
      const positions = new Float32Array(starCount * 3);
      const colors = new Float32Array(starCount * 3);
      const starColors = [
        new THREE.Color(COLORS.cream),
        new THREE.Color(COLORS.cream),
        new THREE.Color(COLORS.teal),
        new THREE.Color(COLORS.coral)
      ];

      for (let i = 0; i < starCount; i++) {
        const radius = 55 + Math.random() * 55;
        const theta = Math.random() * TAU;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
        positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72 + 8;
        positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

        const pick = starColors[Math.floor(Math.random() * starColors.length)];
        colors[i * 3] = pick.r;
        colors[i * 3 + 1] = pick.g;
        colors[i * 3 + 2] = pick.b;
      }

      const starGeometry = new THREE.BufferGeometry();
      starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      starGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const starMaterial = new THREE.PointsMaterial({
        size: 1.2,
        map: this.glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false
      });

      this.stars = new THREE.Points(starGeometry, starMaterial);
      this.scene.add(this.stars);

      // 极淡的星云，给深蓝背景一点色彩起伏
      const nebulaSpecs = [
        { x: -50, y: 24, z: -72, scale: 78, color: COLORS.teal, opacity: 0.11 },
        { x: 52, y: 8, z: -68, scale: 88, color: COLORS.coral, opacity: 0.07 },
        { x: 8, y: -26, z: -58, scale: 66, color: COLORS.deep, opacity: 0.2 }
      ];

      for (const spec of nebulaSpecs) {
        const material = new THREE.SpriteMaterial({
          map: this.glowTexture,
          color: new THREE.Color(spec.color),
          transparent: true,
          opacity: spec.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.set(spec.x, spec.y, spec.z);
        sprite.scale.setScalar(spec.scale);
        this.scene.add(sprite);
      }

      // 远处的回声之月
      const moonMaterial = new THREE.SpriteMaterial({
        map: this.eclipseTexture,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        fog: false
      });
      const moon = new THREE.Sprite(moonMaterial);
      moon.position.set(-50, -10, -60);
      moon.scale.set(18, 18, 1);
      this.scene.add(moon);
      this.moon = moon;

      // 高空的大回环
      const orbitalMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.teal),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });

      const orbitalGeo = new THREE.TorusGeometry(34, 0.075, 6, 160);
      const orbital = new THREE.Mesh(orbitalGeo, orbitalMaterial);
      orbital.position.y = 15;
      orbital.rotation.x = 1.12;
      orbital.rotation.z = 0.26;
      this.scene.add(orbital);
      this.skyRings.push(orbital);

      const lowRingMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.teal),
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      const lowRing = new THREE.Mesh(new THREE.TorusGeometry(23.2, 0.065, 6, 140), lowRingMaterial);
      lowRing.rotation.x = Math.PI / 2;
      lowRing.position.y = 1.15;
      this.scene.add(lowRing);
      this.skyRings.push(lowRing);

      const highRingMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.cream),
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      const highRing = new THREE.Mesh(new THREE.TorusGeometry(29, 0.045, 6, 150), highRingMaterial);
      highRing.rotation.x = 0.75;
      highRing.rotation.z = 1.1;
      highRing.position.y = 20;
      this.scene.add(highRing);
      this.skyRings.push(highRing);
    }

    buildArena() {
      const radius = CFG.arena.radius;

      const topMaterial = new THREE.MeshStandardMaterial({
        map: this.arenaTexture,
        roughness: 0.52,
        metalness: 0.35
      });
      const top = new THREE.Mesh(new THREE.CircleGeometry(radius, 96), topMaterial);
      top.rotation.x = -Math.PI / 2;
      top.position.y = 0.012;
      top.receiveShadow = true;
      this.scene.add(top);

      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.deep),
        roughness: 0.42,
        metalness: 0.48
      });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.07, 1.1, 96), bodyMaterial);
      body.position.y = -0.56;
      this.scene.add(body);

      // 浮岛的深色底面
      const undersideMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.ink),
        roughness: 0.72,
        metalness: 0.24,
        side: THREE.DoubleSide
      });
      const underside = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.07, radius * 0.34, 7, 64, 1, true),
        undersideMaterial
      );
      underside.position.y = -4.6;
      this.scene.add(underside);

      // 圆盘边缘的发光环
      const rimMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.teal),
        emissive: new THREE.Color(COLORS.teal),
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.22
      });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.02, 0.06, 8, 160), rimMaterial);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.07;
      this.scene.add(rim);

      // 大圆盘上的三道细环
      const ringRadii = [9.6, 13.3];
      for (const r of ringRadii) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.018, 4, 128),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(COLORS.teal),
            transparent: true,
            opacity: 0.3,
            depthWrite: false
          })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.034;
        this.scene.add(ring);
      }

      // 中央潮池
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(5.25, 64),
        new THREE.MeshBasicMaterial({
          map: this.poolTexture,
          transparent: true,
          opacity: 0.84,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.045;
      this.scene.add(pool);
      this.pool = pool;

      // 圆盘下方的隐形边界环，帮助镜头感到底座的存在
      const rimShadow = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 1.07, 0.06, 4, 96),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(COLORS.ink),
          transparent: true,
          opacity: 0.55
        })
      );
      rimShadow.rotation.x = Math.PI / 2;
      rimShadow.position.y = -1.12;
      this.scene.add(rimShadow);
    }

    buildPillars() {
      const pillarMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.deep),
        roughness: 0.48,
        metalness: 0.35,
        flatShading: true
      });
      const edgeMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(COLORS.teal),
        transparent: true,
        opacity: 0.46
      });

      const count = 9;
      for (let i = 0; i < count; i++) {
        const angle = (TAU * i) / count + 0.28;
        const radius = 25 + (i % 3) * 3.4;
        const height = 6.4 + (i % 4) * 1.7;
        const topRadius = 0.55 + (i % 2) * 0.25;
        const bottomRadius = 1.35 + (i % 3) * 0.28;

        const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 5 + (i % 2), 1);
        const mesh = new THREE.Mesh(geometry, pillarMaterial);
        mesh.position.y = 0;

        const group = new THREE.Group();
        group.position.set(Math.cos(angle) * radius, height / 2 - 2.1, Math.sin(angle) * radius);
        group.rotation.y = angle * 0.6;
        group.rotation.z = (i % 3 === 0 ? -1 : 1) * 0.09;

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 16), edgeMaterial);
        mesh.add(edges);
        group.add(mesh);

        if (i % 2 === 0) {
          const cap = new THREE.Mesh(
            new THREE.TorusGeometry(topRadius + 0.18, 0.035, 4, 24),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(i % 4 === 0 ? COLORS.coral : COLORS.teal),
              transparent: true,
              opacity: 0.62
            })
          );
          cap.rotation.x = Math.PI / 2;
          cap.position.y = height / 2;
          group.add(cap);
        }

        this.scene.add(group);
      }
    }

    buildPlayer() {
      const group = new THREE.Group();
      group.position.set(CFG.player.startX, CFG.player.baseY, CFG.player.startZ);

      const coreMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.cream),
        emissive: new THREE.Color(COLORS.cream),
        emissiveIntensity: 1.05,
        roughness: 0.25,
        metalness: 0.18
      });

      const core = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 24), coreMaterial);
      core.castShadow = true;
      group.add(core);

      const cage = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.92, 1)),
        new THREE.LineBasicMaterial({
          color: new THREE.Color(COLORS.coral),
          transparent: true,
          opacity: 0.66
        })
      );
      group.add(cage);

      const ringMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.coral),
        emissive: new THREE.Color(COLORS.coral),
        emissiveIntensity: 0.7,
        roughness: 0.24,
        metalness: 0.28
      });
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.032, 6, 64), ringMaterial);
      ringA.rotation.x = Math.PI * 0.5;
      group.add(ringA);

      const ringB = new THREE.Mesh(
        new THREE.TorusGeometry(1.32, 0.018, 5, 72),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(COLORS.teal),
          transparent: true,
          opacity: 0.8
        })
      );
      ringB.rotation.set(Math.PI * 0.38, 0.2, 0.4);
      group.add(ringB);

      const motes = new THREE.Group();
      const moteColors = [COLORS.coral, COLORS.teal, COLORS.cream, COLORS.coral];
      const moteGeometry = new THREE.SphereGeometry(0.095, 12, 10);
      for (let i = 0; i < 4; i++) {
        const mote = new THREE.Mesh(
          moteGeometry,
          new THREE.MeshBasicMaterial({ color: new THREE.Color(moteColors[i]) })
        );
        const angle = (TAU * i) / 4;
        mote.position.set(Math.cos(angle) * 1.52, Math.sin(angle * 2.0) * 0.32, Math.sin(angle) * 1.52);
        motes.add(mote);
      }
      group.add(motes);

      const haloA = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: new THREE.Color(COLORS.cream),
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      haloA.scale.setScalar(3.9);
      group.add(haloA);

      const haloB = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: new THREE.Color(COLORS.coral),
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      haloB.scale.setScalar(2.1);
      group.add(haloB);

      const light = new THREE.PointLight(0xf3e5c9, 1.05, 14, 2);
      light.position.set(0, 0.55, 0);
      group.add(light);

      this.scene.add(group);
      this.player = { group, core, cage, ringA, ringB, motes, haloA, haloB, light };
    }

    buildShards() {
      const crystalGeometry = new THREE.OctahedronGeometry(0.56, 0);
      const crystalMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.cream),
        emissive: new THREE.Color(COLORS.coral),
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.2,
        flatShading: true
      });
      const ringGeometry = new THREE.TorusGeometry(0.94, 0.022, 5, 48);
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.coral),
        transparent: true,
        opacity: 0.76
      });
      const haloMaterialA = new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: new THREE.Color(COLORS.cream),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const haloMaterialB = new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: new THREE.Color(COLORS.coral),
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      const shardLayout = LUMEN.createShardLayout();
      for (let i = 0; i < shardLayout.length; i++) {
        const item = shardLayout[i];
        const group = new THREE.Group();
        group.position.set(item.x, CFG.shards.baseY, item.z);

        const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
        crystal.castShadow = true;
        group.add(crystal);

        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.rotation.x = Math.PI * 0.5;
        group.add(ring);

        const haloA = new THREE.Sprite(haloMaterialA);
        haloA.scale.setScalar(2.4);
        group.add(haloA);

        const haloB = new THREE.Sprite(haloMaterialB);
        haloB.scale.setScalar(3.3);
        group.add(haloB);

        this.scene.add(group);
        this.shards.push({
          group,
          crystal,
          ring,
          haloA,
          haloB,
          phase: item.phase,
          active: true
        });
      }
    }

    buildShadows() {
      const bodyGeometry = new THREE.IcosahedronGeometry(0.95, 0);
      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.ink),
        emissive: new THREE.Color(COLORS.coral),
        emissiveIntensity: 0.1,
        roughness: 0.34,
        metalness: 0.22,
        flatShading: true
      });
      const edgeMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(COLORS.coral),
        transparent: true,
        opacity: 0.78
      });
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.coral),
        transparent: true,
        opacity: 0.58
      });
      const eyeGeometry = new THREE.SphereGeometry(0.16, 16, 12);
      const eyeMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(COLORS.coral),
        emissive: new THREE.Color(COLORS.coral),
        emissiveIntensity: 1.8,
        roughness: 0.2
      });

      const shadowLayout = LUMEN.createShadowLayout();
      for (let i = 0; i < shadowLayout.length; i++) {
        const item = shadowLayout[i];
        const group = new THREE.Group();
        group.position.set(item.x, CFG.shadows.baseY, item.z);

        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.castShadow = true;
        body.scale.set(1.0, 0.88, 1.06);
        group.add(body);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(bodyGeometry, 18), edgeMaterial);
        edges.scale.copy(body.scale);
        group.add(edges);

        const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.032, 5, 48), ringMaterial);
        ringA.rotation.x = Math.PI * 0.5;
        group.add(ringA);

        const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.018, 5, 48), ringMaterial);
        ringB.rotation.set(0.5, 0.2, 0.9);
        group.add(ringB);

        const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
        eye.position.set(0, 0, 1.0);
        group.add(eye);

        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.glowTexture,
          color: new THREE.Color(COLORS.coral),
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        }));
        halo.scale.setScalar(4.0);
        group.add(halo);

        this.scene.add(group);
        this.shadows.push({
          group,
          body,
          edges,
          ringA,
          ringB,
          eye,
          halo,
          phase: item.phase,
          stun: 0,
          knockback: new THREE.Vector3()
        });
      }
    }

    buildMoveMarker() {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(COLORS.cream),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.35, 32), material);
      marker.rotation.x = -Math.PI / 2;
      marker.position.y = 0.058;
      marker.visible = false;
      this.scene.add(marker);
      this.moveMarker = marker;
    }

    /* 重置实体：开始新一局或初始化时调用。 */
    resetEntities() {
      for (const ring of this.fx) {
        this.scene.remove(ring.mesh);
        ring.mesh.material.dispose();
      }
      this.fx.length = 0;

      for (let i = 0; i < this.shards.length; i++) {
        const shard = this.shards[i];
        const item = this.shardLayout[i];
        shard.group.position.set(item.x, CFG.shards.baseY, item.z);
        shard.group.visible = true;
        shard.active = true;
      }

      for (let i = 0; i < this.shadows.length; i++) {
        const shadow = this.shadows[i];
        const item = this.shadowLayout[i];
        shadow.group.position.set(item.x, CFG.shadows.baseY, item.z);
        shadow.stun = 0;
        shadow.knockback.set(0, 0, 0);
        shadow.group.visible = true;
        shadow.group.scale.setScalar(1);
      }

      this.player.group.position.set(CFG.player.startX, CFG.player.baseY, CFG.player.startZ);
      this.player.group.visible = true;
      this.player.core.visible = true;
      this.player.group.scale.setScalar(1);

      if (this.moveMarker) this.moveMarker.visible = false;
    }

    /* 环境动画：呼吸、悬浮、旋转与自转。 */
    updateAmbient(dt) {
      this.time += dt;
      const t = this.time;

      // 光屑
      for (const shard of this.shards) {
        if (!shard.active) continue;
        shard.group.position.y = CFG.shards.baseY + Math.sin(t * CFG.shards.bobSpeed + shard.phase) * CFG.shards.bobAmplitude;
        shard.crystal.rotation.y = t * 1.1 + shard.phase;
        shard.crystal.rotation.x = Math.sin(t * 0.6 + shard.phase) * 0.1;
        shard.ring.rotation.z = t * 0.55 + shard.phase;
        const pulse = 1 + 0.06 * Math.sin(t * 2.2 + shard.phase);
        shard.haloA.scale.setScalar(2.4 * pulse);
        shard.haloB.scale.setScalar(3.3 * (2 - pulse));
      }

      // 潮影
      for (const shadow of this.shadows) {
        shadow.group.position.y = CFG.shadows.baseY + Math.sin(t * 1.6 + shadow.phase) * 0.16;
        shadow.body.rotation.y = t * 0.55 + shadow.phase;
        shadow.edges.rotation.y = t * 0.55 + shadow.phase;
        shadow.ringA.rotation.z = t * 0.8 + shadow.phase;
        shadow.ringB.rotation.y = t * 0.7 + shadow.phase;
        const stunned = shadow.stun > 0;
        const haloScale = stunned ? 4.9 : 4.0;
        shadow.halo.scale.setScalar(haloScale + 0.18 * Math.sin(t * 2.0 + shadow.phase));
      }

      // 玩家光环与卫星
      const player = this.player;
      player.group.position.y = CFG.player.baseY + Math.sin(t * 1.35) * 0.035;
      player.core.rotation.y = t * 0.4;
      player.cage.rotation.y = t * 0.5;
      player.cage.rotation.x = t * 0.22;
      player.ringA.rotation.z = t * 0.7;
      player.ringB.rotation.z = -t * 0.45;
      player.ringB.rotation.x = Math.PI * 0.38 + Math.sin(t * 0.6) * 0.12;
      player.motes.rotation.y = t * 0.9;
      player.haloA.scale.setScalar(3.9 + 0.25 * Math.sin(t * 1.5));
      player.haloB.scale.setScalar(2.1 + 0.15 * Math.sin(t * 1.9));

      // 背景缓慢旋转
      if (this.stars) this.stars.rotation.y += dt * 0.0028;
      for (let i = 0; i < this.skyRings.length; i++) {
        this.skyRings[i].rotation.z += dt * (i === 0 ? 0.012 : i === 1 ? -0.008 : 0.006);
      }
      if (this.pool) this.pool.material.opacity = 0.82 + 0.06 * Math.sin(t * 0.8);
      if (this.centerLight) this.centerLight.intensity = 0.55 + 0.08 * Math.sin(t * 1.2);
      if (this.moveMarker && this.moveMarker.visible) {
        const s = 0.94 + 0.08 * Math.sin(t * 4.5);
        this.moveMarker.scale.setScalar(s);
      }
    }

    /* 相机：围绕圆盘中心的轨道相机。玩家用鼠标拖拽旋转、滚轮缩放。 */
    updateCamera(dt, autoOrbit) {
      const c = CFG.camera;
      if (autoOrbit) {
        this.cameraGoal.azimuth += c.autoOrbitSpeed * dt;
      }

      this.cameraGoal.polar = clamp(this.cameraGoal.polar, c.minPolar, c.maxPolar);
      this.cameraGoal.radius = clamp(this.cameraGoal.radius, c.minRadius, c.maxRadius);

      const smooth = 1 - Math.exp(-c.damping * dt);
      this.cameraRig.azimuth += (this.cameraGoal.azimuth - this.cameraRig.azimuth) * smooth;
      this.cameraRig.polar += (this.cameraGoal.polar - this.cameraRig.polar) * smooth;
      this.cameraRig.radius += (this.cameraGoal.radius - this.cameraRig.radius) * smooth;

      const target = new THREE.Vector3(
        this.player.group.position.x * 0.06,
        c.targetY,
        this.player.group.position.z * 0.06
      );

      const sinPolar = Math.sin(this.cameraRig.polar);
      const radius = this.cameraRig.radius;
      this.camera.position.set(
        target.x + radius * sinPolar * Math.sin(this.cameraRig.azimuth),
        target.y + radius * Math.cos(this.cameraRig.polar),
        target.z + radius * sinPolar * Math.cos(this.cameraRig.azimuth)
      );
      this.camera.lookAt(target);

      if (this.shakeTime > 0) {
        this.shakeTime -= dt;
        const strength = this.shakeStrength * Math.max(0, this.shakeTime / 0.28);
        this.camera.position.x += (Math.random() * 2 - 1) * strength;
        this.camera.position.y += (Math.random() * 2 - 1) * strength * 0.6;
        this.camera.position.z += (Math.random() * 2 - 1) * strength;
      }
    }

    rotateCamera(dx, dy) {
      const c = CFG.camera;
      this.cameraGoal.azimuth -= dx * c.dragAzimuth;
      this.cameraGoal.polar = clamp(this.cameraGoal.polar + dy * c.dragPolar, c.minPolar, c.maxPolar);
    }

    zoomCamera(deltaY) {
      const c = CFG.camera;
      this.cameraGoal.radius = clamp(this.cameraGoal.radius + deltaY * c.wheelStep, c.minRadius, c.maxRadius);
    }

    resetCamera() {
      const c = CFG.camera;
      this.cameraGoal.azimuth = c.azimuth;
      this.cameraGoal.polar = c.polar;
      this.cameraGoal.radius = c.radius;
    }

    cameraForwardRight() {
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      return { forward, right };
    }

    groundPointFromClient(clientX, clientY) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const point = new THREE.Vector3();
      return this.raycaster.ray.intersectPlane(this.groundPlane, point) ? point : null;
    }

    setMoveMarker(position) {
      if (!this.moveMarker) return;
      if (!position) {
        this.moveMarker.visible = false;
        return;
      }
      this.moveMarker.position.set(position.x, 0.058, position.z);
      this.moveMarker.visible = true;
    }

    spawnRing(centerX, centerZ, color, startRadius, endRadius, life, opacity) {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.0, 64, 1),
        material
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(centerX, 0.075, centerZ);
      mesh.scale.setScalar(startRadius);
      this.scene.add(mesh);
      this.fx.push({
        mesh,
        startRadius,
        endRadius,
        life,
        opacity,
        age: 0
      });
    }

    spawnPulse(center) {
      // 两道同心的回波：外侧奶油色，内侧珊瑚色
      this.spawnRing(center.x, center.z, COLORS.cream, 0.8, CFG.pulse.ringEndRadius, CFG.pulse.ringLife, 0.82);
      this.spawnRing(center.x, center.z, COLORS.coral, 0.4, CFG.pulse.ringEndRadius * 0.76, CFG.pulse.ringLife * 0.82, 0.78);
    }

    spawnCollect(center) {
      this.spawnRing(center.x, center.z, COLORS.cream, 0.3, 2.7, 0.46, 0.88);
      this.spawnRing(center.x, center.z, COLORS.coral, 0.2, 1.8, 0.34, 0.68);
    }

    updateFx(dt) {
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const ring = this.fx[i];
        ring.age += dt;
        const progress = Math.min(1, ring.age / ring.life);
        const eased = 1 - Math.pow(1 - progress, 2);
        ring.mesh.scale.setScalar(ring.startRadius + (ring.endRadius - ring.startRadius) * eased);
        ring.mesh.material.opacity = ring.opacity * Math.pow(1 - progress, 1.4);

        if (progress >= 1) {
          this.scene.remove(ring.mesh);
          ring.mesh.material.dispose();
          this.fx.splice(i, 1);
        }
      }
    }

    shake(amount) {
      this.shakeStrength = Math.max(this.shakeStrength, amount);
      this.shakeTime = 0.28;
    }

    onResize() {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.renderer.maxPixelRatio));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
      this.renderer.render(this.scene, this.camera);
    }
  }

  LUMEN.World = World;
})();
