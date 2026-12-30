#pragma once

#include <stdint.h>
#include <time.h>

namespace OtaSchedule {
constexpr uint32_t kEarliestValidTime = 1767225600U; // 2026-01-01 UTC
constexpr uint32_t kIdlePollMs = 30000U;
constexpr uint32_t kMaxBackoffSeconds = 6U * 60U * 60U;

// A failed request, download or interrupted attempt consumes a retry slot,
// never the daily successful check. Bound retry cost on battery and survive
// deep sleep/reboots by persisting failure count and retry time in Preferences.
inline uint8_t nextFailureCount(uint8_t previous) {
  return previous >= 3 ? 3 : previous + 1;
}
inline uint32_t retryDelaySeconds(uint8_t failures) {
  return failures <= 1 ? 30U * 60U : failures == 2 ? 2U * 60U * 60U : kMaxBackoffSeconds;
}
inline bool retryBlocked(uint32_t now, uint32_t retryAt) {
  // Ignore corrupt/far-future timestamps (including a corrected RTC) rather
  // than permanently disabling updates. All normal cooldowns are <= 6 hours.
  return retryAt > now && retryAt - now <= kMaxBackoffSeconds;
}
inline bool isDue(uint32_t now, int localHour, bool completedToday,
                  bool usbRequested, uint32_t retryAt) {
  if (now < kEarliestValidTime || localHour < 0 || localHour > 23) return false;
  if (retryBlocked(now, retryAt)) return false;
  // A deliberate, stable USB insertion/reset may check even before 02:00 or
  // after a successful no-update check. Still respect failed-attempt cooldown.
  // A pending failed attempt must be able to retry even if the user's
  // USB-triggered check happened after an earlier successful daily check.
  return retryAt != 0 || usbRequested || (localHour >= 2 && !completedToday);
}
// Earliest next local 02:00 maintenance window, independent of content.
// mktime normalizes DST transitions (including a missing 02:00).
inline time_t nextDailyWake(time_t now) {
  if (now < (time_t)kEarliestValidTime) return 0;
  struct tm when{};
  if (!localtime_r(&now, &when)) return 0;
  if (when.tm_hour >= 2) ++when.tm_mday;
  when.tm_hour = 2;
  when.tm_min = 0;
  when.tm_sec = 0;
  when.tm_isdst = -1;
  const time_t next = mktime(&when);
  return next > now ? next : 0;
}
inline bool safePower(bool stable, bool usb, bool requiresRecharge,
                      bool recoveryCharging, int percent, float volts,
                      int minPercent, float minVolts) {
  if (!stable || requiresRecharge || recoveryCharging) return false;
  // >= also rejects NaN/unknown readings on battery, unlike a < test.
  return usb || (percent >= minPercent && percent <= 100 && volts >= minVolts);
}
} // namespace OtaSchedule
