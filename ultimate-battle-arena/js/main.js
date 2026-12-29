import { CHARACTER_CONFIG, getCharacter } from "./characters.js";
import { Controls } from "./controls.js";
import { Game } from "./game.js";
import { UI } from "./ui.js";
import { AudioSystem } from "./audio.js";
import { SpriteAnimation } from "./animation.js";

const canvas = document.getElementById("gameCanvas");
const controls = new Controls();
const ui = new UI();
const audio = new AudioSystem();
const selected = ["nova", "onyx"];

const defaultSettings = {
  music: true,
  sfx: true,
  effects: true,
  showControls: true,
  volume: 70,
  difficulty: "medium"
};
let settings = { ...defaultSettings };
try {
  settings = { ...defaultSettings, ...JSON.parse(localStorage.getItem("ubaSettings") || "{}") };
} catch (error) {
  settings = { ...defaultSettings };
}
if (settings.difficulty === "normal") settings.difficulty = "medium";

audio.updateSettings(settings);
audio.load();

const musicToggle = document.getElementById("musicToggle");
const sfxToggle = document.getElementById("sfxToggle");
const effectsToggle = document.getElementById("effectsToggle");
const controlsToggle = document.getElementById("controlsToggle");
const volumeSlider = document.getElementById("volumeSlider");
const difficultySelect = document.getElementById("difficultySelect");

musicToggle.checked = settings.music;
sfxToggle.checked = settings.sfx;
effectsToggle.checked = settings.effects;
controlsToggle.checked = settings.showControls;
volumeSlider.value = settings.volume;
difficultySelect.value = settings.difficulty;

function saveSettings() {
  settings.music = musicToggle.checked;
  settings.sfx = sfxToggle.checked;
  settings.effects = effectsToggle.checked;
  settings.showControls = controlsToggle.checked;
  settings.volume = Number(volumeSlider.value);
  settings.difficulty = difficultySelect.value;
  try {
    localStorage.setItem("ubaSettings", JSON.stringify(settings));
  } catch (error) {
    console.warn("Unable to save game settings.", error);
  }
  audio.updateSettings(settings);
  if (!settings.music) audio.stopMusic();
  else audio.startMusic();
  if (game) {
    game.effectsEnabled = settings.effects;
    game.showControls = settings.showControls;
    ui.updateKeyHighlights(controls.keys, settings.showControls);
  }
}

[musicToggle, sfxToggle, effectsToggle, controlsToggle, volumeSlider, difficultySelect].forEach(control => {
  control.addEventListener("change", saveSettings);
});

function setSelectedCharacter(playerIndex, characterId) {
  selected[playerIndex] = characterId;
  ui.buildCharacterSelect(CHARACTER_CONFIG, selected, setSelectedCharacter);
}

async function loadCharacterSprites() {
  await Promise.all(CHARACTER_CONFIG.map(character => new SpriteAnimation(character).loadAll()));
}
const characterAssetsReady = loadCharacterSprites();

let game = null;
let selectedMode = "pvp";

function startMatch(mode = selectedMode) {
  selectedMode = mode;
  controls.clear();
  const characters = [getCharacter(selected[0]), getCharacter(selected[1])];
  if (mode === "ai") characters[1] = { ...characters[1], name: "Computer AI" };

  const opponentTitle = document.getElementById("playerTwoControlTitle");
  opponentTitle.innerHTML = mode === "ai" ? "OPPONENT <span>AI</span>" : "PLAYER 2 <span>RED</span>";
  document.querySelector(".player-two-controls").classList.toggle("ai-mode", mode === "ai");
  document.getElementById("computerBadge").hidden = mode !== "ai";
  document.getElementById("aiDifficultyLabel").textContent = `${settings.difficulty.toUpperCase()} DIFFICULTY`;
  document.querySelectorAll('.touch-group[data-player="1"]').forEach(group => {
    group.hidden = mode === "ai";
  });

  ui.updateKeyHighlights(controls.keys, settings.showControls);
  ui.showScreen("gameScreen");
  game = new Game(canvas, controls, audio, settings.difficulty, {
    mode,
    effectsEnabled: settings.effects,
    showControls: settings.showControls
  });
  game.start(characters);
  game.onFrame = () => ui.updateKeyHighlights(controls.keys, settings.showControls);
  game.onMatchOver = result => {
    audio.play("victory");
    let title = "DRAW";
    let text = "The match ends in a draw.";
    if (result.winner >= 0) {
      const winnerName = mode === "ai" && result.winner === 1
        ? "Computer AI"
        : characters[result.winner].name;
      title = `${winnerName.toUpperCase()} WINS`;
      text = `${winnerName} wins the best of three match!`;
    }
    ui.showVictory(title, text);
  };
  audio.startMusic();
  game.startLoop();
}

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("click", async () => {
    const action = button.dataset.action;
    audio.play("menu");
    if (action === "play") ui.showScreen("modeScreen");
    if (action === "mode-pvp") startMatch("pvp");
    if (action === "mode-ai") startMatch("ai");
    if (action === "character-select") {
      ui.buildCharacterSelect(CHARACTER_CONFIG, selected, setSelectedCharacter);
      ui.showScreen("characterScreen");
      await characterAssetsReady;
    }
    if (action === "how-to") ui.showScreen("howScreen");
    if (action === "settings") ui.showScreen("settingsScreen");
    if (action === "back" || action === "main-menu") {
      controls.clear();
      if (game) game.stop();
      ui.showScreen("menuScreen");
    }
    if (action === "play-selected") startMatch();
    if (action === "play-again") startMatch(selectedMode);
  });
});

function setupTouchControls() {
  const map = [
    { left: "KeyA", right: "KeyD", jump: "KeyW", block: "KeyS", punch: "KeyF", kick: "KeyG", special: "KeyR" },
    { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", block: "ArrowDown", punch: "KeyK", kick: "KeyL", special: "KeyO" }
  ];
  document.querySelectorAll(".touch-group").forEach(group => {
    const playerIndex = Number(group.dataset.player);
    group.querySelectorAll("button").forEach(button => {
      const code = map[playerIndex][button.dataset.control];
      const press = event => {
        event.preventDefault();
        controls.keys.add(code);
        button.classList.add("pressed");
      };
      const release = event => {
        event.preventDefault();
        controls.keys.delete(code);
        button.classList.remove("pressed");
      };
      button.addEventListener("pointerdown", press);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("pointerleave", release);
      button.addEventListener("lostpointercapture", release);
    });
  });
}

setupTouchControls();
window.addEventListener("resize", () => {
  if (game) game.resizeCanvas();
});
