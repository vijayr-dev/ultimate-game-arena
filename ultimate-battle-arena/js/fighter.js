import { ATTACKS, attackIsInRange, getAttackHitbox } from "./combat.js";

export class Fighter {
  constructor(config, x, playerIndex) {
    this.config = config;
    this.playerIndex = playerIndex;
    this.width = 180;
    this.height = 250;
    this.x = x;
    this.y = 300;
    this.vx = 0;
    this.vy = 0;
    this.groundY = 300;
    this.facing = playerIndex === 0 ? 1 : -1;
    this.health = 100;
    this.energy = 0;
    this.state = "idle";
    this.stateTimer = 0;
    this.attackElapsed = 0;
    this.attackHit = false;
    this.attackInputDown = { punch: false, kick: false, special: false };
    this.immunity = 0;
    this.attackCooldown = { punch: 0, kick: 0, special: 0 };
    this.roundWins = 0;
    this.blocking = false;
    this.healthDisplay = 100;
    this.landingFlash = 0;
    this.hitFlash = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.recoveryTimer = 0;
  }

  get bodyBox() {
    return { x: this.x + 30, y: this.y + 20, width: this.width - 60, height: this.height - 20 };
  }

  reset(x) {
    this.x = x;
    this.y = this.groundY;
    this.vx = 0;
    this.vy = 0;
    this.health = 100;
    this.healthDisplay = 100;
    this.energy = 0;
    this.state = "idle";
    this.attackHit = false;
    this.attackElapsed = 0;
    this.attackInputDown = { punch: false, kick: false, special: false };
    this.immunity = 0;
    this.blocking = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.recoveryTimer = 0;
    this.vx = 0;
    this.vy = 0;
    for (const key of Object.keys(this.attackCooldown)) this.attackCooldown[key] = 0;
  }

  update(dt, controls, opponent, audio, effects) {
    this.immunity = Math.max(0, this.immunity - dt);
    this.landingFlash = Math.max(0, this.landingFlash - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.recoveryTimer = Math.max(0, this.recoveryTimer - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.comboCount = 0;
    this.healthDisplay += (this.health - this.healthDisplay) * Math.min(1, dt * 7);
    for (const key of Object.keys(this.attackCooldown)) {
      this.attackCooldown[key] = Math.max(0, this.attackCooldown[key] - dt);
    }
    const previousState = this.state;
    this.stateTimer = Math.max(0, this.stateTimer - dt);
    if (["punch", "kick", "special"].includes(previousState)) {
      this.attackElapsed += dt;
    }
    this.facing = opponent.x < this.x ? -1 : 1;
    this.blocking = controls.isDown(this.playerIndex, "block") &&
      this.y >= this.groundY &&
      this.recoveryTimer <= 0 &&
      !["punch", "kick", "special", "hit"].includes(this.state);
    const attackPressed = {};
    for (const action of Object.keys(this.attackInputDown)) {
      const isDown = controls.isDown(this.playerIndex, action);
      attackPressed[action] = isDown && !this.attackInputDown[action];
      this.attackInputDown[action] = isDown;
    }

    if (!this.stateTimer && ["punch", "kick", "special", "hit"].includes(this.state)) {
      this.state = "idle";
    }

    const actionLocked = this.recoveryTimer > 0 || ["punch", "kick", "special", "hit"].includes(this.state);
    if (!this.blocking && !actionLocked) {
      if (controls.isDown(this.playerIndex, "left")) {
        this.vx = -330;
        this.state = this.y >= this.groundY ? "walk" : "jump";
      } else if (controls.isDown(this.playerIndex, "right")) {
        this.vx = 330;
        this.state = this.y >= this.groundY ? "walk" : "jump";
      } else {
        this.vx = 0;
        if (this.y >= this.groundY) this.state = "idle";
      }

      if (controls.isDown(this.playerIndex, "jump") && this.y >= this.groundY) {
        this.vy = -760;
        this.state = "jump";
        audio.play("jump");
        effects.push({ type: "dust", x: this.x + this.width / 2, y: this.groundY + this.height - 4, color: this.config.accent, life: 0.4, maxLife: 0.4 });
      }
    } else if (this.blocking) {
      this.vx = 0;
      this.state = "block";
    }

    if (!this.blocking && !actionLocked) {
      if (attackPressed.punch && this.attackCooldown.punch <= 0) this.startAttack("punch", audio);
      else if (attackPressed.kick && this.attackCooldown.kick <= 0) this.startAttack("kick", audio);
      else if (attackPressed.special && this.attackCooldown.special <= 0 && this.energy >= 50) this.startAttack("special", audio);
    }

    const wasAirborne = this.y < this.groundY;
    this.vy += 1900 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y >= this.groundY) {
      this.y = this.groundY;
      this.vy = 0;
      if (wasAirborne) {
        this.landingFlash = 0.12;
        effects.push({ type: "dust", x: this.x + this.width / 2, y: this.groundY + this.height - 4, color: this.config.accent, life: 0.45, maxLife: 0.45 });
      }
    }

    if (["punch", "kick", "special"].includes(this.state) && !this.attackHit) {
      const attack = ATTACKS[this.state];
      const activeFrame = this.attackElapsed >= attack.activeStart && this.attackElapsed <= attack.activeEnd;
      if (activeFrame && attackIsInRange(this, opponent, attack)) {
        const hitbox = getAttackHitbox(this, attack);
        const defenderBox = opponent.bodyBox;
        const intersectionLeft = Math.max(hitbox.x, defenderBox.x);
        const intersectionRight = Math.min(hitbox.x + hitbox.width, defenderBox.x + defenderBox.width);
        const intersectionTop = Math.max(hitbox.y, defenderBox.y);
        const intersectionBottom = Math.min(hitbox.y + hitbox.height, defenderBox.y + defenderBox.height);
        const impact = {
          x: (intersectionLeft + intersectionRight) / 2,
          y: (intersectionTop + intersectionBottom) / 2
        };
        const result = opponent.takeHit(attack.damage, attack.knockback * this.facing, this.state, attack, audio, effects, impact);
        this.attackHit = true;
        if (result.connected) {
          audio.play(result.blocked ? "block" : attack.sound);
          this.energy = Math.min(100, this.energy + attack.energy);
        }
        if (result.connected && !result.blocked) {
          this.comboCount++;
          this.comboTimer = 1.15;
          if (this.comboCount >= 2) {
            effects.push({
              type: "combo",
              x: impact.x,
              y: impact.y - 30,
              count: this.comboCount,
              color: this.config.accent,
              life: 0.65,
              maxLife: 0.65
            });
          }
        } else if (!result.blocked) {
          this.comboCount = 0;
          this.comboTimer = 0;
        }
      }
    }
  }

  startAttack(type, audio) {
    const attack = ATTACKS[type];
    this.state = type;
    this.stateTimer = attack.duration;
    this.attackElapsed = 0;
    this.attackCooldown[type] = attack.cooldown;
    this.attackHit = false;
    if (type === "special") this.energy -= 50;
    this.vx = this.facing * (type === "punch" ? 52 : type === "kick" ? 34 : 18);
    audio.play(type);
  }

  takeHit(damage, knockback, state, attack, audio, effects, impact) {
    if (this.immunity > 0) return { connected: false, blocked: false, damage: 0 };
    const actualDamage = this.blocking ? Math.ceil(damage * 0.25) : damage;
    this.health = Math.max(0, this.health - actualDamage);
    this.energy = Math.min(100, this.energy + (this.blocking ? 3 : 8));
    if (this.blocking) {
      this.recoveryTimer = Math.max(this.recoveryTimer, 0.08);
      effects.push({
        type: "block",
        x: impact ? impact.x : this.x + this.width / 2,
        y: impact ? impact.y : this.y + 90,
        color: "#7ceaff",
        life: 0.28,
        maxLife: 0.28
      });
      return { connected: true, blocked: true, damage: actualDamage };
    }

    this.immunity = 0.08;
    this.recoveryTimer = Math.max(this.recoveryTimer, state === "special" ? 0.34 : 0.24);
    this.vx = knockback * 1.25;
    this.x += knockback * 0.08;
    this.state = "hit";
    this.stateTimer = 0.28;
    this.hitFlash = 0.12;
    this.attackHit = true;
    this.comboCount = 0;
    this.comboTimer = 0;
    audio.play("hit");
    effects.push({
      type: "impact",
      x: impact ? impact.x : this.x + this.width / 2,
      y: impact ? impact.y : this.y + 80,
      color: state === "special" ? "#8ffcff" : this.config.accent,
      life: 0.32,
      maxLife: 0.32,
      shake: state === "special" ? 13 : state === "kick" ? 7 : 4,
      hitStop: state === "special" ? 0.085 : state === "kick" ? 0.065 : 0.05
    });
    for (let index = 0; index < 8; index++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 210;
      effects.push({
        type: "spark",
        x: this.x + this.width / 2,
        y: this.y + 90,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: state === "special" ? "#8ffcff" : "#ffd783",
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42
      });
    }
    return { connected: true, blocked: false, damage: actualDamage };
  }

  draw(ctx, effectsEnabled = true) {
    const shadowY = this.y + this.height - 4;
    const shadowWidth = Math.max(38, 72 - Math.max(0, this.groundY - this.y) * 0.1);
    ctx.save();
    ctx.globalAlpha = Math.max(0.13, 0.32 - (this.groundY - this.y) / 800);
    ctx.fillStyle = this.config.theme;
    ctx.shadowColor = this.config.theme;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(this.x + this.width / 2, shadowY, shadowWidth, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const spriteState = this.state;
    const sprite = this.config.sprites && this.config.sprites[spriteState];
    if (sprite && sprite.image) {
      ctx.save();
      if (this.hitFlash > 0) {
        ctx.shadowColor = "#fff";
        ctx.shadowBlur = 28;
      }
      ctx.translate(this.x + this.width / 2, this.y);
      ctx.scale(this.facing, 1);
      const frameWidth = sprite.frameWidth || sprite.image.naturalWidth;
      const frameHeight = sprite.frameHeight || sprite.image.naturalHeight;
      const frameCount = sprite.frameCount || 1;
      const frame = this.getAnimationFrame(sprite, frameCount);
      if (this.hitFlash > 0) ctx.globalAlpha = 0.58 + ((0.12 - this.hitFlash) / 0.12) * 0.42;
      ctx.drawImage(sprite.image, frame * frameWidth, 0, frameWidth, frameHeight, -this.width / 2, 0, this.width, this.height);
      ctx.restore();
      return;
    }
    this.drawPlaceholder(ctx, effectsEnabled);
  }

  getAnimationFrame(sprite, frameCount) {
    if (["punch", "kick", "special"].includes(this.state)) {
      const progress = Math.min(0.999, this.attackElapsed / (ATTACKS[this.state].duration || 1));
      return Math.floor(progress * frameCount);
    }
    if (this.state === "hit" || this.state === "victory") {
      const duration = this.state === "hit" ? 0.28 : 2.2;
      const progress = 1 - Math.min(1, this.stateTimer / duration);
      return Math.min(frameCount - 1, Math.floor(progress * frameCount));
    }
    return Math.floor(performance.now() / (sprite.animationSpeed || 120)) % frameCount;
  }

  drawPlaceholder(ctx, effectsEnabled) {
    const px = this.x;
    const py = this.y;
    const color = this.config.theme;
    const accent = this.config.accent;
    const appearance = this.config.appearance || {};
    ctx.save();
    ctx.translate(px + this.width / 2, py);
    ctx.scale(this.facing, 1);
    ctx.translate(-this.width / 2, 0);

    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath();
    ctx.ellipse(90, 248, 72, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    const walk = this.state === "walk" ? Math.sin(performance.now() / 85) * 10 : 0;
    const hitLean = this.state === "hit" ? -12 : 0;
    const punchReach = this.state === "punch" ? 52 : 0;
    const kickLift = this.state === "kick" ? -25 : 0;
    const idleBob = this.state === "idle" ? Math.sin(performance.now() / 260) * 2 : 0;
    const punchDrive = this.state === "punch" ? Math.min(1, (0.28 - this.stateTimer) * 8) : 0;
    const victoryPose = this.state === "victory";

    if (this.hitFlash > 0) {
      ctx.globalAlpha = 0.58 + ((0.12 - this.hitFlash) / 0.12) * 0.42;
      ctx.shadowColor = "#fff";
      ctx.shadowBlur = 24;
    }
    ctx.fillStyle = appearance.outfit || "#17203a";
    ctx.beginPath();
    ctx.roundRect(52 + hitLean, 82 + idleBob, 76, 112, 18);
    ctx.fill();
    ctx.fillStyle = appearance.jacket ? appearance.outfit : color;
    ctx.beginPath();
    ctx.roundRect(58 + hitLean, 88 + idleBob, 64, 102, 16);
    ctx.fill();
    if (appearance.jacket || appearance.stripedShirt) {
      ctx.fillStyle = appearance.shirt || accent;
      ctx.fillRect(78 + hitLean, 98 + idleBob, 24, 76);
      if (appearance.stripedShirt) {
        ctx.fillStyle = accent;
        for (let stripeY = 104; stripeY < 174; stripeY += 15) {
          ctx.fillRect(78 + hitLean, stripeY + idleBob, 24, 5);
        }
      }
      ctx.fillStyle = appearance.jacket ? appearance.outfit : color;
      ctx.beginPath();
      ctx.moveTo(58 + hitLean, 96 + idleBob);
      ctx.lineTo(78 + hitLean, 108 + idleBob);
      ctx.lineTo(72 + hitLean, 168 + idleBob);
      ctx.lineTo(58 + hitLean, 154 + idleBob);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(122 + hitLean, 96 + idleBob);
      ctx.lineTo(102 + hitLean, 108 + idleBob);
      ctx.lineTo(108 + hitLean, 168 + idleBob);
      ctx.lineTo(122 + hitLean, 154 + idleBob);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(90 + hitLean, 92);
      ctx.lineTo(122 + hitLean, 138);
      ctx.lineTo(90 + hitLean, 180);
      ctx.lineTo(58 + hitLean, 138);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = appearance.skin || "#d89d7b";
    ctx.beginPath();
    ctx.arc(90 + hitLean, 58, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = appearance.hair || color;
    if (appearance.hairstyle === "swept" || appearance.hairstyle === "spiked") {
      ctx.beginPath();
      ctx.moveTo(51 + hitLean, 54);
      ctx.quadraticCurveTo(47 + hitLean, 20, 77 + hitLean, 19);
      ctx.quadraticCurveTo(111 + hitLean, 12, 129 + hitLean, 39);
      ctx.lineTo(112 + hitLean, 34);
      ctx.lineTo(91 + hitLean, 42);
      ctx.lineTo(69 + hitLean, 37);
      ctx.lineTo(51 + hitLean, 54);
      ctx.fill();
    } else if (appearance.hairstyle === "short" || appearance.hairstyle === "braided") {
      ctx.beginPath();
      ctx.ellipse(90 + hitLean, 35, 38, 21, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(52 + hitLean, 34, 12, 19);
      ctx.fillRect(116 + hitLean, 34, 12, 19);
    } else {
      ctx.beginPath();
      ctx.arc(90 + hitLean, 49, 40, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    if (appearance.visor) {
      ctx.fillStyle = "rgba(11,23,42,.9)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(55 + hitLean, 49, 70, 20, 7);
      ctx.fill();
      ctx.stroke();
    }
    if (appearance.hairstyle === "spiked") {
      ctx.fillStyle = appearance.hair;
      for (let spike = 0; spike < 5; spike++) {
        ctx.beginPath();
        ctx.moveTo(60 + spike * 13 + hitLean, 37);
        ctx.lineTo(65 + spike * 13 + hitLean, 17 - (spike % 2) * 5);
        ctx.lineTo(75 + spike * 11 + hitLean, 39);
        ctx.closePath(); ctx.fill();
      }
    }

    ctx.fillStyle = "#111";
    if (appearance.sunglasses) {
      ctx.fillStyle = "#10141c";
      ctx.strokeStyle = "#d4e5f5";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(55 + hitLean, 49, 34, 21, 5);
      ctx.roundRect(91 + hitLean, 49, 34, 21, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(86 + hitLean, 55, 9, 4);
    } else {
      ctx.fillRect(102 + hitLean, 58, 10, 4);
      ctx.fillRect(82 + hitLean, 58, 10, 4);
    }
    if (appearance.moustache) {
      ctx.fillStyle = appearance.hair || "#17151c";
      ctx.beginPath();
      ctx.ellipse(81 + hitLean, 78, 13, 5, -0.15, 0, Math.PI * 2);
      ctx.ellipse(100 + hitLean, 78, 13, 5, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    if (appearance.beard) {
      ctx.fillStyle = appearance.hair || "#201a19";
      ctx.beginPath();
      ctx.moveTo(54 + hitLean, 68);
      ctx.quadraticCurveTo(58 + hitLean, 105, 90 + hitLean, 108);
      ctx.quadraticCurveTo(121 + hitLean, 103, 126 + hitLean, 68);
      ctx.lineTo(113 + hitLean, 83);
      ctx.lineTo(90 + hitLean, 91);
      ctx.lineTo(67 + hitLean, 82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(60 + hitLean, 151 + idleBob);
    ctx.lineTo(120 + hitLean, 151 + idleBob);
    ctx.stroke();
    ctx.fillStyle = appearance.shirt || accent;
    ctx.font = "900 18px Arial";
    ctx.textAlign = "center";
    ctx.fillText(appearance.emblem || "", 90 + hitLean, 145 + idleBob);

    ctx.fillStyle = color;
    ctx.lineWidth = 20;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(58 + hitLean, 105);
    ctx.lineTo(victoryPose ? 26 + hitLean : 20 + hitLean - punchReach * 0.2, victoryPose ? 72 : 150);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(122 + hitLean, 105);
    ctx.lineTo(victoryPose ? 154 + hitLean : 158 + hitLean + punchReach, victoryPose ? 72 : this.state === "punch" ? 122 - punchDrive * 10 : 150);
    ctx.stroke();
    ctx.fillStyle = appearance.skin || "#d89d7b";
    ctx.beginPath();
    ctx.arc(victoryPose ? 154 + hitLean : 158 + hitLean + punchReach, victoryPose ? 72 : this.state === "punch" ? 122 - punchDrive * 10 : 150, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(victoryPose ? 26 + hitLean : 20 + hitLean, victoryPose ? 72 : 150, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(75 + hitLean, 180);
    ctx.lineTo(55 + hitLean + walk, 232 + kickLift);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(105 + hitLean, 180);
    ctx.lineTo(this.state === "kick" ? 160 + hitLean : 125 + hitLean - walk, this.state === "kick" ? 190 : 232);
    ctx.stroke();
    ctx.fillStyle = "#e8edf7";
    ctx.fillRect(35 + hitLean + walk, 229 + kickLift, 42, 15);
    ctx.fillRect(this.state === "kick" ? 148 + hitLean : 105 + hitLean - walk, this.state === "kick" ? 182 : 229, 48, 15);

    if (this.blocking) {
      ctx.strokeStyle = "#67e8f9";
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(105, 126, 90, -1.2, 1.2);
      ctx.stroke();
    }
    if (effectsEnabled && this.state === "special") {
      ctx.globalAlpha = 0.7;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 30;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(190, 130, 74, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (effectsEnabled && this.landingFlash > 0) {
      ctx.globalAlpha = this.landingFlash / 0.12;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(90, 245, 60 + (0.12 - this.landingFlash) * 90, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
