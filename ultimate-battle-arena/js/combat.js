import { rectanglesOverlap } from "./collision.js";

export const ATTACKS = {
  punch: {
    damage: 8,
    reach: 78,
    cooldown: 0.32,
    duration: 0.34,
    activeStart: 0.1,
    activeEnd: 0.22,
    knockback: 34,
    energy: 7,
    hitHeight: 78,
    sound: "punchHit"
  },
  kick: {
    damage: 12,
    reach: 112,
    cooldown: 0.62,
    duration: 0.48,
    activeStart: 0.16,
    activeEnd: 0.33,
    knockback: 58,
    energy: 10,
    hitHeight: 112,
    sound: "kickHit"
  },
  special: {
    damage: 22,
    reach: 150,
    cooldown: 2.2,
    duration: 0.7,
    activeStart: 0.26,
    activeEnd: 0.48,
    knockback: 105,
    energy: 0,
    hitHeight: 132,
    sound: "specialHit"
  }
};

export function getAttackHitbox(attacker, attack) {
  const body = attacker.bodyBox;
  const width = attack.reach;
  const y = attacker.y + (attack.offsetY || 48);
  return {
    x: attacker.facing > 0 ? body.x + body.width : body.x - width,
    y,
    width,
    height: attack.hitHeight || 80
  };
}

export function attackIsInRange(attacker, defender, attack) {
  const attackerCenter = attacker.x + attacker.width / 2;
  const defenderCenter = defender.x + defender.width / 2;
  const facesOpponent = attacker.facing > 0
    ? defenderCenter > attackerCenter
    : defenderCenter < attackerCenter;

  return facesOpponent && rectanglesOverlap(getAttackHitbox(attacker, attack), defender.bodyBox);
}
