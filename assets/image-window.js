(() => {
  'use strict';

  /* Original embedded sources stay on the element. Clearing only a distant
     image's src lets the browser reclaim its decoded raster without losing
     the artwork or requiring network access on a later visit. */
  class StarImageWindow {
    constructor(viewport) {
      this.viewport = viewport;
      this.mobile = Boolean(globalThis.XINGQI_LOW_MEMORY);
      this.images = Array.from(document.querySelectorAll('img[data-scene-src]'));
      this.decodes = new WeakMap();
      if (!this.mobile) this.images.forEach(image => this.hydrate(image));
      // Mobile geometry is first evaluated by update() after the reader lays
      // out its scenes; before layout, absolute scenes can overlap at x = 0.
    }

    hydrate(image) {
      const source = image.getAttribute('data-scene-src');
      if (source && image.getAttribute('src') !== source) {
        image.setAttribute('src', source);
        this.decodes.delete(image);
      }
    }

    release(image) {
      if (image.getAttribute('src') === image.getAttribute('data-scene-src')) {
        image.removeAttribute('src');
        this.decodes.delete(image);
      }
    }

    bounds(image) {
      const rect = image.getBoundingClientRect();
      let left = rect.left;
      let right = rect.right;
      // A long raster can overflow the scene that clips it. Its invisible
      // tail must not keep it resident after that scene leaves the viewport.
      const owner = image.closest('.scene,#jacket');
      if (owner) {
        const clip = owner.getBoundingClientRect();
        left = Math.max(left, clip.left);
        right = Math.min(right, clip.right);
      }
      return { left, right };
    }

    update() {
      if (!this.mobile) return;
      const viewport = this.viewport.getBoundingClientRect();
      const width = viewport.width || viewport.right - viewport.left;
      if (!(width > 0)) return;
      const near = width * .5;
      const retain = width;
      for (const image of this.images) {
        if (image.isConnected === false) continue;
        const bounds = this.bounds(image);
        const valid = Number.isFinite(bounds.left) && Number.isFinite(bounds.right) && bounds.right > bounds.left;
        if (valid && bounds.right >= viewport.left - near && bounds.left <= viewport.right + near) {
          this.hydrate(image);
        } else if (!valid || bounds.right < viewport.left - retain || bounds.left > viewport.right + retain) {
          this.release(image);
        }
      }
    }

    ready() {
      this.update();
      const tasks = this.images
        .filter(image => image.getAttribute('src') === image.getAttribute('data-scene-src'))
        .map(image => {
          if (this.decodes.has(image)) return this.decodes.get(image);
          let task;
          if (typeof image.decode === 'function') {
            task = Promise.resolve().then(() => image.decode()).catch(() => {});
          } else if (image.complete) {
            task = Promise.resolve();
          } else {
            task = new Promise(resolve => {
              const finish = () => {
                image.removeEventListener('load', finish);
                image.removeEventListener('error', finish);
                resolve();
              };
              image.addEventListener('load', finish, { once: true });
              image.addEventListener('error', finish, { once: true });
            });
          }
          this.decodes.set(image, task);
          return task;
        });
      return Promise.allSettled(tasks);
    }
  }

  globalThis.StarImageWindow = StarImageWindow;
})();
