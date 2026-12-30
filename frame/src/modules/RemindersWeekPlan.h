#pragma once
// Included within ModuleReminders after the production font/drawing helpers.
// One weekly cache, allocated only for a full-screen reminder cell.
static const int WEEK_DAY_COUNT = 7;
static const int WEEK_ITEMS_PER_DAY = 4;
struct WeekReminderItem {
  char title[96] = {0};
  char time[6] = {0};
  ReminderPresentationKind kind = REMINDER_KIND_UNKNOWN;
};
struct WeekReminderDay {
  char date[11] = {0}; // Server-resolved local YYYY-MM-DD, also on empty days.
  int total = 0;
  int count = 0;
  WeekReminderItem items[WEEK_ITEMS_PER_DAY];
};
struct ReminderWeekPlan {
  WeekReminderDay days[WEEK_DAY_COUNT];
};
static_assert(sizeof(ReminderWeekPlan) <= 4096, "Week reminders exceed bounded heap cache");

struct WeekReminderRow {
  char lines[4][96] = {{0}};
  int count=0, titleOffset=0, timeH=0, height=0, step=0;
};

// Unlike the smaller agenda's complete-title layout, a fixed week column
// must safely wrap long words. Only visibly ellipsize when four lines are
// insufficient; never translate or rephrase user-supplied titles.
static int weekWrapTitle(const char* source, char lines[][96], int width, const GFXfont* font) {
  if (!source || !*source || width <= 0) return 0;
  const char* cursor=source;
  int count=0;
  while (*cursor && count<4) {
    while (*cursor==' ') ++cursor;
    if (!*cursor) break;
    int fit=0, space=-1;
    char trial[96]={0};
    while (cursor[fit] && fit<94) {
      trial[fit]=cursor[fit]; trial[fit+1]=0;
      if (textWidth(trial,font)>width) break;
      if (cursor[fit]==' ') space=fit;
      ++fit;
    }
    if (!fit) return 0;
    int take=fit;
    if (cursor[fit] && space>0) take=space;
    memcpy(lines[count],cursor,take); lines[count][take]=0;
    cursor+=take;
    while (*cursor==' ') ++cursor;
    if (count==3 && *cursor) {
      while (take>0) {
        lines[count][take]=0;
        char shortened[96];
        snprintf(shortened,sizeof(shortened),"%s...",lines[count]);
        if (textWidth(shortened,font)<=width) {
          safeCopy(lines[count],96,shortened);
          break;
        }
        --take;
      }
      if (!take) {
        if (textWidth("...",font)>width) return count;
        safeCopy(lines[count],96,"...");
      }
    }
    ++count;
  }
  return count;
}

static int weekInkHeight(const char* text,const GFXfont* font) {
  int16_t x1=0,y1=0;uint16_t w=0,h=0;
  measureText(text,font,x1,y1,w,h);
  return (int)h;
}

static void weekPaintText(const char* text,const GFXfont* font,int x,int top,uint16_t ink) {
  int16_t x1=0,y1=0;uint16_t w=0,h=0;
  measureText(text,font,x1,y1,w,h);
  if(w && h) drawLeft(x-x1,top-y1,text,font,ink);
}

static bool weekMeasureRow(const WeekReminderItem& item,int width,WeekReminderRow& row) {
  memset(&row,0,sizeof(row));
  const GFXfont* titleFont=RemindEditorialFonts::dm18();
  const bool timed=item.time[0]!=0;
  const bool typed=item.kind==REMINDER_KIND_TASK || item.kind==REMINDER_KIND_EVENT;
  row.titleOffset=typed && !timed?15:0;
  row.count=weekWrapTitle(item.title,row.lines,width-row.titleOffset,titleFont);
  if(!row.count)return false;
  row.step=max(20,(int)titleFont->yAdvance);
  int maxInk=0;
  for(int i=0;i<row.count;++i)maxInk=max(maxInk,weekInkHeight(row.lines[i],titleFont));
  row.timeH=timed?max(13,weekInkHeight(item.time,FONT_B9))+7:0;
  if(timed && textWidth(item.time,FONT_B9)+(typed?15:0)>width)return false;
  row.height=max(typed?14:0,row.timeH+(row.count-1)*row.step+maxInk);
  return row.height>0;
}

static int weekVisibleCount(const WeekReminderDay& day,int width,int height) {
  WeekReminderRow row;
  int used=0, shown=0;
  for(int i=0;i<day.count && i<WEEK_ITEMS_PER_DAY;++i) {
    if(!weekMeasureRow(day.items[i],width,row))break;
    const int gap=shown?14:0;
    if(used+gap+row.height>height)break;
    used+=gap+row.height;
    ++shown;
  }
  return shown;
}

static bool renderReminderWeekPlan(const Cell& c,const ReminderWeekPlan& plan) {
  if(!isFullReminderWeekCell(c))return false;
  const int left=c.x+22,right=c.x+c.w-22,top=c.y+20,bottom=c.y+c.h-22;
  const int titleRule=top+47,headerTop=titleRule+11,headerBottom=headerTop+68;
  const int bodyTop=headerBottom+16,bodyBottom=bottom-12;
  const uint16_t ink=Theme::ink(), paper=Theme::paper();
  const bool no=remindersNorwegian();
  int ys[WEEK_DAY_COUNT],ms[WEEK_DAY_COUNT],ds[WEEK_DAY_COUNT];
  for(int i=0;i<WEEK_DAY_COUNT;++i) {
    if(!parseYMD10(plan.days[i].date,ys[i],ms[i],ds[i]) ||
       ms[i]<1 || ms[i]>12 || ds[i]<1 || ds[i]>31) return false;
  }
  char range[80]={0};
  if(ms[0]==ms[6] && ys[0]==ys[6]) {
    snprintf(range,sizeof(range),no?"%d.-%d. %s":"%d-%d %s",
      ds[0],ds[6],FrameDisplayLocale::month(no,ms[0]-1));
  } else {
    snprintf(range,sizeof(range),no?"%d. %.3s - %d. %.3s":"%d %.3s - %d %.3s",
      ds[0],FrameDisplayLocale::month(no,ms[0]-1),ds[6],FrameDisplayLocale::month(no,ms[6]-1));
  }
  const GFXfont* headline=RemindEditorialFonts::fraunces36();
  if(textWidth(range,headline)>right-left-170)headline=RemindEditorialFonts::dm24();
  // The charging overlay occupies the upper right; leave it clear.
  weekPaintText(range,headline,left,top+3,ink);
  const char* caption=reminderLabel("Next 7 days","Neste 7 dager");
  const GFXfont* captionFont=RemindEditorialFonts::dm18();
  weekPaintText(caption,captionFont,right-textWidth(caption,captionFont),top+28,ink);
  drawEditorialReminderRule(left,titleRule,right-left,2);
  drawEditorialReminderRule(left,headerBottom,right-left,1);
  drawEditorialReminderRule(left,bottom,right-left,1);

  for(int i=0;i<WEEK_DAY_COUNT;++i) {
    const int x=left+(right-left)*i/WEEK_DAY_COUNT;
    const int end=left+(right-left)*(i+1)/WEEK_DAY_COUNT;
    const int inset=9, contentX=x+inset, width=end-x-2*inset;
    const auto& day=plan.days[i];
    const bool today=i==0;
    if(today)DisplayCore::get().fillRect(x,headerTop,end-x,headerBottom-headerTop,ink);
    const uint16_t headInk=today?paper:ink;
    const char* weekday=FrameDisplayLocale::shortWeekday(no,weekdayIndexYMD(ys[i],ms[i],ds[i]));
    weekPaintText(weekday,RemindEditorialFonts::dm18(),contentX,headerTop+8,headInk);
    if(today) {
      const char* label=reminderLabel("Today","I dag");
      const int labelW=textWidth(label,FONT_B9);
      if(textWidth(weekday,RemindEditorialFonts::dm18())+labelW+5<=width)
        weekPaintText(label,FONT_B9,end-inset-labelW,headerTop+11,headInk);
    }
    char date[5]={0};snprintf(date,sizeof(date),"%d",ds[i]);
    weekPaintText(date,RemindEditorialFonts::fraunces36(),contentX,headerTop+28,headInk);
    drawEditorialReminderRule(x,headerBottom,1,bottom-headerBottom+1);

    int shown=weekVisibleCount(day,width,bodyBottom-bodyTop);
    if(day.total>shown)shown=weekVisibleCount(day,width,bodyBottom-bodyTop-22);
    int cursor=bodyTop;
    WeekReminderRow row;
    for(int j=0;j<shown;++j) {
      const auto& item=day.items[j];
      if(!weekMeasureRow(item,width,row))break;
      const bool typed=item.kind==REMINDER_KIND_TASK || item.kind==REMINDER_KIND_EVENT;
      if(typed)drawEditorialReminderKindMarker(item.kind,contentX+5,cursor+7);
      if(item.time[0])weekPaintText(item.time,FONT_B9,contentX+(typed?15:0),cursor,ink);
      for(int line=0;line<row.count;++line)
        weekPaintText(row.lines[line],RemindEditorialFonts::dm18(),contentX+row.titleOffset,
          cursor+row.timeH+line*row.step,ink);
      cursor+=row.height+14;
    }
    if(day.total>shown) {
      char overflow[24]={0};
      snprintf(overflow,sizeof(overflow),reminderLabel("+%d more","+%d til"),day.total-shown);
      if(textWidth(overflow,FONT_B9)>width)snprintf(overflow,sizeof(overflow),"+%d",day.total-shown);
      if(textWidth(overflow,FONT_B9)<=width)weekPaintText(overflow,FONT_B9,contentX,bodyBottom-14,ink);
    }
  }
  drawEditorialReminderRule(right-1,headerBottom,1,bottom-headerBottom+1);
  return true;
}
