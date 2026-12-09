const prefix = new URL('../assets/', import.meta.url).href;
const TEXTURES = {
	texcbinv: prefix + '/texcbinv.png',
	texcblur: prefix + '/texcblur.png',
	texcbump: prefix + '/texcbump.png',
	texcflow: prefix + '/texcflow.png',
	texckabe: prefix + '/texckabe.png',
	texcnavi: prefix + '/texcnavi.png',
	texoblp:  prefix + '/texoblp.png',
	texoblpr: prefix + '/texoblpr.png',
	texocrbl: prefix + '/texocrbl.png',
	texofog1: prefix + '/texofog1.png',
	texofog2: prefix + '/texofog2.png',
	texofog4: prefix + '/texofog4.png',
	texoref:  prefix + '/texoref.png',
	texowal0: prefix + '/texowal0.png',
};
const AUDIO = {
	intro: prefix + '/intro.mp3',
	login: prefix + '/login.mp3',
	bgloop: prefix + '/bgloop.mp3',
};
export async function fetchTextures() {
	for (const [res, url] of Object.entries(TEXTURES)) {
		const test = await fetch(url);
		if (!test.ok) throw new Error(`osdsys-locations.js: HTTP error status code while validating asset "${res}" at URL "${url}":`, test.status);
		const type = test.headers.get('Content-Type');
		if (!type.startsWith('image/')) throw new Error(`osdsys-locations.js: Rejecting invalid MIME type ${type} for texture "${res}" at URL "${url}", expected MIME type image`);
	}
	return TEXTURES;
}
export async function fetchVoices() {
	for (const [res, url] of Object.entries(AUDIO)) {
		const test = await fetch(url);
		if (!test.ok) throw new Error(`osdsys-locations.js: HTTP error status code while validating asset "${res}" at URL "${url}":`, test.status);
		const type = test.headers.get('Content-Type');
		if (!type.startsWith('audio/')) throw new Error(`osdsys-locations.js: Rejecting invalid MIME type ${type} for voice asset "${res}" at URL "${url}", expected MIME type audio`);
	}
	return AUDIO;
}