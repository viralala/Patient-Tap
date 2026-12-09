# Patient-Tap, LDAM site

The website for Patient-Tap, a Logic Design and Microprocessors (LDAM) course project at
Vishwakarma Institute of Technology, Pune (AY 2026-27).

An RC522 NFC reader on an Arduino Uno reads a card that holds an AES-256-GCM encrypted
emergency medical record. A 74138 decoder lights the blood-group output, a 74153 mux is
self-tested at boot, and a buzzer confirms the tap. The Uno prints one serial line per event
and this site reads it in the browser over Web Serial.

Pages: home, `/hardware` (connect the board), `/app` (demo web app), `/research`, `/people`.

Stack: Next.js 16, React 19, TypeScript, Tailwind CSS 4.

## Run it

```bash
npm i
npm run dev    # http://localhost:3000
```

Authors, links and course details live in `lib/site.ts`.

## Connect the board

1. Flash the sketch in `firmware/` to the Uno with the Arduino IDE (baud 115200).
2. Wire the RC522 on 3.3 V only: SDA D10, SCK D13, MOSI D11, MISO D12, RST D9.
3. Open `/hardware` in Chrome or Edge on a desktop and press Connect.

Web Serial does not work in Firefox, Safari or on phones.

The Uno prints `READY mux=ok nfc=ok` at boot and
`TAP uid=DEADBEEF known=1 blood=O- code=0` for each tap (`known=0` for an unknown card).

A student course project. Not a medical device.
