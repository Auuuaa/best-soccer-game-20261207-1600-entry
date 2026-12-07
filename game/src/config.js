// Neon Strikers — every tuning number, colour and label in one place.
// The match is played on a fixed 1280x720 logical pitch; the renderer scales
// it to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

// The pitch itself, inside the stadium bowl.
export const PITCH = {
  x: 64,
  y: 112,
  width: 1152,
  height: 540,
  goalDepth: 30,
  goalHalf: 78,
};

// The simulation's fixed step, in seconds: 60 updates a second whatever the
// display's rate.
export const STEP = 1 / 60;

// A full match lasts three minutes of play.
export const MATCH_SECONDS = 180;

// How long the goal celebration and the kickoff pause last.
export const GOAL_SECONDS = 3.5;
export const KICKOFF_SECONDS = 1.2;

export const BALL = {
  radius: 9,
  friction: 0.92, // per second, applied as a power each step
  maxSpeed: 980,
  dribbleGap: 20,
  controlRadius: 30,
  stealRadius: 24,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  aiSpeed: 225,
  keeperSpeed: 250,
  kickPower: 760,
  passPower: 520,
  shootRange: 330,
};

// Colours: neon cyan home side, hot magenta away side, under floodlights.
export const COLORS = {
  home: '#18dcff',
  homeDark: '#0a7fa8',
  away: '#ff4d7e',
  awayDark: '#a81e4a',
  grassA: '#1d9e4b',
  grassB: '#178a3f',
  line: 'rgba(255,255,255,0.92)',
  night: '#0a0e1e',
  standA: '#141a33',
  standB: '#10142a',
  board: '#0d1530',
  gold: '#ffd94d',
};

export const TEAMS = {
  home: { name: 'NEON STRIKERS', short: 'NEO', color: COLORS.home, dark: COLORS.homeDark },
  away: { name: 'SHADOW FC', short: 'SHD', color: COLORS.away, dark: COLORS.awayDark },
};

// Formation spots, as fractions of the pitch, for each role. Home attacks
// right, away attacks left; away spots are mirrored at kickoff.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.26 },
  { role: 'DF', x: 0.22, y: 0.74 },
  { role: 'FW', x: 0.48, y: 0.34 },
  { role: 'FW', x: 0.48, y: 0.66 },
];

export const SHIRT_NUMBERS = [1, 4, 5, 9, 11];
