#pragma once
#include <stdint.h>

// Wire contract with deviceReminderKindFields. Unknown/missing values
// retain the neutral presentation used by previously deployed firmware.
enum ReminderPresentationKind : uint8_t {
  REMINDER_KIND_UNKNOWN = 0,
  REMINDER_KIND_TASK = 1,
  REMINDER_KIND_EVENT = 2
};

static inline ReminderPresentationKind decodeReminderKind(int value) {
  if(value==REMINDER_KIND_TASK)return REMINDER_KIND_TASK;
  if(value==REMINDER_KIND_EVENT)return REMINDER_KIND_EVENT;
  return REMINDER_KIND_UNKNOWN;
}
