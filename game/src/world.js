// Neon Strikers — the match simulation: 5v5, one player-controlled striker,
// AI teammates and opponents, dribbling, passing, shooting, tackles, goals,
// a three-minute clock and the kickoff / goal / full-time flow. Everything
// runs on a fixed step so a seeded replay is deterministic.

import {
  BALL,
  COLORS,
  FORMATION,
  GOAL_SECONDS,
  KICKOFF_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  SHIRT_NUMBERS,
  STEP,
  TEAMS,
} from './config.js';
import { makeRng, range } from './random.js';

const CENTER_X = PITCH.x + PITCH.width / 2;
const CENTER_Y = PITCH.y + PITCH.height / 2;
const GOAL_TOP = CENTER_Y - PITCH.goalHalf;
const GOAL_BOTTOM = CENTER_Y + PITCH.goalHalf;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, index, spot) {
  const attackingRight = team === 'home';
  const fx = attackingRight ? spot.x : 1 - spot.x;
  const x = PITCH.x + fx * PITCH.width;
  const y = PITCH.y + spot.y * PITCH.height;
  return {
    team,
    role: spot.role,
    num: SHIRT_NUMBERS[index],
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    faceX: attackingRight ? 1 : -1,
    faceY: 0,
    controlled: false,
    kickCooldown: 0,
    holdT: 0,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < FORMATION.length; i += 1) {
      players.push(makePlayer(team, i, FORMATION[i]));
    }
  }
  // The player controls the home number 9.
  const controlled = players.find((p) => p.team === 'home' && p.num === 9);
  controlled.controlled = true;

  const world = {
    rng,
    seed,
    players,
    controlled,
    ball: { x: CENTER_X, y: CENTER_Y, vx: 0, vy: 0, carrier: null, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'title',
    phaseT: 0,
    scorer: null,
    confetti: [],
    crowd: 0.25,
    events: [],
    stats: { shots: 0, passes: 0, goals: 0 },
    demo: false,
  };
  placeForKickoff(world, 'home');
  return world;
}

function placeForKickoff(world, kickoffTeam) {
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.kickCooldown = 0;
    p.holdT = 0;
  }
  // The kickoff team's forwards stand either side of the ball at the spot.
  const kickers = world.players.filter((p) => p.team === kickoffTeam && p.role === 'FW');
  kickers[0].x = CENTER_X - 34;
  kickers[0].y = CENTER_Y - 18;
  kickers[1].x = CENTER_X + 34;
  kickers[1].y = CENTER_Y + 18;
  world.ball.x = CENTER_X;
  world.ball.y = CENTER_Y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.carrier = kickoffTeam === 'home' ? world.controlled : kickers[0];
  world.ball.lastTouch = kickoffTeam;
}

function goalMouth(team) {
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function spawnConfetti(world, atRight) {
  const gx = atRight ? PITCH.x + PITCH.width : PITCH.x;
  const palette = [COLORS.home, COLORS.away, COLORS.gold, '#ffffff', '#7dff8a'];
  for (let i = 0; i < 180; i += 1) {
    world.confetti.push({
      x: gx + range(world.rng, -30, 30),
      y: CENTER_Y + range(world.rng, -90, 90),
      vx: range(world.rng, -160, 160) + (atRight ? -140 : 140),
      vy: range(world.rng, -320, -60),
      color: palette[Math.floor(world.rng() * palette.length)],
      size: range(world.rng, 4, 9),
      spin: range(world.rng, -6, 6),
      angle: range(world.rng, 0, Math.PI * 2),
      life: range(world.rng, 1.2, 2.4),
    });
  }
}

function onGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.stats.goals += 1;
  const scorer = world.ball.lastTouch === scoringTeam
    ? world.players.find((p) => p.team === scoringTeam && p.role === 'FW')
    : null;
  world.scorer = {
    team: scoringTeam,
    name: scoringTeam === 'home' ? 'NEON STRIKERS' : 'SHADOW FC',
    num: scorer ? scorer.num : 9,
  };
  world.phase = 'goal';
  world.phaseT = 0;
  world.ball.carrier = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.crowd = 1;
  world.events.push('goal');
  spawnConfetti(world, scoringTeam === 'home');
}

function kickBall(world, player, tx, ty, power) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  ball.carrier = null;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.35;
  world.events.push('kick');
}

function tryShoot(world, player, aimX, aimY) {
  const ball = world.ball;
  const isCarrier = ball.carrier === player;
  const nearBall = !ball.carrier && dist(player.x, player.y, ball.x, ball.y) < 46;
  if (!isCarrier && !nearBall) return false;
  const goalX = goalMouth(player.team);
  // Aim at the mouse when the human shoots; the AI aims at the far post.
  const tx = aimX !== null && aimX !== undefined ? aimX : goalX;
  const ty = aimY !== null && aimY !== undefined ? aimY : CENTER_Y + (world.rng() < 0.5 ? -46 : 46);
  const power = PLAYER.kickPower * (isCarrier ? 1 : 0.85);
  kickBall(world, player, tx, ty, power);
  world.stats.shots += 1;
  return true;
}

function tryPass(world, player) {
  const ball = world.ball;
  if (ball.carrier !== player) return false;
  const mates = world.players.filter((p) => p.team === player.team && p !== player);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const d = dist(player.x, player.y, mate.x, mate.y);
    if (d < 60 || d > 560) continue;
    // Prefer a mate upfield, in space, roughly where the player faces.
    const fx = player.faceX;
    const upfield = (mate.x - player.x) * fx;
    const score = upfield * 1.2 - d * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the pass slightly ahead of the receiver's run.
  const lead = 26;
  const tx = best.x + best.vx * 0.12 + (best.x - player.x > 0 ? lead : -lead) * 0.4;
  const ty = best.y + best.vy * 0.12;
  kickBall(world, player, tx, ty, PLAYER.passPower);
  world.stats.passes += 1;
  world.events.push('pass');
  return true;
}

function nearestToBall(world, team, maxD) {
  let best = null;
  let bestD = maxD;
  for (const p of world.players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, len * 6);
  p.vx += ((dx / len) * want - p.vx) * Math.min(1, dt * 10);
  p.vy += ((dy / len) * want - p.vy) * Math.min(1, dt * 10);
  if (Math.hypot(p.vx, p.vy) > 12) {
    p.faceX = p.vx / Math.hypot(p.vx, p.vy);
    p.faceY = p.vy / Math.hypot(p.vx, p.vy);
  }
}

function aiThink(world, p, dt) {
  const ball = world.ball;
  const attackingRight = p.team === 'home';
  const dir = attackingRight ? 1 : -1;
  const goalX = goalMouth(p.team);
  const ballD = dist(p.x, p.y, ball.x, ball.y);

  if (p.role === 'GK') {
    // Guard the line, shuffle with the ball, and punt it clear when it lands
    // at the keeper's feet.
    const gx = p.homeX;
    const gy = clamp(ball.y, GOAL_TOP - 40, GOAL_BOTTOM + 40);
    if (ball.carrier === p) {
      p.holdT += dt;
      if (p.holdT > 0.7) {
        kickBall(world, p, CENTER_X + dir * 320, CENTER_Y + (world.rng() - 0.5) * 300, 620);
      }
      return;
    }
    moveToward(p, gx, gy, PLAYER.keeperSpeed, dt);
    return;
  }

  if (ball.carrier === p) {
    // Dribble at the goal; shoot in range, pass when crowded.
    const goalD = dist(ball.x, ball.y, goalX, CENTER_Y);
    const presser = nearestToBall(world, p.team === 'home' ? 'away' : 'home', 60);
    if (goalD < PLAYER.shootRange && world.rng() < dt * 2.2) {
      tryShoot(world, p, null, null);
      return;
    }
    if (presser && world.rng() < dt * 0.9) {
      tryPass(world, p);
      return;
    }
    moveToward(p, goalX, CENTER_Y + (p.y - CENTER_Y) * 0.4, PLAYER.aiSpeed, dt);
    return;
  }

  const chaser = nearestToBall(world, p.team, Infinity);
  const ballFree = !ball.carrier;
  const foeCarrier = ball.carrier && ball.carrier.team !== p.team;
  if ((ballFree || foeCarrier) && chaser === p) {
    // Closest to the ball: go and win it.
    moveToward(p, ball.x, ball.y, PLAYER.aiSpeed * 1.08, dt);
    return;
  }

  if (ball.carrier && ball.carrier.team === p.team) {
    // A teammate has it: spread out upfield and offer a passing lane.
    const spotX = p.homeX + dir * 90;
    const spotY = clamp(p.homeY + (ball.y - CENTER_Y) * 0.35, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    moveToward(p, spotX, spotY, PLAYER.aiSpeed * 0.85, dt);
    return;
  }

  // Hold shape, shading toward the ball.
  const pull = p.role === 'FW' ? 0.42 : 0.22;
  const spotX = p.homeX + (ball.x - p.homeX) * pull;
  const spotY = clamp(p.homeY + (ball.y - p.homeY) * pull, PITCH.y + 26, PITCH.y + PITCH.height - 26);
  moveToward(p, spotX, spotY, PLAYER.aiSpeed * 0.8, dt);
}

/** The demo autopilot that drives the controlled striker in shot scenes. */
function autopilot(world, dt) {
  const p = world.controlled;
  const ball = world.ball;
  const goalX = goalMouth('home');
  if (ball.carrier === p) {
    const goalD = dist(ball.x, ball.y, goalX, CENTER_Y);
    if (goalD < PLAYER.shootRange) {
      tryShoot(world, p, goalX, CENTER_Y + (world.rng() < 0.5 ? -52 : 52));
    } else {
      moveToward(p, goalX, CENTER_Y + (p.y - CENTER_Y) * 0.3, PLAYER.aiSpeed * 1.05, dt);
    }
    return;
  }
  moveToward(p, ball.x, ball.y, PLAYER.aiSpeed * 1.12, dt);
}

function separatePlayers(world) {
  const ps = world.players;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 4;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + c.faceX * BALL.dribbleGap;
    ball.y = c.y + c.faceY * BALL.dribbleGap;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // A slow ball at a player's feet is controlled; a fast one deflects.
  for (const p of world.players) {
    if (p.kickCooldown > 0) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < BALL.controlRadius && Math.hypot(ball.vx, ball.vy) < 300) {
      ball.carrier = p;
      ball.lastTouch = p.team;
      p.holdT = 0;
      break;
    }
    if (d < PLAYER.radius + BALL.radius && Math.hypot(ball.vx, ball.vy) >= 300) {
      const nx = (ball.x - p.x) / (d || 1);
      const ny = (ball.y - p.y) / (d || 1);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.55;
        ball.vy *= 0.55;
        ball.lastTouch = p.team;
        world.events.push('bounce');
      }
    }
  }

  // Goal detection first, then the walls: a ball inside the mouth that
  // crosses the line is a goal; anywhere else it bounces back in.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.x - BALL.radius <= PITCH.x) {
    if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
      onGoal(world, 'away');
      return;
    }
    ball.x = PITCH.x + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.65;
    if (speed > 240) world.events.push('bounce');
  }
  if (ball.x + BALL.radius >= PITCH.x + PITCH.width) {
    if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) {
      onGoal(world, 'home');
      return;
    }
    ball.x = PITCH.x + PITCH.width - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.65;
    if (speed > 240) world.events.push('bounce');
  }
  if (ball.y - BALL.radius <= PITCH.y) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.65;
    if (speed > 240) world.events.push('bounce');
  }
  if (ball.y + BALL.radius >= PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.65;
    if (speed > 240) world.events.push('bounce');
  }
}

function stepTackles(world, dt) {
  const ball = world.ball;
  if (!ball.carrier) return;
  const carrier = ball.carrier;
  const foes = world.players.filter((p) => p.team !== carrier.team);
  for (const foe of foes) {
    if (foe.kickCooldown > 0) continue;
    if (dist(foe.x, foe.y, carrier.x, carrier.y) < BALL.stealRadius) {
      // A standing tackle pokes the ball loose; the keeper holds on tighter.
      const chance = (carrier.role === 'GK' ? 0.35 : 1.15) * dt;
      if (world.rng() < chance) {
        const angle = world.rng() * Math.PI * 2;
        ball.vx = Math.cos(angle) * 230;
        ball.vy = Math.sin(angle) * 230;
        ball.carrier = null;
        ball.lastTouch = foe.team;
        foe.kickCooldown = 0.4;
        world.events.push('bounce');
        return;
      }
    }
  }
}

function updateConfetti(world, dt) {
  for (const c of world.confetti) {
    c.life -= dt;
    c.vy += 420 * dt;
    c.vx *= 1 - 0.6 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < 720);
}

export function startMatch(world) {
  world.phase = 'kickoff';
  world.phaseT = 0;
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  world.stats = { shots: 0, passes: 0, goals: 0 };
  world.scorer = null;
  world.confetti = [];
  placeForKickoff(world, 'home');
  world.events.push('whistle1');
}

export function step(world, input, dt) {
  world.events.length = 0;
  const ball = world.ball;

  if (world.phase === 'goal') {
    world.phaseT += dt;
    updateConfetti(world, dt);
    world.crowd = Math.max(0.3, world.crowd - dt * 0.25);
    for (const p of world.players) {
      // The scorer runs to the corner flag; everyone else jogs back.
      if (world.scorer && p.team === world.scorer.team && p.role === 'FW' && p.num === world.scorer.num) {
        moveToward(p, PITCH.x + PITCH.width - 40, PITCH.y + 40, PLAYER.aiSpeed, dt);
      } else {
        moveToward(p, p.homeX, p.homeY, PLAYER.aiSpeed * 0.7, dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    separatePlayers(world);
    if (world.phaseT >= GOAL_SECONDS) {
      const conceding = world.scorer.team === 'home' ? 'away' : 'home';
      placeForKickoff(world, conceding);
      world.phase = 'kickoff';
      world.phaseT = 0;
      world.scorer = null;
    }
    return;
  }

  if (world.phase === 'fulltime') {
    updateConfetti(world, dt);
    world.crowd = Math.max(0.2, world.crowd - dt * 0.1);
    return;
  }

  if (world.phase === 'title') return;

  if (world.phase === 'kickoff') {
    world.phaseT += dt;
    if (world.phaseT >= KICKOFF_SECONDS) {
      world.phase = 'play';
      world.phaseT = 0;
    }
    return;
  }

  // Phase 'play': the clock runs and the match is live.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.phase = 'fulltime';
    world.phaseT = 0;
    ball.carrier = null;
    ball.vx = 0;
    ball.vy = 0;
    world.crowd = 0.85;
    world.events.push('whistle3');
    spawnConfetti(world, world.score.home >= world.score.away);
    return;
  }

  // The controlled striker: human input, or the autopilot in demo mode.
  const me = world.controlled;
  me.kickCooldown = Math.max(0, me.kickCooldown - dt);
  if (world.demo) {
    autopilot(world, dt);
  } else if (input) {
    const speed = input.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    me.vx += ((input.moveX * speed) - me.vx) * Math.min(1, dt * 12);
    me.vy += ((input.moveY * speed) - me.vy) * Math.min(1, dt * 12);
    if (Math.hypot(me.vx, me.vy) > 12) {
      me.faceX = me.vx / Math.hypot(me.vx, me.vy);
      me.faceY = me.vy / Math.hypot(me.vx, me.vy);
    }
    if (input.shootPressed) {
      const aimX = input.mouseInside ? input.mouseX : null;
      const aimY = input.mouseInside ? input.mouseY : null;
      tryShoot(world, me, aimX, aimY);
    }
    if (input.passPressed) tryPass(world, me);
  }

  for (const p of world.players) {
    if (p.controlled) continue;
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    aiThink(world, p, dt);
  }

  for (const p of world.players) {
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 20, PITCH.x + PITCH.width + 20);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 20, PITCH.y + PITCH.height + 20);
  }
  separatePlayers(world);
  stepTackles(world, dt);
  stepBall(world, dt);

  // The crowd gets louder near the ball's action and after big moments.
  const action = ball.carrier ? 0.55 : Math.min(1, Math.hypot(ball.vx, ball.vy) / 700);
  world.crowd += (0.25 + action * 0.5 - world.crowd) * Math.min(1, dt * 0.8);
}

// Re-exported for the renderer.
export { CENTER_X, CENTER_Y, GOAL_TOP, GOAL_BOTTOM, STEP };
