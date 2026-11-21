// config.js — tuning constants for Nightshade: The Ember Gallery Heist.
export const TILE = 40;
export const COLS = 24;
export const ROWS = 15;
export const VIEW_W = COLS * TILE; // 960
export const VIEW_H = ROWS * TILE; // 600

export const PLAYER_RADIUS = 13;
export const PLAYER_WALK_SPEED = 132;
export const PLAYER_SNEAK_SPEED = 68;
export const PLAYER_NOISE_RADIUS = 110; // running footsteps heard this far
export const PLAYER_NOISE_INTERVAL = 0.42; // seconds between footstep pings

export const GUARD_PATROL_SPEED = 56;
export const GUARD_INVESTIGATE_SPEED = 78;
export const GUARD_CHASE_SPEED = 108;
export const GUARD_VIEW_RANGE = 175;
export const GUARD_VIEW_HALF_ANGLE = 0.61; // ~35 degrees
export const GUARD_HEAR_RANGE = 150;
export const GUARD_CATCH_RADIUS = 20;
export const GUARD_BUSH_SPOT_RANGE = 46; // a guard this close spots you even in a bush

export const DETECT_FILL_RATE = 1.35; // per second at point blank
export const DETECT_DECAY_RATE = 0.55;
export const ALARM_HOLD_TIME = 1.6; // seconds of chase after losing sight
export const SEARCH_TIME = 4.0; // seconds a guard searches the last-seen spot

export const PEBBLES_PER_LEVEL = 5;
export const PEBBLE_COOLDOWN = 1.2;
export const PEBBLE_THROW_RANGE = 320;
export const PEBBLE_NOISE_RADIUS = 130;

export const LIVES_START = 3;
export const SCORE_LEVEL_BASE = 1000;
export const SCORE_SHARD = 150;
export const SCORE_GHOST_BONUS = 500;
export const SCORE_TIME_BONUS_PER_SEC = 10;
