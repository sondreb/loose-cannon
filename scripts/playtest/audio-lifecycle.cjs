const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const listeners = [];
const timers = [];
const contexts = [];
let buffers = 0;
class Param {
  value = 0;
  setValueAtTime(v) { this.value = v; }
  setTargetAtTime(v) { this.value = v; }
  exponentialRampToValueAtTime(v) { this.value = v; }
  linearRampToValueAtTime(v) { this.value = v; }
}
class Node {
  gain = new Param(); frequency = new Param(); playbackRate = new Param(); pan = new Param();
  Q = new Param(); threshold = new Param(); knee = new Param(); ratio = new Param();
  attack = new Param(); release = new Param(); connected = false;
  connect() { this.connected = true; }
  disconnect() { this.connected = false; }
  start() {}
  stop() {}
}
class Context {
  currentTime = 1; sampleRate = 1000; state = 'running'; destination = new Node();
  constructor() { contexts.push(this); }
  createGain() { return new Node(); } createDynamicsCompressor() { return new Node(); }
  createStereoPanner() { return new Node(); } createBiquadFilter() { return new Node(); }
  createOscillator() { return new Node(); } createBufferSource() { return new Node(); }
  createBuffer(channels, frames) { buffers++; const data = Array.from({length: channels}, () => new Float32Array(frames)); return {getChannelData: c => data[c]}; }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  resume() { this.state = 'running'; return Promise.resolve(); }
}
class Audio {
  paused = true; volume = 0;
  constructor(src) { this.src = src; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() {} removeAttribute() {}
}
const document = { hidden: false, addEventListener: (name, cb) => listeners.push(cb) };
let raf;
let now = 5000;
const sandbox = {
  console, document, window: {AudioContext: Context, setTimeout: cb => timers.push(cb)},
  performance: {now: () => now}, Audio,
  requestAnimationFrame: cb => { raf = cb; return 1; },
  cancelAnimationFrame: () => { raf = undefined; },
};
function advance(ms) {
  now += ms;
  const frame = raf;
  raf = undefined;
  frame?.(now);
}
const modules = {};
function load(name) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(`packages/client/src/${name}.ts`, 'utf8'), {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}}).outputText;
  vm.runInNewContext(source, {...sandbox, exports, require: () => modules.soundscape}, {filename:name});
  return exports;
}
modules.soundscape = load('soundscape');
const {sfx, music} = load('audio');
sfx.setMuted(false);
sfx.play('pistol', {force:true});
assert.equal(contexts.length, 0, 'no WebAudio context before gesture');
sfx.unlock();
assert.equal(contexts.length, 1);
sfx.play('pistol', {force:true});
const firstBuffers = buffers;
for (let i=0;i<100;i++) sfx.play('pistol', {force:true});
assert.equal(buffers, firstBuffers, 'repeated gunfire reuses noise buffers');
assert.equal(sfx.voices.size, 48, 'burst voice count is bounded');
timers.splice(0).forEach(cb=>cb());
assert.equal(sfx.voices.size, 0, 'routing graphs release after sounds finish');
sfx.setMuted(true);
assert.equal(sfx.output.gain.value, 0, 'mute silences already connected ambience');
sfx.setMuted(false);
assert.equal(sfx.output.gain.value, 1);
const snap = {you:{posseId:'crew',insideBuildingId:null,respawnIn:null,inSafeZone:true}, buildings:[], posses:[{id:'crew',leaderId:'leader'}], units:[{id:'leader',x:0,y:0,alive:true}], weather:'rain',dayPhase:'night'};
sfx.syncFromWorld(snap);
const ambient = sfx.ambience;
assert.equal(ambient.lastStep,0,'standing creates no steps');
snap.units[0].x = 0.7;
sfx.syncFromWorld(snap);
assert.equal(ambient.lastStep,1,'actual movement produces a step');
contexts[0].currentTime = 2;
snap.units[0].x = 20;
sfx.syncFromWorld(snap);
assert.equal(ambient.lastStep,1,'teleports do not produce steps');
for (const sound of ['wire', 'route']) sfx.play(sound);
assert.equal(sfx.voices.size, 2, 'wire and map cues use the regular bounded SFX bus');
snap.you.districtId = 'sunset';
snap.mapWidth = 22;
snap.mapHeight = 1;
snap.floors = [{x: 20, y: 0, type: 'grass'}];
sfx.syncFromWorld(snap);
assert.equal(ambient.surfaces[20], 'grass');
delete snap.floors;
assert.ok(ambient.nextWave > 2, 'a wave rolls in on entering Sunset');
contexts[0].currentTime = 13;
sfx.syncFromWorld(snap);
assert.equal(ambient.surfaces[20], 'grass', 'terrain persists across movement packets');
snap.you.districtId = 'breakwater';
snap.you.inSafeZone = false;
snap.weather = 'clear';
sfx.syncFromWorld(snap);
contexts[0].currentTime = 24;
sfx.syncFromWorld(snap);
assert.equal(ambient.transients.size, 8, 'ambient sound cap holds even without source callbacks');
sfx.setMuted(true);
assert.equal(ambient.transients.size, 0, 'mute clears active one-shots in the world');
sfx.setMuted(false);
music.unlock(); music.enterGame(0);
const peaceful = {inSafeZone:true, instancedMission:false, combatFx:false};
const coastal = {...peaceful, districtId:'sunset'};
const downtown = music.audio;
music.syncFromWorld(coastal);
const sunset = music.audio;
assert.ok(sunset.src.includes('sunset-mile'));
assert.ok(fs.existsSync('packages/client/public' + sunset.src), 'coastal music is installed');
advance(800);
assert.ok(sunset.volume > 0 && downtown.volume > 0, 'both tracks play through the crossfade');
music.syncFromWorld(peaceful);
assert.equal(music.audio, downtown, 'reversing a crossing preserves track position');
advance(1700);
assert.ok(sunset.paused && music.outgoing === null);
const full = downtown.volume;
music.syncFromWorld({...peaceful, dialogue:true});
advance(300);
assert.ok(downtown.volume > 0 && downtown.volume < full, 'dialogue ducks music');
music.syncFromWorld(peaceful);
advance(700);
assert.equal(downtown.volume,full);
music.syncFromWorld({...coastal, combatFx:true});
music.syncFromWorld(coastal);
assert.ok(music.audio.src.includes('neon-heist-run'), 'combat holds priority over district score');
advance(15000);
music.syncFromWorld(coastal);
assert.ok(music.audio.src.includes('sunset-mile'), 'coastal bed resumes after combat hold');
document.hidden = true; listeners.forEach(cb=>cb());
assert.equal(contexts[0].state,'suspended','hidden tab suspends WebAudio');
music.setGameMood('action');
document.hidden = false; listeners.forEach(cb=>cb());
assert.equal(contexts[0].state,'running');
assert.ok(music.audio.src.includes('neon-heist-run'),'return from hidden tab uses current combat mood');
music.setMuted(true);
music.syncFromWorld(coastal);
assert.ok(music.audio.paused, 'muted music stays paused across district changes');
music.setMuted(false);
assert.ok(music.audio.src.includes('sunset-mile') && !music.audio.paused);
music.stop();
assert.ok(!music.audio && !music.outgoing && !raf, 'stop frees both decks and pending fades');
console.log('PASS: gesture, cached noise, voice caps, cleanup, mute, terrain footsteps, district ambience, wire and route cues, music crossfades, dialogue, combat and visibility.');
