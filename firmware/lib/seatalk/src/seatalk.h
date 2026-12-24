// SeaTalk 1 logic without any hardware calls, so it can be tested on a PC.
// Protocol facts follow the reverse-engineered description used by
// https://github.com/PierreKzh/seatalk-pilot-bluetooth (MIT); the code here is our own.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace seatalk {

// ---- Characters: start, 8 data bits LSB first, command bit, stop. 4800 baud. ----

// Rebuilds characters from the bus level changes. `high` is the level on the bus itself.
class Decoder {
 public:
  typedef void (*CharFn)(void *ctx, uint8_t byte, bool command, bool ok);
  Decoder(CharFn fn, void *ctx) : fn_(fn), ctx_(ctx) {}

  void edge(bool high, uint32_t t_us) {
    sampleUntil(t_us);
    if (!busy_ && level_ && !high) {
      busy_ = true;
      start_ = t_us;
      index_ = 0;
      bits_ = 0;
    }
    level_ = high;
  }
  void poll(uint32_t now_us) { sampleUntil(now_us); }
  void reset() { busy_ = false; level_ = true; }
  bool level() const { return level_; }

 private:
  // Middle of bit i: (i + 0.5) * 208.33 us.
  uint32_t sampleTime(int i) const { return start_ + (uint32_t)((2 * i + 1) * 625) / 6; }

  void sampleUntil(uint32_t t_us) {
    while (busy_ && (int32_t)(t_us - sampleTime(index_)) > 0) {
      if (level_) bits_ |= (uint16_t)(1u << index_);
      if (++index_ == 11) {
        busy_ = false;
        const bool ok = !(bits_ & 1u) && (bits_ & (1u << 10));
        fn_(ctx_, (uint8_t)(bits_ >> 1), (bits_ >> 9) & 1u, ok);
      }
    }
  }

  CharFn fn_;
  void *ctx_;
  bool busy_ = false;
  bool level_ = true;
  uint32_t start_ = 0;
  int index_ = 0;
  uint16_t bits_ = 0;
};

// ---- Datagrams: the command bit marks the first byte; length is 3 + low nibble of byte 2. ----

struct Datagram {
  uint8_t b[18];
  uint8_t len = 0;
};

class Parser {
 public:
  // True when `d` holds a complete datagram.
  bool push(uint8_t byte, bool command, Datagram &d) {
    if (command) {
      cur_.len = 0;
    } else if (cur_.len == 0) {
      return false;
    }
    cur_.b[cur_.len++] = byte;
    if (cur_.len >= 2 && cur_.len == 3 + (cur_.b[1] & 0x0F)) {
      d = cur_;
      cur_.len = 0;
      return true;
    }
    return false;
  }
  void reset() { cur_.len = 0; }

 private:
  Datagram cur_;
};

// ---- Pilot status, datagram 84 ----

enum class Mode { Standby, Auto, Wind, Track };

struct Status {
  uint16_t heading;  // degrees magnetic
  uint16_t course;   // locked course, degrees magnetic
  Mode mode;
  int8_t rudder;     // positive = starboard
};

inline bool decodeStatus(const Datagram &d, Status &s) {
  if (d.len != 9 || d.b[0] != 0x84 || (d.b[1] & 0x0F) != 0x06) return false;
  const uint8_t u = d.b[1] >> 4;
  const uint8_t vw = d.b[2];
  // Both are sent in half degrees.
  const unsigned heading2 = (u & 0x3) * 180u + (vw & 0x3F) * 4u + ((u >> 2) & 0x3);
  const unsigned course2 = ((vw >> 6) & 0x3) * 180u + d.b[3];
  s.heading = (uint16_t)(((heading2 + 1) / 2) % 360);
  s.course = (uint16_t)(((course2 + 1) / 2) % 360);
  const uint8_t z = d.b[4] & 0x0F;
  s.mode = !(z & 0x2) ? Mode::Standby : (z & 0x8) ? Mode::Track : (z & 0x4) ? Mode::Wind : Mode::Auto;
  s.rudder = (int8_t)d.b[6];
  return true;
}

// ---- Keys, datagram 86. Track is deliberately missing. ----

enum class Key { Standby, Auto, Minus1, Minus10, Plus1, Plus10 };

constexpr uint8_t kSender = 4;  // the sender used by the tested project; see README

inline void encodeKey(Key k, uint8_t out[4]) {
  static const uint8_t code[] = {0x02, 0x01, 0x05, 0x06, 0x07, 0x08};
  out[0] = 0x86;
  out[1] = (uint8_t)((kSender << 4) | 0x01);
  out[2] = code[(int)k];
  out[3] = (uint8_t)(0xFF - out[2]);
}

// ---- What may be sent, and when ----

constexpr uint32_t kStatusFreshMs = 3000;
constexpr uint32_t kMinKeyGapMs = 500;

enum class Verdict { Ok, NoStatus, NotInAuto, TooSoon };

// Standby is always allowed. Everything else needs a recently heard pilot.
inline Verdict checkKey(Key k, bool heard, uint32_t status_age_ms, Mode mode, uint32_t since_key_ms) {
  if (k == Key::Standby) return Verdict::Ok;
  if (!heard || status_age_ms > kStatusFreshMs) return Verdict::NoStatus;
  if (k != Key::Auto && mode != Mode::Auto) return Verdict::NotInAuto;
  if (since_key_ms < kMinKeyGapMs) return Verdict::TooSoon;
  return Verdict::Ok;
}

}  // namespace seatalk
