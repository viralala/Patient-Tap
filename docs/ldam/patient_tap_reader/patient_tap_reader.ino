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
//   PAYLOAD len=380 / DATA <up to 48 chars> ... / PAYLOAD end
//   or PAYLOAD err=blank|type|nondef|norec|corrupt|locked|read
// The website decrypts it. Writing a card back (the app's "re-write the card"):
//   WRITE <chars>  -> OK write len=<chars>      D <chunk> -> OK d  (repeat)
//   WRITE arm      -> OK armed, then hold a card: WROTE ok bytes=<n>
//                     or WROTE err=type|full|write|verify|locked|notblank [card=ours|other|corrupt]
//   WRITE arm force-> same, but overwrites a card that is not blank (the website asks first)
//   WRITE cancel   -> OK cancel
// Erasing a card (the website never overwrites a card that is not blank; erase it first):
//   ERASE          -> OK erase, then hold a card: ERASED ok  or  ERASED err=type|locked|write|verify
//   ERASE cancel   -> OK erase cancel
//
// Card problems sound on the buzzer and are announced as "ALARM <kind>":
//   wrong   3 short   not an NTAG215 / not NDEF formatted / not a Patient-Tap card
//   corrupt long, 2 short   the NDEF data on the card is damaged
//   locked  2 long    the card is read- or write-protected (restricted)
//   memory  short, long, short   the record does not fit, or the write / verify failed
//   warn    2 medium  the card is not blank (a write needs confirmation)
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

// Card status, as found by scanCard().
const uint8_t C_OURS = 0, C_BLANK = 1, C_OTHER = 2, C_CORRUPT = 3, C_LOCKED = 4, C_NOFMT = 5, C_IO = 6;

byte pageBuf[18];
byte pageBufSize;
uint8_t nextPage, bufPos;
uint8_t rdFail;                                        // why rdByte failed: 1 end of memory, 2 NAK (restricted), 3 no answer

void rdStart(uint8_t firstPage) { nextPage = firstPage; bufPos = 16; rdFail = 0; }

int rdByte() {                                         // next byte of user memory, -1 on error
  if (bufPos >= 16) {
    if (nextPage > LAST_READ_PAGE) { rdFail = 1; return -1; }
    pageBufSize = sizeof(pageBuf);
    byte st = rfid.MIFARE_Read(nextPage, pageBuf, &pageBufSize);
    if (st != MFRC522::STATUS_OK) { rdFail = (st == MFRC522::STATUS_MIFARE_NACK) ? 2 : 3; return -1; }
    nextPage += 4;
    bufPos = 0;
  }
  return pageBuf[bufPos++];
}

bool skipBytes(uint16_t n) { while (n--) if (rdByte() < 0) return false; return true; }

// A failed read: a NAK means the card is protected, no answer means it moved, the end of memory is `whenEnd`.
uint8_t failStatus(uint8_t whenEnd) { return rdFail == 2 ? C_LOCKED : rdFail == 3 ? C_IO : whenEnd; }

bool isB64(int c) {
  return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '+' || c == '/' || c == '=';
}

// Walks the NDEF data on the card and says what is there. With stream = true the Base64 payload of our
// record is also printed as PAYLOAD / DATA lines.
uint8_t scanCard(bool stream) {
  byte cc[18]; byte n = sizeof(cc);
  byte st = rfid.MIFARE_Read(3, cc, &n);
  if (st != MFRC522::STATUS_OK) return st == MFRC522::STATUS_MIFARE_NACK ? C_LOCKED : C_IO;
  if (cc[0] != 0xE1) return C_NOFMT;                   // no capability container: not NDEF formatted
  rdStart(4);

  uint16_t ndefLen = 0;
  for (;;) {                                           // find the NDEF message TLV
    int t = rdByte(); if (t < 0) return failStatus(C_BLANK);   // all zeros to the end of memory: blank
    if (t == 0x00) continue;
    if (t == 0xFE) return C_BLANK;
    if (t != 0x01 && t != 0x02 && t != 0x03 && t != 0xFD) return C_CORRUPT;   // not a TLV tag at all
    int l = rdByte(); if (l < 0) return failStatus(C_CORRUPT);
    uint16_t len = l;
    if (l == 0xFF) { int h = rdByte(), lo = rdByte(); if (h < 0 || lo < 0) return failStatus(C_CORRUPT); len = ((uint16_t)h << 8) | lo; }
    if (t == 0x03) { ndefLen = len; break; }
    if (!skipBytes(len)) return failStatus(C_CORRUPT);
  }
  if (ndefLen == 0) return C_BLANK;                    // empty NDEF message: how a new card ships
  if (ndefLen > NDEF_MAX) return C_CORRUPT;

  int16_t left = ndefLen;
  bool foreign = false;
  while (left > 0) {                                   // walk the records
    int h = rdByte(); if (h < 0) return failStatus(C_CORRUPT); left--;
    if ((h & 0x07) == 0x07) return C_CORRUPT;          // reserved type name format
    bool sr = h & 0x10, hasId = h & 0x08, me = h & 0x40;
    int tl = rdByte(); if (tl < 0) return failStatus(C_CORRUPT); left--;
    uint32_t pl = 0;
    if (sr) { int b = rdByte(); if (b < 0) return failStatus(C_CORRUPT); pl = b; left--; }
    else { for (uint8_t i = 0; i < 4; i++) { int b = rdByte(); if (b < 0) return failStatus(C_CORRUPT); pl = (pl << 8) | b; } left -= 4; }
    int idl = 0;
    if (hasId) { idl = rdByte(); if (idl < 0) return failStatus(C_CORRUPT); left--; }
    if (pl > NDEF_MAX || (int32_t)tl + idl + (int32_t)pl > left) return C_CORRUPT;   // lengths run past the message

    bool ours = ((h & 0x07) == 0x02) && !(h & 0x20) && tl == MIME_LEN;
    for (int i = 0; i < tl; i++) { int c = rdByte(); if (c < 0) return failStatus(C_CORRUPT); left--; if (ours && c != MIME[i]) ours = false; }
    if (!skipBytes(idl)) return failStatus(C_CORRUPT);
    left -= idl;

    if (!ours) { if (!skipBytes(pl)) return failStatus(C_CORRUPT); left -= pl; foreign = true; if (me) break; continue; }

    if (pl < 40) return C_CORRUPT;                     // too short for the 12 B nonce and 16 B tag, even before Base64
    if (stream) { Serial.print(F("PAYLOAD len=")); Serial.println((uint16_t)pl); }
    char line[49]; uint8_t k = 0;
    for (uint16_t i = 0; i < pl; i++) {
      int c = rdByte();
      if (c < 0) return failStatus(C_CORRUPT);
      if (!isB64(c)) return C_CORRUPT;
      if (stream) {
        line[k++] = (char)c;
        if (k == 48 || i == pl - 1) { line[k] = '\0'; Serial.print(F("DATA ")); Serial.println(line); k = 0; }
      }
    }
    if (stream) Serial.println(F("PAYLOAD end"));
    return C_OURS;
  }
  return foreign ? C_OTHER : C_CORRUPT;
}

// ---- Writing a card (host sends the Base64 payload, we wrap it as NDEF) -----
uint8_t wbuf[NDEF_MAX];                                // the NDEF message: record header, type, payload
uint16_t wlen = 0, wpos = 0, wpayload = 0;
bool wPrepared = false, wArmed = false, wForce = false, eArmed = false;
const char* wSeen = "";                                // what a non-blank card held: ours, other or corrupt
const uint8_t W_OK = 0, W_TYPE = 1, W_FULL = 2, W_WRITE = 3, W_VERIFY = 4, W_LOCKED = 5, W_NOTBLANK = 6;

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

// Looks at the card first, then writes. Returns a W_ code. A card that already holds data is not touched
// unless the website sent "WRITE arm force".
uint8_t writeCard() {
  if (rfid.PICC_GetType(rfid.uid.sak) != MFRC522::PICC_TYPE_MIFARE_UL) return W_TYPE;
  uint8_t seen = scanCard(false);
  if (seen == C_NOFMT) return W_TYPE;
  if (seen == C_LOCKED) return W_LOCKED;
  if (seen == C_IO) return W_WRITE;
  if (seen != C_BLANK && !wForce) {
    wSeen = seen == C_OURS ? "ours" : seen == C_OTHER ? "other" : "corrupt";
    return W_NOTBLANK;
  }
  uint16_t bytes = tlvHeaderLen() + wlen + 1;
  uint16_t pages = (bytes + 3) / 4;
  if (4 + pages > 128) return W_FULL;
  for (uint16_t p = 0; p < pages; p++) {               // user pages only: the CC and lock bytes are never touched
    byte quad[4];
    for (uint8_t j = 0; j < 4; j++) quad[j] = tlvByte(p * 4 + j);
    byte st = rfid.MIFARE_Ultralight_Write(4 + p, quad, 4);
    if (st != MFRC522::STATUS_OK) return st == MFRC522::STATUS_MIFARE_NACK ? W_LOCKED : W_WRITE;
  }
  rdStart(4);
  for (uint16_t i = 0; i < pages * 4; i++) { int b = rdByte(); if (b < 0 || (uint8_t)b != tlvByte(i)) return W_VERIFY; }
  return W_OK;
}

// Clears the card: every user page is zeroed and page 4 gets an empty NDEF message (03 00 FE).
const uint8_t E_OK = 0, E_TYPE = 1, E_LOCKED = 2, E_WRITE = 3, E_VERIFY = 4;

uint8_t eraseCard() {
  if (rfid.PICC_GetType(rfid.uid.sak) != MFRC522::PICC_TYPE_MIFARE_UL) return E_TYPE;
  uint8_t seen = scanCard(false);
  if (seen == C_NOFMT) return E_TYPE;
  if (seen == C_LOCKED) return E_LOCKED;
  if (seen == C_IO) return E_WRITE;
  for (uint8_t p = 4; p <= LAST_READ_PAGE + 3; p++) {  // pages 4..127; the CC and lock bytes are never touched
    byte quad[4] = {0, 0, 0, 0};
    if (p == 4) { quad[0] = 0x03; quad[2] = 0xFE; }
    byte st = rfid.MIFARE_Ultralight_Write(p, quad, 4);
    if (st != MFRC522::STATUS_OK) return st == MFRC522::STATUS_MIFARE_NACK ? E_LOCKED : E_WRITE;
  }
  rdStart(4);
  for (uint16_t i = 0; i < (LAST_READ_PAGE - 4 + 4) * 4; i++) {
    int b = rdByte();
    uint8_t want = (i == 0) ? 0x03 : (i == 2) ? 0xFE : 0x00;
    if (b < 0 || (uint8_t)b != want) return E_VERIFY;
  }
  return E_OK;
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

// Card problems. Each has its own pattern and is also announced on serial so the website can play it too.
const uint8_t A_WRONG = 0, A_CORRUPT = 1, A_LOCKED = 2, A_MEMORY = 3, A_WARN = 4;

void alarm(uint8_t kind) {
  switch (kind) {
    case A_WRONG:   Serial.println(F("ALARM wrong"));   beep(80); delay(80); beep(80); delay(80); beep(80); break;
    case A_CORRUPT: Serial.println(F("ALARM corrupt")); beep(400); delay(100); beep(80); delay(80); beep(80); break;
    case A_LOCKED:  Serial.println(F("ALARM locked"));  beep(400); delay(150); beep(400); break;
    case A_MEMORY:  Serial.println(F("ALARM memory"));  beep(80); delay(100); beep(400); delay(100); beep(80); break;
    default:        Serial.println(F("ALARM warn"));    beep(200); delay(150); beep(200); break;
  }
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
  else if (strcmp(c, "ERASE") == 0) { eArmed = true; wArmed = wPrepared = false; Serial.println(F("OK erase")); }
  else if (strcmp(c, "ERASE cancel") == 0) { eArmed = false; Serial.println(F("OK erase cancel")); }
  else if (strncmp(c, "WRITE ", 6) == 0) {
    const char* a = c + 6;
    if (strcmp(a, "arm") == 0 || strcmp(a, "arm force") == 0) {
      if (wPrepared && wpos == wlen) { wArmed = true; wForce = (a[3] != 0); Serial.println(F("OK armed")); }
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
  } else {
    Serial.println(F(" known=0"));
  }

  bool wasWrite = wArmed || eArmed;
  int8_t problem = -1;                                 // the alarm to sound, if the card has a problem
  if (eArmed) {                                        // the website asked to erase this card
    uint8_t r = eraseCard();
    eArmed = false;
    if (r == E_OK) { Serial.println(F("ERASED ok")); beep(120); }
    else {
      Serial.print(F("ERASED err="));
      switch (r) {
        case E_TYPE:   Serial.println(F("type"));   problem = A_WRONG;  break;
        case E_LOCKED: Serial.println(F("locked")); problem = A_LOCKED; break;
        case E_VERIFY: Serial.println(F("verify")); problem = A_MEMORY; break;
        default:       Serial.println(F("write"));  problem = A_MEMORY; break;
      }
    }
  } else if (wArmed) {                                 // the website asked to write this card
    uint8_t r = writeCard();
    wArmed = wPrepared = false;
    if (r == W_OK) { Serial.print(F("WROTE ok bytes=")); Serial.println(wlen); beep(120); }
    else {
      Serial.print(F("WROTE err="));
      switch (r) {
        case W_TYPE:   Serial.println(F("type"));   problem = A_WRONG;  break;
        case W_FULL:   Serial.println(F("full"));   problem = A_MEMORY; break;
        case W_LOCKED: Serial.println(F("locked")); problem = A_LOCKED; break;
        case W_VERIFY: Serial.println(F("verify")); problem = A_MEMORY; break;
        case W_NOTBLANK:
          Serial.print(F("notblank card=")); Serial.println(wSeen);
          problem = (wSeen[0] == 'c') ? A_CORRUPT : A_WARN;
          break;
        default:       Serial.println(F("write"));  problem = A_MEMORY; break;
      }
    }
  } else if (rfid.PICC_GetType(rfid.uid.sak) != MFRC522::PICC_TYPE_MIFARE_UL) {
    Serial.println(F("PAYLOAD err=type"));               // e.g. MIFARE Classic: only the UID can be used
    problem = A_WRONG;
  } else {
    uint8_t st = scanCard(true);
    switch (st) {
      case C_BLANK:   Serial.println(F("PAYLOAD err=blank"));   break;   // an empty card is not a fault
      case C_OTHER:   Serial.println(F("PAYLOAD err=norec"));   problem = A_WRONG;   break;
      case C_NOFMT:   Serial.println(F("PAYLOAD err=nondef"));  problem = A_WRONG;   break;
      case C_CORRUPT: Serial.println(F("PAYLOAD err=corrupt")); problem = A_CORRUPT; break;
      case C_LOCKED:  Serial.println(F("PAYLOAD err=locked"));  problem = A_LOCKED;  break;
      case C_IO:      Serial.println(F("PAYLOAD err=read"));    break;   // the card moved: just tap again
      default: break;
    }
  }

  if (problem >= 0) alarm(problem);
  else if (!wasWrite) { if (hit) beep(120); else { beep(70); delay(70); beep(70); } }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
  delay(800);                                          // one beep per tap
}
