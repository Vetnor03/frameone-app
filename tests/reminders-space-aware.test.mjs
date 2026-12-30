import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import { deviceReminderKindFields, selectReminderDisplayGroups } from '../app/lib/device/remindersFeed.ts';

test('new frames receive later dates within the item budget, older frames keep two dates', () => {
  const items = [26, 24, 25, 27].map(day => ({ occurrence_date: '2026-12-' + day, day }));
  const days = rows => rows.map(item => item.day);
  assert.deepEqual(days(selectReminderDisplayGroups(items, 10)), [24, 25]);
  assert.deepEqual(days(selectReminderDisplayGroups(items, 3, true)), [24, 25, 26]);
});

test('new firmware receives a compact source-derived kind; legacy and ambiguous items stay unchanged', () => {
  const tasks = ['google-tasks', 'microsoft-todo', 'todoist'];
  const events = ['google-calendar', 'calendar-link', 'familywall', 'teams', 'spond', 'local-events'];
  for (const source of tasks) {
    assert.deepEqual(deviceReminderKindFields({ source, display_time: '12:00' }, true), { kind: 1 });
    assert.deepEqual(deviceReminderKindFields({ source, display_time: null }, true), { kind: 1 });
  }
  for (const source of events) {
    assert.deepEqual(deviceReminderKindFields({ source, display_time: null, is_all_day: true }, true), { kind: 2 });
    assert.deepEqual(deviceReminderKindFields({ source, display_time: '12:00' }, true), { kind: 2 });
  }
  for (const source of [...tasks, ...events, 'remind', 'waste', 'bonnetid', undefined, 'future-provider']) {
    assert.deepEqual(deviceReminderKindFields({ source }, false), {});
  }
  for (const source of ['remind', 'waste', 'bonnetid', undefined, 'future-provider']) {
    assert.deepEqual(deviceReminderKindFields({ source }, true), {});
  }
});

test('editorial reminders pack measured Today and Tomorrow rows, including small cells', t => {
  if (spawnSync('g++', ['--version']).error) {
    t.skip('g++ unavailable');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'reminders-space-'));
  try {
    const source = join(dir, 'test.cpp');
    const exe = join(dir, 'test');
    writeFileSync(source, String.raw`
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <new>
#include <string>
#include <vector>
using std::min;
using std::max;
struct GFXfont { int yAdvance, width, ink; };
static GFXfont small{16,6,10}, medium{20,8,14}, large{25,10,18}, hero{46,17,27}, emptyHero{62,25,35};
#define FONT_B9 (&small)
#define pgm_read_byte(p) (*(p))
namespace RemindEditorialFonts {
  const GFXfont* dm18(){return &medium;}
  const GFXfont* dm24(){return &large;}
  const GFXfont* fraunces48(){return &emptyHero;}
  const GFXfont* fraunces36(){return &hero;}
}
namespace Theme { int ink(){return 0;} }
struct Cell { int x,y,w,h; };
constexpr int MAX_BUCKET_ITEMS=10;
#include "ReminderPresentationKind.h"
#include "FrameDisplayLocale.h"
static bool testNorwegian=false;
static const char* reminderLabel(const char* en,const char* nb) { return FrameDisplayLocale::select(testNorwegian,en,nb); }
struct ReminderItem { char title[128]={}; char time[8]={}; ReminderPresentationKind kind=REMINDER_KIND_UNKNOWN; };
struct ReminderBucket { bool used=true; int count=0,daysUntil=0; int itemIdx[10]={}; };
struct Cache { bool ok=true; int count=0; ReminderItem items[10]; };
static Cache cache;
static Cache* g_cache=&cache;
static void safeCopy(char* dest,size_t n,const char* src) { std::snprintf(dest,n,"%s",src); }
static int textWidth(const char* s,const GFXfont* font){return int(std::strlen(s))*font->width;}
static void measureText(const char* s,const GFXfont* f,int16_t& x,int16_t& y,uint16_t& w,uint16_t& h){
  x=y=0; w=textWidth(s,f); h=*s?f->ink:0;
}
static int wrapTextToLines(const char* s,char out[][128],int cap,int w,const GFXfont* f,bool& complete) {
  const int limit=w/f->width;
  if(limit<=0){complete=false;return 0;}
  std::string remaining(s);
  int n=0;
  while(!remaining.empty() && n<cap){
    size_t take=std::min(remaining.size(),size_t(limit));
    if(take<remaining.size()){
      auto space=remaining.rfind(' ',take);
      if(space!=std::string::npos && space>0)take=space;
    }
    safeCopy(out[n++],128,remaining.substr(0,take).c_str());
    remaining.erase(0,take);
    while(!remaining.empty() && remaining.front()==' ')remaining.erase(0,1);
  }
  complete=remaining.empty(); return n;
}
static int findBucketByDaysUntil(const ReminderBucket* b,int n,int d){for(int i=0;i<n;i++)if(b[i].used && b[i].count>0 && b[i].daysUntil==d)return i;return -1;}
static int findPrimaryBucketIndex(const ReminderBucket*,int n){return n?0:-1;}
static void buildAdaptiveFallbackHeading(const ReminderBucket& day,char* s,size_t n){
  safeCopy(s,n,day.daysUntil==2?reminderLabel("On Friday","Fredag"):day.daysUntil==3?reminderLabel("On Saturday","L\xF8rdag"):reminderLabel("Upcoming","Kommende"));
}
static std::string painted;
struct TextInk { std::string text; int x,y,w,h; const GFXfont* font; };
static std::vector<TextInk> textInk;
static void drawLeft(int x,int y,const char* text,const GFXfont* f,int){
  painted+=std::string(text)+"|";
  textInk.push_back({text,x,y,textWidth(text,f),*text?f->ink:0,f});
}
struct InkBox { int x,y,w,h; };
static std::vector<InkBox> rules, markers;
static std::vector<ReminderPresentationKind> typedMarkers;
static void drawEditorialReminderRule(int x,int y,int w,int h){rules.push_back({x,y,w,h});}
static void drawEditorialReminderMarker(int x,int y){markers.push_back({x-3,y-3,7,7});}
static void drawEditorialReminderKindMarker(ReminderPresentationKind kind,int x,int y){
  typedMarkers.push_back(kind);
  markers.push_back({x-5,y-5,11,11});
}
#include "RemindersEditorialPreview.h"
static ReminderBucket days[2];
static void setup(int today,int tomorrow) {
  cache=Cache{}; days[0]=ReminderBucket{}; days[1]=ReminderBucket{};
  days[0].count=today; days[1].count=tomorrow; days[1].daysUntil=1;
  cache.count=today+tomorrow;
  for(int i=0;i<cache.count;++i){
    safeCopy(cache.items[i].title,128,"Event");
    safeCopy(cache.items[i].time,8,"18:00");
    if(i<today)days[0].itemIdx[i]=i;else days[1].itemIdx[i-today]=i;
  }
}
static void check(Cell cell,int today,int tomorrow,int overflow){
  assert(planEditorialReminders(cell,days,2));
  const auto& p=*g_remindersEditorialPlan;
  assert(p.sections[0].shown==today);
  assert((p.sectionCount==2?p.sections[1].shown:0)==tomorrow);
  assert(p.overflow==overflow);
  if(!overflow)assert(p.footerH==0);
  const int bottom=p.footerH?p.footerY-5:p.innerY+p.innerH;
  for(int i=0;i<p.sectionCount;i++){
    const auto& section=p.sections[i];
    assert(section.headingY>=p.innerY);
    for(int j=0;j<section.shown;j++){
      const auto& row=section.rows[j];
      assert(row.y>=p.innerY && row.y+row.h<=bottom);
    }
  }
  if(p.family==REM_EDIT_TWO_STORIES)
    assert(p.sections[0].y+p.sections[0].usedH<=p.sections[1].y);
}
static void checkPriority(Cell cell,int expectedFirst,const GFXfont* expectedFont){
  assert(planEditorialReminders(cell,days,2));
  const auto& p=*g_remindersEditorialPlan;
  const auto& first=p.sections[0].rows[0];
  assert(first.itemIdx==expectedFirst);
  assert(first.font==expectedFont);
  assert(first.timeFont==(expectedFont==&hero?&large:expectedFont));
  int shown=0;
  for(int s=0;s<p.sectionCount;s++){
    for(int r=0;r<p.sections[s].shown;r++){
      const auto& row=p.sections[s].rows[r];
      if(s||r){
        assert(row.font->ink<first.font->ink);
        assert(row.timeFont->ink<first.timeFont->ink);
      }
      shown++;
    }
  }
  assert(p.overflow==cache.count-shown);
}
int main(){
  // Wednesday 23 December. The first available date is tomorrow.
  setup(0,4);
  ReminderBucket dates[3];
  dates[0].daysUntil=1; dates[0].count=1;
  dates[1].daysUntil=2; dates[1].count=2; dates[1].itemIdx[0]=1; dates[1].itemIdx[1]=2;
  dates[2].daysUntil=3; dates[2].count=1; dates[2].itemIdx[0]=3;
  safeCopy(cache.items[0].title,128,"Christmas Eve");
  safeCopy(cache.items[1].time,8,"11:00");
  for(int i : {0,2,3})cache.items[i].time[0]=0;
  assert(renderEditorialRemindersPreview({0,0,400,360},dates,3));
  assert(painted=="Tomorrow|Christmas Eve|On Friday|11:00|Event|Event|On Saturday|Event|");
  assert(g_remindersEditorialPlan->shown==4 && !g_remindersEditorialPlan->overflow);
  assert(g_remindersEditorialPlan->sections[0].rows[0].font==&hero);
  // The tall, narrow field separates day groups without changing row
  // spacing, font priority or the actual user titles.
  assert(editorialDayGap(110)==10);
  assert(editorialDayGap(200)==16);
  assert(editorialDayGap(250)==22);
  {
    const auto& p=*g_remindersEditorialPlan;
    assert(p.family==REM_EDIT_TWO_STORIES && p.sectionCount==2);
    const auto& a=p.sections[0];
    const auto& b=p.sections[1];
    assert(b.headingY-(a.y+a.usedH)==22);
    assert(p.laterTop-(b.y+b.usedH)==22);
    assert(b.rows[1].y-(b.rows[0].y+b.rows[0].h)<22);
    for(const auto& ink:textInk)
      if(ink.text=="On Saturday")
        assert(ink.y==p.laterTop);
  }
  for(int w=200;w<=800;w+=200)for(int h=120;h<=480;h+=120){
    painted.clear();
    assert(renderEditorialRemindersPreview({0,0,w,h},dates,3));
    const auto& plan=*g_remindersEditorialPlan;
    assert(plan.shown+plan.overflow==4);
    assert((painted.find("On Saturday")!=std::string::npos)==(plan.shown==4));
    assert((painted.find(" more")!=std::string::npos)==(plan.overflow>0));
  }
  // More than three dates: paint-time replay preserves the same gap
  // between later day groups, and the newest day does not crowd the others.
  {
    ReminderBucket sparse[4];
    for(int i=0;i<4;++i){
      sparse[i].daysUntil=i+1;
      sparse[i].count=1;
      sparse[i].itemIdx[0]=i;
    }
    painted.clear(); textInk.clear();
    assert(renderEditorialRemindersPreview({0,0,310,480},sparse,4));
    const auto& p=*g_remindersEditorialPlan;
    assert(p.family==REM_EDIT_TWO_STORIES && p.laterShown==2 && p.overflow==0);
    int thirdInkEnd=0, fourthHeading=0;
    for(size_t i=0;i<textInk.size();++i) {
      const auto& ink=textInk[i];
      if(ink.text=="On Saturday"){
        assert(ink.y==p.laterTop);
        assert(i+1<textInk.size() && textInk[i+1].text=="Event");
        thirdInkEnd=textInk[i+1].y+textInk[i+1].h;
      }
      if(ink.text=="Upcoming")fourthHeading=ink.y;
    }
    assert(thirdInkEnd>0 && fourthHeading-thirdInkEnd>=22);
  }
  // Both languages keep the same title text and day grouping.
  testNorwegian=true; painted.clear();
  assert(renderEditorialRemindersPreview({0,0,400,360},dates,3));
  assert(painted=="I morgen|Christmas Eve|Fredag|11:00|Event|Event|L\xF8rdag|Event|");
  for(int w=200;w<=800;w+=200)for(int h=120;h<=480;h+=120){
    painted.clear();
    assert(renderEditorialRemindersPreview({0,0,w,h},dates,3));
    const auto& plan=*g_remindersEditorialPlan;
    assert(plan.shown+plan.overflow==4);
    assert((painted.find(" til")!=std::string::npos)==(plan.overflow>0));
    assert(painted.find("Tomorrow")==std::string::npos);
  }
  setup(2,2); painted.clear();
  assert(renderEditorialRemindersPreview({0,0,800,480},days,2));
  assert(painted.find("I dag")!=std::string::npos);
  assert(painted.find("I morgen")!=std::string::npos);
  // System headings may be translated; titles stay in their original language.
  for(bool locale : {false,true}){
    testNorwegian=locale;
    setup(2,0); painted.clear();
    safeCopy(cache.items[0].title,128,"Pick up Emma");
    safeCopy(cache.items[1].title,128,"Hent n\xF8kkel");
    assert(renderEditorialRemindersPreview({0,0,800,480},days,2));
    assert(painted.find("Pick up Emma")!=std::string::npos);
    assert(painted.find("Hent n\xF8kkel")!=std::string::npos);
    assert(painted.find(locale?"I dag":"Today")!=std::string::npos);
  }
  testNorwegian=true;
  setup(0,0); painted.clear();
  assert(renderEditorialEmptyPreview({0,0,800,480}));
  assert(painted.find("Ingen p\xE5minnelser")!=std::string::npos);
  setup(0,4);
  testNorwegian=false;
  dates[1].daysUntil=5;
  assert(planEditorialReminders({0,0,400,360},dates,3));
  assert(std::strcmp(g_remindersEditorialPlan->secondaryHeading,"On Saturday")==0);

  setup(1,1); check({0,0,220,130},1,1,0);
  setup(1,2);
  safeCopy(cache.items[1].title,128,"A longer reminder title that wraps");
  check({0,0,390,310},1,2,0);
  setup(1,3); check({0,0,310,300},1,3,0);
  setup(1,7); check({0,0,150,130},1,0,7);
  // A busy cell may hide later items rather than shrink the next reminder.
  setup(7,0); checkPriority({0,0,220,130},0,&large);
  assert(g_remindersEditorialPlan->overflow>0);
  // Only one hero, even when both days fit.
  setup(2,2); checkPriority({0,0,390,260},0,&large);
  assert(g_remindersEditorialPlan->sectionCount==2);
  // Tomorrow inherits priority when no Today reminders remain.
  setup(0,3); checkPriority({0,0,310,200},0,&large);
  assert(std::strcmp(g_remindersEditorialPlan->primaryHeading,"Tomorrow")==0);
  // Horizontal layouts must honor the same hierarchy.
  setup(2,0); checkPriority({0,0,800,120},0,&large);
  assert(g_remindersEditorialPlan->family==REM_EDIT_SPREAD);
  // Short-wide cells use the available width, not a dedicated day-label column.
  // Check several widths and content lengths instead of a fixed prayer layout.
  for(int width: {460,600,800}) {
    setup(0,10);
    const char* names[]={"Dentist","Lunch","Collect parcel","Call Ola","Meeting",
                         "Read","Gym","Dinner","Shopping","Walk"};
    for(int i=0;i<10;++i)safeCopy(cache.items[i].title,128,names[i]);
    checkPriority({0,0,width,120},0,&large);
    const auto& grid=*g_remindersEditorialPlan;
    assert(grid.family==REM_EDIT_SPREAD);
    assert(grid.shown>=4 && grid.overflow==10-grid.shown);
    assert(grid.footerInline && grid.footerH==0);
    const auto& section=grid.sections[0];
    assert(section.rows[0].x==grid.innerX && section.rows[1].x>grid.innerX);
    assert(section.rows[0].y==section.rows[1].y);
    assert(grid.footerY==section.headingY);
    assert(grid.footerX>=section.x+textWidth(section.heading,section.headingFont));
    assert(grid.footerX+grid.footerW<=grid.innerX+grid.innerW);
    for(int i=0;i<section.shown;++i) {
      const auto& row=section.rows[i];
      assert(row.itemIdx==i);
      assert(row.x>=grid.innerX && row.x+row.w<=grid.innerX+grid.innerW);
      assert(row.y>=section.headingY+section.headingH);
      assert(row.y+row.h<=grid.innerY+grid.innerH);
      for(int j=0;j<i;++j) {
        const auto& prev=section.rows[j];
        assert(row.x>=prev.x+prev.w || prev.x>=row.x+row.w ||
               row.y>=prev.y+prev.h || prev.y>=row.y+row.h);
        if(row.x==prev.x && !row.stackedTime && !prev.stackedTime)
          assert(row.titleX==prev.titleX);
      }
    }
  }
  setup(0,3); checkPriority({0,0,600,120},0,&large);
  assert(g_remindersEditorialPlan->shown==3);
  assert(!g_remindersEditorialPlan->footerInline && g_remindersEditorialPlan->footerH==0);
  // A long primary title must still appear in full and retain priority.
  setup(0,8);
  safeCopy(cache.items[0].title,128,"A longer reminder title that needs additional width to fit");
  checkPriority({0,0,600,120},0,&large);
  // The grid must not displace Tomorrow if both days already fit.
  setup(2,2); checkPriority({0,0,600,120},0,&large);
  assert(g_remindersEditorialPlan->sectionCount==2);
  assert(g_remindersEditorialPlan->shown==4);
  // The intermediate serif hero remains available in roomy views.
  setup(1,1); checkPriority({0,0,800,480},0,&hero);
  // The clock remains above the hero title, not beside it.
  setup(0,4);
  safeCopy(cache.items[0].title,128,"God jul fra alle oss i Improbonanza");
  checkPriority({0,0,400,320},0,&hero);
  const auto& row=g_remindersEditorialPlan->sections[0].rows[0];
  assert(row.lineCount==2 && row.stackedTime);
  assert(row.titleX==row.x && row.timeY<row.titleY);
  // Many reminders must not demote the primary title when the full title fits.
  setup(7,0); checkPriority({0,0,400,320},0,&hero);
  const auto& busy=g_remindersEditorialPlan->sections[0].rows[0];
  assert(busy.stackedTime && busy.titleX==busy.x && busy.timeY<busy.titleY);
  // If a full long title needs a smaller tier, time still stays above it.
  setup(1,0);
  safeCopy(cache.items[0].title,128,"A longer reminder title with additional words that must fit completely");
  checkPriority({0,0,400,320},0,&large);
  assert(g_remindersEditorialPlan->sections[0].rows[0].stackedTime);
  // Four-day family agenda: stand-alone temperatures originate as
  // untimed titles, not a separate device weather field. Preserve every
  // title/ordering, but temperature text must never become the hero.
  cache=Cache{};
  ReminderBucket agenda[4];
  const int dayCounts[]={2,2,2,4};
  const char* titles[]={"4\260","Buy groceries","Walk","6\260","School meeting",
                        "4\260","Family visit","Football","Waste collection","2\260"};
  int pos=0;
  for(int day=0;day<4;++day){
    agenda[day].daysUntil=day; agenda[day].count=dayCounts[day];
    for(int j=0;j<dayCounts[day];++j){
      agenda[day].itemIdx[j]=pos;
      safeCopy(cache.items[pos].title,128,titles[pos]);
      ++pos;
    }
  }
  cache.count=pos;
  for(int i : {2,4,6,7})safeCopy(cache.items[i].time,8,"12:00");
  assert(editorialTemperatureLabel(cache.items[0]));
  assert(!editorialTemperatureLabel(cache.items[1]));
  ReminderItem ordinary;
  safeCopy(ordinary.title,128,"Yoga 30\260");
  assert(!editorialTemperatureLabel(ordinary));
  safeCopy(ordinary.title,128,"-2,5\260 C");
  assert(editorialTemperatureLabel(ordinary));
  safeCopy(ordinary.time,8,"09:00");
  assert(!editorialTemperatureLabel(ordinary));
  for(Cell c : {Cell{0,0,800,480}, Cell{0,120,800,360}, Cell{0,120,400,360}}){
    painted.clear(); textInk.clear(); rules.clear(); markers.clear();
    assert(renderEditorialRemindersPreview(c,agenda,4));
    const auto& p=*g_remindersEditorialPlan;
    assert(p.shown+p.overflow==10);
    if(c.w==800) {
      assert(p.shown==10 && p.overflow==0);
      assert(p.family==REM_EDIT_TWO_COLUMNS);
      assert(p.laterShown==6);
      assert(p.sections[0].rows[0].font==&medium);
      assert(p.sections[0].rows[1].font==&hero);
      assert(p.sections[0].rows[1].untimedMarker);
      assert(!p.sections[0].rows[0].untimedMarker);
      assert(!p.sections[1].rows[0].untimedMarker);
      // Later days share their row; both columns are actually used.
      const TextInk* third=nullptr; const TextInk* fourth=nullptr;
      for(const auto& t : textInk){
        if(t.text=="On Friday")third=&t;
        if(t.text=="On Saturday")fourth=&t;
      }
      assert(third && fourth && third->y==fourth->y && third->x<fourth->x);
      assert(rules.size()>=6);
    }
    for(const auto& r:rules){
      assert(r.w>0 && r.h>0 && r.x>=c.x && r.y>=c.y);
      assert(r.x+r.w<=c.x+c.w && r.y+r.h<=c.y+c.h);
      for(const auto& t:textInk)
        assert(r.x+r.w<=t.x || t.x+t.w<=r.x || r.y+r.h<=t.y || t.y+t.h<=r.y);
    }
    for(const auto& m:markers){
      assert(m.x>=c.x && m.y>=c.y && m.x+m.w<=c.x+c.w && m.y+m.h<=c.y+c.h);
      for(const auto& t:textInk)
        assert(m.x+m.w<=t.x || t.x+t.w<=m.x || m.y+m.h<=t.y || t.y+t.h<=m.y);
    }
    for(int i=0;i<cache.count;i++)assert(std::strcmp(cache.items[i].title,titles[i])==0);
  }
  // All 16 grid rectangles exercise the same renderer, and drawn rules
  // and markers cannot escape the cell even when overflow is required.
  for(int w=200;w<=800;w+=200)for(int h=120;h<=480;h+=120){
    painted.clear(); textInk.clear(); rules.clear(); markers.clear();
    const Cell c{11,19,w,h};
    assert(renderEditorialRemindersPreview(c,agenda,4));
    const auto& p=*g_remindersEditorialPlan;
    assert(p.shown+p.overflow==cache.count);
    for(const auto& r:rules){
      assert(r.x>=c.x && r.y>=c.y && r.x+r.w<=c.x+c.w && r.y+r.h<=c.y+c.h);
      for(const auto& t:textInk)
        assert(r.x+r.w<=t.x || t.x+t.w<=r.x || r.y+r.h<=t.y || t.y+t.h<=r.y);
    }
    for(const auto& m:markers){
      assert(m.x>=c.x && m.y>=c.y && m.x+m.w<=c.x+c.w && m.y+m.h<=c.y+c.h);
      for(const auto& t:textInk)
        assert(m.x+m.w<=t.x || t.x+t.w<=m.x || m.y+m.h<=t.y || t.y+t.h<=m.y);
    }
  }
  // Wire decode stays neutral for missing/invalid/future fields.
  assert(decodeReminderKind(0)==REMINDER_KIND_UNKNOWN);
  assert(decodeReminderKind(-1)==REMINDER_KIND_UNKNOWN);
  assert(decodeReminderKind(42)==REMINDER_KIND_UNKNOWN);
  assert(decodeReminderKind(1)==REMINDER_KIND_TASK);
  assert(decodeReminderKind(2)==REMINDER_KIND_EVENT);

  // A timed task is still a task; an all-day calendar event is still an
  // event. Unknown untimed entries remain neutral, not fictitious tasks.
  setup(6,0);
  cache.items[0].kind=REMINDER_KIND_TASK;
  safeCopy(cache.items[0].title,128,"Timed task");
  cache.items[1].kind=REMINDER_KIND_EVENT;
  safeCopy(cache.items[1].title,128,"All-day event");
  cache.items[1].time[0]=0;
  cache.items[2].kind=REMINDER_KIND_TASK;
  safeCopy(cache.items[2].title,128,"Untimed task");
  cache.items[2].time[0]=0;
  cache.items[3].kind=REMINDER_KIND_EVENT;
  safeCopy(cache.items[3].title,128,"Timed event");
  cache.items[4].kind=REMINDER_KIND_UNKNOWN;
  safeCopy(cache.items[4].title,128,"Untyped reminder");
  cache.items[4].time[0]=0;
  cache.items[5].kind=REMINDER_KIND_EVENT;
  safeCopy(cache.items[5].title,128,"5\260");
  cache.items[5].time[0]=0;
  typedMarkers.clear(); textInk.clear(); rules.clear(); markers.clear(); painted.clear();
  assert(renderEditorialRemindersPreview({0,0,800,480},days,2));
  assert(g_remindersEditorialPlan->shown==6);
  const auto& typed=*g_remindersEditorialPlan;
  const auto& section=typed.sections[0];
  assert(section.rows[0].kindMarker==REMINDER_KIND_TASK);
  assert(section.rows[0].stackedTime);
  assert(section.rows[1].kindMarker==REMINDER_KIND_EVENT);
  assert(section.rows[2].kindMarker==REMINDER_KIND_TASK);
  assert(section.rows[3].kindMarker==REMINDER_KIND_EVENT);
  assert(section.rows[4].kindMarker==REMINDER_KIND_UNKNOWN && section.rows[4].untimedMarker);
  assert(section.rows[5].kindMarker==REMINDER_KIND_UNKNOWN && !section.rows[5].untimedMarker);
  assert((typedMarkers==std::vector<ReminderPresentationKind>{REMINDER_KIND_TASK,REMINDER_KIND_EVENT,REMINDER_KIND_TASK,REMINDER_KIND_EVENT}));
  assert(section.rows[5].font==&medium);
  // The markers must not overlap titles, times or the cell boundary.
  for(const auto& m:markers){
    assert(m.x>=0 && m.y>=0 && m.x+m.w<=800 && m.y+m.h<=480);
    for(const auto& t:textInk)
      assert(m.x+m.w<=t.x || t.x+t.w<=m.x || m.y+m.h<=t.y || t.y+t.h<=m.y);
  }
  // Source-authoritative task titles that happen to be degree labels are
  // still genuine tasks, and hints can be omitted to fit a long title.
  ReminderItem taskDegree;
  taskDegree.kind=REMINDER_KIND_TASK; safeCopy(taskDegree.title,128,"5\260");
  assert(!editorialTemperatureLabel(taskDegree));
  for(int w=200;w<=800;w+=200)for(int h=120;h<=480;h+=120){
    typedMarkers.clear(); textInk.clear(); rules.clear(); markers.clear();
    assert(renderEditorialRemindersPreview({11,19,w,h},days,2));
    assert(g_remindersEditorialPlan->shown+g_remindersEditorialPlan->overflow==6);
    for(const auto& m:markers){
      assert(m.x>=11 && m.y>=19 && m.x+m.w<=11+w && m.y+m.h<=19+h);
      for(const auto& t:textInk)
        assert(m.x+m.w<=t.x || t.x+t.w<=m.x || m.y+m.h<=t.y || t.y+t.h<=m.y);
    }
  }
  // Marker clearance may never be the reason a complete title disappears.
  setup(1,0);
  cache.items[0].kind=REMINDER_KIND_TASK;cache.items[0].time[0]=0;
  safeCopy(cache.items[0].title,128,"12345678901234567890");
  EditorialReminderRow rowWithFallback;
  assert(planEditorialRow(rowWithFallback,0,0,0,165,33,&medium));
  assert(rowWithFallback.kindMarker==REMINDER_KIND_UNKNOWN);
  // Compact cells still use the original side-caption arrangement.
  setup(1,0); checkPriority({0,0,220,130},0,&large);
  assert(!g_remindersEditorialPlan->sections[0].rows[0].stackedTime);
}
`);
    const include = fileURLToPath(new URL('../frame/src/modules/', import.meta.url));
    const build = spawnSync('g++', ['-std=c++17', '-I', include, source, '-o', exe], { encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr);
    const run = spawnSync(exe, [], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
