import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { buildWeatherInsight } from '../app/lib/weatherMirror.ts'
import { buildTomorrowWeatherSummary } from '../app/lib/weatherTomorrow.mjs'
import { buildWeekendWeatherHighlight } from '../app/lib/weatherWeekend.mjs'

test('current-day weather warnings use the requested language, keeping priority and times', () => {
  const base = { units: 'metric', showHiLo: true, localHour: 12 }
  const input = hours => ({ ...base, todayHours: hours })
  const thunder = input([{ hour: 9, wmo: 95 }, { hour: 14, wmo: 95 }, { hour: 16, wmo: 75 }])
  assert.equal(buildWeatherInsight(thunder), 'Thunderstorms possible this afternoon.')
  assert.equal(buildWeatherInsight(thunder, 'no'), 'Mulig torden i ettermiddag.')
  assert.equal(buildWeatherInsight(input([{ hour: 18, wmo: 75 }]), 'no'), 'Snø i kveld.')
  assert.equal(buildWeatherInsight(input([{ hour: 18, wmo: 67 }]), 'no'), 'Sludd i kveld.')
  assert.equal(buildWeatherInsight(input([{ hour: 13, wmo: 65 }, { hour: 15, precipMm: 3 }]), 'no'), 'Kraftig regn 13:00-15:00.')
  assert.equal(buildWeatherInsight(input([{ hour: 20, wmo: 45 }]), 'no'), 'Tett tåke i kveld.')
  assert.equal(buildWeatherInsight(input([{ hour: 20, windMs: 12 }]), 'no'), 'Kraftig vind i kveld.')
  assert.equal(buildWeatherInsight(input([{ hour: 20, wmo: 0, windMs: 2 }]), 'no'), '')
})

test('next-day weather summaries retain weather severity and English compatibility', () => {
  const dates = ['2026-12-30', '2026-12-31']
  const payload = {
    daily: { time: dates, weather_code: [0, 75], precipitation_sum: [0, 4], wind_speed_10m_max: [4, 14] },
    hourly: { time: [dates[1] + 'T15:00'], weather_code: [75], precipitation: [3] }
  }
  assert.equal(buildTomorrowWeatherSummary(payload), 'Snow expected in the afternoon. Strong winds up to 14 m/s.')
  assert.equal(buildTomorrowWeatherSummary(payload, 'no'), 'Snø ventes om ettermiddagen. Kraftig vind opptil 14 m/s.')
  payload.daily.weather_code[1] = 2
  payload.daily.precipitation_sum[1] = 0
  payload.daily.wind_speed_10m_max[1] = 4
  payload.hourly = {}
  assert.equal(buildTomorrowWeatherSummary(payload, 'no'), 'Delvis skyet og stort sett tørt.')
  assert.equal(buildTomorrowWeatherSummary({}, 'no'), '')
})

test('weekend summary is localized without changing relevance or hazard checks', () => {
  const payload = {
    timezone: 'Europe/Oslo',
    daily: {
      time: ['2027-01-01', '2027-01-02', '2027-01-03'],
      weather_code: [0, 0, 2], precipitation_sum: [0, 0, 0],
      wind_speed_10m_max: [3, 3, 4], temperature_2m_max: [8, 10, 11]
    },
    hourly: {}
  }
  const options = { now: Date.parse('2027-01-01T12:00:00Z') }
  assert.equal(buildWeekendWeatherHighlight(payload, options), 'Weekend looks bright and mostly dry, with highs up to 11°C.')
  assert.equal(buildWeekendWeatherHighlight(payload, { ...options, language: 'no' }), 'Helgen ser lys og stort sett tørr ut, opptil 11°C.')
  payload.daily.weather_code[2] = 3
  assert.match(buildWeekendWeatherHighlight(payload, { ...options, language: 'no' }), /^Lørdag/)
  payload.daily.weather_code[1] = 95
  assert.equal(buildWeekendWeatherHighlight(payload, { ...options, language: 'no' }), '')
})

test('physical label encodings and weather drawing keep Nordic glyphs and the degree sign', t => {
  if (spawnSync('g++', ['--version']).error) return t.skip('g++ unavailable')
  const root = fileURLToPath(new URL('../frame/src/modules/', import.meta.url))
  const source = readFileSync(join(root, 'ModuleWeather.cpp'), 'utf8')
  // Compile the actual weather functions against a minimal drawing recorder.
  const condition = source.slice(source.indexOf('static const char* conditionFromWmo('), source.indexOf('static bool isSnowWmo('))
  const drawing = source.slice(source.indexOf('static void weatherEditorialCentered('), source.indexOf('static int weatherEditorialWrapTwo('))
  const dir = mkdtempSync(join(tmpdir(), 'frame-locale-'))
  try {
    const cpp = join(dir, 'test.cpp'), exe = join(dir, 'test')
    writeFileSync(cpp, String.raw`
#include <cassert>
#include <cstring>
#include <string>
#include "FrameDisplayLocale.h"
static bool no=false;
static const char* weatherLabel(const char* en,const char* nb) {
  return FrameDisplayLocale::select(no,en,nb);
}
struct GFXfont {};
namespace Theme { int ink(){return 0;} }
static std::string ink;
static void drawCenteredBox(int,int,int,int,const char* label,const GFXfont*,int){ink=label;}
` + condition + drawing + String.raw`
int main() {
  using namespace FrameDisplayLocale;
  assert(norwegian("no") && !norwegian("en") && !norwegian(nullptr));
  assert(!strcmp(weekdayUtf8(true,0),"S\xC3\xB8ndag"));
  assert(!strcmp(weekdayLatin1(true,0),"S\xF8ndag"));
  assert(!strcmp(weekdayLatin1(true,6),"L\xF8rdag"));
  assert(!strcmp(weekdayUtf8(false,0),"Sunday"));
  assert(!strcmp(month(true,11),"Desember"));
  assert(!strcmp(month(false,11),"December"));
  assert(!strcmp(calendarWeekdays(true)[6],"S\xF8"));
  assert(!strcmp(calendarWeekdays(false)[6],"Su"));
  assert(!strcmp(shortWeekday(true,6),"L\xF8r"));
  assert(!strcmp(compass(true,1),"N\xD8"));
  assert(!strcmp(compass(false,1),"NE"));
  assert(!strcmp(conditionFromWmo(75),"Snow"));
  no=true;
  assert(!strcmp(conditionFromWmo(75),"Sn\xF8"));
  assert(!strcmp(conditionFromWmo(48),"T\xE5ke"));
  assert(!strcmp(conditionFromWmo(85),"Sn\xF8" "byger"));
  GFXfont font;
  weatherEditorialCentered(0,0,150,40,"Sn\xF8, 5\xB0" "C",&font);
  assert(ink=="Sn\xF8, 5\xB0" "C");
}
`)
    const compile = spawnSync('g++', ['-std=c++11', '-Wall', '-Wextra', '-Werror', '-I', root, cpp, '-o', exe], { encoding: 'utf8' })
    assert.equal(compile.status, 0, compile.stderr)
    const run = spawnSync(exe, [], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
