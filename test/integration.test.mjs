// Run with node --test test/*.test.mjs. Exercise only the public game APIs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio} from '../dist/audio.mjs';

function withAudioProbe(t) {
  const stats = {contexts: 0, music: 0, cues: [], stops: 0};
  const old = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'AudioContext', old);
    else delete globalThis.AudioContext;
  });
  const node = {connect() {}, disconnect() {}};
  globalThis.AudioContext = class {
    constructor() {
      stats.contexts++;
      this.state = 'suspended';
      this.currentTime = 0;
    }
    async resume() { this.state = 'running'; }
    createGain() { return {...node, gain:{setTargetAtTime() {}}}; }
    createOscillator() {
      return {...node, frequency: {}, start() { stats.music++; }, stop() { stats.music--; }};
    }
    createBuffer(channels, length) {
      const pcm = new Float32Array(length);
      return { getChannelData: () => pcm };
    }
    createBufferSource() {
      return {
        ...node, playbackRate: {},
        start() { stats.cues.push(this.buffer.getChannelData(0)); },
        stop() { stats.stops++; }
      };
    }
  };
  return stats;
}

test('audio waits for unlock, plays engine events, honours mute and pause', async t => {
  const stats = withAudioProbe(t);
  const audio = createAudio();
  audio.setActive(true);
  audio.play('latch');
  assert.equal(stats.contexts, 0);
  await audio.unlock();
  assert.equal(stats.contexts, 1);
  for (const cue of ['latch', 'release', 'perfect', 'delivery', 'damage']) {
    audio.play(cue, {combo:3});
  }
  assert.equal(stats.cues.length, 5);
  for (const samples of stats.cues) {
    assert.ok(samples.every(x => Number.isFinite(x) && Math.abs(x) <= 1));
    assert.ok(samples.some(x => Math.abs(x) > .01));
  }
  audio.setMuted(true);
  assert.equal(stats.music, 0);
  audio.play('spark');
  assert.equal(stats.cues.length, 5);
  audio.setMuted(false);
  audio.setActive(false);
  audio.play('damage');
  assert.equal(stats.cues.length, 5);
  assert.equal(stats.music, 0);
  audio.setActive(true);
  await audio.unlock();
  audio.play('sector');
  assert.equal(stats.cues.length, 6);
  assert.equal(stats.contexts, 1);
});

for (const [entry, modules] of [
  ['classic.html', ['main', 'engine', 'audio', 'art']],
  ['index.html', ['blackout-ui', 'blackout-engine', 'blackout-audio', 'blackout-art']],
]) test(entry+' and its local module graph ship without missing resources', async () => {
  const {readFile} = await import('node:fs/promises');
  const base = new URL('../dist/', import.meta.url);
  const seen = new Set();
  async function walk(url) {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    assert.ok(url.href.startsWith(base.href), 'resource resolves inside dist: ' + url.href);
    const src = await readFile(url, 'utf8');
    assert.ok(src.length > 0, 'empty resource: ' + url.href);
    let refs;
    if (url.pathname.endsWith('.html')) {
      refs = src.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi);
      if (url.href === new URL('index.html', base).href) {
        const links = [...src.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["']/gi)];
        assert.ok(links.some(([,href])=>new URL(href, url).href === new URL('classic.html', base).href),
          'Classic is linked from the title screen');
      }
    } else if (/\.m?js$/.test(url.pathname)) {
      refs = src.matchAll(/\b(?:from\s*|import\s*\(?\s*)["']([^"']+)["']/g);
    } else if (/\.css$/.test(url.pathname)) {
      refs = src.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g);
    } else return;
    for (const [,ref] of refs) {
      if (!/^(?:[a-z]+:|#|\/\/)/i.test(ref)) await walk(new URL(ref, url));
    }
  }
  await walk(new URL(entry, base));
  for (const module of modules) assert.ok(seen.has(new URL(module+'.mjs', base).href), module+' is wired');
});
