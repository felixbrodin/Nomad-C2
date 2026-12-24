# Pilot box firmware

For the Seeed XIAO ESP32C3 wired as in [the build guide](../docs/pilot-box/README.md).

**Not tried on hardware. Treat every function as unproven until tested at the dock.**

## Put it on the board

1. Install [VS Code](https://code.visualstudio.com) and its PlatformIO extension. The first build downloads several hundred MB, so avoid a phone connection.
2. Copy `src/secrets.example.h` to `src/secrets.h` and set your own Wi-Fi password. Anyone who knows it can steer the boat. The file is never uploaded to GitHub.
3. Connect the XIAO with a USB-C data cable, with the box's 12 V off.
4. In PlatformIO choose environment `xiao_readonly` and press Upload.

## First test: listen only

Power the box from the pilot circuit, join the Wi-Fi `Nomad-C2-Pilot` on the phone and open `http://192.168.4.1`. The iPhone may say the network has no internet; stay connected.

- The LED turns steady and the page shows the heading: the box hears the pilot.
- Press Standby, Auto, ±1 on the pilot: the page follows.
- The LED keeps blinking: see below.

## Second test: commands

Upload environment `xiao`. At the dock, tiller disconnected, check Standby, Auto, −1, +1, −10, +10 one at a time against the pilot's display.

## What the box refuses

- Auto and course changes if the pilot has not been heard for 3 seconds.
- Course changes unless the pilot is in Auto.
- Two commands within half a second.
- Track mode: never sent.

Standby is always sent. A lost Wi-Fi link leaves the pilot on its last course.

## If it does not work

| Symptom | Check |
|---|---|
| Pilot never heard | Yellow wire on pin 4, common 0 V, direction of Q1. The pilot may not report status on its own: not yet known for a stand-alone ST2000+ |
| Heard, but "Not sent" | Q2 and R4: the box did not hear its own command |
| Sent, but the pilot ignores it | Try `kSender = 1` in `lib/seatalk/src/seatalk.h` (the hand-held remote; unverified) |

## Tests

`pio test -e native` (needs a C++ compiler). GitHub runs the tests and builds both versions when the firmware changes.
