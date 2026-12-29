#pragma once

// Frame configuration uses "en" or "no". Generated display labels are
// Latin-1 for the physical fonts unless explicitly marked as UTF-8.
namespace FrameDisplayLocale {
inline bool norwegian(const char* language) {
  return language && language[0]=='n' && language[1]=='o' && language[2]=='\0';
}
inline const char* select(bool no, const char* en, const char* nb) {
  return no ? nb : en;
}
inline const char* weekdayUtf8(bool no, int day) {
  static const char* const en[]={"Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"};
  static const char* const nb[]={"S\xC3\xB8ndag","Mandag","Tirsdag","Onsdag","Torsdag","Fredag","L\xC3\xB8rdag"};
  return day>=0 && day<7 ? (no?nb:en)[day] : "";
}
inline const char* weekdayLatin1(bool no, int day) {
  static const char* const nb[]={"S\xF8ndag","Mandag","Tirsdag","Onsdag","Torsdag","Fredag","L\xF8rdag"};
  return no && day>=0 && day<7 ? nb[day] : weekdayUtf8(false,day);
}
inline const char* month(bool no, int month0) {
  static const char* const en[]={"January","February","March","April","May","June","July","August","September","October","November","December"};
  static const char* const nb[]={"Januar","Februar","Mars","April","Mai","Juni","Juli","August","September","Oktober","November","Desember"};
  return (no?nb:en)[month0>=0 && month0<12?month0:0];
}
inline const char* const (&calendarWeekdays(bool no))[7] {
  static const char* const en[]={"Mo","Tu","We","Th","Fr","Sa","Su"};
  static const char* const nb[]={"Ma","Ti","On","To","Fr","L\xF8","S\xF8"};
  return no?nb:en;
}
inline const char* shortWeekday(bool no, int day) {
  static const char* const en[]={"Sun","Mon","Tue","Wed","Thu","Fri","Sat"};
  static const char* const nb[]={"S\xF8n","Man","Tir","Ons","Tor","Fre","L\xF8r"};
  return day>=0 && day<7 ? (no?nb:en)[day] : "--";
}
inline const char* compass(bool no, int index) {
  static const char* const en[]={"N","NE","E","SE","S","SW","W","NW"};
  static const char* const nb[]={"N","N\xD8","\xD8","S\xD8","S","SV","V","NV"};
  return (no?nb:en)[index&7];
}
} // namespace FrameDisplayLocale
