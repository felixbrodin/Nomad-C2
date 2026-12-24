# Pilot box (phase 2)

A small box that listens and talks on the ST2000+ SeaTalk wire, so the phone can send Auto, Standby, ±1° and ±10° over the box's own Wi-Fi.

![Wiring](wiring.svg)

**Status: parts list and wiring only. The firmware is not written yet, so the box does nothing until it is.**

The interface circuit (R1–R6, Q1, Q2, LM2596, CR1) follows [seatalk-pilot-bluetooth](https://github.com/PierreKzh/seatalk-pilot-bluetooth). Its author lists a stand-alone ST1000+/ST2000+ as **untested**. F1, CR2 and the TVS are added here for protection and are not part of that tested circuit. The controller board is also a different ESP32-C3 board, chosen for its external antenna.

## Shopping list

| Ref | Part | Buy |
|---|---|---|
| U1 | Seeed Studio XIAO ESP32C3 (with its antenna) | 1 |
| U2 | LM2596 adjustable buck module | 1 |
| Q1, Q2 | BC547B NPN transistor | 2 + spares |
| R1 | 100 kΩ, 0.25 W | resistor kit covers R1–R7 |
| R2 | 22 kΩ | |
| R3, R5, R6 | 10 kΩ | |
| R4 | 1 kΩ | |
| R7 | 330 Ω | |
| CR1 | 1N4007 diode | 1 |
| CR2 | 1N5819 Schottky diode | 1 |
| TVS | P6KE18A (one-way, not the CA version) | 1 |
| F1 | Inline fuse holder and 1 A fuses | 1 |
| SW1 | Momentary push button, sealed | 1 |
| LED | 3 or 5 mm LED with holder | 1 |
| – | Perfboard, about 5 × 7 cm | 1 |
| – | Screw terminal, 3 pole | 1 |
| – | Plastic enclosure, IP65 (metal would block the Wi-Fi) | 1 |
| – | Cable gland to suit the cable | 1 |
| – | 3-core tinned marine cable, 0.5–0.75 mm², length to the pilot socket | 1 |
| – | Hook-up wire, adhesive-lined heat shrink, ferrules | |
| – | Conformal coating for the board | 1 |
| – | USB-C data cable for programming | 1 |

Tools: soldering iron and solder, multimeter, wire stripper, ferrule crimper, small screwdriver.

## Build

1. Set the LM2596 **before connecting it to anything else**: feed it 12 V and turn the screw until the output reads 5.8 V.
2. Solder the board as drawn. Check the direction of CR1, CR2, the TVS, the LED and both transistors.
3. With no power, check with the multimeter that there is no short between +12 V, SeaTalk and 0 V.
4. Power the box from 12 V with the yellow wire **not** connected. The XIAO's 5V pin should read about 5 V.
5. Attach the antenna to the XIAO.

## Connect to the pilot

Switch the pilot's circuit off. At the back of the bulkhead socket ([handbook](https://rowlandsmarine.co.uk/content/raymarine-st1000plus-st2000plus-tiller-pilots-user-guide.pdf), pages 42 and 44):

| Box wire | Socket pin | Already there |
|---|---|---|
| +12 V (through F1, fitted close to the socket) | 1 | brown |
| SeaTalk | 4 | |
| 0 V | 2 | blue |

Pins 5 and 6 are NMEA and stay unused. Switch on: pin 4 to pin 2 should sit high, roughly 10–12 V. If it does not, disconnect and find out why.

## Safety

- Test at the dock first, pilot in Standby, with a hand on the tiller.
- The pilot's own keys remain the way to disengage. Never rely on the box or the phone for that.
- If the Wi-Fi drops, the pilot keeps steering its last heading.
- To take the box out of the system, pull F1 **and** disconnect the yellow wire.
