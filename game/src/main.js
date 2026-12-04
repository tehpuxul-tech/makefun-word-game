// Rantai Kata — bootstrap: seeded RNG, screens, timer loop, bot/shot modes.
// URL params: ?seed=N (deterministic racks), ?bot=1 (auto-play smoke test),
// ?shot=title|play|play2|end (frozen preset states for screenshots).

import { mulberry32 } from "./random.js";
import { createGame, startRound, tick } from "./game.js";
import { render, bindInput, el } from "./render.js";
import { applyShot, runBot } from "./shots.js";

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || "1");
const state = createGame(mulberry32(seed));

window.RK_DEBUG = { state, version: "rantai-kata-1.0" };

function refresh() {
  render(state);
}

el("btn-start").addEventListener("click", () => {
  startRound(state);
  refresh();
});
el("btn-again").addEventListener("click", () => {
  startRound(state);
  refresh();
});
bindInput(state, refresh);

// Per-word timer: only the bar + text move each tick; a full render happens
// on real state changes (submit, timeout, reshuffle) so clicks never race
// a re-render.
let last = performance.now();
setInterval(() => {
  if (state.mode !== "playing") return;
  if (params.get("shot")) return; // frozen frame for screenshots
  const now = performance.now();
  const event = tick(state, (now - last) / 1000);
  last = now;
  const pct = Math.max(0, Math.min(100, (state.timeLeft / state.timeMax) * 100));
  el("timer-bar").style.width = `${pct}%`;
  el("timer-bar").className = pct < 25 ? "low" : "";
  el("timer-text").textContent = `${Math.ceil(state.timeLeft)} dtk`;
  if (event) refresh();
}, 100);

render(state);

if (params.get("shot")) applyShot(state, params.get("shot"));
if (params.get("bot")) runBot(state, refresh);
