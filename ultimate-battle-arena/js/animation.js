export class SpriteAnimation {
  constructor(config = {}) {
    this.config = config;
    this.sprites = config.sprites || {};
  }

  loadImage(src) {
    if (!src) return Promise.resolve(null);
    return new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve(image.naturalWidth ? image : null);
        image.onerror = () => resolve(null);
        image.src = src;
    });
  }

  async loadAll() {
    const stateLoads = Object.entries(this.sprites).map(async ([, sprite]) => {
      if (!sprite || !sprite.src) return;
      sprite.image = await this.loadImage(sprite.src);
    });
    await Promise.all(stateLoads);
  }
}
