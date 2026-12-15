# Dario Kart 8 Deluxe

Pick a course or jump straight into Rainbow Rush. Each race has three laps against seven computer-controlled Darios. Your best times and sound preference stay in your browser.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | Left and right arrows or A and D | Hold an arrow |
| Brake | Down arrow or S | Brake |
| Drift | Hold Shift or Z while steering | Hold Drift and steer |
| Use item | Space | Tap the item |
| Pause | Escape or P | Pause button |

The kart accelerates automatically. Release a drift when the sparks turn blue for a short boost, or wait for gold for a longer one. Dario coins increase your maximum speed up to the first ten, then every set of ten gives a boost. Question cubes give a turbo, invincibility, a coin magnet, or a zap that slows the drivers ahead.

## Host

The game is static and requires a WebGL 2 browser. All assets, fonts, and Three.js are served locally. The existing Compose deployment binds to loopback and uses a separate Tailscale Serve port. Deployment settings live in the untracked `.env` in this workspace.

```sh
docker compose up -d
docker compose port race 80
```

To retire this deployment, first confirm the 8455 route still points to the game on port 4179.

```sh
tailscale serve status
tailscale serve --https=8455 off
docker compose down
```

## Race simulation tests

Run from this directory. No dependency installation is needed.

```sh
docker run --rm --memory=256m --cpus=1 --label owner=dario-kart --label worktree=1cc2832b -v "$PWD:/game:ro" -w /game node:22-slim node tests/race.mjs
```
