#include "FrameText.h"
#include "FrameDisplayLocale.h"
#include "ModuleDate.h"
#include "DisplayCore.h"
#include "Theme.h"

// Date Design vNext production lock.
// Physically approved on the V4 800x480 e-paper panel on 2026-11-06
// across all 16 4x4 geometries in both Light and Dark themes.
// Historical PREVIEW macro names are retained to minimize code churn, but
// the approved editorial renderer is now the standard Date renderer.
#ifndef REMIND_DATE_ROLE_PREVIEW_ENABLED
#define REMIND_DATE_ROLE_PREVIEW_ENABLED 1
#endif
#ifndef REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
#define REMIND_DATE_EDITORIAL_PREVIEW_ENABLED 1
#endif
#ifndef REMIND_DATE_COMPACT_PREVIEW_ENABLED
#define REMIND_DATE_COMPACT_PREVIEW_ENABLED 1
#endif
#if REMIND_DATE_COMPACT_PREVIEW_ENABLED && !REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
#error "Compact Date requires editorial Date"
#endif
#if REMIND_DATE_EDITORIAL_PREVIEW_ENABLED && !REMIND_DATE_ROLE_PREVIEW_ENABLED
#error "Editorial Date needs measured role/calendar preflight"
#endif
#if REMIND_DATE_ROLE_PREVIEW_ENABLED
#include "DateF2InkAdapter.h"
#include "DateContextReservations.h"
#include "DateMonthGridPlan.h"
#include "RemindEditorialFonts.h"
#endif
#if REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
#include "DateEditorialF2Adapter.h"
#include "DateEditorialDualCalendar.h"
#include "DateEditorialHolidays.h"
#include "DateEditorialBotanical.h"
#if REMIND_DATE_COMPACT_PREVIEW_ENABLED
#include "DateEditorialCompactPlan.h"
#endif
#endif
#include <time.h>

/* =========================
   Font includes (prefer NO fonts if they exist)
   ========================= */
#if __has_include("FreeSansBold24ptNO.h")
  #include "FreeSansBold24ptNO.h"
  #define FONT_B24 (&FreeSansBold24pt8b)
#else
  #include <Fonts/FreeSansBold24pt7b.h>
  #define FONT_B24 (&FreeSansBold24pt7b)
#endif

#if __has_include("FreeSansBold18ptNO.h")
  #include "FreeSansBold18ptNO.h"
  #define FONT_B18 (&FreeSansBold18pt8b)
#else
  #include <Fonts/FreeSansBold18pt7b.h>
  #define FONT_B18 (&FreeSansBold18pt7b)
#endif

#if __has_include("FreeSansBold12ptNO.h")
  #include "FreeSansBold12ptNO.h"
  #define FONT_B12 (&FreeSansBold12pt8b)
#else
  #include <Fonts/FreeSansBold12pt7b.h>
  #define FONT_B12 (&FreeSansBold12pt7b)
#endif

#if __has_include("FreeSans9ptNO.h")
  #include "FreeSans9ptNO.h"
  #define FONT_9 (&FreeSans9pt8b)
#else
  #include <Fonts/FreeSans9pt7b.h>
  #define FONT_9 (&FreeSans9pt7b)
#endif

static const FrameConfig* g_cfg = nullptr;

namespace ModuleDate {
  void setConfig(const FrameConfig* cfg) { g_cfg = cfg; }
}

/* Shared physical-frame UTF-8 safety boundary. */
static void utf8ToLatin1(const char* in, char* out, size_t outSize) {
  FrameText::normalizeUtf8ForDisplay(out, outSize, in);
}

/* ========================= */

static bool getLocalTmQuick(tm& outTm) {
  if (!getLocalTime(&outTm, 10)) return false;
  return true;
}

static bool dateNorwegian() {
  return FrameDisplayLocale::norwegian(g_cfg ? g_cfg->language : nullptr);
}
static const char* safeWday(int w) {
  return FrameDisplayLocale::weekdayUtf8(dateNorwegian(), w>=0 && w<=6?w:1);
}
static const char* safeMonth(int m) {
  return FrameDisplayLocale::month(dateNorwegian(),m);
}

static void measureText(const char* text, const GFXfont* font,
                        int16_t& x1, int16_t& y1, uint16_t& tw, uint16_t& th) {
  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextSize(1);
  d.getTextBounds(text, 0, 0, &x1, &y1, &tw, &th);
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

/* =========================
   MEDIUM (square) — premium design
   ========================= */
static void drawMediumDate(const Cell& c,
                           const char* month,
                           const char* wday,
                           int year,
                           int dayNum) {
  auto& d = DisplayCore::get();
  d.setTextSize(1);

  char yearStr[8];
  snprintf(yearStr, sizeof(yearStr), "%d", year);

  char dayStr[8];
  snprintf(dayStr, sizeof(dayStr), "%d", dayNum);

  int16_t yx1, yy1, mx1, my1, dx1, dy1, wx1, wy1;
  uint16_t yw, yh, mw, mh, dw, dh, ww, wh;

  measureText(yearStr, FONT_9,  yx1, yy1, yw, yh);
  measureText(month,   FONT_B12, mx1, my1, mw, mh);
  measureText(dayStr,  FONT_B24, dx1, dy1, dw, dh);
  measureText(wday,    FONT_B12, wx1, wy1, ww, wh);

  const int gap1 = 6;
  const int gap2 = 14;
  const int gap3 = 14;

  const int rectPadX = 18;
  const int rectPadY = 10;

  int rectW = (int)ww + rectPadX * 2;
  int rectH = (int)wh + rectPadY * 2;

  if (rectW > c.w - 16) rectW = c.w - 16;

  int totalH = (int)yh + gap1 + (int)mh + gap2 + (int)dh + gap3 + rectH;
  int top = c.y + (c.h - totalH) / 2;

  // Year
  {
    int bx = c.x + (c.w - (int)yw) / 2;
    int by = top;
    d.setTextColor(Theme::ink());
    d.setFont(FONT_9);
    d.setCursor(bx - yx1, by - yy1);
    d.print(yearStr);
  }

  // Month
  int monthTop = top + (int)yh + gap1;
  {
    int bx = c.x + (c.w - (int)mw) / 2;
    int by = monthTop;
    d.setTextColor(Theme::ink());
    d.setFont(FONT_B12);
    d.setCursor(bx - mx1, by - my1);
    d.print(month);
  }

  // Day
  int dayTop = monthTop + (int)mh + gap2;
  {
    int bx = c.x + (c.w - (int)dw) / 2;
    int by = dayTop;
    d.setTextColor(Theme::ink());
    d.setFont(FONT_B24);
    d.setCursor(bx - dx1, by - dy1);
    d.print(dayStr);
  }

  // White badge behind weekday
  int rectTop = dayTop + (int)dh + gap3;
  int rectX = c.x + (c.w - rectW) / 2;

  d.fillRect(rectX, rectTop, rectW, rectH, GxEPD_WHITE);

  {
    int bx = rectX + (rectW - (int)ww) / 2;
    int by = rectTop + (rectH - (int)wh) / 2;

    d.setTextColor(GxEPD_BLACK);
    d.setFont(FONT_B12);
    d.setCursor(bx - wx1, by - wy1);
    d.print(wday);
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

/* =========================
   Calendar helpers
   ========================= */
static int daysInMonth(int year, int month0) {
  static const int mdays[] = { 31,28,31,30,31,30,31,31,30,31,30,31 };
  int d = mdays[month0];
  if (month0 == 1) {
    bool leap = ((year % 4 == 0) && (year % 100 != 0)) || (year % 400 == 0);
    if (leap) d = 29;
  }
  return d;
}

static int ymd(int year, int month0, int day) {
  return year * 10000 + (month0 + 1) * 100 + day;
}

static int holidayYMD(const HolidayItem& h) {
  return (int)h.year * 10000 + (int)h.month * 100 + (int)h.day;
}

static bool sameDay(const HolidayItem& h, int year, int month0, int dayNum) {
  return ((int)h.year == year && (int)h.month == (month0 + 1) && (int)h.day == dayNum);
}

static bool isHolidayInMonth(int year, int month0, int dayNum) {
  if (!g_cfg) return false;
  for (int i = 0; i < (int)g_cfg->date.holidayCount; i++) {
    if (sameDay(g_cfg->date.holidays[i], year, month0, dayNum)) return true;
  }
  return false;
}

/* ISO week number (simple, stable enough for display) */
static int weekNumberISO(int year, int month0, int day) {
  tm t = {};
  t.tm_year = year - 1900;
  t.tm_mon  = month0;
  t.tm_mday = day;
  t.tm_hour = 12;
  mktime(&t);

  int wday = t.tm_wday; // Sun=0..Sat=6
  int monIndex = (wday == 0) ? 6 : (wday - 1); // Mon=0..Sun=6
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

/* =========================
   Month calendar (same as your current)
   ========================= */
static void drawMonthCalendar(int x, int y, int w, int h,
                              int year, int month0,
                              int todayYear, int todayMonth0, int todayDayNum,
                              bool showMonthTitle,
                              bool showWeekNums,
                              bool showDowHeader,
                              bool hardBounds = false,
                              bool titleWithYear = false,
                              const GFXfont* editorialTitleFont = nullptr,
                               const GFXfont* editorialDayFont = nullptr,
                               const GFXfont* editorialDowFont = nullptr) {
  auto& d = DisplayCore::get();
  d.setTextSize(1);

  const uint16_t ink = Theme::ink();

  const int cols = 7;
  const int rows = 6;

  const int titleH = showMonthTitle ? 22 : 0;
  const int titleGap = showMonthTitle ? 10 : 0;
  const int dowH = showDowHeader ? 18 : 0;

  const int padX = 12;
  const int padY = 8;

  int availW = w - 2 * padX;
  int availH = h - 2 * padY;

  if (availW < 7 * 10 || availH < (titleH + titleGap + dowH + rows * 10)) return;

  // Date-editorial uses 19px week-number ink; legacy remains 18px.
  const int weekW = showWeekNums ? (editorialTitleFont ? 27 : 26) : 0;
  const int weekPadLeft = showWeekNums ? 2 : 0;
  const int weekPadRight = showWeekNums ? 6 : 0;

  int gridAvailW = availW - weekW;
  if (gridAvailW < 7 * 9) return;

  int cellW = gridAvailW / cols;
  if (cellW < 9) cellW = 9;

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
  if (usedRows > 6) usedRows = 6;

  // ✅ Use real rows everywhere (prevents empty 6th row when not needed)
  const int drawRows = usedRows;

  int cellH = (availH - titleH - titleGap - dowH) / drawRows;
  if (cellH < 10) cellH = 10;

  int blockW = weekW + cols * cellW;
  int blockH = titleH + titleGap + dowH + drawRows * cellH;

  int blockX = x + (w - blockW) / 2;
  int blockTop = y + (h - blockH) / 2;

  int curY = blockTop;

  if (showMonthTitle) {
    const char* mname = safeMonth(month0);
    char fullTitle[48] = {};
    if(titleWithYear) {
      const int n=snprintf(fullTitle,sizeof fullTitle,"%s %d",mname,year);
      if(n<=0||n>=(int)sizeof fullTitle)return;
      mname=fullTitle;
    }
    int16_t x1, y1; uint16_t tw, th;
    // Only the separate default-OFF editorial caller supplies DM Sans.
    // Legacy title drawing stays exactly FreeSansBold12.
    const GFXfont* titleFont=editorialTitleFont ? editorialTitleFont : FONT_B12;
    measureText(mname, titleFont, x1, y1, tw, th);
    int tx = blockX + (blockW - (int)tw) / 2;
    int ty = curY + (titleH - (int)th) / 2;
    d.setTextColor(ink);
    d.setFont(titleFont);
    d.setCursor(tx - x1, ty - y1);
    d.print(mname);
    if(editorialTitleFont) {
      // Restrained 1-bit engraving in the existing 10px title gap:
      // no added height and no lost week rows or weekday headings.
      const int midX=blockX+blockW/2, ruleY=curY+titleH+titleGap/2;
      const int halfSpan=min(68,blockW/4);
      d.drawLine(midX-halfSpan,ruleY,midX-8,ruleY,ink);
      d.drawLine(midX+8,ruleY,midX+halfSpan,ruleY,ink);
      d.drawLine(midX,ruleY-3,midX+3,ruleY,ink);
      d.drawLine(midX+3,ruleY,midX,ruleY+3,ink);
      d.drawLine(midX,ruleY+3,midX-3,ruleY,ink);
      d.drawLine(midX-3,ruleY,midX,ruleY-3,ink);
    }
    curY += titleH + titleGap;
  }

  int dowX = blockX + weekW;

  if (showDowHeader) {
    const auto& DOW=FrameDisplayLocale::calendarWeekdays(dateNorwegian());
    const GFXfont* dowFont=editorialTitleFont && editorialDowFont ?
      editorialDowFont : FONT_9;
    d.setFont(dowFont);
    d.setTextColor(ink);

    for (int c = 0; c < cols; c++) {
      int cx = dowX + c * cellW;
      int cy = curY;

      int16_t x1, y1; uint16_t tw, th;
      measureText(DOW[c], dowFont, x1, y1, tw, th);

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
    int y1 = gridTop + drawRows * cellH - 2;
    d.drawLine(divX, y0, divX, y1, ink);
  }

  if (showWeekNums) {
    d.setFont(FONT_9);
    d.setTextColor(ink);

    for (int r = 0; r < drawRows; r++) {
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
      measureText(wkStr, FONT_9, x1, y1, tw, th);

      int cellY = gridTop + r * cellH;
      int cy = cellY + (cellH - (int)th) / 2;

      int colX = blockX + weekPadLeft;
      int colW = weekW - weekPadLeft - weekPadRight;

      int bx = colX + (colW - (int)tw) / 2;
      d.setCursor(bx - x1, cy - y1);
      d.print(wkStr);
    }
  }

  d.setFont(editorialTitleFont && editorialDayFont ? editorialDayFont : FONT_9);

  for (int r = 0; r < drawRows; r++) {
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
      measureText(buf, editorialTitleFont && editorialDayFont ? editorialDayFont : FONT_9,
                   x1, y1, tw, th);

      bool isToday = (year == todayYear && month0 == todayMonth0 && day == todayDayNum);
      bool isHol   = isHolidayInMonth(year, month0, day);

      if (isToday) {
        int radius = min(cellW, cellH) / 2 - 2;
        if (hardBounds && radius < 1) radius = 1;
        else if (!hardBounds && radius < 10) radius = 10;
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

      if (isHol) {
        int dotY = cellY + cellH - 3;
        d.fillCircle(centerX, dotY, 2, isToday ? GxEPD_BLACK : ink);
      }
    }
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

// Month Calendar for Large Module

static void drawMonthCalendarRows(int x, int y, int w, int h,
                                  int year, int month0,
                                  int todayYear, int todayMonth0, int todayDayNum,
                                  bool showMonthTitle,
                                  bool showWeekNums,
                                  bool showDowHeader,
                                  int forcedRows,
                                  bool showHolidayDots) {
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

  int cellH = (availH - titleH - titleGap) / rows;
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
    const auto& DOW=FrameDisplayLocale::calendarWeekdays(dateNorwegian());
    d.setFont(FONT_9);
    d.setTextColor(ink);

    for (int c = 0; c < cols; c++) {
      int cx = dowX + c * cellW;
      int cy = curY;

      int16_t x1, y1; uint16_t tw, th;
      measureText(DOW[c], FONT_9, x1, y1, tw, th);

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
    d.setFont(FONT_9);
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
      measureText(wkStr, FONT_9, x1, y1, tw, th);

      int cellY = gridTop + r * cellH;
      int cy = cellY + (cellH - (int)th) / 2;

      int colX = blockX + weekPadLeft;
      int colW = weekW - weekPadLeft - weekPadRight;

      int bx = colX + (colW - (int)tw) / 2;
      d.setCursor(bx - x1, cy - y1);
      d.print(wkStr);
    }
  }

  d.setFont(FONT_9);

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
      measureText(buf, FONT_9, x1, y1, tw, th);

      bool isToday = (year == todayYear && month0 == todayMonth0 && day == todayDayNum);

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

      if (showHolidayDots) {
        bool isHol = isHolidayInMonth(year, month0, day);
        if (isHol) {
          int dotY = cellY + cellH - 3;
          d.fillCircle(centerX, dotY, 2, isToday ? GxEPD_BLACK : ink);
        }
      }
    }
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

/* =========================
   Holiday list (bottom-left) — WITH UTF8->Latin1 conversion
   ========================= */
static void drawHolidayListCentered(int x, int y, int w, int h,
                                    int todayY, int todayM0, int todayD) {
  auto& d = DisplayCore::get();
  d.setTextSize(1);

  if (!g_cfg || g_cfg->date.holidayCount == 0) {
    drawCenteredLine(x, y, w, h, "No holidays", FONT_B12, Theme::ink());
    return;
  }

  const int todayKey = ymd(todayY, todayM0, todayD);

  struct Item { const HolidayItem* hi; int key; };
  Item picked[5];
  int count = 0;

  for (int pick = 0; pick < 5; pick++) {
    int bestIdx = -1;
    int bestKey = 99999999;

    for (int i = 0; i < (int)g_cfg->date.holidayCount; i++) {
      const HolidayItem& hi = g_cfg->date.holidays[i];
      int k = holidayYMD(hi);
      if (k < todayKey) continue;
      if (k >= bestKey) continue;

      bool already = false;
      for (int j = 0; j < count; j++) {
        if (picked[j].key == k) { already = true; break; }
      }
      if (already) continue;

      bestKey = k;
      bestIdx = i;
    }

    if (bestIdx < 0) break;
    picked[count].hi = &g_cfg->date.holidays[bestIdx];
    picked[count].key = bestKey;
    count++;
  }

  if (count == 0) {
    drawCenteredLine(x, y, w, h, "No holidays", FONT_B12, Theme::ink());
    return;
  }

  const uint16_t ink = Theme::ink();

  const int lineH = 32;
  const int padL  = 26;
  const int padB  = 26;
  const int gap   = 16;

  int blockH = count * lineH;

  // Date column width (fixed sample)
  int16_t dx1, dy1; uint16_t dtw, dth;
  measureText("00.00", FONT_9, dx1, dy1, dtw, dth);
  int dateColW = (int)dtw;

  // Available width for holiday name after date column
  int maxNameW = w - padL - dateColW - gap;
  if (maxNameW < 60) maxNameW = 60;

  // Measure widest name (NO truncation) but keep within available space
  int actualNameW = 0;
  for (int i = 0; i < count; i++) {
    char nameLatin[128];
    utf8ToLatin1(picked[i].hi->name, nameLatin, sizeof(nameLatin));

    int16_t x1, y1; uint16_t tw, th;
    measureText(nameLatin, FONT_B12, x1, y1, tw, th);

    int nw = (int)tw;
    if (nw > actualNameW) actualNameW = nw;
  }
  if (actualNameW > maxNameW) actualNameW = maxNameW;

  // Anchor bottom-left with padding
  int startX = x + padL;
  int startY = y + h - padB - blockH;

  for (int i = 0; i < count; i++) {
    const HolidayItem* hi = picked[i].hi;

    char dateStr[8];
    snprintf(dateStr, sizeof(dateStr), "%02d.%02d", (int)hi->day, (int)hi->month);

    int rowY = startY + i * lineH;
    int baselineY = rowY + lineH / 2;  // shared baseline

    // UTF-8 -> Latin1 conversion
    char nameLatin[128];
    utf8ToLatin1(hi->name, nameLatin, sizeof(nameLatin));

    // ---- DATE (9pt), fixed aligned column on the left ----
    int16_t tx1, ty1; uint16_t tw, th;
    measureText(dateStr, FONT_9, tx1, ty1, tw, th);

    int dateX = startX + (dateColW - (int)tw); // right-aligned within date column

    d.setFont(FONT_9);
    d.setTextColor(ink);
    d.setCursor(dateX - tx1, baselineY); // baseline-aligned
    d.print(dateStr);

    // ---- NAME (Bold12), starts after date column + gap ----
    int nameX = startX + dateColW + gap;

    d.setFont(FONT_B12);
    d.setTextColor(ink);
    d.setCursor(nameX, baselineY); // baseline-aligned
    d.print(nameLatin);
  }

  d.setFont(nullptr);
  d.setTextSize(1);
}

/* =========================
   XL Full Screen layout
   ========================= */
static void drawXLDate(const Cell& c,
                       const char* month,
                       const char* wday,
                       int year,
                       int month0,
                       int dayNum,
                       int todayYear, int todayMonth0, int todayDay) {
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

  int holX = leftX;
  int holY = botY;
  int holW = leftW;
  int holH = bottomH;

  const int padTopFeb = 26;
  const int padBotMar = 26;
  const int padRight  = 26;

  int calX = rightX;
  int calW = rightW - padRight;

  int febY = topY + padTopFeb;
  int febH = topH - padTopFeb;

  int marY = botY;
  int marH = bottomH - padBotMar;

  int nextYear = year;
  int nextMonth0 = month0 + 1;
  if (nextMonth0 >= 12) { nextMonth0 = 0; nextYear = year + 1; }

  drawMediumDate(topLeft, month, wday, year, dayNum);
  drawHolidayListCentered(holX, holY, holW, holH, todayYear, todayMonth0, todayDay);

  drawMonthCalendar(calX, febY - 9, calW, febH + 8,
                    year, month0,
                    todayYear, todayMonth0, todayDay,
                    true, true, true);

  drawMonthCalendar(calX, marY, calW, marH,
                    nextYear, nextMonth0,
                    todayYear, todayMonth0, todayDay,
                    true, true, false);
}

/* =========================
   LARGE layout
   ========================= */
static void drawLargeDate(const Cell& c,
                          const char* month,
                          const char* wday,
                          int year,
                          int month0,
                          int dayNum,
                          int todayYear, int todayMonth0, int todayDay) {

  const int gapX = 14;

  int leftW  = (c.w - gapX) / 2;
  int rightW = c.w - gapX - leftW;

  int leftX  = c.x;
  int rightX = c.x + leftW + gapX;

  // LEFT = medium date block
  Cell leftCell = c;
  leftCell.x = leftX;
  leftCell.y = c.y;
  leftCell.w = leftW;
  leftCell.h = c.h;

  drawMediumDate(leftCell, month, wday, year, dayNum);

  // RIGHT = calendar centered with padding
  const int pad = 26;
  int availX = rightX + pad;
  int availY = c.y + pad;
  int availW = rightW - pad * 2;
  int availH = c.h - pad * 2;

  // compute needed rows (so we don't draw an empty 6th row)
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
  if (usedRows > 5) usedRows = 5; // <-- your requirement: never show row 6 in LARGE

  drawMonthCalendarRows(availX, availY, availW, availH,
                        year, month0,
                        todayYear, todayMonth0, todayDay,
                        false,  // no title on large
                        true,
                        true,
                        usedRows,
                        false); // holiday dots OFF (only today)
}

/* ========================= */

static bool drawAdaptiveFact(const char* text, int x, int y, int w, int h,
                             const GFXfont* const* fonts, int fontCount,
                             uint16_t color = Theme::ink()) {
  if (!text || !text[0] || w <= 0 || h <= 0) return false;
  for (int i = 0; i < fontCount; ++i) {
    int16_t x1, y1; uint16_t tw, th;
    measureText(text, fonts[i], x1, y1, tw, th);
    if ((int)tw > w || (int)th > h) continue;
    auto& d = DisplayCore::get();
    d.setTextColor(color); d.setFont(fonts[i]); d.setTextSize(1);
    d.setCursor(x + (w - (int)tw) / 2 - x1, y + (h - (int)th) / 2 - y1);
    d.print(text); d.setFont(nullptr);
    return true;
  }
  return false;
}

static void uppercaseAscii(const char* input, char* output, size_t outputSize) {
  if (!output || outputSize == 0) return;
  size_t i = 0;
  for (; input && input[i] && i + 1 < outputSize; ++i) {
    const char value = input[i];
    const unsigned char byte = static_cast<unsigned char>(value);
    output[i] = (byte >= 'a' && byte <= 'z') || byte==0xE5 || byte==0xE6 || byte==0xF8
      ? static_cast<char>(byte - 32) : value;
  }
  output[i] = '\0';
}

static void drawAdaptiveWeekdayBadge(const char* weekday, int x, int y, int w, int h) {
  char uppercase[20];
  uppercaseAscii(weekday, uppercase, sizeof(uppercase));
  const GFXfont* fonts[] = {FONT_B12, FONT_9};
  for (int i = 0; i < 2; ++i) {
    int16_t x1, y1; uint16_t tw, th;
    measureText(uppercase, fonts[i], x1, y1, tw, th);
    if ((int)tw > w - 18 || (int)th > h - 8) continue;
    const int badgeW = min(w - 4, max(62, (int)tw + 18));
    const int badgeH = min(h - 4, (int)th + 10);
    if (badgeW <= 0 || badgeH <= 0) return;
    const int badgeX = x + (w - badgeW) / 2;
    const int badgeY = y + (h - badgeH) / 2;
    DisplayCore::get().fillRect(badgeX, badgeY, badgeW, badgeH, GxEPD_WHITE);
    drawAdaptiveFact(uppercase, badgeX, badgeY, badgeW, badgeH, &fonts[i], 1, GxEPD_BLACK);
    return;
  }
}

static void drawAdaptiveHolidays(int x, int y, int w, int h, int maxRows,
                                 int todayYear, int todayMonth0, int todayDay) {
  if (!g_cfg || maxRows < 1 || g_cfg->date.holidayCount == 0 || w <= 0 || h <= 0) return;
  const GFXfont* headingFonts[] = {FONT_B12, FONT_9};
  const GFXfont* rowFonts[] = {FONT_B12, FONT_9};
  drawAdaptiveFact(FrameDisplayLocale::select(dateNorwegian(),"UPCOMING HOLIDAYS","HELLIGDAGER"), x, y, w, min(22, h), headingFonts, 2);

  const int todayKey = ymd(todayYear, todayMonth0, todayDay);
  int usedKeys[2] = {0, 0};
  const int rows = min(2, maxRows);
  for (int row = 0; row < rows; ++row) {
    const HolidayItem* selected = nullptr;
    int selectedKey = 99999999;
    for (int i = 0; i < (int)g_cfg->date.holidayCount; ++i) {
      const HolidayItem& holiday = g_cfg->date.holidays[i];
      const int key = holidayYMD(holiday);
      if (key < todayKey || key >= selectedKey || key == usedKeys[0] || key == usedKeys[1]) continue;
      selected = &holiday;
      selectedKey = key;
    }
    if (!selected) break;
    usedKeys[row] = selectedKey;
    char name[128], line[144];
    utf8ToLatin1(selected->name, name, sizeof(name));
    snprintf(line, sizeof(line), "%02d.%02d  %s", (int)selected->day, (int)selected->month, name);
    const int rowY = y + 25 + row * 22;
    drawAdaptiveFact(line, x, rowY, w, min(20, y + h - rowY), rowFonts, 2);
  }
}

static int adaptiveUpcomingHolidayCount(int todayYear, int todayMonth0, int todayDay) {
  if (!g_cfg) return 0;
  const int todayKey = ymd(todayYear, todayMonth0, todayDay);
  int count = 0;
  for (int i = 0; i < (int)g_cfg->date.holidayCount && count < 2; ++i)
    if (holidayYMD(g_cfg->date.holidays[i]) >= todayKey) ++count;
  return count;
}

// Physical counterpart of app/lib/dateResponsive.mjs.  It selects a composition
// from both logical shape and measured pixel space; the twelve adaptive shapes
// share this grammar rather than owning independent render functions.
static void drawAdaptiveDate(const Cell& c, const char* month, const char* wday,
                             int year, int month0, int dayNum) {
  const bool adaptiveMicro = c.w < 150 || c.h < 88 || (c.w < 230 && c.h < 140);
  const int pad = min(18, max(adaptiveMicro ? 8 : 10, min(c.w, c.h) * 7 / 100));
  const int x = c.x + pad, y = c.y + pad;
  const int w = c.w - pad * 2, h = c.h - pad * 2;
  if (w <= 0 || h <= 0) return;

  char day[4], yearText[8];
  snprintf(day, sizeof(day), "%d", dayNum);
  snprintf(yearText, sizeof(yearText), "%d", year);
  const GFXfont* dayFonts[] = {FONT_B24, FONT_B18, FONT_B12, FONT_9};
  const GFXfont* factFonts[] = {FONT_B18, FONT_B12, FONT_9};
  const GFXfont* smallFonts[] = {FONT_B12, FONT_9};

  const bool micro = c.w < 150 || c.h < 88 || (c.w < 230 && c.h < 140);
  const bool shallow = c.colSpan > c.rowSpan && c.h < 170;
  const bool fourByThree = c.colSpan == 4 && c.rowSpan == 3;
  bool expanded = !fourByThree && ((c.w >= 700 && c.h >= 330) || (c.w >= 520 && c.h >= 400));
  bool calendarSplit = false;
  if (expanded) {
    const int featureW = c.w * 48 / 100 - 18;
    const int featureH = (c.h - 42) / 2;
    if (featureW < 154 || featureH < 92) expanded = false;
  }
  if (expanded) calendarSplit = true;
  else if (c.w >= 430 && c.h >= 210)
    calendarSplit = c.w * (fourByThree ? 62 : 48) / 100 - 18 >= 154 && c.h - 32 >= 92;
  if (!calendarSplit && c.w >= 330 && c.h >= 400)
    calendarSplit = c.w - 36 >= 154 && c.h * 44 / 100 - 18 >= 92;
  const int upcomingHolidays = adaptiveUpcomingHolidayCount(year, month0, dayNum);
  const int holidayRows = expanded ? min(upcomingHolidays, c.h >= 420 ? 2 : 1)
                                   : calendarSplit && c.h >= 300 ? min(upcomingHolidays, 1) : 0;

  int heroX = x, heroY = y, heroW = w, heroH = h;
  int calX = 0, calY = 0, calW = 0, calH = 0;
  if (calendarSplit) {
    const int gap = 18;
    if (c.w < 430 && !expanded) {
      heroH = (h * 52 / 100) - gap / 2;
      calX = x; calY = heroY + heroH + gap; calW = w; calH = h - heroH - gap;
    } else {
      heroW = w * (fourByThree ? 38 : 48) / 100;
      calX = heroX + heroW + gap; calY = y; calW = w - heroW - gap; calH = h;
    }
    if (holidayRows) heroH -= min(82, 42 + holidayRows * 22) + 12;
  }

  if (micro) {
    const int weekdayH = 30;
    const int dayH = max(1, heroH - weekdayH);
    drawAdaptiveFact(day, heroX, heroY, heroW, dayH, dayFonts, 4);
    char uppercase[20]; uppercaseAscii(wday, uppercase, sizeof(uppercase));
    drawAdaptiveFact(uppercase, heroX, heroY + dayH, heroW, weekdayH, smallFonts, 2);
  } else if (shallow && !calendarSplit) {
    int weekdayW = min(heroW * 35 / 100, 180);
    int dayW = min(heroW * 20 / 100, 88);
    int yearW = c.w >= 500 ? min(70, heroW * 17 / 100) : 0;
    drawAdaptiveWeekdayBadge(wday, heroX, heroY, weekdayW, heroH);
    drawAdaptiveFact(day, heroX + weekdayW, heroY, dayW, heroH, dayFonts, 4);
    int monthW = heroW - weekdayW - dayW - yearW;
    drawAdaptiveFact(month, heroX + weekdayW + dayW, heroY, monthW, heroH, factFonts, 3);
    if (yearW) drawAdaptiveFact(yearText, heroX + heroW - yearW, heroY, yearW, heroH, smallFonts, 2);
  } else {
    const int yearH = 24;
    const int monthH = 30;
    const int weekdayH = 30;
    int groupH = min(heroH, yearH + monthH + min(104, max(58, heroW * 38 / 100)) + weekdayH);
    int top = heroY + (heroH - groupH) / 2;
    if (yearH) { drawAdaptiveFact(yearText, heroX, top, heroW, yearH, smallFonts, 2); top += yearH; }
    char uppercaseMonth[20]; uppercaseAscii(month, uppercaseMonth, sizeof(uppercaseMonth));
    drawAdaptiveFact(uppercaseMonth, heroX, top, heroW, monthH, factFonts, 3); top += monthH;
    int dayH = max(1, heroY + (heroH + groupH) / 2 - top - weekdayH);
    drawAdaptiveFact(day, heroX, top, heroW, dayH, dayFonts, 4); top += dayH;
    drawAdaptiveWeekdayBadge(wday, heroX, top, heroW, weekdayH);
  }

  if (calW >= 154 && calH >= 92) {
    if (expanded) {
      const int gap = 14, rowH = (calH - gap) / 2;
      drawMonthCalendar(calX, calY, calW, rowH, year, month0, year, month0, dayNum,
                        rowH >= 146, calW >= 190 && rowH >= 126, calW >= 168 && rowH >= 112, true);
      int nextMonth = month0 + 1, nextYear = year;
      if (nextMonth == 12) { nextMonth = 0; ++nextYear; }
      drawMonthCalendar(calX, calY + rowH + gap, calW, calH - rowH - gap,
                        nextYear, nextMonth, year, month0, dayNum,
                        calH - rowH - gap >= 146, calW >= 190 && calH - rowH - gap >= 126,
                        calW >= 168 && calH - rowH - gap >= 112, true);
    } else {
      drawMonthCalendar(calX, calY, calW, calH, year, month0, year, month0, dayNum,
                        calH >= 146, calW >= 190 && calH >= 126, calW >= 168 && calH >= 112, true);
    }
  }
  if (holidayRows) {
    const int holidayH = min(82, 42 + holidayRows * 22);
    drawAdaptiveHolidays(heroX, heroY + heroH + 12, heroW, holidayH, holidayRows,
                         year, month0, dayNum);
  }
}

#if REMIND_DATE_ROLE_PREVIEW_ENABLED
// This three-fact preview must never suppress functional legacy calendar or
// holiday data. Conservative area guard is not a per-grid design template.
// All prospective pixels are prepared before the first draw operation. The
// renderer calls the unchanged legacy calendar routine ONLY after an exact
// allocation + 4-6 week grid preflight (including font ink widths) succeeds.
static bool supportsExactDateText(const char* input) {
  if(!input || !input[0])return false;
  const unsigned char* p=reinterpret_cast<const unsigned char*>(input);
  while(*p){
    if((*p>='A'&&*p<='Z')||(*p>='a'&&*p<='z')||
       (*p>='0'&&*p<='9')||*p==' '||*p=='-'||*p=='.'||*p==0x27){
      ++p; continue;
    }
    if(p[0]==0xC3 && p[1] &&
       (p[1]==0x86||p[1]==0x98||p[1]==0x85||
        p[1]==0xA6||p[1]==0xB8||p[1]==0xA5)) {
      p+=2;continue;
    }
    return false;
  }
  return true;
}
static bool measureF2DateLabel(const char* utf8,const GFXfont* font,
                               DateRolePlanner::Ink& ink) {
  if(!supportsExactDateText(utf8))return false;
  char latin1[96]={};
  FrameText::normalizeUtf8ForDisplay(latin1,sizeof latin1,utf8);
  EditorialText::LineMetrics metrics={};
  if(EditorialText::measureLine(font,latin1,metrics)!=EditorialText::Status::OK
     ||metrics.inkWidth<=0||metrics.inkHeight<=0)return false;
  ink={static_cast<int>(metrics.inkWidth),static_cast<int>(metrics.inkHeight)};
  return true;
}
static bool roleLine(const char* utf8,const GFXfont* font,
                     DateRolePlanner::Rect inkArea,DateF2Ink::Text& result) {
  if(!supportsExactDateText(utf8))return false;
  result={};
  result.font=font;
  const EditorialText::Rect place(inkArea.x,inkArea.y,inkArea.w,inkArea.h);
  const auto outcome=EditorialText::planLine(font,utf8,result.latin1,
    sizeof result.latin1,place,0,EditorialText::Horizontal::CENTER,
    EditorialText::Vertical::CENTER,result.line);
  return outcome==EditorialText::Status::OK &&
         result.line.ink.x==inkArea.x && result.line.ink.y==inkArea.y &&
         result.line.ink.w==inkArea.w && result.line.ink.h==inkArea.h;
}
static bool gridFontFits(const DateMonthGridPlan::Grid& grid,
                         bool titleWithYear=false,
                         const GFXfont* editorialTitleFont=nullptr) {
  if(!grid.valid)return false;
  int16_t x1=0,y1=0;
  uint16_t width=0,height=0;
  // Preflight every number: in proportional fonts "31" is NOT necessarily
  // the widest two-digit string. The calendar must never clip a different day.
  for(int day=1;day<=31;++day){
    char number[4]={};
    snprintf(number,sizeof number,"%d",day);
    measureText(number,FONT_9,x1,y1,width,height);
    if(width>grid.cellW || height>grid.cellH)return false;
  }
  if(grid.showDow){
    const auto& labels=FrameDisplayLocale::calendarWeekdays(dateNorwegian());
    for(const char* label:labels) {
      measureText(label,FONT_9,x1,y1,width,height);
      if(width>grid.cellW || height>grid.dowH)return false;
    }
  }
  if(grid.showWeekNums){
    // ISO week numbers use the same proportional GFX font: check all 1..53.
    for(int week=1;week<=53;++week){
      char number[4]={};
      snprintf(number,sizeof number,"%d",week);
      measureText(number,FONT_9,x1,y1,width,height);
      // Renderer leaves 2px left + 6px right. The measured original
      // FreeSans9 ISO week text can be 19px, not always 18px.
      if(width>grid.weekW-8 ||height>grid.cellH)return false;
    }
  }
  if(grid.showTitle){
    // The unchanged legacy painter centers FreeSansBold12 in the 22px
    // title slot; actual ink may be 23px tall. The extra 10px gap is
    // RESERVED for this overhang: verify physical ink stays before DOW.
    const char* titleText=safeMonth(grid.month0);
    char nextTitle[48]={};
    if(titleWithYear){
      const int n=snprintf(nextTitle,sizeof nextTitle,"%s %d",
                           titleText,grid.year);
      if(n<=0||n>=(int)sizeof nextTitle)return false;
      titleText=nextTitle;
    }
    const GFXfont* titleFont=editorialTitleFont?editorialTitleFont:FONT_B12;
    measureText(titleText,titleFont,x1,y1,width,height);
    const int inkTop=grid.block.y+
      (grid.titleH-static_cast<int>(height))/2;
    // The 1-bit ornament occupies the existing 10px title gap. DM Sans
    // must stay entirely in the 22px title slot; old FreeSansB12 may still
    // use the reserved gap as before.
    const int bottom=grid.block.y+grid.titleH+
      (editorialTitleFont?0:grid.titleGap);
    if(width>grid.block.w || inkTop<grid.block.y ||
       inkTop+static_cast<int>(height)>bottom)return false;
  }
  return true;
}
#if REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
// Keep original 9pt dates for constrained grids. Roomy calendars can use
// original DM Sans 18 only after measuring ALL day glyphs for cell clearance.
// Never steal space needed by dated holiday dots or today's outlined ring.
static const GFXfont* editorialGridDayFont(
    const DateMonthGridPlan::Grid& grid,int todayDay,bool hasToday) {
  if(!grid.valid||grid.cellW<30||grid.cellH<25)return nullptr;
  const GFXfont* font=RemindEditorialFonts::dm18();
  for(int day=1;day<=31;++day){
    char label[4]={};
    snprintf(label,sizeof label,"%d",day);
    int16_t x1=0,y1=0;
    uint16_t width=0,height=0;
    measureText(label,font,x1,y1,width,height);
    // At least 5px above/below: 2px holiday dots begin at bottom-5.
    // With the centered 14px DM18 ink in a 25px row this leaves a gap.
    if(width>grid.cellW-6||height>grid.cellH-10)return nullptr;
    if(hasToday&&day==todayDay){
      const int radius=min(16,min(grid.cellW,grid.cellH)/2-2);
      if(radius<11||width>2*radius-4||height>2*radius-4)
        return nullptr;
    }
  }
  return font;
}
// The seven weekday abbreviations remain factual FreeSans9 on narrow
// calendars. Only upgrade to original DM Sans18 after measuring ALL labels
// against the actual 18px-high DOW row and each proportional day column.
static const GFXfont* editorialGridDowFont(
    const DateMonthGridPlan::Grid& grid) {
  if(!grid.valid||!grid.showDow)return nullptr;
  const GFXfont* font=RemindEditorialFonts::dm18();
  const auto& labels=FrameDisplayLocale::calendarWeekdays(dateNorwegian());
  for(const char* label:labels){
    int16_t x1=0,y1=0;
    uint16_t width=0,height=0;
    measureText(label,font,x1,y1,width,height);
    if(width>grid.cellW-6||height>grid.dowH-2)return nullptr;
  }
  return font;
}
#endif
struct RoleDateDraw {
  bool year=false,current=false,next=false;
  int holidayCount=0;
  DateF2Ink::Text yearText,holidays[2];
  DateMonthGridPlan::Grid currentGrid,nextGrid;
};
static bool preflightDateContext(const Cell& cell,int year,int month0,int day,
                                 const DateF2Ink::Result& hero,
                                 RoleDateDraw& draw) {
  draw={};
  char yearText[8]={};
  snprintf(yearText,sizeof yearText,"%d",year);
  DateRolePlanner::Ink yearInk={};
  if(!measureF2DateLabel(yearText,RemindEditorialFonts::dm18(),yearInk))
    return false;
  int nextYear=0,nextMonth0=0;
  const bool hasNext=DateMonthGridPlan::nextMonth(year,month0,nextYear,nextMonth0);
  if(year<DateRolePolicy::CONTEXT_YEAR_MIN||
     year>DateRolePolicy::CONTEXT_YEAR_MAX||month0<0||month0>11)return false;

  // The adaptive legacy calendar renders at most two next upcoming dates.
  // Preserve its chronology, duplicate-date handling, and complete names.
  const HolidayItem* selected[2]={};
  int count=0,used[2]={};
  const int todayKey=ymd(year,month0,day);
  for(int row=0;row<2;++row){
    const HolidayItem* best=nullptr;
    int bestKey=99999999;
    if(g_cfg)for(int i=0;i<(int)g_cfg->date.holidayCount;++i){
      const HolidayItem& item=g_cfg->date.holidays[i];
      const int key=holidayYMD(item);
      if(key<todayKey||key>=bestKey||key==used[0]||key==used[1])continue;
      bestKey=key;best=&item;
    }
    if(!best)break;
    selected[count]=best;used[count]=bestKey;++count;
  }
  char holidayText[2][96]={};
  DateContextReservations::Input input={};
  input.visible=hero.geometry.visible;
  input.group=hero.geometry.group;
  input.hasCurrent=true;
  input.hasNext=hasNext;
  input.year=yearInk;
  input.holidayCount=count;
  for(int i=0;i<count;++i){
    const auto* hi=selected[i];
    const int n=snprintf(holidayText[i],sizeof holidayText[i],
      "%02d.%02d - %s",(int)hi->day,(int)hi->month,hi->name);
    if(n<=0||n>=static_cast<int>(sizeof holidayText[i]) ||
       !measureF2DateLabel(holidayText[i],RemindEditorialFonts::dm18(),
          input.holidays[i]))return false;
  }
  const auto context=DateContextReservations::plan(input);
  // For calendar-capable legacy cells, replacing a grid with typography alone
  // would silently remove functional data. Keep the old renderer instead.
  const bool calendarLikely=cell.w>=330&&cell.h>=210;
  const bool dualCalendarLikely=
    (cell.w>=700&&cell.h>=330)||(cell.w>=520&&cell.h>=400);
  if(calendarLikely&&!context.current)return false;
  if(dualCalendarLikely&&!context.next)return false;
  // The second calendar has a different month than the hero date. An
  // unlabeled next-month grid loses factual meaning; use legacy instead.
  if(context.next&&!context.nextTitle)return false;
  if(calendarLikely&&!context.year)return false;
  if(count>0 && context.holidayCount<count)return false;

  if(context.current){
    const auto& area=context.currentRect;
    draw.currentGrid=DateMonthGridPlan::plan(area,year,month0,
      context.title,context.weeks,context.dow);
    if(!gridFontFits(draw.currentGrid))return false;
    draw.current=true;
  }
  if(context.next){
    const auto& area=context.nextRect;
    draw.nextGrid=DateMonthGridPlan::plan(area,nextYear,nextMonth0,
      context.nextTitle,context.nextWeeks,context.nextDow);
    if(!gridFontFits(draw.nextGrid))return false;
    draw.next=true;
  }
  if(context.year){
    if(!roleLine(yearText,RemindEditorialFonts::dm18(),
        context.yearRect,draw.yearText))return false;
    draw.year=true;
  }
  for(int i=0;i<context.holidayCount;++i){
    if(!roleLine(holidayText[i],RemindEditorialFonts::dm18(),
        context.holidayRects[i],draw.holidays[i]))return false;
  }
  draw.holidayCount=context.holidayCount;
  return true;
}
static void paintRoleLine(const DateF2Ink::Text& line){
  auto& d=DisplayCore::get();
  d.setFont(line.font);
  d.setCursor(line.line.cursorX,line.line.baselineY);
  d.print(line.latin1);
}
static bool tryDrawMeasuredDatePreview(const Cell& cell,const char* weekday,
                      const char* month,int dayNum,int year,int month0) {
  if(cell.size!=CELL_ADAPTIVE||!weekday||!month)return false;
  DateF2Ink::Result hero={};
  const DateRolePlanner::Rect bounds={cell.x,cell.y,cell.w,cell.h};
  if(!DateF2Ink::planWholeDate(bounds,dayNum,month,weekday,hero)||
     !hero.valid)return false;
  RoleDateDraw context={};
  if(!preflightDateContext(cell,year,month0,dayNum,hero,context))
    return false;

  // ATOMIC PAINT BOUNDARY: every role, date, calendar and holiday has already
  // been checked. Every failure above falls back to the unchanged legacy Date.
  auto& d=DisplayCore::get();
  d.setTextColor(Theme::ink());
  d.setTextSize(1);
  d.setTextWrap(false);
  paintRoleLine(hero.day);
  paintRoleLine(hero.month);
  paintRoleLine(hero.weekday);
  if(context.year)paintRoleLine(context.yearText);
  if(context.current){
    const auto& g=context.currentGrid;
    drawMonthCalendar(g.area.x,g.area.y,g.area.w,g.area.h,g.year,g.month0,
      year,month0,dayNum,g.showTitle,g.showWeekNums,g.showDow,true);
  }
  if(context.next){
    const auto& g=context.nextGrid;
    drawMonthCalendar(g.area.x,g.area.y,g.area.w,g.area.h,g.year,g.month0,
      year,month0,dayNum,g.showTitle,g.showWeekNums,g.showDow,true);
  }
  d.setTextColor(Theme::ink());
  for(int i=0;i<context.holidayCount;++i)paintRoleLine(context.holidays[i]);
  d.setFont(nullptr);
  d.setTextSize(1);
  d.setTextWrap(true);
  return true;
}
#endif  // REMIND_DATE_ROLE_PREVIEW_ENABLED

#if REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
// Restrained 1-bit botanical study from a shared C++ stroke source.
// Strictly within optional measured space; not final physical acceptance.
static void paintEditorialSprig(const DateRolePlanner::Rect& box){
  if(box.w<1||box.h<1)return;
  auto& d=DisplayCore::get();
  const uint16_t ink=Theme::ink();
  // One source, one integer transform: gallery reads these very same segments.
  // Original, spare 1-bit botanical linework; no random variation per refresh.
  for(int i=0;i<DateEditorialBotanical::strokeCount;++i){
    const auto& line=DateEditorialBotanical::strokes[i];
    d.drawLine(DateEditorialBotanical::scaledX(box,line.x0),
               DateEditorialBotanical::scaledY(box,line.y0),
               DateEditorialBotanical::scaledX(box,line.x1),
               DateEditorialBotanical::scaledY(box,line.y1),ink);
  }
}
static void paintEditorialText(const DateEditorialF2::Label& label){
  auto& d=DisplayCore::get();
  d.setFont(label.font);
  d.setCursor(label.line.cursorX,label.line.baselineY);
  d.print(label.latin1);
}
// The optional holiday slots are preflighted with the existing DateF2Ink
// role planner (same ink/baseline fields, distinct C++ type). Never force
// an unsafe cast to DateEditorialF2::Label.
static void paintEditorialText(const DateF2Ink::Text& label){
  auto& d=DisplayCore::get();
  d.setFont(label.font);
  d.setCursor(label.line.cursorX,label.line.baselineY);
  d.print(label.latin1);
}
// Only admit complete functional equivalence. Expanded old Date shows TWO
// months; the current editorial candidate has only ONE. Until the second
// calendar is co-planned, those regions MUST use the old complete renderer.
struct EditorialHolidayDraw {
  int count=0;
  DateF2Ink::Text heading,rows[2];
};
// Collect actual dated entries in the same chronological, unique-day order as
// legacy drawAdaptiveHolidays; never silently omit a future fact.
static bool preflightEditorialHolidays(const DateEditorialPlan::Plan& p,
    int year,int month0,int day,EditorialHolidayDraw& draw){
  draw={};
  if(!g_cfg||g_cfg->date.holidayCount==0)return true;
  const HolidayItem* selected[2]={};
  int keys[2]={0,0},count=0;
  const int today=ymd(year,month0,day);
  for(int row=0;row<2;++row){
    const HolidayItem* best=nullptr;
    int key=99999999;
    for(int i=0;i<(int)g_cfg->date.holidayCount;++i){
      const HolidayItem& item=g_cfg->date.holidays[i];
      const int candidate=holidayYMD(item);
      if(candidate<today||candidate>=key||
         candidate==keys[0]||candidate==keys[1])continue;
      key=candidate;best=&item;
    }
    if(!best)break;
    selected[count]=best;keys[count]=key;++count;
  }
  if(!count)return true;
  if(!p.art)return false; // Reserve the botanical slot for real data.
  const GFXfont* font=RemindEditorialFonts::dm18();
  const char* heading=FrameDisplayLocale::select(dateNorwegian(),"UPCOMING HOLIDAYS","HELLIGDAGER");
  DateEditorialHolidays::Input input={};
  input.editorial=p;input.count=count;
  if(!measureF2DateLabel(heading,font,input.heading))return false;
  char lines[2][96]={};
  for(int i=0;i<count;++i){
    const HolidayItem& h=*selected[i];
    const int n=snprintf(lines[i],sizeof lines[i],"%02d.%02d - %s",
                         (int)h.day,(int)h.month,h.name);
    if(n<=0||n>=(int)sizeof lines[i]||
       !measureF2DateLabel(lines[i],font,input.rows[i]))return false;
  }
  const auto slots=DateEditorialHolidays::plan(input);
  if(!slots.valid||slots.count!=count)return false;
  EditorialHolidayDraw prepared={};
  if(!roleLine(heading,font,slots.heading,prepared.heading))return false;
  for(int i=0;i<count;++i)
    if(!roleLine(lines[i],font,slots.rows[i],prepared.rows[i]))
      return false;
  prepared.count=count;
  draw=prepared;
  return true;
}
static bool tryDrawEditorialDatePreview(const Cell& cell,const char* weekday,
    const char* month,int year,int month0,int dayNum) {
  if(cell.size!=CELL_ADAPTIVE||!weekday||!month)return false;
  // Only replace a legacy expanded Date if both months can fit.
  // Legacy expanded Date shows two months only where the full height
  // actually supports the expanded layout. A broad-but-short Date (4x3)
  // has ONE complete calendar in legacy and must keep that functionality.
  // This is a measured size threshold, not a nominal 4x3 visual template.
  const bool needsDual=cell.w>=520&&cell.h>=400;
  // Configured entries are handled after the full Date/calendar plan.
  // Unknown or nonfitting rows must fall back without dropping data.
  DateEditorialF2::Result candidate={};
  const DateRolePlanner::Rect bounds={cell.x,cell.y,cell.w,cell.h};
  if(!DateEditorialF2::plan(bounds,year,month0,dayNum,month,weekday,0,
                           candidate)||!candidate.valid)return false;
  const auto& p=candidate.geometry;
  // Functional calendar must be wholly visible, with actual legacy F9/B12
  // ink validated BEFORE the first pixel. Do not silently omit the calendar.
  const auto dual=DateEditorialDual::plan(p,year,month0);
  if(needsDual&&!dual.valid)return false;
  const bool showWeekNums=needsDual?dual.showWeekNums:p.showWeeks;
  const DateRolePlanner::Rect calendarArea=needsDual?dual.current:p.calendar;
  const auto grid=DateMonthGridPlan::plan(calendarArea,year,month0,
                 p.showTitle,showWeekNums,p.showDow,true,true);
  if(!grid.valid||
     !gridFontFits(grid,false,RemindEditorialFonts::dm18())||
     !p.showTitle||!p.showDow)
    return false;
  DateMonthGridPlan::Grid nextGrid={};
  if(needsDual){
    nextGrid=DateMonthGridPlan::plan(dual.next,dual.nextYear,dual.nextMonth0,
                                    true,showWeekNums,true,true,true);
    if(!nextGrid.valid||
       !gridFontFits(nextGrid,dual.showNextYear,
                     RemindEditorialFonts::dm18()))return false;
  }
  // The outlined today marker must not collide with the calendar text.
  const int radius=min(16,min(grid.cellW,grid.cellH)/2-2);
  // Shallow single-calendar cells may use a proportionally smaller,
  // still legible today ring. A minimum 9px radius fits the actual
  // 23px+ week row without covering neighboring date ink.
  if(radius<9)return false;
  EditorialHolidayDraw holidays={};
  if(!preflightEditorialHolidays(p,year,month0,dayNum,holidays))
    return false;

  // Calendar typography adapts only after measuring all original glyphs;
  // every failed fit keeps the identical 9pt original calendar numerals.
  const GFXfont* candidateCurrentDays=editorialGridDayFont(grid,dayNum,true);
  const GFXfont* candidateNextDays=needsDual?
    editorialGridDayFont(nextGrid,dayNum,false):nullptr;
  // Two displayed months are one calendar ensemble: never mix the large and
  // legacy numeral styles. If either month is tight, use FreeSans9 in both.
  const bool uniformDays=!needsDual||
    (candidateCurrentDays&&candidateNextDays);
  const GFXfont* currentDays=uniformDays?candidateCurrentDays:nullptr;
  const GFXfont* nextDays=uniformDays?candidateNextDays:nullptr;
  const GFXfont* candidateCurrentDow=currentDays?
    editorialGridDowFont(grid):nullptr;
  const GFXfont* candidateNextDow=nextDays?
    editorialGridDowFont(nextGrid):nullptr;
  // Keep both month headers the same size, exactly like their day numerals.
  const bool uniformDow=!needsDual||
    (candidateCurrentDow&&candidateNextDow);
  const GFXfont* currentDow=uniformDow?candidateCurrentDow:nullptr;
  const GFXfont* nextDow=uniformDow?candidateNextDow:nullptr;

  // ATOMIC BOUNDARY — text, calendar, optional art are fully placed.
  // Any error above returns to original Date WITHOUT drawing.
  auto& d=DisplayCore::get();
  d.setTextColor(Theme::ink());
  d.setTextSize(1);
  d.setTextWrap(false);
  paintEditorialText(candidate.year);
  paintEditorialText(candidate.month);
  paintEditorialText(candidate.day);
  paintEditorialText(candidate.weekday);
  if(p.rule){
    const int cx=p.monthRule.x+p.monthRule.w/2;
    const int cy=p.monthRule.y;
    const uint16_t ink=Theme::ink();
    d.drawLine(p.monthRule.x,cy,cx-14,cy,ink);
    d.drawLine(cx+14,cy,p.monthRule.x+p.monthRule.w-1,cy,ink);
    d.drawLine(cx,cy-5,cx+5,cy,ink);
    d.drawLine(cx+5,cy,cx,cy+5,ink);
    d.drawLine(cx,cy+5,cx-5,cy,ink);
    d.drawLine(cx-5,cy,cx,cy-5,ink);
  }
  if(holidays.count){
    paintRoleLine(holidays.heading);
    for(int i=0;i<holidays.count;++i)
      paintRoleLine(holidays.rows[i]);
  }else if(p.art)paintEditorialSprig(p.botanical);
  drawMonthCalendar(calendarArea.x,calendarArea.y,
    calendarArea.w,calendarArea.h,year,month0,year,month0,
    dayNum,p.showTitle,showWeekNums,p.showDow,true,false,
    RemindEditorialFonts::dm18(),currentDays,currentDow);
  if(needsDual){
    drawMonthCalendar(dual.next.x,dual.next.y,dual.next.w,dual.next.h,
      dual.nextYear,dual.nextMonth0,year,month0,dayNum,
      true,showWeekNums,true,true,dual.showNextYear,
      RemindEditorialFonts::dm18(),nextDays,nextDow);
  }
  // Legacy calendar paints today white, which can be invisible on e-paper.
  // Overlay a proper 1-bit ring after all calendar text has been drawn.
  const int index=DateMonthGridPlan::firstMonday(year,month0)+dayNum-1;
  const int cx=grid.dowX+(index%7)*grid.cellW+grid.cellW/2;
  const int cy=grid.gridTop+(index/7)*grid.cellH+grid.cellH/2;
  d.drawCircle(cx,cy,radius,Theme::ink());
  d.setFont(nullptr);
  d.setTextSize(1);
  d.setTextWrap(true);
  return true;
}
#if REMIND_DATE_COMPACT_PREVIEW_ENABLED
// R4.6 separate host-proof switch; NOT enabled in any existing firmware target.
// Small Date is factual: a micro Date shows day+weekday, a shallow ribbon adds
// month and only adds year if the unchanged legacy width rule does so.
// Measure ALL original font glyphs and place them before the first pixel.
static bool tryDrawEditorialCompactDatePreview(const Cell& c,
    const char* weekday,const char* month,int year,int month0,int dayNum){
  if(c.size!=CELL_ADAPTIVE||!weekday||!month||
     year<DateRolePolicy::CONTEXT_YEAR_MIN||
     year>DateRolePolicy::CONTEXT_YEAR_MAX||
     month0<0||month0>11||dayNum<1||
     dayNum>DateMonthGridPlan::days(year,month0))return false;
  const bool micro=c.w<150||c.h<88||(c.w<230&&c.h<140);
  const bool shallow=!micro&&c.w>c.h&&c.h<170;
  // The four-fact stack may only replace Date where the old adaptive
  // renderer has NO calendar region. Other cells retain exact legacy data.
  const bool maybeCalendar=(c.w>=430&&c.h>=210)||
                           (c.w>=330&&c.h>=400);
  const bool stack=!micro&&!shallow&&!maybeCalendar&&c.h>=170;
  if(!micro&&!shallow&&!stack)return false;
  const bool showYear=stack||(shallow&&c.w>=500);
  DateEditorialCompact::Input input={};
  input.cell={c.x,c.y,c.w,c.h};
  if(!measureF2DateLabel(weekday,RemindEditorialFonts::dm18(),
                         input.weekday))return false;
  char dayText[8]={},yearText[8]={};
  snprintf(dayText,sizeof dayText,"%d",dayNum);
  snprintf(yearText,sizeof yearText,"%d",year);
  if(showYear&&!measureF2DateLabel(yearText,RemindEditorialFonts::dm18(),
                                  input.year))return false;
  const GFXfont* days[]={
    RemindEditorialFonts::fraunces72(),RemindEditorialFonts::fraunces48()};
  const GFXfont* months[]={
    RemindEditorialFonts::dm24(),RemindEditorialFonts::dm18()};
  for(const GFXfont* dayFont:days) {
    if(!measureF2DateLabel(dayText,dayFont,input.day))continue;
    const int variants=(shallow||stack)?2:1;
    for(int variant=0;variant<variants;++variant){
      const GFXfont* monthFont=months[variant];
      if((shallow||stack)&&!measureF2DateLabel(month,monthFont,input.month))
        continue;
      const auto layout=DateEditorialCompact::plan(input);
      if(!layout.valid)continue;
      DateF2Ink::Text dayDraw={},weekdayDraw={},monthDraw={},yearDraw={};
      if(!roleLine(dayText,dayFont,layout.day,dayDraw)||
         !roleLine(weekday,RemindEditorialFonts::dm18(),
                   layout.weekday,weekdayDraw)||
         (layout.showMonth&&!roleLine(month,monthFont,
                          layout.month,monthDraw))||
         (layout.showYear&&!roleLine(yearText,RemindEditorialFonts::dm18(),
                         layout.year,yearDraw)))continue;
      // ATOMIC PAINT BOUNDARY. This is the exact original C++ F2 font ink,
      // not an SVG, pre-painted fallback or arbitrary text clipping.
      auto& d=DisplayCore::get();
      d.setTextColor(Theme::ink());
      d.setTextSize(1);
      d.setTextWrap(false);
      paintRoleLine(dayDraw);
      if(layout.showMonth)paintRoleLine(monthDraw);
      paintRoleLine(weekdayDraw);
      if(layout.showYear)paintRoleLine(yearDraw);
      // Same authored 1-bit motif already used in the full editorial Date.
      // The compact planner admits this only AFTER all four facts are safe.
      if(layout.art)paintEditorialSprig(layout.botanical);
      d.setFont(nullptr);
      d.setTextSize(1);
      d.setTextWrap(true);
      return true;
    }
  }
  return false;
}
#endif  // REMIND_DATE_COMPACT_PREVIEW_ENABLED
#endif // REMIND_DATE_EDITORIAL_PREVIEW_ENABLED

static void renderDate(const Cell& c) {

  tm t;
  if (!getLocalTmQuick(t)) {
    drawCenteredLine(c.x, c.y, c.w, c.h, FrameDisplayLocale::select(dateNorwegian(),"DATE","DATO"), FONT_B12, Theme::ink());
    return;
  }

  const char* wday  = safeWday(t.tm_wday);
  const char* month = safeMonth(t.tm_mon);

  int year = t.tm_year + 1900;
  int month0 = t.tm_mon;
  int dayNum = t.tm_mday;

  int todayYear = year;
  int todayMonth0 = month0;
  int todayDay = dayNum;
#if REMIND_DATE_EDITORIAL_PREVIEW_ENABLED
#if REMIND_DATE_COMPACT_PREVIEW_ENABLED
  if(tryDrawEditorialCompactDatePreview(c,wday,month,year,month0,dayNum))
    return;
#endif
  if(tryDrawEditorialDatePreview(c,wday,month,year,month0,dayNum))return;
#else
#if REMIND_DATE_ROLE_PREVIEW_ENABLED
  if (tryDrawMeasuredDatePreview(c, wday, month, dayNum, year, month0)) return;
#endif
#endif


  // Editorial planners accept UTF-8; legacy drawing consumes font-ready Latin-1.
  wday = FrameDisplayLocale::weekdayLatin1(dateNorwegian(), t.tm_wday);
  if (c.size == CELL_ADAPTIVE) {
    drawAdaptiveDate(c, month, wday, year, month0, dayNum);
    return;
  }

  if (c.size == CELL_SMALL) {
    char line[80];
    snprintf(line, sizeof(line), "%s %d. %s", wday, dayNum, month);
    drawCenteredLine(c.x, c.y, c.w, c.h, line, FONT_B18, Theme::ink());
    return;
  }

  if (c.size == CELL_MEDIUM) {
    drawMediumDate(c, month, wday, year, dayNum);
    return;
  }

  if (c.size == CELL_LARGE) {
    drawLargeDate(c, month, wday, year, month0, dayNum, todayYear, todayMonth0, todayDay);
    return;
  }

  if (c.size == CELL_XL) {
    drawXLDate(c, month, wday, year, month0, dayNum, todayYear, todayMonth0, todayDay);
    return;
  }

  // Unknown enum value: keep drawing bounded and minimal.
  drawCenteredLine(c.x, c.y, c.w, c.h, FrameDisplayLocale::select(dateNorwegian(),"DATE","DATO"), FONT_B12, Theme::ink());
}

namespace ModuleDate {
  void render(const Cell& c) {
    renderDate(c);
  }
}
