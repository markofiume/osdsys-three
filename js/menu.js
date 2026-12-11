// Filename: menu.js
// From the reverse engineering:
/*
 * https://github.com/aap/osdbits/blob/master/docs/menu-backdrop.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-config.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-draw.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-logic.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-rendering-reverse.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-scene.md
 * https://github.com/aap/osdbits/blob/master/docs/menu-text.md
 */
import * as THREE from 'three';
import { playLoginAudio, preloadAudio } from './audio.js';
import { DRS } from './drs.js';
import { fetchTextures } from './locations.js';
const textures = await fetchTextures();
function emitOSDSEvent(name, detail = {}) {
	window.dispatchEvent(new Event(`osdsys:${name}`/*, { detail, bubbles: false }*/));
	if (typeof DEBUG !== 'undefined'
		&& DEBUG?.osdsevent !== undefined
		&& DEBUG.osdsevent >= 1)
		console.log(`emitOSDSevent: Fired event osdsys:${name} to window`);
}
const bg = document.getElementById("osdsys-three");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 1);
DRS.resize(renderer);
renderer.domElement.style.transition = 'opacity 1500ms ease';
renderer.domElement.style.opacity = 0;
const TWO_PI = Math.PI * 2;
const ROD_COUNT = 12;
const ROD_RING_RADIUS = 20;
const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
const refractionTarget = new THREE.WebGLRenderTarget(drawSize.x, drawSize.y, {
	minFilter: THREE.LinearFilter,
	magFilter: THREE.LinearFilter,
	format: THREE.RGBAFormat,
	depthBuffer: true,
	stencilBuffer: false
});
refractionTarget.texture.colorSpace = THREE.NoColorSpace;
refractionTarget.texture.generateMipmaps = false;
renderer.domElement.style.transition = 'opacity 1500ms ease';
renderer.domElement.style.opacity = 0;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
const configGroup = new THREE.Group();
configGroup.visible = false;
scene.add(configGroup);
let currentScreen = 'main';
const CONFIG_TOTAL_FRAMES = 90;
const BACKDROP_FADE_FRAMES = 40;
const BACKDROP_CLOSE_DELAY = 50;
function smooth01(value) {
	const t = THREE.MathUtils.clamp(value, 0, 1);
	return t * t * (3 - 2 * t);
}
const configTransition = {
	phase: 'idle',
	frame: 0,
	backdropFade: 0,
	backdropOpacity: 0,
	rodOpacity: 0
};
export function setScreen(screen) {
	if (screen !== 'main' && screen !== 'config') return;
	if (screen === 'config') {
		if (currentScreen === 'config') return;
		emitOSDSEvent('config:enter:start', { duration: CONFIG_TOTAL_FRAMES / 60 });
		currentScreen = 'config';
		configGroup.visible = true;
		backdrop.group.visible = true;
		configTransition.phase = 'entering';
		configTransition.frame = 0;
		configTransition.backdropFade = 0;
		configTransition.backdropOpacity = 0;
		configTransition.rodOpacity = 0;
	} else {
		if (currentScreen !== 'config') return;
		if (configTransition.phase === 'entering') return;
		if (configTransition.phase === 'leaving') return;
		emitOSDSEvent('config:leave:start', { duration: CONFIG_TOTAL_FRAMES / 60 });
		configTransition.phase = 'leaving';
		configTransition.frame = 0;
	}
}
function updateConfigTransition(delta) {
	const t = configTransition;
	t.frame = Math.min(CONFIG_TOTAL_FRAMES, t.frame + delta * 60);
	const frame = t.frame;
	if (t.phase === 'entering') {
		t.backdropFade = Math.min(frame, BACKDROP_FADE_FRAMES);
		rodRing.visible = true;
		if (frame >= CONFIG_TOTAL_FRAMES) {
			t.phase = 'idle';
			t.backdropFade = BACKDROP_FADE_FRAMES;
			emitOSDSEvent('config:enter:done');
		}
	}
	else if (t.phase === 'leaving') {
		const closeElapsed = Math.max(0, frame - BACKDROP_CLOSE_DELAY);
		t.backdropFade = Math.max(0, BACKDROP_FADE_FRAMES - closeElapsed);
		if (frame >= CONFIG_TOTAL_FRAMES - 1) rodRing.visible = false;
		if (frame >= CONFIG_TOTAL_FRAMES) {
			t.phase = 'idle';
			t.backdropFade = 0;
			configGroup.visible = false;
			backdrop.group.visible = false;
			currentScreen = 'main';
			emitOSDSEvent('config:leave:done');
		}
	}
}
// window.setScreen = setScreen;
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(35, bg.clientWidth / bg.clientHeight, 0.1, 50000);
const cameraRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.031, 0.145, 0, 'ZYX'));
const cameraForward = new THREE.Vector3(0, 0, 1).applyQuaternion(cameraRotation);
const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(cameraRotation);
scene.add(camera);
let cameraZOffset = -100;
const NUM_ORBS = 7;
const TRAIL_LENGTH = 50;
const TRAIL_SAMPLE_INTERVAL = 3;
const axisX = new THREE.Vector3(1, 0, 0);
const axisY = new THREE.Vector3(0, 1, 0);
const axisZ = new THREE.Vector3(0, 0, 1);
const textureLoader = new THREE.TextureLoader();
const haloTexture = textureLoader.load(textures.texcblur);
const coreTexture = textureLoader.load(textures.texcnavi);
const bumpTexture = textureLoader.load(textures.texcbump);
const bumpInverseTexture = textureLoader.load(textures.texcbinv);
for (const texture of [bumpTexture, bumpInverseTexture]) {
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
	texture.colorSpace = THREE.NoColorSpace;
}
for (const texture of [haloTexture, coreTexture]) {
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
	texture.colorSpace = THREE.NoColorSpace;
}
const haloMaterial = new THREE.SpriteMaterial({
	map: haloTexture,
	color: 0x306280,
	transparent: true,
	opacity: 1,
	blending: THREE.AdditiveBlending,
	depthWrite: false,
	depthTest: true,
	toneMapped: false
});
const coreMaterial = new THREE.SpriteMaterial({
	map: coreTexture,
	color: 0xffffff,
	transparent: true,
	opacity: 1,
	blending: THREE.NormalBlending,
	depthWrite: false,
	depthTest: true,
	toneMapped: false,
	alphaTest: 0.35,
	alphaToCoverage: true
});
const orbs = [];
for (let i = 0; i < NUM_ORBS; i++) {
	const group = new THREE.Group();
	const haloOuter = new THREE.Sprite(haloMaterial.clone());
	const haloInner = new THREE.Sprite(haloMaterial.clone());
	haloOuter.scale.set(18, 18, 1);
	haloInner.scale.set(10, 10, 1);
	haloOuter.material.color.set(0x4aaeff);
	haloOuter.material.opacity = 0.35;
	haloInner.material.color.set(0x91dcff);
	haloInner.material.opacity = 0.8;
	const core = new THREE.Sprite(coreMaterial.clone());
	core.scale.set(2, 2, 1);
	haloOuter.renderOrder = 2;
	haloInner.renderOrder = 2;
	core.renderOrder = 3;
	group.add(haloOuter);
	group.add(haloInner);
	group.add(core);
	const phase = Math.random() * TWO_PI;
	const trailPoints = [];
	for (let j = 0; j < TRAIL_LENGTH; j++) trailPoints.push(new THREE.Vector3());
	const positions = new Float32Array(TRAIL_LENGTH * 3);
	const colors = new Float32Array(TRAIL_LENGTH * 3);
	const trailGeometry = new THREE.BufferGeometry();
	trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
	trailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
	trailGeometry.setDrawRange(0, 0);
	const trailMaterial = new THREE.LineBasicMaterial({
		vertexColors: true,
		transparent: true,
		opacity: 0.7,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		depthTest: true,
		toneMapped: false
	});
	const trail = new THREE.Line(trailGeometry, trailMaterial);
	trail.renderOrder = 1;
	//trail.frustumCulled = false; // Important!
	//camera.add(trail);
	scene.add(trail);
	orbs.push({ group, core, trail, trailPoints, trailCount: 0, phase });
	scene.add(group);
}
function getClockValues() {
	const now = new Date();
	const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
	const minutes = now.getMinutes() + seconds / 60;
	const hours = now.getHours() + minutes / 60;
	return { seconds, minutes, hours };
}
const initialClock = getClockValues();
const orbTiltZ = initialClock.hours * (TWO_PI / 12);
const orbSpinY = initialClock.seconds * (TWO_PI / 60);
const qTilt = new THREE.Quaternion();
const qSpin = new THREE.Quaternion();
const qFlip = new THREE.Quaternion();
const qRing = new THREE.Quaternion();
const qOrb = new THREE.Quaternion();
const qFinal = new THREE.Quaternion();
const orbPosition = new THREE.Vector3();
let orbEase = 0;
let frameCounter = 0;
const ENTRY_DURATION = 128 / 60;
//const startTime = performance.now();
let startTime = 0;
let entryProgress = 0;
function updateCamera(delta) {
	cameraZOffset *= Math.pow(0.97, delta * 60);
	const cameraPosition = new THREE.Vector3(10.436, 0, -103 + cameraZOffset);
	cameraPosition.applyQuaternion(cameraRotation);
	camera.position.copy(cameraPosition);
	camera.up.copy(cameraUp);
	camera.lookAt(cameraPosition.clone().add(cameraForward));
}
function updateTrail(orb, position) {
	if (frameCounter % TRAIL_SAMPLE_INTERVAL !== 0) return;
	const points = orb.trailPoints;
	for (let i = TRAIL_LENGTH - 1; i > 0; i--) points[i].copy(points[i - 1]);
	//points[0].copy(camera.worldToLocal(position.clone()));
	points[0].copy(position);
	orb.trailCount = Math.min(orb.trailCount + 1, TRAIL_LENGTH);
	const geometry = orb.trail.geometry;
	const positionAttribute = geometry.attributes.position;
	const colorAttribute = geometry.attributes.color;
	for (let i = 0; i < orb.trailCount; i++) {
		const p = points[i];
		positionAttribute.setXYZ(i, p.x, p.y, p.z);
		const age = i / (TRAIL_LENGTH - 1);
		const fade = Math.max(1 - (i * 3 / 128), 0);
		colorAttribute.setXYZ(
			i,
			(0x30 / 128) * Math.pow(fade, 4),
			(0x62 / 128) * Math.pow(fade, 2),
			(0x80 / 128) * fade
		);
	}
	positionAttribute.needsUpdate = true;
	colorAttribute.needsUpdate = true;
	geometry.setDrawRange(0, orb.trailCount);
}
function updateOrbs(delta) {
	const clock = getClockValues();
	const rateX = clock.seconds * (TWO_PI / 60);
	const rateY = clock.minutes * (TWO_PI / 60);
	const radiusTarget = clock.minutes / 60;
	const radiusStep = 1 - Math.pow(1 - 0.005, delta * 60);
	orbEase += (radiusTarget - orbEase) * radiusStep;
	const radius = (10 + orbEase * 7.25);
	qTilt.setFromAxisAngle(axisZ, orbTiltZ);
	qSpin.setFromAxisAngle(axisY, orbSpinY);
	qFlip.setFromAxisAngle(axisZ, Math.PI);
	qRing.setFromAxisAngle(axisY, rateY * 1100);
	for (let i = 0; i < NUM_ORBS; i++) {
		const orb = orbs[i];
		qOrb.setFromAxisAngle(axisX, (i + 21) * rateX);
		qFinal
			.copy(qTilt)
			.multiply(qSpin)
			.multiply(qFlip)
			.multiply(qRing)
			.multiply(qOrb);
		orbPosition.set(0, radius, 0);
		orbPosition.applyQuaternion(qFinal);
		const projected = orbPosition.clone().project(camera);
		projected.x -= 0.4;
		const scatterAmount = 1 - Math.sin(entryProgress * Math.PI / 2);
		const dx = (window.innerWidth / 2) * Math.cos(orb.phase) * scatterAmount;
		const dy = (window.innerHeight / 2) * Math.sin(orb.phase) * scatterAmount;
		projected.x += dx * 2 / window.innerWidth;
		projected.y -= dy * 2 / window.innerHeight;
		const finalPosition = projected.unproject(camera);
		orb.group.position.copy(finalPosition);
		updateTrail(orb, finalPosition);
	}
}
function createConfigBackdrop() {
	const group = new THREE.Group();
	const SEGMENTS = 16;
	const FIRST_RING = 4;
	const LAST_RING = 32;
	const RING_COUNT = LAST_RING - FIRST_RING + 1;
	const VERTICES_PER_RING = SEGMENTS + 1;
	const TOTAL_ROWS = RING_COUNT + 1;
	const RADIUS = 6000;
	const TWO_PI = Math.PI * 2;
	const positions = new Float32Array(TOTAL_ROWS * VERTICES_PER_RING * 3);
	const uvs = new Float32Array(TOTAL_ROWS * VERTICES_PER_RING * 2);
	const colors = new Float32Array(TOTAL_ROWS * VERTICES_PER_RING * 3);
	const indices = [];
	for (let row = 0; row < RING_COUNT; row++) {
		const sourceRing = FIRST_RING + row;
		const z = 2500 - sourceRing * 1250;
		const pp = ((32 - sourceRing) ** 3) >> 10;
		for (let s = 0; s <= SEGMENTS; s++) {
			const angle = (s / SEGMENTS) * TWO_PI;
			const index = row * VERTICES_PER_RING + s;
			const radiusIndex = index * 3;
			const uvIndex = index * 2;
			const tint = Math.floor((Math.cos(angle) + 1) * 10);
			const r = (((pp * 230) >> 5) + tint) / 255;
			const g = (((pp * 260) >> 5) + tint) / 255;
			const b = (((pp * 260) >> 5) + tint) / 255;
			colors[radiusIndex] = r;
			colors[radiusIndex + 1] = g;
			colors[radiusIndex + 2] = b;
			positions[radiusIndex] = Math.sin(angle) * RADIUS;
			positions[radiusIndex + 1] = Math.cos(angle) * RADIUS;
			positions[radiusIndex + 2] = z;
			uvs[uvIndex] = (s / SEGMENTS) * 3;
			uvs[uvIndex + 1] = (sourceRing / 32) * 3;
		}
	}
	const capRow = RING_COUNT;
	const capZ = -38750;
	for (let s = 0; s <= SEGMENTS; s++) {
		const index = capRow * VERTICES_PER_RING + s;
		const radiusIndex = index * 3;
		const uvIndex = index * 2;
		positions[radiusIndex] = 0;
		positions[radiusIndex + 1] = 0;
		positions[radiusIndex + 2] = capZ;
		uvs[uvIndex] = (s / SEGMENTS) * 3;
		uvs[uvIndex + 1] = 3;
		colors[radiusIndex] = 0;
		colors[radiusIndex + 1] = 0;
		colors[radiusIndex + 2] = 0;
	}
	for (let row = 0; row < TOTAL_ROWS - 1; row++)
		for (let s = 0; s < SEGMENTS; s++) {
			const a = row * VERTICES_PER_RING + s;
			const b = a + VERTICES_PER_RING;
			indices.push(a, b, a + 1, a + 1, b, b + 1);
		}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
	geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
	geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
	geometry.setIndex(indices);
	const texture = textureLoader.load(textures.texckabe);
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
	texture.colorSpace = THREE.SRGBColorSpace;
	const material = new THREE.MeshBasicMaterial({
		map: texture,
		color: 0xc29bd2,
		vertexColors: true,
		side: THREE.DoubleSide,
		transparent: false,
		opacity: 1,
		depthWrite: true,
		depthTest: true,
		toneMapped: false
	});
	const tunnel = new THREE.Mesh(geometry, material);
	tunnel.frustumCulled = false;
	group.add(tunnel);
	const baseColors = colors.slice();
	function update(frame, fade = 0) {
		const positionAttribute = geometry.attributes.position;
		positionAttribute.needsUpdate = false;
		const colorAttribute = geometry.attributes.color;
		const colorArray = colorAttribute.array;
		const brightness = fade / 255;
		for (let i = 0; i < baseColors.length; i++) colorArray[i] = Math.min(baseColors[i] * 1.44 + brightness, 1);
		colorAttribute.needsUpdate = true;
		texture.offset.y = (frame % 5000) * 0.0002 * 3;
	}
	update(0);
	return { group, geometry, texture, update };
}
const backdrop = createConfigBackdrop();
camera.add(backdrop.group);
backdrop.group.visible = false;
function createClockRodGeometry() {
	const sides = 6;
	const shaftRadius = 2.6;
	const bevelRadius = 2.34;
	const shaftHeight = 26;
	const bevelHeight = 0.39;
	const positions = [];
	const indices = [];
	const rings = [
		{ y: 0, radius: shaftRadius },
		{ y: shaftHeight, radius: shaftRadius },
		{ y: shaftHeight + bevelHeight, radius: bevelRadius }
	];
	for (const ring of rings)
		for (let i = 0; i < sides; i++) {
			const angle = (i / sides) * TWO_PI + Math.PI / 6;
			positions.push(Math.cos(angle) * ring.radius, ring.y, Math.sin(angle) * ring.radius);
		}
	for (let i = 0; i < sides; i++) {
		const next = (i + 1) % sides;
		indices.push(i, sides + i, next, next, sides + i, sides + next);
		indices.push(sides + i, sides * 2 + i, sides + next, sides + next, sides * 2 + i, sides * 2 + next);
	}
	for (let i = 1; i < sides - 1; i++) indices.push(0, i, i + 1);
	const topStart = sides * 2;
	for (let i = 1; i < sides - 1; i++) indices.push(topStart, topStart + i + 1, topStart + i);
	//for (let i = 1; i < sides - 1; i++) indices.push(topStart, topStart + i + 1, topStart + i);
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setIndex(indices);
	const flatGeometry = geometry.toNonIndexed();
	flatGeometry.computeVertexNormals();
	return flatGeometry;
}
let configRodsInitialized = false;
const rodGeometry = createClockRodGeometry();
const flowTexture = textureLoader.load(textures.texcflow);
flowTexture.wrapS = THREE.RepeatWrapping;
flowTexture.wrapT = THREE.RepeatWrapping;
flowTexture.magFilter = THREE.LinearFilter;
flowTexture.minFilter = THREE.LinearFilter;
flowTexture.generateMipmaps = false;
flowTexture.colorSpace = THREE.NoColorSpace;
const rodVertexShader = `
	varying vec3 vViewNormal;
	varying vec3 vViewPosition;
	varying float vLocalY;
	varying vec2 vBumpUV;
	void main() {
		vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
		vViewNormal = normalize(normalMatrix * normal);
		vViewPosition = -mvPosition.xyz;
		vLocalY = clamp(position.y / 26.39, 0.0, 1.0);
		float angle = atan(position.z, position.x);
		vBumpUV = vec2(angle / 6.28318530718 + 0.5, position.y / 26.39) * 1.5;
		gl_Position = projectionMatrix * mvPosition;
	}
`;
const rodFragmentShader = `
	uniform sampler2D uSceneColor;
	uniform sampler2D uBumpMap;
	uniform sampler2D uFlowEnv;
	uniform sampler2D uBumpInverseMap;
	uniform vec2 uResolution;
	uniform vec2 uBumpOffset;
	uniform vec2 uBumpPairOffset;
	uniform float uRefractionPixels;
	uniform float uFresnelSize;
	uniform float uBumpStrength;
	uniform float uBumpRelief;
	uniform float uBaseSplit;
	uniform float uScreenOpacity;
	uniform float uEmissionStrength;
	uniform float uReflectionStrength;
	uniform vec3 uTint;
	uniform vec3 uBaseTint;
	varying vec3 vViewNormal;
	varying vec3 vViewPosition;
	varying float vLocalY;
	varying vec2 vBumpUV;
	void main() {
		vec3 N = normalize(vViewNormal);
		if (!gl_FrontFacing) N = -N;
		vec3 V = normalize(vViewPosition);
		vec3 incident = normalize(-vViewPosition);
		float ndoti = dot(incident, N);
		vec3 reflected = normalize(incident + N * abs(2.0 * ndoti));
		vec2 reflectionUV = vec2((reflected.x + 1.0) * 0.5, (reflected.y + 1.0) * 0.25);
		vec3 environmentReflection = texture2D(uFlowEnv, reflectionUV).rgb;
		float baseMask = 0.0;
		if (uBaseSplit > 0.0) baseMask = 1.0 - smoothstep(uBaseSplit - 0.003, uBaseSplit + 0.003, vLocalY);
		vec3 surfaceTint = mix(uTint, uBaseTint, baseMask);
		float fresnel = 1.0 - clamp(abs(dot(N, V)), 0.0, 1.0);
		float fresnelSize = mix(uFresnelSize, 100.0, baseMask);
		float bright = fresnelSize * 10.0 * pow(fresnel, 4.0);
		if (fresnel > 0.9) {
			float t = clamp((1.0 - fresnel) / 0.1, 0.0, 1.0);
			bright *= (1.0 - cos(3.14159265 * t)) * 0.5;
		}
		bright = clamp(bright, 0.0, 255.0) / 255.0;
		vec2 bumpUV = vBumpUV + uBumpOffset;
		float bumpA = texture2D(uBumpMap, bumpUV).r;
		float bumpB = texture2D(uBumpInverseMap, bumpUV + uBumpPairOffset).r;
		float emboss = bumpB - bumpA;
		vec2 screenUV = gl_FragCoord.xy / uResolution;
		vec2 refractionOffset = -N.xy * uRefractionPixels / uResolution;
		vec2 embossOffset = N.xy * emboss * uBumpStrength / uResolution;
		vec2 refractedUV = clamp(screenUV + refractionOffset + embossOffset, vec2(0.001), vec2(0.999));
		vec3 refractedColor = texture2D(uSceneColor, refractedUV).rgb;
		vec3 bodyColor = mix(refractedColor, refractedColor * surfaceTint, 0.85);
		float rim = min(bright, 0.30);
		vec3 fresnelEmission = surfaceTint * rim * uEmissionStrength;
		vec3 embossColor = vec3(emboss * uBumpRelief);
		vec3 finalColor = bodyColor + environmentReflection * uReflectionStrength + fresnelEmission + embossColor;
		finalColor = clamp(finalColor, vec3(0.0), vec3(1.0));
		gl_FragColor = vec4(finalColor, 0.5 * uScreenOpacity);
		#include <colorspace_fragment>
	}

`;
function createRodGlassMaterial(tint) {
	return new THREE.ShaderMaterial({
		uniforms: {
			uSceneColor: { value: refractionTarget.texture },
			uBumpMap: { value: bumpTexture },
			uResolution: { value: new THREE.Vector2(refractionTarget.width, refractionTarget.height) },
			uBumpOffset: { value: new THREE.Vector2(0, 0) },
			uBumpPairOffset: { value: new THREE.Vector2(-0.008, -0.008) },
			uRefractionPixels: { value: 8.0 },
			uFresnelSize: { value: 160.0 },
			uBumpStrength: { value: 0.8 },
			uBumpRelief: { value: 8.0 / 255.0 * 0.5 },
			uTint: { value: new THREE.Color(tint) },
			uBaseSplit: { value: 0 },
			uBaseTint: { value: new THREE.Color(0xa7d9ff) },
			uScreenOpacity: { value: 1 },
			uEmissionStrength: { value: 10 },
			uFlowEnv: { value: flowTexture },
			uBumpInverseMap: { value: bumpInverseTexture },
			uReflectionStrength: { value: 0.15 }
		},
		vertexShader: rodVertexShader,
		fragmentShader: rodFragmentShader,
		side: THREE.DoubleSide,
		transparent: true,
		depthWrite: true,
		depthTest: true,
		toneMapped: false
	});
}
const rodRing = new THREE.Group();
configGroup.add(rodRing);
const rods = [];
const rodMaterials = [];
const rodSlotSplits = new Array(ROD_COUNT).fill(0);
const ROD_BODY_RGB = [0x47, 0x7f, 0xa3];
const ROD_FRONT_RGB = [0x79, 0xb8, 0xda];
let ringOffset = Math.floor(initialClock.hours) % ROD_COUNT;
const rodSlotColors = Array.from({ length: ROD_COUNT }, (_, i) => (i === ringOffset ? [...ROD_FRONT_RGB] : [...ROD_BODY_RGB]));
for (let i = 0; i < ROD_COUNT; i++) {
	const angle = (i / ROD_COUNT) * TWO_PI - Math.PI;
	const material = createRodGlassMaterial(0x2d5566);
	const rod = new THREE.Mesh(rodGeometry, material);
	rod.position.set(-Math.sin(angle) * ROD_RING_RADIUS, Math.cos(angle) * ROD_RING_RADIUS, 0);
	rod.rotation.z = angle;
	rodRing.add(rod);
	rods.push(rod);
	rodMaterials.push(material);
	rod.userData.slotAngle = angle;
	rod.userData.glassMaterial = material;
}
let ringSpinY = 0;
let ringTiltZ = 0;
const qRingTilt = new THREE.Quaternion();
const qRingSpin = new THREE.Quaternion();
const qSlot = new THREE.Quaternion();
const qRodSpin = new THREE.Quaternion();
const refractionSize = new THREE.Vector2();
function resizeRefractionTarget() {
	renderer.getDrawingBufferSize(refractionSize);
	refractionTarget.setSize(refractionSize.x, refractionSize.y);
	for (const material of rodMaterials) material.uniforms.uResolution.value.copy(refractionSize);
}
resizeRefractionTarget();
function approachColorComponent(current, target, step) {
	if (current < target) return Math.min(current + step, target);
	if (current > target) return Math.max(current - step, target);
	return current;
}
function lerpAngle(current, target, alpha) {
	const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
	return current + difference * alpha;
}
function updateConfigRods(delta) {
	const clockValues = getClockValues();
	ringOffset = Math.floor(clockValues.hours) % ROD_COUNT;
	const frameStep = delta * 60;
	for (let slot = 0; slot < ROD_COUNT; slot++) {
		const target = slot === ringOffset ? ROD_FRONT_RGB : ROD_BODY_RGB;
		const current = rodSlotColors[slot];
		for (let c = 0; c < 3; c++) current[c] = approachColorComponent(current[c], target[c], frameStep);
	}
	const targetSplit = 1 - clockValues.minutes / 60;
	for (let slot = 0; slot < ROD_COUNT; slot++) {
		if (slot !== ringOffset) rodSlotSplits[slot] = 0;
		else rodSlotSplits[slot] = Math.min(rodSlotSplits[slot] + 0.004 * frameStep, targetSplit);
	}
	const targetSpinY = clockValues.seconds * (TWO_PI / 60);
	const targetTiltZ = Math.PI - ringOffset * (TWO_PI / ROD_COUNT);
	if (!configRodsInitialized) {
		ringSpinY = targetSpinY;
		ringTiltZ = targetTiltZ;
		configRodsInitialized = true;
	} else {
		const SPIN_SNAP_THRESHOLD = 201 * TWO_PI / 65536;
		const spinMagnitude = Math.abs(Math.atan2(Math.sin(ringSpinY), Math.cos(ringSpinY)));
		if (spinMagnitude < SPIN_SNAP_THRESHOLD) ringTiltZ = targetTiltZ;
		else ringTiltZ = lerpAngle(ringTiltZ, targetTiltZ, 0.1);
		ringSpinY = lerpAngle(ringSpinY, targetSpinY, 0.1);
	}
	qRingTilt.setFromAxisAngle(axisZ, ringTiltZ);
	qRingSpin.setFromAxisAngle(axisY, ringSpinY);
	rodRing.quaternion
		.copy(camera.quaternion)
		.multiply(qRingTilt)
		.multiply(qRingSpin);
	qRodSpin.setFromAxisAngle(axisY, ringSpinY * 4);
	for (let i = 0; i < ROD_COUNT; i++) {
		const rod = rods[i];
		qSlot.setFromAxisAngle(axisZ, rod.userData.slotAngle);
		rod.quaternion
			.copy(qSlot)
			.multiply(qRodSpin);
		const slot = (i + ringOffset) % ROD_COUNT;
		rod.userData.slot = slot;
		const rgb = rodSlotColors[slot];
		const hex = (Math.round(rgb[0]) << 16) | (Math.round(rgb[1]) << 8) | Math.round(rgb[2]);
		const material = rod.userData.glassMaterial;
		//material.uniforms.uScreenOpacity.value = configTransition.rodOpacity;
		material.uniforms.uTint.value.setHex(hex);
		material.uniforms.uFresnelSize.value = i === 0 ? 200.0 : 160.0;
		const bumpPhase = slot * 0.1;
		material.uniforms.uBumpOffset.value.set(bumpPhase, bumpPhase);
		material.uniforms.uBaseSplit.value = i === 0 ? rodSlotSplits[slot] : 0;
	}
	const center = new THREE.Vector3(0, 0, 0).project(camera);
	center.x -= 0.4;
	rodRing.position.copy(center.unproject(camera));
	/*console.table(rods.map((rod, i) => ({
		physical: i,
		clockSlot: rod.userData.slot,
		tint: '#' + rod.userData.glassMaterial
			.uniforms.uTint.value.getHexString(),
		opacity: rod.userData.glassMaterial
			.uniforms.uScreenOpacity.value
	})));*/
}
let backdropFrame = 0;
let sceneSettledEmitted = false;
const clock = new THREE.Clock();
function animate() {
	requestAnimationFrame(animate);
	const delta = clock.getDelta();
	frameCounter++;
	const elapsed = (performance.now() - startTime) / 1000;
	entryProgress = Math.min(elapsed / ENTRY_DURATION, 1);
	updateCamera(delta);
	camera.updateMatrixWorld(true);
	updateOrbs(delta);
	updateConfigTransition(delta);
	updateConfigRods(delta);
	if (entryProgress >= 1 && !sceneSettledEmitted) { sceneSettledEmitted = true; emitOSDSEvent('main:settled'); }
	backdropFrame += delta * 60;
	backdrop.update(backdropFrame, configTransition.backdropFade);
	DRS.update(renderer);
	if (currentScreen === 'config') {
		const rodsWereVisible = rodRing.visible;
		rodRing.visible = false;
		renderer.setRenderTarget(refractionTarget);
		renderer.render(scene, camera);
		renderer.setRenderTarget(null);
		rodRing.visible = rodsWereVisible;
		renderer.render(scene, camera);
	} else renderer.render(scene, camera);
}
function resizeRenderer() {
	const width = bg.clientWidth;
	const height = bg.clientHeight;
	if (!width || !height) return;
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.setSize(width, height);
	camera.aspect = width / height;
	camera.updateProjectionMatrix();
	resizeRefractionTarget();
}
const resizeObserver = new ResizeObserver(resizeRenderer);
resizeObserver.observe(bg);
resizeRenderer();
const audioReady = preloadAudio();
let menuStarted = false;
async function _runMenu() {
	if (menuStarted) return;
	await audioReady;
	const playback = await playLoginAudio();
	menuStarted = true;
	bg.appendChild(renderer.domElement);
	startTime = playback.performanceStartAt;
	entryProgress = 0;
	clock.start();
	requestAnimationFrame(() => { requestAnimationFrame(() => { renderer.domElement.style.opacity = 1; }); });
	animate();
}
export function runMenu() {
	if (document.readyState === "complete") _runMenu();
	else window.addEventListener("load", _runMenu);
	return { domElement: renderer.domElement, setScreen };
}
window.addEventListener('introdone', runMenu);
