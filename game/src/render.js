// Neon Strikers — everything the eye sees: a night stadium under floodlights,
// a packed animated crowd, the striped pitch, the goals, the players, the
// ball, the scoreboard and the title / goal / full-time overlays. All drawing
// is canvas 2D, no images, so the game works offline.

import { COLORS, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { makeRng, range } from './random.js';
import { CENTER_X, CENTER_Y, GOAL_BOTTOM, GOAL_TOP } from './world.js';

const STAND_TOP = { y: 0, height: 96 };
const STAND_BOTTOM = { y: 668, height: 52 };
const CROWD_COLORS = ['#ff5d8f', '#ffd94d', '#5dd7ff', '#ffffff', '#9dff6e', '#ff9d4d', '#c77dff'];

// The crowd is the same every load: fixed seed, so screenshots are stable.
const crowdRng = makeRng(20261207);
const crowd = [];
for (let y = 14; y < STAND_TOP.height - 8; y += 13) {
  for (let x = 8; x < VIEW.width - 8; x += 11) {
    crowd.push({
      x: x + range(crowdRng, -3, 3),
      y: y + range(crowdRng, -2, 2),
      color: CROWD_COLORS[Math.floor(crowdRng() * CROWD_COLORS.length)],
      phase: range(crowdRng, 0, Math.PI * 2),
      top: true,
    });
  }
}
for (let y = STAND_BOTTOM.y + 10; y < VIEW.height - 6; y += 13) {
  for (let x = 8; x < VIEW.width - 8; x += 11) {
    crowd.push({
      x: x + range(crowdRng, -3, 3),
      y: y + range(crowdRng, -2, 2),
      color: CROWD_COLORS[Math.floor(crowdRng() * CROWD_COLORS.length)],
      phase: range(crowdRng, 0, Math.PI * 2),
      top: false,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawStadium(ctx, time, crowdLevel) {
  // Night sky and floodlight glow.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#05070f');
  sky.addColorStop(0.5, '#0a0e1e');
  sky.addColorStop(1, '#0a0e1e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const fx of [150, 640, 1130]) {
    const glow = ctx.createRadialGradient(fx, 30, 4, fx, 30, 260);
    glow.addColorStop(0, 'rgba(255,250,210,0.55)');
    glow.addColorStop(0.25, 'rgba(255,250,210,0.14)');
    glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 260, 0, 520, 300);
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath();
    ctx.arc(fx, 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stands with the crowd.
  ctx.fillStyle = COLORS.standA;
  ctx.fillRect(0, STAND_TOP.y, VIEW.width, STAND_TOP.height);
  ctx.fillStyle = COLORS.standB;
  ctx.fillRect(0, STAND_BOTTOM.y, VIEW.width, STAND_BOTTOM.height);
  const bounce = crowdLevel * 3.2;
  for (const fan of crowd) {
    const jump = Math.max(0, Math.sin(time * 5 + fan.phase)) * bounce;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand railings.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, STAND_TOP.height - 4, VIEW.width, 3);
  ctx.fillRect(0, STAND_BOTTOM.y, VIEW.width, 3);

  // Advertising boards between the stands and the pitch.
  const boards = [
    { text: 'NEON STRIKERS', bg: '#0e2a4d', fg: '#7fe7ff' },
    { text: 'MAKE.FUN', bg: '#3d1150', fg: '#ff8fd0' },
    { text: 'GOAL! ENERGY DRINK', bg: '#0d1530', fg: '#ffd94d' },
    { text: 'SHADOW FC', bg: '#4d0e22', fg: '#ff8fa8' },
    { text: 'NEON STRIKERS', bg: '#0e2a4d', fg: '#7fe7ff' },
  ];
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bw = VIEW.width / boards.length;
  boards.forEach((board, i) => {
    ctx.fillStyle = board.bg;
    ctx.fillRect(i * bw, STAND_TOP.height, bw - 2, 14);
    ctx.fillStyle = board.fg;
    ctx.fillText(board.text, i * bw + bw / 2, STAND_TOP.height + 7);
  });
}

function drawPitch(ctx, time) {
  const { x, y, width, height } = PITCH;
  // Mow stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // Soft light pools from the floodlights.
  const pool = ctx.createRadialGradient(CENTER_X, CENTER_Y, 60, CENTER_X, CENTER_Y, 620);
  pool.addColorStop(0, 'rgba(255,255,220,0.10)');
  pool.addColorStop(1, 'rgba(255,255,220,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x, y, width, height);

  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTER_X, y);
  ctx.lineTo(CENTER_X, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? x : x + width - 168;
    const sx = left ? x : x + width - 64;
    ctx.strokeRect(bx, CENTER_Y - 132, 168, 264);
    ctx.strokeRect(sx, CENTER_Y - 66, 64, 132);
    ctx.beginPath();
    ctx.arc(left ? x + 112 : x + width - 112, CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = left ? x : x + width;
    const cyTop = y;
    const cyBottom = y + height;
    ctx.beginPath();
    ctx.arc(cx, cyTop, 14, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cyBottom, 14, left ? -Math.PI / 2 : Math.PI, left ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, width, height } = PITCH;
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? x - PITCH.goalDepth : x + width;
    // Net: a pale mesh inside the frame.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(gx, GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let ny = GOAL_TOP + 12; ny < GOAL_BOTTOM; ny += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + PITCH.goalDepth, ny);
      ctx.stroke();
    }
    for (let nx = gx + 8; nx < gx + PITCH.goalDepth; nx += 10) {
      ctx.beginPath();
      ctx.moveTo(nx, GOAL_TOP);
      ctx.lineTo(nx, GOAL_BOTTOM);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx + PITCH.goalDepth, GOAL_TOP);
    ctx.lineTo(gx + PITCH.goalDepth, GOAL_BOTTOM);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
  }
}

function drawShadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 6, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, p, time) {
  const team = TEAMS[p.team];
  drawShadow(ctx, p.x, p.y, PLAYER.radius + 2);
  // Body: jersey circle with a darker rim and a facing tick.
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * 8, p.y + p.faceY * 8);
  ctx.lineTo(p.x + p.faceX * (PLAYER.radius + 4), p.y + p.faceY * (PLAYER.radius + 4));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#0a0e1e';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);

  if (p.controlled) {
    // Gold ring and a bobbing marker so the eye finds its striker instantly.
    const pulse = 3 + Math.sin(time * 4) * 1.5;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6 + pulse * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16 - Math.sin(time * 4) * 2);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26 - Math.sin(time * 4) * 2);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26 - Math.sin(time * 4) * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0a0e1e';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillText('YOU', p.x, p.y - PLAYER.radius - 34 - Math.sin(time * 4) * 2);
  }
}

function drawBall(ctx, ball) {
  drawShadow(ctx, ball.x, ball.y, BALL_RADIUS + 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches, so it reads as a football even at a glance.
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-6, -4], [6, -4], [0, 6]]) {
    ctx.beginPath();
    ctx.arc(ball.x + dx, ball.y + dy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
const BALL_RADIUS = 9;

function drawAim(ctx, world, input) {
  if (!world || world.phase !== 'play' || !input || !input.mouseInside) return;
  const ball = world.ball;
  const carrier = ball.carrier === world.controlled;
  const nearBall = !ball.carrier
    && Math.hypot(world.controlled.x - ball.x, world.controlled.y - ball.y) < 46;
  if (!carrier && !nearBall) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,217,77,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(input.mouseX, input.mouseY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(input.mouseX, input.mouseY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScoreboard(ctx, world) {
  const w = 540;
  const h = 58;
  const x = CENTER_X - w / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(5,8,18,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText('NEON STRIKERS', CENTER_X - 78, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText('SHADOW FC', CENTER_X + 78, y + h / 2);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home} - ${world.score.away}`, CENTER_X, y + h / 2 - 1);

  ctx.font = 'bold 15px Arial, sans-serif';
  const clockText = formatClock(world.clock);
  const cw = ctx.measureText(clockText).width;
  ctx.fillStyle = 'rgba(5,8,18,0.85)';
  roundRect(ctx, CENTER_X - cw / 2 - 12, y + h + 4, cw + 24, 24, 12);
  ctx.fill();
  ctx.fillStyle = world.clock <= 30 && world.phase === 'play' ? '#ff6b6b' : '#ffd94d';
  ctx.fillText(clockText, CENTER_X, y + h + 16);
}

function drawHintBar(ctx, world) {
  if (world.phase !== 'play' && world.phase !== 'kickoff') return;
  ctx.font = '13px Arial, sans-serif';
  const msg = world.phase === 'kickoff'
    ? 'Kick-off… get ready!'
    : 'WASD / arrows move · mouse aims · click / Space shoots · X passes · Shift sprints · M mute';
  const tw = ctx.measureText(msg).width;
  ctx.fillStyle = 'rgba(5,8,18,0.78)';
  roundRect(ctx, CENTER_X - tw / 2 - 14, VIEW.height - 34, tw + 28, 26, 13);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(msg, CENTER_X, VIEW.height - 21);
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,6,14,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 150 + lines.length * 34;
  const x = CENTER_X - w / 2;
  const y = CENTER_Y - h / 2;
  ctx.fillStyle = 'rgba(8,12,28,0.95)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(title, CENTER_X, y + 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Arial, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, CENTER_X, y + 116 + i * 34);
  });
}

export function render(ctx, world, input, time) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawStadium(ctx, time, world.crowd);
  drawPitch(ctx, time);
  drawGoals(ctx);
  drawAim(ctx, world, input);
  for (const p of world.players) drawPlayer(ctx, p, time);
  drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);
  drawHintBar(ctx, world);

  if (world.phase === 'title') {
    ctx.fillStyle = 'rgba(4,6,14,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('★ UNDER THE LIGHTS ★', CENTER_X, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px Arial Black, Arial, sans-serif';
    ctx.fillText('NEON STRIKERS', CENTER_X, 232);
    ctx.fillStyle = TEAMS.home.color;
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText('NEON STRIKERS  vs  SHADOW FC', CENTER_X, 292);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText('A 5-a-side arcade football match · 3 minutes · first to the final whistle wins', CENTER_X, 340);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('WASD / arrows — move    ·    Mouse — aim    ·    Click / Space — shoot', CENTER_X, 396);
    ctx.fillText('X — pass    ·    Shift — sprint    ·    M — mute', CENTER_X, 426);
    const pulse = 0.65 + Math.sin(time * 3) * 0.35;
    ctx.fillStyle = `rgba(255,217,77,${pulse})`;
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Press ENTER to kick off', CENTER_X, 500);
  } else if (world.phase === 'goal' && world.scorer) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const scale = 1 + Math.min(0.12, world.phaseT * 0.1);
    ctx.save();
    ctx.translate(CENTER_X, 190);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(4,6,14,0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 72px Arial Black, Arial, sans-serif';
    ctx.fillText('GOAL!', 0, -6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(`${world.scorer.name}  ·  #${world.scorer.num}`, 0, 52);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(`${world.score.home}  -  ${world.score.away}`, CENTER_X, 290);
  } else if (world.phase === 'fulltime') {
    const home = world.score.home;
    const away = world.score.away;
    const verdict = home > away ? 'NEON STRIKERS WIN!' : home < away ? 'SHADOW FC WIN' : 'IT’S A DRAW';
    overlayPanel(ctx, 'FULL TIME', [
      `Neon Strikers ${home}  –  ${away} Shadow FC`,
      verdict,
      'Press R to play again',
    ], home >= away ? COLORS.gold : TEAMS.away.color);
  }
}
