// Filename: audio.js
import { fetchVoices } from './locations.js';
const voices = await fetchVoices();
let audioContext = null;
let bootBufferPromise = null;
let loginBufferPromise = null;
let bgloopBufferPromise = null;
let activeBgSource = null;
function getAudioContext() {
	if (!audioContext) audioContext = new AudioContext();
	return audioContext;
}
async function loadAudio(url, label) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${label} audio loading failed: ${response.status}`);
	const data = await response.arrayBuffer();
	return await getAudioContext().decodeAudioData(data);
}
function getBootBuffer() {
	if (!bootBufferPromise) bootBufferPromise = loadAudio(voices.intro, "Boot").catch(error => { bootBufferPromise = null; throw error; });
	return bootBufferPromise;
}
function getLoginBuffer() {
	if (!loginBufferPromise) loginBufferPromise = loadAudio(voices.login, "Login").catch(error => { loginBufferPromise = null; throw error; });
	return loginBufferPromise;
}
function getBgloopBuffer() {
	if (!bgloopBufferPromise) bgloopBufferPromise = loadAudio(voices.bgloop, "Background").catch(error => { bgloopBufferPromise = null; throw error; });
	return bgloopBufferPromise;
}
async function playBootAudio() {
	const ctx = getAudioContext();
	const buffer = await getBootBuffer();
	await ctx.resume();
	const source = ctx.createBufferSource();
	const volume = ctx.createGain();
	source.buffer = buffer;
	volume.gain.value = 0.85;
	source.connect(volume);
	volume.connect(ctx.destination);
	const startAt = ctx.currentTime + 0.05;
	source.start(startAt);
	console.log(`boot audio scheduled: ${buffer.duration.toFixed(2)} seconds`);
	return { source, startAt, duration: buffer.duration, stop() { source.stop(); } };
}
async function playLoginAudio() {
	const ctx = getAudioContext();
	const [loginBuffer, bgloopBuffer] = await Promise.all([ getLoginBuffer(), getBgloopBuffer()]);
	await ctx.resume();
	if (activeBgSource) {
		try { activeBgSource.stop(); } catch { }
		activeBgSource = null;
	}
	const startAt = ctx.currentTime + 0.05;
	const loginSource = ctx.createBufferSource();
	const loginVolume = ctx.createGain();
	loginSource.buffer = loginBuffer;
	loginVolume.gain.value = 0.85;
	loginSource.connect(loginVolume);
	loginVolume.connect(ctx.destination);
	const bgSource = ctx.createBufferSource();
	const bgVolume = ctx.createGain();
	bgSource.buffer = bgloopBuffer;
	bgSource.loop = true;
	bgVolume.gain.value = 1;
	bgSource.connect(bgVolume);
	bgVolume.connect(ctx.destination);
	loginSource.start(startAt);
	const bgStartAt = startAt + loginBuffer.duration;
	bgSource.start(bgStartAt);
	activeBgSource = bgSource;
	console.log(`login audio scheduled: ${loginBuffer.duration.toFixed(2)} seconds`);
	console.log(`background audio scheduled: ${bgStartAt.toFixed(2)}`);
	const performanceStartAt = performance.now() + (startAt - ctx.currentTime) * 1000;
	return {
		loginSource,
		bgSource,
		startAt,
		performanceStartAt,
		duration: loginBuffer.duration,
		stop() {
			loginSource.stop();
			bgSource.stop();
			if (activeBgSource === bgSource) activeBgSource = null;
		}
	};
}
async function preloadAudio() {
	const results = await Promise.all([ getBootBuffer(), getLoginBuffer(), getBgloopBuffer() ]);
	return results;
}
function bootAudio() { playBootAudio().catch(console.error); }
function loginAudio() { playLoginAudio().catch(console.error); }
export { playBootAudio, playLoginAudio, bootAudio, loginAudio, preloadAudio };
