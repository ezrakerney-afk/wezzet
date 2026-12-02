# Wezzet Remote agent

The program that runs on a device paired at https://wezzet.com/remote. Per-user, no admin rights, no service.

- Long-polls `https://wezzet.com/api/remote/poll` with its device token for connection offers and AI agent commands.
- Streams the screen as JPEG frames of changed areas over a WebRTC data channel, peer to peer with the browser.
- Mouse and keyboard via Windows `SendInput`.

Open-source libraries: [pion/webrtc](https://github.com/pion/webrtc) (MIT), [kbinani/screenshot](https://github.com/kbinani/screenshot) (MIT), golang.org/x/image and golang.org/x/sys (BSD-3-Clause).

Build: `GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o ../dl/wezzet-remote.exe .`
After a rebuild, bump `version` in main.go and set `RD_VER` and `RD_SHA` (sha256 of the exe) in `_worker.js`; paired devices update themselves.
Test: `node tests/remote.mjs --e2e` (runs a Linux build with a test-pattern screen).
