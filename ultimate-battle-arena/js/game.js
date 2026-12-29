import { Fighter } from "./fighter.js";
import { separateFighters } from "./collision.js";

class AIController {
  constructor(difficulty) {
    this.difficulty = difficulty;
    this.actions = new Set();
    this.holds = new Map();
    this.reaction = difficulty === "easy" ? 0.62 : difficulty === "hard" ? 0.24 : 0.4;
    this.decisionTimer = 0;
  }

  isDown(_playerIndex, action) {
    return this.actions.has(action);
  }

  update(dt, fighter, opponent) {
    for (const [action, duration] of this.holds) {
      const next = duration - dt;
      if (next <= 0) this.holds.delete(action);
      else this.holds.set(action, next);
    }

    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = this.reaction * (0.75 + Math.random() * 0.5);
      const distance = Math.abs((fighter.x + fighter.width / 2) - (opponent.x + opponent.width / 2));
      const facing = opponent.x < fighter.x ? "left" : "right";
      const toward = fighter.x < opponent.x ? "right" : "left";
      const accuracy = this.difficulty === "easy" ? 0.46 : this.difficulty === "hard" ? 0.9 : 0.68;

      if (distance > 136) {
        this.holds.set(toward, 0.2);
      } else if (Math.random() < accuracy) {
        if (fighter.energy >= 50 && Math.random() < (this.difficulty === "hard" ? 0.45 : 0.24)) {
          this.holds.set("special", 0.12);
        } else if (distance < 102) {
          this.holds.set(Math.random() < 0.58 ? "punch" : "kick", 0.12);
        } else {
          this.holds.set("kick", 0.12);
        }
      } else if (Math.random() < 0.38) {
        this.holds.set("block", 0.18);
      } else if (Math.random() < 0.25) {
        this.holds.set("jump", 0.12);
      } else {
        this.holds.set(facing, 0.14);
      }
    }
    this.actions = new Set(this.holds.keys());
  }
}

export class Game {
  constructor(canvas, controls, audio, difficulty = "medium", options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.controls = controls;
    this.audio = audio;
    this.difficulty = difficulty;
    this.mode = options.mode || "pvp";
    this.effectsEnabled = options.effectsEnabled !== false;
    this.showControls = options.showControls !== false;
    this.running = false;
    this.round = 1;
    this.wins = [0, 0];
    this.timer = 60;
    this.phase = "countdown";
    this.countdown = 3;
    this.effects = [];
    this.shake = 0;
    this.hitStopTimer = 0;
    this.lastTime = 0;
    this.resizeCanvas();
  }

  resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(1280 * ratio);
    this.canvas.height = Math.round(720 * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  start(characters) {
    this.fighters = [
      new Fighter(characters[0], 300, 0),
      new Fighter(characters[1], 800, 1)
    ];
    this.controllers = [
      this.controls,
      this.mode === "ai" ? new AIController(this.difficulty) : this.controls
    ];
    this.round = 1;
    this.wins = [0, 0];
    this.running = true;
    this.beginRound();
  }

  beginRound() {
    this.fighters[0].reset(300);
    this.fighters[1].reset(800);
    this.fighters[0].facing = 1;
    this.fighters[1].facing = -1;
    this.timer = 60;
    this.phase = "countdown";
    this.countdown = 3;
    this.effects = [];
    this.hitStopTimer = 0;
  }

  stop() {
    this.running = false;
  }

  update(dt) {
    if (!this.running) return;
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }
    if (this.phase === "countdown") {
      this.countdown -= dt;
      if (this.countdown <= 0) this.phase = "fight";
      return;
    }
    if (this.phase === "roundOver") return;

    this.timer = Math.max(0, this.timer - dt);
    if (this.mode === "ai") this.controllers[1].update(dt, this.fighters[1], this.fighters[0]);
    this.fighters[0].update(dt, this.controllers[0], this.fighters[1], this.audio, this.effects);
    this.fighters[1].update(dt, this.controllers[1], this.fighters[0], this.audio, this.effects);
    separateFighters(this.fighters[0], this.fighters[1]);

    this.shake = Math.max(0, this.shake - dt * 30);
    if (this.effects.length) {
      this.effects = this.effects.filter(effect => {
        effect.life -= dt;
        if (effect.type === "spark") {
          effect.x += effect.vx * dt;
          effect.y += effect.vy * dt;
          effect.vy += 360 * dt;
        }
        if (effect.shake && !effect.shakeApplied) {
          this.shake = Math.max(this.shake, effect.shake);
          effect.shakeApplied = true;
        }
        if (effect.hitStop && !effect.hitStopApplied) {
          this.hitStopTimer = Math.max(this.hitStopTimer, effect.hitStop);
          effect.hitStopApplied = true;
        }
        return effect.life > 0;
      });
    }
    if (!this.effectsEnabled) {
      this.effects = [];
      this.shake = 0;
    }

    if (this.fighters[0].health <= 0 || this.fighters[1].health <= 0 || this.timer <= 0) this.endRound();
  }

  endRound() {
    if (this.phase === "roundOver") return;
    this.phase = "roundOver";
    let winner = -1;
    if (this.fighters[0].health > this.fighters[1].health) winner = 0;
    if (this.fighters[1].health > this.fighters[0].health) winner = 1;
    if (this.fighters[0].health <= 0 && this.fighters[1].health > 0) winner = 1;
    if (this.fighters[1].health <= 0 && this.fighters[0].health > 0) winner = 0;
    if (winner >= 0) this.wins[winner]++;
    if (winner >= 0) {
      this.fighters[winner].state = "victory";
      this.fighters[winner].stateTimer = 2.2;
      this.fighters[1 - winner].state = "hit";
      this.fighters[1 - winner].stateTimer = 2.2;
    }
    this.roundResult = { winner, wins: [...this.wins] };
    this.roundOverTimer = 2.2;
  }

  updateRoundTransition(dt) {
    if (this.phase !== "roundOver") return;
    this.roundOverTimer -= dt;
    if (this.roundOverTimer > 0) return;
    if (this.wins[0] >= 2 || this.wins[1] >= 2 || this.round >= 3) {
      this.running = false;
      if (this.onMatchOver) this.onMatchOver({ winner: this.wins[0] === this.wins[1] ? -1 : this.wins[0] > this.wins[1] ? 0 : 1, wins: [...this.wins] });
    } else {
      this.round++;
      this.beginRound();
    }
  }

  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const dt = Math.min(0.033, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;
    this.update(dt);
    this.updateRoundTransition(dt);
    if (this.onFrame) this.onFrame();
    this.draw();
    if (this.running) requestAnimationFrame(time => this.loop(time));
  }

  startLoop() {
    this.lastTime = 0;
    requestAnimationFrame(time => this.loop(time));
  }

  draw() {
    const ctx = this.ctx;
    const w = 1280;
    const h = 720;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    const offsetX = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const offsetY = this.shake ? (Math.random() - 0.5) * this.shake * 0.65 : 0;
    ctx.translate(offsetX, offsetY);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#071024");
    sky.addColorStop(0.48, "#222a53");
    sky.addColorStop(1, "#11162a");
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, w + 40, h + 40);
    this.drawAtmosphere(ctx);
    this.drawCity(ctx);
    this.drawArena(ctx);

    this.fighters.forEach(fighter => fighter.draw(ctx, this.effectsEnabled));
    if (this.effectsEnabled) this.effects.forEach(effect => this.drawEffect(ctx, effect));
    ctx.restore();
    this.drawHUD(ctx);
    this.drawComboCallouts(ctx);

    if (this.phase === "countdown") {
      const number = Math.ceil(this.countdown);
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "900 96px Impact";
      ctx.fillStyle = number > 0 ? "#fff" : "#ffd166";
      ctx.shadowColor = "#2d86ff";
      ctx.shadowBlur = 25;
      ctx.fillText(number > 0 ? String(number) : "FIGHT!", w / 2, h * 0.43);
      ctx.restore();
    } else if (this.phase === "roundOver") {
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "900 48px Impact";
      ctx.fillStyle = "#ffd166";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 12;
      ctx.fillText(this.roundResult.winner < 0 ? "DRAW" : `${this.fighters[this.roundResult.winner].config.name.toUpperCase()} WINS ROUND`, w / 2, h * 0.42);
      ctx.restore();
    }
  }

  drawAtmosphere(ctx) {
    const glow = ctx.createRadialGradient(640, 310, 20, 640, 310, 590);
    glow.addColorStop(0, "rgba(91,148,255,.25)");
    glow.addColorStop(1, "rgba(91,148,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1280, 560);
    ctx.save();
    ctx.globalAlpha = 0.17;
    ctx.fillStyle = "#81eaff";
    ctx.beginPath();
    ctx.moveTo(640, 42);
    ctx.lineTo(940, 555);
    ctx.lineTo(340, 555);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 30; i++) {
      const x = (i * 197 + 37) % 1280;
      const y = (i * 83 + 19) % 390;
      ctx.fillStyle = `rgba(186,226,255,${0.25 + (i % 3) * 0.15})`;
      ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
    }
  }

  drawCity(ctx) {
    const skyline = ctx.createLinearGradient(0, 330, 0, 550);
    skyline.addColorStop(0, "#11182e");
    skyline.addColorStop(1, "#090d1a");
    for (let index = 0, x = -18; x < 1300; index++, x += 96) {
      const width = 72 + (index % 3) * 10;
      const height = 88 + ((index * 47 + 73) % 125);
      const top = 548 - height;
      ctx.fillStyle = skyline;
      ctx.fillRect(x, top, width, height);
      ctx.fillStyle = index % 2 ? "rgba(69,191,255,.48)" : "rgba(255,77,132,.38)";
      for (let wx = x + 12; wx < x + width - 8; wx += 18) {
        for (let wy = top + 14; wy < 535; wy += 23) {
          if ((wx + wy + index) % 4 !== 0) ctx.fillRect(wx, wy, 5, 9);
        }
      }
      ctx.fillStyle = "rgba(121,179,255,.16)";
      ctx.fillRect(x, top, width, 2);
    }
    ctx.fillStyle = "rgba(5,9,20,.75)";
    ctx.fillRect(0, 520, 1280, 34);
    ctx.strokeStyle = "rgba(80,190,255,.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 524);
    ctx.lineTo(1280, 524);
    ctx.stroke();
  }

  drawArena(ctx) {
    const floor = ctx.createLinearGradient(0, 548, 0, 720);
    floor.addColorStop(0, "#252f4b");
    floor.addColorStop(0.14, "#141c32");
    floor.addColorStop(1, "#080c18");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 548, 1280, 172);

    ctx.save();
    ctx.shadowColor = "#57cfff";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#8aefff";
    ctx.fillRect(0, 548, 1280, 3);
    ctx.restore();

    ctx.strokeStyle = "rgba(137,170,219,.18)";
    ctx.lineWidth = 1;
    for (let x = -200; x <= 1480; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 720);
      ctx.lineTo(640 + (x - 640) * 0.38, 551);
      ctx.stroke();
    }
    for (let y = 588; y <= 720; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1280, y);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(79,142,255,.08)";
    ctx.beginPath();
    ctx.ellipse(640, 590, 420, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(5,8,17,.75)";
    ctx.fillRect(0, 548, 1280, 12);
    ctx.fillStyle = "rgba(112,244,255,.35)";
    ctx.fillRect(0, 559, 1280, 2);
  }

  drawEffect(ctx, effect) {
    const progress = 1 - effect.life / (effect.maxLife || 0.32);
    ctx.save();
    if (effect.type === "spark") {
      ctx.globalAlpha = Math.max(0, effect.life / effect.maxLife);
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 3;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(effect.x, effect.y);
      ctx.lineTo(effect.x - effect.vx * 0.025, effect.y - effect.vy * 0.025);
      ctx.stroke();
    } else if (effect.type === "dust") {
      ctx.globalAlpha = Math.max(0, effect.life / effect.maxLife) * 0.55;
      ctx.fillStyle = effect.color;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(effect.x, effect.y, 22 + progress * 56, 4 + progress * 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.type === "block") {
      ctx.globalAlpha = Math.max(0, effect.life / effect.maxLife);
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 7;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 22 + progress * 34, -Math.PI * 0.8, Math.PI * 0.8);
      ctx.stroke();
    } else if (effect.type === "combo") {
      ctx.globalAlpha = Math.min(1, effect.life / 0.2);
      ctx.textAlign = "center";
      ctx.font = "900 28px Impact";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#07101f";
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 15;
      const label = `COMBO x${effect.count}`;
      ctx.strokeText(label, effect.x, effect.y - progress * 24);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, effect.x, effect.y - progress * 24);
    } else {
      ctx.globalAlpha = Math.max(0, effect.life / effect.maxLife);
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = effect.shake > 8 ? 8 : 5;
      ctx.shadowColor = effect.color;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 15 + progress * 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(effect.x - 25, effect.y);
      ctx.lineTo(effect.x + 25, effect.y);
      ctx.moveTo(effect.x, effect.y - 25);
      ctx.lineTo(effect.x, effect.y + 25);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawHUD(ctx) {
    this.drawHealthBar(ctx, 54, 42, 470, this.fighters[0], false);
    this.drawHealthBar(ctx, 756, 42, 470, this.fighters[1], true);

    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#07101f";
    ctx.strokeStyle = "rgba(114,205,255,.8)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#43aaff";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(583, 19, 114, 85, 10);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff";
    ctx.font = "900 42px Impact";
    ctx.fillText(String(Math.max(0, Math.ceil(this.timer))).padStart(2, "0"), 640, 65);
    ctx.fillStyle = "#ffd783";
    ctx.font = "900 14px Arial";
    ctx.fillText(`ROUND ${this.round}`, 640, 88);
    ctx.fillStyle = "#fff";
    ctx.font = "900 17px Arial";
    ctx.fillText("● ".repeat(this.wins[0]).trim(), 77, 120);
    ctx.fillText("● ".repeat(this.wins[1]).trim(), 1202, 120);
    if (this.mode === "ai") {
      ctx.fillStyle = "rgba(255,215,131,.9)";
      ctx.font = "900 11px Arial";
      ctx.fillText(`COMPUTER AI · ${this.difficulty.toUpperCase()}`, 1060, 122);
    }
    ctx.restore();
  }

  drawComboCallouts(ctx) {
    if (!this.effectsEnabled) return;
    this.fighters.forEach(fighter => {
      if (fighter.comboCount < 2 || fighter.comboTimer <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fighter.comboTimer / 0.2);
      ctx.textAlign = "center";
      ctx.font = "900 22px Impact";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#07101f";
      ctx.shadowColor = fighter.config.accent;
      ctx.shadowBlur = 12;
      const x = fighter.x + fighter.width / 2;
      const y = fighter.y - 14 - Math.sin(performance.now() / 110) * 3;
      const label = `COMBO x${fighter.comboCount}`;
      ctx.strokeText(label, x, y);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x, y);
      ctx.restore();
    });
  }

  drawHealthBar(ctx, x, y, width, fighter, flipped) {
    const height = 28;
    ctx.save();
    ctx.textAlign = flipped ? "right" : "left";
    ctx.font = "900 19px Impact";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 6;
    ctx.fillText(fighter.config.name.toUpperCase(), flipped ? x + width : x, y - 10);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(3,7,18,.9)";
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, width + 8, height + 8, 8);
    ctx.fill();
    ctx.fillStyle = "#1a2030";
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 5);
    ctx.fill();
    const health = Math.max(0, Math.min(100, fighter.healthDisplay));
    const barWidth = width * health / 100;
    const gradient = ctx.createLinearGradient(0, y, 0, y + height);
    gradient.addColorStop(0, fighter.config.theme);
    gradient.addColorStop(1, health > 30 ? "#8343c5" : "#d3274b");
    ctx.fillStyle = gradient;
    ctx.shadowColor = fighter.config.theme;
    ctx.shadowBlur = 12;
    if (flipped) ctx.fillRect(x + width - barWidth, y, barWidth, height);
    else ctx.fillRect(x, y, barWidth, height);
    ctx.shadowBlur = 0;

    const energyY = y + 34;
    ctx.fillStyle = "rgba(4,8,20,.88)";
    ctx.beginPath();
    ctx.roundRect(x, energyY, width, 9, 4);
    ctx.fill();
    const energyWidth = width * fighter.energy / 100;
    ctx.fillStyle = "#ffd166";
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 8;
    if (flipped) ctx.fillRect(x + width - energyWidth, energyY, energyWidth, 9);
    else ctx.fillRect(x, energyY, energyWidth, 9);
    ctx.shadowBlur = 0;

    ctx.textAlign = flipped ? "left" : "right";
    ctx.font = "900 10px Arial";
    ctx.fillStyle = fighter.energy >= 50 ? "#ffe9a8" : "#a8b2c8";
    const specialText = fighter.energy >= 50 ? "SPECIAL READY" : "SPECIAL CHARGING";
    ctx.fillText(specialText, flipped ? x : x + width, energyY + 22);
    ctx.restore();
  }
}
