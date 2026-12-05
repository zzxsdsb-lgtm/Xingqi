(() => {
'use strict';

const MUSIC = ['zheng', 'xiao', 'xun', 'qing'];
// Layers share a playback position. Each row is one scene's balance, in MUSIC order.
const SCENE_SCORE = [
  [.28, .29, .52, .10], // 封面与开篇
  [.46, .38, .29, .12], // 谷地
  [.28, .21, .68, .03], // 山雨
  [.46, .63, .27, .11], // 屋舍
  [.49, .45, .36, .28], // 围火
  [.29, .38, .47, .08], // 养育
  [.46, .37, .39, .11], // 习字
];
const FINAL_SCORE = [.66, .69, .35, .53];
const CUE_INTERVALS = { glint: .9, tap: .36, turn: 1.8 };
const AMBIENCE = ['night', 'sewing', 'field', 'birds', 'rain', 'stream', 'leaf_drips', 'courtyard', 'fire', 'drums', 'dance', 'room', 'breathing'];
const LOOPS = [...MUSIC, ...AMBIENCE];
const ALIASES = { hand: 'sleeve', sunrise: 'warmth' };
const MASTER_LEVEL = .74;
const SETTINGS_KEY = 'xingqi-sound-settings';
const clamp = (number, min, max) => Math.max(min, Math.min(max, Number(number) || 0));
const cover = () => ({ act: 0, local: 0, stage: -1, puzzle: false, solved: [], childRevealed: false, firePan: 0, danceAngle: 0 });

/**
 * One common clock for the whole book. Desktop loop sources run for the lifetime
 * of the page. Mobile ambience joins that clock when needed and releases its
 * decoded buffer after fading out; the shared music score remains continuous.
 * prepare() only uses an OfflineAudioContext. start() is the gesture boundary.
 */
class StarSoundscape {
  constructor(mapping = {}, button = null, volumeControl = null) {
    this.mapping = mapping || {};
    this.button = button;
    this.volumeControl = volumeControl;
    this.context = null;
    this._AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    this._OfflineAudioContext = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    this._supported = typeof this._AudioContext === 'function';
    this._lowMemory = Boolean(globalThis.XINGQI_LOW_MEMORY);
    this._decoder = null;
    this._decodeQueue = [];
    this._decodePending = new Map();
    this._decoding = false;
    this._wantedAmbience = new Set();
    this._ambienceLevels = {};
    this._ambienceWaiting = new Set();
    this._ambienceRetirements = new Map();
    this._buffers = new Map();
    this._errors = new Set();
    this._tracks = new Map();
    this._voices = new Set();
    this._pending = [];
    this._once = new Set();
    this._preparePromise = null;
    this._starting = null;
    this._startRequested = false;
    this._unlocked = false;
    this._started = false;
    this._volume = .60;
    this._muted = false;
    try {
      const saved = JSON.parse(globalThis.localStorage.getItem(SETTINGS_KEY));
      if (typeof saved?.volume === 'number' && saved.volume > 0) this._volume = clamp(saved.volume, 0, 1);
    } catch (_) { /* Settings remain available in memory if storage is blocked. */ }
    this._lastCue = new Map();
    this._liveDecode = false;
    this._epoch = null;
    this._musicStarts = 0;
    this._run = 0;
    this._scene = cover();
    this._rainDone = false;
    this._visibilityOperation = null;
    this._status = this._supported ? 'locked' : 'unsupported';

    this._gesture = event => {
      if (this.button?.contains(event.target)) return;
      if (this._started && (this._muted || this.context?.state === 'running')) return;
      if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
      if (event.type === 'keydown' && (event.repeat || event.ctrlKey || event.metaKey || event.altKey)) return;
      this.start();
    };
    this._buttonClick = () => {
      if (this._started && !this._muted && this._volume > 0 && this.context?.state === 'running') {
        this.setMuted(true);
        return;
      }
      if (this._volume === 0) this.setVolume(.60);
      this.setMuted(false);
      void this.start();
    };
    this._visibility = () => this._handleVisibility();
    const gestureOptions = { passive: true, capture: true };
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
      globalThis.document?.addEventListener(type, this._gesture, gestureOptions);
    }
    globalThis.document?.addEventListener('visibilitychange', this._visibility);
    this.button?.addEventListener('click', this._buttonClick);
    this.volumeControl?.addEventListener('input', () => {
      this.setVolume(this.volumeControl.valueAsNumber / 100);
      if (this._volume > 0 && this._muted) this.setMuted(false);
    });
    this._publish();
  }

  prepare() {
    if (this._preparePromise) return this._preparePromise;
    if (!this._supported) return (this._preparePromise = Promise.resolve(false));
    this._status = 'loading';
    this._publish();
    let decoder;
    try {
      // Decoding must not open an audible context or ask for audio permission.
      if (typeof this._OfflineAudioContext === 'function') decoder = new this._OfflineAudioContext(2, 1, 24000);
    } catch (_) { /* Older browsers can decode after the first gesture instead. */ }
    if (this._lowMemory) this._decoder = decoder;
    this._liveDecode = !decoder;
    this._preparePromise = (decoder ? this._decodeAll(decoder) : Promise.resolve())
      .catch(() => { this._errors.add('prepare'); })
      .then(() => {
        if (!this._started) this._status = 'ready';
        this._publish();
        return true;
      });
    return this._preparePromise;
  }

  start() {
    if (!this._supported) { this._publish(); return Promise.resolve(false); }
    let resume;
    try {
      // These two calls deliberately precede every await/promise continuation.
      // Browsers need the actual pointer/key/click activation stack to unlock.
      if (!this.context) {
        this.context = new this._AudioContext();
        this._buildOutput();
      }
      if (this.context.state !== 'running') resume = this.context.resume();
    } catch (_) {
      this._errors.add('context');
      this._status = 'unavailable';
      this._publish();
      return Promise.resolve(false);
    }
    this._startRequested = true;
    this._publish();
    const unlocked = Promise.resolve(resume).then(() => {
      const running = this.context.state === 'running';
      this._unlocked = this._unlocked || running;
      return running;
    }).catch(() => { this._errors.add('resume'); return false; });
    if (this._started) {
      return unlocked.then(running => {
        this._handleVisibility();
        this._publish();
        return running;
      });
    }
    if (this._starting) return this._starting;
    this._starting = Promise.all([this.prepare(), unlocked])
      .then(async ([, running]) => {
        if (!running && this.context.state !== 'running') {
          this._status = 'ready';
          this._publish();
          return false;
        }
        if (this._liveDecode) await this._decodeAll(this.context);
        const ctx = this.context;
        this._epoch = ctx.currentTime + .08;
        for (const id of LOOPS) {
          const buffer = this._buffers.get(id);
          if (!buffer) continue;
          try { this._startLoop(id, buffer, this._epoch); }
          catch (_) { this._errors.add(id); }
        }
        this._musicStarts = MUSIC.some(id => this._tracks.has(id)) ? 1 : 0;
        this._started = true;
        this._status = this._tracks.size ? 'running' : 'unavailable';
        this._mix();
        // Cues requested in the first gesture may arrive while its start promise
        // is settling. They belong to this reading only, never to a future reset.
        const pending = this._pending.splice(0);
        for (const cue of pending) {
          if (cue.run === this._run && !this._muted && performance.now() - cue.at < 1900) {
            this._playCue(cue.id, cue.options);
          }
        }
        this._handleVisibility();
        this._publish();
        return this._unlocked;
      })
      .catch(() => {
        this._errors.add('start');
        this._status = 'unavailable';
        this._pending.length = 0;
        this._publish();
        return false;
      })
      .finally(() => { this._starting = null; });
    return this._starting;
  }

  update(state = {}) {
    this._scene = { ...cover(), ...state, solved: Array.isArray(state.solved) ? state.solved.slice(0, 6) : [] };
    // A solved rain scene remains dry even if a caller reads earlier coordinates.
    this._rainDone = this._rainDone || Boolean(this._scene.solved[1]);
    if (this._started) this._mix();
  }

  cue(id, options = {}) {
    id = ALIASES[id] || id;
    if (!this._supported || !this._startRequested || !this.mapping[id] || LOOPS.includes(id)) return false;
    const key = options.once == null ? null : String(options.once);
    if (key !== null && this._once.has(key)) return false;
    // Consuming muted events prevents a scene update from releasing them later.
    if (key !== null) this._once.add(key);
    if (this._muted || this._volume === 0 || globalThis.document?.hidden) return false;
    const interval = CUE_INTERVALS[id];
    if (interval) {
      const now = performance.now() / 1000;
      if (now - (this._lastCue.get(id) ?? -Infinity) < interval) return false;
      this._lastCue.set(id, now);
    }
    if (!this._started) {
      this._pending.push({ id, options: { ...options }, run: this._run, at: performance.now() });
      return true;
    }
    return this._playCue(id, options);
  }

  reset() {
    this._run++;
    this._pending.length = 0;
    this._cancelVoices();
    this._once.clear();
    this._lastCue.clear();
    this._rainDone = false;
    this._scene = cover();
    if (this._started) this._mix();
    this._publish();
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    this._applyVolume();
  }

  setVolume(volume) {
    this._volume = clamp(volume, 0, 1);
    this._applyVolume();
  }

  _applyVolume() {
    const level = this._muted ? 0 : MASTER_LEVEL * this._volume;
    if (level === 0) {
      this._pending.length = 0;
      this._cancelVoices();
    }
    if (this._master) this._smooth(this._master.gain, level, .045);
    try {
      globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume: this._volume, muted: this._muted }));
    } catch (_) { /* Some browsers restrict settings for local files. */ }
    this._publish();
  }

  _decodeAll(decoder) {
    if (this._lowMemory) {
      // Keep the shared score and all short cues ready. Future scene ambience
      // is decoded only when its mix first becomes audible.
      return Promise.all(Object.keys(this.mapping)
        .filter(id => !AMBIENCE.includes(id))
        .map(id => this._queueBuffer(id, decoder, false)));
    }
    return Promise.all(Object.entries(this.mapping).map(async ([id, entry]) => {
      if (this._buffers.has(id)) return;
      try {
        // Assets are embedded by the build. Never fetch URLs, even as fallback.
        const match = /^data:[^,]*;base64,([\s\S]*)$/.exec(entry.src || '');
        if (!match) throw new Error('Expected embedded audio');
        const binary = globalThis.atob(match[1]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const buffer = await new Promise((resolve, reject) => {
          // Support both the callback and promise versions of decodeAudioData.
          const result = decoder.decodeAudioData(bytes.buffer, resolve, reject);
          if (result?.then) result.then(resolve, reject);
        });
        if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error('Empty audio');
        this._buffers.set(id, buffer);
      } catch (_) { this._errors.add(id); }
      this._publish();
    }));
  }

  _queueBuffer(id, decoder, ambience) {
    if (this._buffers.has(id)) return Promise.resolve(this._buffers.get(id));
    if (this._decodePending.has(id)) return this._decodePending.get(id);
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    this._decodePending.set(id, promise);
    this._decodeQueue.push({ id, decoder, ambience, resolve });
    void this._drainDecodeQueue();
    return promise;
  }

  async _drainDecodeQueue() {
    if (this._decoding) return;
    this._decoding = true;
    try {
      while (this._decodeQueue.length) {
        const job = this._decodeQueue.shift();
        let kept = null;
        // Reading can cross several scenes while one decoder job is running.
        // Discard obsolete queued ambience before allocating its PCM buffer.
        if (!job.ambience || this._wantedAmbience.has(job.id)) {
          try {
            const entry = this.mapping[job.id];
            const match = /^data:audio\/[^;,]+;base64,(.+)$/.exec(entry?.src || '');
            if (!match) throw new Error('Expected embedded audio');
            const binary = globalThis.atob(match[1]);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const buffer = await new Promise((resolve, reject) => {
              const result = job.decoder.decodeAudioData(bytes.buffer, resolve, reject);
              if (result?.then) result.then(resolve, reject);
            });
            if (!buffer || !Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error('Empty audio');
            if (!job.ambience || this._wantedAmbience.has(job.id)) {
              this._buffers.set(job.id, buffer);
              kept = buffer;
            }
          } catch (_) { this._errors.add(job.id); }
        }
        this._decodePending.delete(job.id);
        job.resolve(kept);
        this._publish();
      }
    } finally { this._decoding = false; }
  }

  _syncAmbience(levels) {
    this._ambienceLevels = levels;
    this._wantedAmbience = new Set(AMBIENCE.filter(id => (levels[id] || 0) > 0));
    for (const [id, track] of this._tracks) {
      if (!AMBIENCE.includes(id)) continue;
      if (this._wantedAmbience.has(id)) {
        const timer = this._ambienceRetirements.get(id);
        if (timer != null) clearTimeout(timer);
        this._ambienceRetirements.delete(id);
      } else if (!this._ambienceRetirements.has(id)) {
        // Six time constants let the existing .30s gain fade become inaudible
        // before the source and its PCM references are released.
        const timer = setTimeout(() => {
          this._ambienceRetirements.delete(id);
          if (!this._wantedAmbience.has(id) && this._tracks.get(id) === track) {
            this._releaseAmbience(id, track);
            this._publish();
          }
        }, 1800);
        this._ambienceRetirements.set(id, timer);
      }
    }
    for (const id of this._wantedAmbience) {
      if (this._tracks.has(id) || this._ambienceWaiting.has(id) || this._errors.has(id)) continue;
      this._ambienceWaiting.add(id);
      this._queueBuffer(id, this._decoder || this.context, true).then(buffer => {
        this._ambienceWaiting.delete(id);
        if (!buffer) {
          // A skipped job can become wanted again before its promise settles.
          if (this._started && this._wantedAmbience.has(id) && !this._errors.has(id)) this._syncAmbience(this._ambienceLevels);
          return;
        }
        if (!this._started || !this._wantedAmbience.has(id)) {
          if (!this._tracks.has(id)) this._buffers.delete(id);
          return;
        }
        try {
          if (!this._tracks.has(id)) this._startLoop(id, buffer, this._epoch);
          this._mix();
        } catch (_) {
          this._errors.add(id);
          if (this._tracks.has(id)) this._releaseAmbience(id, this._tracks.get(id));
          else this._buffers.delete(id);
          this._publish();
        }
      });
    }
  }

  _releaseAmbience(id, track) {
    const timer = this._ambienceRetirements.get(id);
    if (timer != null) clearTimeout(timer);
    this._ambienceRetirements.delete(id);
    try { track.source.stop(); } catch (_) {}
    for (const node of [track.source, track.gain, track.pan, track.filter]) {
      try { node?.disconnect(); } catch (_) {}
    }
    try { track.source.buffer = null; } catch (_) {}
    if (this._tracks.get(id) === track) this._tracks.delete(id);
    this._buffers.delete(id);
  }

  _buildOutput() {
    const ctx = this.context;
    this._master = ctx.createGain();
    this._master.gain.value = this._muted ? 0 : MASTER_LEVEL * this._volume;
    // A soft safety compressor catches overlapping effects without making the
    // deliberately quiet score compete with the drawings and text.
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -19;
    compressor.knee.value = 18;
    compressor.ratio.value = 2.4;
    compressor.attack.value = .025;
    compressor.release.value = .35;
    this._master.connect(compressor);
    compressor.connect(ctx.destination);
    this._buses = {};
    for (const [kind, level] of [['music', 3.3], ['ambience', .62], ['fx', .68]]) {
      const gain = ctx.createGain();
      gain.gain.value = level;
      gain.connect(this._master);
      this._buses[kind] = gain;
    }
  }

  _startLoop(id, buffer, epoch) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = Math.min(buffer.duration, this.mapping[id].duration);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    let tail = gain;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (pan) { tail.connect(pan); tail = pan; }
    let filter = null;
    if (id === 'drums' && typeof ctx.createBiquadFilter === 'function') {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      filter.Q.value = .45;
      tail.connect(filter);
      tail = filter;
    }
    tail.connect(this._buses[MUSIC.includes(id) ? 'music' : 'ambience']);
    this._tracks.set(id, { source, gain, pan, filter, target: 0, panTarget: null, filterTarget: null });
    if (this._lowMemory && AMBIENCE.includes(id)) {
      const when = Math.max(ctx.currentTime + .02, epoch);
      const duration = source.loopEnd;
      const offset = ((when - epoch) % duration + duration) % duration;
      source.start(when, offset);
    } else source.start(epoch);
  }

  _playCue(id, options) {
    const buffer = this._buffers.get(id), ctx = this.context;
    if (!buffer || !ctx || this._muted || this._volume === 0) return false;
    let voice;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = options.gain == null ? .75 : clamp(options.gain, 0, 1.5);
      source.connect(gain);
      let tail = gain, pan = null;
      if (typeof ctx.createStereoPanner === 'function') {
        pan = ctx.createStereoPanner();
        pan.pan.value = clamp(options.pan, -1, 1);
        tail.connect(pan);
        tail = pan;
      }
      tail.connect(this._buses.fx);
      voice = { source, gain, nodes: [source, gain, pan].filter(Boolean) };
      this._voices.add(voice);
      source.onended = () => this._releaseVoice(voice);
      // Audio-clock scheduling pauses naturally when the hidden page suspends.
      source.start(ctx.currentTime + clamp(options.delay, 0, 120));
      return true;
    } catch (_) {
      if (voice) this._releaseVoice(voice);
      this._errors.add(id);
      this._publish();
      return false;
    }
  }

  _releaseVoice(voice) {
    this._voices.delete(voice);
    for (const node of voice.nodes) { try { node.disconnect(); } catch (_) {} }
  }

  _cancelVoices() {
    for (const voice of Array.from(this._voices)) {
      // Cancel delayed cues too, while giving already audible cues a short fade.
      try {
        this._smooth(voice.gain.gain, 0, .012);
        voice.source.stop(this.context.currentTime + .058);
      } catch (_) { this._releaseVoice(voice); }
    }
  }

  _smooth(param, value, constant = .6) {
    const now = this.context.currentTime;
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
    else param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, constant);
  }

  _mix() {
    const scene = this._scene, solved = scene.solved;
    const act = clamp(scene.act, 0, 6), local = Number(scene.local) || 0;
    const stage = scene.stage == null ? -1 : clamp(scene.stage, -1, 5);
    const levels = {};
    let score = SCENE_SCORE[act];
    if (act === 0) {
      levels.night = .22;
    } else if (act === 1) {
      if (local < 5000) Object.assign(levels, { night: .09, sewing: .28 });
      else if (local < 7000) {
        levels.night = .25;
        score = [.26, .25, .50, .07];
      } else {
        Object.assign(levels, { field: .28, birds: solved[0] ? .14 : 0 });
        if (solved[0]) score = [.53, .55, .24, .18];
      }
    } else if (act === 2) {
      if (this._rainDone) score = [.44, .53, .34, .12];
      levels.rain = stage >= 0 && !this._rainDone ? .55 : 0;
      levels.stream = stage >= 2 || this._rainDone ? .18 + .04 * Math.max(0, stage - 2) : 0;
      levels.leaf_drips = this._rainDone ? .22 : 0;
      if (stage >= 0 && !this._rainDone) this.cue('gust', { once: 'scene:rain:gust', gain: .5, pan: -.15 });
      if (stage >= 3) this.cue('bag', { once: 'scene:rain:bag', gain: .65 });
      if (stage >= 4) {
        this.cue('step', { once: 'scene:rain:step:1', gain: .55, pan: -.12 });
        this.cue('step', { once: 'scene:rain:step:2', delay: 1.2, gain: .5, pan: .12 });
      }
    } else if (act === 3) {
      levels.courtyard = .33;
      if (solved[2]) score = [.48, .67, .28, .21];
    } else if (act === 4) {
      if (solved[3]) score = [.68, .58, .33, .62];
      Object.assign(levels, { drums: solved[3] ? .29 : .10, fire: solved[3] ? .30 : 0, dance: solved[3] ? .18 : 0 });
    } else if (act === 5) {
      const child = Boolean(solved[4] && scene.childRevealed);
      if (child) score = [.39, .43, .56, .11];
      Object.assign(levels, { room: child ? .12 : .30, breathing: child ? .26 : 0 });
    } else if (act === 6) {
      levels.room = solved[5] ? .14 : .18;
      if (solved[5]) score = FINAL_SCORE;
    }
    const puzzleBalance = [1.14, .58, .70, .42];
    MUSIC.forEach((id, index) => {
      levels[id] = score[index] * (scene.puzzle ? puzzleBalance[index] : 1);
    });
    const mode = scene.puzzle ? 'puzzle' : act === 0 ? 'cover' :
      act === 6 && solved[5] ? 'finale' : act === 4 && solved[3] ? 'celebration' : 'reading';
    if (this.button) {
      this.button.dataset.soundScene = mode;
      this.button.dataset.soundAct = String(act);
    }
    if (this._lowMemory) this._syncAmbience(levels);
    for (const [id, track] of this._tracks) {
      const target = levels[id] || 0;
      if (target !== track.target) {
        this._smooth(track.gain.gain, target, MUSIC.includes(id) ? .48 : .30);
        track.target = target;
      }
      let pan = id === 'birds' ? .2 : id === 'leaf_drips' ? .18 : 0;
      if (id === 'fire') pan = clamp(scene.firePan, -1, 1);
      if (id === 'dance') pan = .32 * Math.sin(Number(scene.danceAngle) || 0);
      if (track.pan && pan !== track.panTarget) {
        this._smooth(track.pan.pan, pan, .8);
        track.panTarget = pan;
      }
      const frequency = solved[3] ? 8000 : 650;
      if (track.filter && frequency !== track.filterTarget) {
        this._smooth(track.filter.frequency, frequency, .9);
        track.filterTarget = frequency;
      }
    }
  }

  _handleVisibility() {
    const ctx = this.context;
    if (!ctx || !this._unlocked || this._visibilityOperation) return;
    try {
      const hidden = Boolean(globalThis.document?.hidden);
      const result = hidden ? (ctx.state !== 'suspended' ? ctx.suspend() : null) : (ctx.state !== 'running' ? ctx.resume() : null);
      if (!result) { this._publish(); return; }
      this._visibilityOperation = Promise.resolve(result).then(() => {
        this._visibilityOperation = null;
        // A tab can become visible again before its suspend operation settles.
        // Reconcile the latest intent after completion instead of losing it.
        if (hidden !== Boolean(globalThis.document?.hidden)) this._handleVisibility();
        this._publish();
      }).catch(() => {
        this._visibilityOperation = null;
        this._errors.add('visibility');
        this._publish();
      });
    } catch (_) { this._errors.add('visibility'); }
    this._publish();
  }

  _publish() {
    const button = this.button;
    if (!button) return;
    let state = this._status;
    if (!this._supported) state = 'unsupported';
    else if (this._started && state !== 'unavailable') state = (this._muted || this._volume === 0) ? 'muted' : (globalThis.document?.hidden || this.context?.state !== 'running' ? 'suspended' : 'running');
    button.dataset.audioState = state;
    button.dataset.audioLoaded = String(this._buffers.size);
    button.dataset.audioErrors = String(this._errors.size);
    button.dataset.audioMusicStarts = String(this._musicStarts);
    button.dataset.audioEpoch = this._epoch == null ? '' : String(this._epoch);
    const silent = this._muted || this._volume === 0;
    const playing = !silent && state === 'running';
    const unavailable = state === 'unsupported' || state === 'unavailable';
    button.classList.toggle('muted', silent || unavailable);
    const label = unavailable ? '此浏览器无法播放声音' :
      playing ? '静音' : silent ? '取消静音' : '点击播放音乐';
    button.disabled = state === 'unsupported';
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(playing));
    if (this.volumeControl) {
      this.volumeControl.disabled = button.disabled;
      this.volumeControl.value = String(Math.round(this._volume * 100));
    }
  }
}

globalThis.StarSoundscape = StarSoundscape;
})();
