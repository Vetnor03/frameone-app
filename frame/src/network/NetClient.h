#pragma once
#include <Arduino.h>
#include "Config.h"

class NetClient {
public:
  static bool httpGet(const String& url, int& httpCodeOut, String& bodyOut);
  static bool httpGetAuth(const String& url, const String& bearerToken, int& httpCodeOut, String& bodyOut);
  static bool httpPostAuth(const String& url, const String& bearerToken, int& httpCodeOut, String& bodyOut);
  static bool httpPostAuthJson(const String& url, const String& bearerToken, const String& jsonBody, int& httpCodeOut, String& bodyOut);
  static int lastContentLength();
#if FRAME_EXTERNAL_IMAGE_EXPERIMENTAL
  // One bounded binary request with a trusted backend URL, requiring
  // precisely the caller-allocated Content-Length (no redirects).
  static bool httpGetAuthExact(const String& url, const String& bearerToken,
                               uint8_t* output, size_t expectedBytes, int& httpCodeOut);
#endif
#if TEMP_REFRESH_AUDIT_ENABLED
  // TEMP_REFRESH_AUDIT: one connected-session attempt; no retry/reconnect.
  static bool TEMP_REFRESH_AUDIT_httpPostConnected(const String& url, const String& bearerToken, const String& jsonBody, int& httpCodeOut, String& bodyOut);
#endif
};
