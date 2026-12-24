#pragma once
// RE:MIND Groceries: use the already approved News R2.3 list grammar.
// This is a view-only port, not a new module design or changes to its API.
// Functions are included inside ModuleGroceries after legacy text helpers.

static void groceriesNewsDiamond(int cx, int cy) {
  const uint16_t ink=Theme::ink();
  auto& d=DisplayCore::get();
  const int radius=3;
  for(int dy=-radius;dy<=radius;++dy) {
    const int dx=radius-abs(dy);
    d.drawPixel(cx-dx,cy+dy,ink);
    d.drawPixel(cx+dx,cy+dy,ink);
  }
  d.drawPixel(cx,cy,ink);
}

static const GFXfont* groceryFace(GroceriesAdaptivePolicy::Face face) {
  if (face == GroceriesAdaptivePolicy::FEATURE) return RemindEditorialFonts::fraunces36();
  if (face == GroceriesAdaptivePolicy::REGULAR) return RemindEditorialFonts::dm24();
  return RemindEditorialFonts::dm18();
}

static void groceryTextBox(const char* text, int x, int top, int width, int height,
                           const GFXfont* font, bool center) {
  int16_t ox, oy;
  uint16_t w, h;
  measureText(text, font, ox, oy, w, h);
  if (!w || !h || w > width || h > height) return;
  drawLeft(x + (center ? (width - w) / 2 : 0) - ox,
           top + (height - h) / 2 - oy, text, font, Theme::ink());
}

// Keep one long name intact when there is room for two balanced lines.
static bool groceryPair(const char* text, int x, int top, int width, int height) {
  if (height < 64) return false;
  const GFXfont* font = RemindEditorialFonts::dm24();
  char first[72] = {};
  int cut = 0, best = width + 1;
  for (int i = 1; text[i]; ++i) {
    if (text[i] != ' ' || !text[i+1]) continue;
    if (text[i-1] == 'x' && i > 1 && text[i-2] >= '0' && text[i-2] <= '9') continue;
    memcpy(first, text, i);
    first[i] = 0;
    const int a = textWidth(first, font), b = textWidth(text+i+1, font);
    if (max(a,b) < best) { best = max(a,b); cut = i; }
  }
  if (!cut) return false;
  first[cut] = 0;
  groceryTextBox(first, x, top + height/2 - 32, width, 32, font, true);
  groceryTextBox(text + cut + 1, x, top + height/2, width, 32, font, true);
  return true;
}

static void groceryLabel(int index, int rotation, char (&raw)[72]) {
  const GroceryItem& item = g_cache.items[wrapIndex(rotation + index, g_cache.count)];
  formatItem(item, raw, sizeof(raw));
}

static void drawFittedGroceries(int x, int y, int width, int height) {
  using namespace GroceriesAdaptivePolicy;
  if (g_cache.count <= 0) return;
  const int rotation = getRotationStep4h();
  uint16_t widths[3][MAX_ITEMS] = {};
  char raw[72] = {};
  auto measure = [&](int index, Face face) -> int {
    uint16_t& cached = widths[face][index];
    if (!cached) {
      groceryLabel(index, rotation, raw);
      cached = textWidth(raw, groceryFace(face));
    }
    return cached;
  };
  const ListPlan plan = planList(width, height, g_cache.count, measure);
  if (g_cache.count == 1 && measure(0, REGULAR) > width - 10) {
    groceryLabel(0, rotation, raw);
    if (groceryPair(raw, x + 5, y, width - 10, height)) return;
  }
  const GFXfont* font = groceryFace(plan.face);
  const int colWidth = width / plan.columns;
  const int room = colWidth - plan.lane - 10;
  const int listHeight = height - plan.footer;
  const int firstY = y + (listHeight - plan.rows * plan.step) / 2;
  int index = 0;
  for (int col = 0; col < plan.columns; ++col) {
    const int rows = columnSize(plan, col);
    int longest = 0;
    for (int row = 0; row < rows; ++row) {
      const int measured = measure(index + row, plan.face);
      longest = max(longest, min(room, measured));
    }
    const int left = x + col * colWidth + (colWidth - longest - plan.lane) / 2;
    for (int row = 0; row < rows; ++row, ++index) {
      const int top = firstY + row * plan.step;
      groceryLabel(index, rotation, raw);
      char fitted[80] = {};
      fitTextToWidth(raw, fitted, sizeof(fitted), room, font);
      if (plan.lane) groceriesNewsDiamond(left + 4, top + plan.step / 2);
      groceryTextBox(fitted, left + plan.lane, top, longest, plan.step, font, false);
    }
    if (col && plan.rows == 1)
      groceriesNewsDiamond(x + col * colWidth, firstY + plan.step / 2);
  }
  if (plan.visible < g_cache.count && height >= 19) {
    char more[24] = {};
    snprintf(more, sizeof(more), g_cache.languageNo ? "+%d til" : "+%d more",
             g_cache.count - plan.visible);
    groceryTextBox(more, x, y + height - 19, width, 19, FONT_B9, true);
  }
}

// News uses an understated heading, not a heavy full-width separator.
// Choose the actual original DM Sans bitmap only when its ink fits.
static int groceriesNewsHeading(const Cell& c,const char* heading,
                                int topPad) {
  const GFXfont* fonts[]={RemindEditorialFonts::dm18(),FONT_B12};
  const int maxW=max(24,c.w-28);
  for(const GFXfont* font:fonts) {
    char fit[80]={0};
    fitTextToWidth(heading,fit,sizeof(fit),maxW,font);
    int16_t ox=0,oy=0;uint16_t tw=0,th=0;
    measureText(fit,font,ox,oy,tw,th);
    if(!tw || !th || (int)tw>maxW)continue;
    drawLeft(c.x+(c.w-(int)tw)/2-ox,c.y+topPad-oy,
             fit,font,Theme::ink());
    return c.y+topPad+(int)th+12;
  }
  return c.y+topPad+28;
}

static void groceriesNewsAdaptiveHeading(int x,int top,int width,int height,
                                         const char* value) {
  if(width<8 || height<8)return;
  const GFXfont* fonts[]={RemindEditorialFonts::dm18(),FONT_B12};
  for(const GFXfont* font:fonts) {
    char fit[80]={0};
    fitTextToWidth(value,fit,sizeof(fit),width,font);
    int16_t ox=0,oy=0;uint16_t tw=0,th=0;
    measureText(fit,font,ox,oy,tw,th);
    if(!tw || !th || (int)tw>width || (int)th>height)continue;
    drawLeft(x+(width-(int)tw)/2-ox,
             top+(height-(int)th)/2-oy,fit,font,Theme::ink());
    return;
  }
}
