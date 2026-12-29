export class Controls {
  constructor() {
    this.keys = new Set();
    this.playerMaps = [
      { left: "KeyA", right: "KeyD", jump: "KeyW", block: "KeyS", punch: "KeyF", kick: "KeyG", special: "KeyR" },
      { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", block: "ArrowDown", punch: "KeyK", kick: "KeyL", special: "KeyO" }
    ];
    window.addEventListener("keydown", event => {
      if (Object.values(this.playerMaps[0]).concat(Object.values(this.playerMaps[1])).includes(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
    });
    window.addEventListener("keyup", event => this.keys.delete(event.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  isDown(playerIndex, action) {
    return this.keys.has(this.playerMaps[playerIndex][action]);
  }

  press(playerIndex, action) {
    return this.isDown(playerIndex, action);
  }

  clear() {
    this.keys.clear();
  }
}
