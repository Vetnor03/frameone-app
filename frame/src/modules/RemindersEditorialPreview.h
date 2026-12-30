#pragma once
// RE:MIND Reminders vNext R3.3 — measured horizontal composition for wide, short cells.
// Included from ModuleReminders.cpp WITHIN namespace ModuleReminders.
// Reuses existing production feed, order, Today/Tomorrow selection and titles.
// No fetching, API, date calculation, Skip or shared display code is changed.
//
// GFXfont bitmaps: the originally approved Fraunces / DM Sans assets.
// Every character and row is measured with the production GFX renderer.
// The complete first item must fit, otherwise render() uses original legacy.
#ifndef REMIND_REMINDERS_EDITORIAL_PREVIEW_ENABLED
#define REMIND_REMINDERS_EDITORIAL_PREVIEW_ENABLED 1
#endif

#if REMIND_REMINDERS_EDITORIAL_PREVIEW_ENABLED

enum EditorialRemindersFamily {
  REM_EDIT_STACKED,
  REM_EDIT_PANORAMA,
  REM_EDIT_SPREAD,
  REM_EDIT_TWO_COLUMNS,
  REM_EDIT_TWO_STORIES
};

struct EditorialReminderRow {
  int itemIdx = -1;
  int x=0, y=0, w=0, h=0;
  int titleX=0, titleY=0, timeY=0, lineStep=0, lineCount=0;
  bool stackedTime=false, untimedMarker=false;
  ReminderPresentationKind kindMarker=REMINDER_KIND_UNKNOWN;
  const GFXfont* font=nullptr;
  const GFXfont* timeFont=nullptr;
  char lines[3][128]={{0}};
};

struct EditorialReminderSection {
  const ReminderBucket* bucket=nullptr;
  const char* heading=nullptr;
  int x=0, y=0, w=0, h=0;
  int headingH=0, headingY=0, headingRuleY=-1;
  int usedH=0, shown=0;
  const GFXfont* headingFont=nullptr;
  EditorialReminderRow rows[MAX_BUCKET_ITEMS];
};

struct EditorialReminderPlan {
  EditorialRemindersFamily family=REM_EDIT_STACKED;
  int shown=0, overflow=0, sectionCount=0;
  int laterShown=0, laterTop=0, laterBottom=0, laterStyle=-1;
  int pad=0, innerX=0, innerY=0, innerW=0, innerH=0;
  int footerH=0, footerX=0, footerY=0, footerW=0;
  bool footerInline=false;
  int panoramaHeadingX=0, panoramaHeadingY=0;
  const char* panoramaHeading=nullptr;
  const GFXfont* panoramaHeadingFont=nullptr;
  // Own date labels: never reference temporary stack strings during painting.
  char primaryHeading[64]={0};
  char secondaryHeading[64]={0};
  EditorialReminderSection sections[2];
};

// The candidate is intentionally heap-backed. It MUST NOT increase legacy
// ESP32 static DRAM or add a large stack object in the render loop.
static EditorialReminderPlan* g_remindersEditorialPlan=nullptr;
// Reusable heap scratch for synchronous rendering; no multi-KB loopTask objects.
static EditorialReminderSection* g_remindersEditorialTrial=nullptr;
static EditorialReminderSection* editorialTrialScratch() {
  if(!g_remindersEditorialTrial)
    g_remindersEditorialTrial=new (std::nothrow) EditorialReminderSection;
  return g_remindersEditorialTrial;
}

static int editorialAdvance(const GFXfont* font) {
  return font ? (int)pgm_read_byte(&font->yAdvance) : 0;
}

static bool editorialFitsInk(const char* text,const GFXfont* font,
                             int maxWidth,int maxHeight) {
  if(!text || !text[0] || !font || maxWidth<=0 || maxHeight<=0) return false;
  int16_t x1=0,y1=0;uint16_t w=0,h=0;
  measureText(text,font,x1,y1,w,h);
  return w>0 && h>0 && (int)w<=maxWidth && (int)h<=maxHeight;
}

// Stronger day labels in roomy cells, without making them hero headlines.
// Small cells retain the approved secondary tier.
static const GFXfont* editorialHeadingFont(const char* title,
                                            int width,int height,bool compact) {
  // In a tiny cell the day is tertiary context: 9pt is intentional here.
  if(!compact && width>=210 && height>=155 &&
     editorialFitsInk(title,RemindEditorialFonts::dm24(),width,height))
    return RemindEditorialFonts::dm24();
  const GFXfont* secondary=compact?FONT_B9:RemindEditorialFonts::dm18();
  return editorialFitsInk(title,secondary,width,height)?secondary:nullptr;
}

static int editorialInkHeight(const char* text,const GFXfont* font) {
  int16_t x1=0,y1=0;uint16_t w=0,h=0;
  measureText(text,font,x1,y1,w,h);
  return (int)h;
}

// A standalone temperature is context, not the lead action. Recognize
// only an entire untimed numeric degree label; other calendar/task titles
// (including titles containing degrees) are never interpreted as weather.
// The device font uses single-byte Latin-1 for the degree sign.
static bool editorialTemperatureLabel(const ReminderItem& item) {
  if(item.time[0] || item.kind==REMINDER_KIND_TASK)return false;
  const unsigned char* p=(const unsigned char*)item.title;
  while(*p==' ')++p;
  if(*p=='-' || *p=='+')++p;
  int digits=0;
  while(*p>='0' && *p<='9'){++p;++digits;}
  if(digits<1 || digits>3)return false;
  if(*p=='.' || *p==',') {
    ++p;
    if(*p<'0' || *p>'9')return false;
    while(*p>='0' && *p<='9')++p;
  }
  while(*p==' ')++p;
  if(*p!=0xB0)return false;
  ++p;
  while(*p==' ')++p;
  if(*p=='C' || *p=='F')++p;
  while(*p==' ')++p;
  return *p==0;
}

static bool planEditorialRow(EditorialReminderRow& out,int idx,int x,int y,
                             int width,int remainingH,const GFXfont* titleFont,
                             bool timeAbove=false,int timeGutter=0) {
  if(idx<0 || idx>=g_cache->count || width<55 || remainingH<24 ||
     !titleFont)return false;
  const ReminderItem& reminder=g_cache->items[idx];
  const bool temperature=editorialTemperatureLabel(reminder);
  if(temperature)titleFont=width>=130 && titleFont!=FONT_B9
    ?RemindEditorialFonts::dm18():FONT_B9;
  const bool isHero=titleFont==RemindEditorialFonts::fraunces36();
  const GFXfont* timeFont=isHero?RemindEditorialFonts::dm24():titleFont;
  const bool timed=reminder.time[0]!=0;
  // Known source kinds are independent of time. Ambiguous or old feeds
  // retain their neutral untimed lozenge; a temperature-only calendar label
  // retains the quiet typography of a numeric context entry.
  const ReminderPresentationKind requestedKind=(!temperature && width>=160)
    ?decodeReminderKind(reminder.kind):REMINDER_KIND_UNKNOWN;
  const bool requestedNeutral=requestedKind==REMINDER_KIND_UNKNOWN &&
      !timed && !temperature && width>=180 && g_cache->count>1;
  const bool wantsMarker=requestedKind!=REMINDER_KIND_UNKNOWN || requestedNeutral;
  const int timeInkH=timed?editorialInkHeight(reminder.time,timeFont):0;
  const int timeW=timed?max(timeGutter,textWidth(reminder.time,timeFont)+14):0;
  if(timed && !editorialFitsInk(reminder.time,timeFont,width,25))return false;

  // Time is essential, never truncated. Prefer a side caption; fall back to
  // a separate caption when this gives the full title meaningful width.
  // In the roomy primary layout, keep the established time-above-title
  // placement even when a smaller font would allow the time beside it.
  // If a marker makes the complete title impossible, retry without it
  // rather than dropping the item or truncating a time/title.
  for(int omit=0;omit<(wantsMarker?2:1);++omit)
  for(int mode=(timed && timeAbove)?1:0;mode<(timed?2:1);++mode) {
    const ReminderPresentationKind kindMarker=omit?REMINDER_KIND_UNKNOWN:requestedKind;
    const bool marker=!omit && requestedNeutral;
    const int markerGutter=kindMarker!=REMINDER_KIND_UNKNOWN?16:marker?13:0;
    const bool stacked=timed && mode==1;
    const int titleX=x+(stacked?0:timeW)+markerGutter;
    const int titleW=width-(stacked?0:timeW)-markerGutter-2;
    if(titleW<48)continue;
    const int step=max(20,editorialAdvance(titleFont));
    const int titleTop=y+(stacked?timeInkH+8:3);
    const int titleCapacity=remainingH-(titleTop-y)-6;
    if(titleCapacity<12)continue;
    const int linesAllowed=min(3,max(1,(titleCapacity+step-12)/step));
    bool complete=false;
    char lines[3][128]={{0}};
    const int lineCount=wrapTextToLines(reminder.title,lines,
                                        linesAllowed,titleW,titleFont,complete);
    if(!complete || lineCount<=0)continue;

    int biggestInkH=0;
    bool valid=true;
    for(int i=0;i<lineCount;++i) {
      int16_t tx=0,ty=0;uint16_t tw=0,th=0;
      measureText(lines[i],titleFont,tx,ty,tw,th);
      if(!th || (int)tw>titleW) {valid=false;break;}
      biggestInkH=max(biggestInkH,(int)th);
    }
    if(!valid)continue;
    const int titleH=(lineCount-1)*step+biggestInkH;
    const int itemH=max(timed?timeInkH+7:0,
                        (titleTop-y)+titleH+6);
    if(itemH>remainingH)continue;

    new (&out) EditorialReminderRow;
    out.itemIdx=idx;
    out.x=x;out.y=y;out.w=width;out.h=itemH;
    out.titleX=titleX;out.titleY=titleTop;
    out.timeY=y+(stacked?0:5);
    out.lineCount=lineCount;out.lineStep=step;
    out.font=titleFont;out.timeFont=timeFont;out.stackedTime=stacked;
    out.untimedMarker=marker;
    out.kindMarker=kindMarker;
    for(int i=0;i<lineCount;++i)
      safeCopy(out.lines[i],sizeof(out.lines[i]),lines[i]);
    return true;
  }
  return false;
}

static bool planEditorialSection(EditorialReminderSection& section,
                                 const ReminderBucket* bucket,
                                 const char* heading,int x,int y,int w,int h,
                                 bool withHeading,const GFXfont* priorityFont,
                                 int fixedStyle=-1,bool primaryTimeAbove=false) {
  if(!bucket || bucket->count<=0 || w<65 || h<33)return false;
  new (&section) EditorialReminderSection;
  section.bucket=bucket;section.heading=heading;
  section.x=x;section.y=y;section.w=w;section.h=h;
  if(withHeading) {
    // Day heading and rule occupy the same measured heading band.
    section.headingFont=editorialHeadingFont(heading,w-2,h,
                                             (w<=220 || h<=130));
    if(!section.headingFont)return false;
    const int inkH=editorialInkHeight(heading,section.headingFont);
    const int below=h>240?19:h>135?13:9;
    section.headingH=inkH+below;
    section.headingY=y;
    if(w>=130) section.headingRuleY=y+inkH+4;
  }

  // Reserve the first primary row's font before optimizing the remaining
  // rows. Tomorrow is secondary when Today is present; its first row must
  // not compete with the next upcoming reminder.
  EditorialReminderSection* scratch=editorialTrialScratch();
  if(!scratch)return false;
  EditorialReminderSection& trial=*scratch;
  int priorityIndex=0;
  if(primaryTimeAbove) {
    while(priorityIndex<bucket->count &&
          editorialTemperatureLabel(g_cache->items[bucket->itemIdx[priorityIndex]]))
      ++priorityIndex;
  }
  const int minStyle=priorityFont==RemindEditorialFonts::dm18() ||
                     priorityFont==FONT_B9 ? 3:2;
  const int firstStyle=fixedStyle>=0?max(minStyle,fixedStyle):minStyle;
  const int lastStyle=fixedStyle>=0?firstStyle:3;
  for(int style=firstStyle;style<=lastStyle;++style) {
    trial=section;
    trial.shown=0;
    trial.usedH=0;
    const int gap=h>260?14:h>155?10:7;
    int cursor=y+trial.headingH;
    for(int i=0;i<bucket->count && i<MAX_BUCKET_ITEMS;++i) {
      const GFXfont* font=(priorityFont && i==priorityIndex)?priorityFont
        :(style==2)?RemindEditorialFonts::dm18():FONT_B9;
      EditorialReminderRow& row=trial.rows[trial.shown];
      if(!planEditorialRow(row,bucket->itemIdx[i],x,cursor,w,
                           y+h-cursor,font,primaryTimeAbove && i==priorityIndex))break;
      ++trial.shown;
      cursor += row.h+gap;
    }
    if(!trial.shown)continue;
    trial.usedH=cursor-y-gap;
    // Prefer the most complete prefix; keep the larger native font on ties.
    if(trial.shown>section.shown) section=trial;
    if(section.shown==bucket->count)break;
  }
  // A contextual temperature must not consume all available height merely
  // to preserve a large font for an action that never actually appears.
  if(primaryTimeAbove && priorityFont && priorityIndex>0 &&
     priorityIndex<bucket->count && section.shown<=priorityIndex)return false;
  return section.shown>0;
}

// In wide, shallow cells, pack complete chronological rows across the
// available width rather than reserving a column just for the day label.
// The overflow caption shares the day-heading strip, leaving room for items.
// Evaluate measured alternatives; never shrink the primary item's font just
// to gain another column or fit additional lower-priority reminders.
static bool planEditorialSpread(EditorialReminderSection& section,
                                const ReminderBucket* bucket,
                                const char* heading,int x,int y,int w,int h,
                                const GFXfont* priorityFont) {
  if(!bucket || bucket->count<2 || h<60 || h>152 || w<2*h)return false;
  const int gutter=max(18,min(30,w/34));
  const int maxColumns=min(4,(w+gutter)/(150+gutter));
  if(maxColumns<2)return false;
  const GFXfont* labelFont=editorialHeadingFont(heading,w-2,h,false);
  if(!labelFont)return false;
  // Reserve the width of the longest possible overflow caption, not another
  // row of vertical space. Actual hidden count is computed after selection.
  char overflowText[24]={0};
  snprintf(overflowText,sizeof(overflowText),reminderLabel("+%d more","+%d til"),g_cache->count);
  const GFXfont* overflowFont=RemindEditorialFonts::dm18();
  if(!editorialFitsInk(overflowText,overflowFont,w,h) ||
     textWidth(heading,labelFont)+textWidth(overflowText,overflowFont)+gutter>w)
    return false;
  const int headingH=max(editorialInkHeight(heading,labelFont),
                         editorialInkHeight(overflowText,overflowFont))+10;
  const GFXfont* secondaryFonts[]={RemindEditorialFonts::dm18(),FONT_B9};
  const int firstSecondary=priorityFont==RemindEditorialFonts::dm18() ||
                           priorityFont==FONT_B9 ? 1:0;
  EditorialReminderSection* scratch=editorialTrialScratch();
  if(!scratch)return false;
  EditorialReminderSection& trial=*scratch;
  new (&section) EditorialReminderSection;
  // On equal visible counts, prefer the larger secondary font and fewer
  // columns (loop order). A single visible item belongs in the normal layout.
  for(int fi=firstSecondary;fi<2;++fi) {
    int timeGutter=0;
    for(int i=0;i<bucket->count && i<MAX_BUCKET_ITEMS;++i) {
      const ReminderItem& item=g_cache->items[bucket->itemIdx[i]];
      if(!item.time[0])continue;
      const GFXfont* font=i==0?priorityFont:secondaryFonts[fi];
      timeGutter=max(timeGutter,textWidth(item.time,font)+14);
    }
    for(int columns=2;columns<=maxColumns;++columns) {
      new (&trial) EditorialReminderSection;
      trial.bucket=bucket;trial.heading=heading;
      trial.headingFont=labelFont;trial.headingY=y;trial.headingH=headingH;
      trial.headingRuleY=y+headingH-5;
      trial.x=x;trial.y=y;trial.w=w;trial.h=h;
      const int columnW=(w-(columns-1)*gutter)/columns;
      const int rowGap=9;
      int cursor=y+headingH;
      bool exhausted=false;
      while(!exhausted && trial.shown<bucket->count &&
            trial.shown<MAX_BUCKET_ITEMS && cursor<y+h) {
        int rowH=0;
        for(int col=0;col<columns && trial.shown<bucket->count &&
            trial.shown<MAX_BUCKET_ITEMS;++col) {
          const int i=trial.shown;
          const int columnX=x+col*(columnW+gutter);
          const int width=col==columns-1?x+w-columnX:columnW;
          const GFXfont* font=i==0?priorityFont:secondaryFonts[fi];
          EditorialReminderRow& row=trial.rows[i];
          if(!planEditorialRow(row,bucket->itemIdx[i],columnX,cursor,width,
                               y+h-cursor,font,false,timeGutter)) {
            // Keep the complete chronological prefix; don't skip a long
            // reminder to display a later, shorter one.
            exhausted=true;break;
          }
          ++trial.shown;
          rowH=max(rowH,row.h);
        }
        if(!rowH)break;
        trial.usedH=cursor-y+rowH;
        cursor+=rowH+rowGap;
      }
      if(trial.shown>=2 && trial.shown>section.shown)section=trial;
    }
    if(section.shown==bucket->count)break;
  }
  return section.shown>=2;
}

static void editorialShiftSection(EditorialReminderSection& section,int dy) {
  section.headingY+=dy;
  if(section.headingRuleY>=0)section.headingRuleY+=dy;
  for(int i=0;i<section.shown;++i){
    section.rows[i].y+=dy;
    section.rows[i].titleY+=dy;
    section.rows[i].timeY+=dy;
  }
}

// Two reusable heap sections keep measured candidates off the ESP32 loopTask stack.
static EditorialReminderSection* g_remindersEditorialPair=nullptr;
static EditorialReminderSection* editorialPairScratch() {
  if(!g_remindersEditorialPair)
    g_remindersEditorialPair=new (std::nothrow) EditorialReminderSection[2];
  return g_remindersEditorialPair;
}

static int editorialPrefixHeight(const EditorialReminderSection& s,int count) {
  if(count<=0 || count>s.shown)return 0;
  const EditorialReminderRow& last=s.rows[count-1];
  return last.y-s.y+last.h;
}

static void editorialTrimSection(EditorialReminderSection& s,int count,int height) {
  s.usedH=editorialPrefixHeight(s,count);
  s.shown=count;
  s.h=height;
}

// Today has chronological priority. For the same Today prefix, maximize
// Tomorrow rather than reserving a fixed fraction of the cell for either day.
static bool editorialBetterPair(const EditorialReminderPlan& plan,int today,int tomorrow) {
  const int oldToday=plan.sectionCount?plan.sections[0].shown:0;
  const int oldTomorrow=plan.sectionCount>1?plan.sections[1].shown:0;
  return today>oldToday || (today==oldToday && tomorrow>oldTomorrow);
}

// Give consecutive day groups a stronger visual separation than rows
// within one day. Base the gap on the whole cell (not the footer-reduced
// body) so measurement and paint use the same spacing.
static int editorialDayGap(int innerHeight) {
  return innerHeight>=250 ? 22 : innerHeight>=170 ? 16 : 10;
}

static void editorialTrySharedDays(EditorialReminderPlan& plan,
                                   const ReminderBucket* primary,
                                   const ReminderBucket* secondary,
                                   int x,int y,int w,int h,const GFXfont* priorityFont,
                                   bool primaryTimeAbove,bool moreDays) {
  if(!secondary || h<33)return;
  EditorialReminderSection* pair=editorialPairScratch();
  if(!pair)return;
  EditorialReminderSection& first=pair[0];
  EditorialReminderSection& second=pair[1];
  // Wide or shallow cells may fit both days horizontally. Actual heading,
  // title and time metrics decide, not a cell-size classification.
  auto tryColumns = [&]() -> bool {
  const int columnGap=16;
  const int widths[]={53,40,60,50,67,33};
  if(w>=2*65+columnGap) for(int i=0;i<6;++i) {
    const int leftW=(w-columnGap)*widths[i]/100;
    const int rightW=w-columnGap-leftW;
    if(!planEditorialSection(first,primary,plan.primaryHeading,x,y,leftW,h,true,priorityFont,-1,primaryTimeAbove) ||
       !planEditorialSection(second,secondary,plan.secondaryHeading,
                             x+leftW+columnGap,y,rightW,h,true,nullptr,
                             priorityFont==RemindEditorialFonts::dm18() || priorityFont==FONT_B9 ? 3:-1))continue;
    if(first.shown!=primary->count || !editorialBetterPair(plan,first.shown,second.shown))continue;
    plan.sections[0]=first;plan.sections[1]=second;
    plan.family=REM_EDIT_TWO_COLUMNS;plan.sectionCount=2;
    if(first.shown==primary->count && second.shown==secondary->count)return true;
  }
    return false;
  };
  const bool preferColumns=w>=525 || h<=150 || (moreDays && w>=460 && h>=180);
  if(preferColumns && tryColumns())return;
  // Vertical layout: measure complete rows once per font tier using the
  // shared width, then pack chronological prefixes by their actual ink height.
  // A wrapped title consumes only its actual height. Keep breathing room
  // between day groups rather than packing them edge to edge.
  const int gap=editorialDayGap(plan.innerH);
  for(int style=2;style<=3;++style) {
    if(!planEditorialSection(first,primary,plan.primaryHeading,x,y,w,h,true,priorityFont,style,primaryTimeAbove) ||
       !planEditorialSection(second,secondary,plan.secondaryHeading,x,y,w,h,true,nullptr,
                             priorityFont==RemindEditorialFonts::dm18() || priorityFont==FONT_B9 ? 3:style))continue;
    // Never skip an earlier row just to show a later day.
    if(first.shown!=primary->count)continue;
    const int bestToday=first.shown;
    const int todayH=editorialPrefixHeight(first,bestToday);
    int bestTomorrow=second.shown;
    while(bestTomorrow>0 && todayH+gap+editorialPrefixHeight(second,bestTomorrow)>h)
      --bestTomorrow;
    if(!bestTomorrow || !editorialBetterPair(plan,bestToday,bestTomorrow))continue;
    const int tomorrowH=editorialPrefixHeight(second,bestTomorrow);
    editorialTrimSection(first,bestToday,todayH);
    editorialTrimSection(second,bestTomorrow,tomorrowH);
    editorialShiftSection(second,todayH+gap);
    second.y=y+todayH+gap;
    plan.sections[0]=first;plan.sections[1]=second;
    plan.family=REM_EDIT_TWO_STORIES;plan.sectionCount=2;
    if(bestToday==primary->count && bestTomorrow==secondary->count)return;
  }
  if(!preferColumns)tryColumns();
}

static const ReminderBucket* nextEditorialDay(const ReminderBucket* buckets,
                                               int count,int after) {
  const ReminderBucket* next=nullptr;
  for(int i=0;i<count;++i) {
    const ReminderBucket& b=buckets[i];
    if(b.used && b.count>0 && b.daysUntil>after &&
       (!next || b.daysUntil<next->daysUntil)) next=&b;
  }
  return next;
}

static void paintEditorialSection(const EditorialReminderSection& section);

static void paintEditorialColumnRule(const EditorialReminderSection& a,
                                    const EditorialReminderSection& b) {
  const int x=(a.x+a.w+b.x)/2;
  const int top=max(a.headingY,b.headingY);
  const int bottom=max(a.headingY+a.usedH,b.headingY+b.usedH);
  if(b.x>a.x+a.w && bottom>top)drawEditorialReminderRule(x,top,1,bottom-top);
}

// Replay the same measurements at paint time so extra days reuse the two
// existing heap scratch sections instead of allocating rows for every date.
static int editorialLaterDays(const EditorialReminderPlan& plan,
                              const ReminderBucket* buckets,int count,bool paint) {
  if(plan.sectionCount!=2)return 0;
  const EditorialReminderSection& second=plan.sections[1];
  if(second.shown!=second.bucket->count)return 0;
  EditorialReminderSection* scratch=editorialPairScratch();
  if(!scratch)return 0;
  int top=plan.laterTop, shown=0;
  const int dayGap=editorialDayGap(plan.innerH);
  const ReminderBucket* day=nextEditorialDay(buckets,count,second.bucket->daysUntil);
  while(day && top<plan.laterBottom) {
    char heading[64]={0}, nextHeading[64]={0};
    buildAdaptiveFallbackHeading(*day,heading,sizeof(heading));
    const ReminderBucket* next=nextEditorialDay(buckets,count,day->daysUntil);
    const int height=plan.laterBottom-top;
    const int gap=16;
    const int half=plan.family==REM_EDIT_TWO_COLUMNS
      ?plan.sections[0].w:(plan.innerW-gap)/2;
    // More days form a second readable row of day columns, not a long
    // list tucked under Today while the other half of the panel stays empty.
    // A later day may only be shown once every item of the preceding day fits.
    if(next && plan.innerW>=350 &&
       planEditorialSection(scratch[0],day,heading,plan.innerX,top,half,
                            height,true,nullptr,plan.laterStyle) &&
       scratch[0].shown==day->count) {
      buildAdaptiveFallbackHeading(*next,nextHeading,sizeof(nextHeading));
      if(planEditorialSection(scratch[1],next,nextHeading,plan.innerX+half+gap,top,
                              plan.innerW-half-gap,height,true,nullptr,plan.laterStyle) &&
         scratch[1].shown==next->count) {
        if(paint) {
          paintEditorialSection(scratch[0]);
          paintEditorialSection(scratch[1]);
          paintEditorialColumnRule(scratch[0],scratch[1]);
        }
        shown+=scratch[0].shown+scratch[1].shown;
        top+=max(scratch[0].usedH,scratch[1].usedH)+dayGap;
        day=nextEditorialDay(buckets,count,next->daysUntil);
        continue;
      }
    }
    if(!planEditorialSection(scratch[0],day,heading,plan.innerX,top,plan.innerW,
                             height,true,nullptr,plan.laterStyle))break;
    if(paint)paintEditorialSection(scratch[0]);
    shown+=scratch[0].shown;
    if(scratch[0].shown<day->count)break;
    top+=scratch[0].usedH+dayGap;
    day=next;
  }
  return shown;
}

// Like Date/Weather, this is ONE pixel-derived composition policy for all
// 16 possible 4x4 rectangular spans, never a per-shape renderer table.
static bool planEditorialReminders(const Cell& c,
                                   const ReminderBucket* buckets,int bucketCount) {
  if(!g_cache || !g_cache->ok || g_cache->count==0 || c.w<135 || c.h<95)
    return false;
  const int todayIndex=findBucketByDaysUntil(buckets,bucketCount,0);
  const int tomorrowIndex=findBucketByDaysUntil(buckets,bucketCount,1);
  // Use EXACTLY the primary bucket priority already used by production.
  // When neither day is present, take the same first future / overdue group,
  // and use its existing date-label builder (never invent a calendar date).
  const int primaryIndex=todayIndex>=0 ? todayIndex
    : tomorrowIndex>=0 ? tomorrowIndex
    : findPrimaryBucketIndex(buckets,bucketCount);
  if(primaryIndex<0 || primaryIndex>=bucketCount ||
     !buckets[primaryIndex].used || buckets[primaryIndex].count<=0)return false;
  const ReminderBucket* primary=&buckets[primaryIndex];
  const ReminderBucket* secondary=nextEditorialDay(buckets,bucketCount,primary->daysUntil);

  if(!g_remindersEditorialPlan)
    g_remindersEditorialPlan=new (std::nothrow) EditorialReminderPlan;
  if(!g_remindersEditorialPlan)return false;
  EditorialReminderPlan& plan=*g_remindersEditorialPlan;
  // Construct directly in allocated storage, without a multi-KB temporary.
  new (&plan) EditorialReminderPlan;
  if(primary->daysUntil==0) safeCopy(plan.primaryHeading,
    sizeof(plan.primaryHeading),reminderLabel("Today","I dag"));
  else if(primary->daysUntil==1) safeCopy(plan.primaryHeading,
    sizeof(plan.primaryHeading),reminderLabel("Tomorrow","I morgen"));
  else buildAdaptiveFallbackHeading(*primary,plan.primaryHeading,
                                    sizeof(plan.primaryHeading));
  if(secondary) {
    if(secondary->daysUntil==1)safeCopy(plan.secondaryHeading,sizeof(plan.secondaryHeading),reminderLabel("Tomorrow","I morgen"));
    else buildAdaptiveFallbackHeading(*secondary,plan.secondaryHeading,sizeof(plan.secondaryHeading));
  }
  const char* primaryHeading=plan.primaryHeading;

  const int pad=max(9,min(22,(int)lroundf(min(c.w,c.h)*.070f)));
  plan.pad=pad;
  plan.innerX=c.x+pad;plan.innerY=c.y+pad;
  plan.innerW=c.w-pad*2;plan.innerH=c.h-pad*2;
  const int x=plan.innerX,y=plan.innerY,w=plan.innerW,h=plan.innerH;
  if(w<65 || h<60)return false;
  const bool roomyPrimary=(h>=250 && w>=300);

  // First try the entire cell. Reserve footer pixels only if reminders
  // actually remain hidden, then recompute against the reduced body.
  auto composeBody = [&](int bodyH,const GFXfont* priorityFont) -> bool {
    plan.sectionCount=0;
    plan.laterShown=0;
    if(bodyH<33)return false;
    if(w>=355 && bodyH<=152) {
      const int heroW=max(76,min(110,w*17/100));
      const int listX=x+heroW+12;
      const GFXfont* heading=editorialHeadingFont(primaryHeading,heroW-4,bodyH,false);
      if(heading && planEditorialSection(plan.sections[0],primary,primaryHeading,
                                        listX,y,w-(listX-x),bodyH,false,priorityFont,-1,roomyPrimary)) {
        plan.family=REM_EDIT_PANORAMA;plan.sectionCount=1;
        plan.panoramaHeading=primaryHeading;plan.panoramaHeadingFont=heading;
        plan.panoramaHeadingX=x;
        plan.panoramaHeadingY=y+max(0,(bodyH-editorialInkHeight(primaryHeading,heading))/2);
      }
    }
    if(!plan.sectionCount) {
      if(!planEditorialSection(plan.sections[0],primary,primaryHeading,x,y,w,bodyH,true,priorityFont,-1,roomyPrimary))
        return false;
      plan.family=REM_EDIT_STACKED;plan.sectionCount=1;
    } else {
      EditorialReminderSection* alternative=editorialPairScratch();
      if(alternative && planEditorialSection(alternative[0],primary,primaryHeading,x,y,w,bodyH,true,priorityFont,-1,roomyPrimary)
         && alternative[0].shown>plan.sections[0].shown) {
        plan.sections[0]=alternative[0];plan.family=REM_EDIT_STACKED;
      }
    }
    const bool moreDays=secondary && nextEditorialDay(buckets,bucketCount,secondary->daysUntil);
    editorialTrySharedDays(plan,primary,secondary,x,y,w,bodyH,priorityFont,roomyPrimary,moreDays);
    if(plan.sectionCount==2) {
      const auto& a=plan.sections[0];
      const auto& b=plan.sections[1];
      plan.laterTop=max(a.y+a.usedH,b.y+b.usedH)+editorialDayGap(plan.innerH);
      plan.laterBottom=y+bodyH;
      plan.laterStyle=(priorityFont==RemindEditorialFonts::dm18() || priorityFont==FONT_B9)?3:-1;
      plan.laterShown=editorialLaterDays(plan,buckets,bucketCount,false);
    }
    return plan.sectionCount>0;
  };
  // Font priority is global across compositions and footer recomposition.
  // Only step down if the complete next reminder cannot fit at this tier,
  // never merely to show more later reminders. Retain the approved Fraunces
  // hero for spacious views regardless of feed count; use DM Sans 24 for
  // smaller cells, or when the complete title does not fit at 36.
  const GFXfont* priorityFonts[]={
    RemindEditorialFonts::fraunces36(),RemindEditorialFonts::dm24(),
    RemindEditorialFonts::dm18(),FONT_B9
  };
  const int firstPriority=roomyPrimary?0:1;
  int bodyH=h;
  bool composed=false;
  for(int tier=firstPriority;tier<4;++tier) {
    plan.footerH=0;
    bodyH=h;
    plan.footerInline=false;
    bool normalComposed=composeBody(bodyH,priorityFonts[tier]);
    if(normalComposed) {
      const int visible=plan.laterShown+plan.sections[0].shown+(plan.sectionCount>1?plan.sections[1].shown:0);
      if(visible<g_cache->count) {
        plan.footerH=20;
        bodyH=h-plan.footerH-5;
        normalComposed=composeBody(bodyH,priorityFonts[tier]);
      }
    }
    // Compare the grid against the complete normal composition (including
    // its reserved footer). Keep Today/Tomorrow priority on equal counts.
    // Grid scratch is separate from the reusable row-planning scratch.
    EditorialReminderSection* grid=(h<=152 && w>=2*h && w>=318 && primary->count>=2)
      ?editorialPairScratch():nullptr;
    if(grid && planEditorialSpread(grid[0],primary,primaryHeading,x,y,w,h,priorityFonts[tier]) &&
       (!normalComposed || editorialBetterPair(plan,grid[0].shown,0) ||
        (plan.sectionCount==1 && grid[0].shown==plan.sections[0].shown))) {
      plan.sections[0]=grid[0];
      plan.family=REM_EDIT_SPREAD;plan.sectionCount=1;plan.laterShown=0;
      plan.footerH=0;bodyH=h;
      plan.footerInline=grid[0].shown<g_cache->count;
      normalComposed=true;
    }
    if(!normalComposed)continue;
    composed=true;
    break;
  }
  if(!composed)return false;

  // Controlled optical balance: sections share a secondary-heading baseline.
  // Large Fraunces ink belongs to real reminder content, never Today/Tomorrow.
  if(plan.family==REM_EDIT_TWO_COLUMNS) {
    int used=max(plan.sections[0].usedH,plan.sections[1].usedH);
    const int shift=plan.laterShown?0:min(78,max(0,(bodyH-used)*30/100));
    editorialShiftSection(plan.sections[0],shift);
    editorialShiftSection(plan.sections[1],shift);
  } else if(plan.family==REM_EDIT_TWO_STORIES) {
    // Sections already own separate reserved vertical rectangles.
    for(int i=0;i<2;++i) {
      EditorialReminderSection& s=plan.sections[i];
      editorialShiftSection(s,min(18,max(0,(s.h-s.usedH)/4)));
    }
  } else if(plan.family==REM_EDIT_STACKED) {
    EditorialReminderSection& s=plan.sections[0];
    const int shift=min(92,max(0,(bodyH-s.usedH)*32/100));
    editorialShiftSection(s,shift);
  } else if(plan.family==REM_EDIT_SPREAD) {
    // Grid rows share a top alignment; the overflow count shares the
    // day-heading strip rather than consuming another reminder row.
  } else {
    EditorialReminderSection& s=plan.sections[0];
    editorialShiftSection(s,max(0,(bodyH-s.usedH)/2));
  }
  plan.shown=plan.laterShown;
  for(int i=0;i<plan.sectionCount;++i)plan.shown+=plan.sections[i].shown;
  if(plan.shown<=0)return false;
  plan.overflow=max(0,g_cache->count-plan.shown);
  plan.footerX=x;plan.footerW=w;
  plan.footerY=y+h-plan.footerH;
  if(plan.footerInline) {
    char text[24]={0};
    snprintf(text,sizeof(text),reminderLabel("+%d more","+%d til"),plan.overflow);
    const GFXfont* font=RemindEditorialFonts::dm18();
    plan.footerW=textWidth(text,font);
    plan.footerX=x+w-plan.footerW;
    plan.footerY=y;
  }
  return true;
}

static void paintEditorialText(const char* text,const GFXfont* font,
                               int x,int top) {
  int16_t x1=0,y1=0;uint16_t w=0,h=0;
  measureText(text,font,x1,y1,w,h);
  drawLeft(x-x1,top-y1,text,font,Theme::ink());
}

// An empty but successfully loaded feed deserves a deliberate quiet state,
// not a fake item or changed backend semantics. All fonts are measured GFX.
static bool renderEditorialEmptyPreview(const Cell& c) {
  if(c.w<135 || c.h<95)return false;
  const char* heading=reminderLabel("No reminders","Ingen p\xE5minnelser");
  const char* detail=reminderLabel("Nothing upcoming","Ingenting planlagt");
  const int pad=max(9,min(22,(int)lroundf(min(c.w,c.h)*.070f)));
  const int width=c.w-pad*2, height=c.h-pad*2;
  const GFXfont* headlineFonts[]={
    RemindEditorialFonts::fraunces48(),
    RemindEditorialFonts::dm24(),RemindEditorialFonts::dm18()
  };
  const GFXfont* detailFonts[]={
    RemindEditorialFonts::dm18(),FONT_B9
  };
  for(int i=0;i<3;++i)for(int j=0;j<2;++j) {
    const GFXfont* hero=headlineFonts[i];
    const GFXfont* sub=detailFonts[j];
    const int heroH=editorialInkHeight(heading,hero);
    const int subH=editorialInkHeight(detail,sub);
    const int gap=height>220?22:height>140?14:9;
    const int blockH=heroH+gap+subH;
    if(blockH>height ||
       !editorialFitsInk(heading,hero,width,height) ||
       !editorialFitsInk(detail,sub,width,height))continue;
    const int headingX=c.x+(c.w-textWidth(heading,hero))/2;
    const int detailX=c.x+(c.w-textWidth(detail,sub))/2;
    const int top=c.y+(c.h-blockH)/2;
    paintEditorialText(heading,hero,headingX,top);
    paintEditorialText(detail,sub,detailX,top+heroH+gap);
    return true;
  }
  return false;
}

static void paintEditorialSection(const EditorialReminderSection& section) {
  if(section.headingFont)
    paintEditorialText(section.heading,section.headingFont,
                       section.x,section.headingY);
  if(section.headingRuleY>=0)
    drawEditorialReminderRule(section.x,section.headingRuleY,section.w,1);
  for(int r=0;r<section.shown;++r) {
    const EditorialReminderRow& row=section.rows[r];
    const ReminderItem& item=g_cache->items[row.itemIdx];
    const int markerY=row.titleY+editorialInkHeight(row.lines[0],row.font)/2;
    if(row.kindMarker!=REMINDER_KIND_UNKNOWN)
      drawEditorialReminderKindMarker(row.kindMarker,row.titleX-9,markerY);
    else if(row.untimedMarker)
      drawEditorialReminderMarker(row.x+4,markerY);
    if(item.time[0])
      paintEditorialText(item.time,row.timeFont,
                         row.x,row.timeY);
    for(int line=0;line<row.lineCount;++line)
      paintEditorialText(row.lines[line],row.font,
                         row.titleX,row.titleY+line*row.lineStep);
  }
}

static bool renderEditorialRemindersPreview(const Cell& c,
                                            const ReminderBucket* buckets,int bucketCount) {
  if(!g_cache || !g_cache->ok)return false;
  if(g_cache->count==0)return renderEditorialEmptyPreview(c);
  if(!planEditorialReminders(c,buckets,bucketCount))return false;
  const EditorialReminderPlan& plan=*g_remindersEditorialPlan;
  if(plan.family==REM_EDIT_PANORAMA)
    paintEditorialText(plan.panoramaHeading,plan.panoramaHeadingFont,
                       plan.panoramaHeadingX,plan.panoramaHeadingY);
  for(int s=0;s<plan.sectionCount;++s)paintEditorialSection(plan.sections[s]);
  if(plan.family==REM_EDIT_TWO_COLUMNS)
    paintEditorialColumnRule(plan.sections[0],plan.sections[1]);
  if(plan.laterShown)editorialLaterDays(plan,buckets,bucketCount,true);
  if(plan.overflow>0 && (plan.footerH>0 || plan.footerInline)) {
    char text[24]={0};
    snprintf(text,sizeof(text),reminderLabel("+%d more","+%d til"),plan.overflow);
    const GFXfont* font=RemindEditorialFonts::dm18();
    const int height=plan.footerInline?plan.sections[0].headingH:plan.footerH;
    if(editorialFitsInk(text,font,plan.footerW,height))
      paintEditorialText(text,font,plan.footerX,plan.footerY+(plan.footerInline?0:2));
  }
  return true;
}
#endif // REMIND_REMINDERS_EDITORIAL_PREVIEW_ENABLED
