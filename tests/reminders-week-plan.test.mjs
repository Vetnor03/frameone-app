import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { buildReminderWeekPlan } from '../app/lib/device/remindersFeed.ts'
import { buildContentRequestPlan, physicalRenderDigest, physicalModuleDeadlines } from '../app/lib/device/contentSignatureBase.mjs'

function item(id, date, title, source = 'google-calendar', time = '12:30') {
  return { reminder_id: id, occurrence_date: date, display_date: date, title, source,
    repeat: 'none', display_time: time, due_time: time, days_until: 0, is_overdue: false }
}

test('seven dates span New Year and busy days do not consume other days', () => {
  const date = '2026-12-30'
  const busy = Array.from({ length: 12 }, (_, i) => item(String(i), date, 'Avtale ' + i))
  const items = [
    ...busy, item('same', '2026-12-31', 'Hent nøkkel', 'google-tasks', null),
    item('same', '2027-01-01', 'Hent nøkkel', 'google-tasks', null),
    item('same', '2027-01-01', 'Hent nøkkel', 'google-tasks', null),
    item('late', '2027-01-05', 'Sunday plans', 'spond', '8:00'),
    item('outside', '2027-01-06', 'Outside week'), item('past', '2026-12-29', 'Past')
  ]
  const plan = buildReminderWeekPlan(items, date)
  assert.deepEqual(plan.days.map(day => day.date), ['2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05'])
  assert.deepEqual(plan.days.map(day => day.total), [12,1,1,0,0,0,1])
  assert.equal(plan.days[0].items.length, 4)
  assert.deepEqual(plan.days[1].items[0], { title: 'Hent nøkkel', time: '', kind: 1 })
  assert.deepEqual(plan.days[6].items[0], { title: 'Sunday plans', time: '08:00', kind: 2 })
  assert.throws(() => buildReminderWeekPlan([], '2026-02-30'))
})

test('weekly titles stay in their language and oversized input is bounded visibly', () => {
  const long = 'Ø'.repeat(120)
  const plan = buildReminderWeekPlan([item('a','2026-12-30',long)], '2026-12-30')
  const title = plan.days[0].items[0].title
  assert.ok(Buffer.byteLength(title,'utf8') <= 92)
  assert.ok(title.endsWith('...') && !title.includes('\uFFFD'))
})

test('only full-screen content requests and signatures use the week; midnight and event boundaries stay scheduled', () => {
  const full = { module:'reminders', slot:0, colSpan:4, rowSpan:4, w:800,h:480 }
  const partial = { ...full, w:600, colSpan:3 }
  const now = Date.parse('2026-12-30T10:00:00Z')
  const request = cell => new URL(buildContentRequestPlan({ settings:{cells:[cell]},deviceId:'test',origin:'https://example.test',now }).requests[0].url)
  assert.equal(request(full).searchParams.get('week_plan'),'1')
  assert.equal(request(partial).searchParams.get('week_plan'),null)
  const a = { items: [], week_plan: buildReminderWeekPlan([], '2026-12-30') }
  const b = { items: [], week_plan: buildReminderWeekPlan([item('x','2027-01-05','Late week event')], '2026-12-30') }
  const c = { items: [], week_plan: buildReminderWeekPlan([], '2026-12-31') }
  const digest = (data, cell) => physicalRenderDigest('reminders', data, cell, { language:'en' }, now)
  assert.notEqual(digest(a,full),digest(b,full))
  assert.notEqual(digest(a,full),digest(c,full))
  assert.equal(digest(a,partial),digest(b,partial))
  const deadlines = physicalModuleDeadlines({ settings:{cells:[full]}, sources:{reminders:b},now }).reminders
  assert.ok(deadlines.some(d => d.reason==='midnight'))
  assert.ok(deadlines.some(d => d.reason==='reminder_boundary' && d.at>Date.parse('2027-01-05T00:00:00Z')))
})

test('weekly endpoint stays opt-in and firmware fetches once outside painting', () => {
  const main=readFileSync('frame/src/modules/ModuleReminders.cpp','utf8')
  const route=readFileSync('app/api/device/reminders/route.ts','utf8')
  assert.match(main,/c\.colSpan==4 && c\.rowSpan==4 && c\.w==FRAME_W && c\.h==FRAME_H/)
  assert.match(main,/if \(week\) url \+= "&week_plan=2"/)
  assert.equal((main.match(/httpGetAuth\(/g) || []).length,1)
  assert.match(main,/if \(isFullReminderWeekCell\(c\) && g_weekPlan && renderReminderWeekPlan/)
  assert.match(main,/void finishRender\(\) \{[\s\S]*?resetWeekPlan\(\)/)
  assert.match(route,/if \(splitFeedRequested \|\| weekRequested\) \{\s*const auth = await authenticatePhysicalDevice/)
  assert.match(route,/const weekPlan = weekRequested \? buildReminderWeekPlan\(combinedItems, todayYmd\)/)
  assert.match(route,/if \(weekMode === '2'\) return NextResponse.json\(\{ week_plan: weekPlan \}/)
  assert.ok(route.indexOf("if (weekMode === '2')") < route.indexOf('const optimizerItems ='))
})

test('native 800x480 week rendering keeps each day readable in dark and light, with true overflow', t => {
  if (spawnSync('g++',['--version']).error) { t.skip('g++ unavailable');return }
  const dir=mkdtempSync(join(tmpdir(),'remind-week-'))
  try {
    const source=join(dir,'test.cpp'), exe=join(dir,'test')
    writeFileSync(source,String.raw`
#include <algorithm>
#include <cassert>
#include <cstdint>
#include <cstring>
#include <cstdio>
#include <string>
#include <vector>
using std::max;using std::min;
struct Cell { int x,y,w,h,slot=0,gridCol=0,gridRow=0,colSpan=4,rowSpan=4; };
static bool isFullReminderWeekCell(const Cell& c) {return c.colSpan==4 && c.rowSpan==4 && c.w==800 && c.h==480;}
#include "ReminderPresentationKind.h"
#include "FrameDisplayLocale.h"
struct GFXfont {int yAdvance,width,ink;};
static GFXfont small{16,7,10}, medium{21,9,15}, large{28,12,20}, hero{43,19,31};
#define FONT_B9 (&small)
namespace RemindEditorialFonts {
const GFXfont* dm18(){return &medium;} const GFXfont* dm24(){return &large;} const GFXfont* fraunces36(){return &hero;}
}
static bool nb=false,dark=true;
namespace Theme{uint16_t ink(){return dark?1:0;}uint16_t paper(){return dark?0:1;}}
static bool remindersNorwegian(){return nb;}
static const char* reminderLabel(const char* en,const char* no){return nb?no:en;}
static void safeCopy(char* out,size_t n,const char* in){snprintf(out,n,"%s",in);}
static bool parseYMD10(const char* date,int& y,int& m,int& d){return sscanf(date,"%d-%d-%d",&y,&m,&d)==3;}
static int weekdayIndexYMD(int y,int m,int d){
  int offsets[]={0,3,2,5,0,3,5,1,4,6,2,4};if(m<3)--y;return (y+y/4-y/100+y/400+offsets[m-1]+d)%7;
}
static int textWidth(const char* text,const GFXfont* font){return strlen(text)*font->width;}
static void measureText(const char* text,const GFXfont* f,int16_t& x1,int16_t& y1,uint16_t& w,uint16_t& h){
  x1=y1=0;w=textWidth(text,f);h=*text?f->ink:0;
}
struct Ink {int x,y,w,h,color;std::string text;};
static std::vector<Ink> drawn, rules, marks, fills;
static void drawLeft(int x,int y,const char* text,const GFXfont* f,uint16_t color){
  drawn.push_back({x,y,textWidth(text,f),f->ink,color,text});
}
static void drawEditorialReminderRule(int x,int y,int w,int h){rules.push_back({x,y,w,h,Theme::ink(),""});}
static void drawEditorialReminderKindMarker(ReminderPresentationKind kind,int x,int y){
  marks.push_back({x-5,y-5,11,11,Theme::ink(),kind==REMINDER_KIND_TASK?"task":"event"});
}
struct DisplayCore {
  static DisplayCore& get(){static DisplayCore d;return d;}
  void fillRect(int x,int y,int w,int h,uint16_t color){fills.push_back({x,y,w,h,color,""});}
};
#include "RemindersWeekPlan.h"
static bool intersects(const Ink& a,const Ink& b){return a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;}
static void checkBounds(const Ink& x){assert(x.w>0 && x.h>0 && x.x>=0 && x.y>=0 && x.x+x.w<=800 && x.y+x.h<=480);}
int main(){
  ReminderWeekPlan plan;
  const char* dates[]={"2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-04","2027-01-05"};
  for(int i=0;i<7;++i)safeCopy(plan.days[i].date,11,dates[i]);
  plan.days[0].total=12;plan.days[0].count=4;
  for(int i=0;i<4;++i){
    safeCopy(plan.days[0].items[i].title,96,"Langt sammensattord som skal brytes");
    safeCopy(plan.days[0].items[i].time,6,"12:30");
    plan.days[0].items[i].kind=REMINDER_KIND_EVENT;
  }
  plan.days[2].total=plan.days[2].count=1;
  safeCopy(plan.days[2].items[0].title,96,"Lekser");plan.days[2].items[0].kind=REMINDER_KIND_TASK;
  plan.days[6].total=plan.days[6].count=1;
  safeCopy(plan.days[6].items[0].title,96,"Swim");
  for(bool lang:{false,true})for(bool theme:{false,true}){
    nb=lang;dark=theme;drawn.clear();rules.clear();marks.clear();fills.clear();
    assert(renderReminderWeekPlan({0,0,800,480},plan));
    assert(fills.size()==1 && fills[0].color==Theme::ink());
    int overflow=0,task=0,late=0,dayNumbers=0;
    for(const auto& ink:drawn){
      checkBounds(ink);
      if(ink.text=="30"||ink.text=="31"||ink.text=="1"||ink.text=="2"||ink.text=="3"||ink.text=="4"||ink.text=="5") ++dayNumbers;
      if(ink.text=="Lekser"){++task;assert(ink.x>=22+2*108);}
      if(ink.text=="Swim"){++late;assert(ink.x>=22+6*108);}
      if(ink.text[0]=='+'){++overflow;assert(ink.x<130);assert(ink.y>400);}
      if(ink.y>=146 && ink.x>=22 && ink.x<778){
        int col=min(6,(ink.x-22)/108);
        assert(ink.x+ink.w<=22+(col+1)*108);
      }
      for(const auto& r:rules)assert(!intersects(ink,r));
      for(const auto& m:marks)assert(!intersects(ink,m));
      if(ink.y>=78 && ink.y<146 && ink.x<130) assert(ink.color==Theme::paper());
      else assert(ink.color==Theme::ink());
    }
    for(const auto& r:rules)checkBounds(r);
    for(const auto& m:marks)checkBounds(m);
    for(size_t i=0;i<drawn.size();++i)for(size_t j=i+1;j<drawn.size();++j)assert(!intersects(drawn[i],drawn[j]));
    assert(overflow==1 && task==1 && late==1 && dayNumbers==7);
  }
  drawn.clear();assert(!renderReminderWeekPlan({0,0,600,480,0,0,0,3,4},plan));assert(drawn.empty());
  ReminderWeekPlan empty;
  for(int i=0;i<7;++i)safeCopy(empty.days[i].date,11,dates[i]);
  assert(renderReminderWeekPlan({0,0,800,480},empty));
  assert(!drawn.empty());
}
`)
    const include=fileURLToPath(new URL('../frame/src/modules/',import.meta.url))
    const build=spawnSync('g++',['-std=c++17','-I',include,source,'-o',exe],{encoding:'utf8'})
    assert.equal(build.status,0,build.stderr)
    const run=spawnSync(exe,[],{encoding:'utf8'})
    assert.equal(run.status,0,run.stderr)
  } finally {rmSync(dir,{recursive:true,force:true})}
})
