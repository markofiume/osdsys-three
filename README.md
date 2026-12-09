# *osdsys-three*: an approximation of the PlayStation 2 OSDSYS in Three.js for use on the web
![A screenshot of the intro sequence, all handled by intro.js](crap/intro-640x480.png)
![A screenshot of the main menu, handled by menu.js](crap/spinnyspinny-640x480.png)
---
> [!NOTE]
> These animations are NOT direct result of actual reverse engineering, but merely an eyeballing of the PlayStation 2's BIOS animations, mixed with real reverse-engineered documentation from the [aap/osdbits](//github.com/aap/osdbits) project.

> [!NOTE]
> This project as a whole is still pretty crude: the shaders and the logic still need a lot of refining, so don't treat this as a perfect reconstruction!

## Layout and files
- `js/` is the bulk of the project: it contains 5 JavaScript modules, of which 2 handle the animations and are to be called in your website;
- `js/audio.js` is the music manager for the project, handling both intro music and background animation for the menu scene. It uses the Web Audio API for tha;
- `js/drs.js` is a Dynamic Resolution Scaler: every tenth of a second it checks the current FPS and if it's under a threshold, it reduces the rendering resolution. Worse viewing, sure, but it's better than having crap FPS values. Won't let it go below 640x480 tho. That's intentional;
- `js/intro.js` is the module that creates and runs the intro scene;
- `js/locations.js` is actually a pretty nifty idea: if you ever have to move your assets somewhere else, just specify that inside of here. It also handles validating and fetching the URLs;
- `js/menu.js` is the module that creates and runs the menu scene (yk the one with the 7 floating cyan **balls**);
- `assets/` contains textures and audio files ('voices') used by the animation scripts;
- `crap/` is, well, crap. you probably don't need it, just `rm -rf` it.

## Installation
Installing it is actually a pretty straightforward job: just clone the repo to wherever you like on your website's document root and import `intro.js` and `menu.js`.

***NOTE:** The script expects a div of ID 'osdsys-three' to be somewhere in the DOM, and it requires it to have a non-zero client area. It will drop it's canvas elements inside of there.*
**I havent fully tested my scripts against edge cases, so just follow my word okay? This is not a professional open source project**

## Usage
These modules export 2 functions, respectively `runIntro()` and `runMenu()`. If their name doesn't make it obvious, you're supposed to call them to achieve an animation :3.

Here's an example of how you'd invoke the intro:
```javascript
import { runIntro } from './osdsys-three/js/intro.js';
const intro = runIntro();
```
And to invoke the menu:
```javascript
import { runMenu } from './osdsys-three/js/menu.js';
const menu = runMenu();
```
***NOTE***: runMenu() in particular returns an object containing a function 'setScreen'. You use that to switch the menu scene between the pitch black background and the "System Configuration" scene with purple background and 12 crystal rods.

## Events based system
These animations communicate to other scripts via *events* invoked to window. All the events dispatched by the animations have the prefix 'osdsys:'.
Here i list all of em:
- `osdsys:intro:sce:show` is fired when it's time to show whatever your alternative to the fading "Sony Computer Entertaintment" logo is that you want to show. That's supposed to be handled by HTML and CSS here;
- `osdsys:intro:sce:hide` is always fired before `osdsys:intro:sce:show` and, as the name implies, announces that it's time to hide the SCE logo;
- `osdsys:intro:done` is fired when the animation has finished doing it's job and is ready for the next animation or job to start. You'd want to attach runMenu() to this event to simulate how the PS2 boots up to the main screen. **The background music does not stop immediately after osdsys:intro:done!**;
- `osdsys:main:settled` is fired when the menu has finished doing it's little boot up dance and when in the PS2 the console UI first shows up;
- `osdsys:config:enter:start` is fired at the start of the transition to the configuration scene;
- `osdsys:config:enter:done` is fired at the end of the transition to the configuration scene;
- `osdsys:config:leave:start` is fired at the start of the transition to the main menu scene:
- `osdsys:config:leave:done` is fired at the end of the transition to the main menu scene.
That should be about it for the usage. It's deliberately made extremely easy and modular, even a rock could draft up a fire looking site with this thing.

## Dependencies
This project was built and tested against a local copy of **Three.js v187** running on a **Firefox** browser. Still haven't fully tested on other web engines, however i doubt this piece of code is particularly strict on dependencies, just make sure WebGL is available and you're good to go! Proper testing on other platforms coming soon.

## A few notes
- The timings, lighting, camera movement etc. of the animation are verified against the documentation provided by [aap/osdbits](//github.com/aap/osdbits) and accurate enough. The same can't be said about a lot of the colors, since i had to manually tweak some trimmers inside the code to make it look as close to the real deal as possible. This is not a reverse engineering but an approximation of the output.
- The movement of the orbs and rods in the menu scene are accurate to the logic described in the reverse engineering notes: the position of the orbs, their orbiting radius, the position and rotation of the rods are all relative to the current date/time, down to the second. Try to experiment with your system clock and see how stuff changes!

## What about AI involvement in development?
AI was exclusively involved in documentation of logic, and shaders. All the code you see is written by me, the human developer, with minimal direct AI involvement.