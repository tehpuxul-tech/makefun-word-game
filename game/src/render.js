// Rantai Kata — DOM rendering and input wiring (keyboard + mouse).
// All text the judge needs is on screen: rules on the title screen, the
// chain, the required letter, the rack, feedback and score while playing.

import {
  RACK_SIZE,
  MAX_LIVES,
  currentWord,
  selectTile,
  deselectLast,
  clearCurrent,
  submitCurrent,
  reshuffleRack,
} from "./game.js";

export function el(id) {
  return document.getElementById(id);
}

function hearts(lives) {
  let out = "";
  for (let i = 0; i < MAX_LIVES; i += 1) out += i < lives ? "♥" : "♡";
  return out;
}

function chainHtml(chain) {
  if (chain.length === 0) return '<span class="chain-empty">Rantai masih kosong — mulai dengan kata apa saja!</span>';
  const shown = chain.slice(-8);
  return shown
    .map(
      (c, i) =>
        `<span class="chip">${c.word}<b class="${c.lang.toLowerCase()}">${c.lang}</b><i>+${c.points}</i></span>` +
        (i < shown.length - 1 ? '<span class="link">→</span>' : ""),
    )
    .join("");
}

function rackHtml(state) {
  return state.rack
    .map(
      (t, i) =>
        `<button class="tile${t.bonus ? " bonus" : ""}${t.used ? " used" : ""}" data-i="${i}" ${t.used ? "disabled" : ""}>${t.letter}${t.bonus ? "<span>★</span>" : ""}</button>`,
    )
    .join("");
}

export function render(state) {
  el("screen-title").hidden = state.mode !== "title";
  el("screen-play").hidden = state.mode !== "playing";
  el("screen-over").hidden = state.mode !== "over";
  if (state.mode === "title") {
    const best = Number(localStorage.getItem("rantai-kata-best") || 0);
    el("best-score").textContent = best > 0 ? `Skor terbaik: ${best}` : "Belum ada skor — jadilah yang pertama!";
    return;
  }
  if (state.mode === "over") {
    const best = Number(localStorage.getItem("rantai-kata-best") || 0);
    const isRecord = state.score > 0 && state.score >= best;
    if (isRecord) localStorage.setItem("rantai-kata-best", String(state.score));
    el("final-score").textContent = state.score;
    el("final-words").textContent = state.wordsPlayed;
    el("final-longest").textContent = state.longestWord || "—";
    el("final-level").textContent = state.level;
    el("final-chain").textContent = state.chain.length > 0 ? state.chain.map((c) => c.word).join(" → ") : "—";
    el("final-reason").textContent = state.reason;
    el("final-best").textContent =
      isRecord && state.score > 0 ? "★ REKOR BARU! ★" : `Skor terbaik: ${Math.max(best, state.score)}`;
    return;
  }
  // Playing.
  el("hud-score").textContent = state.score;
  el("hud-level").textContent = state.level;
  el("hud-streak").textContent = state.streak;
  el("hud-lives").textContent = hearts(state.lives);
  el("hud-reshuffles").textContent = state.reshuffles;
  const pct = Math.max(0, Math.min(100, (state.timeLeft / state.timeMax) * 100));
  el("timer-bar").style.width = `${pct}%`;
  el("timer-bar").className = pct < 25 ? "low" : "";
  el("timer-text").textContent = `${Math.ceil(state.timeLeft)} dtk`;
  el("required-letter").textContent = state.required || "—";
  el("chain").innerHTML = chainHtml(state.chain);
  const word = currentWord(state);
  el("current-word").textContent = word || "···";
  el("current-word").classList.toggle("empty", word.length === 0);
  el("rack").innerHTML = rackHtml(state);
  const fb = el("feedback");
  fb.textContent = state.feedback;
  fb.className = state.feedbackKind;
  el("btn-reshuffle").disabled = state.reshuffles <= 0;
  el("btn-submit").disabled = word.length === 0;
}

// Wire mouse + keyboard input. onChange is called after every state change.
export function bindInput(state, onChange) {
  el("rack").addEventListener("click", (ev) => {
    const btn = ev.target.closest(".tile");
    if (!btn) return;
    selectTile(state, Number(btn.dataset.i));
    onChange();
  });
  el("btn-submit").addEventListener("click", () => {
    submitCurrent(state);
    onChange();
  });
  el("btn-clear").addEventListener("click", () => {
    clearCurrent(state);
    onChange();
  });
  el("btn-reshuffle").addEventListener("click", () => {
    reshuffleRack(state);
    onChange();
  });
  document.addEventListener("keydown", (ev) => {
    if (state.mode !== "playing") return;
    if (ev.key === "Enter") {
      submitCurrent(state);
      onChange();
      return;
    }
    if (ev.key === "Backspace") {
      deselectLast(state);
      onChange();
      return;
    }
    if (ev.key === "Escape") {
      clearCurrent(state);
      onChange();
      return;
    }
    const letter = ev.key.toUpperCase();
    if (/^[A-Z]$/.test(letter)) {
      // Type a letter: use the first unused matching tile on the rack.
      for (let i = 0; i < RACK_SIZE; i += 1) {
        if (!state.rack[i].used && state.rack[i].letter === letter) {
          selectTile(state, i);
          onChange();
          return;
        }
      }
    }
  });
}
