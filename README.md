# Sled Run

A 3D sled ride down an endless mountain at night. Lanterns keep your light on.

![Sled Run](screenshot.jpg)

## How it works

- Steer with left and right, A and D, the mouse or a finger
- Space spins in the air after a ramp
- Lanterns refill your light, every third one raises the multiplier
- Hit a tree or a rock and you start over
- P pauses, M turns the sound off
- `?seed=123` repeats a course, `?demo=1` lets the autopilot ride

## Run it

No install and no build step. Serve the folder with any static server:

```sh
python -m http.server 8000
```

Then open http://localhost:8000

Everything stays in your browser. The page makes no requests to other sites.

## How it was made

One prompt to Astra 6.3, 19 minutes, code not edited after. Clip: https://x.com/kiratkhshi/status/2132758702050656572

three.js is included in `vendor` under its own MIT license.

MIT license
