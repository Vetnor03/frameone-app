#pragma once
#include <Arduino.h>
#include "Types.h"

enum LayoutKey {
  LAYOUT_DEFAULT,
  LAYOUT_PYRAMID,
  LAYOUT_SQUARE,
  LAYOUT_FULL,
  LAYOUT_CUSTOM
};

enum ThemeKey {
  THEME_LIGHT,
  THEME_DARK
};

struct SlotModule {
  uint8_t slot = 0;
  char module[16] = {0};
};

// ===== Date module config (parsed from settings_json.modules.date) =====
struct HolidayItem {
  uint16_t year = 0;
  uint8_t month = 0; // 1..12
  uint8_t day = 0;   // 1..31
  char name[48] = {0};
};

struct DateModuleConfig {
  char country[3] = {'N','O','\0'};
  HolidayItem holidays[8];
  uint8_t holidayCount = 0;
};

// ===== Weather module config (parsed from settings_json.modules.weather[]) =====
struct WeatherModuleConfig {
  uint8_t id = 0;                 // 1..n
  float lat = 0;
  float lon = 0;

  char label[40] = {0};           // "Oslo, NO"
  char units[8] = "metric";       // "metric" or "imperial"

  uint32_t refreshMs = 1800000UL; // default 30 min
  bool showHiLo = true;
  bool showCondition = true;
};

// ===== Surf module config (parsed from settings_json.modules.surf[]) =====
// We support:
//  - spotId (ASCII stable id: "hellesto", "bore", ...)
//  - OR spot (display name, may contain æøå: "Hellestø")
// You can send either; firmware will URL-encode safely when requesting scores.
struct SurfModuleConfig {
  uint8_t id = 0;                 // 1..n (matches "surf:<id>")
  char spotId[80] = {0};          // preferred stable ASCII id (optional, includes longer custom ids)
  char spot[48] = {0};            // display name (optional)
  float lat = 0.0f;               // optional (used by custom spots)
  float lon = 0.0f;               // optional (used by custom spots)
  uint32_t refreshMs = 1800000UL; // default 30 min
};

static const uint8_t MAX_FRAME_ASSIGNMENTS = MAX_GRID_CELLS;

struct CustomLayoutConfig {
  GridLayout grid;
  SlotModule assigns[MAX_FRAME_ASSIGNMENTS];
  uint8_t assignCount = 0;
  bool valid = false;
  bool renderable = false;
};

// ===== Surf global settings (parsed from settings_json.modules.surf_settings) =====
struct SurfSettingsConfig {
  bool fuelPenalty = false;
  float homeLat = 0.0f;
  float homeLon = 0.0f;
  char homeLabel[48] = {0};

  bool hasHome() const {
    return homeLat != 0.0f && homeLon != 0.0f;
  }
};

// ===== Soccer module config (parsed from settings_json.modules.soccer[]) =====
struct SoccerModuleConfig {
  uint8_t id = 0;                 // 1..n (matches "soccer:<id>")
  char teamId[32] = {0};          // football-data team id as string
  char teamName[48] = {0};        // display name
  char competitionId[16] = {0};   // optional
  char competitionName[48] = {0}; // optional
  uint32_t refreshMs = 10800000UL; // default 3h
};

// ===== Stocks module config (parsed from settings_json.modules.stocks[]) =====
struct StocksModuleConfig {
  uint8_t id = 0;                 // 1..n (matches "stocks:<id>")
  char symbol[24] = {0};          // e.g. "EQNR.OL"
  char name[48] = {0};            // e.g. "Equinor"
  char chartRange[8] = "day";     // "day" | "week" | "month" | "year"
  uint32_t refreshMs = 900000UL;  // default 15 min
};

struct FrameConfig {
  LayoutKey layout = LAYOUT_DEFAULT;
  ThemeKey theme = THEME_DARK;
  bool powerSaver = false;
  uint16_t reminderCellMask = 0; // Explicit per-slot reminder source preferences.
  // Server-resolved next visible Dynamic Layout transition (Unix epoch seconds).
  time_t dynamicTransitionAt = 0;
  char language[4] = {'e', 'n', '\0', '\0'};
  char newsFeed[8] = "top"; // "top" (default) or "latest"

  SlotModule assigns[MAX_FRAME_ASSIGNMENTS];
  int assignCount = 0;

  // Custom data stays separate so a failed activation cannot affect named fallback.
  bool customLayoutRequested = false;
  CustomLayoutConfig customLayout;

  // Parsed modules
  DateModuleConfig date;

  // Weather instances
  WeatherModuleConfig weather[4];
  uint8_t weatherCount = 0;

  // Surf instances
  SurfModuleConfig surf[4];
  uint8_t surfCount = 0;

  // Soccer instances
  SoccerModuleConfig soccer[4];
  uint8_t soccerCount = 0;

  // Stocks instances
  StocksModuleConfig stocks[4];
  uint8_t stocksCount = 0;

  // Surf global settings
  SurfSettingsConfig surfSettings;
};

namespace FrameConfigApi {
  enum FetchResult {
    FETCH_OK,
    FETCH_ERROR,
    FETCH_UNPAIRED,
    FETCH_SETUP_PENDING
  };

  FetchResult fetchWithStatus(FrameConfig& out, const String& deviceToken);
  bool fetch(FrameConfig& out, const String& deviceToken);
}
