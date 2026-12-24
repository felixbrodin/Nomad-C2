#include <unity.h>
#include <vector>
#include "seatalk.h"

using namespace seatalk;

struct Sink {
  Parser parser;
  std::vector<Datagram> got;
  int bad = 0;
  static void onChar(void *ctx, uint8_t byte, bool cmd, bool ok) {
    Sink *s = static_cast<Sink *>(ctx);
    if (!ok) { s->bad++; s->parser.reset(); return; }
    Datagram d;
    if (s->parser.push(byte, cmd, d)) s->got.push_back(d);
  }
};

// Turns one character into level changes, the way it looks on the wire.
static void send(Decoder &dec, uint32_t &t, uint8_t byte, bool cmd, int jitter = 0) {
  const uint16_t bits = (uint16_t)((byte << 1) | (cmd ? 1 << 9 : 0) | (1 << 10));
  for (int i = 0; i < 11; i++) {
    const bool high = (bits >> i) & 1;
    if (high != dec.level()) dec.edge(high, t + i * 625 / 3 + ((i & 1) ? jitter : -jitter));
  }
  t += 11 * 625 / 3 + 40;
  dec.poll(t);
}

void test_key_bytes() {
  uint8_t out[4];
  encodeKey(Key::Plus1, out);
  const uint8_t expected[] = {0x86, 0x41, 0x07, 0xF8};
  TEST_ASSERT_EQUAL_UINT8_ARRAY(expected, out, 4);
  encodeKey(Key::Standby, out);
  TEST_ASSERT_EQUAL_HEX8(0x02, out[2]);
  TEST_ASSERT_EQUAL_HEX8(0xFD, out[3]);
}

void test_wire_to_datagram_with_jitter_and_timer_wrap() {
  Sink s;
  Decoder dec(Sink::onChar, &s);
  uint32_t t = 0xFFFFF000u;
  const uint8_t msg[] = {0x86, 0x41, 0x05, 0xFA};
  for (int i = 0; i < 4; i++) send(dec, t, msg[i], i == 0, 30);
  TEST_ASSERT_EQUAL(0, s.bad);
  TEST_ASSERT_EQUAL(1, (int)s.got.size());
  TEST_ASSERT_EQUAL_UINT8_ARRAY(msg, s.got[0].b, 4);
}

void test_cut_datagram_is_dropped() {
  Sink s;
  Decoder dec(Sink::onChar, &s);
  uint32_t t = 1000;
  send(dec, t, 0x84, true);
  send(dec, t, 0x06, false);
  const uint8_t msg[] = {0x86, 0x41, 0x02, 0xFD};
  for (int i = 0; i < 4; i++) send(dec, t, msg[i], i == 0);
  TEST_ASSERT_EQUAL(1, (int)s.got.size());
  TEST_ASSERT_EQUAL_HEX8(0x86, s.got[0].b[0]);
}

static Datagram status(uint8_t u, uint8_t vw, uint8_t xy, uint8_t z) {
  Datagram d;
  const uint8_t b[] = {0x84, (uint8_t)((u << 4) | 6), vw, xy, z, 0, 0xFD, 0, 0};
  for (int i = 0; i < 9; i++) d.b[i] = b[i];
  d.len = 9;
  return d;
}

void test_status() {
  Status s;
  // heading: U&3 = 1 -> 90 deg, VW&0x3F = 10 -> +20 deg. course: VW>>6 = 2 -> 180 deg, XY = 90 -> +45.
  TEST_ASSERT_TRUE(decodeStatus(status(1, 0x8A, 90, 0x02), s));
  TEST_ASSERT_EQUAL(110, s.heading);
  TEST_ASSERT_EQUAL(225, s.course);
  TEST_ASSERT_TRUE(s.mode == Mode::Auto);
  TEST_ASSERT_EQUAL(-3, s.rudder);
  TEST_ASSERT_TRUE(decodeStatus(status(0, 0, 0, 0x00), s));
  TEST_ASSERT_TRUE(s.mode == Mode::Standby);
  TEST_ASSERT_TRUE(decodeStatus(status(0, 0, 0, 0x0A), s));
  TEST_ASSERT_TRUE(s.mode == Mode::Track);
}

void test_key_rules() {
  TEST_ASSERT_TRUE(checkKey(Key::Standby, false, 0, Mode::Standby, 0) == Verdict::Ok);
  TEST_ASSERT_TRUE(checkKey(Key::Auto, false, 0, Mode::Standby, 9999) == Verdict::NoStatus);
  TEST_ASSERT_TRUE(checkKey(Key::Auto, true, 4000, Mode::Standby, 9999) == Verdict::NoStatus);
  TEST_ASSERT_TRUE(checkKey(Key::Auto, true, 100, Mode::Standby, 9999) == Verdict::Ok);
  TEST_ASSERT_TRUE(checkKey(Key::Plus10, true, 100, Mode::Standby, 9999) == Verdict::NotInAuto);
  TEST_ASSERT_TRUE(checkKey(Key::Plus10, true, 100, Mode::Auto, 100) == Verdict::TooSoon);
  TEST_ASSERT_TRUE(checkKey(Key::Plus10, true, 100, Mode::Auto, 600) == Verdict::Ok);
}

int main() {
  UNITY_BEGIN();
  RUN_TEST(test_key_bytes);
  RUN_TEST(test_wire_to_datagram_with_jitter_and_timer_wrap);
  RUN_TEST(test_cut_datagram_is_dropped);
  RUN_TEST(test_status);
  RUN_TEST(test_key_rules);
  return UNITY_END();
}
