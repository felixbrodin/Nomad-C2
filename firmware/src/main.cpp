// Nomad C2 pilot box: Wi-Fi remote for a Raymarine ST2000+ over SeaTalk 1.
#include <Arduino.h>
#include <WebServer.h>
#include <WiFi.h>
#include <driver/gpio.h>
#include <driver/uart.h>

#include "page.h"
#include "seatalk.h"

#if !__has_include("secrets.h")
#error "Copy src/secrets.example.h to src/secrets.h and choose your own Wi-Fi password"
#endif
#include "secrets.h"

static_assert(sizeof(WIFI_PASSWORD) > 8, "WIFI_PASSWORD must be at least 8 characters");
static_assert(__builtin_strcmp(WIFI_PASSWORD, "change-me-now") != 0, "Choose your own WIFI_PASSWORD");

using namespace seatalk;

// Wiring: see docs/pilot-box. Both interface transistors invert the signal.
constexpr int PIN_RX = 4;       // D2
constexpr int PIN_TX = 10;      // D10, high pulls the bus low
constexpr int PIN_BUTTON = 3;   // D1, to ground
constexpr int PIN_LED = 5;      // D3
constexpr uart_port_t TX_UART = UART_NUM_1;

// ---- Listening: the interrupt stores level changes, the loop decodes them ----

struct Edge { uint32_t t; bool high; };
static volatile Edge edges[256];
static volatile uint8_t head = 0, tail = 0;
static volatile bool overflow = false;

static void IRAM_ATTR onEdge() {
  const uint8_t next = (uint8_t)(head + 1);
  if (next == tail) { overflow = true; return; }
  edges[head].t = micros();
  edges[head].high = !gpio_get_level((gpio_num_t)PIN_RX);
  head = next;
}

static void onChar(void *, uint8_t byte, bool command, bool ok);
static Decoder decoder(onChar, nullptr);
static Parser parser;

static Status pilot;
static bool heard = false;
static uint32_t heardAt = 0;
static uint32_t lastEdgeUs = 0;
static int echoByte = -1;  // last character seen, with the command bit in bit 8

static void onChar(void *, uint8_t byte, bool command, bool ok) {
  if (!ok) { parser.reset(); return; }
  echoByte = byte | (command ? 0x100 : 0);
  Datagram d;
  if (parser.push(byte, command, d) && decodeStatus(d, pilot)) {
    heard = true;
    heardAt = millis();
  }
}

static void listen() {
  if (overflow) {
    overflow = false;
    tail = head;
    decoder.reset();
    parser.reset();
  }
  while (tail != head) {
    const uint32_t t = edges[tail].t;
    const bool high = edges[tail].high;
    tail = (uint8_t)(tail + 1);
    lastEdgeUs = t;
    decoder.edge(high, t);
  }
  // Read the clock before looking again, so an edge arriving now is not overtaken.
  const uint32_t now = micros();
  if (tail == head) decoder.poll(now);
}

// ---- Sending: the UART makes the timing; the parity bit carries the command bit ----

static void txBegin() {
  pinMode(PIN_TX, OUTPUT);
  digitalWrite(PIN_TX, LOW);  // bus released
#ifndef NOMAD_READONLY
  Serial1.begin(4800, SERIAL_8E1, -1, PIN_TX, true);
#endif
}

static bool sendChar(uint8_t byte, bool command) {
#ifdef NOMAD_READONLY
  (void)byte; (void)command;
  return false;
#else
  const bool even = (__builtin_parity(byte) != 0) == command;
  uart_set_parity(TX_UART, even ? UART_PARITY_EVEN : UART_PARITY_ODD);
  listen();
  echoByte = -1;
  Serial1.write(byte);
  uart_wait_tx_done(TX_UART, pdMS_TO_TICKS(20));
  const uint32_t start = millis();
  while (echoByte < 0 && millis() - start < 6) listen();
  return echoByte == (byte | (command ? 0x100 : 0));  // we must hear exactly what we sent
#endif
}

static bool busIdle() {
  listen();
  return decoder.level() && (uint32_t)(micros() - lastEdgeUs) > 5000;
}

// Returns true when the whole datagram was heard back.
static bool sendKey(Key key) {
  uint8_t msg[4];
  encodeKey(key, msg);
  const int tries = key == Key::Standby ? 10 : 4;
  const uint32_t start = millis();
  for (int attempt = 0; attempt < tries && millis() - start < 1500;) {
    if (!busIdle()) { delay(2); continue; }
    attempt++;
    int sent = 0;
    while (sent < 4 && sendChar(msg[sent], sent == 0)) sent++;
    if (sent == 4) return true;
    // A fault in the last byte may still have reached the pilot: never repeat a course change then.
    if (sent == 3 && key != Key::Standby) return false;
    delay(10 + esp_random() % 40);
  }
  return false;
}

// ---- Commands ----

static uint32_t lastKeyAt = 0;

// nullptr on success, otherwise the text shown to the user.
static const char *press(Key key) {
#ifdef NOMAD_READONLY
  (void)key;
  return "Listen-only firmware";
#else
  listen();
  switch (checkKey(key, heard, millis() - heardAt, pilot.mode, millis() - lastKeyAt)) {
    case Verdict::NoStatus: return "Pilot not heard";
    case Verdict::NotInAuto: return "Pilot is not in Auto";
    case Verdict::TooSoon: return "Too fast, press again";
    case Verdict::Ok: break;
  }
  lastKeyAt = millis();
  return sendKey(key) ? nullptr : "Not sent, check the pilot";
#endif
}

// ---- Web ----

static WebServer server(80);

static void handleState() {
  listen();
  const bool fresh = heard && millis() - heardAt <= kStatusFreshMs;
  static const char *const names[] = {"standby", "auto", "wind", "track"};
  char json[128];
  if (fresh) {
    snprintf(json, sizeof json, "{\"pilot\":true,\"mode\":\"%s\",\"heading\":%u,\"course\":%u,\"rudder\":%d}",
             names[(int)pilot.mode], pilot.heading, pilot.course, pilot.rudder);
  } else {
    snprintf(json, sizeof json, "{\"pilot\":false}");
  }
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", json);
}

static void handleKey() {
  // Another web page open on the phone cannot add this header without permission.
  if (server.header("X-Nomad") != "1") { server.send(403, "text/plain", "Forbidden"); return; }
  static const struct { const char *name; Key key; } keys[] = {
      {"standby", Key::Standby}, {"auto", Key::Auto},   {"m1", Key::Minus1},
      {"m10", Key::Minus10},     {"p1", Key::Plus1},    {"p10", Key::Plus10}};
  const String name = server.arg("k");
  for (const auto &k : keys) {
    if (name == k.name) {
      const char *problem = press(k.key);
      server.send(problem ? 409 : 200, "text/plain", problem ? problem : "Sent");
      return;
    }
  }
  server.send(400, "text/plain", "Unknown key");
}

void setup() {
  txBegin();
  Serial.begin(115200);
  pinMode(PIN_RX, INPUT);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);
  attachInterrupt(PIN_RX, onEdge, CHANGE);

  WiFi.mode(WIFI_AP);
  WiFi.softAP(WIFI_SSID, WIFI_PASSWORD, 6, 0, 2);  // channel 6, visible, two devices

  server.on("/", HTTP_GET, [] { server.send_P(200, "text/html; charset=utf-8", PAGE); });
  server.on("/state", HTTP_GET, handleState);
  server.on("/key", HTTP_POST, handleKey);
  static const char *wanted[] = {"X-Nomad"};
  server.collectHeaders(wanted, 1);
  server.begin();
  Serial.printf("Nomad C2 pilot box: join %s and open http://%s\n", WIFI_SSID,
                WiFi.softAPIP().toString().c_str());
}

void loop() {
  listen();
  server.handleClient();

  // Standby button, one send per press.
  static bool stable = true, last = true;
  static uint32_t changedAt = 0;
  const bool level = digitalRead(PIN_BUTTON);
  if (level != last) { last = level; changedAt = millis(); }
  if (level != stable && millis() - changedAt > 30) {
    stable = level;
    if (!stable) press(Key::Standby);
  }

  // LED: steady when the pilot is heard, blinking when not.
  const bool fresh = heard && millis() - heardAt <= kStatusFreshMs;
  digitalWrite(PIN_LED, fresh || (millis() / 500) % 2);
  delay(1);
}
