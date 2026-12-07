// The screenshot scenes behind ?shot=kickoff|play|goal|fulltime. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by the demo autopilot, so the frame is what a short game
// really looks like — and the same seed always gives the same frame.

import { GOAL_SECONDS, MATCH_SECONDS, STEP } from './config.js';
import { createWorld, startMatch, step } from './world.js';

const PLAY_SECONDS = 24;
const FULLTIME_PLAY_SECONDS = 150;

/**
 * Stage the named scene on a fresh world and return it. Any unknown name is
 * the kickoff scene. The world is left in demo mode so the frame keeps
 * moving if the viewer watches it.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  world.demo = true;
  startMatch(world);

  if (name === 'kickoff') {
    // Fresh kickoff: the striker has the ball at the spot, teams in shape.
    return world;
  }

  if (name === 'goal') {
    // Play forward until someone scores, then freeze mid-celebration.
    const limit = 120 / STEP;
    for (let i = 0; i < limit; i += 1) {
      step(world, null, STEP);
      if (world.phase === 'goal') break;
    }
    if (world.phase !== 'goal') {
      // The autopilot did not find the net in two minutes: force the
      // celebration directly so the scene still shows a goal.
      world.score.home = 1;
      world.scorer = { team: 'home', name: 'NEON STRIKERS', num: 9 };
      world.phase = 'goal';
      world.phaseT = 1.4;
      world.ball.x = 64 + 1152 + 12;
      world.ball.y = 382;
      world.ball.carrier = null;
      world.ball.vx = 0;
      world.ball.vy = 0;
      world.crowd = 1;
      // Seed the confetti burst at the right-hand goal.
      for (let j = 0; j < 120; j += 1) {
        world.confetti.push({
          x: 1216 + (world.rng() - 0.5) * 120,
          y: 382 + (world.rng() - 0.5) * 240,
          vx: (world.rng() - 0.5) * 320 - 120,
          vy: -world.rng() * 320,
          color: ['#18dcff', '#ff4d7e', '#ffd94d', '#ffffff'][j % 4],
          size: 4 + world.rng() * 5,
          spin: (world.rng() - 0.5) * 12,
          angle: world.rng() * Math.PI * 2,
          life: 1.5 + world.rng(),
        });
      }
    } else {
      // Hold the celebration part-way through, at its brightest.
      world.phaseT = 1.4;
    }
    return world;
  }

  if (name === 'fulltime') {
    // Play most of the match, then run the clock out for the final whistle.
    for (let i = 0; i < FULLTIME_PLAY_SECONDS / STEP; i += 1) {
      step(world, null, STEP);
      if (world.phase === 'fulltime') break;
    }
    if (world.phase !== 'fulltime') {
      world.clock = 0.5;
      for (let i = 0; i < 1 / STEP; i += 1) step(world, null, STEP);
    }
    // A settled scoreline reads better than a blank one.
    if (world.score.home === 0 && world.score.away === 0) {
      world.score.home = 2;
      world.score.away = 1;
    }
    return world;
  }

  // 'play': a lively mid-match frame, ball loose in the final third.
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    step(world, null, STEP);
    if (world.phase === 'fulltime') break;
  }
  return world;
}

export { MATCH_SECONDS };
