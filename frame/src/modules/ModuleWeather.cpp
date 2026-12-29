#include "FrameText.h"
#include "FrameDisplayLocale.h"
// ModuleWeather.cpp
#include "ModuleWeather.h"
#include "DisplayCore.h"
#include "Theme.h"
#include "NetClient.h"
#include "ModuleIcons.h"
#include "Config.h"

#include <ArduinoJson.h>
#include <math.h>
#include <string.h>
#include <time.h>

// -----------------------------------------------------------------------------
// Fonts (Norwegian fonts)
// -----------------------------------------------------------------------------
#include "FreeSans9ptNO.h"
#include "FreeSansBold12ptNO.h"
#include "FreeSansBold18ptNO.h"
#include "RemindEditorialFonts.h"

#define FONT_B9  (&FreeSans9pt8b)
#define FONT_B12 (&FreeSansBold12pt8b)
#define FONT_B18 (&FreeSansBold18pt8b)

// -----------------------------------------------------------------------------
// Local config/cache
// -----------------------------------------------------------------------------
struct WeatherInstanceConfig {
  uint8_t id = 1;
  float lat = 59.9139f;   // Oslo default
  float lon = 10.7522f;
  char label[40] = "Oslo";
  char units[8] = "metric";
  uint32_t refreshMs = 1800000UL; // 30 min
  bool showHiLo = true;
  bool showCondition = true;
};

struct DayForecast {
  bool  valid = false;
  float hiC = NAN;
  float loC = NAN;
  float windMaxMs = NAN;
  float precipMm  = NAN;
  int   wmo = -1;
  char  dateYMD[11] = {0};
};

struct WeatherCache {
  bool valid = false;
  char aiInsight[96] = {0};
  char tomorrowInsight[96] = {0};
  uint32_t fetchedAtMs = 0;

  float tempC = NAN;
  float humidity = NAN;
  int currentWmo = -1;
  float currentWindMs = NAN;
  float currentWindDirection = NAN;
  float currentPrecipProbability = NAN;

  float hiC = NAN;
  float loC = NAN;
  float windMaxMs = NAN;
  float precipMm  = NAN;
  int   wmo = -1;

  // Rest of current day
  bool  restValid = false;
  float restHiC = NAN;
  float restLoC = NAN;
  float restWindMaxMs = NAN;
  float restPrecipMm  = NAN;
  int   restWmo = -1;

  char condition[28] = {0};

  char sunriseHHMM[6] = {0};
  char sunsetHHMM[6]  = {0};

  static const int MAX_DAYS = 5;
  int dayCount = 0;
  DayForecast days[MAX_DAYS];

  static const int MAX_TODAY_HOURS = 24;
  int todayHourCount = 0;
  int todayHour[MAX_TODAY_HOURS];
  float todayTempC[MAX_TODAY_HOURS];
  float todayPrecipMm[MAX_TODAY_HOURS];
  float todayWindMs[MAX_TODAY_HOURS];
  int todayWmo[MAX_TODAY_HOURS];
};

static const int MAX_INSTANCES = 4;

static const FrameConfig* g_cfg = nullptr;
static bool weatherNorwegian() {
  return FrameDisplayLocale::norwegian(g_cfg ? g_cfg->language : nullptr);
}
static const char* weatherLabel(const char* en,const char* nb) {
  return FrameDisplayLocale::select(weatherNorwegian(),en,nb);
}
static WeatherInstanceConfig g_inst[MAX_INSTANCES];
static WeatherCache g_cache[MAX_INSTANCES];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
static uint8_t parseInstanceId(const String& moduleName) {
  int idx = moduleName.indexOf(':');
  if (idx < 0) return 1;
  int id = moduleName.substring(idx + 1).toInt();
  if (id < 1) id = 1;
  if (id > 255) id = 255;
  return (uint8_t)id;
}

static int instIndex(uint8_t id) {
  if (id < 1) id = 1;
  if (id > MAX_INSTANCES) id = MAX_INSTANCES;
  return (int)id - 1;
}

static const char* conditionFromWmo(int code) {
  switch (code) {
    case 0:  return weatherLabel("Clear","Sol");
    case 1:  return weatherLabel("Mostly clear","Mest klart");
    case 2:  return weatherLabel("Partly cloudy","Delvis skyet");
    case 3:  return weatherLabel("Overcast","Skyet");
    case 45:
    case 48: return weatherLabel("Fog","T\xE5ke");
    case 51:
    case 53:
    case 55: return weatherLabel("Drizzle","Yr");
    case 56:
    case 57: return weatherLabel("Freezing drizzle","Underkj\xF8lt yr");
    case 61:
    case 63:
    case 65: return weatherLabel("Rain","Regn");
    case 66:
    case 67: return weatherLabel("Freezing rain","Underkj\xF8lt regn");
    case 71:
    case 73:
    case 75: return weatherLabel("Snow","Sn\xF8");
    case 77: return weatherLabel("Snow grains","Sn\xF8korn");
    case 80:
    case 81:
    case 82: return weatherLabel("Showers","Regnbyger");
    case 85:
    case 86: return weatherLabel("Snow showers","Sn\xF8" "byger");
    case 95: return weatherLabel("Thunder","Torden");
    case 96:
    case 99: return weatherLabel("Thunder + hail","Torden og hagl");
    default: return weatherLabel("Unknown","V\xE6r");
  }
}

static bool isSnowWmo(int code) {
  switch (code) {
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return true;
    default:
      return false;
  }
}

static bool isPrecipWmo(int code) {
  if (isSnowWmo(code)) return true;
  if (code == 66 || code == 67) return true;
  if ((code >= 51 && code <= 65)) return true;
  if (code >= 80 && code <= 82) return true;
  if (code == 95 || code == 96 || code == 99) return true;
  return false;
}

static bool isLiquidPrecipWmo(int code) {
  if (code == 66 || code == 67) return true;
  if ((code >= 51 && code <= 65)) return true;
  if (code >= 80 && code <= 82) return true;
  if (code == 95 || code == 96 || code == 99) return true;
  return false;
}

static bool isDrizzleLikeWmo(int code) {
  return (code >= 51 && code <= 55);
}

static bool isShowersLikeWmo(int code) {
  return (code >= 80 && code <= 82);
}

static void utf8ToLatin1(char* out, size_t n, const char* in) {
  FrameText::normalizeUtf8ForDisplay(out, n, in);
}

static void getDisplayLocationName(const WeatherInstanceConfig& cfg, char* out, size_t n) {
  if (!out || n == 0) return;
  out[0] = 0;

  if (cfg.label[0]) {
    size_t oi = 0;
    for (size_t i = 0; cfg.label[i] && oi + 1 < n; i++) {
      char c = cfg.label[i];
      if (c == '_') c = ' ';
      out[oi++] = c;
    }
    out[oi] = 0;
    return;
  }

  strlcpy(out, "--", n);
}

static void formatTemp(char* out, size_t n, float c, const char* units) {
  if (!out || n == 0) return;
  if (isnan(c)) { strlcpy(out, "--", n); return; }

  float v = c;
  const char* suf = "C";
  if (units && strcmp(units, "imperial") == 0) {
    v = (c * 9.0f / 5.0f) + 32.0f;
    suf = "F";
  }
  int t = (int)lroundf(v);
  snprintf(out, n, "%d\xB0%s", t, suf);
}

static void measureText(const char* text, const GFXfont* font,
                        int16_t& x1, int16_t& y1, uint16_t& w, uint16_t& h) {
  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextSize(1);
  d.getTextBounds(text, 0, 0, &x1, &y1, &w, &h);
}

static void fontBoxMetrics(const GFXfont* font, int16_t& y1, uint16_t& h) {
  int16_t x1, _y1; uint16_t w, _h;
  measureText("Ag", font, x1, _y1, w, _h);
  y1 = _y1;
  h  = _h;
}

static void drawCenteredBox(int x, int y, int w, int h,
                            const char* text, const GFXfont* font, uint16_t col) {
  auto& d = DisplayCore::get();
  int16_t x1, y1; uint16_t tw, th;
  measureText(text, font, x1, y1, tw, th);

  int cx = x + (w - (int)tw)/2 - x1;
  int cy = y + (h - (int)th)/2 - y1;

  d.setFont(font);
  d.setTextColor(col);
  d.setCursor(cx, cy);
  d.print(text);
  d.setFont(nullptr);
}

static void drawTextCenteredAt(int cx, int baselineY,
                               const char* txt, const GFXfont* font, uint16_t ink) {
  auto& d = DisplayCore::get();
  int16_t x1, y1; uint16_t tw, th;
  measureText(txt, font, x1, y1, tw, th);
  d.setFont(font);
  d.setTextColor(ink);
  d.setCursor(cx - (int)tw / 2 - x1, baselineY);
  d.print(txt);
  d.setFont(nullptr);
}

static void drawLeft(int x, int baselineY, const char* text, const GFXfont* font, uint16_t col) {
  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextColor(col);
  d.setCursor(x, baselineY);
  d.print(text);
  d.setFont(nullptr);
}

static void drawDividerAtX(int x, int baselineY, const GFXfont* font, uint16_t col) {
  auto& d = DisplayCore::get();

  int16_t y1; uint16_t h;
  fontBoxMetrics(font, y1, h);

  int boxTop = baselineY + (int)y1;
  int boxBot = boxTop + (int)h;
  int mid    = (boxTop + boxBot) / 2;

  int desiredH = (int)lroundf((float)h * 1.55f);
  if (desiredH < 14) desiredH = 14;

  int yTop = mid - desiredH / 2;
  d.drawFastVLine(x, yTop, desiredH, col);
}

static void drawDividerAtXShort(int x, int baselineY, const GFXfont* font, uint16_t col) {
  auto& d = DisplayCore::get();

  int16_t y1; uint16_t h;
  fontBoxMetrics(font, y1, h);

  int boxTop = baselineY + (int)y1;
  int boxBot = boxTop + (int)h;
  int mid    = (boxTop + boxBot) / 2;

  int desiredH = (int)lroundf((float)h * 1.05f);
  if (desiredH < 10) desiredH = 10;

  int yTop = mid - desiredH / 2;
  d.drawFastVLine(x, yTop, desiredH, col);
}

static void drawSunRangeLine(int x, int y, int w, int h,
                             const char* sunriseHHMM,
                             const char* sunsetHHMM,
                             uint16_t col,
                             const GFXfont* font = FONT_B12) {
  auto& d = DisplayCore::get();

  char leftTxt[18] = {0};
  char rightTxt[8] = {0};
  snprintf(leftTxt, sizeof(leftTxt), "Sun %s", (sunriseHHMM && sunriseHHMM[0]) ? sunriseHHMM : "--:--");
  strlcpy(rightTxt, (sunsetHHMM && sunsetHHMM[0]) ? sunsetHHMM : "--:--", sizeof(rightTxt));

  int16_t x1, y1;
  uint16_t wL, hL, wR, hR;
  measureText(leftTxt,  font, x1, y1, wL, hL);
  measureText(rightTxt, font, x1, y1, wR, hR);

  int16_t fy1; uint16_t fh;
  fontBoxMetrics(font, fy1, fh);
  int baselineY = y + (h - (int)fh)/2 - (int)fy1;

  const int gap = 8;
  const int dividerW = 1;
  int totalW = (int)wL + gap + dividerW + gap + (int)wR;

  int startX = x + (w - totalW)/2;

  int cx = startX;
  drawLeft(cx, baselineY, leftTxt, font, col);
  cx += (int)wL + gap;

  drawDividerAtXShort(cx, baselineY, font, col);
  cx += dividerW + gap;

  drawLeft(cx, baselineY, rightTxt, font, col);

  d.setFont(nullptr);
}

// -----------------------------------------------------------------------------
// Wrapped text helpers
// -----------------------------------------------------------------------------
static int wrapTextToLines(const char* text,
                           const GFXfont* font,
                           int maxWidth,
                           char lines[][64],
                           int maxLines) {
  if (!text || !lines || maxLines <= 0) return 0;

  lines[0][0] = 0;
  int lineCount = 0;

  char buf[192];
  strlcpy(buf, text, sizeof(buf));

  char* saveptr = nullptr;
  char* word = strtok_r(buf, " \n\r\t", &saveptr);

  while (word) {
    if (lineCount >= maxLines) break;

    char candidate[64] = {0};

    if (lines[lineCount][0] == 0) strlcpy(candidate, word, sizeof(candidate));
    else snprintf(candidate, sizeof(candidate), "%s %s", lines[lineCount], word);

    int16_t x1, y1; uint16_t tw, th;
    measureText(candidate, font, x1, y1, tw, th);

    if ((int)tw <= maxWidth || lines[lineCount][0] == 0) {
      strlcpy(lines[lineCount], candidate, sizeof(lines[lineCount]));
    } else {
      lineCount++;
      if (lineCount >= maxLines) break;
      strlcpy(lines[lineCount], word, sizeof(lines[lineCount]));
    }

    word = strtok_r(nullptr, " \n\r\t", &saveptr);
  }

  if (lines[0][0] == 0) return 0;
  return lineCount + 1;
}

static int wrapTextTwoLinesEllipsized(const char* text,
                                      const GFXfont* font,
                                      int maxWidth,
                                      char line1[64],
                                      char line2[64]) {
  if (!line1 || !line2) return 0;
  line1[0] = 0;
  line2[0] = 0;
  if (!text || !text[0]) return 0;

  char buf[192];
  strlcpy(buf, text, sizeof(buf));

  const int MAX_WORDS = 32;
  char* words[MAX_WORDS];
  int wordCount = 0;

  char* saveptr = nullptr;
  char* w = strtok_r(buf, " \n\r\t", &saveptr);
  while (w && wordCount < MAX_WORDS) {
    words[wordCount++] = w;
    w = strtok_r(nullptr, " \n\r\t", &saveptr);
  }

  if (wordCount == 0) return 0;

  char fullLine[64] = {0};
  for (int i = 0; i < wordCount; i++) {
    if (i > 0) strlcat(fullLine, " ", sizeof(fullLine));
    strlcat(fullLine, words[i], sizeof(fullLine));
  }

  int16_t fx1, fy1;
  uint16_t fw, fh;
  measureText(fullLine, font, fx1, fy1, fw, fh);
  if ((int)fw <= maxWidth) {
    strlcpy(line1, fullLine, 64);
    return 1;
  }

  if (wordCount == 1) {
    strlcpy(line1, words[0], 64);
    const char* ell = "...";
    while (true) {
      char candidate[64];
      snprintf(candidate, sizeof(candidate), "%s%s", line1, ell);
      int16_t x1, y1; uint16_t tw, th;
      measureText(candidate, font, x1, y1, tw, th);
      if ((int)tw <= maxWidth || strlen(line1) == 0) {
        strlcpy(line1, candidate, 64);
        break;
      }
      line1[strlen(line1) - 1] = 0;
    }
    return 1;
  }

  int bestSplit = 1;
  int bestDiff = 99999;

  for (int split = 1; split < wordCount; split++) {
    char l1[64] = {0};
    char l2[64] = {0};

    for (int i = 0; i < split; i++) {
      if (i > 0) strlcat(l1, " ", sizeof(l1));
      strlcat(l1, words[i], sizeof(l1));
    }

    for (int i = split; i < wordCount; i++) {
      if (i > split) strlcat(l2, " ", sizeof(l2));
      strlcat(l2, words[i], sizeof(l2));
    }

    int16_t x1, y1;
    uint16_t w1, h1, w2, h2;
    measureText(l1, font, x1, y1, w1, h1);
    measureText(l2, font, x1, y1, w2, h2);

    if ((int)w1 > maxWidth || (int)w2 > maxWidth) continue;

    int diff = abs((int)w1 - (int)w2);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = split;
    }
  }

  line1[0] = 0;
  line2[0] = 0;

  for (int i = 0; i < bestSplit; i++) {
    if (i > 0) strlcat(line1, " ", 64);
    strlcat(line1, words[i], 64);
  }

  for (int i = bestSplit; i < wordCount; i++) {
    if (i > bestSplit) strlcat(line2, " ", 64);
    strlcat(line2, words[i], 64);
  }

  const char* ell = "...";

  auto fitWithEllipsis = [&](char* line) {
    int16_t x1, y1; uint16_t tw, th;

    while (true) {
      char candidate[64];
      snprintf(candidate, sizeof(candidate), "%s%s", line, ell);

      measureText(candidate, font, x1, y1, tw, th);
      if ((int)tw <= maxWidth || strlen(line) == 0) {
        strlcpy(line, candidate, 64);
        break;
      }

      size_t len = strlen(line);
      if (len == 0) break;
      line[len - 1] = 0;
      while (strlen(line) > 0 && line[strlen(line) - 1] == ' ') {
        line[strlen(line) - 1] = 0;
      }
    }
  };

  char tmpLines[6][64] = {{0}};
  int originalCount = wrapTextToLines(text, font, maxWidth, tmpLines, 6);

  if (originalCount > 2) {
    fitWithEllipsis(line2);
  }

  return (line2[0] ? 2 : 1);
}

static void drawWrappedTextBox(int x, int y, int w, int h,
                               const char* text,
                               const GFXfont* font,
                               uint16_t col,
                               int padX) {
  if (!text || !text[0]) return;

  int maxWidth = w - padX * 2;
  if (maxWidth < 10) return;

  char line1[64] = {0};
  char line2[64] = {0};

  int lineCount = wrapTextTwoLinesEllipsized(text, font, maxWidth, line1, line2);
  if (lineCount <= 0) return;

  int16_t fy1; uint16_t fh;
  fontBoxMetrics(font, fy1, fh);

  const int lineGap = 3;
  int totalH = (lineCount == 2) ? ((int)fh * 2 + lineGap) : (int)fh;
  int firstTop = y + (h - totalH) / 2;

  auto& d = DisplayCore::get();
  d.setFont(font);
  d.setTextColor(col);

  {
    int lineTop = firstTop;
    int baselineY = lineTop - fy1;

    int16_t x1, y1; uint16_t tw, th;
    measureText(line1, font, x1, y1, tw, th);
    int drawX = x + padX + (maxWidth - (int)tw) / 2 - x1;

    d.setCursor(drawX, baselineY);
    d.print(line1);
  }

  if (lineCount > 1) {
    int lineTop = firstTop + (int)fh + lineGap;
    int baselineY = lineTop - fy1;

    int16_t x1, y1; uint16_t tw, th;
    measureText(line2, font, x1, y1, tw, th);
    int drawX = x + padX + (maxWidth - (int)tw) / 2 - x1;

    d.setCursor(drawX, baselineY);
    d.print(line2);
  }

  d.setFont(nullptr);
}

static void drawWeatherIconWithTwoLineTextBlockCentered(int x, int y, int w, int h,
                                                        int wmo,
                                                        const char* text,
                                                        uint16_t ink) {
  if (w <= 0 || h <= 0) return;

  const int textGap = 10;
  const int padX = 4;

  int16_t textY1; uint16_t textH;
  fontBoxMetrics(FONT_B9, textY1, textH);

  int maxTextW = w - 60;
  if (maxTextW < 30) maxTextW = 30;

  char line1[64] = {0};
  char line2[64] = {0};
  int lineCount = wrapTextTwoLinesEllipsized(text, FONT_B9, maxTextW, line1, line2);
  if (lineCount <= 0) {
    strlcpy(line1, "--", sizeof(line1));
    lineCount = 1;
  }

  int16_t l1x1, l1y1, l2x1, l2y1;
  uint16_t l1w, l1h, l2w, l2h;
  measureText(line1, FONT_B9, l1x1, l1y1, l1w, l1h);
  if (lineCount > 1) measureText(line2, FONT_B9, l2x1, l2y1, l2w, l2h);
  else { l2w = 0; l2h = 0; }

  int textBlockW = (int)((l1w > l2w) ? l1w : l2w);
  int textBlockH = (lineCount == 2) ? ((int)textH * 2 + 3) : (int)textH;

  int iconSize = h - 6;
  if (iconSize < 26) iconSize = 26;

  int totalW = iconSize + textGap + textBlockW;
  if (totalW > w - padX * 2) {
    iconSize = (w - padX * 2) - textGap - textBlockW;
    if (iconSize < 22) iconSize = 22;
    totalW = iconSize + textGap + textBlockW;
  }

  if (iconSize > h) iconSize = h;
  int totalH = (iconSize > textBlockH) ? iconSize : textBlockH;

  int blockX = x + (w - totalW) / 2;
  int blockY = y + (h - totalH) / 2;

  int iconCx = blockX + iconSize / 2;
  int iconCy = blockY + totalH / 2;

  ModuleIcons::drawWeatherIcon(iconCx, iconCy, iconSize, wmo);

  int textX = blockX + iconSize + textGap;
  int textTop = blockY + (totalH - textBlockH) / 2;

  auto& d = DisplayCore::get();
  d.setFont(FONT_B9);
  d.setTextColor(ink);

  int line1Baseline = textTop - textY1;
  d.setCursor(textX - l1x1, line1Baseline);
  d.print(line1);

  if (lineCount > 1) {
    int line2Top = textTop + (int)textH + 3;
    int line2Baseline = line2Top - textY1;
    d.setCursor(textX - l2x1, line2Baseline);
    d.print(line2);
  }

  d.setFont(nullptr);
}

// -----------------------------------------------------------------------------
// Date/time parsing + weekday name
// -----------------------------------------------------------------------------
static bool parseHourFromIso8601(const char* iso, int& outHour) {
  if (!iso) return false;
  const char* t = strchr(iso, 'T');
  if (!t || !t[1] || !t[2]) return false;
  if (t[1] < '0' || t[1] > '9' || t[2] < '0' || t[2] > '9') return false;
  outHour = (t[1] - '0') * 10 + (t[2] - '0');
  return true;
}

static bool parseYMDFromIso8601(const char* iso, int& y, int& m, int& d) {
  if (!iso) return false;
  if (strlen(iso) < 10) return false;
  if (iso[4] != '-' || iso[7] != '-') return false;
  for (int i = 0; i < 10; i++) {
    if (i == 4 || i == 7) continue;
    if (iso[i] < '0' || iso[i] > '9') return false;
  }
  y = (iso[0]-'0')*1000 + (iso[1]-'0')*100 + (iso[2]-'0')*10 + (iso[3]-'0');
  m = (iso[5]-'0')*10 + (iso[6]-'0');
  d = (iso[8]-'0')*10 + (iso[9]-'0');
  return true;
}

static void copyYMD10(char out[11], const char* iso) {
  if (!out) return;
  out[0] = 0;
  if (!iso || strlen(iso) < 10) return;
  memcpy(out, iso, 10);
  out[10] = 0;
}

static void extractHHMM(char out[6], const char* iso) {
  if (!out) return;
  out[0] = 0;
  if (!iso) return;
  const char* t = strchr(iso, 'T');
  if (!t || strlen(t) < 6) return;
  out[0] = t[1];
  out[1] = t[2];
  out[2] = ':';
  out[3] = t[4];
  out[4] = t[5];
  out[5] = 0;
}

static int weekdayIndex(int y, int m, int d) {
  static int t[] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};
  if (m < 3) y -= 1;
  return (y + y/4 - y/100 + y/400 + t[m-1] + d) % 7;
}

static const char* weekdayNameShort(int idx) {
  return FrameDisplayLocale::weekdayLatin1(weatherNorwegian(),idx);
}

static int wmoSeverityRank(int wmo) {
  if (wmo == 95 || wmo == 96 || wmo == 99) return 90;
  if (isSnowWmo(wmo)) return 100;
  if (wmo == 66 || wmo == 67) return 85;
  if ((wmo >= 51 && wmo <= 65) || (wmo >= 80 && wmo <= 82)) return 80;
  if (wmo == 45 || wmo == 48) return 60;
  if (wmo == 3) return 40;
  if (wmo == 1 || wmo == 2) return 30;
  if (wmo == 0) return 10;
  return 20;
}

// -----------------------------------------------------------------------------
// Impact / display logic
// -----------------------------------------------------------------------------
static const float PRECIP_MEANINGFUL_MM = 2.0f;
static const float PRECIP_LIGHT_MM      = 0.2f;
static const float PRECIP_MODERATE_MM   = 4.0f;
static const float PRECIP_HEAVY_MM      = 6.0f;

static int roundMmToInt(float mm) {
  if (isnan(mm)) return 0;
  int v = (int)floorf(mm + 0.5f);
  if (v < 0) v = 0;
  return v;
}

static bool shouldLabelSnowByTemp(float loC, float hiC) {
  if (isnan(loC) || isnan(hiC)) return false;
  return (hiC <= 0.0f);
}

static int normalizeDisplayWmoForTemps(int wmo, float loC, float hiC) {
  if (!isSnowWmo(wmo)) return wmo;
  if (isnan(loC) || isnan(hiC)) return wmo;

  // Prevent clearly above-freezing days from being presented as snow.
  // This keeps mixed hourly data from turning an otherwise rainy/mild day
  // into a snow icon + "Snow: xxmm" on the frame.
  if (loC >= 1.0f || hiC >= 3.0f) {
    return 63; // Rain
  }

  return wmo;
}

static int hhmmToMinutes(const char* hhmm) {
  if (!hhmm || strlen(hhmm) < 5) return -1;
  if (hhmm[0] < '0' || hhmm[0] > '9') return -1;
  if (hhmm[1] < '0' || hhmm[1] > '9') return -1;
  if (hhmm[2] != ':') return -1;
  if (hhmm[3] < '0' || hhmm[3] > '9') return -1;
  if (hhmm[4] < '0' || hhmm[4] > '9') return -1;

  int hh = (hhmm[0] - '0') * 10 + (hhmm[1] - '0');
  int mm = (hhmm[3] - '0') * 10 + (hhmm[4] - '0');

  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return -1;
  return hh * 60 + mm;
}

static bool getLocalHourNow(int& outHour) {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 10)) return false;
  outHour = timeinfo.tm_hour;
  return true;
}

static int currentLocalMinutesNow() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 10)) return -1;
  return timeinfo.tm_hour * 60 + timeinfo.tm_min;
}

static bool isSunDownNow(const char* sunriseHHMM, const char* sunsetHHMM) {
  int sunriseMin = hhmmToMinutes(sunriseHHMM);
  int sunsetMin  = hhmmToMinutes(sunsetHHMM);
  int nowMin     = currentLocalMinutesNow();

  if (sunriseMin < 0 || sunsetMin < 0 || nowMin < 0) return false;
  return (nowMin < sunriseMin || nowMin >= sunsetMin);
}

static bool fillTodayRestForecast(const WeatherCache& data, DayForecast& out) {
  if (!data.restValid) return false;
  out = DayForecast();
  out.valid = true;
  out.hiC = data.restHiC;
  out.loC = data.restLoC;
  out.windMaxMs = data.restWindMaxMs;
  out.precipMm = data.restPrecipMm;
  out.wmo = data.restWmo;
  if (data.dayCount > 0 && data.days[0].dateYMD[0]) {
    strlcpy(out.dateYMD, data.days[0].dateYMD, sizeof(out.dateYMD));
  }
  return true;
}

static bool hasMeaningfulRainSignal(float precipMm, int wmo) {
  if (!isnan(precipMm) && precipMm > PRECIP_MEANINGFUL_MM) return true;
  if (isShowersLikeWmo(wmo) && !isnan(precipMm) && precipMm > PRECIP_LIGHT_MM) return true;
  if (isLiquidPrecipWmo(wmo) && !isnan(precipMm) && precipMm >= PRECIP_MODERATE_MM) return true;
  return false;
}

static bool hasLightRainSignal(float precipMm, int wmo) {
  if (!isnan(precipMm) && precipMm > PRECIP_LIGHT_MM) return true;
  if (isLiquidPrecipWmo(wmo)) return true;
  return false;
}

static void buildPrecipStr(char* out, size_t n,
                           float precipMm,
                           int wmoForLabel,
                           float loC, float hiC) {
  if (!out || n == 0) return;

  bool snowy = isSnowWmo(wmoForLabel);
  if (!snowy && shouldLabelSnowByTemp(loC, hiC)) snowy = true;

  if (snowy) {
    if (isnan(precipMm) || precipMm <= PRECIP_LIGHT_MM) {
      strlcpy(out, weatherLabel("Mostly dry","Mest t\xF8rt"), n);
      return;
    }

    int p = roundMmToInt(precipMm);
    if (p <= 0) strlcpy(out, weatherLabel("Mostly dry","Mest t\xF8rt"), n);
    else snprintf(out, n, weatherLabel("Snow: %dmm","Sn\xF8: %dmm"), p);
    return;
  }

  if (isnan(precipMm)) {
    strlcpy(out, weatherLabel("Mostly dry","Mest t\xF8rt"), n);
    return;
  }

  if (precipMm > PRECIP_MEANINGFUL_MM) {
    int p = roundMmToInt(precipMm);
    if (p <= 0) strlcpy(out, weatherLabel("Mostly dry","Mest t\xF8rt"), n);
    else snprintf(out, n, weatherLabel("Rain: %dmm","Regn: %dmm"), p);
    return;
  }

  if (precipMm > PRECIP_LIGHT_MM && isLiquidPrecipWmo(wmoForLabel)) {
    if (isDrizzleLikeWmo(wmoForLabel)) strlcpy(out, weatherLabel("Light drizzle","Lett yr"), n);
    else if (isShowersLikeWmo(wmoForLabel)) strlcpy(out, weatherLabel("Light showers","Lette byger"), n);
    else strlcpy(out, weatherLabel("Light rain later","Lett regn senere"), n);
    return;
  }

  strlcpy(out, weatherLabel("Mostly dry","Mest t\xF8rt"), n);
}

// -----------------------------------------------------------------------------
// Weather insight helper
// -----------------------------------------------------------------------------
static const char* insightDayPart(int hour) {
  if (hour < 12) return weatherLabel("this morning","i formiddag");
  if (hour < 17) return weatherLabel("this afternoon","i ettermiddag");
  if (hour < 21) return weatherLabel("this evening","i kveld");
  return weatherLabel("tonight","i natt");
}

static bool isThunderWmo(int wmo) { return wmo >= 95 && wmo <= 99; }
static bool isFogWmo(int wmo) { return wmo == 45 || wmo == 48; }
static bool isSleetWmo(int wmo) { return wmo == 56 || wmo == 57 || wmo == 66 || wmo == 67; }
static bool findEventRange(const WeatherCache& data, bool (*pred)(float, float, int), int minHour, int& first, int& last, int& count) {
  first = 99; last = -1; count = 0;
  for (int i = 0; i < data.todayHourCount; i++) {
    int h = data.todayHour[i];
    if (minHour >= 0 && h < minHour) continue;
    if (!pred(data.todayPrecipMm[i], data.todayWindMs[i], data.todayWmo[i])) continue;
    if (h < first) first = h;
    if (h > last) last = h;
    count++;
  }
  return count > 0;
}

static bool thunderPred(float, float, int wmo) { return isThunderWmo(wmo); }
static bool snowPred(float, float, int wmo) { return isSnowWmo(wmo) || isSleetWmo(wmo); }
static bool heavyRainPred(float pr, float, int wmo) { return (!isnan(pr) && pr >= 2.0f) || wmo == 65 || wmo == 82; }
static bool fogPred(float, float, int wmo) { return isFogWmo(wmo); }
static bool strongWindPred(float, float wind, int) { return !isnan(wind) && wind >= 10.0f; }
static bool rainPred(float pr, float, int wmo) { return hasLightRainSignal(pr, wmo); }

static void buildWeatherInsight(char* out, size_t n, const WeatherCache& data) {
  if (!out || n == 0) return;
  if (data.aiInsight[0]) { strlcpy(out, data.aiInsight, n); return; }
  int first, last, count;
  int currentHour = -1;
  getLocalHourNow(currentHour);

  if (findEventRange(data, thunderPred, currentHour, first, last, count)) { snprintf(out, n, weatherLabel("Thunderstorms possible %s.","Mulig torden %s."), insightDayPart(first)); return; }
  if (findEventRange(data, snowPred, currentHour, first, last, count)) { snprintf(out, n, weatherLabel("Snow %s.","Sn\xF8 %s."), insightDayPart(first)); return; }
  if (findEventRange(data, heavyRainPred, currentHour, first, last, count)) { if (count > 1) snprintf(out, n, weatherLabel("Heavy rain %02d:00-%02d:00.","Kraftig regn %02d:00-%02d:00."), first, last); else snprintf(out, n, weatherLabel("Heavy rain around %02d:00.","Kraftig regn rundt %02d:00."), first); return; }
  if (findEventRange(data, fogPred, currentHour, first, last, count)) { snprintf(out, n, weatherLabel("Dense fog %s.","Tett t\xE5ke %s."), insightDayPart(first)); return; }
  if (findEventRange(data, strongWindPred, currentHour, first, last, count)) { snprintf(out, n, weatherLabel("Strong winds %s.","Kraftig vind %s."), insightDayPart(first)); return; }
  if (findEventRange(data, rainPred, currentHour, first, last, count)) { snprintf(out, n, weatherLabel("Rain %s.","Regn %s."), insightDayPart(first)); return; }
  out[0] = 0;
}

// -----------------------------------------------------------------------------
// Fetch weather through backend cache/dedupe layer
// -----------------------------------------------------------------------------
static const size_t WEATHER_MAX_BODY_BYTES = 32768;
static const size_t WEATHER_JSON_CAPACITY = 24576;
static const size_t WEATHER_FILTER_CAPACITY = 512;

static bool fetchWeatherPayload(const WeatherInstanceConfig& cfg, WeatherCache& out) {
  String url = String(BASE_URL) + "/api/weather/details?frame=1&compact=2&days=5&lat=";
  url += String(cfg.lat, 6);
  url += "&lon=";
  url += String(cfg.lon, 6);
  if (weatherNorwegian()) url += "&lang=no";

  int httpCode = 0;
  String body;
  bool ok = NetClient::httpGet(url, httpCode, body);
  if (!ok || httpCode != 200) {
    Serial.printf("[weather] fetch failed: ok=%d http=%d\n", ok ? 1 : 0, httpCode);
    return false;
  }

  Serial.printf("[weather] HTTP status=%d bytes=%d\n", httpCode, body.length());
  if (body.length() == 0 || body.length() > WEATHER_MAX_BODY_BYTES) {
    Serial.println("[weather] response size rejected");
    return false;
  }

  // Keep the JSON document off the task stack. The compact frame payload is
  // still several KB for 5 days of hourly data, and a 24 KB StaticJsonDocument
  // here can overflow/fragment the render task enough that weather only loads
  // on alternate refreshes. Allocate the parser buffer from heap and log both
  // the payload size and available heap so RAM failures are explicit.
  uint32_t heapBeforeParse = ESP.getFreeHeap();
  DynamicJsonDocument doc(WEATHER_JSON_CAPACITY);
  if (doc.capacity() == 0) {
    Serial.printf("[weather] json alloc failed: capacity=24576 heap=%u body=%d\n",
                  (unsigned)heapBeforeParse,
                  body.length());
    return false;
  }

  DynamicJsonDocument filter(WEATHER_FILTER_CAPACITY);
  if (filter.capacity() == 0) return false;
  filter["insight"] = true;
  filter["tomorrow_insight"] = true;
  filter["current"]["time"] = true;
  filter["current"]["temperature_2m"] = true;
  filter["current"]["relative_humidity_2m"] = true;
  filter["current"]["weather_code"] = true;
  filter["current"]["wind_speed_10m"] = true;
  filter["current"]["wind_direction_10m"] = true;
  filter["hourly"]["time"] = true;
  filter["hourly"]["temperature_2m"] = true;
  filter["hourly"]["weather_code"] = true;
  filter["hourly"]["wind_speed_10m"] = true;
  filter["hourly"]["precipitation"] = true;
  filter["hourly"]["precipitation_probability"] = true;
  filter["daily"]["time"] = true;
  filter["daily"]["temperature_2m_max"] = true;
  filter["daily"]["temperature_2m_min"] = true;
  filter["daily"]["weather_code"] = true;
  filter["daily"]["precipitation_sum"] = true;
  filter["daily"]["wind_speed_10m_max"] = true;
  filter["daily"]["sunrise"] = true;
  filter["daily"]["sunset"] = true;
  DeserializationError err = deserializeJson(doc, body, DeserializationOption::Filter(filter));
  uint32_t heapAfterParse = ESP.getFreeHeap();
  Serial.printf("[weather] heap before parse=%u after parse=%u docCap=%u\n",
                (unsigned)heapBeforeParse,
                (unsigned)heapAfterParse,
                (unsigned)doc.capacity());
  if (err) {
    Serial.printf("[weather] json err: %s body=%d heap=%u\n",
                  err.c_str(),
                  body.length(),
                  (unsigned)heapAfterParse);
    return false;
  }

  JsonObject current = doc["current"];
  if (current.isNull()) {
    Serial.println("[weather] invalid response shape: missing current object");
    return false;
  }
  JsonObject hourlyForValidation = doc["hourly"];
  JsonObject dailyForValidation = doc["daily"];
  bool missingRequired = false;
  auto requireField = [&](JsonObject obj, const char* objName, const char* field) {
    if (obj.isNull() || obj[field].isNull()) {
      Serial.printf("[weather] invalid response shape: missing %s.%s\n", objName, field);
      missingRequired = true;
    }
  };
  requireField(current, "current", "time");
  requireField(current, "current", "temperature_2m");
  requireField(current, "current", "weather_code");
  requireField(hourlyForValidation, "hourly", "time");
  requireField(hourlyForValidation, "hourly", "temperature_2m");
  requireField(hourlyForValidation, "hourly", "weather_code");
  requireField(hourlyForValidation, "hourly", "wind_speed_10m");
  requireField(hourlyForValidation, "hourly", "precipitation");
  requireField(dailyForValidation, "daily", "sunrise");
  requireField(dailyForValidation, "daily", "sunset");
  if (missingRequired) return false;

  out.tempC = current["temperature_2m"] | NAN;
  out.humidity = current["relative_humidity_2m"] | NAN;
  out.currentWmo = current["weather_code"] | -1;
  out.currentWindMs = current["wind_speed_10m"] | NAN;
  out.currentWindDirection = current["wind_direction_10m"] | NAN;
  out.currentPrecipProbability = NAN;

  out.hiC = NAN; out.loC = NAN; out.windMaxMs = NAN; out.precipMm = NAN;
  out.wmo = out.currentWmo;

  out.restValid = false;
  out.restHiC = NAN;
  out.restLoC = NAN;
  out.restWindMaxMs = NAN;
  out.restPrecipMm = NAN;
  out.restWmo = out.currentWmo;

  out.dayCount = 0;
  out.todayHourCount = 0;
  FrameText::normalizeUtf8ForDisplay(out.aiInsight, sizeof(out.aiInsight), doc["insight"] | "");
  FrameText::normalizeUtf8ForDisplay(out.tomorrowInsight, sizeof(out.tomorrowInsight), doc["tomorrow_insight"] | "");
  for (int i = 0; i < WeatherCache::MAX_DAYS; i++) out.days[i] = DayForecast();

  out.sunriseHHMM[0] = 0;
  out.sunsetHHMM[0]  = 0;

  JsonObject daily = doc["daily"];
  if (!daily.isNull()) {
    JsonArray sr = daily["sunrise"].as<JsonArray>();
    JsonArray ss = daily["sunset"].as<JsonArray>();
    if (!sr.isNull() && sr.size() > 0) extractHHMM(out.sunriseHHMM, sr[0] | "");
    if (!ss.isNull() && ss.size() > 0) extractHHMM(out.sunsetHHMM,  ss[0] | "");

    JsonArray dTime = daily["time"].as<JsonArray>();
    JsonArray dHi   = daily["temperature_2m_max"].as<JsonArray>();
    JsonArray dLo   = daily["temperature_2m_min"].as<JsonArray>();
    JsonArray dWmo  = daily["weather_code"].as<JsonArray>();
    JsonArray dWind = daily["wind_speed_10m_max"].as<JsonArray>();
    JsonArray dPr   = daily["precipitation_sum"].as<JsonArray>();

    int dailyN = (int)dTime.size();
    if (dailyN > WeatherCache::MAX_DAYS) dailyN = WeatherCache::MAX_DAYS;
    for (int di = 0; di < dailyN; di++) {
      DayForecast& day = out.days[di];
      const char* ymd = dTime[di] | "";
      if (ymd && strlen(ymd) >= 10) {
        copyYMD10(day.dateYMD, ymd);
      }
      day.hiC = (di < (int)dHi.size()) ? (dHi[di] | NAN) : NAN;
      day.loC = (di < (int)dLo.size()) ? (dLo[di] | NAN) : NAN;
      day.windMaxMs = (di < (int)dWind.size()) ? (dWind[di] | NAN) : NAN;
      day.precipMm = (di < (int)dPr.size()) ? (dPr[di] | 0.0f) : 0.0f;
      day.wmo = (di < (int)dWmo.size()) ? (dWmo[di] | out.currentWmo) : out.currentWmo;
      day.wmo = normalizeDisplayWmoForTemps(day.wmo, day.loC, day.hiC);
      day.valid = true;
    }
    out.dayCount = dailyN;
  }

  JsonObject hourly = doc["hourly"];
  if (!hourly.isNull()) {
    JsonArray timeArr = hourly["time"].as<JsonArray>();
    JsonArray tArr    = hourly["temperature_2m"].as<JsonArray>();
    JsonArray wmoArr  = hourly["weather_code"].as<JsonArray>();
    JsonArray windArr = hourly["wind_speed_10m"].as<JsonArray>();
    JsonArray prArr   = hourly["precipitation"].as<JsonArray>();
    JsonArray probabilityArr = hourly["precipitation_probability"].as<JsonArray>();

    const int N = (int)timeArr.size();
    const int START_H = 0;
    const int END_H   = 24;

    char dates[WeatherCache::MAX_DAYS][11] = {{0}};
    int dateCount = 0;

    struct WmoCount { int wmo; int count; };
    WmoCount counts[WeatherCache::MAX_DAYS][16];
    int countsN[WeatherCache::MAX_DAYS] = {0,0,0,0,0};

    WmoCount restCounts[16];
    int restCountsN = 0;

    auto dayIndexForISO = [&](const char* iso) -> int {
      if (!iso || strlen(iso) < 10) return -1;
      char ymd[11]; copyYMD10(ymd, iso);

      for (int i = 0; i < dateCount; i++) {
        if (strcmp(dates[i], ymd) == 0) return i;
      }
      if (dateCount >= WeatherCache::MAX_DAYS) return -1;

      strlcpy(dates[dateCount], ymd, sizeof(dates[dateCount]));
      out.days[dateCount].valid = false;
      strlcpy(out.days[dateCount].dateYMD, ymd, sizeof(out.days[dateCount].dateYMD));
      countsN[dateCount] = 0;
      return dateCount++;
    };

    auto bumpWmo = [&](WmoCount* arr, int& arrN, int wmo) {
      for (int i = 0; i < arrN; i++) {
        if (arr[i].wmo == wmo) { arr[i].count++; return; }
      }
      if (arrN < 16) {
        arr[arrN].wmo = wmo;
        arr[arrN].count = 1;
        arrN++;
      }
    };

    auto chooseDominantWmo = [&](WmoCount* arr, int arrN, int fallbackWmo, float precipMm) -> int {
      int chosen = fallbackWmo;

      if (arrN > 0) {
        int bestWmo  = arr[0].wmo;
        int bestCnt  = arr[0].count;
        int bestRank = wmoSeverityRank(bestWmo);

        for (int i = 1; i < arrN; i++) {
          int w = arr[i].wmo;
          int c = arr[i].count;
          int r = wmoSeverityRank(w);
          if (c > bestCnt || (c == bestCnt && r > bestRank)) {
            bestWmo  = w;
            bestCnt  = c;
            bestRank = r;
          }
        }
        chosen = bestWmo;

        if (!isnan(precipMm) && precipMm > PRECIP_MEANINGFUL_MM) {
          int pWmo = -1;
          int pCnt = -1;
          int pRank = -1;

          for (int i = 0; i < arrN; i++) {
            int w = arr[i].wmo;
            int c = arr[i].count;
            if (!isPrecipWmo(w)) continue;

            int r = wmoSeverityRank(w);
            if (c > pCnt || (c == pCnt && r > pRank)) {
              pWmo = w;
              pCnt = c;
              pRank = r;
            }
          }

          if (pWmo >= 0) chosen = pWmo;
        }
      }

      return chosen;
    };

    bool anyDay[WeatherCache::MAX_DAYS] = {false,false,false,false,false};
    bool anyRestToday = false;

    const char* currentTimeIso = current["time"] | "";
    char currentYMD[11] = {0};
    int currentHour = -1;
    copyYMD10(currentYMD, currentTimeIso);
    parseHourFromIso8601(currentTimeIso, currentHour);

    for (int i = 0; i < N; i++) {
      const char* ts = timeArr[i] | "";
      int hour = -1;
      if (!parseHourFromIso8601(ts, hour)) continue;
      if (hour < START_H || hour >= END_H) continue;

      int di = dayIndexForISO(ts);
      if (di < 0 || di >= WeatherCache::MAX_DAYS) continue;

      float temp = (i < (int)tArr.size())    ? (tArr[i]    | NAN) : NAN;
      float wind = (i < (int)windArr.size()) ? (windArr[i] | NAN) : NAN;
      float pr   = (i < (int)prArr.size())   ? (prArr[i]   | NAN) : NAN;
      int   wmo  = (i < (int)wmoArr.size())  ? (wmoArr[i]  | -1)  : -1;

      // Open-Meteo's hourly arrays share timestamps. Preserve the probability
      // for the current applicable hour; precipitation millimetres are never a
      // percentage fallback.
      const bool sameDateAsCurrent = strlen(ts) >= 10 && currentYMD[0] &&
                                     strncmp(ts, currentYMD, 10) == 0;
      if (sameDateAsCurrent && hour == currentHour && i < (int)probabilityArr.size()) {
        const float probability = probabilityArr[i] | NAN;
        if (!isnan(probability) && probability >= 0.0f && probability <= 100.0f) {
          out.currentPrecipProbability = probability;
        }
      }

      DayForecast& day = out.days[di];

      // Hourly observations are the canonical aggregate whenever present.
      // Do not add them on top of Open-Meteo's already-aggregated daily sum.
      if (!anyDay[di]) day.precipMm = 0.0f;

      if (!isnan(temp)) {
        if (!anyDay[di]) { day.loC = temp; day.hiC = temp; }
        else {
          if (temp < day.loC) day.loC = temp;
          if (temp > day.hiC) day.hiC = temp;
        }
      }

      if (!isnan(wind)) {
        if (isnan(day.windMaxMs) || wind > day.windMaxMs) day.windMaxMs = wind;
      }

      if (!isnan(pr) && pr > 0) {
        if (isnan(day.precipMm)) day.precipMm = 0.0f;
        day.precipMm += pr;
      }

      if (wmo >= 0) bumpWmo(counts[di], countsN[di], wmo);
      anyDay[di] = true;

      if (sameDateAsCurrent && out.todayHourCount < WeatherCache::MAX_TODAY_HOURS) {
        int j = out.todayHourCount++;
        out.todayHour[j] = hour;
        out.todayTempC[j] = temp;
        out.todayPrecipMm[j] = pr;
        out.todayWindMs[j] = wind;
        out.todayWmo[j] = wmo;
      }
      bool isRestOfToday = sameDateAsCurrent && currentHour >= 0 && hour >= currentHour;

      if (isRestOfToday) {
        if (!isnan(temp)) {
          if (!anyRestToday) {
            out.restLoC = temp;
            out.restHiC = temp;
          } else {
            if (temp < out.restLoC) out.restLoC = temp;
            if (temp > out.restHiC) out.restHiC = temp;
          }
        }

        if (!isnan(wind)) {
          if (isnan(out.restWindMaxMs) || wind > out.restWindMaxMs) out.restWindMaxMs = wind;
        }

        if (!isnan(pr) && pr > 0) {
          if (isnan(out.restPrecipMm)) out.restPrecipMm = 0.0f;
          out.restPrecipMm += pr;
        }

        if (wmo >= 0) bumpWmo(restCounts, restCountsN, wmo);
        anyRestToday = true;
      }
    }

    int hourlyDayCount = dateCount;
    if (hourlyDayCount > out.dayCount) out.dayCount = hourlyDayCount;

    for (int di = 0; di < hourlyDayCount; di++) {
      DayForecast& day = out.days[di];
      if (!anyDay[di]) continue;

      day.valid = true;
      if (isnan(day.precipMm)) day.precipMm = 0.0f;

      day.wmo = chooseDominantWmo(counts[di], countsN[di], out.currentWmo, day.precipMm);
      day.wmo = normalizeDisplayWmoForTemps(day.wmo, day.loC, day.hiC);
    }

    if (out.dayCount > 0 && out.days[0].valid) {
      out.hiC = out.days[0].hiC;
      out.loC = out.days[0].loC;
      out.windMaxMs = out.days[0].windMaxMs;
      out.precipMm  = out.days[0].precipMm;
      out.wmo       = normalizeDisplayWmoForTemps(out.days[0].wmo, out.days[0].loC, out.days[0].hiC);
    }

    if (anyRestToday) {
      out.restValid = true;
      if (isnan(out.restPrecipMm)) out.restPrecipMm = 0.0f;
      out.restWmo = chooseDominantWmo(restCounts, restCountsN, out.currentWmo, out.restPrecipMm);
      out.restWmo = normalizeDisplayWmoForTemps(out.restWmo, out.restLoC, out.restHiC);
    } else {
      out.restValid = false;
      out.restHiC = out.hiC;
      out.restLoC = out.loC;
      out.restWindMaxMs = out.windMaxMs;
      out.restPrecipMm = out.precipMm;
      out.restWmo = out.wmo;
    }
  }

  strlcpy(out.condition, conditionFromWmo(out.wmo), sizeof(out.condition));
  return true;
}

static void tick(int idx) {
  WeatherInstanceConfig& cfg = g_inst[idx];
  WeatherCache& cache = g_cache[idx];

  if (cfg.lat == 0 || cfg.lon == 0) return;

  uint32_t now = millis();
  bool needs = (!cache.valid) || ((now - cache.fetchedAtMs) > cfg.refreshMs);
  if (!needs) return;

  WeatherCache fresh = cache;
  if (fetchWeatherPayload(cfg, fresh)) {
    fresh.valid = true;
    fresh.fetchedAtMs = now;
    cache = fresh;
  }
}

// -----------------------------------------------------------------------------
// Defaults + apply FrameConfig
// -----------------------------------------------------------------------------
static void ensureDefaultsOnce() {
  static bool inited = false;
  if (inited) return;
  inited = true;

  for (int i = 0; i < MAX_INSTANCES; i++) {
    g_inst[i] = WeatherInstanceConfig();
    g_inst[i].id = (uint8_t)(i + 1);
    g_cache[i] = WeatherCache();
  }
}

static bool cfgChanged(const WeatherInstanceConfig& oldCfg,
                       float lat, float lon,
                       const char* label,
                       const char* units,
                       uint32_t refreshMs,
                       bool showHiLo,
                       bool showCondition) {
  if (fabsf(oldCfg.lat - lat) > 0.00001f) return true;
  if (fabsf(oldCfg.lon - lon) > 0.00001f) return true;
  if (strcmp(oldCfg.label, label ? label : "") != 0) return true;
  if (strcmp(oldCfg.units, units ? units : "") != 0) return true;
  if (oldCfg.refreshMs != refreshMs) return true;
  if (oldCfg.showHiLo != showHiLo) return true;
  if (oldCfg.showCondition != showCondition) return true;
  return false;
}

static WeatherInstanceConfig makeInactiveWeatherInstance(uint8_t id) {
  WeatherInstanceConfig cfg;
  cfg.id = id;
  cfg.lat = 0.0f;
  cfg.lon = 0.0f;
  cfg.label[0] = 0;
  strlcpy(cfg.units, "metric", sizeof(cfg.units));
  cfg.refreshMs = 1800000UL;
  cfg.showHiLo = true;
  cfg.showCondition = true;
  return cfg;
}

static void applyConfigFromFrameConfig() {
  if (!g_cfg) return;

  ensureDefaultsOnce();

  static bool previousNorwegian = false;
  const bool languageChanged = previousNorwegian != weatherNorwegian();
  previousNorwegian = weatherNorwegian();
  WeatherInstanceConfig oldInst[MAX_INSTANCES];
  for (int i = 0; i < MAX_INSTANCES; i++) {
    oldInst[i] = g_inst[i];
    g_inst[i] = makeInactiveWeatherInstance((uint8_t)(i + 1));
  }

  for (int i = 0; i < (int)g_cfg->weatherCount && i < MAX_INSTANCES; i++) {
    const WeatherModuleConfig& src = g_cfg->weather[i];
    if (src.id < 1) continue;

    int idx = instIndex(src.id);
    WeatherInstanceConfig& dst = g_inst[idx];
    const WeatherInstanceConfig& oldCfg = oldInst[idx];

    char labelLatin1[40] = {0};
    if (src.label[0]) utf8ToLatin1(labelLatin1, sizeof(labelLatin1), src.label);

    const char* unitsIn = src.units[0] ? src.units : "metric";

    bool changed = languageChanged || cfgChanged(oldCfg,
                              src.lat,
                              src.lon,
                              labelLatin1,
                              unitsIn,
                              src.refreshMs,
                              src.showHiLo,
                              src.showCondition);

    dst.id  = src.id;
    dst.lat = src.lat;
    dst.lon = src.lon;
    strlcpy(dst.label, labelLatin1, sizeof(dst.label));
    strlcpy(dst.units, unitsIn, sizeof(dst.units));
    dst.refreshMs     = src.refreshMs;
    dst.showHiLo      = src.showHiLo;
    dst.showCondition = src.showCondition;

    if (changed) {
      g_cache[idx] = WeatherCache();
    }
  }
}

// -----------------------------------------------------------------------------
// Rendering helpers for wind/precip strings
// -----------------------------------------------------------------------------
static void buildWindStr(char* out, size_t n, float windMaxMs) {
  if (!out || n == 0) return;
  if (!isnan(windMaxMs) && windMaxMs > 0.20f) {
    int w = (int)lroundf(windMaxMs);
    snprintf(out, n, weatherLabel("Wind up to %d m/s","Vind opptil %d m/s"), w);
  } else {
    strlcpy(out, weatherLabel("Calm winds","Rolig vind"), n);
  }
}

// -----------------------------------------------------------------------------
// Rendering
// -----------------------------------------------------------------------------

// Only use tomorrow's dated forecast after 20:00 local time. Stale weather
// caches must not be labeled as tomorrow.
static bool shouldShowTomorrowForecast(const WeatherCache& data) {
  if (data.dayCount < 2 || !data.days[1].valid || !data.tomorrowInsight[0] ||
      isnan(data.days[1].loC) || isnan(data.days[1].hiC)) return false;
  struct tm localNow;
  if (!getLocalTime(&localNow, 10) || localNow.tm_hour < 20) return false;
  char todayYmd[11] = {0};
  if (!strftime(todayYmd, sizeof(todayYmd), "%Y-%m-%d", &localNow)) return false;
  if (strcmp(data.days[0].dateYMD, todayYmd) != 0) return false;
  localNow.tm_mday += 1;
  localNow.tm_hour = 12;
  localNow.tm_min = 0;
  localNow.tm_sec = 0;
  localNow.tm_isdst = -1;
  mktime(&localNow);
  char tomorrowYmd[11] = {0};
  if (!strftime(tomorrowYmd, sizeof(tomorrowYmd), "%Y-%m-%d", &localNow)) return false;
  return strcmp(data.days[1].dateYMD, tomorrowYmd) == 0;
}
static void drawTomorrowWeatherLabel(const Cell& c, uint16_t ink) {
  drawTextCenteredAt(c.x + c.w / 2, c.y + 13, weatherLabel("Tomorrow","I morgen"), FONT_B9, ink);
}

static void renderSmall(const Cell& c,
                        const WeatherInstanceConfig& cfg,
                        const WeatherCache& data) {
  uint16_t ink = Theme::ink();
  auto& d = DisplayCore::get();

  if (!data.valid) {
    drawCenteredBox(c.x, c.y, c.w, c.h, weatherLabel("Weather unavailable","V\xE6r utilgjengelig"), FONT_B12, ink);
    return;
  }

  char locationName[48] = {0};
  getDisplayLocationName(cfg, locationName, sizeof(locationName));

  const bool useTomorrow = shouldShowTomorrowForecast(data);
  const bool useRest = !useTomorrow && data.restValid;
  const DayForecast& nextDay = data.days[1];
  float smallHiC     = useTomorrow ? nextDay.hiC : (useRest ? data.restHiC : data.hiC);
  float smallLoC     = useTomorrow ? nextDay.loC : (useRest ? data.restLoC : data.loC);
  float smallWindMax = useTomorrow ? nextDay.windMaxMs : (useRest ? data.restWindMaxMs : data.windMaxMs);
  float smallPrecip  = useTomorrow ? nextDay.precipMm : (useRest ? data.restPrecipMm : data.precipMm);
  int   smallWmo     = useTomorrow ? nextDay.wmo : (useRest ? data.restWmo : data.wmo);

  const int gap = 18;
  const int dividerW = 1;
  const float EPS_WIND = 0.20f;

  char tempRange[28] = {0};
  if (cfg.showHiLo && !isnan(smallLoC) && !isnan(smallHiC)) {
    float lo = smallLoC, hi = smallHiC;
    const char* suf = "C";
    if (cfg.units && strcmp(cfg.units, "imperial") == 0) {
      lo = (smallLoC * 9.0f / 5.0f) + 32.0f;
      hi = (smallHiC * 9.0f / 5.0f) + 32.0f;
      suf = "F";
    }
    int l = (int)lroundf(lo);
    int h = (int)lroundf(hi);
    snprintf(tempRange, sizeof(tempRange), "%d to %d\xB0%s", l, h, suf);
  } else {
    formatTemp(tempRange, sizeof(tempRange), useTomorrow ? smallHiC : data.tempC, cfg.units);
  }

  char windStr[32] = {0};
  if (!isnan(smallWindMax) && smallWindMax > EPS_WIND) {
    int w = (int)lroundf(smallWindMax);
    snprintf(windStr, sizeof(windStr), weatherLabel("Wind up to %d m/s","Vind opptil %d m/s"), w);
  } else {
    strlcpy(windStr, weatherLabel("Calm winds","Rolig vind"), sizeof(windStr));
  }

  char rainStr[24] = {0};
  buildPrecipStr(rainStr, sizeof(rainStr), smallPrecip, smallWmo, smallLoC, smallHiC);

  int16_t lx1, ly1; uint16_t lw, lh;
  const char* heading = useTomorrow ? weatherLabel("Tomorrow","I morgen") : locationName;
  measureText(heading, FONT_B12, lx1, ly1, lw, lh);

  int16_t x1, y1;
  uint16_t wTemp, hTemp, wWind, hWind, wRain, hRain;
  measureText(tempRange, FONT_B12, x1, y1, wTemp, hTemp);
  measureText(windStr,  FONT_B12, x1, y1, wWind, hWind);
  measureText(rainStr,  FONT_B12, x1, y1, wRain, hRain);

  int totalLineW = (int)wTemp + gap + dividerW + gap
                 + (int)wWind + gap + dividerW + gap
                 + (int)wRain;

  int16_t fy1; uint16_t fh;
  fontBoxMetrics(FONT_B12, fy1, fh);

  const int underlineGap = 4;
  const int underlineH = 2;
  const int lineGap = 20;

  int totalH = (int)lh + underlineGap + underlineH + lineGap + (int)fh;
  int topY = c.y + (c.h - totalH) / 2;

  int titleBaseline = topY - ly1;

  drawTextCenteredAt(c.x + c.w / 2, titleBaseline, heading, FONT_B12, ink);

  {
    int underlineY = topY + (int)lh + underlineGap;
    int underlineX = c.x + c.w / 2 - (int)lw / 2;
    d.fillRect(underlineX, underlineY, (int)lw, underlineH, ink);
  }

  int lineBaseline = topY + (int)lh + underlineGap + underlineH + lineGap - fy1;

  int contentW = (int)lroundf(c.w * 0.95f);
  int contentX = c.x + (c.w - contentW) / 2;
  int startX = contentX + (contentW - totalLineW) / 2;

  int cx = startX;
  drawLeft(cx, lineBaseline, tempRange, FONT_B12, ink);
  cx += (int)wTemp + gap;

  drawDividerAtX(cx, lineBaseline, FONT_B12, ink);
  cx += dividerW + gap;

  drawLeft(cx, lineBaseline, windStr, FONT_B12, ink);
  cx += (int)wWind + gap;

  drawDividerAtX(cx, lineBaseline, FONT_B12, ink);
  cx += dividerW + gap;

  drawLeft(cx, lineBaseline, rainStr, FONT_B12, ink);
}

static void renderMedium(const Cell& c,
                         const WeatherInstanceConfig& cfg,
                         const WeatherCache& data) {
  uint16_t ink = Theme::ink();
  auto& d = DisplayCore::get();

  if (!data.valid) {
    drawCenteredBox(c.x, c.y, c.w, c.h, weatherLabel("Weather unavailable","V\xE6r utilgjengelig"), FONT_B12, ink);
    return;
  }

  const bool useTomorrow = shouldShowTomorrowForecast(data);
  const bool useRest = !useTomorrow && data.restValid;
  const DayForecast& nextDay = data.days[1];
  float medHiC      = useTomorrow ? nextDay.hiC : (useRest ? data.restHiC : data.hiC);
  float medLoC      = useTomorrow ? nextDay.loC : (useRest ? data.restLoC : data.loC);
  float medWindMax  = useTomorrow ? nextDay.windMaxMs : (useRest ? data.restWindMaxMs : data.windMaxMs);
  float medPrecip   = useTomorrow ? nextDay.precipMm : (useRest ? data.restPrecipMm : data.precipMm);
  int   medWmo      = useTomorrow ? nextDay.wmo : (useRest ? data.restWmo : data.wmo);

  char loBuf[16] = {0};
  char hiBuf[16] = {0};
  if (cfg.showHiLo && !isnan(medLoC) && !isnan(medHiC)) {
    formatTemp(loBuf, sizeof(loBuf), medLoC, cfg.units);
    formatTemp(hiBuf, sizeof(hiBuf), medHiC, cfg.units);
  } else {
    formatTemp(loBuf, sizeof(loBuf), useTomorrow ? medHiC : data.tempC, cfg.units);
    strlcpy(hiBuf, loBuf, sizeof(hiBuf));
  }

  char windStr[32] = {0};
  buildWindStr(windStr, sizeof(windStr), medWindMax);

  char precipStr[24] = {0};
  buildPrecipStr(precipStr, sizeof(precipStr), medPrecip, medWmo, medLoC, medHiC);

  char insightStr[96] = {0};
  if (!useTomorrow) buildWeatherInsight(insightStr, sizeof(insightStr), data);

  int16_t b12Y1; uint16_t b12H;
  int16_t b9Y1;  uint16_t b9H;
  fontBoxMetrics(FONT_B12, b12Y1, b12H);
  fontBoxMetrics(FONT_B9,  b9Y1,  b9H);

  int16_t lx1, ly1; uint16_t lw, lh;
  int16_t rx1, ry1; uint16_t rw, rh;
  measureText(loBuf, FONT_B12, lx1, ly1, lw, lh);
  measureText(hiBuf, FONT_B12, rx1, ry1, rw, rh);

  const int topPad = 20;
  const int mmGap = 10;
  const int dividerW = 1;
  const int tempUnderlineGap = 4;
  const int tempUnderlineH = 2;

  int totalTempW = (int)lw + mmGap + dividerW + mmGap + (int)rw;
  int tempStartX = c.x + (c.w - totalTempW) / 2;
  int tempTop = c.y + topPad;
  int tempBaseline = tempTop - b12Y1;

  // The title uses the existing temperature row, so no new height is added.
  int topHeaderWidth = totalTempW;
  if (useTomorrow) {
    int16_t x1, y1; uint16_t tomorrowWidth, tomorrowHeight;
    measureText(weatherLabel("Tomorrow","I morgen"), FONT_B12, x1, y1, tomorrowWidth, tomorrowHeight);
    topHeaderWidth = (int)tomorrowWidth;
    drawTextCenteredAt(c.x + c.w / 2, tempBaseline, weatherLabel("Tomorrow","I morgen"), FONT_B12, ink);
  } else {
    int tx = tempStartX;
    drawLeft(tx, tempBaseline, loBuf, FONT_B12, ink);
    tx += (int)lw + mmGap;
    drawDividerAtXShort(tx, tempBaseline, FONT_B12, ink);
    tx += dividerW + mmGap;
    drawLeft(tx, tempBaseline, hiBuf, FONT_B12, ink);
  }

  int tempUnderlineY = tempTop + (int)b12H + tempUnderlineGap;
  d.fillRect(c.x + (c.w - topHeaderWidth) / 2,
             tempUnderlineY, topHeaderWidth, tempUnderlineH, ink);

  const int bottomPad = 35;
  const int gapWindToPrecip = 5;
  const int gapIconToWind = 10;
  const int gapInsightToIcon = 10;
  const int gapTempToInsight = 10 + tempUnderlineGap + tempUnderlineH;

  int precipBaseline = c.y + c.h - bottomPad - b9Y1;
  int precipTop      = precipBaseline + b9Y1;

  int windTop        = precipTop - gapWindToPrecip - (int)b9H;
  int windBaseline   = windTop - b9Y1;

  if (useTomorrow) {
    // Use the former wind/rain area for a guaranteed, max-two-line
    // Good to know summary of tomorrow's full-day forecast.
    drawWrappedTextBox(c.x + 10, windTop - 4, c.w - 20,
                       precipTop + (int)b9H - windTop + 7,
                       data.tomorrowInsight, FONT_B9, ink, 1);
  } else {
    drawTextCenteredAt(c.x + c.w / 2, windBaseline, windStr, FONT_B9, ink);
    drawTextCenteredAt(c.x + c.w / 2, precipBaseline, precipStr, FONT_B9, ink);
  }

  int insightTop = tempTop + (int)b12H + gapTempToInsight;
  int iconBottomLimit = windTop - gapIconToWind;
  const bool hasInsight = useTomorrow || insightStr[0] != 0;

  int availableMidH = iconBottomLimit - insightTop;
  if (availableMidH < 30) availableMidH = 30;

  int insightBlockH = 0;
  int iconRegionTop = insightTop;
  if (hasInsight) {
    insightBlockH = (int)lroundf((float)availableMidH * 0.34f);
    if (insightBlockH < 18) insightBlockH = 18;
    if (insightBlockH > 34) insightBlockH = 34;

    if (useTomorrow) {
      // Min/max move to the old insight region, leaving the icon in its
      // usual area below. Keep the same font as the original temperature row.
      int16_t minY1; uint16_t minH;
      fontBoxMetrics(FONT_B12, minY1, minH);
      int movedBaseline = insightTop + (insightBlockH - (int)minH) / 2 - minY1;
      int tx = tempStartX;
      drawLeft(tx, movedBaseline, loBuf, FONT_B12, ink);
      tx += (int)lw + mmGap;
      drawDividerAtXShort(tx, movedBaseline, FONT_B12, ink);
      tx += dividerW + mmGap;
      drawLeft(tx, movedBaseline, hiBuf, FONT_B12, ink);
    } else {
      drawWrappedTextBox(
        c.x + 12,
        insightTop,
        c.w - 24,
        insightBlockH,
        insightStr,
        FONT_B9,
        ink,
        0
      );
    }

    iconRegionTop = insightTop + insightBlockH + gapInsightToIcon;
  }

  int iconRegionH = iconBottomLimit - iconRegionTop;
  if (iconRegionH < 22) iconRegionH = 22;

  int iconSize = iconRegionH;
  int maxByW = c.w - 24;
  if (iconSize > maxByW) iconSize = maxByW;

  // The partly-cloudy icon draws the sun high/right, with its top ray extending
  // slightly above the nominal icon square. When the insight text is omitted the
  // medium weather tile lets the icon use the whole middle band, so reserve a
  // little headroom on physical frames to keep that ray clear of the temp row.
  const bool partlyCloudyIcon = (medWmo == 1 || medWmo == 2);
  int iconTopHeadroom = (!hasInsight && partlyCloudyIcon)
    ? (int)ceilf((float)iconSize * 0.16f)
    : 0;
  if (iconSize + iconTopHeadroom > iconRegionH) {
    iconSize = iconRegionH - iconTopHeadroom;
  }
  if (iconSize < 36) iconSize = 36;

  int iconCy = iconRegionTop + iconTopHeadroom + iconSize / 2;
  int minIconTop = iconRegionTop + iconTopHeadroom;
  int iconTop = iconCy - iconSize / 2;
  if (iconTop < minIconTop) {
    iconTop = minIconTop;
    iconCy = iconTop + iconSize / 2;
  }

  ModuleIcons::drawWeatherIcon(c.x + c.w / 2, iconCy, iconSize, medWmo);
}

static void renderMiniDay(int x, int y, int w, int h,
                          const char* dayLabel,
                          const DayForecast& day,
                          const WeatherInstanceConfig& cfg,
                          uint16_t ink,
                          int headerShiftY = 0) {
  char windLine[32] = {0};
  char precipLine[24] = {0};

  if (day.valid) {
    buildWindStr(windLine, sizeof(windLine), day.windMaxMs);
    buildPrecipStr(precipLine, sizeof(precipLine), day.precipMm, day.wmo, day.loC, day.hiC);
  } else {
    strlcpy(windLine, weatherLabel("Calm winds","Rolig vind"), sizeof(windLine));
    strlcpy(precipLine, weatherLabel("Mostly dry","Mest t\xF8rt"), sizeof(precipLine));
  }

  char loBuf[12] = {0};
  char hiBuf[12] = {0};
  if (day.valid && !isnan(day.loC) && !isnan(day.hiC)) {
    formatTemp(loBuf, sizeof(loBuf), day.loC, cfg.units);
    formatTemp(hiBuf, sizeof(hiBuf), day.hiC, cfg.units);
  } else {
    strlcpy(loBuf, "--", sizeof(loBuf));
    strlcpy(hiBuf, "--", sizeof(hiBuf));
  }

  int16_t dayY1;   uint16_t dayTextH;
  int16_t tempY1;  uint16_t tempTextH;
  int16_t infoY1;  uint16_t infoTextH;
  fontBoxMetrics(FONT_B12, dayY1,  dayTextH);
  fontBoxMetrics(FONT_B12, tempY1, tempTextH);
  fontBoxMetrics(FONT_B9,  infoY1, infoTextH);

  const int dayBoxH    = 16;
  const int tempBoxH   = (int)tempTextH;
  const int windBoxH   = 14;
  const int precipBoxH = 14;

  const int topGap          = 25;
  const int gapTempToWind   = 10;
  const int gapWindToPrecip = 5;
  const int bottomGap       = 20;

  int precipBaseline = y + h - bottomGap - infoY1;
  int precipTop      = precipBaseline + infoY1;

  int windTop        = precipTop - gapWindToPrecip - windBoxH;
  int windBaseline   = windTop - infoY1;

  int tempTop        = windTop - gapTempToWind - tempBoxH;
  int tempBaseline   = tempTop - tempY1;

  int dayTop         = y + topGap + headerShiftY;
  int dayBaseline    = dayTop - dayY1;

  int middleTop      = dayTop + dayBoxH;
  int middleBottom   = tempTop;
  int middleH        = middleBottom - middleTop;
  if (middleH < 12) middleH = 12;

  int iconSize = (int)lroundf((float)w * 0.46f);
  if (iconSize > w - 18) iconSize = w - 18;
  if (iconSize > middleH) iconSize = middleH;
  if (iconSize < 16) iconSize = 16;

  int iconGap = middleH - iconSize;
  if (iconGap < 0) iconGap = 0;

  int iconTop = middleTop + iconGap / 2;
  int iconCy  = iconTop + iconSize / 2;
  int iconCx  = x + w / 2;

  int wmo = day.valid ? day.wmo : -1;

  int16_t lx1, ly1; uint16_t lw, lh;
  int16_t rx1, ry1; uint16_t rw, rh;
  measureText(loBuf, FONT_B12, lx1, ly1, lw, lh);
  measureText(hiBuf, FONT_B12, rx1, ry1, rw, rh);

  const int gap = 6;
  const int dividerW2 = 1;
  int totalTempW = (int)lw + gap + dividerW2 + gap + (int)rw;
  int tempStartX = x + (w - totalTempW) / 2;

  drawCenteredBox(x, dayTop, w, dayBoxH, dayLabel, FONT_B12, ink);

  ModuleIcons::drawWeatherIcon(iconCx, iconCy, iconSize, wmo);

  int cx = tempStartX;
  drawLeft(cx, tempBaseline, loBuf, FONT_B12, ink);
  cx += (int)lw + gap;
  drawDividerAtXShort(cx, tempBaseline, FONT_B12, ink);
  cx += dividerW2 + gap;
  drawLeft(cx, tempBaseline, hiBuf, FONT_B12, ink);

  drawCenteredBox(x, windTop,   w, windBoxH,   windLine,   FONT_B9, ink);
  drawCenteredBox(x, precipTop, w, precipBoxH, precipLine, FONT_B9, ink);
}

static void renderLargeXL(const Cell& c,
                          const WeatherInstanceConfig& cfg,
                          const WeatherCache& data) {
  uint16_t ink = Theme::ink();
  auto& d = DisplayCore::get();

  if (!data.valid) {
    drawCenteredBox(c.x, c.y, c.w, c.h, weatherLabel("Weather unavailable","V\xE6r utilgjengelig"), FONT_B12, ink);
    return;
  }

  const bool isXL = (c.size == CELL_XL);

  if (!isXL) {
    char locationName[48] = {0};
    getDisplayLocationName(cfg, locationName, sizeof(locationName));

    const int topPad = 22;
    const int titleUnderlineGap = 4;
    const int titleUnderlineH = 2;

    int16_t stx1, sty1; uint16_t stw, sth;
    measureText(locationName, FONT_B12, stx1, sty1, stw, sth);

    int titleBaseline = c.y + topPad - sty1;
    drawTextCenteredAt(c.x + c.w / 2, titleBaseline, locationName, FONT_B12, ink);

    int titleUnderlineY = (titleBaseline + sty1) + (int)sth + titleUnderlineGap;
    int titleUnderlineX = c.x + c.w / 2 - (int)stw / 2;
    d.fillRect(titleUnderlineX, titleUnderlineY, (int)stw, titleUnderlineH, ink);

    int regionTop = titleUnderlineY + titleUnderlineH + 10;
    int regionBot = c.y + c.h - 10;
    int regionH   = regionBot - regionTop;
    if (regionH < 90) return;

    const int cols = 4;
    int baseColW = c.w / cols;
    int extra = c.w - baseColW * cols;

    int16_t dayY1;   uint16_t dayTextH;
    int16_t tempY1;  uint16_t tempTextH;
    int16_t infoY1;  uint16_t infoTextH;
    fontBoxMetrics(FONT_B12, dayY1,  dayTextH);
    fontBoxMetrics(FONT_B12, tempY1, tempTextH);
    fontBoxMetrics(FONT_B9,  infoY1, infoTextH);

    const int dayBoxH    = 16;
    const int tempBoxH   = (int)tempTextH;
    const int windBoxH   = 14;
    const int precipBoxH = 14;

    const int topGap          = 16;
    const int gapTempToWind   = 10;
    const int gapWindToPrecip = 8;
    const int bottomGap       = 14;
    const int tempShiftDown   = 4;

    int sharedDividerTop = regionTop;
    int sharedDividerBottom = regionBot;

    for (int i = 0; i < 4; i++) {
      int colW = baseColW + ((i < extra) ? 1 : 0);

      int precipBaseline = regionTop + regionH - bottomGap - infoY1;
      int precipTop      = precipBaseline + infoY1;

      int windTop        = precipTop - gapWindToPrecip - windBoxH;

      int tempTopBase    = windTop - gapTempToWind - tempBoxH;
      int tempTop        = tempTopBase + tempShiftDown;

      int dayTop         = regionTop + topGap;
      int middleTop      = dayTop + dayBoxH;
      int middleBottom   = tempTopBase;
      int middleH        = middleBottom - middleTop;
      if (middleH < 12) middleH = 12;

      int iconSize = (int)lroundf((float)colW * 0.46f);
      if (iconSize > colW - 18) iconSize = colW - 18;
      if (iconSize > middleH)   iconSize = middleH;
      if (iconSize < 32)        iconSize = 32;

      int dividerTop = dayTop;
      int dividerBottom = precipTop + precipBoxH;

      (void)tempTop;
      (void)iconSize;

      if (i == 0 || dividerTop < sharedDividerTop) sharedDividerTop = dividerTop;
      if (i == 0 || dividerBottom > sharedDividerBottom) sharedDividerBottom = dividerBottom;
    }

    for (int i = 1; i < cols; i++) {
      int dx = c.x + i * baseColW + ((i <= extra) ? i : extra);
      int lineY = sharedDividerTop;
      int lineH = sharedDividerBottom - sharedDividerTop;
      if (lineH > 0) d.drawFastVLine(dx, lineY, lineH, ink);
    }

    for (int i = 0; i < 4; i++) {
      int colX = c.x + i * baseColW + ((i < extra) ? i : extra);
      int colW = baseColW + ((i < extra) ? 1 : 0);
      int colCx = colX + colW / 2;

      DayForecast day = {};
      if (i == 0) {
        if (!fillTodayRestForecast(data, day)) {
          if (i < data.dayCount) day = data.days[i];
        }
      } else {
        if (i < data.dayCount) day = data.days[i];
      }

      char dayLabel[12] = {0};
      if (i == 0) {
        strlcpy(dayLabel, weatherLabel("Today","I dag"), sizeof(dayLabel));
      } else if (day.dateYMD[0]) {
        int yy=0, mm=0, dd=0;
        if (parseYMDFromIso8601(day.dateYMD, yy, mm, dd)) {
          const char* wd = weekdayNameShort(weekdayIndex(yy, mm, dd));
          strlcpy(dayLabel, wd, sizeof(dayLabel));
        } else {
          strlcpy(dayLabel, "--", sizeof(dayLabel));
        }
      } else {
        strlcpy(dayLabel, "--", sizeof(dayLabel));
      }

      char loBuf[12] = {0};
      char hiBuf[12] = {0};
      if (day.valid && !isnan(day.loC) && !isnan(day.hiC)) {
        formatTemp(loBuf, sizeof(loBuf), day.loC, cfg.units);
        formatTemp(hiBuf, sizeof(hiBuf), day.hiC, cfg.units);
      } else {
        strlcpy(loBuf, "--", sizeof(loBuf));
        strlcpy(hiBuf, "--", sizeof(hiBuf));
      }

      char windLine[32] = {0};
      char precipLine[24] = {0};

      if (day.valid) {
        buildWindStr(windLine, sizeof(windLine), day.windMaxMs);
        buildPrecipStr(precipLine, sizeof(precipLine), day.precipMm, day.wmo, day.loC, day.hiC);
      } else {
        strlcpy(windLine, weatherLabel("Calm winds","Rolig vind"), sizeof(windLine));
        strlcpy(precipLine, weatherLabel("Mostly dry","Mest t\xF8rt"), sizeof(precipLine));
      }

      int precipBaseline = regionTop + regionH - bottomGap - infoY1;
      int precipTop      = precipBaseline + infoY1;

      int windTop        = precipTop - gapWindToPrecip - windBoxH;
      int windBaseline   = windTop - infoY1;

      int tempTopBase    = windTop - gapTempToWind - tempBoxH;
      int tempTop        = tempTopBase + tempShiftDown;
      int tempBaseline   = tempTop - tempY1;

      int dayTop         = regionTop + topGap;
      int dayBaseline    = dayTop - dayY1;

      int middleTop      = dayTop + dayBoxH;
      int middleBottom   = tempTopBase;
      int middleH        = middleBottom - middleTop;
      if (middleH < 12) middleH = 12;

      int iconSize = (int)lroundf((float)colW * 0.46f);
      if (iconSize > colW - 18) iconSize = colW - 18;
      if (iconSize > middleH)   iconSize = middleH;
      if (iconSize < 32)        iconSize = 32;

      int iconTop = middleTop + (middleH - iconSize) / 2;
      int iconCy  = iconTop + iconSize / 2;

      int16_t lx1, ly1; uint16_t lw, lh;
      int16_t rx1, ry1; uint16_t rw, rh;
      measureText(loBuf, FONT_B12, lx1, ly1, lw, lh);
      measureText(hiBuf, FONT_B12, rx1, ry1, rw, rh);

      const int gap = 6;
      const int dividerW2 = 1;
      int totalTempW = (int)lw + gap + dividerW2 + gap + (int)rw;
      int tempStartX = colX + (colW - totalTempW) / 2;

      drawCenteredBox(colX, dayTop, colW, dayBoxH, dayLabel, FONT_B12, ink);

      ModuleIcons::drawWeatherIcon(colCx, iconCy, iconSize, day.valid ? day.wmo : -1);

      int tx = tempStartX;
      drawLeft(tx, tempBaseline, loBuf, FONT_B12, ink);
      tx += (int)lw + gap;
      drawDividerAtXShort(tx, tempBaseline, FONT_B12, ink);
      tx += dividerW2 + gap;
      drawLeft(tx, tempBaseline, hiBuf, FONT_B12, ink);

      drawCenteredBox(colX, windTop,   colW, windBoxH,   windLine,   FONT_B9, ink);
      drawCenteredBox(colX, precipTop, colW, precipBoxH, precipLine, FONT_B9, ink);

      (void)dayBaseline;
    }

    return;
  }

  // ---------------------------------------------------------------------------
  // XL
  // ---------------------------------------------------------------------------
  const int topH = c.h / 2;
  const int botY = c.y + topH;
  const int botH = c.h - topH;

  {
    int divW = (int)lroundf((float)c.w * 0.95f);
    int divX = c.x + (c.w - divW) / 2;
    int divY = botY;
    d.drawFastHLine(divX, divY, divW, ink);
  }

  DayForecast today = {};
  if (!fillTodayRestForecast(data, today)) {
    if (data.dayCount > 0 && data.days[0].valid) today = data.days[0];
    else {
      today.valid = true;
      today.hiC = data.hiC;
      today.loC = data.loC;
      today.windMaxMs = data.windMaxMs;
      today.precipMm = data.precipMm;
      today.wmo = data.wmo;
    }
  }

  char nowBuf[16] = {0};
  char loBuf[16]  = {0};
  char hiBuf[16]  = {0};
  formatTemp(nowBuf, sizeof(nowBuf), data.tempC, cfg.units);
  formatTemp(loBuf,  sizeof(loBuf),  today.loC, cfg.units);
  formatTemp(hiBuf,  sizeof(hiBuf),  today.hiC, cfg.units);

  char humStr[20] = {0};
  if (!isnan(data.humidity)) snprintf(humStr, sizeof(humStr), "Humidity %d%%", (int)lroundf(data.humidity));
  else strlcpy(humStr, "Humidity --%", sizeof(humStr));

  char windStr[32] = {0};
  char precipStr[24] = {0};
  buildWindStr(windStr, sizeof(windStr), today.windMaxMs);
  buildPrecipStr(precipStr, sizeof(precipStr), today.precipMm, today.wmo, today.loC, today.hiC);

  char insightStr[96] = {0};
  buildWeatherInsight(insightStr, sizeof(insightStr), data);

  const int leftW   = c.w / 3;
  const int midW    = c.w / 3;
  const int rightW  = c.w - leftW - midW;

  const int leftX   = c.x;
  const int midX    = c.x + leftW;
  const int rightX  = midX + midW;

  int16_t fy9, fy18;
  uint16_t fh9, fh18;
  fontBoxMetrics(FONT_B9,  fy9,  fh9);
  fontBoxMetrics(FONT_B18, fy18, fh18);

  const char* title = weatherLabel("Today","I dag");
  const int headerH = 28;
  const int headerY = c.y + 14;
  const int underlineGap = 3;
  const int underlineThickness = 3;

  int16_t titleX1, titleY1;
  uint16_t titleW, titleH;
  measureText(title, FONT_B18, titleX1, titleY1, titleW, titleH);

  drawCenteredBox(midX, headerY, midW, headerH, title, FONT_B18, ink);

  int titleBottomY = 0;
  {
    int titleCellCenterY = headerY + headerH / 2;
    int titleBaselineY = titleCellCenterY - (int)titleH / 2 - (int)titleY1;
    int titleTopY = titleBaselineY + (int)titleY1;
    titleBottomY = titleTopY + (int)titleH;

    int underlineY = titleBottomY + underlineGap;
    int underlineX = midX + (midW - (int)titleW) / 2;

    for (int i = 0; i < underlineThickness; i++) {
      d.drawFastHLine(underlineX, underlineY + i, (int)titleW, ink);
    }
  }

  {
    int divTop = c.y + 54;
    int divBot = c.y + topH - 26;
    int divH = divBot - divTop;
    if (divH > 8) {
      d.drawFastVLine(midX, divTop, divH, ink);
      d.drawFastVLine(rightX, divTop, divH, ink);
    }
  }

  const int contentTop = titleBottomY + 12;
  const int contentBot = c.y + topH - 18;
  int contentH = contentBot - contentTop;
  if (contentH < 50) contentH = 50;

  // LEFT CELL ---------------------------------------------------------------
  {
    const int lineH = 16;
    const int rowGap = 4;
    const int mmGap = 6;
    const int dividerW2 = 1;

    int16_t lx1, ly1; uint16_t lw, lh;
    int16_t rx1, ry1; uint16_t rw, rh;
    measureText(loBuf, FONT_B9, lx1, ly1, lw, lh);
    measureText(hiBuf, FONT_B9, rx1, ry1, rw, rh);

    int totalTempW = (int)lw + mmGap + dividerW2 + mmGap + (int)rw;

    int totalBlockH =
        lineH + rowGap +
        lineH + rowGap +
        lineH + rowGap +
        lineH + rowGap +
        lineH;

    int blockTop = contentTop + (contentH - totalBlockH) / 2;
    int currentY = blockTop;

    int mmBaseline = currentY + (lineH - (int)fh9) / 2 - fy9;
    int mmStartX = leftX + (leftW - totalTempW) / 2;

    int tx = mmStartX;
    drawLeft(tx, mmBaseline, loBuf, FONT_B9, ink);
    tx += (int)lw + mmGap;
    drawDividerAtXShort(tx, mmBaseline, FONT_B9, ink);
    tx += dividerW2 + mmGap;
    drawLeft(tx, mmBaseline, hiBuf, FONT_B9, ink);

    currentY += lineH + rowGap;
    drawCenteredBox(leftX, currentY, leftW, lineH, windStr, FONT_B9, ink);

    currentY += lineH + rowGap;
    drawCenteredBox(leftX, currentY, leftW, lineH, precipStr, FONT_B9, ink);

    currentY += lineH + rowGap;
    drawSunRangeLine(leftX, currentY, leftW, lineH, data.sunriseHHMM, data.sunsetHHMM, ink, FONT_B9);

    currentY += lineH + rowGap;
    drawCenteredBox(leftX, currentY, leftW, lineH, humStr, FONT_B9, ink);
  }

  // MIDDLE CELL -------------------------------------------------------------
  {
    int iconSize = (int)lroundf((float)midW * 0.40f);
    int maxByW = midW - 28;
    if (iconSize > maxByW) iconSize = maxByW;
    if (iconSize < 40) iconSize = 40;

    int tempBoxH = (int)fh18 + 4;
    const int gapIconToTemp = 6;
    int combinedH = iconSize + gapIconToTemp + tempBoxH;

    if (combinedH > contentH) {
      iconSize = contentH - gapIconToTemp - tempBoxH;
      if (iconSize < 34) iconSize = 34;
      combinedH = iconSize + gapIconToTemp + tempBoxH;
    }

    int blockTop = contentTop + (contentH - combinedH) / 2;
    int iconTop = blockTop - 4;
    int iconCy = iconTop + iconSize / 2;
    int iconCx = midX + midW / 2;

    ModuleIcons::drawWeatherIcon(iconCx, iconCy, iconSize, today.wmo);

    int nowY = iconTop + iconSize + gapIconToTemp;
    drawCenteredBox(midX, nowY, midW, tempBoxH, nowBuf, FONT_B18, ink);
  }

  // RIGHT CELL --------------------------------------------------------------
  {
    drawWrappedTextBox(
      rightX,
      contentTop,
      rightW,
      contentH,
      insightStr,
      FONT_B9,
      ink,
      5
    );
  }

  // BOTTOM 4 DAYS -----------------------------------------------------------
  const int cols = 4;
  int colW = c.w / cols;
  int extra = c.w - colW * cols;

  for (int i = 1; i < cols; i++) {
    int dx = c.x + i * colW;
    if (i <= extra) dx += i;
    d.drawFastVLine(dx, botY + 6, botH - 12, ink);
  }

  for (int i = 0; i < cols; i++) {
    int x = c.x + i * colW + ((i < extra) ? i : extra);
    int w = colW + ((i < extra) ? 1 : 0);

    int di = i + 1;
    DayForecast day = {};
    if (di < data.dayCount) day = data.days[di];

    char label[12] = {0};
    if (day.dateYMD[0]) {
      int yy=0, mm=0, dd=0;
      if (parseYMDFromIso8601(day.dateYMD, yy, mm, dd)) {
        const char* wd = weekdayNameShort(weekdayIndex(yy, mm, dd));
        strlcpy(label, wd, sizeof(label));
      } else {
        strlcpy(label, "--", sizeof(label));
      }
    } else {
      strlcpy(label, "--", sizeof(label));
    }

    renderMiniDay(x, botY + 4, w, botH - 8, label, day, cfg, ink, -6);
  }
}

// -----------------------------------------------------------------------------
// CELL_ADAPTIVE renderer
//
// Physical counterpart of app/lib/weatherResponsive.mjs.  The four anchor
// renderers below remain untouched; only non-anchor custom geometry enters
// this allocation-free renderer.
// -----------------------------------------------------------------------------
struct WeatherRect { int x, y, w, h; };

static const char* compassDirection(float degrees) {
  if (isnan(degrees)) return "";
  return FrameDisplayLocale::compass(weatherNorwegian(),(int)lroundf(degrees/45.0f));
}

static void renderAdaptiveWeatherLegacy(const Cell& c,
                                        const WeatherInstanceConfig& cfg,
                                        const WeatherCache& data) {
  const uint16_t ink = Theme::ink();
  if (!data.valid) {
    drawCenteredBox(c.x, c.y, c.w, c.h, weatherLabel("Weather unavailable","V\xE6r utilgjengelig"), FONT_B9, ink);
    return;
  }

  const int area = (int)c.colSpan * (int)c.rowSpan;
  // Studio orientation is physical, not inferred from logical grid spans.
  const float aspectRatio = c.h > 0 ? (float)c.w / (float)c.h : 1.0f;
  const bool landscape = aspectRatio > 1.12f;
  const bool portrait = aspectRatio < 0.88f;
  const bool showCondition = area >= 2 && cfg.showCondition && data.condition[0];
  const bool showRange = area >= 3 && cfg.showHiLo &&
      (!isnan(data.loC) || !isnan(data.hiC));
  const bool showWind = area >= 3 &&
      (!isnan(data.currentWindMs) || !isnan(data.currentWindDirection));
  const bool showProbability = area >= 4 && !isnan(data.currentPrecipProbability);
  const bool showLocation = area >= 3;
  const bool large = area >= 8 && c.h >= 300;
  int forecastRows = large ? (c.w >= 500 ? 4 : 3) : 0;
  const int availableForecast = data.dayCount > 1 ? data.dayCount - 1 : 0;
  if (forecastRows > availableForecast) forecastRows = availableForecast;
  char insight[96] = {0};
  buildWeatherInsight(insight, sizeof(insight), data);
  const bool showInsight = large && forecastRows == 0 && insight[0];
  const bool hasDetails = showRange || showWind || showProbability || showInsight;

  int pad = (int)lroundf((float)(c.w < c.h ? c.w : c.h) * 0.08f);
  if (pad < 9) pad = 9;
  if (pad > 18) pad = 18;
  WeatherRect inner = {c.x + pad, c.y + pad, c.w - 2 * pad, c.h - 2 * pad};
  int headerH = showLocation ? (int)lroundf(inner.h * 0.12f) : 0;
  if (headerH && headerH < 25) headerH = 25;
  if (headerH > 34) headerH = 34;
  int forecastH = forecastRows ? (int)lroundf(inner.h * 0.31f) : 0;
  if (forecastH && forecastH < 96) forecastH = 96;
  if (forecastH > 126) forecastH = 126;
  const int dividerGap = forecastH ? 10 : 0;
  WeatherRect primary = {inner.x, inner.y + headerH, inner.w,
                         inner.h - headerH - forecastH - dividerGap};
  WeatherRect details = {0, 0, 0, 0};
  if (portrait && hasDetails) {
    int detailsH = (int)lroundf(primary.h * 0.25f);
    if (detailsH < 42) detailsH = 42;
    if (detailsH > 78) detailsH = 78;
    primary.h -= detailsH;
    details = {inner.x, primary.y + primary.h, inner.w, detailsH};
  } else if (hasDetails && c.w >= 420) {
    int primaryW = (int)lroundf(inner.w * 0.59f);
    details = {inner.x + primaryW + 8, primary.y, inner.w - primaryW - 8, primary.h};
    primary.w = primaryW;
  }

  if (showLocation) {
    char location[48] = {0};
    getDisplayLocationName(cfg, location, sizeof(location));
    drawCenteredBox(inner.x, inner.y, inner.w, headerH, location, FONT_B9, ink);
    int16_t x1, y1; uint16_t tw, th;
    measureText(location, FONT_B9, x1, y1, tw, th);
    const int underlineW = min(inner.w * 68 / 100, (int)tw);
    DisplayCore::get().fillRect(inner.x + (inner.w - underlineW) / 2,
                                inner.y + min(headerH - 5, 18), underlineW, 2, ink);
  }

  char temperature[16] = {0};
  formatTemp(temperature, sizeof(temperature), data.tempC, cfg.units);
  const int iconSize = primary.h > 120 ? 56 : 38;
  if (landscape) {
    ModuleIcons::drawWeatherIcon(primary.x + primary.w / 4, primary.y + primary.h / 2,
                                 iconSize, data.wmo);
    drawCenteredBox(primary.x + primary.w / 2, primary.y, primary.w / 2,
                    showCondition ? primary.h * 2 / 3 : primary.h, temperature, FONT_B18, ink);
    if (showCondition) drawWrappedTextBox(primary.x + primary.w / 2,
      primary.y + primary.h * 2 / 3, primary.w / 2, primary.h / 3,
      data.condition, FONT_B9, ink, 2);
  } else {
    const int tempH = primary.h / 3;
    drawCenteredBox(primary.x, primary.y, primary.w, tempH, temperature, FONT_B18, ink);
    ModuleIcons::drawWeatherIcon(primary.x + primary.w / 2,
      primary.y + tempH + (primary.h - tempH) / 3, iconSize, data.wmo);
    if (showCondition) drawWrappedTextBox(primary.x, primary.y + primary.h * 2 / 3,
      primary.w, primary.h / 3, data.condition, FONT_B9, ink, 2);
  }

  if (details.w > 0) {
    char lines[3][40] = {{0}};
    int lineCount = 0;
    if (showRange) {
      char low[14] = {0}, high[14] = {0};
      formatTemp(low, sizeof(low), data.loC, cfg.units);
      formatTemp(high, sizeof(high), data.hiC, cfg.units);
      snprintf(lines[lineCount++], sizeof(lines[0]), weatherLabel("Low %s  High %s","Min %s  Maks %s"), low, high);
    }
    if (showWind) {
      char speed[20] = {0};
      if (!isnan(data.currentWindMs)) snprintf(speed, sizeof(speed), "%.0f m/s", data.currentWindMs);
      snprintf(lines[lineCount++], sizeof(lines[0]), weatherLabel("Wind %s%s%s","Vind %s%s%s"), speed,
        speed[0] && !isnan(data.currentWindDirection) ? " " : "",
        compassDirection(data.currentWindDirection));
    }
    if (showProbability) snprintf(lines[lineCount++], sizeof(lines[0]), weatherLabel("Rain %.0f%%","Regn %.0f%%"),
                                  data.currentPrecipProbability);
    if (showInsight) {
      drawWrappedTextBox(details.x, details.y, details.w, details.h, insight, FONT_B9, ink, 2);
    } else if (lineCount) {
      int rowH = details.h / lineCount;
      for (int i = 0; i < lineCount; ++i)
        drawCenteredBox(details.x, details.y + i * rowH, details.w, rowH, lines[i], FONT_B9, ink);
    }
  }

  if (forecastRows) {
    auto& d = DisplayCore::get();
    const int forecastY = inner.y + inner.h - forecastH;
    d.drawFastHLine(inner.x, forecastY - dividerGap / 2, inner.w, ink);
    const int columnW = inner.w / forecastRows;
    for (int i = 0; i < forecastRows; ++i) {
      const DayForecast& day = data.days[i + 1];
      const int x = inner.x + i * columnW;
      if (i) d.drawFastVLine(x, forecastY + 7, forecastH - 12, ink);
      char dayLabel[12] = "--";
      int yy = 0, mm = 0, dd = 0;
      if (parseYMDFromIso8601(day.dateYMD, yy, mm, dd))
        strlcpy(dayLabel, weekdayNameShort(weekdayIndex(yy, mm, dd)), sizeof(dayLabel));
      char high[14] = {0};
      formatTemp(high, sizeof(high), day.hiC, cfg.units);
      drawCenteredBox(x, forecastY + 3, columnW, 24, dayLabel, FONT_B9, ink);
      drawCenteredBox(x, forecastY + 29, columnW, 27, high, FONT_B12, ink);
      drawWrappedTextBox(x + 3, forecastY + 59, columnW - 6, forecastH - 61,
                         conditionFromWmo(day.wmo), FONT_B9, ink, 2);
    }
  }
}


// -----------------------------------------------------------------------------
// Weather Design vNext — physically approved production renderer
//
// Locked 2026-11-06 after physical QA of all 16 4x4 geometries on the V4
// 800x480 e-paper panel. The visual composition mirrors the approved R5.
// Existing smart forecast behavior is intentionally retained.
// -----------------------------------------------------------------------------

static const char* weatherWeekdayLabel(int idx) {
  return FrameDisplayLocale::shortWeekday(weatherNorwegian(),idx);
}

static const char* weatherCompassLabel(float degrees) {
  if (isnan(degrees)) return "";
  return FrameDisplayLocale::compass(weatherNorwegian(),(int)lroundf(degrees/45.0f));
}

// All inputs are font-ready Latin-1: forecast summaries are normalized at
// the JSON boundary and generated labels/temperatures use Latin-1 literals.
static void weatherEditorialCentered(int x,int y,int w,int h,
                                     const char* text,const GFXfont* font) {
  if(!text || !text[0] || w<=0 || h<=0) return;
  drawCenteredBox(x,y,w,h,text,font,Theme::ink());
}

static int weatherEditorialWrapTwo(const char* text,const GFXfont* font,int maxW,
                                   char out1[96],char out2[96]) {
  out1[0]=0; out2[0]=0;
  if(!text || !text[0] || maxW<=0) return 0;
  char work[192] = {0};
  strlcpy(work,text,sizeof(work));
  char* save=nullptr;
  char* word=strtok_r(work," ",&save);
  int line=0;
  while(word) {
    char candidate[96] = {0};
    char* dst=line==0?out1:out2;
    if(dst[0]) snprintf(candidate,sizeof(candidate),"%s %s",dst,word);
    else strlcpy(candidate,word,sizeof(candidate));
    int16_t x1=0,y1=0; uint16_t tw=0,th=0;
    measureText(candidate,font,x1,y1,tw,th);
    if((int)tw<=maxW || !dst[0]) strlcpy(dst,candidate,96);
    else if(line==0){ line=1; strlcpy(out2,word,96); }
    else break;
    word=strtok_r(nullptr," ",&save);
  }
  return out2[0]?2:(out1[0]?1:0);
}

static void weatherEditorialWrapped(int x,int y,int w,int h,
                                    const char* text,const GFXfont* font,int pad=3) {
  if(!text || !text[0] || w<=pad*2 || h<=0) return;
  char a[96]={0},b[96]={0};
  const int n=weatherEditorialWrapTwo(text,font,w-pad*2,a,b);
  if(!n) return;
  int16_t x1=0,y1=0; uint16_t tw=0,th=0;
  measureText("Ag",font,x1,y1,tw,th);
  const int gap=4;
  const int total=(int)th*n+(n-1)*gap;
  int top=y+(h-total)/2;
  weatherEditorialCentered(x+pad,top,w-pad*2,th,a,font);
  if(n==2) weatherEditorialCentered(x+pad,top+th+gap,w-pad*2,th,b,font);
}

static void weatherEditorialHeroTemp(int x,int y,int w,int h,const char* text) {
  const GFXfont* candidates[]={
    RemindEditorialFonts::fraunces72(),
    RemindEditorialFonts::fraunces48(),
    RemindEditorialFonts::dm24(),
    RemindEditorialFonts::dm18()
  };
  const GFXfont* use=candidates[3];
  for(const GFXfont* font:candidates) {
    int16_t x1=0,y1=0; uint16_t tw=0,th=0;
    measureText(text,font,x1,y1,tw,th);
    if((int)tw<=w-4 && (int)th<=h-4){use=font;break;}
  }
  weatherEditorialCentered(x,y,w,h,text,use);
}

static void weatherEditorialRule(int x,int y,int w) {
  if(w<34)return;
  auto& d=DisplayCore::get();
  const uint16_t ink=Theme::ink();
  const int cx=x+w/2;
  const int half=min(70,w/2-4);
  if(half<12)return;
  d.drawFastHLine(cx-half,y,half-7,ink);
  d.drawFastHLine(cx+7,y,half-7,ink);
  d.drawLine(cx,y-3,cx+3,y,ink);
  d.drawLine(cx+3,y,cx,y+3,ink);
  d.drawLine(cx,y+3,cx-3,y,ink);
  d.drawLine(cx-3,y,cx,y-3,ink);
}

static void weatherShortTemp(char* out,size_t n,float c,const char* units) {
  if(!out || n==0) return;
  if(isnan(c)){ strlcpy(out,"--",n); return; }
  float v=c;
  if(units && strcmp(units,"imperial")==0) v=(c*9.0f/5.0f)+32.0f;
  snprintf(out,n,"%d\xB0",(int)lroundf(v));
}

static void weatherRangeShort(char* out,size_t n,float lo,float hi,const char* units) {
  char a[14]={0},b[14]={0};
  weatherShortTemp(a,sizeof(a),lo,units);
  weatherShortTemp(b,sizeof(b),hi,units);
  snprintf(out,n,"%s / %s",a,b);
}

static void weatherWindShort(char* out,size_t n,float speed,float direction,bool includeDirection) {
  if(!out || n==0)return;
  if(isnan(speed) || speed<=0.2f){ strlcpy(out,weatherLabel("Calm","Rolig"),n); return; }
  if(includeDirection && !isnan(direction)) {
    snprintf(out,n,"%d m/s %s",(int)lroundf(speed),weatherCompassLabel(direction));
  } else {
    snprintf(out,n,"%d m/s",(int)lroundf(speed));
  }
}

static void weatherRainShort(char* out,size_t n,float probability,float mm,int wmo) {
  if(!out || n==0)return;
  if(!isnan(probability) && probability>=0.0f && probability<=100.0f) {
    snprintf(out,n,weatherLabel("Rain %.0f%%","Regn %.0f%%"),probability);
    return;
  }
  if(!isnan(mm) && mm>=0.5f) {
    snprintf(out,n,"%s %d mm",isSnowWmo(wmo)?weatherLabel("Snow","Sn\xF8"):weatherLabel("Rain","Regn"),(int)lroundf(mm));
    return;
  }
  strlcpy(out,weatherLabel("Mostly dry","Mest t\xF8rt"),n);
}

static void weatherEditorialFacts(int x,int y,int w,int h,int count,
                                  const char* range,const char* wind,const char* rain) {
  if(count<1 || w<=0 || h<=0)return;
  count=min(count,3);
  const char* values[]={range,wind,rain};
  auto& d=DisplayCore::get();
  const int cw=w/count;
  for(int i=0;i<count;i++){
    if(i) {
      const int inset=max(3,h/6);
      d.drawFastVLine(x+i*cw,y+inset,max(1,h-2*inset),Theme::ink());
    }
    weatherEditorialCentered(x+i*cw,y,cw,h,values[i],RemindEditorialFonts::dm18());
  }
}

static int weatherForecastAvailable(const WeatherCache& data,int startIndex) {
  int count=0;
  for(int i=startIndex;i<data.dayCount && i<WeatherCache::MAX_DAYS;i++) {
    if(data.days[i].valid) count++;
    else break;
  }
  return count;
}

static void weatherEditorialForecastStrip(int x,int y,int w,int h,int count,
                                          int startIndex,
                                          const WeatherInstanceConfig& cfg,
                                          const WeatherCache& data) {
  count=min(count,4);
  if(count<1)return;
  auto& d=DisplayCore::get();
  const int cw=w/count;
  const int labelH=max(22,h*24/100);
  const int tempH=max(22,h*25/100);
  const int iconH=max(20,h-labelH-tempH);
  for(int i=0;i<count;i++) {
    const int dayIndex=startIndex+i;
    if(dayIndex>=data.dayCount)break;
    const DayForecast& day=data.days[dayIndex];
    const int xx=x+i*cw;
    if(i)d.drawFastVLine(xx,y+5,max(1,h-10),Theme::ink());
    char label[12]="--";
    int yy=0,mm=0,dd=0;
    if(parseYMDFromIso8601(day.dateYMD,yy,mm,dd))
      strlcpy(label,weatherWeekdayLabel(weekdayIndex(yy,mm,dd)),sizeof(label));
    char range[32]={0};
    weatherRangeShort(range,sizeof(range),day.loC,day.hiC,cfg.units);
    weatherEditorialCentered(xx,y,cw,labelH,label,RemindEditorialFonts::dm18());
    const int sz=min(min(cw-18,iconH-4),50);
    if(sz>=18)ModuleIcons::drawWeatherIcon(xx+cw/2,y+labelH+iconH/2,sz,day.wmo);
    weatherEditorialCentered(xx,y+labelH+iconH,cw,tempH,range,RemindEditorialFonts::dm18());
  }
}

static void weatherEditorialForecastStack(int x,int y,int w,int h,int startIndex,
                                          const WeatherInstanceConfig& cfg,
                                          const WeatherCache& data) {
  const int count=min(2,weatherForecastAvailable(data,startIndex));
  if(count<1)return;
  auto& d=DisplayCore::get();
  const int rh=h/count;
  for(int i=0;i<count;i++) {
    const int dayIndex=startIndex+i;
    const DayForecast& day=data.days[dayIndex];
    const int yy0=y+i*rh;
    if(i)d.drawFastHLine(x+5,yy0,max(1,w-10),Theme::ink());
    char label[12]="--";
    int yr=0,mo=0,da=0;
    if(parseYMDFromIso8601(day.dateYMD,yr,mo,da))
      strlcpy(label,weatherWeekdayLabel(weekdayIndex(yr,mo,da)),sizeof(label));
    char range[32]={0};
    weatherRangeShort(range,sizeof(range),day.loC,day.hiC,cfg.units);
    const int sz=min(38,rh-12);
    if(sz>=18)ModuleIcons::drawWeatherIcon(x+24,yy0+rh/2,sz,day.wmo);
    weatherEditorialCentered(x+48,yy0,max(1,w-48),rh/2,label,RemindEditorialFonts::dm18());
    weatherEditorialCentered(x+48,yy0+rh/2,max(1,w-48),rh/2,range,RemindEditorialFonts::dm18());
  }
}

static bool renderEditorialAdaptiveWeather(const Cell& c,
                                           const WeatherInstanceConfig& cfg,
                                           const WeatherCache& data) {
  if(!data.valid || c.w<80 || c.h<70)return false;

  const bool useTomorrow=shouldShowTomorrowForecast(data);
  const DayForecast* primaryDay=(useTomorrow && data.dayCount>1)?&data.days[1]:nullptr;
  const int primaryWmo=primaryDay?primaryDay->wmo:data.currentWmo;
  const float primaryTemp=primaryDay?primaryDay->hiC:data.tempC;
  const float primaryLo=primaryDay?primaryDay->loC:data.loC;
  const float primaryHi=primaryDay?primaryDay->hiC:data.hiC;
  const float primaryWind=primaryDay?primaryDay->windMaxMs:data.currentWindMs;
  const float primaryWindDirection=primaryDay?NAN:data.currentWindDirection;
  const float primaryPrecipMm=primaryDay?primaryDay->precipMm:data.precipMm;
  const float primaryProbability=primaryDay?NAN:data.currentPrecipProbability;
  const int forecastStart=useTomorrow?2:1;

  char hero[18]={0};
  formatTemp(hero,sizeof(hero),primaryTemp,cfg.units);
  char range[32]={0};
  weatherRangeShort(range,sizeof(range),primaryLo,primaryHi,cfg.units);
  char wind[32]={0};
  weatherWindShort(wind,sizeof(wind),primaryWind,primaryWindDirection,!useTomorrow);
  char rain[32]={0};
  weatherRainShort(rain,sizeof(rain),primaryProbability,primaryPrecipMm,primaryWmo);
  const char* condition=conditionFromWmo(primaryWmo);

  char insight[96]={0};
  if(useTomorrow) strlcpy(insight,data.tomorrowInsight,sizeof(insight));
  else buildWeatherInsight(insight,sizeof(insight),data);

  const int minDim=min(c.w,c.h);
  int pad=(int)lroundf(minDim*0.075f);
  pad=max(10,min(24,pad));
  const int x=c.x+pad,y=c.y+pad,w=c.w-2*pad,h=c.h-2*pad;
  if(w<=0 || h<=0)return false;

  if(c.h<=140) {
    if(c.w<=240) {
      int markerH=useTomorrow?18:0;
      if(useTomorrow) weatherEditorialCentered(x,y,w,markerH,weatherLabel("TOMORROW","I MORGEN"),RemindEditorialFonts::dm18());
      const int contentY=y+markerH;
      const int contentH=max(1,h-markerH);
      const int iconW=min(74,max(58,w*38/100));
      const int tempX=x+iconW-4;
      const int tempW=max(1,w-(tempX-x));
      ModuleIcons::drawWeatherIcon(x+iconW/2,contentY+contentH/2,min(52,contentH-10),primaryWmo);
      weatherEditorialHeroTemp(tempX,contentY,tempW,contentH,hero);
      return true;
    }

    const int iconW=min(78,max(54,w/5));
    const int tempW=min(128,max(82,w/4));
    ModuleIcons::drawWeatherIcon(x+iconW/2,y+h/2,min(58,h-14),primaryWmo);
    weatherEditorialHeroTemp(x+iconW,y,tempW,h,hero);
    const int tx=x+iconW+tempW;
    const int remain=max(1,w-iconW-tempW);
    weatherEditorialCentered(tx,y,remain,h/2,useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,
                             remain>=170?RemindEditorialFonts::dm24():RemindEditorialFonts::dm18());
    if(c.w>=560)weatherEditorialFacts(tx,y+h/2,remain,h/2,c.w>=760?3:2,range,wind,rain);
    else if(remain>=80)weatherEditorialCentered(tx,y+h/2,remain,h/2,range,RemindEditorialFonts::dm18());
    return true;
  }

  if(c.w<=240) {
    if(c.h>=430) {
      const int tempH=min(90,max(72,h*20/100));
      const int iconH=min(100,max(76,h*22/100));
      weatherEditorialHeroTemp(x,y,w,tempH,hero);
      ModuleIcons::drawWeatherIcon(x+w/2,y+tempH+iconH/2,min(78,iconH-10),primaryWmo);
      int cy=y+tempH+iconH+2;
      const int condH=32;
      weatherEditorialCentered(x,cy,w,condH,useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,RemindEditorialFonts::dm18());
      cy+=condH+4;
      const int insightH=52;
      if(insight[0])weatherEditorialWrapped(x,cy,w,insightH,insight,RemindEditorialFonts::dm18(),4);
      cy+=insightH+2;
      const int factH=34;
      weatherEditorialFacts(x,cy,w,factH,1,range,wind,rain);
      cy+=factH+4;
      if(weatherForecastAvailable(data,forecastStart)>0) {
        weatherEditorialRule(x,cy+5,w);
        cy+=18;
        weatherEditorialForecastStack(x,cy,w,max(1,y+h-cy),forecastStart,cfg,data);
      }
      return true;
    }

    if(c.h>=320) {
      const int tempH=min(92,max(70,h*24/100));
      const int iconH=min(96,max(72,h*22/100));
      weatherEditorialHeroTemp(x,y,w,tempH,hero);
      ModuleIcons::drawWeatherIcon(x+w/2,y+tempH+iconH/2,min(76,iconH-8),primaryWmo);
      int cy=y+tempH+iconH+6;
      const int condH=32;
      weatherEditorialCentered(x,cy,w,condH,useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,RemindEditorialFonts::dm18());
      cy+=condH+6;
      const int factH=34;
      weatherEditorialFacts(x,cy,w,factH,1,range,wind,rain);
      cy+=factH+6;
      if(insight[0])weatherEditorialWrapped(x,cy,w,max(1,y+h-cy),insight,RemindEditorialFonts::dm18(),4);
      return true;
    }

    const int tempH=min(96,max(60,h*22/100));
    const int iconH=min(108,max(58,h*23/100));
    weatherEditorialHeroTemp(x,y,w,tempH,hero);
    ModuleIcons::drawWeatherIcon(x+w/2,y+tempH+iconH/2,min(84,iconH-8),primaryWmo);
    int cy=y+tempH+iconH;
    const int condH=40;
    weatherEditorialCentered(x,cy,w,condH,useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,RemindEditorialFonts::dm18());
    cy+=condH;
    if(y+h-cy>=28)weatherEditorialCentered(x,cy,w,y+h-cy,range,RemindEditorialFonts::dm18());
    return true;
  }

  int forecastCount=0,forecastH=0;
  if(c.h>=330) {
    forecastCount=c.w>=560?4:3;
    forecastCount=min(forecastCount,weatherForecastAvailable(data,forecastStart));
    forecastH=forecastCount?min(112,max(88,h*27/100)):0;
  }
  const int gap=forecastCount?18:0;
  const int bodyH=h-forecastH-gap;
  if(bodyH<86)return false;

  if(c.w>240 && c.w<520 && c.h>=430 && forecastCount) {
    const int heroH=min(122,max(108,bodyH*40/100));
    const int iconW=min(126,max(92,w*33/100));
    ModuleIcons::drawWeatherIcon(x+iconW/2,y+heroH/2,min(84,heroH-18),primaryWmo);
    weatherEditorialHeroTemp(x+iconW,y,max(1,w-iconW),heroH*58/100,hero);
    weatherEditorialCentered(x+iconW,y+heroH*58/100,max(1,w-iconW),heroH*42/100,
                             useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,RemindEditorialFonts::dm18());
    int cy=y+heroH+8;
    const int insightH=46;
    if(insight[0])weatherEditorialWrapped(x,cy,w,insightH,insight,RemindEditorialFonts::dm18(),4);
    cy+=insightH+4;
    weatherEditorialFacts(x,cy,w,30,1,range,wind,rain);
    const int fy=y+h-forecastH;
    weatherEditorialRule(x,fy-gap/2,w);
    weatherEditorialForecastStrip(x,fy,w,forecastH,forecastCount,forecastStart,cfg,data);
    return true;
  }

  const bool split=c.w>=520 && bodyH>=116;
  if(split) {
    const int heroW=(int)lroundf(w*0.46f);
    const int infoX=x+heroW+12;
    const int infoW=w-heroW-12;
    const int infoBlockW=min(infoW,c.w>=720?290:250);
    const int infoBlockX=infoX+max(0,(infoW-infoBlockW)/2);
    const int iconH=max(54,bodyH*48/100);
    const int tempH=bodyH-iconH;
    ModuleIcons::drawWeatherIcon(x+heroW/2,y+iconH/2,min(108,iconH-12),primaryWmo);
    weatherEditorialHeroTemp(x,y+iconH,heroW,tempH,hero);
    const int condH=min(56,max(36,bodyH*25/100));
    weatherEditorialCentered(infoBlockX,y,infoBlockW,condH,useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,
                             infoBlockW>=220?RemindEditorialFonts::dm24():RemindEditorialFonts::dm18());
    int iy=y+condH;
    int ir=bodyH-condH;
    if(ir>=70 && insight[0]) {
      const int insightH=ir>=116?ir-52:ir/2;
      weatherEditorialWrapped(infoBlockX,iy,infoBlockW,insightH,insight,RemindEditorialFonts::dm18(),5);
      iy+=insightH;
      ir=bodyH-(iy-y);
    }
    if(ir>=34)weatherEditorialFacts(infoBlockX,iy,infoBlockW,ir,c.w>=720?3:2,range,wind,rain);
  } else {
    const int heroH=min(126,max(88,bodyH*58/100));
    const int iconW=min(126,max(82,w*34/100));
    ModuleIcons::drawWeatherIcon(x+iconW/2,y+heroH/2,min(84,heroH-12),primaryWmo);
    weatherEditorialHeroTemp(x+iconW,y,max(1,w-iconW),heroH*62/100,hero);
    weatherEditorialCentered(x+iconW,y+heroH*62/100,max(1,w-iconW),heroH*38/100,
                             useTomorrow?weatherLabel("TOMORROW","I MORGEN"):condition,RemindEditorialFonts::dm18());
    const int ly=y+heroH;
    const int lh=bodyH-heroH;
    if(lh>=44)weatherEditorialFacts(x,ly,w,lh,c.w>=380?3:2,range,wind,rain);
  }

  if(forecastCount) {
    const int fy=y+h-forecastH;
    weatherEditorialRule(x,fy-gap/2,w);
    weatherEditorialForecastStrip(x,fy,w,forecastH,forecastCount,forecastStart,cfg,data);
  }
  return true;
}

static void renderAdaptiveWeather(const Cell& c,
                                  const WeatherInstanceConfig& cfg,
                                  const WeatherCache& data) {
  if(renderEditorialAdaptiveWeather(c,cfg,data))return;
  renderAdaptiveWeatherLegacy(c,cfg,data);
}

// -----------------------------------------------------------------------------
// Public API
// -----------------------------------------------------------------------------
namespace ModuleWeather {

void setConfig(const FrameConfig* cfg) {
  g_cfg = cfg;
  ensureDefaultsOnce();
  applyConfigFromFrameConfig();
}

void render(const Cell& c, const String& moduleName) {
  ensureDefaultsOnce();
  if (g_cfg) applyConfigFromFrameConfig();

  uint8_t id = parseInstanceId(moduleName);
  int idx = instIndex(id);

  tick(idx);

  const WeatherInstanceConfig& cfg = g_inst[idx];
  const WeatherCache& data = g_cache[idx];

  if (cfg.lat == 0 || cfg.lon == 0) {
    drawCenteredBox(c.x, c.y, c.w, c.h, weatherLabel("Set location","Velg sted"), FONT_B12, Theme::ink());
    return;
  }

  if (c.size == CELL_ADAPTIVE)    renderAdaptiveWeather(c, cfg, data);
  else if (c.size == CELL_SMALL)  renderSmall(c, cfg, data);
  else if (c.size == CELL_MEDIUM) renderMedium(c, cfg, data);
  else if (c.size == CELL_LARGE)  renderLargeXL(c, cfg, data);
  else if (c.size == CELL_XL)     renderLargeXL(c, cfg, data);
  else                            renderMedium(c, cfg, data);
}

} // namespace ModuleWeather
