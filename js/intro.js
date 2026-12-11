// Filename: intro.js
import * as THREE from 'three';
import { playBootAudio } from './audio.js';
import { fetchTextures } from './locations.js';
//import { DRS } from '/scripts/tjs-drs.js';
const textures = await fetchTextures();
function emitOSDSEvent(name, detail = {}) {
	window.dispatchEvent(new Event(`osdsys:${name}`/*, { detail, bubbles: false }*/));
	if (typeof DEBUG !== 'undefined'
		&& DEBUG?.osdsevent !== undefined
		&& DEBUG.osdsevent >= 1)
		console.log(`emitOSDSevent: Fired event osdsys:${name} to window`);
}
let introgo = true;
const deg = THREE.MathUtils.degToRad;
const renderer = new THREE.WebGLRenderer({ antialias: true });
const clock = new THREE.Clock();
const textureloader = new THREE.TextureLoader();
const bg = document.getElementById('osdsys-three');
renderer.setSize(bg.clientWidth, bg.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
//DRS.resize(renderer);
const drawsize = renderer.getDrawingBufferSize(new THREE.Vector2());
const reftarget = new THREE.WebGLRenderTarget(
    drawsize.x,
    drawsize.y,
    {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: false
    }
);
reftarget.texture.colorSpace = THREE.NoColorSpace;
reftarget.texture.generateMipmaps = false;
const refractionSize = new THREE.Vector2(
    drawsize.x,
    drawsize.y
);
renderer.domElement.style.display = 'block';
const fadeOverlay = document.createElement('div');
Object.assign(fadeOverlay.style, {
	position: 'fixed',
	inset: '0',
	width: '100%',
	height: '100%',
	background: '#000000',
	opacity: '0',
	pointerEvents: 'none',
	zIndex: '9999'
});
document.body.appendChild(fadeOverlay);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(16, bg.clientWidth / bg.clientHeight, 0.1, 1000);
camera.position.set(0, 150, 0);
camera.rotation.set(deg(-90), 0, -0.12);
// Italy / PAL: 50 FPS, timestep 1.2.
// Set to false for NTSC: 60 FPS, timestep 1.0.
const intro_pal = true;
const intro_fps = intro_pal ? 50 : 60;
const intro_timestep = intro_pal ? 1.2 : 1.0;
const intro_splash_fadeinat = 0.667;
const intro_splash_fadeoutat = 4.667 - 0.750;
const intro_framelength = 1 / intro_fps;
const intro_statelevels = [16, 56, 104, 320, 672, 800, 1160, 1160];
const intro_bootparam = 100;
const intro_immediategoparams = new Set([ 100, 106, 107, 108, 109, 110, 111, 112, 114, 115, 116 ]);
const intro = {
	accumulator: 0,
	frame: 0,
	pos_z: 16,
	rotation: -0.12,
	pos_speed: 0.04,
	rot_speed: 0.001,
	pos_accel1: 0,
	pos_accel2: 0,
	rot_accel: 0,
	state: 0,
	go: false,
	finished: false
};
let intro_splash_shown = false;
let intro_splash_hidden = false;
// i would remove these 2 vars above but if i do then emitOSDSevent fires every frame instead of once
function updateIntroSplashEvents(elapsedTime) {
	if (!intro_splash_shown && elapsedTime >= intro_splash_fadeinat) {
		intro_splash_shown = true;
		emitOSDSEvent('intro:sce:show');
	}

	if (!intro_splash_hidden && elapsedTime >= intro_splash_fadeoutat) {
		intro_splash_hidden = true;
		emitOSDSEvent('intro:sce:hide');
	}
}
scene.add(camera);
const fogtextures = {
	fog1: textureloader.load(textures.texofog1),
	fog2: textureloader.load(textures.texofog2),
	fog4: textureloader.load(textures.texofog4),
};
for (const texture of Object.values(fogtextures)) {
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
	texture.anisotropy = 1;
	texture.colorSpace = THREE.NoColorSpace;
}
const fogGroup = new THREE.Group();
fogGroup.rotation.x = -Math.PI / 2;
fogGroup.position.set(0, camera.position.y - 118, 0);
scene.add(fogGroup);
const fogLayers = [];
const fogTextureOrder = [
	fogtextures.fog4,
	fogtextures.fog2,
	fogtextures.fog1,
	fogtextures.fog4,
	fogtextures.fog2,
	fogtextures.fog1
];
const fogSpeeds = [
	0.0007,
	0.0013,
	0.0018,
	0.0022,
	0.0025,
	0.0027
];
const fogBlendFix = 20 / 128;
for (let i = 0; i < 6; i++) {
	const geometry = new THREE.PlaneGeometry(96, 96, 16, 16);
	geometry.translate(2, 0, 0);
	const positions = geometry.attributes.position;
	const colors = new Float32Array(positions.count * 3);
	const maxDistance = Math.sqrt(5202);
	for (let j = 0; j < positions.count; j++) {
		const x = positions.getX(j);
		const y = positions.getY(j);
		const dx = -6.1 - x;
		const dy = -3.0 - y;
		const distance = Math.sqrt(dx * dx + dy * dy);
		const fogStrength = 0.25;
		const blue = THREE.MathUtils.clamp((maxDistance - distance * 4) * 96 / maxDistance, 0, 127);
		colors[j * 3] = blue * 0.10 / 255 * fogBlendFix * fogStrength;
		colors[j * 3 + 1] = blue * 0.15 / 255 * fogBlendFix * fogStrength;
		colors[j * 3 + 2] = blue / 255 * fogBlendFix * fogStrength;
	}
	geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
	const texture = fogTextureOrder[i].clone();
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.repeat.set(8, 8);
	const material = new THREE.MeshBasicMaterial({
		map: texture,
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		depthTest: false,
		blending: THREE.CustomBlending,
		blendEquation: THREE.AddEquation,
		blendSrc: THREE.OneFactor,
		blendDst: THREE.OneFactor,
		blendEquationAlpha: THREE.AddEquation,
		blendSrcAlpha: THREE.OneFactor,
		blendDstAlpha: THREE.OneFactor,
		side: THREE.DoubleSide,
		toneMapped: false
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.z = i * 5;
	mesh.renderOrder = 10 + i;
	fogGroup.add(mesh);
	fogLayers.push({
		mesh,
		texture,
		speed: fogSpeeds[i],
		offset: 0
	});
}
const lightTarget = new THREE.Object3D();
lightTarget.position.set(0, -16, 0);
scene.add(lightTarget);
function addTowerLight(x, y, z, intensity) {
	const light = new THREE.DirectionalLight(0xffffff, intensity);
	light.position.set(
		lightTarget.position.x + x,
		lightTarget.position.y + y,
		lightTarget.position.z + z
	);
	light.target = lightTarget;
	scene.add(light);
}
addTowerLight(0.0, 1.0, 0.0, 1.0);
addTowerLight(0.5, 0.0, -0.5, 0.3);
addTowerLight(-0.5, 0.0, 0.5, 0.3);
const lightDefinitions = [
	{ color: 0x208000 }, // Green
	{ color: 0x802040 }, // Pink
	{ color: 0x800000 }, // Red
	{ color: 0x402080 }  // Purple
];
const glowTexture = textureloader.load(textures.texocrbl);
glowTexture.colorSpace = THREE.NoColorSpace;
const lightGroup = new THREE.Group();
scene.add(lightGroup);
const lightTrailGroup = new THREE.Group();
camera.add(lightTrailGroup);
const lightPositionsHistory = Array.from({ length: 4 }, () => []);
const lightSprites = [];
const trailLength = 128;
const lightTrails = [];
for (let l = 0; l < 4; l++) {
	const positions = new Float32Array(trailLength * 2 * 3);
	const alphas = new Float32Array(trailLength * 2);
	const indices = [];
	for (let i = 0; i < trailLength - 1; i++) {
		const a = i * 2;
		const b = a + 1;
		const c = a + 2;
		const d = a + 3;
		indices.push(a, b, c);
		indices.push(b, d, c);
	}
	const geometry = new THREE.BufferGeometry();
	const positionAttribute = new THREE.BufferAttribute(positions, 3);
	positionAttribute.setUsage(THREE.DynamicDrawUsage);
	const alphaAttribute = new THREE.BufferAttribute(alphas, 1);
	alphaAttribute.setUsage(THREE.DynamicDrawUsage);
	geometry.setAttribute('position', positionAttribute);
	geometry.setAttribute('trailAlpha', alphaAttribute);
	geometry.setIndex(indices);
	const material = new THREE.ShaderMaterial({
		uniforms: { uColor: { value: new THREE.Color(lightDefinitions[l].color) } },
		vertexShader: `
			attribute float trailAlpha;
			varying float vTrailAlpha;
			void main() {
				vTrailAlpha = trailAlpha;
				gl_Position =
					projectionMatrix *
					modelViewMatrix *
					vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			uniform vec3 uColor;
			varying float vTrailAlpha;
			void main() { gl_FragColor = vec4(uColor, vTrailAlpha); }
		`,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		depthTest: false,
		toneMapped: false,
		side: THREE.DoubleSide,
	});
	const line = new THREE.Mesh(geometry, material);
	line.frustumCulled = false;
	line.renderOrder = 49;
	line.visible = false;
	lightTrailGroup.add(line);
	lightTrails.push(line);
}
for (let i = 0; i < 4; i++) {
	const outerMaterial = new THREE.MeshBasicMaterial({
		map: glowTexture,
		color: lightDefinitions[i].color,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		depthTest: false,
		side: THREE.DoubleSide,
		toneMapped: false
	});
	const innerMaterial = new THREE.MeshBasicMaterial({
		map: glowTexture,
		color: 0xffffff,
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		depthTest: false,
		side: THREE.DoubleSide,
		toneMapped: false
	});
	const outer = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), outerMaterial);
	const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), innerMaterial);
	outer.renderOrder = 50;
	inner.renderOrder = 51;
	lightGroup.add(outer, inner);
	lightSprites.push({ outer, inner });
}
const cubeSeedTable = [
	[3.5679, 0.5447, 2.5932],
	[-0.9042, -1.1173, 3.7952],
	[3.2639, -2.6491, 4.1075],
	[-3.7296, -2.3677, 4.3654],
	[-3.1017, 2.2409, 4.5429]
];
const cubeGroup = new THREE.Group();
scene.add(cubeGroup);
const cubeGeometry = new THREE.BoxGeometry(3.6, 3.6, 3.6);
const [texoref, texoblpSource, texoblprSource] =
	await Promise.all([
		textureloader.loadAsync(textures.texoref),
		textureloader.loadAsync(textures.texoblp),
		textureloader.loadAsync(textures.texoblpr)
	]);
texoref.colorSpace = THREE.SRGBColorSpace;
for (const texture of [texoref, texoblpSource, texoblprSource]) {
	texture.wrapS = THREE.ClampToEdgeWrapping;
	texture.wrapT = THREE.ClampToEdgeWrapping;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.generateMipmaps = false;
}
function alphaToGrayscaleTexture(source) {
	const image = source.image;
	const canvas = document.createElement('canvas');
	canvas.width = image.width;
	canvas.height = image.height;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	context.drawImage(image, 0, 0);
	const sourcePixels = context.getImageData(0, 0, image.width, image.height).data;
	const pixels = new Uint8Array(image.width * image.height * 4);
	for (let i = 0; i < image.width * image.height; i++) {
		const value = sourcePixels[i * 4 + 3];
		const p = i * 4;
		pixels[p] = value;
		pixels[p + 1] = value;
		pixels[p + 2] = value;
		pixels[p + 3] = 255;
	}
	const texture = new THREE.DataTexture(
		pixels,
		image.width,
		image.height,
		THREE.RGBAFormat
	);
	texture.colorSpace = THREE.NoColorSpace;
	texture.wrapS = THREE.ClampToEdgeWrapping;
	texture.wrapT = THREE.ClampToEdgeWrapping;
	texture.magFilter = THREE.LinearFilter;
	texture.minFilter = THREE.LinearFilter;
	texture.needsUpdate = true;
	return texture;
}
const cubeVertexShader = `
	varying vec3 vViewNormal;
	varying vec3 vViewPosition;
	varying float vLocalY;
	varying vec2 vBumpUV;
	void main() {
		vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
		vViewNormal = normalize(normalMatrix * normal);
		vViewPosition = -mvPosition.xyz;
		vLocalY = clamp((position.y + 1.8) / 3.6, 0.0, 1.0);
		vBumpUV = uv * 1.5;
		gl_Position = projectionMatrix * mvPosition;
	}
`;
const cubeFragmentShader = `
	uniform sampler2D uSceneColor;
	uniform vec2 uResolution;
	uniform float uRefractionPixels;
	uniform float uDarkness;
	varying vec3 vViewNormal;
	void main() {
		vec3 N = normalize(vViewNormal);
		if (!gl_FrontFacing) N = -N;
		vec2 screenUV = gl_FragCoord.xy / uResolution;
		vec2 refractionOffset = -N.xy * uRefractionPixels / uResolution;
		vec2 refractedUV = clamp(screenUV + refractionOffset, vec2(0.001), vec2(0.999));
		vec3 refractedColor = texture2D(uSceneColor, refractedUV).rgb;
		vec3 finalColor = mix(refractedColor, vec3(0.0), uDarkness);
		gl_FragColor = vec4(finalColor, 1.0);
		#include <colorspace_fragment>
	}

`;
const texoblpMap = alphaToGrayscaleTexture(texoblpSource);
const texoblprMap = alphaToGrayscaleTexture(texoblprSource);
const cubeBumpTexture = textureloader.load(textures.texcbump);
cubeBumpTexture.wrapS = THREE.RepeatWrapping;
cubeBumpTexture.wrapT = THREE.RepeatWrapping;
cubeBumpTexture.magFilter = THREE.LinearFilter;
cubeBumpTexture.minFilter = THREE.LinearFilter;
cubeBumpTexture.generateMipmaps = false;
cubeBumpTexture.colorSpace = THREE.NoColorSpace;
/*const cubeMaterial = new THREE.MeshPhysicalMaterial({
	color: 0x999999,
	//map: texoref,
	metalness: 0,
	roughness: 0.025,
	roughnessMap: texoblpMap,
	bumpMap: texoblprMap,
	bumpScale: 0.004,
	transmission: 1.0,
	opacity: 1.0,
	transparent: false,
	thickness: 0.4,
	ior: 1.15,
	clearcoat: 0,
	depthTest: true,
	depthWrite: true,
	toneMapped: false
});*/ // old, gross
const cubeMaterial = new THREE.ShaderMaterial({
	uniforms: {
		uSceneColor: { value: reftarget.texture },
		uResolution: { value: refractionSize.clone() },
		uRefractionPixels: { value: 8.0 },
		uDarkness: { value: 0.18 }
	},
	vertexShader: cubeVertexShader,
	fragmentShader: cubeFragmentShader,
	side: THREE.DoubleSide,
	transparent: true,
	depthWrite: true,
	depthTest: true,
	toneMapped: false
});
const cubeMaterials = Array(6).fill(cubeMaterial);
const cubeStates = [];
for (let i = 0; i < 5; i++) {
	const seed = cubeSeedTable[i];
	const d = i === 2 ? 0.9 : (i - 2) * 0.8;
	const anchor = new THREE.Vector3(seed[0] * 3.5, seed[1] * 3.5, seed[2] * -15.0 + 150.0);
	const rate = new THREE.Vector3(0.0031 / d, d * 0.0022, d / 1000.0 + 0.0013);
	const initialAngle = d * (i % 3) * 3.7 + 0.2856;
	const angles = new THREE.Vector3(
		initialAngle,
		initialAngle,
		initialAngle
	);
	const mesh = new THREE.Mesh(cubeGeometry, cubeMaterials);
	mesh.position.set(anchor.x, 166 - anchor.z, -anchor.y);
	mesh.rotation.order = 'XYZ';
	mesh.renderOrder = 1000 + i;
	mesh.frustumCulled = true;
	cubeGroup.add(mesh);
	cubeStates.push({ mesh, angles, rate });
}
function updateCubes() {
	for (const cube of cubeStates) {
		const { angles, rate, mesh } = cube;
		angles.x += rate.x;
		angles.y += rate.y;
		angles.z += rate.z;
		for (const axis of ['x', 'y', 'z']) {
			if (angles[axis] > Math.PI) angles[axis] -= Math.PI * 2;
			else if (angles[axis] < -Math.PI) angles[axis] += Math.PI * 2;
		}
		mesh.rotation.set(-angles.x, angles.z, angles.y, 'XYZ');
	}
}
const towers = new THREE.Group();
const geometry_tower = new THREE.BoxGeometry(2, 1, 2);
const towerPositions = geometry_tower.attributes.position;
const towerNormals = geometry_tower.attributes.normal;
const towerColors = new Float32Array(towerPositions.count * 3);
for (let i = 0; i < towerPositions.count; i++) {
	const endBrightness = THREE.MathUtils.clamp(towerPositions.getY(i) + 0.5, 0, 1);
	const sideFactor = Math.abs(towerNormals.getY(i)) < 0.5 ? 0.8 : 1.0;
	const brightness = endBrightness * sideFactor;
	towerColors[i * 3] = brightness;
	towerColors[i * 3 + 1] = brightness;
	towerColors[i * 3 + 2] = brightness;
}
geometry_tower.setAttribute('color', new THREE.BufferAttribute(towerColors, 3));
const texture_tower = textureloader.load(textures.texowal0);
texture_tower.colorSpace = THREE.SRGBColorSpace;
const material_tower = new THREE.MeshLambertMaterial({ map: texture_tower, vertexColors: true });
for (let x = 0; x < 14; x++) {
	for (let y = 0; y < 9; y++) {
		const min = 1;
		const max = 16 * 3;
		/*function randomExtreme(min, max, power = 3) {
			const random = Math.random();
			const value = random < 0.5 ? Math.pow(Math.random(), power) : 1 - Math.pow(Math.random(), power);
			return Math.floor(value * (max - min + 1)) + min;
		}*/
		function randomExtreme(min, max, step = 8, power = 3) {
			const random = Math.random();
			// hehe, U-shaped distribution, either low or tall
			const value = random < 0.5 ? Math.pow(Math.random(), power) : 1 - Math.pow(Math.random(), power);
			const raw = value * (max - min + 1) + min;
			return Math.max(step, Math.min(max - (max % step), Math.round(raw / step) * step));
		}
		const height = randomExtreme(min, max, 12);
		const nx = (x - 6.5) / 6.5;
		const ny = (y - 4) / 4;
		const radius = Math.sqrt(nx * nx + ny * ny);
		const centerFade = THREE.MathUtils.smoothstep(radius, 0.15, 1.3);
		const centerBrightness = THREE.MathUtils.lerp(1.0, 0.18, centerFade);
		const towerMaterial = material_tower.clone();
		towerMaterial.color.setScalar(centerBrightness);
		let tower = new THREE.Mesh(geometry_tower, towerMaterial);
		tower.scale.x = 1;
		tower.scale.y = height + 64;
		tower.scale.z = 1;
		tower.position.x = (x - 6.5) * 2.4;
		tower.position.y = 0 + (height / 2);
		tower.position.z = (y - 4) * 2.4;
		if (Math.random() * 1000 >= 600) tower.visible = false;
		towers.add(tower);
	}
}
towers.position.set(0, -16, 0);
scene.add(towers);
const lightsSeed = 4002;
const lightMotionSpeed = 0.8;
function updateLights(frame) {
    camera.updateMatrixWorld(true);
    const cameraRight = new THREE.Vector3(1, 0, 0);
    for (let l = 0; l < 4; l++) {
        const c = Math.cos((frame + lightsSeed + l * 17) * 0.01 * (l + 10) * 0.1);
        const s = Math.sin((frame + lightsSeed + l * 15) * 0.005 * (l + 10) * 0.1);
        const ps2X = (10 - l) * c;
        const ps2Y = (3 + l) * s;
        const ps2Z = c * 12 + 88;
        const position = new THREE.Vector3(ps2X, ps2Z, -ps2Y);
        lightSprites[l].outer.position.copy(position);
        lightSprites[l].inner.position.copy(position);
        lightSprites[l].outer.quaternion.copy(camera.quaternion);
        lightSprites[l].inner.quaternion.copy(camera.quaternion);
        const cameraPosition = camera.worldToLocal(position.clone());
        const history = lightPositionsHistory[l];
        history.unshift(cameraPosition);
        if (history.length > trailLength) history.pop();
        const line = lightTrails[l];
        const positions = line.geometry.attributes.position;
        const alphas = line.geometry.attributes.trailAlpha;
        const lastIndex = Math.max(history.length - 1, 1);
        const trailWidthPx = 4;
        for (let i = 0; i < history.length; i++) {
            const point = history[i];
            const previous = history[Math.max(0, i - 1)];
            const next = history[Math.min(history.length - 1, i + 1)];
            const tangent = next.clone().sub(previous).normalize();
            const viewDirection = point.clone().negate().normalize();
            const side = new THREE.Vector3() .crossVectors(tangent, viewDirection);
            if (side.lengthSq() < 0.000001) side.copy(cameraRight).addScaledVector(tangent, -cameraRight.dot(tangent));

            side.normalize();
            const distance = point.length();
            const worldPerPixel =
                2 * distance *
                Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) /
                renderer.domElement.height;
            const halfWidth = worldPerPixel * trailWidthPx * 0.5;
            const left = point.clone().addScaledVector(side, halfWidth);
            const right = point.clone().addScaledVector(side, -halfWidth);
            positions.setXYZ(i * 2, left.x, left.y, left.z);
            positions.setXYZ(i * 2 + 1, right.x, right.y, right.z);
            const age = i / lastIndex;
            const fade = 1.0 - age;
            const alpha = fade * 2;
            alphas.setX(i * 2, alpha);
            alphas.setX(i * 2 + 1, alpha);
        }
        positions.needsUpdate = true;
        alphas.needsUpdate = true;
        line.geometry.setDrawRange(0, (history.length - 1) * 6);
        line.visible = history.length > 1;
    }
}
function introTick() {
	if (intro.finished) return;
	intro.frame++;
	if (intro_statelevels[intro.state] < intro.pos_z) intro.state++;
	if (intro.state === 1) {
		intro.pos_accel1 = 0.0000004;
		if (intro_immediategoparams.has(intro_bootparam) && intro.frame > intro_fps * 4) {
			intro.go = true;
			intro.state++;
		}
	}
	else if (intro.state === 2) {
		if (intro.frame > intro_fps * 10) intro.go = true;
		if (intro.go) {
			intro.pos_accel2 = 0.0099;
			intro.rot_accel = 0.000195;
		}
	}
	const t = intro_timestep;
	intro.rot_speed += intro.rot_accel * t;
	intro.pos_speed += (intro.pos_accel2 + intro.pos_accel1 * 0.5) * t;
	intro.pos_accel2 += intro.pos_accel1 * t;
	intro.rotation += (intro.rot_speed + intro.rot_accel * 0.5) * t;
	intro.pos_z += (intro.pos_speed + intro.pos_accel2 * 0.5) * t;
	if (intro.rotation > Math.PI) intro.rotation -= Math.PI * 2;
	if (intro.rotation < -Math.PI) intro.rotation += Math.PI * 2;
	camera.position.y = 166 - intro.pos_z;
	camera.rotation.z = intro.rotation;
	updateCubes();
	if (intro.state >= 3) {
		intro.finished = true
		introgo = false;
		renderer.domElement.remove();
		fadeOverlay.remove();
		emitOSDSEvent('intro:done');
	};
}
function introRun(deltaTime) {
	if (intro.finished) return;
	intro.accumulator += deltaTime;
	while (intro.accumulator >= intro_framelength) {
		introTick();
		intro.accumulator -= intro_framelength;
		if (intro.finished) break;
	}
}
function updateIntroFade() {
	let alpha = 0;
	if (intro.frame < 2) alpha = 128;
	if (intro.pos_z > 72) alpha = (intro.pos_z - 72) * 4;
	if (intro.pos_z >= 320) alpha = 128;
	alpha = THREE.MathUtils.clamp(alpha, 0, 128);
	fadeOverlay.style.opacity = (alpha / 128).toString();
}
renderer.compile(scene, camera);
function animate() {
	requestAnimationFrame(animate);
	if (!introgo) return;
	const deltaTime = clock.getDelta();
	//updateIntroSplash(clock.elapsedTime);
	introRun(deltaTime);
	updateIntroFade();
	updateLights(clock.elapsedTime * 60 * lightMotionSpeed);
	updateIntroSplashEvents(clock.elapsedTime);
	for (const layer of fogLayers) {
		layer.offset += layer.speed * 60 * deltaTime;
		if (layer.offset > 1) layer.offset -= 1;
		layer.texture.offset.x = -layer.offset;
	}
	//camera.position.x += -0.03 * deltaTime; // nah
	// Two-pass rendering, to appease the 5 floating cubes
	//DRS.update(renderer);
	const cubesWereVisible = cubeGroup.visible;
	cubeGroup.visible = false;
	renderer.setRenderTarget(reftarget);
	renderer.render(scene, camera);
	renderer.setRenderTarget(null);
	cubeGroup.visible = cubesWereVisible;
	renderer.render(scene, camera);
}
const resizeObserver = new ResizeObserver(() => {
    const width = bg.clientWidth;
    const height = bg.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
});
resizeObserver.observe(bg);
//startIntro();
function cookieExists(name) { return document.cookie.split("; ").some(cookie => cookie.startsWith(name + "=")); }
function _runIntro() {
	bg.appendChild(renderer.domElement);
	playBootAudio().then(() => {
		clock.start();
		animate();
	}).catch(error => {
		console.error(error);
		clock.start();
		animate();
	});
}
export function runIntro() {
	if (!new URLSearchParams(window.location.search).has('osdsys-intro-skip')) {
		if (document.readyState === "complete") _runIntro();
		else window.addEventListener("load", _runIntro);
	} else emitOSDSEvent('intro:done');
	return { domElement: renderer.domElement; }
}
//if (cookieExists('sessionfirstrun')) window.dispatchEvent(new Event('introdone')); else _runIntro();
//_runIntro();