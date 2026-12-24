#pragma once
#include "Config.h"

#if FRAME_EXTERNAL_IMAGE_EXPERIMENTAL
#include "Types.h"
#include "FrameConfig.h"

namespace ModuleExternalImage {
  // Per-dashboard cache: repeated GxEPD2 pages or partial regions never
  // trigger duplicate downloads. No provider knowledge belongs here.
  void beginRender(ThemeKey theme);
  void finishRender();
  void preload(const Cell& cell);
  bool render(const Cell& cell);
}
#endif
