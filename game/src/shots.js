// Rantai Kata — screenshot presets + bot auto-play.
// Shots are hand-built mid-game snapshots (real words from the lists, a
// valid chain) rendered frozen, so screenshots are stable and readable.
// The bot plays the real game through the same functions a player uses,
// with the seeded RNG, so its result is reproducible.

import {
  createGame,
  startRound,
  selectTile,
  submitCurrent,
  reshuffleRack,
  botSuggestion,
} from "./game.js";
import { render, el } from "./render.js";

function markReady(name) {
  document.title = `shot-${name}`;
}

function presetChain(words) {
  // words: [[word, lang, points], ...] — already a valid chain.
  return words.map(([word, lang, points]) => ({ word, lang, points }));
}

// The 6-word chain used by the play + end shots:
// BUKU -> ULAR -> RUMAH -> HATI -> IKAN -> NASI (each starts with the
// previous word's last letter; points include streak bonuses).
const CHAIN_6 = presetChain([
  ["BUKU", "ID", 40],
  ["ULAR", "ID", 40],
  ["RUMAH", "ID", 60],
  ["HATI", "ID", 60],
  ["IKAN", "ID", 70],
  ["NASI", "ID", 80],
]);

// The 11-word chain used by the play2 shot (level 3, score 910).
// (Written out in full: CHAIN_6 holds objects, not triples, so it cannot
// be spread into presetChain's array input.)
const CHAIN_11 = presetChain([
  ["BUKU", "ID", 40],
  ["ULAR", "ID", 40],
  ["RUMAH", "ID", 60],
  ["HATI", "ID", 60],
  ["IKAN", "ID", 70],
  ["NASI", "ID", 80],
  ["IKUT", "ID", 90],
  ["TIDUR", "ID", 110],
  ["RUSA", "ID", 110],
  ["AYAM", "ID", 120],
  ["MATA", "ID", 130],
]);

function rackFrom(letters, bonusIndex) {
  return letters.split("").map((letter, i) => ({
    letter,
    bonus: i === bonusIndex,
    used: false,
  }));
}

export function applyShot(state, name) {
  if (name === "title") {
    state.mode = "title";
    render(state);
    markReady("title");
    return;
  }
  if (name === "play") {
    state.mode = "playing";
    state.score = 350;
    state.level = 2;
    state.streak = 6;
    state.lives = 3;
    state.chain = CHAIN_6;
    state.used = new Set(CHAIN_6.map((c) => c.word));
    state.required = "I";
    state.timeMax = 19;
    state.timeLeft = 14;
    state.reshuffles = 2;
    state.wordsPlayed = 6;
    state.longestWord = "RUMAH";
    state.rack = rackFrom("INDAHSTR", 2);
    state.current = [0, 1, 2, 3, 4]; // INDAH, gold D in hand
    for (const i of state.current) state.rack[i].used = true;
    state.feedback = "✓ NASI (ID) +80  Huruf berikut: I";
    state.feedbackKind = "good";
    render(state);
    markReady("play");
    return;
  }
  if (name === "play2") {
    state.mode = "playing";
    state.score = 910;
    state.level = 3;
    state.streak = 11;
    state.lives = 2;
    state.chain = CHAIN_11;
    state.used = new Set(CHAIN_11.map((c) => c.word));
    state.required = "A";
    state.timeMax = 18;
    state.timeLeft = 9;
    state.reshuffles = 1;
    state.wordsPlayed = 11;
    state.longestWord = "TIDUR";
    state.rack = rackFrom("AIRKLOPS", 1);
    state.current = [0, 1, 2]; // AIR, gold I in hand
    for (const i of state.current) state.rack[i].used = true;
    state.feedback = "✓ MATA (ID) +130 — NAIK LEVEL 3! Timer makin cepat. Huruf berikut: A";
    state.feedbackKind = "good";
    render(state);
    markReady("play2");
    return;
  }
  if (name === "end") {
    state.mode = "over";
    state.score = 910;
    state.level = 3;
    state.streak = 0;
    state.lives = 0;
    state.chain = CHAIN_11;
    state.used = new Set(CHAIN_11.map((c) => c.word));
    state.wordsPlayed = 11;
    state.longestWord = "TIDUR";
    state.reason = "Waktu habis! Tidak ada kata untuk huruf A.";
    render(state);
    markReady("end");
    return;
  }
  render(state);
}

// Auto-play: every step, take the first playable word for the required
// letter; reshuffle when stuck; let the timer run a life out when the rack
// cannot be fixed. Stops at 15 accepted words or game over.
export function runBot(state, refresh) {
  if (state.mode === "title") startRound(state);
  refresh();
  let accepted = 0;
  const timer = setInterval(() => {
    if (state.mode !== "playing" || accepted >= 15) {
      clearInterval(timer);
      window.RK_DEBUG.botResult = {
        score: state.score,
        words: state.wordsPlayed,
        level: state.level,
        lives: state.lives,
        chain: state.chain.map((c) => c.word),
        over: state.mode === "over",
      };
      document.title = "bot-done";
      refresh();
      return;
    }
    const word = botSuggestion(state);
    if (word) {
      for (const ch of word) {
        for (let i = 0; i < state.rack.length; i += 1) {
          if (!state.rack[i].used && state.rack[i].letter === ch) {
            selectTile(state, i);
            break;
          }
        }
      }
      const res = submitCurrent(state);
      if (res.ok) accepted += 1;
      refresh();
      return;
    }
    if (state.reshuffles > 0) {
      reshuffleRack(state);
      refresh();
    }
    // Otherwise wait: the timer will cost a life and deal a fresh rack.
  }, 350);
}

export function freshStateForTest() {
  return createGame;
}
