// ScreenPairing.cpp
#include "ScreenPairing.h"
#include "DisplayCore.h"
#include "Config.h"
#include "Theme.h"

#include <Arduino.h>
#include <Fonts/FreeMonoBold9pt7b.h>
#include <Fonts/FreeMonoBold12pt7b.h>
#include <Fonts/FreeMonoBold18pt7b.h>
#include "assets/images/PairingQrBitmap.h"

// =======================================================
// Helpers
// =======================================================
static void drawCenteredInFrame(const char* text, int y, const GFXfont* font) {
  auto& d = DisplayCore::get();
  d.setFont(font);

  int16_t x1, y1;
  uint16_t w, h;
  d.getTextBounds(text, 0, 0, &x1, &y1, &w, &h);

  int x = FRAME_X + (FRAME_W - (int)w) / 2 - x1;
  d.setCursor(x, y);
  d.print(text);
}

typedef void (*DrawCb)(void* ctx);

static void renderPage(DrawCb cb, void* ctx) {
  ThemeKey previousTheme = Theme::get();
  Theme::set(THEME_DARK);

  auto& d = DisplayCore::get();
  d.setFullWindow();
  d.firstPage();
  do {
    DisplayCore::fillThemeBackground();
    d.setTextColor(Theme::ink());
    cb(ctx);
  } while (d.nextPage());

  Theme::set(previousTheme);
}

// =======================================================
// Startup screens
// =======================================================
namespace ScreenPairing {

static void drawWaitingForSetup(void* vctx) {
  (void)vctx;
  drawCenteredInFrame("RE:MIND", FRAME_Y + 130, &FreeMonoBold18pt7b);
  drawCenteredInFrame("Waiting for setup", FRAME_Y + 235, &FreeMonoBold12pt7b);
  drawCenteredInFrame("Finish setup in the RE:MIND app", FRAME_Y + 300, &FreeMonoBold9pt7b);
}

void showWaitingForSetup() {
  renderPage(drawWaitingForSetup, nullptr);
}

// ---- WIFI SETUP ----
struct WifiCtx {
  const char* ssid;
  const char* key;
};

static void drawWifiSetup(void* vctx) {
  WifiCtx* ctx = (WifiCtx*)vctx;

  if (ctx->key) {
    char passwordLine[48];
    snprintf(passwordLine, sizeof(passwordLine), "Password: %s", ctx->key);
    drawCenteredInFrame("Change Wi-Fi", FRAME_Y + 62, &FreeMonoBold18pt7b);
    drawCenteredInFrame("On your phone, connect to", FRAME_Y + 128, &FreeMonoBold12pt7b);
    drawCenteredInFrame(ctx->ssid, FRAME_Y + 178, &FreeMonoBold18pt7b);
    drawCenteredInFrame(passwordLine, FRAME_Y + 226, &FreeMonoBold12pt7b);
    drawCenteredInFrame("Choose your Wi-Fi and enter its password", FRAME_Y + 300, &FreeMonoBold12pt7b);
    drawCenteredInFrame("If needed, open 192.168.4.1 in your browser", FRAME_Y + 370, &FreeMonoBold9pt7b);
    return;
  }

  // Keep the AP name large and repeat the exact same name in the
  // connection step. The user must select the FRAME network first,
  // then select their home network on the captive setup page.
  char connectLine[64];
  snprintf(connectLine, sizeof(connectLine), "2. Connect to %s", ctx->ssid);

  drawCenteredInFrame(ctx->ssid, FRAME_Y + 150, &FreeMonoBold18pt7b);

  // Four readable actions, each on its own line (no jargon or tiny text).
  drawCenteredInFrame("1. Open Wi-Fi settings on your phone", FRAME_Y + 220, &FreeMonoBold12pt7b);
  drawCenteredInFrame(connectLine, FRAME_Y + 258, &FreeMonoBold12pt7b);
  drawCenteredInFrame("3. Choose your home Wi-Fi", FRAME_Y + 296, &FreeMonoBold12pt7b);
  drawCenteredInFrame("4. Enter your Wi-Fi password", FRAME_Y + 334, &FreeMonoBold12pt7b);

  // Supporting information belongs in the footer, not in the steps.
  drawCenteredInFrame("Setup can take up to 1 minute", FRAME_Y + 393, &FreeMonoBold9pt7b);
  drawCenteredInFrame("If nothing happens, reconnect the charging cable", FRAME_Y + 432, &FreeMonoBold9pt7b);
}

void showWifiSetup(const char* ssid, const char* key) {
  WifiCtx ctx;
  ctx.ssid = ssid;
  ctx.key = key;
  renderPage(drawWifiSetup, &ctx);
}

// ---- WIFI CONNECTED ----
static void drawWifiConnected(void* vctx) {
  (void)vctx;
  drawCenteredInFrame("Wi-Fi connected", FRAME_Y + 150, &FreeMonoBold18pt7b);
  drawCenteredInFrame("Checking for updates", FRAME_Y + 230, &FreeMonoBold12pt7b);
  drawCenteredInFrame("This might take a few minutes", FRAME_Y + 282, &FreeMonoBold12pt7b);
}

void showWifiConnected() {
  renderPage(drawWifiConnected, nullptr);
}

// ---- PAIR CODE ----
struct PairCtx {
  const char* code;
  int expiresInSec;
  const char* appUrl;
};

static void drawPairCode(void* vctx) {
  PairCtx* ctx = (PairCtx*)vctx;
  (void)ctx->expiresInSec;
  (void)ctx->appUrl;

  auto& d = DisplayCore::get();

  drawCenteredInFrame("Pair your frame", FRAME_Y + 44, &FreeMonoBold12pt7b);

  const int qrX = FRAME_X + (FRAME_W - PairingQrBitmap::WIDTH) / 2;
  const int qrY = FRAME_Y + 70;
  d.drawBitmap(qrX, qrY, PairingQrBitmap::DATA, PairingQrBitmap::WIDTH, PairingQrBitmap::HEIGHT, Theme::ink());

  drawCenteredInFrame("re-mind.no", qrY + PairingQrBitmap::HEIGHT + 28, &FreeMonoBold12pt7b);
  drawCenteredInFrame(ctx->code, qrY + PairingQrBitmap::HEIGHT + 74, &FreeMonoBold18pt7b);
  drawCenteredInFrame("Scan QR, login and enter code in app", FRAME_Y + 386, &FreeMonoBold9pt7b);
}

void showPairCode(const char* code, int expiresInSec, const char* appUrl) {
  PairCtx ctx;
  ctx.code = code;
  ctx.expiresInSec = expiresInSec;
  ctx.appUrl = appUrl;
  renderPage(drawPairCode, &ctx);
}

// ---- PAIRING SHELF ----
static void drawPairingShelf(void* vctx) {
  (void)vctx;
  drawCenteredInFrame("Ready to pair", FRAME_Y + 150, &FreeMonoBold18pt7b);
  drawCenteredInFrame("Plug in / restart to generate", FRAME_Y + 230, &FreeMonoBold12pt7b);
  drawCenteredInFrame("a new pairing code", FRAME_Y + 282, &FreeMonoBold12pt7b);
}

void showPairingShelf() {
  renderPage(drawPairingShelf, nullptr);
}

// ---- ERROR ----
struct ErrCtx {
  const char* msg;
};

static void drawError(void* vctx) {
  ErrCtx* ctx = (ErrCtx*)vctx;
  drawCenteredInFrame("SETUP STOPPED", FRAME_Y + 110, &FreeMonoBold18pt7b);
  drawCenteredInFrame(ctx->msg, FRAME_Y + 190, &FreeMonoBold12pt7b);
  drawCenteredInFrame("Restart frame and try again", FRAME_Y + 250, &FreeMonoBold12pt7b);
}

void showError(const char* msg) {
  ErrCtx ctx;
  ctx.msg = msg;
  renderPage(drawError, &ctx);
}

} // namespace ScreenPairing
