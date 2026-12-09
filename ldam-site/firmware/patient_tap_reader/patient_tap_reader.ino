// Patient Tap reader: RC522 + 74138 decoder + 74153 mux + buzzer on an Arduino Uno.
// Library: "MFRC522" by GithubCommunity (Library Manager).
// Serial 115200. Each tap prints one line the website can parse:
//   TAP uid=DEADBEEF known=1 blood=O- code=0
//
// The website can also drive the board over Web Serial. Send one command per line:
//   PING -> PONG        BEEP -> one beep       BEEP2 -> two short beeps
//   CODE n (0-7) -> show that blood code on the 74138      STATUS -> repeat the READY line
//
// NTAG215 cards: after the TAP line the board reads the NDEF record of type
// application/x-patient-tap and streams its Base64 payload (no decryption here):
//   PAYLOAD len=380 / DATA <up to 48 chars> ... / PAYLOAD end      (or PAYLOAD err=type|nondef|norec|read)
// The website decrypts it. Writing a card back (the app's "re-write the card"):
//   WRITE <chars>  -> OK write len=<chars>      D <chunk> -> OK d  (repeat)
//   WRITE arm      -> OK armed, then hold a card: WROTE ok bytes=<n>  or  WROTE err=type|full|write|verify
//   WRITE cancel   -> OK cancel
//
// Pins match docs/ldam/patient-tap-breadboard.png.

#include <SPI.h>
#include <MFRC522.h>

const uint8_t RC_SS = 10, RC_RST = 9;                  // RC522 (SPI: D11 MOSI, D12 MISO, D13 SCK)
const uint8_t DEC_A = 2, DEC_B = 3, DEC_C = 4;         // 74138 A, B, C
const uint8_t MUX_Y = 5, BUZZER = 6;                   // 74153 1Y (input), buzzer
const uint8_t MUX_S0 = 7, MUX_S1 = 8;                  // 74153 S0, S1
const bool PASSIVE_BUZZER = false;                     // true if it needs tone()

MFRC522 rfid(RC_SS, RC_RST);

// ---- NTAG215 NDEF ----------------------------------------------------------
const char MIME[] = "application/x-patient-tap";       // 25 bytes
const uint8_t MIME_LEN = 25;
const uint16_t NDEF_MAX = 492;                         // 496 B data area minus 4 B TLV wrapper
const uint8_t LAST_READ_PAGE = 124;                    // user pages 4..127, read 4 pages at a time

byte pageBuf[18];
byte pageBufSize;
uint8_t nextPage, bufPos;

void rdStart(uint8_t firstPage) { nextPage = firstPage; bufPos = 16; }

int rdByte() {                                         // next byte of user memory, -1 on error
  if (bufPos >= 16) {
    if (nextPage > LAST_READ_PAGE) return -1;
    pageBufSize = sizeof(pageBuf);
    if (rfid.MIFARE_Read(nextPage, pageBuf, &pageBufSize) != MFRC522::STATUS_OK) return -1;
    nextPage += 4;
    bufPos = 0;
  }
  return pageBuf[bufPos++];
}

bool skipBytes(uint16_t n) { while (n--) if (rdByte() < 0) return false; return true; }

// Streams the Base64 payload of our NDEF record. Returns 0 ok, 1 no NDEF, 2 no Patient-Tap record, 3 read error.
uint8_t streamPayload() {
  byte cc[18]; byte n = sizeof(cc);
  if (rfid.MIFARE_Read(3, cc, &n) != MFRC522::STATUS_OK) return 3;
  if (cc[0] != 0xE1) return 1;                         // capability container magic
  rdStart(4);

  uint16_t ndefLen = 0;
  for (;;) {                                           // find the NDEF message TLV
    int t = rdByte(); if (t < 0) return 1;              // ran off the end: no NDEF message
    if (t == 0x00) continue;
    if (t == 0xFE) return 1;
    int l = rdByte(); if (l < 0) return 3;
    uint16_t len = l;
    if (l == 0xFF) { int h = rdByte(), lo = rdByte(); if (h < 0 || lo < 0) return 3; len = ((uint16_t)h << 8) | lo; }
    if (t == 0x03) { ndefLen = len; break; }
    if (!skipBytes(len)) return 3;
  }
  if (ndefLen == 0 || ndefLen > NDEF_MAX) return 1;

  int16_t left = ndefLen;
  while (left > 0) {                                   // walk the records
    int h = rdByte(); if (h < 0) return 3; left--;
    bool sr = h & 0x10, hasId = h & 0x08, me = h & 0x40;
    int tl = rdByte(); if (tl < 0) return 3; left--;
    uint32_t pl = 0;
    if (sr) { int b = rdByte(); if (b < 0) return 3; pl = b; left--; }
    else { for (uint8_t i = 0; i < 4; i++) { int b = rdByte(); if (b < 0) return 3; pl = (pl << 8) | b; } left -= 4; }
    int idl = 0;
    if (hasId) { idl = rdByte(); if (idl < 0) return 3; left--; }
    if (pl > NDEF_MAX) return 3;

    bool ours = ((h & 0x07) == 0x02) && tl == MIME_LEN;
    for (int i = 0; i < tl; i++) { int c = rdByte(); if (c < 0) return 3; left--; if (ours && c != MIME[i]) ours = false; }
    if (!skipBytes(idl)) return 3;
    left -= idl;

    if (!ours) { if (!skipBytes(pl)) return 3; left -= pl; if (me) break; continue; }

    Serial.print(F("PAYLOAD len=")); Serial.println((uint16_t)pl);
    char line[49]; uint8_t k = 0;
    for (uint16_t i = 0; i < pl; i++) {
      int c = rdByte();
      if (c < 0) { Serial.println(F("PAYLOAD err=read")); return 0; }
      line[k++] = (char)c;
      if (k == 48 || i == pl - 1) { line[k] = '\0'; Serial.print(F("DATA ")); Serial.println(line); k = 0; }
    }
    Serial.println(F("PAYLOAD end"));
    return 0;
  }
  return 2;
}

// ---- Writing a card (host sends the Base64 payload, we wrap it as NDEF) -----
uint8_t wbuf[NDEF_MAX];                                // the NDEF message: record header, type, payload
uint16_t wlen = 0, wpos = 0, wpayload = 0;
bool wPrepared = false, wArmed = false;

uint8_t tlvHeaderLen() { return wlen < 255 ? 2 : 4; }

uint8_t tlvByte(uint16_t i) {                          // byte i of: 03 len NDEF.. FE 00 00..
  uint8_t hdr = tlvHeaderLen();
  if (i == 0) return 0x03;
  if (i < hdr) return hdr == 2 ? (uint8_t)wlen : (i == 1 ? 0xFF : (i == 2 ? (uint8_t)(wlen >> 8) : (uint8_t)wlen));
  if (i < hdr + wlen) return wbuf[i - hdr];
  if (i == hdr + wlen) return 0xFE;
  return 0x00;
}

void wPrepare(uint16_t chars) {
  bool sr = chars <= 255;
  uint16_t total = (sr ? 3 : 6) + MIME_LEN + chars;
  if (chars == 0 || total > NDEF_MAX) { Serial.println(F("ERR write size")); return; }
  wlen = total; wPrepared = true; wArmed = false;
  wbuf[0] = 0xC2 | (sr ? 0x10 : 0x00);                 // MB ME [SR] TNF=media
  wbuf[1] = MIME_LEN;
  uint8_t o = 2;
  if (sr) wbuf[o++] = (uint8_t)chars;
  else { wbuf[o++] = 0; wbuf[o++] = 0; wbuf[o++] = chars >> 8; wbuf[o++] = chars & 0xFF; }
  memcpy(wbuf + o, MIME, MIME_LEN); o += MIME_LEN;
  wpos = o; wpayload = chars;
  Serial.print(F("OK write len=")); Serial.println(chars);
}

void wChunk(const char* c) {
  uint16_t n = strlen(c);
  if (!wPrepared || wpos + n > wlen) { Serial.println(F("ERR write chunk")); wPrepared = false; return; }
  memcpy(wbuf + wpos, c, n); wpos += n;
  Serial.println(F("OK d"));
}

// Returns 0 ok, 1 wrong card type, 2 does not fit, 3 write failed, 4 verify failed.
uint8_t writeCard() {
  if (rfid.PICC_GetType(rfid.uid.sak) != MFRC522::PICC_TYPE_MIFARE_UL) return 1;
  byte cc[18]; byte n = sizeof(cc);
  if (rfid.MIFARE_Read(3, cc, &n) != MFRC522::STATUS_OK || cc[0] != 0xE1) return 1;
  uint16_t bytes = tlvHeaderLen() + wlen + 1;
  uint16_t pages = (bytes + 3) / 4;
  if (4 + pages > 128) return 2;
  for (uint16_t p = 0; p < pages; p++) {               // user pages only: the CC and lock bytes are never touched
    byte quad[4];
    for (uint8_t j = 0; j < 4; j++) quad[j] = tlvByte(p * 4 + j);
    if (rfid.MIFARE_Ultralight_Write(4 + p, quad, 4) != MFRC522::STATUS_OK) return 3;
  }
  rdStart(4);
  for (uint16_t i = 0; i < pages * 4; i++) { int b = rdByte(); if (b < 0 || (uint8_t)b != tlvByte(i)) return 4; }
  return 0;
}

// Demo patients only: no real data. Replace the UIDs with your tags' (read them from the serial line).
// code = 4*A + 2*B + Rh  ->  O-=0 O+=1 B-=2 B+=3 A-=4 A+=5 AB-=6 AB+=7 (lights that 74138 output).
struct Patient { byte uid[4]; const char* blood; uint8_t code; };
const Patient PATIENTS[] = {
  {{0xDE, 0xAD, 0xBE, 0xEF}, "O-", 0},
  {{0x01, 0x02, 0x03, 0x04}, "A+", 5},
  {{0x0A, 0x0B, 0x0C, 0x0D}, "AB+", 7},
};

void beep(uint16_t ms) {
  if (PASSIVE_BUZZER) { tone(BUZZER, 2000, ms); delay(ms); }
  else { digitalWrite(BUZZER, HIGH); delay(ms); digitalWrite(BUZZER, LOW); }
}

void showCode(uint8_t code) {                          // drive the 74138 select inputs
  digitalWrite(DEC_A, code & 1);
  digitalWrite(DEC_B, (code >> 1) & 1);
  digitalWrite(DEC_C, (code >> 2) & 1);
}

// Wiring check: the 74153 inputs are tied 0,1,1,0, so 1Y must equal S0 XOR S1.
bool muxSelfTest() {
  for (uint8_t sel = 0; sel < 4; sel++) {
    digitalWrite(MUX_S0, sel & 1);
    digitalWrite(MUX_S1, sel >> 1);
    delayMicroseconds(10);
    if (digitalRead(MUX_Y) != (((sel & 1) ^ (sel >> 1)) & 1)) return false;
  }
  return true;
}

bool muxOk = false, nfcOk = false;

void printReady() {
  Serial.print(F("READY mux=")); Serial.print(muxOk ? F("ok") : F("FAIL"));
  Serial.print(F(" nfc="));      Serial.println(nfcOk ? F("ok") : F("FAIL"));
}

// Reads commands without blocking: bytes are collected until a newline arrives.
char cmdBuf[56];
uint8_t cmdLen = 0;

void runCommand(const char* c) {
  if (strcmp(c, "PING") == 0) Serial.println(F("PONG"));
  else if (strcmp(c, "BEEP") == 0) { Serial.println(F("OK beep")); beep(300); }
  else if (strcmp(c, "BEEP2") == 0) { Serial.println(F("OK beep2")); beep(150); delay(120); beep(150); }
  else if (strcmp(c, "STATUS") == 0) printReady();
  else if (strncmp(c, "CODE ", 5) == 0 && c[5] >= '0' && c[5] <= '7' && c[6] == '\0') {
    showCode(c[5] - '0');
    Serial.print(F("OK code=")); Serial.println(c[5]);
  }
  else if (strncmp(c, "WRITE ", 6) == 0) {
    const char* a = c + 6;
    if (strcmp(a, "arm") == 0) {
      if (wPrepared && wpos == wlen) { wArmed = true; Serial.println(F("OK armed")); }
      else Serial.println(F("ERR write incomplete"));
    }
    else if (strcmp(a, "cancel") == 0) { wPrepared = wArmed = false; Serial.println(F("OK cancel")); }
    else wPrepare(atoi(a));
  }
  else if (c[0] == 'D' && c[1] == ' ') wChunk(c + 2);
  else { Serial.print(F("ERR ")); Serial.println(c); }
}

void pollSerial() {
  while (Serial.available()) {
    char ch = Serial.read();
    if (ch == '\r') continue;
    if (ch == '\n') {
      cmdBuf[cmdLen] = '\0';
      if (cmdLen) runCommand(cmdBuf);
      cmdLen = 0;
    } else if (cmdLen < sizeof(cmdBuf) - 1) {
      cmdBuf[cmdLen++] = ch;
    } else {
      cmdLen = 0;                                      // too long: drop the line
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(DEC_A, OUTPUT); pinMode(DEC_B, OUTPUT); pinMode(DEC_C, OUTPUT);
  pinMode(MUX_S0, OUTPUT); pinMode(MUX_S1, OUTPUT); pinMode(MUX_Y, INPUT);
  pinMode(BUZZER, OUTPUT);
  SPI.begin();
  rfid.PCD_Init();

  muxOk = muxSelfTest();
  nfcOk = rfid.PCD_PerformSelfTest();                  // resets the reader, so re-init afterwards
  rfid.PCD_Init();
  printReady();
  if (muxOk && nfcOk) beep(80); else { beep(300); beep(300); }
}

void loop() {
  pollSerial();
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  const Patient* hit = nullptr;
  if (rfid.uid.size == 4)
    for (const Patient& p : PATIENTS)
      if (memcmp(p.uid, rfid.uid.uidByte, 4) == 0) { hit = &p; break; }

  Serial.print(F("TAP uid="));
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) Serial.print('0');
    Serial.print(rfid.uid.uidByte[i], HEX);
  }
  if (hit) {
    showCode(hit->code);
    Serial.print(F(" known=1 blood=")); Serial.print(hit->blood);
    Serial.print(F(" code="));          Serial.println(hit->code);
    beep(120);
  } else {
    Serial.println(F(" known=0"));
    beep(70); delay(70); beep(70);
  }

  if (wArmed) {                                        // the website asked to write this card
    uint8_t r = writeCard();
    wArmed = wPrepared = false;
    if (r == 0) { Serial.print(F("WROTE ok bytes=")); Serial.println(wlen); beep(120); }
    else {
      Serial.print(F("WROTE err="));
      Serial.println(r == 1 ? F("type") : r == 2 ? F("full") : r == 3 ? F("write") : F("verify"));
      beep(300);
    }
  } else if (rfid.PICC_GetType(rfid.uid.sak) != MFRC522::PICC_TYPE_MIFARE_UL) {
    Serial.println(F("PAYLOAD err=type"));               // e.g. MIFARE Classic: only the UID can be used
  } else {
    uint8_t r = streamPayload();
    if (r == 1) Serial.println(F("PAYLOAD err=nondef"));
    else if (r == 2) Serial.println(F("PAYLOAD err=norec"));
    else if (r == 3) Serial.println(F("PAYLOAD err=read"));
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
  delay(800);                                          // one beep per tap
}
