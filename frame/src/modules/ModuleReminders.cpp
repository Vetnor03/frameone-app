#include "FrameText.h"
#include "FrameLayout.h"
#include "RemindEditorialFonts.h"
#include "ReminderPresentationKind.h"
#include "FrameDisplayLocale.h"
// ===============================
// ModuleReminders.cpp (FULL FILE - copy/paste)
// ===============================
#include "ModuleReminders.h"
#include "DisplayCore.h"
#include "Theme.h"
#include "Config.h"
#include "DeviceIdentity.h"
#include "NetClient.h"

#include <ArduinoJson.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include <stdio.h>
#include <stdlib.h>
#include <new>
#include <utility>
#include <esp_heap_caps.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#include "FreeSans9ptNO.h"
#include "FreeSansBold12ptNO.h"
#include "FreeSansBold18ptNO.h"

#define FONT_B9  (&FreeSans9pt8b)
#define FONT_B12 (&FreeSansBold12pt8b)
#define FONT_B18 (&FreeSansBold18pt8b)

static const GFXfont* REMINDER_CONTENT_FONT = FONT_B9;

#define REMINDERS_DEBUG 1

#if REMINDERS_DEBUG
  #define REM_LOG(x) Serial.print(x)
  #define REM_LOGLN(x) Serial.println(x)
#else
  #define REM_LOG(x) do {} while (0)
  #define REM_LOGLN(x) do {} while (0)
#endif

namespace ModuleReminders {

// =========================================================
// Config + cache
// =========================================================
static const FrameConfig* g_cfg = nullptr;
static bool remindersNorwegian() {
  return FrameDisplayLocale::norwegian(g_cfg ? g_cfg->language : nullptr);
}
static const char* reminderLabel(const char* en,const char* nb) {
  return FrameDisplayLocale::select(remindersNorwegian(),en,nb);
}

static const int MAX_REMINDERS = 10;
// Allow a fuller grounded outlook without rejecting the ten reminder entries.
// An optional numerical kind adds at most 9 bytes per item. Reserve 128
// extra wire bytes per record and one ArduinoJson slot per decoded item.
static const size_t REMINDERS_MAX_BODY_BYTES = 4608 + 128;
static const size_t REMINDERS_MAX_BATCH_BYTES = (MAX_GRID_CELLS + 1U) * (REMINDERS_MAX_BODY_BYTES + 8U);
static const size_t REMINDERS_JSON_CAPACITY = 6144 + MAX_REMINDERS * JSON_OBJECT_SIZE(1);
static const size_t REMINDERS_FILTER_CAPACITY = 512 + JSON_OBJECT_SIZE(1);
static const int MAX_BUCKETS = 10;
static const int MAX_BUCKET_ITEMS = 10;

struct ReminderItem {
  bool used = false;
  ReminderPresentationKind kind = REMINDER_KIND_UNKNOWN;
  char title[96] = {0};
  char compactTitle[74] = {0};
  char standardTitle[74] = {0};
  char spaciousTitle[74] = {0};
  char time[12] = {0};           // HH:MM or empty
  char occurrenceDate[16] = {0}; // YYYY-MM-DD
  char displayDate[24] = {0};
  int daysUntil = 0;
  bool isOverdue = false;
};

struct ReminderBucket {
  bool used = false;
  int daysUntil = 0;
  bool isOverdue = false;
  int count = 0;
  int itemIdx[MAX_BUCKET_ITEMS];
};

struct ReminderCache {
  bool loaded = false;
  bool ok = false;
  int count = 0;
  ReminderItem items[MAX_REMINDERS];
  char comingUp[180] = {0};
};

static_assert(sizeof(ReminderCache) <= 4096,
              "Reminders cache exceeded heap budget");
static ReminderCache* g_cache = nullptr;
static bool g_cacheAllocationAttempted = false;
static uint8_t g_requiredProfiles = PROFILE_STANDARD;
// One network response, one bounded decoded cache. Reuse the original 10-item
// cache for each cell; the split response is held as compact text, not a DOM.
static String g_batch;
static bool g_batchAttempted = false;
static int g_loadedSlot = -2;
struct ReminderWeekPlan;
static ReminderWeekPlan* g_weekPlan = nullptr;
static void resetWeekPlan();
static bool parseWeekPlanBody(const String& body);

// Named full layout and any custom 4x4 Reminders cell have identical
// physical geometry. Never activate the week for a large partial cell.
static bool isFullReminderWeekCell(const Cell& c) {
  return c.colSpan==4 && c.rowSpan==4 && c.w==FRAME_W && c.h==FRAME_H;
}

// =========================================================
// Helpers
// =========================================================
static void safeCopy(char* dst, size_t dstSize, const char* src) {
  if (!dst || dstSize == 0) return;
  if (!src) {
    dst[0] = '\0';
    return;
  }
  strlcpy(dst, src, dstSize);
}

static bool isEveningHour() {
  time_t now = time(nullptr);
  if (now <= 0) return false;

  struct tm localNow;
  localtime_r(&now, &localNow);
  return localNow.tm_hour >= 17 && localNow.tm_hour < 24;
}

static void utf8ToLatin1(char* out, size_t n, const char* in) {
  FrameText::normalizeUtf8ForDisplay(out, n, in);
}

static bool ensureCacheAllocated() {
  if (g_cache) return true;
  if (g_cacheAllocationAttempted) return false;

  g_cacheAllocationAttempted = true;
  g_cache = new (std::nothrow) ReminderCache{};
  if (!g_cache) REM_LOGLN("reminders cache allocation failed");
  return g_cache != nullptr;
}

static void clearCache() {
  if (g_cache) memset(g_cache, 0, sizeof(*g_cache));
}

static void markUnavailable() {
  if (!g_cache) return;
  g_cache->loaded = true;
  g_cache->ok = false;
  g_cache->count = 0;
}

static uint32_t loopStackHighWaterMarkBytes() {
  return (uint32_t)uxTaskGetStackHighWaterMark(nullptr) * sizeof(StackType_t);
}

static void logMemoryStats(const char* stage) {
  REM_LOG("REM memory ");
  REM_LOG(stage);
  REM_LOG(" free_heap=");
  REM_LOG(ESP.getFreeHeap());
  REM_LOG(" largest_free_block=");
  REM_LOG(heap_caps_get_largest_free_block(MALLOC_CAP_8BIT));
  REM_LOG(" loop_stack_hwm=");
  REM_LOGLN(loopStackHighWaterMarkBytes());
}

static void measureText(const char* text, const GFXfont* font,
                        int16_t& x1, int16_t& y1, uint16_t& tw, uint16_t& th) {
  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextSize(1);
  d.getTextBounds(text, 0, 0, &x1, &y1, &tw, &th);
}

static int textWidth(const char* text, const GFXfont* font) {
  int16_t x1, y1;
  uint16_t tw, th;
  measureText(text, font, x1, y1, tw, th);
  return (int)tw;
}

static int fontLineHeight(const GFXfont* font) {
  if (font == FONT_B18) return 24;
  if (font == FONT_B12) return 18;
  return 14;
}

static void drawLeft(int x, int baselineY, const char* text, const GFXfont* font, uint16_t col) {
  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextColor(col);
  d.setTextSize(1);
  d.setCursor(x, baselineY);
  d.print(text);
  d.setFont(nullptr);
}

static void drawCenteredLine(int x, int y, int w, int h,
                             const char* text,
                             const GFXfont* font,
                             uint16_t color) {
  auto& d = DisplayCore::get();

  int16_t x1, y1;
  uint16_t tw, th;
  measureText(text, font, x1, y1, tw, th);

  int bx = x + (w - (int)tw) / 2;
  int by = y + (h - (int)th) / 2;

  d.setTextColor(color);
  d.setFont(font);
  d.setTextSize(1);
  d.setCursor(bx - x1, by - y1);
  d.print(text);

  d.setFont(nullptr);
  d.setTextSize(1);
}

static void fitTextToWidth(const char* src, char* dst, size_t dstSize, int maxWidth, const GFXfont* font) {
  if (!dst || dstSize == 0) return;
  dst[0] = '\0';

  if (!src || !src[0]) return;

  if (textWidth(src, font) <= maxWidth) {
    safeCopy(dst, dstSize, src);
    return;
  }

  const char* ell = "...";
  int srcLen = (int)strlen(src);

  for (int n = srcLen; n >= 1; n--) {
    char buf[160];
    int take = n;
    if (take > (int)sizeof(buf) - 4) take = (int)sizeof(buf) - 4;

    memcpy(buf, src, take);
    buf[take] = '\0';
    strcat(buf, ell);

    if (textWidth(buf, font) <= maxWidth) {
      safeCopy(dst, dstSize, buf);
      return;
    }
  }

  safeCopy(dst, dstSize, ell);
}

static void buildRelativeDateText(int daysUntil, bool isOverdue, char* out, size_t outSize) {
  if (!out || outSize == 0) return;
  out[0] = '\0';

  if (isOverdue || daysUntil < 0) {
    int late = abs(daysUntil);
    if (late == 1) safeCopy(out, outSize, reminderLabel("1 day late","1 dag forsinket"));
    else snprintf(out, outSize, reminderLabel("%d days late","%d dager forsinket"), late);
    return;
  }

  if (daysUntil == 0) {
    safeCopy(out, outSize, reminderLabel("Today","I dag"));
    return;
  }

  if (daysUntil == 1) {
    safeCopy(out, outSize, reminderLabel("Tomorrow","I morgen"));
    return;
  }

  snprintf(out, outSize, reminderLabel("In %d days","Om %d dager"), daysUntil);
}

static void drawEmptyState(const Cell& c, const char* line1, const char* line2) {
  const GFXfont* f1 = FONT_B12;
  const GFXfont* f2 = FONT_B9;

  int lh1 = fontLineHeight(f1);
  int lh2 = fontLineHeight(f2);
  int totalH = lh1 + 6 + lh2;

  int cy = c.y + (c.h / 2) - (totalH / 2);
  int centerX = c.x + c.w / 2;

  int w1 = textWidth(line1, f1);
  int w2 = textWidth(line2, f2);

  drawLeft(centerX - w1 / 2, cy + lh1, line1, f1, Theme::ink());
  drawLeft(centerX - w2 / 2, cy + lh1 + 6 + lh2, line2, f2, Theme::ink());
}

static bool parseYMD10(const char* iso, int& y, int& m, int& d) {
  if (!iso) return false;
  if (strlen(iso) < 10) return false;
  if (iso[4] != '-' || iso[7] != '-') return false;

  for (int i = 0; i < 10; i++) {
    if (i == 4 || i == 7) continue;
    if (iso[i] < '0' || iso[i] > '9') return false;
  }

  y = (iso[0] - '0') * 1000 + (iso[1] - '0') * 100 + (iso[2] - '0') * 10 + (iso[3] - '0');
  m = (iso[5] - '0') * 10 + (iso[6] - '0');
  d = (iso[8] - '0') * 10 + (iso[9] - '0');
  return true;
}

static bool extractTimeHHMM(const char* raw, char* out, size_t outSize) {
  if (!out || outSize == 0) return false;
  out[0] = '\0';
  if (!raw || !raw[0]) return false;

  int hh = -1;
  int mm = -1;

  if (sscanf(raw, "%d:%d", &hh, &mm) != 2) return false;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return false;

  snprintf(out, outSize, "%02d:%02d", hh, mm);
  return true;
}

static int weekdayIndexYMD(int y, int m, int d);
static const char* weekdayNameFull(int idx);

static const char* weekdayNameFullNorwegian(int idx) {
  switch (idx) {
    case 0: return "S" "\xF8" "ndag";
    case 1: return "Mandag";
    case 2: return "Tirsdag";
    case 3: return "Onsdag";
    case 4: return "Torsdag";
    case 5: return "Fredag";
    case 6: return "L" "\xF8" "rdag";
    default: return "";
  }
}

static bool isAsciiDigit(char c) {
  return c >= '0' && c <= '9';
}

static void trimRightInPlace(char* s) {
  if (!s) return;
  int len = (int)strlen(s);
  while (len > 0 && (s[len - 1] == ' ' || s[len - 1] == '\t')) {
    s[--len] = '\0';
  }
}

static void trimDanglingDateSeparator(char* s) {
  if (!s) return;
  trimRightInPlace(s);

  int len = (int)strlen(s);
  while (len > 0) {
    char c = s[len - 1];
    if (c == '-' || c == ',' || c == ':' || c == '/' || c == '(' || c == '[') {
      s[--len] = '\0';
      trimRightInPlace(s);
      continue;
    }
    break;
  }
}

static bool hasLabelBoundaryBefore(const char* s, int start) {
  if (!s || start <= 0) return false;
  char c = s[start - 1];
  return c == ' ' || c == '\t' || c == '-' || c == ',' || c == ':' || c == '(' || c == '[';
}

static int trailingTimeStart(const char* s, int end) {
  if (!s) return -1;
  while (end > 0 && (s[end - 1] == ' ' || s[end - 1] == '\t')) end--;

  int tokenStart = end;
  while (tokenStart > 0 && s[tokenStart - 1] != ' ' && s[tokenStart - 1] != '\t') tokenStart--;

  int len = end - tokenStart;
  if (len != 5) return -1;
  if (!isAsciiDigit(s[tokenStart]) || !isAsciiDigit(s[tokenStart + 1])) return -1;
  if (s[tokenStart + 2] != ':') return -1;
  if (!isAsciiDigit(s[tokenStart + 3]) || !isAsciiDigit(s[tokenStart + 4])) return -1;

  int hh = (s[tokenStart] - '0') * 10 + (s[tokenStart + 1] - '0');
  int mm = (s[tokenStart + 3] - '0') * 10 + (s[tokenStart + 4] - '0');
  if (hh > 23 || mm > 59) return -1;

  return tokenStart;
}

static bool stripTrailingLabelOnce(const char* in, const char* label, char* out, size_t outSize) {
  if (!in || !label || !label[0] || !out || outSize == 0) return false;

  char work[128];
  safeCopy(work, sizeof(work), in);
  trimRightInPlace(work);

  int len = (int)strlen(work);
  if (len <= 0) return false;

  int timeStart = trailingTimeStart(work, len);
  int labelEnd = (timeStart >= 0) ? timeStart : len;
  while (labelEnd > 0 && (work[labelEnd - 1] == ' ' || work[labelEnd - 1] == '\t')) labelEnd--;

  int labelLen = (int)strlen(label);
  int labelStart = labelEnd - labelLen;
  if (labelStart <= 0) return false;
  if (strncmp(work + labelStart, label, labelLen) != 0) return false;
  if (!hasLabelBoundaryBefore(work, labelStart)) return false;

  char prefix[128];
  int prefixLen = labelStart;
  if (prefixLen >= (int)sizeof(prefix)) prefixLen = (int)sizeof(prefix) - 1;
  memcpy(prefix, work, prefixLen);
  prefix[prefixLen] = '\0';
  trimDanglingDateSeparator(prefix);
  if (!prefix[0]) return false;

  if (timeStart >= 0) {
    char timePart[16];
    safeCopy(timePart, sizeof(timePart), work + timeStart);
    trimRightInPlace(timePart);
    snprintf(out, outSize, "%s %s", prefix, timePart);
  } else {
    safeCopy(out, outSize, prefix);
  }

  return true;
}

static void addDateLabelsForReminder(const ReminderItem& r, const char** labels, int& count, int maxLabels,
                                     char dateShort[8], char dateLong[12]) {
  int y = 0, m = 0, d = 0;
  if (!parseYMD10(r.occurrenceDate, y, m, d)) return;

  int wd = weekdayIndexYMD(y, m, d);

  if (r.daysUntil <= 0) {
    if (count < maxLabels) labels[count++] = "Today";
    if (count < maxLabels) labels[count++] = "I dag";
  } else if (r.daysUntil == 1) {
    if (count < maxLabels) labels[count++] = "Tomorrow";
    if (count < maxLabels) labels[count++] = "I morgen";
  } else {
    if (count < maxLabels) labels[count++] = weekdayNameFull(wd);
    if (count < maxLabels) labels[count++] = weekdayNameFullNorwegian(wd);
  }

  snprintf(dateShort, 8, "%02d.%02d", d, m);
  snprintf(dateLong, 12, "%02d.%02d.%04d", d, m, y);
  if (count < maxLabels) labels[count++] = dateLong;
  if (count < maxLabels) labels[count++] = dateShort;
  if (r.displayDate[0] && strcmp(r.displayDate, "Today") != 0 && strcmp(r.displayDate, "Tomorrow") != 0) {
    if (count < maxLabels) labels[count++] = r.displayDate;
  }
}

static void stripDuplicateReminderDateLabel(const ReminderItem& r, char* out, size_t outSize) {
  if (!out || outSize == 0) return;
  safeCopy(out, outSize, r.title);

  const char* labels[8];
  int labelCount = 0;
  char dateShort[8] = {0};
  char dateLong[12] = {0};
  addDateLabelsForReminder(r, labels, labelCount, 8, dateShort, dateLong);

  for (int i = 0; i < labelCount; i++) {
    char stripped[128];
    if (stripTrailingLabelOnce(out, labels[i], stripped, sizeof(stripped))) {
      safeCopy(out, outSize, stripped);
      return;
    }
  }
}

static void buildReminderTitleWithTime(const ReminderItem& r, char* out, size_t outSize) {
  if (!out || outSize == 0) return;
  out[0] = '\0';

  char cleanTitle[128];
  stripDuplicateReminderDateLabel(r, cleanTitle, sizeof(cleanTitle));

  if (r.time[0]) {
    snprintf(out, outSize, "%s %s", r.time, cleanTitle);
  } else {
    safeCopy(out, outSize, cleanTitle);
  }
}

static int weekdayIndexYMD(int y, int m, int d) {
  static int t[] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};
  if (m < 3) y -= 1;
  return (y + y / 4 - y / 100 + y / 400 + t[m - 1] + d) % 7;
}

static const char* weekdayNameFull(int idx) {
  switch (idx) {
    case 0: return "Sunday";
    case 1: return "Monday";
    case 2: return "Tuesday";
    case 3: return "Wednesday";
    case 4: return "Thursday";
    case 5: return "Friday";
    case 6: return "Saturday";
    default: return "";
  }
}

static bool getLocalTmQuick(tm& outTm) {
  if (!getLocalTime(&outTm, 10)) return false;
  return true;
}

static const char* const MONTHS_FULL[] = {
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
};

static const char* safeMonth(int m) {
  if (m >= 0 && m <= 11) return MONTHS_FULL[m];
  return "January";
}

static int daysInMonth(int year, int month0) {
  static const int mdays[] = {31,28,31,30,31,30,31,31,30,31,30,31};
  int d = mdays[month0];
  if (month0 == 1) {
    bool leap = ((year % 4 == 0) && (year % 100 != 0)) || (year % 400 == 0);
    if (leap) d = 29;
  }
  return d;
}

static int weekNumberISO(int year, int month0, int day) {
  tm t = {};
  t.tm_year = year - 1900;
  t.tm_mon  = month0;
  t.tm_mday = day;
  t.tm_hour = 12;
  mktime(&t);

  int wday = t.tm_wday;
  int monIndex = (wday == 0) ? 6 : (wday - 1);
  int deltaToThu = 3 - monIndex;

  tm thu = t;
  thu.tm_mday += deltaToThu;
  mktime(&thu);

  tm jan4 = {};
  jan4.tm_year = thu.tm_year;
  jan4.tm_mon  = 0;
  jan4.tm_mday = 4;
  jan4.tm_hour = 12;
  mktime(&jan4);

  int jan4w = jan4.tm_wday;
  int jan4Mon = (jan4w == 0) ? 6 : (jan4w - 1);

  tm week1Mon = jan4;
  week1Mon.tm_mday -= jan4Mon;
  mktime(&week1Mon);

  time_t a = mktime(&week1Mon);
  time_t b = mktime(&thu);
  long diffDays = (long)((b - a) / 86400);
  int week = (int)(diffDays / 7) + 1;
  if (week < 1) week = 1;
  if (week > 53) week = 53;
  return week;
}

// =========================================================
// Reminder date helpers
// =========================================================
struct OccurrenceRef {
  int itemIdx = -1;
  int year = 0;
  int month = 0;
  int day = 0;
};

static int ymdKey(int y, int m, int d) {
  return y * 10000 + m * 100 + d;
}

static int reminderCountOnDay(int year, int month0, int day) {
  if (!g_cache->ok) return 0;

  int count = 0;
  for (int i = 0; i < g_cache->count; i++) {
    if (!g_cache->items[i].used) continue;

    int ry = 0, rm = 0, rd = 0;
    if (!parseYMD10(g_cache->items[i].occurrenceDate, ry, rm, rd)) continue;

    if (ry == year && rm == (month0 + 1) && rd == day) {
      count++;
    }
  }
  return count;
}

static bool isOccurrenceInList(const OccurrenceRef* list, int count,
                               int itemIdx, int y, int m, int d) {
  if (!list) return false;
  for (int i = 0; i < count; i++) {
    if (list[i].itemIdx == itemIdx &&
        list[i].year == y &&
        list[i].month == m &&
        list[i].day == d) {
      return true;
    }
  }
  return false;
}

static bool occurrenceLess(const OccurrenceRef& a, const OccurrenceRef& b) {
  int ak = ymdKey(a.year, a.month, a.day);
  int bk = ymdKey(b.year, b.month, b.day);
  if (ak != bk) return ak < bk;
  return a.itemIdx < b.itemIdx;
}

static bool nextOccurrenceOnOrAfter(const ReminderItem& r,
                                    int fromY, int fromM, int fromD,
                                    int& outY, int& outM, int& outD) {
  int ry = 0, rm = 0, rd = 0;
  if (!parseYMD10(r.occurrenceDate, ry, rm, rd)) return false;

  if (ymdKey(ry, rm, rd) < ymdKey(fromY, fromM, fromD)) return false;

  outY = ry;
  outM = rm;
  outD = rd;
  return true;
}

static bool nextOccurrenceAfterDate(const ReminderItem& r,
                                    int afterY, int afterM, int afterD,
                                    int& outY, int& outM, int& outD) {
  int ry = 0, rm = 0, rd = 0;
  if (!parseYMD10(r.occurrenceDate, ry, rm, rd)) return false;

  if (ymdKey(ry, rm, rd) <= ymdKey(afterY, afterM, afterD)) return false;

  outY = ry;
  outM = rm;
  outD = rd;
  return true;
}

// =========================================================
// Fetch
// =========================================================
static bool parseRemindersBody(const String& body);

static bool fetchReminders() {
  if (!ensureCacheAllocated()) return false;
  clearCache();

  Serial.println("REM before fetch");
  logMemoryStats("before_fetch");

  String profileQuery;
  if (g_requiredProfiles & PROFILE_COMPACT) profileQuery += "compact,";
  if (g_requiredProfiles & PROFILE_STANDARD) profileQuery += "standard,";
  if (g_requiredProfiles & PROFILE_SPACIOUS) profileQuery += "spacious,";
  if (profileQuery.endsWith(",")) profileQuery.remove(profileQuery.length() - 1);
  String url = String(BASE_URL)
             + "/api/device/reminders?device_id="
             + DeviceIdentity::getDeviceId()
             + "&limit=10&multi_day=1&item_kinds=1&tz=Europe/Oslo&skip_sync=0&display_profiles=" + profileQuery;
  const bool split = g_cfg && g_cfg->reminderCellMask != 0;
  const bool week = (g_requiredProfiles & PROFILE_WEEK) && !split;
  if (week) url += "&week_plan=2";
  if (split) { url += "&cell_sources=2"; g_batchAttempted = true; }

  int code = 0;
  String body;
  bool ok = NetClient::httpGetAuth(url, DeviceIdentity::getToken(), code, body);

  Serial.println("REM after fetch");
  REM_LOG("reminders HTTP code=");
  REM_LOG(code);
  REM_LOG(" body_bytes=");
  REM_LOGLN(body.length());
  logMemoryStats("after_fetch");

  if (!ok || code != 200 || body.length() == 0) {
    markUnavailable();
    return false;
  }

  if (split) {
    if (body.length() > REMINDERS_MAX_BATCH_BYTES || ESP.getFreeHeap() < 20000U) {
      REM_LOGLN("reminders split response exceeds memory budget");
      markUnavailable();
      return false;
    }
    g_batch = std::move(body);
    return true;
  }
  // A pre-v2.7.7 backend may still return the original list. Use the
  // existing renderer in that case, rather than needing another fetch.
  if (week && body.indexOf("\"week_plan\"") >= 0) {
    if (!parseWeekPlanBody(body)) { markUnavailable(); return false; }
    g_cache->loaded = true;
    g_cache->ok = true;
    return true;
  }
  return parseRemindersBody(body);
}

static bool parseRemindersBody(const String& body) {
  clearCache();
  if (body.length() == 0 || body.length() > REMINDERS_MAX_BODY_BYTES) {
    REM_LOG("reminders oversized body_bytes=");
    REM_LOG(body.length());
    REM_LOG(" max=");
    REM_LOGLN(REMINDERS_MAX_BODY_BYTES);
    markUnavailable();
    return false;
  }

  DynamicJsonDocument filter(REMINDERS_FILTER_CAPACITY);
  if (filter.capacity() == 0) {
    REM_LOGLN("reminders filter allocation failed");
    markUnavailable();
    return false;
  }

  filter["coming_up"] = true;
  JsonObject itemFilter = filter["items"][0].to<JsonObject>();
  itemFilter["title"] = true;
  itemFilter["occurrence_date"] = true;
  itemFilter["display_date"] = true;
  itemFilter["days_until"] = true;
  itemFilter["is_overdue"] = true;
  itemFilter["display_time"] = true;
  itemFilter["kind"] = true;
  itemFilter["profile_titles"]["compact"] = true;
  itemFilter["profile_titles"]["standard"] = true;
  itemFilter["profile_titles"]["spacious"] = true;

  DynamicJsonDocument doc(REMINDERS_JSON_CAPACITY);
  if (doc.capacity() == 0) {
    REM_LOGLN("reminders JSON allocation failed");
    markUnavailable();
    return false;
  }

  Serial.println("REM before parse");
  REM_LOG("reminders JSON capacity=");
  REM_LOGLN(doc.capacity());
  logMemoryStats("before_parse");

  DeserializationError err = deserializeJson(
    doc,
    body,
    DeserializationOption::Filter(filter)
  );

  Serial.println("REM after parse");
  REM_LOG("reminders deserialize=");
  REM_LOGLN(err ? err.c_str() : "Ok");
  logMemoryStats("after_parse");

  if (err || doc.overflowed()) {
    if (doc.overflowed()) REM_LOGLN("reminders JSON document overflowed");
    markUnavailable();
    return false;
  }

  utf8ToLatin1(g_cache->comingUp, sizeof(g_cache->comingUp), doc["coming_up"] | "");
  JsonArray items = doc["items"].as<JsonArray>();
  if (items.isNull()) {
    g_cache->loaded = true;
    g_cache->ok = true;
    g_cache->count = 0;
    Serial.println("REM cache populated");
    REM_LOGLN("reminders parsed_count=0");
    return true;
  }

  int idx = 0;
  for (JsonObject it : items) {
    if (idx >= MAX_REMINDERS) break;

    ReminderItem& r = g_cache->items[idx];
    r.used = true;
    // Missing, malformed and future enum values are deliberately neutral.
    if(it["kind"].is<int>())r.kind=decodeReminderKind(it["kind"].as<int>());

    const char* rawTitle = it["title"] | "";
    utf8ToLatin1(r.title, sizeof(r.title), rawTitle);
    utf8ToLatin1(r.compactTitle, sizeof(r.compactTitle), it["profile_titles"]["compact"] | rawTitle);
    utf8ToLatin1(r.standardTitle, sizeof(r.standardTitle), it["profile_titles"]["standard"] | rawTitle);
    utf8ToLatin1(r.spaciousTitle, sizeof(r.spaciousTitle), it["profile_titles"]["spacious"] | rawTitle);

    char rawTime[24] = {0};
    safeCopy(rawTime, sizeof(rawTime), it["display_time"] | "");
    extractTimeHHMM(rawTime, r.time, sizeof(r.time));

    const char* rawOccurrenceDate = it["occurrence_date"] | "";
    safeCopy(r.occurrenceDate, sizeof(r.occurrenceDate), rawOccurrenceDate);

    const char* rawDisplayDate = it["display_date"] | "";
    utf8ToLatin1(r.displayDate, sizeof(r.displayDate), rawDisplayDate);


    r.daysUntil = it["days_until"] | 0;
    r.isOverdue = it["is_overdue"] | false;

    idx++;
  }

  g_cache->loaded = true;
  g_cache->ok = true;
  g_cache->count = idx;
  Serial.println("REM cache populated");
  REM_LOG("reminders parsed_count=");
  REM_LOGLN(idx);
  logMemoryStats("cache_populated");
  return true;
}

static bool ensureLoaded(int slot = -1) {
  if (!ensureCacheAllocated()) return false;
  const uint16_t mask = g_cfg ? g_cfg->reminderCellMask : 0;
  if (!mask) {
    if (!g_cache->loaded) fetchReminders();
    return true;
  }
  // Explicitly filtered cells must never fall back to another cell's list.
  const int requested = slot >= 0 && slot < MAX_GRID_CELLS && (mask & (1U << slot)) ? slot : -1;
  if (g_loadedSlot == requested && g_cache->loaded) return true;
  if (!g_batchAttempted) fetchReminders();
  clearCache();
  g_loadedSlot = requested;
  if (!g_batch.length()) { markUnavailable(); return true; }
  int start = 0;
  while (start < (int)g_batch.length()) {
    const int end = g_batch.indexOf('\n', start);
    const int tab = g_batch.indexOf('\t', start);
    if (end < 0 || tab < start || tab >= end) break;
    const String recordSlot = g_batch.substring(start, tab);
    if (recordSlot == String(requested)) {
      if ((size_t)(end - tab - 1) <= REMINDERS_MAX_BODY_BYTES) {
        const String record = g_batch.substring(tab + 1, end);
        parseRemindersBody(record);
      } else markUnavailable();
      return true;
    }
    start = end + 1;
  }
  markUnavailable();
  return true;
}

// =========================================================
// Buckets
// =========================================================
static int buildBuckets(ReminderBucket* buckets, int maxBuckets) {
  if (!buckets || maxBuckets <= 0) return 0;

  for (int i = 0; i < maxBuckets; i++) buckets[i] = ReminderBucket{};

  if (!g_cache->ok || g_cache->count <= 0) return 0;

  int bucketCount = 0;

  for (int i = 0; i < g_cache->count; i++) {
    const ReminderItem& r = g_cache->items[i];
    if (!r.used) continue;

    int found = -1;
    for (int b = 0; b < bucketCount; b++) {
      if (!buckets[b].used) continue;
      if (buckets[b].daysUntil == r.daysUntil) {
        found = b;
        break;
      }
    }

    if (found < 0) {
      if (bucketCount >= maxBuckets) continue;
      found = bucketCount++;
      buckets[found].used = true;
      buckets[found].daysUntil = r.daysUntil;
      buckets[found].isOverdue = r.isOverdue || (r.daysUntil < 0);
      buckets[found].count = 0;
      for (int k = 0; k < MAX_BUCKET_ITEMS; k++) buckets[found].itemIdx[k] = -1;
    }

    ReminderBucket& bk = buckets[found];
    if (bk.count < MAX_BUCKET_ITEMS) {
      bk.itemIdx[bk.count] = i;
      bk.count++;
    }
  }

  return bucketCount;
}

static int findPrimaryBucketIndex(const ReminderBucket* buckets, int bucketCount) {
  if (!buckets || bucketCount <= 0) return -1;

  for (int i = 0; i < bucketCount; i++) {
    if (buckets[i].used && buckets[i].daysUntil == 0) return i;
  }
  for (int i = 0; i < bucketCount; i++) {
    if (buckets[i].used && buckets[i].daysUntil == 1) return i;
  }
  for (int i = 0; i < bucketCount; i++) {
    if (buckets[i].used) return i;
  }
  return -1;
}

static int findBucketByDaysUntil(const ReminderBucket* buckets, int bucketCount, int daysUntil) {
  if (!buckets || bucketCount <= 0) return -1;
  for (int i = 0; i < bucketCount; i++) {
    if (buckets[i].used && buckets[i].daysUntil == daysUntil) return i;
  }
  return -1;
}

static int computePrimaryVisibleCount(const ReminderBucket& bucket) {
  return min(bucket.count, bucket.daysUntil<=1 ? 4 : 3);
}

static int collectPrimaryShownOccurrences(const ReminderBucket* buckets,
                                          int bucketCount,
                                          int primaryIdx,
                                          OccurrenceRef* outRefs,
                                          int maxCount) {
  if (!outRefs || maxCount <= 0) return 0;
  for (int i = 0; i < maxCount; i++) outRefs[i] = OccurrenceRef{};

  if (!buckets || bucketCount <= 0 || primaryIdx < 0 || primaryIdx >= bucketCount) return 0;

  const ReminderBucket& bucket = buckets[primaryIdx];
  if (!bucket.used || bucket.count <= 0) return 0;

  int visibleCount = computePrimaryVisibleCount(bucket);
  int outCount = 0;
  for (int i = 0; i < visibleCount && outCount < maxCount; i++) {
    int itemIdx = bucket.itemIdx[i];
    if (itemIdx < 0 || itemIdx >= g_cache->count) continue;

    int y = 0, m = 0, d = 0;
    if (!parseYMD10(g_cache->items[itemIdx].occurrenceDate, y, m, d)) continue;

    outRefs[outCount].itemIdx = itemIdx;
    outRefs[outCount].year = y;
    outRefs[outCount].month = m;
    outRefs[outCount].day = d;
    outCount++;
  }

  return outCount;
}

// =========================================================
// Shared drawing helpers
// =========================================================
static void drawTopRightSmallNote(const Cell& c, const char* txt, int y) {
  auto& d = DisplayCore::get();
  int16_t x1, y1; uint16_t tw, th;
  measureText(txt, FONT_B9, x1, y1, tw, th);
  int drawX = c.x + c.w - 12 - (int)tw;
  int drawY = y;
  d.setFont(FONT_B9);
  d.setTextColor(Theme::ink());
  d.setCursor(drawX - x1, drawY - y1);
  d.print(txt);
  d.setFont(nullptr);
}

static void drawCenteredSmallNoteAtY(const Cell& c, const char* txt, int y) {
  auto& d = DisplayCore::get();
  int16_t x1, y1; uint16_t tw, th;
  measureText(txt, FONT_B9, x1, y1, tw, th);
  int drawX = c.x + (c.w - (int)tw) / 2;
  int drawY = y;
  d.setFont(FONT_B9);
  d.setTextColor(Theme::ink());
  d.setCursor(drawX - x1, drawY - y1);
  d.print(txt);
  d.setFont(nullptr);
}

static void drawBulletWrappedItem(int bulletX,
                                  int textX,
                                  int firstBaselineY,
                                  const char lines[][128],
                                  int lineCount,
                                  const GFXfont* font,
                                  int lineStep,
                                  uint16_t ink,
                                  bool drawBullet) {
  if (lineCount <= 0) return;

  auto& d = DisplayCore::get();
  const int dotR = 3;
  if (drawBullet) {
    d.fillCircle(bulletX, firstBaselineY - lineStep / 2 + 2, dotR, ink);
  }

  d.setFont(font);
  d.setTextColor(ink);
  d.setTextSize(1);
  for (int i = 0; i < lineCount; i++) {
    d.setCursor(textX, firstBaselineY + i * lineStep);
    d.print(lines[i]);
  }
  d.setFont(nullptr);
}

static int measuredTextHeight(const char* text, const GFXfont* font) {
  int16_t x1, y1;
  uint16_t tw, th;
  measureText(text, font, x1, y1, tw, th);
  return (int)th;
}

static int smartLineStep(const GFXfont* font) {
  if (font == FONT_B9) return 21;
  if (font == FONT_B12) return 25;
  return fontLineHeight(font) + 3;
}

static int smartItemGap(const GFXfont* font, bool wrapped) {
  if (!wrapped) return (font == FONT_B9) ? 8 : 12;
  return (font == FONT_B9) ? 7 : 9;
}

static void appendReminderLabel(const char* title, const char* label, char* out, size_t outSize) {
  if (!out || outSize == 0) return;
  out[0] = '\0';
  if (!title) title = "";
  if (label && label[0]) snprintf(out, outSize, "%s  %s", title, label);
  else safeCopy(out, outSize, title);
}

static int wrapTextToLines(const char* src,
                           char lines[][128],
                           int maxLines,
                           int maxWidth,
                           const GFXfont* font,
                           bool& complete) {
  complete = false;
  if (!lines || maxLines <= 0 || maxWidth <= 0) return 0;
  for (int i = 0; i < maxLines; i++) lines[i][0] = '\0';
  if (!src || !src[0]) return 0;

  char work[240];
  safeCopy(work, sizeof(work), src);

  int lineCount = 0;
  char current[128] = {0};

  char* save = nullptr;
  char* word = strtok_r(work, " ", &save);
  while (word) {
    char candidate[128];
    int written = current[0]
      ? snprintf(candidate, sizeof(candidate), "%s %s", current, word)
      : snprintf(candidate, sizeof(candidate), "%s", word);

    if (written >= 0 && written < (int)sizeof(candidate) &&
        textWidth(candidate, font) <= maxWidth) {
      safeCopy(current, sizeof(current), candidate);
    } else {
      if (current[0]) {
        if (lineCount >= maxLines) return lineCount;
        safeCopy(lines[lineCount++], 128, current);
        current[0] = '\0';
      }

      if (textWidth(word, font) <= maxWidth) {
        safeCopy(current, sizeof(current), word);
      } else {
        // Never ellipsis-truncate an individual reminder word.
        return 0;
      }
    }

    word = strtok_r(nullptr, " ", &save);
  }

  if (current[0]) {
    if (lineCount >= maxLines) return lineCount;
    safeCopy(lines[lineCount++], 128, current);
  }

  complete = true;
  return lineCount;
}

struct SmartReminderLine {
  int itemIdx = -1;
  char title[128] = {0};
  char oneLine[160] = {0};
  char lines[5][128] = {{0}};
  int lineCount = 0;
};

struct SmartReminderLayout {
  bool fits = false;
  bool wrapped = false;
  bool includeLabel = false;
  const GFXfont* font = REMINDER_CONTENT_FONT;
  int count = 0;
  int blockH = 0;
  int maxLineW = 0;
  int lineStep = 0;
  int itemGap = 0;
  SmartReminderLine items[4];
};

static SmartReminderLayout* g_smartLayoutScratch = nullptr;

static void resetSmartReminderLayout(SmartReminderLayout& layout) {
  memset(&layout, 0, sizeof(layout));
  layout.font = REMINDER_CONTENT_FONT;

  for (int i = 0; i < 4; i++) {
    layout.items[i].itemIdx = -1;
  }
}

static bool ensureSmartReminderLayoutScratch() {
  if (g_smartLayoutScratch) return true;

  const size_t scratchBytes = sizeof(SmartReminderLayout) * 2;

  g_smartLayoutScratch =
    static_cast<SmartReminderLayout*>(
      heap_caps_malloc(scratchBytes, MALLOC_CAP_8BIT)
    );

  if (!g_smartLayoutScratch) {
    REM_LOG("smart layout heap allocation failed bytes=");
    REM_LOGLN(scratchBytes);
    return false;
  }

  resetSmartReminderLayout(g_smartLayoutScratch[0]);
  resetSmartReminderLayout(g_smartLayoutScratch[1]);

  REM_LOG("smart layout heap allocated bytes=");
  REM_LOGLN(scratchBytes);

  return true;
}

static bool buildSmartReminderLayout(const ReminderBucket& bucket,
                                     int count,
                                     int maxTextW,
                                     int maxH,
                                     const char* label,
                                     const GFXfont* font,
                                     bool includeLabel,
                                     bool allowWrap,
                                     SmartReminderLayout& out) {
  resetSmartReminderLayout(out);
  out.font = font;
  out.count = count;
  out.includeLabel = includeLabel;
  out.wrapped = allowWrap;
  out.lineStep = smartLineStep(font);
  out.itemGap = smartItemGap(font, allowWrap);

  if (count <= 0 || bucket.count <= 0 || maxTextW <= 0 || maxH <= 0) return false;

  int totalH = 0;
  int maxLineW = 0;

  for (int i = 0; i < count; i++) {
    int itemIdx = bucket.itemIdx[i];
    if (itemIdx < 0 || itemIdx >= g_cache->count) return false;

    SmartReminderLine& item = out.items[i];
    item.itemIdx = itemIdx;
    buildReminderTitleWithTime(g_cache->items[itemIdx], item.title, sizeof(item.title));
    appendReminderLabel(item.title, includeLabel ? label : "", item.oneLine, sizeof(item.oneLine));

    if (!allowWrap) {
      if (textWidth(item.oneLine, font) > maxTextW) return false;
      safeCopy(item.lines[0], sizeof(item.lines[0]), item.oneLine);
      item.lineCount = 1;
      int lineW = textWidth(item.lines[0], font);
      if (lineW > maxLineW) maxLineW = lineW;
      totalH += measuredTextHeight(item.lines[0], font);
    } else {
      bool complete = false;
      item.lineCount = wrapTextToLines(item.oneLine, item.lines, 5, maxTextW, font, complete);
      if (!complete || item.lineCount <= 0) return false;
      for (int line = 0; line < item.lineCount; line++) {
        int lineW = textWidth(item.lines[line], font);
        if (lineW > maxLineW) maxLineW = lineW;
      }
      totalH += item.lineCount * out.lineStep;
    }

    if (i > 0) totalH += out.itemGap;
  }

  if (totalH > maxH) return false;

  out.blockH = totalH;
  out.maxLineW = maxLineW;
  out.fits = true;
  return true;
}

static bool findSmartReminderLayout(const ReminderBucket& bucket,
                                    int desiredCount,
                                    int maxTextW,
                                    int maxH,
                                    const char* label,
                                    SmartReminderLayout& out) {
  for (int count = desiredCount; count >= 1; count--) {
    if (buildSmartReminderLayout(bucket, count, maxTextW, maxH, label,
                                 REMINDER_CONTENT_FONT, true, false, out)) return true;

    if (buildSmartReminderLayout(bucket, count, maxTextW, maxH, label,
                                 REMINDER_CONTENT_FONT, false, false, out)) return true;

    if (buildSmartReminderLayout(bucket, count, maxTextW, maxH, label,
                                 REMINDER_CONTENT_FONT, false, true, out)) return true;

    if (buildSmartReminderLayout(bucket, count, maxTextW, maxH, label,
                                 FONT_B9, false, true, out)) return true;
  }

  return false;
}

static bool buildEmergencyReminderLayout(const ReminderBucket& bucket,
                                         int maxTextW,
                                         int maxH,
                                         SmartReminderLayout& out) {
  resetSmartReminderLayout(out);
  out.font = FONT_B9;
  out.count = 1;
  out.wrapped = false;
  out.includeLabel = false;
  out.lineStep = smartLineStep(FONT_B9);
  out.itemGap = 0;

  if (bucket.count <= 0 || maxTextW <= 0) return false;
  int itemIdx = bucket.itemIdx[0];
  if (itemIdx < 0 || itemIdx >= g_cache->count) return false;

  SmartReminderLine& item = out.items[0];
  item.itemIdx = itemIdx;
  buildReminderTitleWithTime(g_cache->items[itemIdx], item.title, sizeof(item.title));
  bool complete = false;
  item.lineCount = wrapTextToLines(item.title, item.lines, 5, maxTextW, FONT_B9, complete);
  if (!complete || item.lineCount <= 0) return false;

  out.wrapped = item.lineCount > 1;
  out.blockH = item.lineCount * out.lineStep;
  if (out.blockH > maxH) return false;

  for (int line = 0; line < item.lineCount; ++line) {
    out.maxLineW = max(out.maxLineW, textWidth(item.lines[line], FONT_B9));
  }
  out.fits = true;
  return true;
}

static int drawBucketLinesCentered(const Cell& c,
                                    const ReminderBucket& bucket,
                                    int visibleCount,
                                    int yTop,
                                    int totalH,
                                    const GFXfont* lineFont) {
  logMemoryStats("before_smart_layout");
  (void)lineFont;
  if (visibleCount <= 0 || bucket.count <= 0 || totalH <= 0) return 0;

  const int dotR = 3;
  const int gap = 10;
  const int sidePad = 18;
  const int multiItemMaxTextW = c.w - sidePad * 2 - dotR * 2 - gap;
  const int singleItemMaxTextW = c.w - sidePad * 2;
  if (multiItemMaxTextW <= 20 || singleItemMaxTextW <= 20) return 0;

  if (!ensureSmartReminderLayoutScratch()) {
    REM_LOGLN("smart reminder rendering skipped: no heap scratch");
    return 0;
  }

  // The bucket heading already gives the day (e.g. Tomorrow or I morgen).
  // Repeating it on every reminder wastes space and looks duplicated.
  const char* label = "";

  SmartReminderLayout& layout = g_smartLayoutScratch[0];
  resetSmartReminderLayout(layout);
  const int desiredCount = min(visibleCount, 4);
  const int initialMaxTextW = (desiredCount == 1) ? singleItemMaxTextW : multiItemMaxTextW;
  if (!findSmartReminderLayout(bucket, desiredCount, initialMaxTextW, totalH, label, layout)) {
    if (!buildEmergencyReminderLayout(bucket, singleItemMaxTextW, totalH, layout)) {
      return 0;
    }
  }

  if (layout.count == 1 && initialMaxTextW != singleItemMaxTextW) {
    SmartReminderLayout& singleLayout = g_smartLayoutScratch[1];
    resetSmartReminderLayout(singleLayout);
    if (findSmartReminderLayout(bucket, 1, singleItemMaxTextW, totalH, label, singleLayout)) {
      layout = singleLayout;
    } else if (buildEmergencyReminderLayout(bucket, singleItemMaxTextW, totalH, singleLayout)) {
      layout = singleLayout;
    }
  }
  logMemoryStats("after_smart_layout");

  const bool drawBullets = layout.count > 1;
  const int rowW = (drawBullets ? dotR * 2 + gap : 0) + layout.maxLineW;
  int textX = c.x + (c.w - rowW) / 2 + (drawBullets ? dotR * 2 + gap : 0);
  int minTextX = c.x + sidePad + (drawBullets ? dotR * 2 + gap : 0);
  if (textX < minTextX) textX = minTextX;
  int bulletX = drawBullets ? textX - gap - dotR : textX;

  int y = yTop + (totalH - layout.blockH) / 2;
  if (y < yTop) y = yTop;

  const uint16_t ink = Theme::ink();
  for (int i = 0; i < layout.count; i++) {
    SmartReminderLine& item = layout.items[i];
    if (item.lineCount <= 0) continue;

    int firstBaselineY;
    if (layout.wrapped) {
      firstBaselineY = y + layout.lineStep - 4;
    } else {
      int textH = measuredTextHeight(item.lines[0], layout.font);
      int16_t x1, y1; uint16_t tw, th;
      measureText(item.lines[0], layout.font, x1, y1, tw, th);
      firstBaselineY = y - y1;
      (void)textH;
    }

    drawBulletWrappedItem(bulletX, textX, firstBaselineY,
                          item.lines, item.lineCount, layout.font,
                          layout.lineStep, ink, drawBullets);

    int itemH = layout.wrapped ? item.lineCount * layout.lineStep
                               : measuredTextHeight(item.lines[0], layout.font);
    y += itemH + layout.itemGap;
  }

  return layout.count;
}

// =========================================================
// Calendar drawing with reminder dots
// =========================================================
static void drawReminderMonthCalendarRows(int x, int y, int w, int h,
                                          int year, int month0,
                                          int todayYear, int todayMonth0, int todayDayNum,
                                          bool showMonthTitle,
                                          bool showWeekNums,
                                          bool showDowHeader,
                                          int forcedRows) {
  auto& d = DisplayCore::get();
  d.setTextSize(1);

  const uint16_t ink = Theme::ink();

  const int cols = 7;
  const int rows = forcedRows;

  const int titleH = showMonthTitle ? 22 : 0;
  const int titleGap = showMonthTitle ? 10 : 0;
  const int dowH = showDowHeader ? 18 : 0;

  const int padX = 12;
  const int padY = 8;

  int availW = w - 2 * padX;
  int availH = h - 2 * padY;

  if (availW < 7 * 10 || availH < (titleH + titleGap + dowH + rows * 10)) return;

  const int weekW = showWeekNums ? 26 : 0;
  const int weekPadLeft = showWeekNums ? 2 : 0;
  const int weekPadRight = showWeekNums ? 6 : 0;

  int gridAvailW = availW - weekW;
  if (gridAvailW < 7 * 9) return;

  int cellW = gridAvailW / cols;
  if (cellW < 9) cellW = 9;

  int cellH = (availH - titleH - titleGap - dowH) / rows;
  if (cellH < 10) cellH = 10;

  int blockW = weekW + cols * cellW;
  int blockH = titleH + titleGap + dowH + rows * cellH;

  int blockX = x + (w - blockW) / 2;
  int blockTop = y + (h - blockH) / 2;

  int curY = blockTop;

  if (showMonthTitle) {
    const char* mname = safeMonth(month0);
    int16_t x1, y1; uint16_t tw, th;
    measureText(mname, FONT_B12, x1, y1, tw, th);
    int tx = blockX + (blockW - (int)tw) / 2;
    int ty = curY + (titleH - (int)th) / 2;
    d.setTextColor(ink);
    d.setFont(FONT_B12);
    d.setCursor(tx - x1, ty - y1);
    d.print(mname);
    curY += titleH + titleGap;
  }

  tm first = {};
  first.tm_year = year - 1900;
  first.tm_mon  = month0;
  first.tm_mday = 1;
  first.tm_hour = 12;
  mktime(&first);

  int firstWdayMonFirst = (first.tm_wday == 0) ? 6 : first.tm_wday - 1;
  int dim = daysInMonth(year, month0);

  int dowX = blockX + weekW;

  if (showDowHeader) {
    static const char* const DOW[] = {"Mo","Tu","We","Th","Fr","Sa","Su"};
    d.setFont(FONT_B9);
    d.setTextColor(ink);

    for (int c = 0; c < cols; c++) {
      int cx = dowX + c * cellW;
      int cy = curY;

      int16_t x1, y1; uint16_t tw, th;
      measureText(DOW[c], FONT_B9, x1, y1, tw, th);

      int bx = cx + (cellW - (int)tw) / 2;
      int by = cy + (dowH - (int)th) / 2;

      d.setCursor(bx - x1, by - y1);
      d.print(DOW[c]);
    }
  }

  int gridTop = curY + dowH;

  if (showWeekNums && weekW > 0) {
    int divX = blockX + weekW - 1;
    int y0 = gridTop + 2;
    int y1 = gridTop + rows * cellH - 2;
    d.drawLine(divX, y0, divX, y1, ink);
  }

  if (showWeekNums) {
    d.setFont(FONT_B9);
    d.setTextColor(ink);

    for (int r = 0; r < rows; r++) {
      int firstIdx = r * cols;
      int lastIdx  = r * cols + (cols - 1);

      int firstDay = firstIdx - firstWdayMonFirst + 1;
      int lastDay  = lastIdx  - firstWdayMonFirst + 1;

      if (lastDay < 1) continue;
      if (firstDay > dim) continue;

      int sampleDay = firstDay;
      if (sampleDay < 1) sampleDay = 1;
      if (sampleDay > dim) sampleDay = dim;

      int wk = weekNumberISO(year, month0, sampleDay);

      char wkStr[4];
      snprintf(wkStr, sizeof(wkStr), "%d", wk);

      int16_t x1, y1; uint16_t tw, th;
      measureText(wkStr, FONT_B9, x1, y1, tw, th);

      int cellY = gridTop + r * cellH;
      int cy = cellY + (cellH - (int)th) / 2;

      int colX = blockX + weekPadLeft;
      int colW = weekW - weekPadLeft - weekPadRight;

      int bx = colX + (colW - (int)tw) / 2;
      d.setCursor(bx - x1, cy - y1);
      d.print(wkStr);
    }
  }

  d.setFont(FONT_B9);

  for (int r = 0; r < rows; r++) {
    for (int c = 0; c < cols; c++) {
      int idx = r * cols + c;
      int day = idx - firstWdayMonFirst + 1;
      if (day < 1 || day > dim) continue;

      int cellX = dowX + c * cellW;
      int cellY = gridTop + r * cellH;

      int centerX = cellX + cellW / 2;
      int centerY = cellY + cellH / 2;

      char buf[4];
      snprintf(buf, sizeof(buf), "%d", day);

      int16_t x1, y1; uint16_t tw, th;
      measureText(buf, FONT_B9, x1, y1, tw, th);

      bool isToday = (year == todayYear && month0 == todayMonth0 && day == todayDayNum);
      int remCount = reminderCountOnDay(year, month0, day);
      bool hasRem = (remCount > 0);

      if (isToday) {
        int radius = min(cellW, cellH) / 2 - 2;
        if (radius < 10) radius = 10;
        if (radius > 16) radius = 16;

        d.fillCircle(centerX, centerY, radius, GxEPD_WHITE);
        d.setTextColor(GxEPD_BLACK);
      } else {
        d.setTextColor(ink);
      }

      int tx = centerX - (int)tw / 2;
      int ty = centerY - (int)th / 2;
      d.setCursor(tx - x1, ty - y1);
      d.print(buf);

      if (!isToday && hasRem) {
        int dots = remCount;
        if (dots > 3) dots = 3;

        int dotY = cellY + cellH - 1;
        if (dotY <= centerY + 3) dotY = centerY + 4;

        if (dots == 1) {
          d.fillCircle(centerX, dotY, 2, ink);
        } else if (dots == 2) {
          d.fillCircle(centerX - 4, dotY, 2, ink);
          d.fillCircle(centerX + 4, dotY, 2, ink);
        } else {
          d.fillCircle(centerX - 5, dotY, 2, ink);
          d.fillCircle(centerX,     dotY, 2, ink);
          d.fillCircle(centerX + 5, dotY, 2, ink);
        }
      }
    }
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

// =========================================================
// Next reminders list (XL bottom-left)
// =========================================================
static void drawNextRemindersList(int x, int y, int w, int h,
                                  const ReminderBucket* buckets,
                                  int bucketCount,
                                  int primaryIdx) {
  if (!g_cache->ok || g_cache->count <= 0) {
    drawCenteredLine(x, y, w, h, reminderLabel("No reminders","Ingen p\xE5minnelser"), FONT_B12, Theme::ink());
    return;
  }

  OccurrenceRef alreadyShown[4];
  int alreadyShownCount = collectPrimaryShownOccurrences(buckets, bucketCount, primaryIdx,
                                                         alreadyShown, 4);

  OccurrenceRef picked[5];
  int pickedCount = 0;
  for (int i = 0; i < 5; i++) picked[i] = OccurrenceRef{};

  tm nowTm;
  if (!getLocalTmQuick(nowTm)) {
    drawCenteredLine(x, y, w, h, reminderLabel("No reminders","Ingen p\xE5minnelser"), FONT_B12, Theme::ink());
    return;
  }

  int todayY = nowTm.tm_year + 1900;
  int todayM = nowTm.tm_mon + 1;
  int todayD = nowTm.tm_mday;

  for (int slot = 0; slot < 5; slot++) {
    bool found = false;
    OccurrenceRef best{};

    for (int i = 0; i < g_cache->count; i++) {
      const ReminderItem& r = g_cache->items[i];
      if (!r.used) continue;

      int candY = 0, candM = 0, candD = 0;

      if (slot == 0) {
        if (!nextOccurrenceOnOrAfter(r, todayY, todayM, todayD, candY, candM, candD)) continue;
      } else {
        if (!nextOccurrenceOnOrAfter(r, todayY, todayM, todayD, candY, candM, candD)) continue;

        while (isOccurrenceInList(alreadyShown, alreadyShownCount, i, candY, candM, candD) ||
               isOccurrenceInList(picked, pickedCount, i, candY, candM, candD)) {
          if (!nextOccurrenceAfterDate(r, candY, candM, candD, candY, candM, candD)) {
            candY = candM = candD = 0;
            break;
          }
        }
        if (candY == 0) continue;
      }

      if (isOccurrenceInList(alreadyShown, alreadyShownCount, i, candY, candM, candD)) {
        while (nextOccurrenceAfterDate(r, candY, candM, candD, candY, candM, candD)) {
          if (!isOccurrenceInList(alreadyShown, alreadyShownCount, i, candY, candM, candD) &&
              !isOccurrenceInList(picked, pickedCount, i, candY, candM, candD)) {
            break;
          }
        }
        if (isOccurrenceInList(alreadyShown, alreadyShownCount, i, candY, candM, candD) ||
            isOccurrenceInList(picked, pickedCount, i, candY, candM, candD)) {
          continue;
        }
      }

      if (isOccurrenceInList(picked, pickedCount, i, candY, candM, candD)) continue;

      OccurrenceRef cand;
      cand.itemIdx = i;
      cand.year = candY;
      cand.month = candM;
      cand.day = candD;

      if (!found || occurrenceLess(cand, best)) {
        best = cand;
        found = true;
      }
    }

    if (!found) break;
    picked[pickedCount++] = best;
  }

  if (pickedCount <= 0) {
    drawCenteredLine(x, y, w, h, reminderLabel("No more reminders","Ingen flere"), FONT_B12, Theme::ink());
    return;
  }

  auto& d = DisplayCore::get();
  const uint16_t ink = Theme::ink();

  const int lineStep = 21;
  const int itemGap = 7;
  const int padL = 26;
  const int padB = 18;

  int16_t dx1, dy1; uint16_t dtw, dth;
  measureText("00.00", REMINDER_CONTENT_FONT, dx1, dy1, dtw, dth);
  const int dateColW = (int)dtw;
  const int maxNameW = max(60, w - padL - dateColW - 16 - 12);
  const int availableH = max(1, h - padB - 8);

  int visibleCount = 0;
  int usedH = 0;
  for (int i = 0; i < pickedCount; ++i) {
    const OccurrenceRef& occ = picked[i];
    if (occ.itemIdx < 0 || occ.itemIdx >= g_cache->count) break;

    char fullBuf[128];
    buildReminderTitleWithTime(g_cache->items[occ.itemIdx], fullBuf, sizeof(fullBuf));
    char lines[5][128] = {{0}};
    bool complete = false;
    const int lineCount = wrapTextToLines(
      fullBuf, lines, 5, maxNameW, REMINDER_CONTENT_FONT, complete
    );
    if (!complete || lineCount <= 0) break;

    const int itemH = lineCount * lineStep;
    const int nextH = usedH + (visibleCount > 0 ? itemGap : 0) + itemH;
    if (nextH > availableH) break;

    usedH = nextH;
    ++visibleCount;
  }

  if (visibleCount <= 0) return;

  const int startX = x + padL;
  int rowY = y + h - padB - usedH;

  for (int i = 0; i < visibleCount; ++i) {
    const OccurrenceRef& occ = picked[i];
    const ReminderItem& r = g_cache->items[occ.itemIdx];

    char dateStr[8];
    snprintf(dateStr, sizeof(dateStr), "%02d.%02d", occ.day, occ.month);

    char fullBuf[128];
    buildReminderTitleWithTime(r, fullBuf, sizeof(fullBuf));
    char lines[5][128] = {{0}};
    bool complete = false;
    const int lineCount = wrapTextToLines(
      fullBuf, lines, 5, maxNameW, REMINDER_CONTENT_FONT, complete
    );
    if (!complete || lineCount <= 0) break;

    if (i > 0) rowY += itemGap;

    int16_t tx1, ty1; uint16_t tw, th;
    measureText(dateStr, REMINDER_CONTENT_FONT, tx1, ty1, tw, th);
    const int dateX = startX + (dateColW - (int)tw);
    const int firstCenterY = rowY + lineStep / 2;
    const int dateBaseline = firstCenterY - (int)th / 2 - ty1;

    d.setFont(REMINDER_CONTENT_FONT);
    d.setTextColor(ink);
    d.setCursor(dateX - tx1, dateBaseline);
    d.print(dateStr);

    const int nameX = startX + dateColW + 16;
    for (int line = 0; line < lineCount; ++line) {
      int16_t lx1, ly1; uint16_t lw, lh;
      measureText(lines[line], REMINDER_CONTENT_FONT, lx1, ly1, lw, lh);
      const int centerY = rowY + line * lineStep + lineStep / 2;
      const int baseline = centerY - (int)lh / 2 - ly1;
      d.setCursor(nameX - lx1, baseline);
      d.print(lines[line]);
    }

    rowY += lineCount * lineStep;
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

// =========================================================
// SMALL
// =========================================================
static void renderSmall(const Cell& c, const ReminderBucket* buckets, int bucketCount, int primaryIdx) {
  auto& d = DisplayCore::get();
  const uint16_t ink = Theme::ink();

  if (!g_cache->ok) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Fetch failed","Kunne ikke hente"));
    return;
  }
  if (primaryIdx < 0) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Nothing upcoming","Ingenting planlagt"));
    return;
  }

  const ReminderBucket& bucket = buckets[primaryIdx];
  if (bucket.count <= 0) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Nothing upcoming","Ingenting planlagt"));
    return;
  }

  char headerBuf[40] = {0};

  if (bucket.daysUntil <= 0) {
    strlcpy(headerBuf, reminderLabel("Today","I dag"), sizeof(headerBuf));
  } else if (bucket.daysUntil == 1) {
    strlcpy(headerBuf, reminderLabel("Tomorrow","I morgen"), sizeof(headerBuf));
  } else {
    int firstItemIdx = bucket.itemIdx[0];
    if (firstItemIdx >= 0 && firstItemIdx < g_cache->count) {
      int y = 0, m = 0, d0 = 0;
      if (parseYMD10(g_cache->items[firstItemIdx].occurrenceDate, y, m, d0)) {
        const char* wd = FrameDisplayLocale::weekdayLatin1(remindersNorwegian(),weekdayIndexYMD(y, m, d0));

        if (bucket.daysUntil <= 7) {
          snprintf(headerBuf, sizeof(headerBuf), reminderLabel("On %s","%s"), wd);
        } else if (bucket.daysUntil <= 14) {
          snprintf(headerBuf, sizeof(headerBuf), reminderLabel("%s next week","%s neste uke"), wd);
        } else {
          safeCopy(headerBuf, sizeof(headerBuf), g_cache->items[firstItemIdx].displayDate);
        }
      } else {
        strlcpy(headerBuf, reminderLabel("Upcoming","Kommende"), sizeof(headerBuf));
      }
    } else {
      strlcpy(headerBuf, reminderLabel("Upcoming","Kommende"), sizeof(headerBuf));
    }
  }

  const bool headerIsToday = (bucket.daysUntil <= 0);

  const int topPad = 20;
  const int underlineGap = 1;
  const int underlineH = 2;

  int16_t hx1, hy1;
  uint16_t hw, hh;
  measureText(headerBuf, FONT_B12, hx1, hy1, hw, hh);

  int titleBaseline = c.y + topPad - hy1;

  d.setFont(FONT_B12);
  d.setTextColor(ink);
  d.setCursor(c.x + c.w / 2 - (int)hw / 2 - hx1, titleBaseline);
  d.print(headerBuf);
  d.setFont(nullptr);

  int underlineY = titleBaseline + hy1 + (int)hh + underlineGap;
  int underlineX = c.x + c.w / 2 - (int)hw / 2;
  d.fillRect(underlineX, underlineY, (int)hw, underlineH, ink);

  const bool showTomorrowNote = headerIsToday && isEveningHour();
  if (showTomorrowNote) {
    int tomorrowIdx = findBucketByDaysUntil(buckets, bucketCount, 1);
    if (tomorrowIdx >= 0 && buckets[tomorrowIdx].count > 0) {
      char tomorrowBuf[32];
      snprintf(tomorrowBuf, sizeof(tomorrowBuf), reminderLabel("Tomorrow: %d","I morgen: %d"), buckets[tomorrowIdx].count);
      drawCenteredSmallNoteAtY(c, tomorrowBuf, c.y + c.h - 20);
    }
  }

  const int contentTop = underlineY + underlineH + 10;
  const int contentBottom = showTomorrowNote ? (c.y + c.h - 24) : (c.y + c.h - 10);
  const int contentH = contentBottom - contentTop;
  if (contentH <= 8) return;

  const int lineStep = 21;
  const int maxLines = min(5, max(1, contentH / lineStep));
  const int visibleCount = min(bucket.count, 3);
  const int candidateCount = visibleCount;
  int selectedCount = 0;

  // Prefer the original three-column treatment, but only when every visible
  // reminder can be drawn in full. Otherwise use one fewer item and give the
  // remaining reminders more width, matching News' complete-text policy.
  for (int columns = candidateCount; columns >= 1 && selectedCount == 0; --columns) {
    bool allFit = true;
    for (int i = 0; i < columns; ++i) {
      const int itemIdx = bucket.itemIdx[i];
      if (itemIdx < 0 || itemIdx >= g_cache->count) { allFit = false; break; }

      const int secX0 = c.x + (c.w * i) / columns;
      const int secX1 = c.x + (c.w * (i + 1)) / columns;
      const int maxTextW = max(24, secX1 - secX0 - 20);

      char fullBuf[128];
      buildReminderTitleWithTime(g_cache->items[itemIdx], fullBuf, sizeof(fullBuf));
      char lines[5][128] = {{0}};
      bool complete = false;
      const int lineCount = wrapTextToLines(
        fullBuf, lines, maxLines, maxTextW, REMINDER_CONTENT_FONT, complete
      );
      if (!complete || lineCount <= 0 || lineCount * lineStep > contentH) {
        allFit = false;
        break;
      }
    }
    if (allFit) selectedCount = columns;
  }

  if (selectedCount <= 0) return;

  if (bucket.count > selectedCount) {
    char moreBuf[24];
    snprintf(moreBuf, sizeof(moreBuf), reminderLabel("+%d more","+%d til"), bucket.count - selectedCount);
    drawTopRightSmallNote(c, moreBuf, c.y + 12);
  }

  const int dividerInsetTop = showTomorrowNote ? 4 : 8;
  const int dividerInsetBottom = showTomorrowNote ? 4 : 8;
  const int dividerY = contentTop + dividerInsetTop;
  const int dividerH = max(8, contentH - dividerInsetTop - dividerInsetBottom);

  for (int i = 1; i < selectedCount; ++i) {
    const int divX = c.x + (c.w * i) / selectedCount;
    d.drawFastVLine(divX, dividerY, dividerH, ink);
  }

  for (int i = 0; i < selectedCount; ++i) {
    const int itemIdx = bucket.itemIdx[i];
    if (itemIdx < 0 || itemIdx >= g_cache->count) continue;

    const int secX0 = c.x + (c.w * i) / selectedCount;
    const int secX1 = c.x + (c.w * (i + 1)) / selectedCount;
    const int secW = secX1 - secX0;
    const int maxTextW = max(24, secW - 20);

    char fullBuf[128];
    buildReminderTitleWithTime(g_cache->items[itemIdx], fullBuf, sizeof(fullBuf));
    char lines[5][128] = {{0}};
    bool complete = false;
    const int lineCount = wrapTextToLines(
      fullBuf, lines, maxLines, maxTextW, REMINDER_CONTENT_FONT, complete
    );
    if (!complete || lineCount <= 0) continue;

    const int blockH = lineCount * lineStep;
    const int startY = contentTop + max(0, (contentH - blockH) / 2);
    for (int line = 0; line < lineCount; ++line) {
      int16_t tx1, ty1;
      uint16_t tw, th;
      measureText(lines[line], REMINDER_CONTENT_FONT, tx1, ty1, tw, th);
      const int centerY = startY + line * lineStep + lineStep / 2;
      const int baseline = centerY - (int)th / 2 - ty1;
      drawLeft(secX0 + (secW - (int)tw) / 2 - tx1,
               baseline, lines[line], REMINDER_CONTENT_FONT, ink);
    }
  }
}

// =========================================================
// MEDIUM
// =========================================================
static void renderMedium(const Cell& c, const ReminderBucket* buckets, int bucketCount, int primaryIdx) {
  auto& d = DisplayCore::get();
  const uint16_t ink = Theme::ink();

  if (!g_cache->ok) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Fetch failed","Kunne ikke hente"));
    return;
  }
  if (primaryIdx < 0) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Nothing upcoming","Ingenting planlagt"));
    return;
  }

  const ReminderBucket& bucket = buckets[primaryIdx];

  char headerBuf[40] = {0};

  if (bucket.daysUntil <= 0) {
    strlcpy(headerBuf, reminderLabel("Today","I dag"), sizeof(headerBuf));
  } else if (bucket.daysUntil == 1) {
    strlcpy(headerBuf, reminderLabel("Tomorrow","I morgen"), sizeof(headerBuf));
  } else {
    int firstItemIdx = bucket.itemIdx[0];
    if (firstItemIdx >= 0 && firstItemIdx < g_cache->count) {
      int y = 0, m = 0, d0 = 0;
      if (parseYMD10(g_cache->items[firstItemIdx].occurrenceDate, y, m, d0)) {
        const char* wd = FrameDisplayLocale::weekdayLatin1(remindersNorwegian(),weekdayIndexYMD(y, m, d0));

        if (bucket.daysUntil <= 7) {
          snprintf(headerBuf, sizeof(headerBuf), reminderLabel("On %s","%s"), wd);
        } else if (bucket.daysUntil <= 14) {
          snprintf(headerBuf, sizeof(headerBuf), reminderLabel("%s next week","%s neste uke"), wd);
        } else {
          safeCopy(headerBuf, sizeof(headerBuf), g_cache->items[firstItemIdx].displayDate);
        }
      } else {
        if (bucket.daysUntil <= 14) strlcpy(headerBuf, reminderLabel("Upcoming","Kommende"), sizeof(headerBuf));
        else safeCopy(headerBuf, sizeof(headerBuf), g_cache->items[firstItemIdx].displayDate);
      }
    } else {
      strlcpy(headerBuf, reminderLabel("Upcoming","Kommende"), sizeof(headerBuf));
    }
  }

  const bool headerIsToday = (bucket.daysUntil <= 0);
  const bool headerIsTomorrow = (bucket.daysUntil == 1);
  const bool isTodayOrTomorrow = headerIsToday || headerIsTomorrow;

  const int topPad = 26;
  const int titleUnderlineGap = 1;
  const int titleUnderlineH = 2;
  const int bottomPad = 35;

  int16_t hx1, hy1; uint16_t hw, hh;
  measureText(headerBuf, FONT_B12, hx1, hy1, hw, hh);

  int titleBaseline = c.y + topPad - hy1;

  d.setFont(FONT_B12);
  d.setTextColor(ink);
  d.setCursor(c.x + c.w / 2 - (int)hw / 2 - hx1, titleBaseline);
  d.print(headerBuf);
  d.setFont(nullptr);

  int underlineY = titleBaseline + hy1 + (int)hh + titleUnderlineGap;
  int underlineX = c.x + c.w / 2 - (int)hw / 2;
  d.fillRect(underlineX, underlineY, (int)hw, titleUnderlineH, ink);

  const int visibleCount = min(bucket.count, isTodayOrTomorrow ? 4 : 3);
  const int contentTop = underlineY + titleUnderlineH + 12;

  // Keep future-date badges directly beneath their reminders. When there is
  // a Smart Coming Up note, reserve space BELOW the badge for that note.
  // Without an outlook, preserve the original bottom badge position.
  const bool showBottomBadge = !isTodayOrTomorrow;
  char badgeBuf[32];
  int rectX = 0, rectW = 0, rectH = 0;
  int rectY = c.y + c.h;
  buildRelativeDateText(bucket.daysUntil, bucket.isOverdue, badgeBuf, sizeof(badgeBuf));
  if (showBottomBadge) {
    int16_t bx1, by1; uint16_t bw, bh;
    measureText(badgeBuf, FONT_B9, bx1, by1, bw, bh);

    const int rectPadX = 14;
    const int rectPadY = 8;
    rectW = (int)bw + rectPadX * 2;
    rectH = (int)bh + rectPadY * 2;
    if (rectW > c.w - 18) rectW = c.w - 18;

    rectX = c.x + (c.w - rectW) / 2;
    rectY = c.y + c.h - bottomPad - rectH;
  }

  // Date never gates a useful insight: Today, Tomorrow and later buckets
  // get the same measured-space check. Do not crowd any real reminder.
  bool showComingUp = c.size == CELL_MEDIUM &&
      bucket.count >= 1 && bucket.count <= visibleCount && g_cache->comingUp[0];
  char outlookLines[4][128] = {{0}};
  int outlookLineCount = 0;
  const int outlookBottom = c.y + c.h - 12;
  int outlookTop = outlookBottom;
  if (showComingUp) {
    const int maxLines = bucket.count == 1 ? 4 : bucket.count == 2 ? 3 : 2;
    const int lineStep = smartLineStep(FONT_B9);
    bool complete = false;
    outlookLineCount = wrapTextToLines(g_cache->comingUp, outlookLines,
                                       maxLines, c.w - 36, FONT_B9, complete);
    showComingUp = complete && outlookLineCount > 0 && ensureSmartReminderLayoutScratch();
    if (showComingUp) {
      outlookTop = outlookBottom - outlookLineCount * lineStep;
      const int proposedBadgeY = showBottomBadge ? outlookTop - 14 - rectH : rectY;
      const int reminderBottom = showBottomBadge ? proposedBadgeY - 14 : outlookTop - 12;
      const int reminderSpace = reminderBottom - contentTop;
      const int minReminderSpace = bucket.count == 1 ? 32 : bucket.count * 22 + 17;
      const int dotR = 3, gap = 10, sidePad = 18;
      const int reminderWidth = c.w - sidePad * 2 -
                                (bucket.count > 1 ? dotR * 2 + gap : 0);
      SmartReminderLayout& measured = g_smartLayoutScratch[1];
      showComingUp = reminderSpace >= minReminderSpace &&
          (buildSmartReminderLayout(bucket, visibleCount, reminderWidth, reminderSpace,
                                    "", REMINDER_CONTENT_FONT, false, false, measured) ||
           buildSmartReminderLayout(bucket, visibleCount, reminderWidth, reminderSpace,
                                    "", REMINDER_CONTENT_FONT, false, true, measured));
    }
  }

  if (showComingUp && showBottomBadge) {
    rectY = outlookTop - 14 - rectH;
  }

  const bool showTomorrowNote = headerIsToday && isEveningHour() && !showComingUp;

  if (showTomorrowNote) {
    int tomorrowIdx = findBucketByDaysUntil(buckets, bucketCount, 1);
    if (tomorrowIdx >= 0 && buckets[tomorrowIdx].count > 0) {
      char tomorrowBuf[36];
      snprintf(tomorrowBuf, sizeof(tomorrowBuf), reminderLabel("Tomorrow: %d","I morgen: %d"), buckets[tomorrowIdx].count);
      drawCenteredSmallNoteAtY(c, tomorrowBuf, c.y + c.h - 26);
    }
  }

  int contentBottom;
  if (showBottomBadge) {
    contentBottom = rectY - 14;
  } else if (showComingUp) {
    contentBottom = outlookTop - 12;
  } else if (showTomorrowNote) {
    contentBottom = c.y + c.h - 34;
  } else {
    contentBottom = c.y + c.h - 12;
  }

  const int contentH = contentBottom - contentTop;

  int drawnCount = 0;
  if (contentH > 10 && visibleCount > 0) {
    drawnCount = drawBucketLinesCentered(
      c, bucket, visibleCount, contentTop, contentH, REMINDER_CONTENT_FONT
    );
  }

  if (showBottomBadge) {
    int16_t bx1, by1; uint16_t bw, bh;
    measureText(badgeBuf, FONT_B9, bx1, by1, bw, bh);
    d.fillRect(rectX, rectY, rectW, rectH, GxEPD_WHITE);
    d.setTextColor(GxEPD_BLACK);
    d.setFont(FONT_B9);
    d.setCursor(rectX + (rectW - (int)bw) / 2 - bx1,
                rectY + (rectH - (int)bh) / 2 - by1);
    d.print(badgeBuf);
    d.setFont(nullptr);
  }

  if (showComingUp && drawnCount == visibleCount) {
    for (int i = 0; i < outlookLineCount; ++i) {
      drawCenteredSmallNoteAtY(c, outlookLines[i],
                               outlookTop + i * smartLineStep(FONT_B9));
    }
  }

  if (bucket.count > drawnCount) {
    char moreBuf[24];
    snprintf(moreBuf, sizeof(moreBuf), reminderLabel("+%d more","+%d til"), bucket.count - drawnCount);
    drawTopRightSmallNote(c, moreBuf, c.y + 14);
  }
}

// =========================================================
// LARGE
// =========================================================
static void renderLarge(const Cell& c, const ReminderBucket* buckets, int bucketCount, int primaryIdx) {
  if (!g_cache->ok) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Fetch failed","Kunne ikke hente"));
    return;
  }

  tm t;
  if (!getLocalTmQuick(t)) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("No time","Ingen klokke"));
    return;
  }

  int year = t.tm_year + 1900;
  int month0 = t.tm_mon;
  int dayNum = t.tm_mday;

  const int gapX = 14;

  int leftW  = (c.w - gapX) / 2;
  int rightW = c.w - gapX - leftW;

  int leftX  = c.x;
  int rightX = c.x + leftW + gapX;

  Cell leftCell = c;
  leftCell.x = leftX;
  leftCell.y = c.y;
  leftCell.w = leftW;
  leftCell.h = c.h;

  renderMedium(leftCell, buckets, bucketCount, primaryIdx);

  const int pad = 26;
  int availX = rightX + pad;
  int availY = c.y + pad;
  int availW = rightW - pad * 2;
  int availH = c.h - pad * 2;

  tm first = {};
  first.tm_year = year - 1900;
  first.tm_mon  = month0;
  first.tm_mday = 1;
  first.tm_hour = 12;
  mktime(&first);

  int firstWdayMonFirst = (first.tm_wday == 0) ? 6 : first.tm_wday - 1;
  int dim = daysInMonth(year, month0);

  int usedCells = firstWdayMonFirst + dim;
  int usedRows  = (usedCells + 6) / 7;
  if (usedRows < 4) usedRows = 4;
  if (usedRows > 5) usedRows = 5;

  drawReminderMonthCalendarRows(availX, availY, availW, availH,
                                year, month0,
                                year, month0, dayNum,
                                false,
                                true,
                                true,
                                usedRows);
}

// =========================================================
// XL
// =========================================================
static void renderXL(const Cell& c, const ReminderBucket* buckets, int bucketCount, int primaryIdx) {
  if (!g_cache->ok) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Fetch failed","Kunne ikke hente"));
    return;
  }

  tm t;
  if (!getLocalTmQuick(t)) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("No time","Ingen klokke"));
    return;
  }

  int year = t.tm_year + 1900;
  int month0 = t.tm_mon;
  int dayNum = t.tm_mday;

  const int gapX = 14;
  int leftW  = (c.w - gapX) / 2;
  int rightW = c.w - gapX - leftW;
  int leftX  = c.x;
  int rightX = c.x + leftW + gapX;

  const int gapY = 14;
  int topH    = (c.h - gapY) / 2;
  int bottomH = c.h - gapY - topH;
  int topY = c.y;
  int botY = c.y + topH + gapY;

  Cell topLeft = c;
  topLeft.x = leftX;
  topLeft.y = topY;
  topLeft.w = leftW;
  topLeft.h = topH;

  renderMedium(topLeft, buckets, bucketCount, primaryIdx);

  drawNextRemindersList(leftX, botY, leftW, bottomH, buckets, bucketCount, primaryIdx);

  const int padTopMonth = 26;
  const int padBottomMonth = 26;
  const int padRight = 26;

  int calX = rightX;
  int calW = rightW - padRight;

  int thisMonthY = topY + padTopMonth;
  int thisMonthH = topH - padTopMonth;

  int nextMonthY = botY;
  int nextMonthH = bottomH - padBottomMonth;

  int nextYear = year;
  int nextMonth0 = month0 + 1;
  if (nextMonth0 >= 12) {
    nextMonth0 = 0;
    nextYear = year + 1;
  }

  drawReminderMonthCalendarRows(calX, thisMonthY - 9, calW, thisMonthH + 8,
                                year, month0,
                                year, month0, dayNum,
                                true,
                                true,
                                true,
                                6);

  drawReminderMonthCalendarRows(calX, nextMonthY, calW, nextMonthH,
                                nextYear, nextMonth0,
                                year, month0, dayNum,
                                true,
                                true,
                                false,
                                6);
}

// =========================================================
// Public API
// =========================================================
// Adaptive physical composition mirrors app/lib/remindersResponsive.mjs. All
// regions are derived from the resolved pixel cell; no heap-backed containers
// or temporary String values are used by this renderer.
enum AdaptiveReminderFamily { REM_VERTICAL_LIST, REM_SHALLOW_HORIZONTAL, REM_SPLIT_SECTIONS };

struct AdaptiveReminderComposition {
  AdaptiveReminderFamily family = REM_VERTICAL_LIST;
  bool showHeading = false;
  bool showTomorrow = false;
  int todayItems = 0, tomorrowItems = 0;
  int todayOverflow = 0, tomorrowOverflow = 0;
  int splitPercent = 50;
  bool denseFont = false;
  int readabilityScore = 0;
};

struct ReminderRect {
  int x, y, w, h;

  ReminderRect() : x(0), y(0), w(0), h(0) {}
  ReminderRect(int xValue, int yValue, int width, int height)
    : x(xValue), y(yValue), w(width), h(height) {}
};

struct AdaptiveReminderDensity {
  const GFXfont* font;
  int rowH;
  int rowGap;
  int timeW;
};

// Reminder body text has one physical size: regular 9pt, matching News.
// Reserve up to four complete 9pt lines (21px advance) for a reminder;
// if that prevents the next item from fitting, the next item stays hidden.
static AdaptiveReminderDensity adaptiveReminderDensity(int availablePixels, int requiredRows) {
  (void)availablePixels;
  (void)requiredRows;
  return {FONT_B9, 88, 5, 48};
}

static bool adaptiveTitleFits(const ReminderItem& item, int width) {
  if (width < 24) return false;
  char lines[4][128] = {{0}};
  bool complete = false;
  const int lineCount = wrapTextToLines(
    item.title, lines, 4, width, FONT_B9, complete
  );
  return complete && lineCount > 0;
}

static bool adaptivePrefixFits(const ReminderBucket* bucket, int count, int width) {
  if (!bucket || count <= 0) return count <= 0;
  for (int i = 0; i < count; ++i) {
    const int itemIdx = bucket->itemIdx[i];
    if (itemIdx < 0 || itemIdx >= g_cache->count) return false;
    if (!adaptiveTitleFits(g_cache->items[itemIdx], width)) return false;
  }
  return true;
}

static int adaptiveUsefulTitleScore(const ReminderItem& item, int width, bool dense) {
  (void)dense;
  return adaptiveTitleFits(item, width) ? 100 : 0;
}

static AdaptiveReminderComposition adaptiveComposition(const Cell& c, const ReminderBucket* today,
                                                        const ReminderBucket* tomorrow) {
  AdaptiveReminderComposition out;
  const int todayCount = today ? today->count : 0, tomorrowCount = tomorrow ? tomorrow->count : 0;
  const FrameLayout::Rect bounds = {c.x, c.y, c.w, c.h};
  const int pad = FrameLayout::clampMeasurement((int)lroundf(min(c.w, c.h) * .08f), 9, 18);
  const FrameLayout::Rect usable = FrameLayout::inset(bounds, pad, pad);
  const float ratio = c.h > 0 ? (float)c.w / (float)c.h : 1.0f;
  const bool landscape = ratio > 1.12f;
  const bool shallow = landscape && usable.height < 126;
  const bool split = !shallow && landscape && usable.width >= 464 && usable.height >= 164;
  out.family = shallow ? REM_SHALLOW_HORIZONTAL : split ? REM_SPLIT_SECTIONS : REM_VERTICAL_LIST;
  out.showHeading = !shallow && usable.height >= 104;

  const int totalCount = todayCount + tomorrowCount;
  const int headingH = out.showHeading ? 30 : 0;
  const int footerH = 24, rowH = 88, rowGap = 5, sectionGap = 10;
  if (shallow) {
    const int initial = FrameLayout::rowCapacity(usable.width, 142, 12);
    const bool canFitFooter = usable.width >= 142 + 12 + 42;
    const int contentWidth = usable.width - (totalCount > initial && canFitFooter ? 66 : 0);
    const int capacity = FrameLayout::rowCapacity(contentWidth, 142, 12);
    out.showTomorrow = todayCount == 0 && tomorrowCount > 0;
    const ReminderBucket* source = todayCount > 0 ? today : tomorrow;
    const int sourceCount = todayCount > 0 ? todayCount : tomorrowCount;
    int chosen = min(sourceCount, capacity);
    while (chosen > 0) {
      const int itemW = max(1, contentWidth / chosen - (chosen > 1 ? 12 : 0));
      const int titleW = max(1, itemW - 48 - 11);
      if (adaptivePrefixFits(source, chosen, titleW)) break;
      --chosen;
    }
    out.todayItems = todayCount > 0 ? chosen : 0;
    out.tomorrowItems = out.showTomorrow ? chosen : 0;
  } else if (split) {
    out.showTomorrow = tomorrowCount > 0;
    // Evaluate both orientations and deterministic width splits using the real
    // titles. Body typography is fixed at B9; only complete wrapped items count.
    int bestMinimum = -1, bestAverage = -1, bestToday = -1, bestCount = -1;
    const int splitPercents[] = {35, 40, 45, 50, 55, 60, 65};
    const int dense = 1;
    for (int vertical = 0; vertical <= 1; vertical++) {
      const AdaptiveReminderDensity density = {FONT_B9,88,5,48};
      const int ratioCount = vertical ? 1 : 7;
      for (int ratioIndex = 0; ratioIndex < ratioCount; ratioIndex++) {
        const int ratioPercent = vertical ? 100 : splitPercents[ratioIndex];
        for (int ti = todayCount; ti >= min(1, todayCount); ti--) for (int mi = tomorrowCount; mi >= min(1, tomorrowCount); mi--) {
          const int sections = (ti ? 1 : 0) + (mi ? 1 : 0), overflow = totalCount - ti - mi;
          const int footer = overflow ? footerH : 0;
          int todayTitleW, tomorrowTitleW, rowsSpace;
          if (!vertical) {
            const int contentW = usable.width - (sections == 2 ? 18 : 0);
            const int todayW = (contentW * ratioPercent + 50) / 100;
            todayTitleW = todayW - density.timeW - 11;
            tomorrowTitleW = contentW - todayW - density.timeW - 11;
            rowsSpace = usable.height - headingH - footer;
            if (max(ti, mi) * (density.rowH + density.rowGap) - density.rowGap > rowsSpace) continue;
          } else {
            todayTitleW = tomorrowTitleW = usable.width - density.timeW - 11;
            rowsSpace = usable.height - sections * headingH - (sections > 1 ? 10 : 0) - footer;
            if ((ti + mi) * (density.rowH + density.rowGap) - sections * density.rowGap > rowsSpace) continue;
          }
          int minimum = 101, readable = 0; bool useful = true;
          for (int i = 0; i < ti; i++) { const int s = adaptiveUsefulTitleScore(g_cache->items[today->itemIdx[i]], todayTitleW, dense); useful &= s > 0; minimum=min(minimum,s); readable += s; }
          for (int i = 0; i < mi; i++) { const int s = adaptiveUsefulTitleScore(g_cache->items[tomorrow->itemIdx[i]], tomorrowTitleW, dense); useful &= s > 0; minimum=min(minimum,s); readable += s; }
          if (!useful) continue;
          const int count = ti + mi, average = readable / max(1,count);
          const bool better = count > bestCount || (count == bestCount &&
            (minimum > bestMinimum || (minimum == bestMinimum &&
            (average > bestAverage || (average == bestAverage && ti > bestToday)))));
          if (better) { bestMinimum=minimum;bestAverage=average;bestToday=ti;bestCount=count;
            out.family=vertical?REM_VERTICAL_LIST:REM_SPLIT_SECTIONS;out.splitPercent=ratioPercent;out.denseFont=dense;
            out.todayItems=ti;out.tomorrowItems=mi;out.readabilityScore=readable; }
        }
      }
    }
    if (bestCount < 0) {
      // Extremely long text may fail every candidate. Try the widest vertical
      // fallback, but only when the earliest item itself wraps completely.
      const AdaptiveReminderDensity density = {FONT_B9,88,5,48};
      const int sections = (todayCount && tomorrowCount) ? 2 : 1;
      const int rowsSpace = usable.height - sections * headingH - (sections > 1 ? 10 : 0) - footerH;
      const bool twoSections = sections == 2 && 2 * density.rowH <= rowsSpace;
      const int titleW = max(1, usable.width - density.timeW - 11);
      out.family=REM_VERTICAL_LIST;out.denseFont=true;out.splitPercent=100;
      out.todayItems=(todayCount && adaptivePrefixFits(today, 1, titleW)) ? 1 : 0;
      out.tomorrowItems=(tomorrowCount && (!todayCount || twoSections) &&
                         adaptivePrefixFits(tomorrow, 1, titleW)) ? 1 : 0;
    }
  } else {
    out.showTomorrow = tomorrowCount > 0;
    int sectionCount = (todayCount > 0 ? 1 : 0) + (out.showTomorrow ? 1 : 0);
    int chrome = sectionCount * headingH + (sectionCount > 1 ? sectionGap : 0);
    int initial = FrameLayout::rowCapacity(usable.height - chrome, rowH, rowGap);
    int footerReserve = totalCount > initial ? footerH + 6 : 0;
    int capacity = FrameLayout::rowCapacity(usable.height - chrome - footerReserve, rowH, rowGap);

    // If two complete sections cannot meet their quality floors, Today retains
    // priority. Otherwise spend pixel-derived rows in Today-first rounds so
    // neither useful section is starved.
    if (todayCount > 0 && out.showTomorrow && capacity < 2) {
      out.showTomorrow = false;
      sectionCount = 1;
      chrome = headingH;
      initial = FrameLayout::rowCapacity(usable.height - chrome, rowH, rowGap);
      footerReserve = totalCount > initial ? footerH + 6 : 0;
      capacity = FrameLayout::rowCapacity(usable.height - chrome - footerReserve, rowH, rowGap);
    }
    int remaining = capacity;
    while (remaining > 0) {
      bool spent = false;
      if (out.todayItems < todayCount && remaining > 0) {
        out.todayItems++; remaining--; spent = true;
      }
      if (out.showTomorrow && out.tomorrowItems < tomorrowCount && remaining > 0) {
        out.tomorrowItems++; remaining--; spent = true;
      }
      if (!spent) break;
    }

    const int titleW = max(1, usable.width - 48 - 11);
    while (out.todayItems > 0 && !adaptivePrefixFits(today, out.todayItems, titleW)) --out.todayItems;
    while (out.tomorrowItems > 0 && !adaptivePrefixFits(tomorrow, out.tomorrowItems, titleW)) --out.tomorrowItems;
  }
  out.todayOverflow = max(0, todayCount - out.todayItems);
  out.tomorrowOverflow = max(0, tomorrowCount - out.tomorrowItems);
  return out;
}

static void drawAdaptiveLabel(const ReminderRect& rect, const char* label, const GFXfont* font) {
  if (rect.w <= 0 || rect.h <= 0 || !label || !label[0]) return;
  int16_t x1, y1; uint16_t tw, th; measureText(label, font, x1, y1, tw, th);
  const int baseline = rect.y + max(0, (rect.h - (int)th) / 2) - y1;
  drawLeft(rect.x, baseline, label, font, Theme::ink());
}

static void drawAdaptiveItem(const ReminderItem& item, const ReminderRect& row, bool stacked,
                             const AdaptiveReminderDensity& density) {
  (void)stacked;
  if (row.w < 1 || row.h < 1) return;
  const int inset = 2, x = row.x + inset, y = row.y + inset;
  const int w = max(1, row.w - inset * 2), h = max(1, row.h - inset * 2);
  const int timeW = min(density.timeW, w);
  const int gap = 7;
  const ReminderRect timeRect = {x, y, timeW, h};
  const ReminderRect titleRect = {
    x + timeW + gap, y,
    max(1, w - timeW - gap), h
  };

  if (item.time[0]) drawAdaptiveLabel(timeRect, item.time, FONT_B9);

  const int lineStep = 21;
  const int maxLines = min(5, max(1, titleRect.h / lineStep));
  char lines[5][128] = {{0}};
  bool complete = false;
  const int lineCount = wrapTextToLines(
    item.title, lines, maxLines, titleRect.w, FONT_B9, complete
  );
  if (!complete || lineCount <= 0) return;

  const int blockH = lineCount * lineStep;
  const int startY = titleRect.y + max(0, (titleRect.h - blockH) / 2);
  for (int line = 0; line < lineCount; ++line) {
    int16_t x1, y1; uint16_t tw, th;
    measureText(lines[line], FONT_B9, x1, y1, tw, th);
    const int centerY = startY + line * lineStep + lineStep / 2;
    const int baseline = centerY - (int)th / 2 - y1;
    drawLeft(titleRect.x - x1, baseline, lines[line], FONT_B9, Theme::ink());
  }
}

static void drawAdaptiveOverflow(const ReminderRect& rect, int count) {
  if (count <= 0 || rect.w <= 0 || rect.h <= 0) return;
  char text[20]; snprintf(text, sizeof(text), reminderLabel("+%d more","+%d til"), count);
  drawAdaptiveLabel(rect, text, FONT_B9);
}

static void drawAdaptiveSection(const ReminderBucket* bucket, int visible, int overflow,
                                const ReminderRect& rect, bool heading, bool stacked,
                                const char* headingText, bool sectionFooter,
                                const AdaptiveReminderDensity* selectedDensity = nullptr) {
  if (!bucket || visible <= 0 || rect.w <= 0 || rect.h <= 0) return;
  const int headingH = heading ? 30 : 0;
  const int footerH = sectionFooter && overflow ? 24 : 0;
  if (heading) {
    drawAdaptiveLabel({rect.x, rect.y, rect.w, headingH}, headingText, FONT_B12);
    int16_t x1, y1; uint16_t tw, th; measureText(headingText, FONT_B12, x1, y1, tw, th);
    const int lineW = min(rect.w, (int)tw);
    DisplayCore::get().fillRect(rect.x + (rect.w - lineW) / 2, rect.y + 22,
                                lineW, 2, Theme::ink());
  }
  const int available = max(1, rect.h - headingH - footerH);
  const AdaptiveReminderDensity density = selectedDensity
    ? *selectedDensity : adaptiveReminderDensity(available, visible);
  const int rowGap = density.rowGap;
  const int rowH = min(density.rowH,
    max(1, (available - max(0, visible - 1) * rowGap) / visible));
  for (int i = 0; i < visible; i++) {
    const int y0 = rect.y + headingH + i * (rowH + rowGap);
    const int itemIdx = bucket->itemIdx[i];
    if (itemIdx >= 0 && itemIdx < g_cache->count)
      drawAdaptiveItem(g_cache->items[itemIdx], {rect.x, y0, rect.w, rowH}, stacked, density);
  }
  if (footerH) drawAdaptiveOverflow({rect.x, rect.y + rect.h - footerH, rect.w, footerH}, overflow);
}

static void buildAdaptiveFallbackHeading(const ReminderBucket& bucket, char* out, size_t outSize) {
  if (!out || outSize == 0) return;
  out[0] = '\0';
  if (bucket.isOverdue || bucket.daysUntil < 0) {
    buildRelativeDateText(bucket.daysUntil, true, out, outSize);
    return;
  }
  const int firstItemIdx = bucket.count > 0 ? bucket.itemIdx[0] : -1;
  if (firstItemIdx >= 0 && firstItemIdx < g_cache->count) {
    const ReminderItem& item = g_cache->items[firstItemIdx];
    int y = 0, m = 0, day = 0;
    if (parseYMD10(item.occurrenceDate, y, m, day)) {
      const char* weekday = FrameDisplayLocale::weekdayLatin1(remindersNorwegian(),weekdayIndexYMD(y, m, day));
      if (bucket.daysUntil <= 7) snprintf(out, outSize, reminderLabel("On %s","%s"), weekday);
      else if (bucket.daysUntil <= 14) snprintf(out, outSize, reminderLabel("%s next week","%s neste uke"), weekday);
      else if (item.displayDate[0]) safeCopy(out, outSize, item.displayDate);
    } else if (item.displayDate[0]) {
      safeCopy(out, outSize, item.displayDate);
    }
  }
  if (!out[0]) buildRelativeDateText(bucket.daysUntil, false, out, outSize);
  if (!out[0]) safeCopy(out, outSize, reminderLabel("Upcoming","Kommende"));
}

static void renderAdaptiveFallbackBucket(const Cell& c, const ReminderBucket& bucket) {
  const int pad = max(9, min(18, (int)lroundf(min(c.w, c.h) * .08f)));
  ReminderRect inner = {c.x + pad, c.y + pad, max(1, c.w - pad * 2), max(1, c.h - pad * 2)};
  const bool shallow = c.h <= 150 && c.w > c.h;
  const int capacity = shallow
    ? FrameLayout::rowCapacity(inner.w, 142, 12)
    : FrameLayout::rowCapacity(inner.h - min(30, max(20, inner.h / 4)), 88, 5);
  int visible = min(bucket.count, capacity);
  const int fallbackTitleW = max(1, inner.w - 48 - 11);
  while (visible > 0 && !adaptivePrefixFits(&bucket, visible, fallbackTitleW)) --visible;
  const int overflow = max(0, bucket.count - visible);
  const int headingH = min(30, max(20, inner.h / 4));
  char heading[40]; buildAdaptiveFallbackHeading(bucket, heading, sizeof(heading));
  drawAdaptiveLabel({inner.x, inner.y, inner.w, headingH}, heading, FONT_B12);
  const int footerH = overflow ? 22 : 0;
  ReminderRect content = {inner.x, inner.y + headingH, inner.w,
                          max(1, inner.h - headingH - footerH - (footerH ? 4 : 0))};
  if (shallow) {
    const int gap = visible > 1 ? 12 : 0;
    const AdaptiveReminderDensity density = adaptiveReminderDensity(content.h, 1);
    for (int i = 0; i < visible; i++) {
      const int x0 = content.x + (content.w * i) / visible + (i ? gap / 2 : 0);
      const int x1 = content.x + (content.w * (i + 1)) / visible - (i + 1 < visible ? gap / 2 : 0);
      const int itemIdx = bucket.itemIdx[i];
      if (itemIdx >= 0 && itemIdx < g_cache->count)
        drawAdaptiveItem(g_cache->items[itemIdx], {x0, content.y, x1 - x0, content.h}, false, density);
    }
  } else {
    drawAdaptiveSection(&bucket, visible, 0, content, false, false, heading, false);
  }
  drawAdaptiveOverflow({inner.x, inner.y + inner.h - footerH, inner.w, footerH}, overflow);
}

static void renderAdaptiveReminders(const Cell& c, const ReminderBucket* buckets, int bucketCount) {
  if (!g_cache->ok) { drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Fetch failed","Kunne ikke hente")); return; }
  if (bucketCount == 0) { drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Nothing upcoming","Ingenting planlagt")); return; }
  const int todayIdx = findBucketByDaysUntil(buckets, bucketCount, 0);
  const int tomorrowIdx = findBucketByDaysUntil(buckets, bucketCount, 1);
  const int todayCount = todayIdx >= 0 ? buckets[todayIdx].count : 0;
  const int tomorrowCount = tomorrowIdx >= 0 ? buckets[tomorrowIdx].count : 0;
  if (todayCount + tomorrowCount == 0) {
    const int primaryIdx = findPrimaryBucketIndex(buckets, bucketCount);
    if (primaryIdx >= 0) renderAdaptiveFallbackBucket(c, buckets[primaryIdx]);
    return;
  }
  const ReminderBucket* today = todayIdx >= 0 ? &buckets[todayIdx] : nullptr;
  const ReminderBucket* tomorrow = tomorrowIdx >= 0 ? &buckets[tomorrowIdx] : nullptr;
  const AdaptiveReminderComposition comp = adaptiveComposition(c, today, tomorrow);
  const int pad = max(9, min(18, (int)lroundf(min(c.w, c.h) * .08f)));
  ReminderRect inner = {c.x + pad, c.y + pad, max(1, c.w - pad * 2), max(1, c.h - pad * 2)};
  if (comp.todayItems + comp.tomorrowItems <= 0) {
    drawAdaptiveOverflow(inner, todayCount + tomorrowCount);
    return;
  }
  if (comp.family == REM_SPLIT_SECTIONS) {
    const bool hasToday = comp.todayItems > 0, hasTomorrow = comp.tomorrowItems > 0;
    const int gap = hasToday && hasTomorrow ? 18 : 0;
    const int todayWidth = !hasToday ? 0 : !hasTomorrow ? inner.w :
      ((inner.w - gap) * comp.splitPercent + 50) / 100;
    ReminderRect left = {inner.x, inner.y, todayWidth, inner.h};
    ReminderRect right = {inner.x + todayWidth + gap, inner.y, max(0, inner.w - todayWidth - gap), inner.h};
    const AdaptiveReminderDensity selected = {FONT_B9,88,5,48};
    drawAdaptiveSection(today, comp.todayItems, comp.todayOverflow, left, comp.showHeading, false, reminderLabel("Today","I dag"), true, &selected);
    drawAdaptiveSection(tomorrow, comp.tomorrowItems, comp.tomorrowOverflow, right, comp.showHeading, false, reminderLabel("Tomorrow","I morgen"), true, &selected);
    return;
  }
  const int overflow = comp.todayOverflow + comp.tomorrowOverflow;
  if (comp.family == REM_SHALLOW_HORIZONTAL) {
    const bool footerFits = inner.w >= 142 + 12 + 42;
    const int footerW = overflow && footerFits ? min(58, max(42, (inner.w * 13) / 100)) : 0;
    const int contentW = max(1, inner.w - footerW - (footerW ? 8 : 0));
    const int count = max(1, comp.todayItems + comp.tomorrowItems), gap = count > 1 ? 12 : 0;
    const AdaptiveReminderDensity density = adaptiveReminderDensity(inner.h, 1);
    int drawn = 0;
    for (int i = 0; i < comp.todayItems; i++, drawn++) {
      int x0 = inner.x + (contentW * drawn) / count + (drawn ? gap / 2 : 0);
      int x1 = inner.x + (contentW * (drawn + 1)) / count - (drawn + 1 < count ? gap / 2 : 0);
      drawAdaptiveItem(g_cache->items[today->itemIdx[i]], {x0, inner.y, x1 - x0, inner.h}, false, density);
    }
    for (int i = 0; i < comp.tomorrowItems; i++, drawn++) {
      int x0 = inner.x + (contentW * drawn) / count + (drawn ? gap / 2 : 0);
      int x1 = inner.x + (contentW * (drawn + 1)) / count - (drawn + 1 < count ? gap / 2 : 0);
      drawAdaptiveItem(g_cache->items[tomorrow->itemIdx[i]], {x0, inner.y, x1 - x0, inner.h}, false, density);
    }
    drawAdaptiveOverflow({inner.x + inner.w - footerW, inner.y, footerW, inner.h}, overflow); return;
  }
  const int footerH = overflow ? 22 : 0, contentH = max(1, inner.h - footerH - (footerH ? 6 : 0));
  const int headingH = comp.showHeading ? 30 : 0;
  const int sectionCount = (comp.todayItems ? 1 : 0) + (comp.tomorrowItems ? 1 : 0);
  const int sectionGap = sectionCount > 1 ? 10 : 0;
  const int totalRows = comp.todayItems + comp.tomorrowItems;
  const int rowsAvailable = max(1, contentH - sectionCount * headingH - sectionGap);
  const AdaptiveReminderDensity density = {FONT_B9,88,5,48};
  const int sharedRowH = min(density.rowH,
    max(1, (rowsAvailable - max(0, totalRows - sectionCount) * density.rowGap) / totalRows));
  const int todayH = comp.todayItems
    ? headingH + comp.todayItems * sharedRowH + max(0, comp.todayItems - 1) * density.rowGap : 0;
  const int tomorrowH = comp.tomorrowItems
    ? headingH + comp.tomorrowItems * sharedRowH + max(0, comp.tomorrowItems - 1) * density.rowGap : 0;
  const bool stacked = false;
  drawAdaptiveSection(today, comp.todayItems, 0, {inner.x, inner.y, inner.w, todayH}, comp.showHeading, stacked, reminderLabel("Today","I dag"), false, &density);
  drawAdaptiveSection(tomorrow, comp.tomorrowItems, 0, {inner.x, inner.y + todayH + sectionGap, inner.w, tomorrowH}, comp.showHeading, stacked, reminderLabel("Tomorrow","I morgen"), false, &density);
  drawAdaptiveOverflow({inner.x, inner.y + inner.h - footerH, inner.w, footerH}, overflow);
}

void setConfig(const FrameConfig* cfg) {
  g_cfg = cfg;
  resetWeekPlan();
  g_batch = String();
  g_batchAttempted = false;
  g_loadedSlot = -2;
  clearCache();
}

uint8_t profileForCell(const Cell& c) {
  if (isFullReminderWeekCell(c)) return PROFILE_SPACIOUS | PROFILE_WEEK;
  if (c.h <= 120 || c.w < 250) return PROFILE_COMPACT;
  if (c.w >= 600 && c.h >= 360) return PROFILE_SPACIOUS;
  return PROFILE_STANDARD;
}

void setRequiredProfiles(uint8_t mask) {
  g_requiredProfiles = mask ? mask : PROFILE_STANDARD;
}

static void applyProfileTitles(const Cell& c) {
  const uint8_t profile = profileForCell(c) & ~PROFILE_WEEK;
  for (int i = 0; i < g_cache->count; ++i) {
    const char* selected = profile == PROFILE_COMPACT ? g_cache->items[i].compactTitle
      : profile == PROFILE_SPACIOUS ? g_cache->items[i].spaciousTitle : g_cache->items[i].standardTitle;
    safeCopy(g_cache->items[i].title, sizeof(g_cache->items[i].title), selected);
  }
}

// Thin rules and the same neutral four-point marker as News. Theme ink
// keeps the exact geometry in light and dark without grayscale dependence.
static void drawEditorialReminderRule(int x,int y,int w,int h) {
  if(w>0 && h>0)DisplayCore::get().fillRect(x,y,w,h,Theme::ink());
}

static void drawEditorialReminderMarker(int cx,int cy) {
  auto& d=DisplayCore::get();
  for(int dy=-3;dy<=3;++dy) {
    const int dx=3-abs(dy);
    d.drawPixel(cx-dx,cy+dy,Theme::ink());
    d.drawPixel(cx+dx,cy+dy,Theme::ink());
  }
  d.drawPixel(cx,cy,Theme::ink());
}

// A non-interactive checkbox identifies a genuine imported task; a small
// calendar outline identifies a known calendar event, including all-day
// events. Both have the same measured 11x11 monochrome footprint.
static void drawEditorialReminderKindMarker(ReminderPresentationKind kind,int cx,int cy) {
  auto& d=DisplayCore::get();
  const uint16_t ink=Theme::ink();
  if(kind==REMINDER_KIND_TASK) {
    d.drawRect(cx-4,cy-4,9,9,ink);
  } else if(kind==REMINDER_KIND_EVENT) {
    d.drawRect(cx-5,cy-3,11,9,ink);
    d.drawFastHLine(cx-4,cy,9,ink);
    d.drawFastVLine(cx-3,cy-5,4,ink);
    d.drawFastVLine(cx+3,cy-5,4,ink);
  }
}

#include "RemindersEditorialPreview.h"

#include "RemindersWeekPlan.h"

static void resetWeekPlan() {
  delete g_weekPlan;
  g_weekPlan=nullptr;
}

static bool parseWeekPlanBody(const String& body) {
  // The API sends at most 4 x 7 rows and 92 UTF-8 bytes per title. The
  // transient JSON allocation and the compact decoded cache remain bounded.
  static const size_t WEEK_PLAN_MAX_BODY_BYTES = 10000;
  static const size_t WEEK_PLAN_JSON_CAPACITY = 8192;
  resetWeekPlan();
  if(!body.length() || body.length()>WEEK_PLAN_MAX_BODY_BYTES ||
     ESP.getFreeHeap()<WEEK_PLAN_JSON_CAPACITY+sizeof(ReminderWeekPlan)+5000U) return false;
  DynamicJsonDocument doc(WEEK_PLAN_JSON_CAPACITY);
  if(!doc.capacity())return false;
  const DeserializationError err=deserializeJson(doc,body);
  if(err || doc.overflowed())return false;
  JsonArray days=doc["week_plan"]["days"].as<JsonArray>();
  if(days.isNull() || days.size()!=WEEK_DAY_COUNT)return false;
  g_weekPlan=new (std::nothrow) ReminderWeekPlan{};
  if(!g_weekPlan)return false;
  for(int i=0;i<WEEK_DAY_COUNT;++i) {
    JsonObject day=days[i].as<JsonObject>();
    auto& target=g_weekPlan->days[i];
    const char* date=day["date"] | "";
    int y=0,m=0,d=0;
    JsonArray items=day["items"].as<JsonArray>();
    const int total=day["total"] | -1;
    if(strlen(date)!=10 || !parseYMD10(date,y,m,d) || m<1 || m>12 || d<1 || d>31 ||
       items.isNull() || items.size()>WEEK_ITEMS_PER_DAY || total<0 || total<(int)items.size()) {
      resetWeekPlan();return false;
    }
    safeCopy(target.date,sizeof(target.date),date);
    target.total=total;
    for(JsonObject item:items) {
      auto& entry=target.items[target.count++];
      utf8ToLatin1(entry.title,sizeof(entry.title),item["title"] | "");
      extractTimeHHMM(item["time"] | "",entry.time,sizeof(entry.time));
      if(item["kind"].is<int>())entry.kind=decodeReminderKind(item["kind"].as<int>());
    }
  }
  return true;
}

void preload() {
  ensureLoaded();
}

void finishRender() {
  // Keep the response and the separate week cache only for the synchronous
  // dashboard transaction. Other layouts never allocate the week cache.
  g_batch = String();
  resetWeekPlan();
}

void render(const Cell& c, const String& moduleName) {
  (void)moduleName;

  Serial.println("REM render start");
  logMemoryStats("render_start");
  if (!ensureLoaded(c.slot)) {
    drawEmptyState(c, reminderLabel("No reminders","Ingen p\xE5minnelser"), reminderLabel("Unavailable","Utilgjengelig"));
    Serial.println("REM render complete");
    return;
  }
  if (isFullReminderWeekCell(c) && g_weekPlan && renderReminderWeekPlan(c,*g_weekPlan)) {
    Serial.println("REM week render complete");
    return;
  }
  applyProfileTitles(c);

  ReminderBucket buckets[MAX_BUCKETS];
  int bucketCount = buildBuckets(buckets, MAX_BUCKETS);
  int primaryIdx = findPrimaryBucketIndex(buckets, bucketCount);
  logMemoryStats("after_buckets");

  // Approved R3.3 Reminders typography and measured adaptive compositions.
  // Source order, dates, Skip, time profiles and legacy fallback are unchanged.
#if REMIND_REMINDERS_EDITORIAL_PREVIEW_ENABLED
  if (renderEditorialRemindersPreview(c, buckets, bucketCount)) {
    Serial.println("REM editorial render complete");
    return;
  }
#endif

  if (c.size == CELL_ADAPTIVE) {
    renderAdaptiveReminders(c, buckets, bucketCount);
    Serial.println("REM render complete");
    return;
  }

  if (c.size == CELL_SMALL) {
    renderSmall(c, buckets, bucketCount, primaryIdx);
    Serial.println("REM render complete");
    return;
  }

  if (c.size == CELL_MEDIUM) {
    renderMedium(c, buckets, bucketCount, primaryIdx);
    Serial.println("REM render complete");
    return;
  }

  if (c.size == CELL_LARGE) {
    renderLarge(c, buckets, bucketCount, primaryIdx);
    Serial.println("REM render complete");
    return;
  }

  if (c.size == CELL_XL) {
    renderXL(c, buckets, bucketCount, primaryIdx);
    Serial.println("REM render complete");
    return;
  }

  renderMedium(c, buckets, bucketCount, primaryIdx);
  Serial.println("REM render complete");
}

} // namespace ModuleReminders
