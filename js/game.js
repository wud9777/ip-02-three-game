/*
 * 《拾光者 / LUMEN DRIFT》
 * 游戏规则、输入、HUD 与状态机。
 *
 * 三种输入方式都能独立完成一局：
 *   1. 键盘：WASD / 方向键移动，空格脉冲，Enter 开始，R 重开。
 *   2. 鼠标：点击地面移动，点击脉冲按钮，拖拽旋转视角，滚轮缩放。
 *   3. 触屏：点按地面移动，按钮脉冲，拖动旋转视角。
 */

(function () {
  'use strict';

  const CFG = LUMEN.CONFIG;
  const COLOR = CFG.colors;
  const MOVEMENT_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
  ]);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const remainder = total % 60;
    return String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0');
  }

  function formatScore(value) {
    return Math.round(value).toLocaleString('en-US');
  }

  class Game {
    constructor(world) {
      this.world = world;
      this.state = 'ready';
      this.keys = new Set();
      this.timeRemaining = CFG.timer.limit;
      this.collected = 0;
      this.hearts = CFG.hearts.max;
      this.score = 0;
      this.finalScore = 0;
      this.pulseCooldown = 0;
      this.invulnerable = 0;
      this.elapsed = 0;
      this.moveTarget = null;
      this.playerVelocity = new THREE.Vector3();
      this.fps = { value: 60, acc: 0, frames: 0, lastShown: '' };
      this.lastTimestamp = performance.now();
      this.pointer = {
        id: null,
        down: false,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        moved: false
      };

      this.cacheDom();
      this.bindUi();
      this.bindKeyboard();
      this.bindPointer();
      this.resetRound();
      this.setState('ready');
      this.updateHud();
      this.updatePulseUi();

      this.animate = this.animate.bind(this);
      requestAnimationFrame(this.animate);
    }

    cacheDom() {
      this.dom = {
        stage: document.getElementById('stage'),
        startScreen: document.getElementById('startScreen'),
        endScreen: document.getElementById('endScreen'),
        startBtn: document.getElementById('startBtn'),
        againBtn: document.getElementById('againBtn'),
        shardValue: document.getElementById('shardValue'),
        timerValue: document.getElementById('timerValue'),
        scoreValue: document.getElementById('scoreValue'),
        hearts: document.getElementById('hearts'),
        pulseBtn: document.getElementById('pulseBtn'),
        pulseFill: document.getElementById('pulseFill'),
        pulseLabel: document.getElementById('pulseLabel'),
        fpsValue: document.getElementById('fpsValue'),
        flash: document.getElementById('flash'),
        endEyebrow: document.getElementById('endEyebrow'),
        endTitle: document.getElementById('endTitle'),
        endText: document.getElementById('endText'),
        endScore: document.getElementById('endScore'),
        endDetail: document.getElementById('endDetail')
      };

      this.cachedHud = {
        shards: '',
        timer: '',
        score: '',
        hearts: -1
      };
    }

    bindUi() {
      this.dom.startBtn.addEventListener('click', () => this.startGame());
      this.dom.againBtn.addEventListener('click', () => this.startGame());
      this.dom.pulseBtn.addEventListener('click', () => {
        if (this.state === 'playing') this.pulse();
      });

      if (this.dom.heartSpans && this.dom.heartSpans.length) {
        for (const span of this.dom.heartSpans) {
          span.textContent = '♥';
        }
      }
    }

    bindKeyboard() {
      window.addEventListener('keydown', (event) => {
        if (MOVEMENT_KEYS.has(event.code)) {
          event.preventDefault();
          if (this.state === 'playing') {
            this.keys.add(event.code);
            this.cancelMoveTarget();
          }
          return;
        }

        if (event.code === 'Space') {
          event.preventDefault();
          if (event.repeat) return;
          if (this.state === 'playing') {
            this.pulse();
          } else {
            this.startGame();
          }
          return;
        }

        if (event.code === 'Enter') {
          event.preventDefault();
          if (event.repeat) return;
          if (this.state !== 'playing') this.startGame();
          return;
        }

        if (event.code === 'KeyR') {
          event.preventDefault();
          if (!event.repeat && this.state !== 'ready') this.startGame();
        }
      });

      window.addEventListener('keyup', (event) => {
        this.keys.delete(event.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.endPointer();
      });
    }

    bindPointer() {
      const canvas = this.world.renderer.domElement;

      canvas.addEventListener('pointerdown', (event) => {
        if (this.state !== 'playing') return;
        if (event.pointerType !== 'touch' && event.button !== 0) return;
        if (this.pointer.id !== null) return;

        event.preventDefault();
        canvas.focus({ preventScroll: true });
        this.pointer.id = event.pointerId;
        this.pointer.down = true;
        this.pointer.startX = event.clientX;
        this.pointer.startY = event.clientY;
        this.pointer.lastX = event.clientX;
        this.pointer.lastY = event.clientY;
        this.pointer.moved = false;

        try {
          canvas.setPointerCapture(event.pointerId);
        } catch (error) {
          // 某些浏览器/未信任事件不支持 pointer capture，不影响输入
        }
      });

      canvas.addEventListener('pointermove', (event) => {
        if (!this.pointer.down || event.pointerId !== this.pointer.id) return;
        const dx = event.clientX - this.pointer.lastX;
        const dy = event.clientY - this.pointer.lastY;
        this.pointer.lastX = event.clientX;
        this.pointer.lastY = event.clientY;

        if (Math.hypot(event.clientX - this.pointer.startX, event.clientY - this.pointer.startY) > 5) {
          this.pointer.moved = true;
        }

        if (this.pointer.moved && this.state === 'playing') {
          this.world.rotateCamera(dx, dy);
        }
      });

      const finish = (event) => {
        if (!this.pointer.down || event.pointerId !== this.pointer.id) return;

        if (!this.pointer.moved && this.state === 'playing') {
          const point = this.world.groundPointFromClient(event.clientX, event.clientY);
          if (point) this.setMoveTarget(point);
        }

        this.endPointer();
      };

      canvas.addEventListener('pointerup', finish);
      canvas.addEventListener('pointercancel', () => this.endPointer());

      canvas.addEventListener('wheel', (event) => {
        if (this.state !== 'playing') return;
        event.preventDefault();
        this.world.zoomCamera(event.deltaY);
      }, { passive: false });
    }

    endPointer() {
      if (this.pointer.id !== null) {
        try {
          this.world.renderer.domElement.releasePointerCapture(this.pointer.id);
        } catch (error) {
          // 没有捕获时忽略
        }
      }
      this.pointer.id = null;
      this.pointer.down = false;
      this.pointer.moved = false;
    }

    resetRound() {
      this.timeRemaining = CFG.timer.limit;
      this.collected = 0;
      this.hearts = CFG.hearts.max;
      this.score = 0;
      this.finalScore = 0;
      this.pulseCooldown = 0;
      this.invulnerable = 0;
      this.elapsed = 0;
      this.moveTarget = null;
      this.playerVelocity.set(0, 0, 0);
      this.keys.clear();
      this.endPointer();

      this.world.resetEntities();
      this.world.player.core.visible = true;
      this.updateHud();
      this.updatePulseUi();
    }

    startGame() {
      this.resetRound();
      this.invulnerable = CFG.player.startGrace;
      this.world.resetCamera();
      this.setState('playing');
      this.dom.startBtn.blur();
      this.dom.againBtn.blur();
    }

    setState(next) {
      this.state = next;
      document.body.dataset.state = next;

      const showStart = next === 'ready';
      const showEnd = next === 'won' || next === 'lost';

      this.dom.startScreen.classList.toggle('is-hidden', !showStart);
      this.dom.startScreen.setAttribute('aria-hidden', String(!showStart));
      this.dom.endScreen.classList.toggle('is-hidden', !showEnd);
      this.dom.endScreen.setAttribute('aria-hidden', String(!showEnd));

      this.dom.pulseBtn.disabled = next !== 'playing';
    }

    finishRound(nextState, reason) {
      if (this.state !== 'playing') return;

      this.state = nextState;
      this.playerVelocity.set(0, 0, 0);
      this.cancelMoveTarget();
      this.keys.clear();
      this.world.player.core.visible = true;

      if (nextState === 'won') {
        this.finalScore = this.score + Math.floor(this.timeRemaining) * CFG.hearts.timeBonusPerSecond;
      } else {
        this.finalScore = this.score;
      }

      this.fillEndScreen(nextState, reason);
      this.setState(nextState);

      if (nextState === 'won') {
        this.world.spawnPulse(this.world.player.group.position);
      }
    }

    fillEndScreen(nextState, reason) {
      if (nextState === 'won') {
        this.dom.endEyebrow.textContent = 'TIDE RECLAIMED / 潮汐已归';
        this.dom.endTitle.textContent = '拾光完成';
        this.dom.endText.textContent = '十二枚光屑回到潮池。余下的潮声，替你数着时间。';
      } else if (reason === 'time') {
        this.dom.endEyebrow.textContent = 'THE TIDE IS GONE / 潮水退去';
        this.dom.endTitle.textContent = '光仍未归';
        this.dom.endText.textContent = '潮汐退去了，仍有一些光屑留在暗处。下一次，把它们带回来。';
      } else {
        this.dom.endEyebrow.textContent = 'SHADOWS CLOSED IN / 暗潮合围';
        this.dom.endTitle.textContent = '心音熄灭';
        this.dom.endText.textContent = '潮影吞没了最后一束心跳。用脉冲推开它们，或者试着绕开。';
      }

      this.dom.endScore.textContent = formatScore(this.finalScore);
      this.dom.endDetail.textContent =
        '光屑 ' + this.collected + ' / ' + CFG.shards.count +
        ' · 余时 ' + Math.max(0, this.timeRemaining).toFixed(1) + 's' +
        ' · 心音 ' + Math.max(0, this.hearts) + ' / ' + CFG.hearts.max;

    }

    pulse() {
      if (this.state !== 'playing' || this.pulseCooldown > 0) return;

      this.pulseCooldown = CFG.pulse.cooldown;
      const player = this.world.player.group.position;
      const pushed = [];

      for (const shadow of this.world.shadows) {
        const dx = shadow.group.position.x - player.x;
        const dz = shadow.group.position.z - player.z;
        const distance = Math.hypot(dx, dz);

        if (distance < CFG.pulse.radius && distance > 0.001) {
          shadow.stun = CFG.shadows.stunTime;
          shadow.knockback.set(dx / distance, 0, dz / distance).multiplyScalar(CFG.shadows.knockback);
          pushed.push(shadow);
        }
      }

      this.world.spawnPulse(player);
      this.world.shake(0.075);

      // 有潮影被震开时，给一点隐藏的反馈：核心短暂变亮。这里通过一点轻微后坐力完成。
      if (pushed.length > 0) {
        this.playerVelocity.x -= this.playerVelocity.x * 0.2;
        this.playerVelocity.z -= this.playerVelocity.z * 0.2;
      }

      this.updatePulseUi();
    }

    cancelMoveTarget() {
      this.moveTarget = null;
      this.world.setMoveMarker(null);
    }

    setMoveTarget(point) {
      const hit = new THREE.Vector2(point.x, point.z);
      const limit = CFG.arena.playerLimit;

      if (hit.length() > limit) {
        hit.setLength(limit);
      }

      this.moveTarget = new THREE.Vector3(hit.x, 0, hit.y);
      this.world.setMoveMarker(this.moveTarget);
    }

    updatePlayer(dt) {
      const world = this.world;
      const player = world.player.group.position;
      const limit = CFG.arena.playerLimit;

      let xInput = 0;
      let zInput = 0;

      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) xInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) xInput -= 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) zInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) zInput -= 1;

      const basis = world.cameraForwardRight();
      const desired = new THREE.Vector3();

      if (xInput !== 0 || zInput !== 0) {
        // 移动方向相对当前相机，拖拽视角后依然符合直觉。
        desired.addScaledVector(basis.forward, zInput);
        desired.addScaledVector(basis.right, xInput);
        if (desired.lengthSq() > 0) desired.normalize();
        desired.multiplyScalar(CFG.player.speed);
        this.cancelMoveTarget();
      } else if (this.moveTarget) {
        const dx = this.moveTarget.x - player.x;
        const dz = this.moveTarget.z - player.z;
        const distance = Math.hypot(dx, dz);

        if (distance < 0.18) {
          this.cancelMoveTarget();
        } else {
          desired.set(dx / distance, 0, dz / distance).multiplyScalar(CFG.player.speed);
        }
      }

      const blend = 1 - Math.exp(-10 * dt);
      this.playerVelocity.lerp(desired, blend);
      if (desired.lengthSq() === 0 && this.playerVelocity.lengthSq() < 0.002) {
        this.playerVelocity.set(0, 0, 0);
      }

      player.x += this.playerVelocity.x * dt;
      player.z += this.playerVelocity.z * dt;

      const radius = Math.hypot(player.x, player.z);
      if (radius > limit) {
        const scale = limit / radius;
        player.x *= scale;
        player.z *= scale;
        this.playerVelocity.multiplyScalar(0.35);
        if (this.moveTarget) this.cancelMoveTarget();
      }
    }

    updateShadows(dt) {
      const world = this.world;
      const player = world.player.group.position;
      const speed = Math.min(
        CFG.shadows.speedBase + this.collected * CFG.shadows.speedPerShard,
        CFG.shadows.maxSpeed
      );

      for (const shadow of world.shadows) {
        const pos = shadow.group.position;

        if (shadow.stun > 0) {
          shadow.stun = Math.max(0, shadow.stun - dt);
          pos.x += shadow.knockback.x * dt;
          pos.z += shadow.knockback.z * dt;
          shadow.knockback.multiplyScalar(Math.exp(-CFG.shadows.knockbackDamping * dt));
        } else {
          const dx = player.x - pos.x;
          const dz = player.z - pos.z;
          const distance = Math.hypot(dx, dz);
          if (distance > 0.001) {
            pos.x += (dx / distance) * speed * dt;
            pos.z += (dz / distance) * speed * dt;
          }
        }

        const radius = Math.hypot(pos.x, pos.z);
        if (radius > CFG.arena.shadowLimit) {
          const scale = CFG.arena.shadowLimit / radius;
          pos.x *= scale;
          pos.z *= scale;
        }

        shadow.group.lookAt(player.x, pos.y, player.z);
      }
    }

    checkShards() {
      const player = this.world.player.group.position;

      for (const shard of this.world.shards) {
        if (!shard.active) continue;

        const dx = shard.group.position.x - player.x;
        const dz = shard.group.position.z - player.z;
        if (Math.hypot(dx, dz) > CFG.shards.collectRadius) continue;

        shard.active = false;
        shard.group.visible = false;
        this.collected += 1;
        this.score += CFG.shards.scorePerShard;
        this.world.spawnCollect(shard.group.position);

        if (this.collected >= CFG.shards.count) {
          this.finishRound('won', 'all');
          return;
        }
      }

      this.updateHud();
    }

    checkShadowHits() {
      if (this.invulnerable > 0) return;

      const player = this.world.player.group.position;

      for (const shadow of this.world.shadows) {
        const dx = player.x - shadow.group.position.x;
        const dz = player.z - shadow.group.position.z;
        const distance = Math.hypot(dx, dz);

        if (distance > CFG.shadows.hitRadius) continue;

        this.hearts -= 1;
        this.invulnerable = CFG.hearts.invulnerableTime;
        this.updateHud();

        if (this.hearts <= 0) {
          this.finishRound('lost', 'hearts');
          return;
        }

        // 被击中后玩家向远离潮影的方向弹开，并把潮影短暂推开。
        const nx = distance > 0.001 ? dx / distance : 0;
        const nz = distance > 0.001 ? dz / distance : 1;
        this.playerVelocity.set(nx * 5.0, 0, nz * 5.0);
        player.x += nx * 0.55;
        player.z += nz * 0.55;

        shadow.stun = 0.45;
        shadow.knockback.set(-nx, 0, -nz).multiplyScalar(CFG.shadows.knockback * 0.45);

        this.world.shake(0.32);
        this.flash();
        break;
      }
    }

    updatePlaying(dt) {
      this.elapsed += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      this.invulnerable = Math.max(0, this.invulnerable - dt);
      this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);

      if (this.timeRemaining <= 0) {
        this.finishRound('lost', 'time');
        return;
      }

      this.updatePlayer(dt);
      this.updateShadows(dt);
      this.checkShards();

      if (this.state !== 'playing') return;
      this.checkShadowHits();

      if (this.state === 'playing') {
        this.dom.pulseBtn.disabled = this.pulseCooldown > 0;
        this.updateHud();
        this.updatePulseUi();
      }
    }

    updateHud() {
      const hearts = Math.max(0, Math.min(CFG.hearts.max, this.hearts));

      if (!this.dom.hearts.children.length) {
        for (let i = 0; i < CFG.hearts.max; i++) {
          const span = document.createElement('span');
          span.textContent = '♥';
          this.dom.hearts.appendChild(span);
        }
      }

      if (this.cachedHud.hearts !== hearts) {
        this.cachedHud.hearts = hearts;
        const spans = this.dom.hearts.children;
        for (let i = 0; i < spans.length; i++) {
          spans[i].classList.toggle('is-lost', i >= hearts);
          spans[i].textContent = i < hearts ? '♥' : '♡';
        }
        this.dom.hearts.setAttribute('aria-label', '剩余心音 ' + hearts);
      }

      const shardText = this.collected + ' / ' + CFG.shards.count;
      if (this.cachedHud.shards !== shardText) {
        this.cachedHud.shards = shardText;
        this.dom.shardValue.textContent = shardText;
      }

      const timerText = formatTime(this.timeRemaining);
      if (this.cachedHud.timer !== timerText) {
        this.cachedHud.timer = timerText;
        this.dom.timerValue.textContent = timerText;
      }

      const scoreText = formatScore(this.score);
      if (this.cachedHud.score !== scoreText) {
        this.cachedHud.score = scoreText;
        this.dom.scoreValue.textContent = scoreText;
      }
    }

    updatePulseUi() {
      if (!this.dom.pulseBtn) return;
      const ratio = this.pulseCooldown > 0
        ? 1 - this.pulseCooldown / CFG.pulse.cooldown
        : 1;

      this.dom.pulseFill.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
      this.dom.pulseBtn.classList.toggle('is-cooling', this.pulseCooldown > 0);
      if (this.dom.pulseLabel) {
        this.dom.pulseLabel.textContent = this.pulseCooldown > 0 ? '充能中' : '脉冲';
      }
    }

    flash() {
      if (!this.dom.flash) return;
      this.dom.flash.classList.remove('is-on');
      // 读取布局属性以重启动画
      void this.dom.flash.offsetWidth;
      this.dom.flash.classList.add('is-on');
    }

    updateFps(rawDt) {
      if (!CFG.fps.show || !this.dom.fpsValue) return;
      if (rawDt <= 0 || rawDt > 0.25) return;

      this.fps.acc += rawDt;
      this.fps.frames += 1;

      if (this.fps.acc >= 0.5) {
        this.fps.value = this.fps.frames / this.fps.acc;
        this.fps.acc = 0;
        this.fps.frames = 0;

        const text = Math.round(this.fps.value) + ' FPS';
        if (text !== this.fps.lastShown) {
          this.fps.lastShown = text;
          this.dom.fpsValue.textContent = text;
        }
      }
    }

    animate(now) {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.world.updateAmbient(dt);

      if (this.state === 'playing') {
        this.updatePlaying(dt);
      } else if (this.state === 'won' || this.state === 'lost') {
        this.world.player.core.visible = true;
      }

      this.world.updateFx(dt);
      this.world.updateCamera(dt, this.state !== 'playing');
      this.world.render();

      if (this.state === 'playing') {
        // 开局保护不闪烁；只有真的受到攻击后的无敌时间才闪烁。
        const blinking = this.invulnerable > 0 && this.elapsed > CFG.player.startGrace;
        this.world.player.core.visible = blinking
          ? Math.floor(this.world.time * 18) % 2 === 0
          : true;
      } else {
        this.world.player.core.visible = true;
      }

      this.updateFps(rawDt);
      requestAnimationFrame(this.animate);
    }
  }

  function boot() {
    const stage = document.getElementById('stage');
    if (!stage) return;

    try {
      const world = new LUMEN.World(stage);
      const game = new Game(world);
      window.LUMEN.game = game;
      window.LUMEN.world = world;
    } catch (error) {
      const start = document.getElementById('startScreen');
      if (start) {
        start.classList.remove('is-hidden');
        start.innerHTML =
          '<div class="screen__panel">' +
          '<p class="eyebrow">WEBGL UNAVAILABLE</p>' +
          '<h1>无法启动三维场景</h1>' +
          '<p class="lead">请使用支持 WebGL 的现代浏览器（Edge / Chrome / Firefox），并确认浏览器没有完全关闭硬件加速。</p>' +
          '</div>';
      }
      // 将错误留在控制台，便于调试；界面上仍给出可理解的提示。
      console.error(error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
