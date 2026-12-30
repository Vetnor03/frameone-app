import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import {
  buildReminderWeekPlan, buildGoogleCalendarItems, buildCalendarLinkItems,
  buildFamilyWallCalendarItems, buildTeamsMeetingItems, buildSpondReminderItems,
  buildTodoistReminderItems, buildMicrosoftTodoReminderItems, buildGoogleTasksReminderItems,
  buildWasteCollectionItems, buildIrnReminderItems, buildLocalEventFrameItem,
} from '../app/lib/device/remindersFeed.ts'
import { REMINDER_CELL_SOURCES, legacyReminderSourceEnabled } from '../app/lib/device/reminderCellSources.mjs'
import {
  fastForwardFixedReminderOccurrence, firstReminderOccurrenceDate, nextReminderOccurrenceDate, normalizeRepeatWeekdays,
} from '../app/lib/reminders/recurrence.ts'
import { norwegianStarterReminderDate } from '../app/lib/onboardingDefaults.ts'
import { reminderClockBoundaryReached } from '../app/lib/device/reminderClockBoundary.ts'

// Exercise the real manual occurrence generator without importing Next.js,
// opening database connections, or replacing its recurrence/expiry logic.
const route = readFileSync(new URL('../app/api/device/reminders/route.ts', import.meta.url), 'utf8')
const slice = (from, to) => {
  const start = route.indexOf(from), end = route.indexOf(to, start)
  assert.ok(start >= 0 && end > start, from)
  return route.slice(start, end)
}
const helpers = slice('function pad2(', 'async function sharedDeviceIdsForFrame(')
  + slice('function hasExplicitReminderEnd(', 'export async function GET(')
const manual = new Function(
  'fastForwardFixedReminderOccurrence', 'firstReminderOccurrenceDate', 'nextReminderOccurrenceDateShared',
  'normalizeRepeatWeekdays', 'norwegianStarterReminderDate', 'reminderClockBoundaryReached',
  stripTypeScriptTypes(helpers) + '\nreturn { buildOccurrencesForRow, recurringOccurrencesExpiringNow }',
)(fastForwardFixedReminderOccurrence, firstReminderOccurrenceDate, nextReminderOccurrenceDate,
  normalizeRepeatWeekdays, norwegianStarterReminderDate, reminderClockBoundaryReached)

const today = '2026-12-30', end = '2027-01-05', tz = 'Europe/Oslo'
const now = new Date('2026-12-30T07:00:00Z')
const row = (provider, id, title, date, raw = {}, time = '12:30') => ({
  id, user_id: 'test', provider, external_id: id, title, body: null, priority: 0,
  starts_at: date + 'T' + time + ':00+01:00', due_at: null, raw,
})
const manualRow = (overrides = {}) => ({
  id: 'manual', device_id: 'test', title: 'Egen påminnelse',
  due_date: today, due_time: null, end_date: null, end_time: null,
  repeat_type: 'none', custom_repeat_days: null, repeat_weekdays: null,
  is_done: false, starter_key: null, ...overrides,
})
const manualItems = (record, start = today, horizon = end) =>
  manual.buildOccurrencesForRow(record, start, '08:00', horizon, false).map(item => ({ ...item, source: 'remind' }))
const calendar = (builder, record) => builder([record], today, end, tz, now)
const tasks = (builder, record) => builder([record], today, end, tz, false)

test('all 12 implemented reminder sources reach the same weekly feed via their real converters', () => {
  const fixtures = [
    ['remind', manualItems(manualRow()), '', undefined],
    ['spond', buildSpondReminderItems([row('spond','event:1','Trening',today)],today,end,tz,false,now), '12:30', 2],
    ['teams', calendar(buildTeamsMeetingItems,row('teams','1','Møte','2026-12-31')), '12:30', 2],
    ['google-calendar', calendar(buildGoogleCalendarItems,row('google-calendar','1','Heldag','2026-12-31',{all_day:true,date:'2026-12-31'})), '', 2],
    ['calendar-link', calendar(buildCalendarLinkItems,row('calendar-link','1','iCal avtale','2027-01-01')), '12:30', 2],
    ['familywall', calendar(buildFamilyWallCalendarItems,row('familywall','1','Familie','2027-01-01',{source:'familywall',type:'event'})), '12:30', 2],
    ['todoist', tasks(buildTodoistReminderItems,row('todoist','1','Handle','2027-01-02',{source:'todoist',type:'task',date:'2027-01-02',floating_time:'09:15'})), '09:15', 1],
    ['microsoft-todo', tasks(buildMicrosoftTodoReminderItems,row('microsoft-todo','1','Skriv','2027-01-02',{source:'microsoft-todo',type:'task'})), '12:30', 1],
    ['google-tasks', tasks(buildGoogleTasksReminderItems,row('google-tasks','1','Hent','2027-01-03',{source:'google-tasks',type:'task',all_day:true,date:'2027-01-03'})), '', 1],
    ['waste', buildWasteCollectionItems([row('waste','1','Papir','2027-01-03',{source:'waste',type:'waste_collection',normalized_type:'papir',date:'2027-01-03'})],today,end,tz,false,'no'), '', undefined],
    ['bonnetid', calendar(buildIrnReminderItems,row('bonnetid','1','Bønnetid','2027-01-04',{source:'bonnetid',type:'prayer_time'})), '12:30', undefined],
    ['local-events', buildLocalEventFrameItem([row('edge-of-norway','1','Konsert','2027-01-05')],[],today,now), '12:30', 2],
  ]
  assert.deepEqual(new Set(fixtures.map(([source])=>source)),new Set(REMINDER_CELL_SOURCES))
  for (const [source,items] of fixtures) {
    assert.equal(items.length,1,source)
    assert.equal(items[0].source,source)
  }
  const plan=buildReminderWeekPlan(fixtures.flatMap(([,items])=>items),today)
  assert.equal(plan.days.reduce((n,day)=>n+day.total,0),fixtures.length)
  for (const [source,[item],time,kind] of fixtures) {
    const day=plan.days.find(day=>day.date===item.occurrence_date)
    const entry=day?.items.find(row=>row.title===item.title)
    assert.ok(entry,source)
    assert.equal(entry.time,time,source)
    assert.equal(entry.kind,kind,source)
  }
  // Disabled/experimental sources still follow their existing frame opt-in,
  // rather than being implicitly enabled by the week layout.
  assert.equal(legacyReminderSourceEnabled({integration_selection_explicit:true},'google-calendar'),false)
  assert.equal(legacyReminderSourceEnabled({},'microsoft-todo'),false)
  assert.equal(legacyReminderSourceEnabled({integrations:{'microsoft-todo':{enabled:true}}},'microsoft-todo'),true)
  assert.equal(legacyReminderSourceEnabled({integration_selection_explicit:true},'remind'),true)
})

test('every manual repeat option produces the correct occurrences across the year boundary', () => {
  const cases = [
    ['none', {}, [today]],
    ['daily', {}, [today,'2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04','2027-01-05']],
    ['weekly', {due_date:'2026-12-24'}, ['2026-12-31']],
    ['weekdays', {repeat_weekdays:[1,3,5]}, [today,'2027-01-01','2027-01-04']],
    ['2weeks', {due_date:'2026-12-17'}, ['2026-12-31']],
    ['4weeks', {due_date:'2026-12-03'}, ['2026-12-31']],
    ['monthly', {due_date:'2026-12-01'}, ['2027-01-01']],
    ['halfyear', {due_date:'2026-07-02'}, ['2027-01-02']],
    ['yearly', {due_date:'2026-01-03'}, ['2027-01-03']],
    ['2years', {due_date:'2025-01-04'}, ['2027-01-04']],
    ['custom', {custom_repeat_days:3}, [today,'2027-01-02','2027-01-05']],
  ]
  for(const [repeat_type,fields,expected] of cases) {
    const items=manualItems(manualRow({repeat_type,...fields}))
    const plan=buildReminderWeekPlan(items,today)
    assert.deepEqual(plan.days.filter(day=>day.total).map(day=>day.date),expected,repeat_type)
  }
  // Starter holidays (including movable ones) use the same manual feed.
  const easter = norwegianStarterReminderDate('good-friday',2027)
  const holiday = manualItems(manualRow({title:'Langfredag',due_date:'2026-04-03',starter_key:'good-friday',repeat_type:'yearly'}),easter,easter)
  assert.equal(buildReminderWeekPlan(holiday,easter).days[0].items[0].title,'Langfredag')
})

test('timed, untimed and end-time-only reminders retain existing boundary and completion rules', () => {
  const rows=[
    manualRow({id:'done',title:'Done',is_done:true}),
    manualRow({id:'elapsed',title:'Elapsed',due_time:'08:00'}),
    manualRow({id:'future',title:'Fremtid',due_time:'08:30'}),
    manualRow({id:'untimed',title:'Uten klokkeslett'}),
    manualRow({id:'end',title:'Frist',end_time:'16:00'}),
  ]
  const items=rows.flatMap(record=>manualItems(record))
  const plan=buildReminderWeekPlan(items,today)
  assert.deepEqual(plan.days[0].items.map(item=>[item.title,item.time]),[['Fremtid','08:30'],['Frist','16:00'],['Uten klokkeslett','']])
})

test('long-lived recurring reminders still show up beyond the bounded iteration guard', () => {
  const ancient = manualRow({due_date:'2020-01-01',repeat_type:'daily',due_time:'16:00'})
  assert.deepEqual(buildReminderWeekPlan(manualItems(ancient),today).days.map(day=>day.total),[1,1,1,1,1,1,1])
  const weekdays=manualRow({due_date:'2020-01-01',repeat_type:'weekdays',repeat_weekdays:[1,3,5]})
  assert.deepEqual(buildReminderWeekPlan(manualItems(weekdays),today).days.map(day=>day.total),[1,0,1,0,0,1,0])
  const ended=manualRow({due_date:'2020-01-01',repeat_type:'daily',end_time:'08:00',end_date:'2020-01-02'})
  assert.deepEqual(manual.recurringOccurrencesExpiringNow(ended,today,'08:00'),['2026-12-29'])
  // Phase stays anchored to the original date; jump never moves a custom
  // interval to today's date just because today is the display boundary.
  const custom=manualRow({due_date:'2010-01-01',repeat_type:'custom',custom_repeat_days:3})
  const customDates=manualItems(custom).map(item=>item.occurrence_date)
  assert.equal(customDates.length,3)
  assert.ok(customDates.every(date=>(Date.parse(date)-Date.parse(custom.due_date))/86400000%3===0))
})

test('IRN prayer times, holidays and events and skipped local events keep their existing semantics', () => {
  const records=[
    row('bonnetid','prayer','Fajr','2026-12-31',{source:'bonnetid',type:'prayer_time'}),
    row('bonnetid','holiday','Høytid','2026-12-31',{source:'bonnetid',type:'holiday',date:'2026-12-31'}),
    row('bonnetid','event','Arrangement','2026-12-31',{source:'bonnetid',type:'event'}),
  ]
  const plan=buildReminderWeekPlan(buildIrnReminderItems(records,today,end,tz,now),today)
  assert.equal(plan.days[1].total,3)
  assert.equal(plan.days[1].items.find(row=>row.title==='Høytid').time,'')
  const event=row('edge-of-norway','skip','Konsert','2026-12-31')
  const skips=[{provider:'edge-of-norway',external_event_id:'skip',skipped:true,device_id:'test'}]
  assert.equal(buildReminderWeekPlan(buildLocalEventFrameItem([event],skips,today,now),today).days[1].total,0)
})

test('end-clock-only multi-day deadlines appear on their actual deadline date, even when started before the week', () => {
  const record=manualRow({due_date:'2026-12-29',end_date:'2027-01-01',end_time:'16:00'})
  const items=manualItems(record)
  assert.equal(items[0].occurrence_date,'2026-12-29') // legacy untouched
  const week=buildReminderWeekPlan(items,today)
  assert.equal(week.days[0].total,0)
  assert.deepEqual(week.days[2].items,[{title:'Egen påminnelse',time:'16:00'}])
  const explicitStart=manualRow({due_date:'2026-12-31',due_time:'15:00',end_date:'2027-01-01',end_time:'16:00'})
  const startWeek=buildReminderWeekPlan(manualItems(explicitStart),today)
  assert.deepEqual(startWeek.days[1].items,[{title:'Egen påminnelse',time:'15:00'}])
  assert.equal(startWeek.days[2].total,0)
})
