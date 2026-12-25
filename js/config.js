/*
 * 《拾光者 / LUMEN DRIFT》
 * 作业二 · Three.js 3D 游戏
 * 董杰 · 25610706130021
 *
 * 所有数值参数集中在此文件顶部，方便试玩后调整难度。
 */

window.LUMEN = window.LUMEN || {};

LUMEN.CONFIG = {
  colors: {
    night: '#081326',
    deep: '#17324f',
    teal: '#59bfb2',
    cream: '#f2e4c7',
    coral: '#e85d4a',
    ink: '#01040a'
  },

  arena: {
    radius: 17.0,
    playerLimit: 15.9,
    shadowLimit: 16.6
  },

  player: {
    startX: 0,
    startZ: 0,
    baseY: 1.12,
    speed: 8.8,
    startGrace: 0.9
  },

  shards: {
    count: 12,
    baseY: 1.92,
    bobAmplitude: 0.16,
    bobSpeed: 1.8,
    radiusMin: 5.2,
    radiusStep: 1.75,
    radialRings: 6,
    startAngle: 0.55,
    goldenAngle: 2.399963229728653,
    collectRadius: 1.85,
    scorePerShard: 100
  },

  shadows: {
    count: 4,
    baseY: 1.5,
    spawnRadius: 14.6,
    startAngle: 0.25,
    speedBase: 2.65,
    speedPerShard: 0.13,
    maxSpeed: 5.0,
    hitRadius: 1.62,
    stunTime: 1.8,
    knockback: 7.6,
    knockbackDamping: 4.5
  },

  pulse: {
    cooldown: 1.55,
    radius: 10.5,
    ringEndRadius: 10.5,
    ringLife: 0.6
  },

  timer: {
    limit: 75
  },

  hearts: {
    max: 3,
    invulnerableTime: 1.6,
    timeBonusPerSecond: 10
  },

  camera: {
    fov: 44,
    near: 0.1,
    far: 220,
    targetY: 1.15,
    radius: 37.5,
    minRadius: 16.5,
    maxRadius: 44,
    polar: 1.0,
    minPolar: 0.5,
    maxPolar: 1.38,
    azimuth: 0.72,
    dragAzimuth: 0.006,
    dragPolar: 0.0038,
    wheelStep: 0.025,
    damping: 8.5,
    autoOrbitSpeed: 0.11
  },

  renderer: {
    maxPixelRatio: 1.8,
    shadowMapSize: 1024,
    exposure: 1.2
  },

  /* 开发时可改为 true，在 HUD 里查看实时 FPS；交付界面保持干净。 */
  fps: {
    show: false
  }
};

/* 十二枚光屑在圆盘上的位置：黄金角散布，半径分层。 */
LUMEN.createShardLayout = function () {
  const { count, goldenAngle, startAngle, radiusMin, radiusStep, radialRings } = LUMEN.CONFIG.shards;
  const layout = [];

  for (let i = 0; i < count; i++) {
    const angle = startAngle + i * goldenAngle;
    const radius = radiusMin + (i % radialRings) * radiusStep;
    layout.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      phase: i * 0.73
    });
  }

  return layout;
};

/* 四道潮影的初始位置：均匀分布在圆盘边缘。 */
LUMEN.createShadowLayout = function () {
  const { count, startAngle, spawnRadius } = LUMEN.CONFIG.shadows;
  const layout = [];

  for (let i = 0; i < count; i++) {
    const angle = startAngle + (Math.PI * 2 * i) / count;
    layout.push({
      x: Math.cos(angle) * spawnRadius,
      z: Math.sin(angle) * spawnRadius,
      phase: i * 1.3
    });
  }

  return layout;
};
