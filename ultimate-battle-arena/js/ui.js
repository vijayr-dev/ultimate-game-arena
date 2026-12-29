export class UI {
  showScreen(id) {
    document.querySelectorAll(".screen").forEach(screen => screen.classList.remove("active"));
    const screen = document.getElementById(id);
    if (screen) screen.classList.add("active");
  }

  buildCharacterSelect(characters, selected, onSelect) {
    [document.getElementById("p1Choices"), document.getElementById("p2Choices")].forEach((container, playerIndex) => {
      container.replaceChildren();
      characters.forEach(character => {
        const card = document.createElement("button");
        card.className = "fighter-card";
        if (selected[playerIndex] === character.id) card.classList.add("selected");
        card.setAttribute("aria-label", `Select ${character.name} for Player ${playerIndex + 1}`);
        card.setAttribute("aria-pressed", String(selected[playerIndex] === character.id));
        const preview = document.createElement("canvas");
        preview.width = 130;
        preview.height = 160;
        const portrait = document.createElement("canvas");
        portrait.className = "fighter-portrait-fallback";
        portrait.width = 64;
        portrait.height = 64;
        this.drawPortrait(portrait, character);
        const name = document.createElement("strong");
        name.textContent = character.name;
        const selection = document.createElement("span");
        selection.className = "selection-indicator";
        selection.textContent = selected[playerIndex] === character.id ? "SELECTED" : "SELECT";
        card.append(portrait, preview, name, selection);
        card.addEventListener("click", () => onSelect(playerIndex, character.id));
        container.appendChild(card);
        this.drawCard(preview, character);
      });
    });
  }

  drawCard(canvas, character) {
    const ctx = canvas.getContext("2d");
    const appearance = character.appearance || {};
    ctx.fillStyle = "#080a12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, `${character.theme}66`);
    gradient.addColorStop(1, "#080a12");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,.05)";
    ctx.font = "900 82px Impact";
    ctx.fillText(character.appearance.emblem, 65, 107);
    ctx.fillStyle = character.theme;
    ctx.beginPath();
    ctx.arc(65, 42, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = appearance.skin || "#d89d7b";
    ctx.beginPath();
    ctx.arc(65, 42, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = appearance.hair || character.theme;
    ctx.beginPath();
    ctx.arc(65, 38, 21, Math.PI, Math.PI * 2);
    ctx.fill();
    if (appearance.sunglasses) {
      ctx.fillStyle = "#10141c";
      ctx.fillRect(47, 37, 15, 8);
      ctx.fillRect(68, 37, 15, 8);
      ctx.fillRect(62, 39, 7, 3);
    }
    if (appearance.beard) {
      ctx.fillStyle = appearance.hair || "#201a19";
      ctx.beginPath();
      ctx.arc(65, 50, 15, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = appearance.outfit || character.theme;
    ctx.beginPath();
    ctx.roundRect(35, 69, 60, 75, 12);
    ctx.fill();
    ctx.fillStyle = appearance.shirt || character.accent;
    ctx.fillRect(59, 76, 12, 57);
    if (appearance.stripedShirt) {
      ctx.fillStyle = character.accent;
      for (let stripeY = 80; stripeY < 130; stripeY += 13) ctx.fillRect(59, stripeY, 12, 4);
    }
    ctx.fillStyle = character.theme;
    ctx.fillRect(38, 139, 24, 14);
    ctx.fillRect(68, 139, 24, 14);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "900 11px Arial";
    ctx.fillText(character.title, 65, 155);
  }

  drawPortrait(canvas, character) {
    const ctx = canvas.getContext("2d");
    const appearance = character.appearance || {};
    ctx.fillStyle = "#080a12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = appearance.skin || "#d89d7b";
    ctx.beginPath();
    ctx.arc(32, 33, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = appearance.hair || character.theme;
    ctx.beginPath();
    ctx.arc(32, 27, 25, Math.PI, Math.PI * 2);
    ctx.fill();
    if (appearance.sunglasses) {
      ctx.fillStyle = "#10141c";
      ctx.fillRect(10, 25, 20, 8);
      ctx.fillRect(34, 25, 20, 8);
      ctx.fillRect(29, 27, 6, 3);
    }
    if (appearance.moustache) {
      ctx.fillStyle = appearance.hair;
      ctx.beginPath();
      ctx.ellipse(25, 42, 8, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(39, 42, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (appearance.beard) {
      ctx.fillStyle = appearance.hair;
      ctx.beginPath();
      ctx.arc(32, 37, 19, 0, Math.PI);
      ctx.fill();
    }
  }

  showVictory(title, text) {
    document.getElementById("victoryTitle").textContent = title;
    document.getElementById("victoryText").textContent = text;
    this.showScreen("victoryScreen");
  }

  updateKeyHighlights(keys, showControls) {
    document.getElementById("fightControls").classList.toggle("hidden", !showControls);
    document.querySelectorAll(".control-key").forEach(key => {
      key.classList.toggle("active", keys.has(key.dataset.code));
    });
  }
}
