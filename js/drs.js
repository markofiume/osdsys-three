export const DRS = {
	targetFPS: 50,
	minWidth: 640,
	minHeight: 480,
	minScale: 0.1,
	maxScale: 1.0,
	scale: 1.0,
	stepDown: 0.05,
	stepUp: 0.05,
	sampleInterval: 20,
	cooldown: 20,
	lastSample: performance.now(),
	lastChange: performance.now(),
	frames: 0,
	fps: 0,
	update(renderer, deltaTime) {
		this.frames++;
		const now = performance.now();
		if (now - this.lastSample < this.sampleInterval) return;
		this.fps = this.frames * 1000 / (now - this.lastSample);
		this.frames = 0;
		this.lastSample = now;
		if (now - this.lastChange < this.cooldown) return;
		let newScale = this.scale;
		if (this.fps < this.targetFPS - 2)
			newScale -= this.stepDown;
		else if (this.fps > this.targetFPS + 5)
			newScale += this.stepUp;
		newScale = Math.max(this.minScale, Math.min(this.maxScale, newScale));
		if (newScale !== this.scale) {
			this.scale = newScale;
			this.lastChange = now;
			this.resize(renderer);
			if (
				typeof DEBUG !== 'undefined'
				&& DEBUG?.drs !== undefined
				&& DEBUG.drs >= 3
			) console.log(`DRS: ${this.fps.toFixed(1)} FPS | ` + `${(this.scale * 100).toFixed(0)}% resolution`);
		}
	},
	resize(renderer) {
		const canvas = renderer.domElement;
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		const dpr = window.devicePixelRatio || 1;
		const maxWidth = Math.round(width * dpr);
		const maxHeight = Math.round(height * dpr);
		const minScale = Math.max(this.minWidth / maxWidth, this.minHeight / maxHeight);
		const scale = Math.max(Math.min(this.scale, 1), Math.min(minScale, 1));
		const renderWidth = Math.round(maxWidth * scale);
		const renderHeight = Math.round(maxHeight * scale);
		renderer.setPixelRatio(1);
		renderer.setSize(renderWidth, renderHeight, false);
	}
};
