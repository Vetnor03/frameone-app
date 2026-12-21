import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inferBirthdayRecurrence, inferRecurringReminderStartDate, parseReminder, reminderParseJsonSchema, validateParsedReminder, validateReminderParseResult, REMINDER_PARSE_VERSION } from '../app/lib/reminders/parser.ts'

const originalKey = process.env.OPENAI_API_KEY
process.env.OPENAI_API_KEY = 'test-key'

const base = { title: 'Dentist', due_date: '2026-08-25', due_time: '14:30', end_date: null, end_time: null, repeat_type: 'none', custom_repeat_days: null, repeat_weekdays: null, tag: null, ambiguities: [] }
const ready = (reminder) => ({ status: 'ready', reminder, partial: null, missing_fields: [], question: null })
const clarify = (partial, missing_fields = ['due_date', 'due_time'], question = 'Når skal jeg minne deg på det?') => ({ status: 'needs_clarification', reminder: null, partial, missing_fields, question })
const candidate = (reminder, missing_fields = [], question = null) => ({ reminder, missing_fields, question })
const responseFor = (result, inspect) => async (_url, options) => {
  const request = JSON.parse(options.body)
  assert.equal(request.store, false)
  assert.deepEqual(request.reasoning, { effort: 'none' })
  assert.equal(request.max_output_tokens, 450)
  const payload = JSON.parse(request.input[1].content[0].text)
  assert.equal(Number.isNaN(Date.parse(payload.localNow)), false)
  inspect?.(payload)
  return new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }), { status: 200 })
}
const context = (text, language = 'en') => ({ text, language, localNow: '2026-08-19T10:00:00+02:00', timezone: 'Europe/Oslo' })

test('daily reminders infer today or tomorrow from the user-local requested time', () => {
  const daily = { ...base, due_date: null, due_time: '22:00', repeat_type: 'daily' }
  assert.equal(inferRecurringReminderStartDate(daily, '2026-08-26T16:30:00.000Z', 'Europe/Oslo').due_date, '2026-08-26')
  assert.equal(inferRecurringReminderStartDate(daily, '2026-08-26T20:01:00.000Z', 'Europe/Oslo').due_date, '2026-08-27')
  assert.equal(inferRecurringReminderStartDate(daily, '2026-08-26T20:00:00.000Z', 'Europe/Oslo').due_date, '2026-08-26')
})

test('birthday wording implies yearly recurrence in English and Norwegian', () => {
  const birthday = { ...base, title: "Ada's birthday", due_date: '2026-12-10', due_time: null }
  assert.equal(inferBirthdayRecurrence(birthday, "Ada's birthday December 10").repeat_type, 'yearly')
  assert.equal(inferBirthdayRecurrence({ ...birthday, title: 'Adas bursdag' }, 'Adas bursdag 10. desember').repeat_type, 'yearly')
  assert.equal(inferBirthdayRecurrence({ ...birthday, title: 'Adas fødselsdag' }, 'Adas fødselsdag 10. desember').repeat_type, 'yearly')
})

test('birthday recurrence respects explicit recurrence and one-time wording', () => {
  const birthday = { ...base, title: "Ada's birthday", due_date: '2026-12-10', due_time: null }
  assert.equal(inferBirthdayRecurrence({ ...birthday, repeat_type: '2years' }, "Ada's birthday December 10").repeat_type, '2years')
  assert.equal(inferBirthdayRecurrence(birthday, "Ada's birthday this year only").repeat_type, 'none')
})

test('parser corrects a non-recurring model result for a birthday reminder', async () => {
  const birthday = { ...base, title: 'Adas bursdag', due_date: '2026-12-10', due_time: null }
  assert.deepEqual(
    await parseReminder(context('Adas bursdag 10. desember', 'no'), responseFor(candidate(birthday))),
    ready({ ...birthday, repeat_type: 'yearly' }),
  )
})

test('daily follow-ups complete as soon as recurrence and time are known', async () => {
  const initial = { ...base, title: 'Leggetid', due_date: null, due_time: null, repeat_type: 'none' }
  const dailyWithoutTime = { ...initial, repeat_type: 'daily' }
  const firstContext = { text: 'Leggetid', language: 'no', localNow: '2026-08-26T16:30:00.000Z', timezone: 'Europe/Oslo', partial: initial, clarificationQuestion: 'Når skal jeg minne deg på det?', clarificationAnswer: 'Hver dag' }
  const firstResult = await parseReminder(firstContext, responseFor(candidate(dailyWithoutTime, ['due_date', 'due_time'], 'Når på dagen?')))
  assert.deepEqual(firstResult, clarify(dailyWithoutTime, ['due_date', 'due_time'], 'Når på dagen?'))
  const ctx = { ...firstContext, partial: firstResult.partial, clarificationQuestion: firstResult.question, clarificationAnswer: '22' }
  const parsed = { ...dailyWithoutTime, due_time: '22:00' }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(parsed, ['due_date'], 'Hvilken dag?'))), ready({ ...parsed, due_date: '2026-08-26' }))
})

test('one follow-up can supply daily recurrence and time together', async () => {
  const partial = { ...base, title: 'Leggetid', due_date: null, due_time: null, repeat_type: 'none' }
  const parsed = { ...partial, repeat_type: 'daily', due_time: '22:00' }
  const ctx = { text: 'Leggetid', language: 'en', localNow: '2026-08-26T16:30:00.000Z', timezone: 'Europe/Oslo', partial, clarificationQuestion: 'When should I remind you?', clarificationAnswer: 'Every day 22' }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(parsed, ['due_date'], 'Which day?'))), ready({ ...parsed, due_date: '2026-08-26' }))
})

for (const [name, text, language, reminder] of [
  ['explicit date/time', 'Dentist 25 August at 14:30', 'en', base],
  ['relative date', 'Dentist tomorrow at 14:30', 'en', { ...base, due_date: '2026-08-20' }],
  ['Norwegian relative date', 'Tannlege i morgen kl. 14:30', 'no', { ...base, title: 'Tannlege', due_date: '2026-08-20' }],
  ['unsupported detail remains in title', 'Dentist tomorrow at 14:30, remember insurance card', 'en', { ...base, title: 'Dentist, remember insurance card', due_date: '2026-08-20' }],
  ['weekly recurrence', 'Ta ut søpla hver søndag', 'no', { ...base, title: 'Ta ut søpla', due_date: '2026-08-23', due_time: null, repeat_type: 'weekly' }],
  ['same-day time range', 'Konferanse fredag fra 10 til 15', 'no', { ...base, title: 'Konferanse', due_date: '2026-08-21', due_time: '10:00', end_date: '2026-08-21', end_time: '15:00' }],
  ['multi-day range', 'Trip to Bergen 5–7 September', 'en', { ...base, title: 'Trip to Bergen', due_date: '2026-09-05', due_time: null, end_date: '2026-09-07' }],
  ['clean Thursday title', 'Ring mamma på torsdag', 'no', { ...base, title: 'Ring mamma', due_date: '2026-08-20', due_time: null }],
  ['clean Thursday and time title', 'Ring mamma torsdag kl. 18', 'no', { ...base, title: 'Ring mamma', due_date: '2026-08-20', due_time: '18:00' }],
  ['meaningful relationship phrase retained', 'Ring mamma om bursdagen hennes på torsdag', 'no', { ...base, title: 'Ring mamma om bursdagen hennes', due_date: '2026-08-20', due_time: null, repeat_type: 'yearly' }],
  ['location phrase retained', 'Møte på kontoret torsdag', 'no', { ...base, title: 'Møte på kontoret', due_date: '2026-08-20', due_time: null }],
  ['date without time is ready', 'Møte fredag', 'no', { ...base, title: 'Møte', due_date: '2026-08-21', due_time: null }],
]) test(name, async () => assert.deepEqual(await parseReminder(context(text, language), responseFor(candidate(reminder))), ready(reminder)))

for (const [name, text, partial, missing] of [
  ['after work asks when without invention', 'Hent Siri etter jobb', { ...base, title: 'Hent Siri', due_date: null, due_time: null }, ['due_date', 'due_time']],
  ['later asks when without invention', 'Ring pappa senere', { ...base, title: 'Ring pappa', due_date: null, due_time: null }, ['due_date', 'due_time']],
  ['known time asks only for date', 'Tannlege kl. 14:30', { ...base, title: 'Tannlege', due_date: null, due_time: '14:30' }, ['due_date']],
]) test(name, async () => {
  const expected = clarify(partial, missing)
  assert.deepEqual(await parseReminder(context(text, 'no'), responseFor(candidate(partial, missing, expected.question))), expected)
})

test('clarification sends original, partial, question, and answer and can become ready', async () => {
  const partial = { ...base, title: 'Hent Siri', due_date: null, due_time: null }
  const reminder = { ...partial, due_date: '2026-08-19', due_time: '16:00' }
  const ctx = { ...context('Hent Siri etter jobb', 'no'), partial, clarificationQuestion: 'Når skal jeg minne deg på det?', clarificationAnswer: 'I dag kl. 16' }
  const result = await parseReminder(ctx, responseFor(candidate(reminder), (payload) => {
    assert.equal(payload.original_reminder_text, ctx.text)
    assert.deepEqual(payload.existing_partial, partial)
    assert.equal(payload.clarification_question, ctx.clarificationQuestion)
    assert.equal(payload.clarification_answer, ctx.clarificationAnswer)
  }))
  assert.deepEqual(result, ready(reminder))
})

test('selected date survives a title followed by a time-only clarification', async () => {
  const partial = { ...base, title: 'Besøk farmor', due_date: '2026-08-22', due_time: null }
  const ctx = { ...context('Besøk farmor', 'no'), partial, clarificationQuestion: 'Når på dagen?', clarificationAnswer: '18:00' }
  const modelCandidate = { ...partial, title: '18:00', due_date: null, due_time: '18:00' }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(modelCandidate))), ready({ ...partial, due_time: '18:00' }))
})

test('time clarification allows a legitimately normalized title while preserving the selected date', async () => {
  const partial = { ...base, title: 'Besøk farmor i kveld', due_date: '2026-08-22', due_time: null }
  const ctx = { ...context('Besøk farmor i kveld', 'no'), partial, clarificationQuestion: 'Når på kvelden?', clarificationAnswer: '18:00' }
  const normalized = { ...partial, title: 'Besøk farmor', due_date: null, due_time: '18:00' }
  assert.deepEqual(
    await parseReminder(ctx, responseFor(candidate(normalized))),
    ready({ ...normalized, due_date: '2026-08-22' }),
  )
})

test('time clarification rejects the answer as a replacement title while preserving the selected date', async () => {
  const partial = { ...base, title: 'Besøk farmor', due_date: '2026-08-22', due_time: null }
  const ctx = { ...context('Besøk farmor', 'no'), partial, clarificationQuestion: 'Når på dagen?', clarificationAnswer: '18:00' }
  const badCandidate = { ...partial, title: '18:00', due_date: null, due_time: '18:00' }
  assert.deepEqual(
    await parseReminder(ctx, responseFor(candidate(badCandidate))),
    ready({ ...partial, due_time: '18:00' }),
  )
})

test('selected date is structured context when the original title includes a time', async () => {
  const partial = { ...base, title: 'Besøk farmor kl. 18', due_date: '2026-08-22', due_time: null }
  const reminder = { ...partial, title: 'Besøk farmor', due_time: '18:00' }
  const ctx = { ...context('Besøk farmor kl. 18', 'no'), partial }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(reminder), (payload) => {
    assert.equal(payload.existing_partial.due_date, '2026-08-22')
  })), ready(reminder))
})

test('without a selected date the parser still asks for the missing date today as before', async () => {
  const partial = { ...base, title: 'Besøk farmor', due_date: null, due_time: null }
  assert.deepEqual(
    await parseReminder(context('Besøk farmor', 'no'), responseFor(candidate(partial, ['due_date'], 'Hvilken dag?'))),
    clarify(partial, ['due_date'], 'Hvilken dag?'),
  )
})

test('a later explicit date overrides the existing selected date', async () => {
  const partial = { ...base, title: 'Besøk farmor', due_date: '2026-08-22', due_time: null }
  const changed = { ...partial, due_date: '2026-08-23' }
  const ctx = { ...context('Besøk farmor', 'no'), partial, clarificationQuestion: 'Når på dagen?', clarificationAnswer: 'I morgen i stedet' }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(changed))), ready(changed))
})

test('time-only follow-up cannot clear an existing date or title', async () => {
  const partial = { ...base, title: 'Besøk farmor', due_date: '2026-08-22', due_time: null }
  for (const answer of ['18', 'kl 18', 'klokken 18', 'seks', '6 i kveld']) {
    const ctx = { ...context('Besøk farmor', 'no'), partial, clarificationQuestion: 'Når på dagen?', clarificationAnswer: answer }
    const incompleteModelCandidate = { ...partial, title: answer, due_date: null, due_time: '18:00' }
    assert.deepEqual(await parseReminder(ctx, responseFor(candidate(incompleteModelCandidate))), ready({ ...partial, due_time: '18:00' }))
  }
})

test('invalid structured outcomes and invalid end ranges are rejected', async () => {
  assert.equal(validateParsedReminder({ ...base, due_time: '7pm' }), null)
  assert.equal(validateParsedReminder({ ...base, end_date: '2026-08-24' }), null)
  assert.equal(validateParsedReminder({ ...base, end_date: '2026-08-25', end_time: '13:00' }), null)
  assert.deepEqual(validateReminderParseResult(candidate({ ...base, due_date: null }, [], 'What day?')), clarify({ ...base, due_date: null }, ['due_date'], 'What day?'))
  assert.deepEqual(validateReminderParseResult(candidate({ ...base, due_date: null }, [], ''), 'no'), clarify({ ...base, due_date: null }, ['due_date'], 'Hvilken dag?'))
  assert.deepEqual(validateReminderParseResult(candidate({ ...base, due_date: null }, [], ' '.repeat(241)), 'en'), clarify({ ...base, due_date: null }, ['due_date'], 'Which day?'))
  assert.equal(validateReminderParseResult(candidate(base, ['due_date'], 'What day?')), null)
})

test('real calendar dates accept valid leap and ordinary days and reject impossible dates', () => {
  assert.equal(validateParsedReminder({ ...base, due_date: '2026-02-31' }), null)
  assert.deepEqual(validateParsedReminder({ ...base, due_date: '2028-02-29' }), { ...base, due_date: '2028-02-29' })
  assert.equal(validateParsedReminder({ ...base, end_date: '2026-02-31' }), null)
})

test('schema and prompt preserve canonical semantic titles', () => {
  assert.equal('note' in reminderParseJsonSchema.properties, false)
  assert.equal('status' in reminderParseJsonSchema.properties, false)
  assert.equal('partial' in reminderParseJsonSchema.properties, false)
  assert.equal(reminderParseJsonSchema.properties.reminder.type, 'object')
  const prompt = readFileSync(new URL('../app/lib/reminders/parser.ts', import.meta.url), 'utf8')
  assert.match(prompt, /Remove date, start-time, end-time, and recurrence wording only when that exact information was successfully represented/)
  assert.match(prompt, /Any meaningful information unsupported by structured fields remains in title/)
})

test('reminder parsing uses its dedicated model and never inherits OPENAI_MODEL', async () => {
  const previousReminderModel = process.env.REMINDER_PARSE_MODEL
  const previousGenericModel = process.env.OPENAI_MODEL
  delete process.env.REMINDER_PARSE_MODEL
  process.env.OPENAI_MODEL = 'generic-model-must-not-be-used'
  let selectedModel
  try {
    await parseReminder(context('Dentist tomorrow'), async (_url, options) => {
      selectedModel = JSON.parse(options.body).model
      return responseFor(candidate(base))(_url, options)
    })
    assert.equal(selectedModel, 'gpt-6-luna')
    process.env.REMINDER_PARSE_MODEL = 'reminder-specific-model'
    await parseReminder(context('Dentist tomorrow'), async (_url, options) => {
      selectedModel = JSON.parse(options.body).model
      return responseFor(candidate(base))(_url, options)
    })
    assert.equal(selectedModel, 'reminder-specific-model')
  } finally {
    if (previousReminderModel == null) delete process.env.REMINDER_PARSE_MODEL; else process.env.REMINDER_PARSE_MODEL = previousReminderModel
    if (previousGenericModel == null) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = previousGenericModel
  }
})

test('parser failures are fail-soft, reason-coded, and never log sensitive content', async () => {
  const logs = []
  const originalError = console.error
  console.error = (...args) => logs.push(args)
  try {
    assert.equal(await parseReminder(context('PRIVATE HTTP TEXT'), async () => new Response('', { status: 429 })), null)
    assert.equal(await parseReminder(context('PRIVATE TIMEOUT TEXT'), async () => { throw new DOMException('PRIVATE ANSWER', 'AbortError') }), null)
    assert.equal(await parseReminder(context('PRIVATE JSON TEXT'), responseForText('{broken')), null)
    assert.equal(await parseReminder(context('PRIVATE INVALID TEXT'), responseForText(JSON.stringify(candidate({ ...base, due_time: 'tomorrow' })))), null)
  } finally { console.error = originalError }
  assert.deepEqual(logs.map(([reason]) => reason), [
    'reminder_parse_openai_http_error', 'reminder_parse_timeout',
    'reminder_parse_invalid_json', 'reminder_parse_invalid_result',
  ])
  assert.deepEqual(logs[0][1], { status: 429 })
  const serializedLogs = JSON.stringify(logs)
  assert.doesNotMatch(serializedLogs, /PRIVATE|ANSWER|Authorization|test-key/)
  const home = readFileSync(new URL('../app/HomePageClient.tsx', import.meta.url), 'utf8')
  assert.match(home, /onEditDetails\(draftFromText\(\)\)/)
  assert.match(home, /clarificationRounds >= 2/)
  assert.match(home, /I just need one more detail/)
})

test('successful latency diagnostics contain only duration and outcome', async () => {
  const logs = []
  const originalInfo = console.info
  console.info = (...args) => logs.push(args)
  try {
    const ctx = { ...context('PRIVATE REMINDER TEXT'), clarificationAnswer: 'PRIVATE CLARIFICATION ANSWER' }
    assert.deepEqual(await parseReminder(ctx, responseFor(candidate(base))), ready(base))
  } finally { console.info = originalInfo }
  assert.equal(logs.length, 1)
  assert.equal(logs[0][0], 'reminder_parse_completed')
  assert.equal(typeof logs[0][1].duration_ms, 'number')
  assert.equal(logs[0][1].outcome, 'ready')
  assert.deepEqual(Object.keys(logs[0][1]).sort(), ['duration_ms', 'outcome'])
  assert.doesNotMatch(JSON.stringify(logs), /PRIVATE|REMINDER|CLARIFICATION|ANSWER/)
})

test('composer shows localized initial and clarification thinking states and guards duplicate parsing', () => {
  const home = readFileSync(new URL('../app/HomePageClient.tsx', import.meta.url), 'utf8')
  assert.match(home, /Forbereder påminnelsen …/)
  assert.match(home, /Understanding your reminder …/)
  assert.match(home, /Fullfører påminnelsen …/)
  assert.match(home, /Finishing your reminder …/)
  assert.match(home, /parsing \? <ReminderThinkingState language=\{language\} completing=\{false\}/)
  assert.match(home, /parsing \? <ReminderThinkingState language=\{language\} completing/)
  assert.match(home, /if \(parsingRef\.current\) return/)
  assert.match(home, /reminder-thinking-dot/)
  const styles = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*\.reminder-thinking-dot \{ animation: none/)
})

const responseForText = (text) => async () => new Response(JSON.stringify({ output: [{ content: [{ type: 'output_text', text }] }] }), { status: 200 })

test('a valid clarification candidate is successful and therefore does not become a 503', async () => {
  const partial = { ...base, title: 'Hent Siri', due_date: null, due_time: null }
  const result = await parseReminder(context('Hent Siri etter jobb', 'no'), responseFor(candidate(partial, ['due_date', 'due_time'], 'Når skal jeg minne deg på det?')))
  assert.deepEqual(result, clarify(partial))
  const route = readFileSync(new URL('../app/api/reminders/parse/route.ts', import.meta.url), 'utf8')
  assert.match(route, /if \(!result\).*503/)
})

test('server supplies a Norwegian date question when the model omits clarification metadata', async () => {
  const partial = { ...base, title: 'Hent Siri', due_date: null, due_time: null }
  const result = await parseReminder(context('Hent Siri', 'no'), responseFor(candidate(partial)))
  assert.deepEqual(result, clarify(partial, ['due_date'], 'Hvilken dag?'))
})

test('server supplies a generic Norwegian question when date and implied time are missing', async () => {
  const partial = { ...base, title: 'Hent Siri', due_date: null, due_time: null }
  const result = await parseReminder(context('Hent Siri etter jobb', 'no'), responseFor(candidate(partial, ['due_date', 'due_time'])))
  assert.deepEqual(result, clarify(partial, ['due_date', 'due_time'], 'Når skal jeg minne deg på det?'))
})

test('a valid contextual model question is preserved unchanged', async () => {
  const partial = { ...base, title: 'Hent Siri', due_date: null, due_time: null }
  const question = 'Når er du ferdig på jobb?'
  const result = await parseReminder(context('Hent Siri etter jobb', 'no'), responseFor(candidate(partial, ['due_date', 'due_time'], question)))
  assert.deepEqual(result, clarify(partial, ['due_date', 'due_time'], question))
})

test('server clarification fallback follows the requested English language', async () => {
  const partial = { ...base, title: 'Call Dad', due_date: null, due_time: null }
  const result = await parseReminder(context('Call Dad', 'en'), responseFor(candidate(partial)))
  assert.deepEqual(result, clarify(partial, ['due_date'], 'Which day?'))
})

test('end values round-trip while device output remains unchanged', () => {
  const home = readFileSync(new URL('../app/HomePageClient.tsx', import.meta.url), 'utf8')
  const device = readFileSync(new URL('../app/api/device/reminders/route.ts', import.meta.url), 'utf8')
  assert.equal((home.match(/end_date: endDate \|\| null/g) || []).length, 2)
  assert.doesNotMatch(device, /end_date|end_time/)
  assert.match(device, /nextReminderOccurrenceDate/)
})

test('Norwegian every-weekday time range becomes Monday through Friday', async () => {
  const ctx = { text: 'Middag 16:00 til 17:00 hver ukedag', language: 'no', localNow: '2026-11-01T17:09:00+01:00', timezone: 'Europe/Oslo' }
  const modelReminder = {
    ...base,
    title: 'Middag',
    due_date: '2026-11-02',
    due_time: '16:00',
    end_date: '2026-11-02',
    end_time: '17:00',
    repeat_type: 'daily',
  }
  const expected = {
    ...modelReminder,
    repeat_type: 'weekdays',
    repeat_weekdays: [1, 2, 3, 4, 5],
  }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(modelReminder))), ready(expected))
})

test('Norwegian named weekday list becomes a selected-weekday schedule', async () => {
  const ctx = { text: 'Trening 06:00 til 07:00 mandag, onsdag og fredag', language: 'no', localNow: '2026-11-01T17:09:00+01:00', timezone: 'Europe/Oslo' }
  const modelReminder = {
    ...base,
    title: 'Trening',
    due_date: '2026-11-02',
    due_time: '06:00',
    end_date: '2026-11-02',
    end_time: '07:00',
    repeat_type: 'none',
  }
  const expected = {
    ...modelReminder,
    repeat_type: 'weekdays',
    repeat_weekdays: [1, 3, 5],
  }
  assert.deepEqual(await parseReminder(ctx, responseFor(candidate(modelReminder))), ready(expected))
})

test('weekday recurrence schema rejects missing or invalid weekday sets', () => {
  assert.equal(validateParsedReminder({ ...base, repeat_type: 'weekdays' }), null)
  assert.equal(validateParsedReminder({ ...base, repeat_type: 'weekdays', repeat_weekdays: [1, 8] }), null)
  assert.deepEqual(
    validateParsedReminder({ ...base, repeat_type: 'weekdays', repeat_weekdays: [1, 3, 5] }),
    { ...base, repeat_type: 'weekdays', repeat_weekdays: [1, 3, 5] },
  )
})

test('parser version and occurrence end semantics are explicit', () => {
  assert.equal(REMINDER_PARSE_VERSION, 'reminder-parse-v5')
  const source = readFileSync(new URL('../app/lib/reminders/parser.ts', import.meta.url), 'utf8')
  assert.match(source, /birthday or bursdag\/fødselsdag is inherently an annual anniversary/)
  assert.match(source, /end_date\/end_time describe this occurrence, never recurrence termination/)
  assert.doesNotMatch(source, /repeat_until/)
})


test('selected December calendar day recovers Norwegian time ranges when the parser service fails', async () => {
  for (const [input, title, from, until] of [
    ['Egon med jobb 19-21', 'Egon med jobb', '19:00', '21:00'],
    ['Egon med jobb 19:00–21:00', 'Egon med jobb', '19:00', '21:00'],
    ['Middag kl. 18 til 20', 'Middag', '18:00', '20:00'],
    ['Tannlege kl. 14:30', 'Tannlege', '14:30', null],
    ['Handle mat', 'Handle mat', null, null],
  ]) {
    const partial = { ...base, title: input, due_date: '2026-12-11', due_time: null }
    const ctx = { ...context(input, 'no'), partial }
    const expected = { ...partial, title, due_time: from, end_time: until }
    assert.deepEqual(await parseReminder(ctx, async () => new Response('', { status: 503 })), ready(expected), input)
  }
})

test('selected calendar date and explicit time range override an incomplete model interpretation', async () => {
  const input = 'Egon med jobb 19-21'
  const partial = { ...base, title: input, due_date: '2026-12-11', due_time: null }
  const ctx = { ...context(input, 'no'), partial }
  const incomplete = { ...partial, title: 'Egon med jobb', due_date: '2026-12-12', due_time: '19:00', end_time: null }
  assert.deepEqual(
    await parseReminder(ctx, responseFor(candidate(incomplete))),
    ready({ ...partial, title: 'Egon med jobb', due_time: '19:00', end_time: '21:00' }),
  )
  const duplicatedTitle = { ...partial, due_time: '19:00', end_time: '21:00' }
  assert.deepEqual(
    await parseReminder(ctx, responseFor(candidate(duplicatedTitle))),
    ready({ ...partial, title: 'Egon med jobb', due_time: '19:00', end_time: '21:00' }),
  )
})

test('unresolved dates, invalid ranges and follow-ups are never silently guessed', async () => {
  const unresponsive = async () => new Response('', { status: 503 })
  const selected = (text) => ({ ...context(text, 'no'), partial: { ...base, title: text, due_date: '2026-12-11', due_time: null } })
  for (const text of ['Møte neste tirsdag 19-21', 'Møte 12/12 19-21', 'Møte hver fredag 19-21', 'Møte 21-19', 'Møte etter jobb']) {
    assert.equal(await parseReminder(selected(text), unresponsive), null, text)
  }
  assert.equal(await parseReminder(context('Egon med jobb 19-21', 'no'), unresponsive), null)
  assert.equal(await parseReminder({ ...selected('Egon med jobb 19-21'), clarificationQuestion: 'Når?', clarificationAnswer: 'i morgen' }, unresponsive), null)
})

test('relative day confirms a selected date even when the provider rejects the request', async () => {
  const fail = async () => new Response('', { status: 400 })
  const selected = (text, date = '2026-12-22') => ({
    ...context(text, 'en'), localNow: '2026-12-21T20:28:00Z', timezone: 'Europe/Oslo',
    partial: { ...base, title: text, due_date: date, due_time: null },
  })
  for (const phrase of ['kl09:00 imorgen', 'i morgen kl. 9', '09:00 tomorrow']) {
    const ctx = selected('Frokost på Kaffebrenneriet ' + phrase)
    assert.deepEqual(await parseReminder(ctx, fail), ready({ ...ctx.partial, title: 'Frokost på Kaffebrenneriet', due_time: '09:00' }))
  }
  for (const text of ['Frokost kl09:00 i dag', 'Frokost kl25:00 imorgen', 'Frokost hver tirsdag kl09:00 imorgen']) {
    assert.equal(await parseReminder(selected(text), fail), null)
  }
  const midnight = selected('Frokost kl09:00 imorgen', '2027-01-01')
  midnight.localNow = '2026-12-30T23:15:00Z'
  assert.equal((await parseReminder(midnight, fail))?.reminder?.due_date, '2027-01-01')
  assert.equal(JSON.stringify(reminderParseJsonSchema).includes('uniqueItems'), false)
  assert.equal(validateParsedReminder({ ...base, repeat_type: 'weekdays', repeat_weekdays: [1, 1] }), null)
})

test.after(() => { if (originalKey == null) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = originalKey })
