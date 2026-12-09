// Patient Tap reader: RC522 + 74138 decoder + 74153 mux + buzzer on an Arduino Uno.
// Library: "MFRC522" by GithubCommunity (Library Manager).
// Serial 115200. Each tap prints one line the website can parse:
//   TAP uid=DEADBEEF known=1 blood=O- code=0
//
// The website can also drive the board over Web Serial. Send one command per line:
//   PING -> PONG        BEEP -> one beep       BEEP2 -> two short beeps
//   CODE n (0-7) -> show that blood code on the 74138      STATUS -> repeat the READY line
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
char cmdBuf[16];
uint8_t cmdLen = 0;

void runCommand(const char* c) {
  if (strcmp(c, "PING") == 0) Serial.println(F("PONG"));
  else if (strcmp(c, "BEEP") == 0) beep(120);
  else if (strcmp(c, "BEEP2") == 0) { beep(70); delay(70); beep(70); }
  else if (strcmp(c, "STATUS") == 0) printReady();
  else if (strncmp(c, "CODE ", 5) == 0 && c[5] >= '0' && c[5] <= '7' && c[6] == '\0') {
    showCode(c[5] - '0');
    Serial.print(F("OK code=")); Serial.println(c[5]);
  }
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

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
  delay(800);                                          // one beep per tap
}
