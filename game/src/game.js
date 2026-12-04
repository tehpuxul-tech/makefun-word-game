// Rantai Kata — pure game logic (no DOM here, so it is easy to test).
// A round is a chain of words: every word must start with the last letter
// of the previous word, and must be built from the 8 tiles on the rack.
// One tile per rack glows gold (bonus ★, +50). Each accepted word resets a
// per-word timer that shrinks as the level rises. Three lives: a wrong word
// or a timeout costs one.

import { drawLetter, findWord, isKnownWord, wordLanguage } from "./words.js";

export const RACK_SIZE = 8;
export const MAX_LIVES = 3;
export const MAX_RESHUFFLES = 3;
export const BONUS_POINTS = 50;

export function levelFor(chainLength) {
  return Math.floor(chainLength / 5) + 1;
}

export function timeMaxFor(level) {
  return Math.max(10, 20 - (level - 1));
}

export function createGame(rng) {
  return {
    rng,
    mode: "title", // title | playing | over
    score: 0,
    level: 1,
    streak: 0,
    lives: MAX_LIVES,
    chain: [], // { word, lang, points }
    used: new Set(),
    rack: [], // { letter, bonus, used }
    current: [], // rack indices, in pick order
    required: null, // letter the next word must start with, or null
    timeLeft: 0,
    timeMax: 20,
    reshuffles: MAX_RESHUFFLES,
    wordsPlayed: 0,
    longestWord: "",
    feedback: "",
    feedbackKind: "",
    reason: "",
  };
}

export function dealRack(state) {
  const rack = [];
  for (let i = 0; i < RACK_SIZE; i += 1) {
    rack.push({ letter: drawLetter(state.rng), bonus: false, used: false });
  }
  // The required letter is always on the rack, so a round never dead-ends
  // on its letters; the challenge is finding a word the rack can build.
  if (state.required) {
    const at = Math.floor(state.rng() * RACK_SIZE);
    rack[at].letter = state.required;
  }
  rack[Math.floor(state.rng() * RACK_SIZE)].bonus = true;
  state.rack = rack;
  state.current = [];
}

export function startRound(state) {
  state.mode = "playing";
  state.score = 0;
  state.level = 1;
  state.streak = 0;
  state.lives = MAX_LIVES;
  state.chain = [];
  state.used = new Set();
  state.required = null;
  state.reshuffles = MAX_RESHUFFLES;
  state.wordsPlayed = 0;
  state.longestWord = "";
  state.timeMax = timeMaxFor(1);
  state.timeLeft = state.timeMax;
  state.feedback = "Susun kata pertama dari rak — huruf apa saja!";
  state.feedbackKind = "info";
  dealRack(state);
}

export function currentWord(state) {
  return state.current.map((i) => state.rack[i].letter).join("");
}

export function selectTile(state, index) {
  const tile = state.rack[index];
  if (!tile || tile.used) return false;
  tile.used = true;
  state.current.push(index);
  return true;
}

export function deselectLast(state) {
  const index = state.current.pop();
  if (index === undefined) return false;
  state.rack[index].used = false;
  return true;
}

export function clearCurrent(state) {
  for (const index of state.current) state.rack[index].used = false;
  state.current = [];
}

function loseLife(state, message) {
  state.lives -= 1;
  state.streak = 0;
  state.feedback = message;
  state.feedbackKind = "bad";
  clearCurrent(state);
  if (state.lives <= 0) {
    state.mode = "over";
    state.reason = "Nyawa habis — rantai putus!";
    return;
  }
  state.timeLeft = state.timeMax;
  dealRack(state);
}

// Validate and accept the word the player built from the rack.
export function submitCurrent(state) {
  const word = currentWord(state);
  if (word.length < 3) {
    loseLife(state, `"${word || "..."}" terlalu pendek — minimal 3 huruf!`);
    return { ok: false, word };
  }
  if (state.required && !word.startsWith(state.required)) {
    loseLife(state, `Kata harus diawali huruf ${state.required}, bukan ${word[0]}!`);
    return { ok: false, word };
  }
  if (state.used.has(word)) {
    loseLife(state, `"${word}" sudah dipakai di rantai ini!`);
    return { ok: false, word };
  }
  const lang = wordLanguage(word);
  if (!lang) {
    loseLife(state, `"${word}" bukan kata Indonesia / Inggris yang dikenal!`);
    return { ok: false, word };
  }
  // Points: 10 per letter, streak bonus, +50 for using the gold tile.
  let points = word.length * 10;
  const usesBonus = state.current.some((i) => state.rack[i].bonus);
  if (usesBonus) points += BONUS_POINTS;
  state.streak += 1;
  if (state.streak >= 3) points += 10 * (state.streak - 2);
  state.score += points;
  state.chain.push({ word, lang, points });
  state.used.add(word);
  state.wordsPlayed += 1;
  if (word.length > state.longestWord.length) state.longestWord = word;
  const nextLevel = levelFor(state.chain.length);
  const leveledUp = nextLevel > state.level;
  state.level = nextLevel;
  state.timeMax = timeMaxFor(state.level);
  state.required = word[word.length - 1];
  state.feedback =
    `✓ ${word} (${lang}) +${points}` +
    (usesBonus ? " ★ bonus!" : "") +
    (leveledUp ? ` — NAIK LEVEL ${state.level}! Timer makin cepat.` : "") +
    ` Huruf berikut: ${state.required}`;
  state.feedbackKind = "good";
  state.timeLeft = state.timeMax;
  dealRack(state);
  return { ok: true, word, lang, points };
}

export function reshuffleRack(state) {
  if (state.reshuffles <= 0) {
    state.feedback = "Ganti rak sudah habis (3× per ronde)!";
    state.feedbackKind = "bad";
    return false;
  }
  state.reshuffles -= 1;
  clearCurrent(state);
  dealRack(state);
  state.feedback = `Rak baru dibagikan (sisa ${state.reshuffles}×). Huruf berikut: ${state.required || "bebas"}`;
  state.feedbackKind = "info";
  return true;
}

// Advance the per-word timer by dt seconds. Returns "timeout" when it hits 0.
export function tick(state, dtSeconds) {
  if (state.mode !== "playing") return null;
  state.timeLeft -= dtSeconds;
  if (state.timeLeft > 0) return null;
  state.timeLeft = 0;
  loseLife(state, `Waktu habis! Tidak ada kata untuk huruf ${state.required || "bebas"}.`);
  return "timeout";
}

// The bot's move: first playable word for the required letter, or null.
export function botSuggestion(state) {
  const rackLetters = state.rack.map((t) => t.letter);
  return findWord(state.required, rackLetters, state.used);
}

export function isKnown(word) {
  return isKnownWord(word);
}
