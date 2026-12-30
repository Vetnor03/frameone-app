//ScreenPairing.h
#pragma once
#include <Arduino.h>

namespace ScreenPairing {
void showWaitingForSetup();

  // Startup screens (calm + minimal)
  void showWifiSetup(const char* ssid, const char* key);
  void showWifiDisconnected();
  void showWifiConnected();
  void showPairCode(const char* code, int expiresInSec, const char* appUrl);
  void showPairingShelf();

  // Utility screens
  void showError(const char* msg);

} // namespace ScreenPairing
