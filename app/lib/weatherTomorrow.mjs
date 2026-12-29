/**
 * Deterministic next-day Good to know summary shared by the physical frame
 * and Mirror View. Uses the full (not compacted) Open-Meteo hourly forecast;
 * no extra API call or AI invocation.
 */
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
const num = (arr, i) => {
  const v = Array.isArray(arr) ? arr[i] : undefined
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
const isThunder = c => c != null && c >= 95 && c <= 99
const isSnow = c => c != null && ((c >= 71 && c <= 77) || c === 85 || c === 86)
const isSleet = c => c != null && (c === 56 || c === 57 || c === 66 || c === 67)
const isRain = c => c != null && ((c >= 51 && c <= 65) || (c >= 80 && c <= 82))
const isFog = c => c === 45 || c === 48

function dayPart(hour, language) {
  if (hour == null) return ''
  if (language === 'no') return hour < 11 ? ' om morgenen' : hour < 17 ? ' om ettermiddagen' : hour < 21 ? ' om kvelden' : ' om natten'
  return hour < 11 ? ' in the morning' : hour < 17 ? ' in the afternoon' : hour < 21 ? ' in the evening' : ' overnight'
}

export function buildTomorrowWeatherSummary(payload, language = 'en') {
  const label = (en, no) => language === 'no' ? no : en
  const weather = obj(payload)
  const daily = obj(weather.daily)
  const hourly = obj(weather.hourly)
  const nextDate = Array.isArray(daily.time) && typeof daily.time[1] === 'string' ? daily.time[1] : ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return ''

  const dailyWmo = num(daily.weather_code, 1)
  const precip = num(daily.precipitation_sum, 1)
  const wind = num(daily.wind_speed_10m_max, 1)
  let firstThunder = null
  let firstSnow = null
  let firstSleet = null
  let firstHeavyRain = null
  let firstRain = null
  let firstFog = null
  const times = Array.isArray(hourly.time) ? hourly.time : []
  for (let i = 0; i < times.length; i++) {
    const time = times[i]
    if (typeof time !== 'string' || !time.startsWith(nextDate + 'T')) continue
    const hour = Number(time.slice(11, 13))
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue
    const wmo = num(hourly.weather_code, i)
    const mm = num(hourly.precipitation, i)
    if (firstThunder == null && isThunder(wmo)) firstThunder = hour
    if (firstSnow == null && isSnow(wmo)) firstSnow = hour
    if (firstSleet == null && isSleet(wmo)) firstSleet = hour
    if (firstHeavyRain == null && mm != null && mm >= 2) firstHeavyRain = hour
    if (firstRain == null && (isRain(wmo) || (mm != null && mm >= 0.3))) firstRain = hour
    if (firstFog == null && isFog(wmo)) firstFog = hour
  }

  let primary = ''
  if (firstThunder != null || isThunder(dailyWmo)) {
    primary = label('Thunderstorms possible', 'Mulig torden') + dayPart(firstThunder, language) + '.'
  } else if (firstSnow != null || isSnow(dailyWmo)) {
    primary = label('Snow expected', 'Snø ventes') + dayPart(firstSnow, language) + '.'
  } else if (firstSleet != null || isSleet(dailyWmo)) {
    primary = label('Sleet expected', 'Sludd ventes') + dayPart(firstSleet, language) + '.'
  } else if (firstHeavyRain != null || (precip != null && precip >= 10)) {
    primary = label('Heavy rain expected', 'Kraftig regn ventes') + dayPart(firstHeavyRain, language) + '.'
  } else if (firstRain != null || (precip != null && precip >= 2) || isRain(dailyWmo)) {
    primary = label('Rain expected', 'Regn ventes') + dayPart(firstRain, language) + '.'
  } else if (firstFog != null || isFog(dailyWmo)) {
    primary = label('Fog possible', 'Mulig tåke') + dayPart(firstFog, language) + '.'
  }

  const windLine = wind != null && wind >= 10
    ? `${label(wind >= 15 ? 'Very strong winds' : 'Strong winds', wind >= 15 ? 'Svært kraftig vind' : 'Kraftig vind')} ${label('up to', 'opptil')} ${Math.round(wind)} m/s.`
    : ''
  if (primary) {
    if (!windLine) return primary
    const combined = primary + ' ' + windLine
    return combined.length <= 88 ? combined : primary
  }
  if (windLine) return windLine

  if (precip != null && precip > 0.2 && precip < 2) return label('Mostly dry, with a chance of light showers.', 'Stort sett tørt, mulighet for lette byger.')
  if (dailyWmo === 0) return label('Clear skies and mostly dry weather.', 'Klar himmel og stort sett tørt.')
  if (dailyWmo === 1) return label('Mostly clear and dry throughout the day.', 'Stort sett klart og tørt hele dagen.')
  if (dailyWmo === 2) return label('Partly cloudy and mostly dry.', 'Delvis skyet og stort sett tørt.')
  if (dailyWmo === 3) return label('Cloudy, but mostly dry.', 'Skyet, men stort sett tørt.')
  if (precip != null && precip <= 0.2 && wind != null && wind < 7) return label('Mostly dry with light winds.', 'Stort sett tørt med svak vind.')
  if (precip != null && precip <= 0.2) return label('Mostly dry throughout the day.', 'Stort sett tørt hele dagen.')
  if (dailyWmo != null) return label('Mixed weather expected throughout the day.', 'Skiftende vær gjennom dagen.')
  return label('Forecast details are limited for tomorrow.', 'Begrenset værvarsel for i morgen.')
}
