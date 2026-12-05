import assert from 'node:assert/strict'
import test from 'node:test'
import { INTEGRATION_CATALOGUE, integrationMatchesModule, integrationMatchesScope, integrationMatchesSearch, integrationStatusLabel, sortConnectedAppsFirst } from '../app/lib/integrations/catalog.ts'

test('shared integrations are ordered and expose lifecycle capabilities', () => {
  assert.deepEqual(INTEGRATION_CATALOGUE.map(item => item.key), ['teams', 'calendar-link', 'google-calendar', 'bonnetid', 'local-events', 'spond', 'waste', 'todoist', 'google-tasks', 'microsoft-todo', 'vigilo', 'transponder', 'ist-home', 'kidplan', 'familywall', 'planta', 'surfline', 'meldinga', 'fotmob', 'sofascore', 'yr', 'storm', 'skistar', 'bring', 'listonic', 'nordnet', 'vg', 'aftenposten', 'timeanddate'])
  const waste = INTEGRATION_CATALOGUE.find(item => item.key === 'waste')
  assert.deepEqual({ status: waste.status, connectable: waste.connectable }, { status: 'experimental', connectable: true })
  assert.equal(waste.description.en, 'Show waste collection dates in Reminders')
  assert.equal(INTEGRATION_CATALOGUE.find(item => item.key === 'teams').name.en, 'Outlook Calendar')
  assert.equal(INTEGRATION_CATALOGUE.find(item => item.key === 'teams').description.en, 'Show Outlook appointments and Teams meetings in Reminders')
  const todoist = INTEGRATION_CATALOGUE.find(item => item.key === 'todoist')
  assert.deepEqual({ status: todoist.status, connectable: todoist.connectable }, { status: 'available', connectable: true })
  const spond = INTEGRATION_CATALOGUE.find(item => item.key === 'spond')
  assert.deepEqual({ status: spond.status, connectable: spond.connectable }, { status: 'experimental', connectable: true })
  assert.deepEqual(INTEGRATION_CATALOGUE.find(item => item.key === 'bonnetid') && (({ status, connectable }) => ({ status, connectable }))(INTEGRATION_CATALOGUE.find(item => item.key === 'bonnetid')), { status: 'available', connectable: true })
  for (const key of ['google-tasks', 'vigilo', 'transponder', 'ist-home', 'kidplan', 'familywall', 'planta', 'meldinga', 'fotmob', 'sofascore', 'yr', 'storm', 'skistar', 'bring', 'listonic', 'nordnet', 'vg', 'aftenposten', 'timeanddate']) {
    const integration = INTEGRATION_CATALOGUE.find(item => item.key === key)
    assert.deepEqual({ status: integration.status, connectable: integration.connectable }, { status: 'under-evaluation', connectable: false })
  }
  const surfline = INTEGRATION_CATALOGUE.find(item => item.key === 'surfline')
  assert.deepEqual({ status: surfline.status, connectable: surfline.connectable }, { status: 'experimental', connectable: false })
  const vigilo = INTEGRATION_CATALOGUE.find(item => item.key === 'vigilo')
  assert.deepEqual({ status: vigilo.status, connectable: vigilo.connectable }, { status: 'under-evaluation', connectable: false })
  assert.equal(integrationStatusLabel('experimental', 'en'), 'Experimental')
  assert.equal(integrationStatusLabel('under-evaluation', 'en'), 'Under evaluation')
})

test('Connect Apps search matches names, localizations and evaluation statuses', () => {
  const keys = (query) => INTEGRATION_CATALOGUE.filter(item => integrationMatchesSearch(item, query)).map(item => item.key)
  assert.deepEqual(keys(' PLanTa '), ['planta'])
  assert.deepEqual(keys('Renovasjon'), ['waste'])
  assert.deepEqual(keys('calendar'), ['teams', 'calendar-link', 'google-calendar', 'familywall'])
  assert.deepEqual(keys('ical'), ['calendar-link'])
  assert.deepEqual(keys('iCal'), ['calendar-link'])
  assert.deepEqual(keys('under evaluation'), ['google-tasks', 'vigilo', 'transponder', 'ist-home', 'kidplan', 'familywall', 'planta', 'meldinga', 'fotmob', 'sofascore', 'yr', 'storm', 'skistar', 'bring', 'listonic', 'nordnet', 'vg', 'aftenposten', 'timeanddate'])
  assert.deepEqual(keys('under vurdering'), ['google-tasks', 'vigilo', 'transponder', 'ist-home', 'kidplan', 'familywall', 'planta', 'meldinga', 'fotmob', 'sofascore', 'yr', 'storm', 'skistar', 'bring', 'listonic', 'nordnet', 'vg', 'aftenposten', 'timeanddate'])
  assert.deepEqual(keys('experimental'), ['spond', 'waste', 'surfline'])
  assert.deepEqual(keys('not a real integration'), [])
  assert.deepEqual(keys('  '), INTEGRATION_CATALOGUE.map(item => item.key))
})


test('Connect Apps puts connected apps first, alphabetically within each status', () => {
  const connected = new Set(['google-calendar', 'spond', 'waste'])
  const apps = INTEGRATION_CATALOGUE.map(definition => ({
    app: { ...definition, name: definition.name.en },
    connected: connected.has(definition.key),
  }))
  const keys = (items) => items.map(item => item.app.key)

  assert.deepEqual(keys(sortConnectedAppsFirst(apps)), [
    'google-calendar', 'spond', 'waste', // connected (alphabetical, regardless of status)
    'calendar-link', 'bonnetid', 'local-events', 'microsoft-todo', 'teams', 'todoist', // available
    'surfline', // experimental
    'aftenposten', 'bring', 'familywall', 'fotmob', 'google-tasks', 'ist-home', 'kidplan', 'listonic', 'meldinga', 'nordnet', 'planta', 'skistar', 'sofascore', 'storm', 'timeanddate', 'transponder', 'vg', 'vigilo', 'yr', // under evaluation
  ])
  assert.deepEqual(keys(apps), INTEGRATION_CATALOGUE.map(item => item.key), 'does not mutate the catalogue order')

  // Disconnecting returns the app to its alphabetical position within its status group.
  const afterDisconnect = apps.map(item => item.app.key === 'google-calendar' ? { ...item, connected: false } : item)
  assert.deepEqual(keys(sortConnectedAppsFirst(afterDisconnect)), [
    'spond', 'waste',
    'calendar-link', 'google-calendar', 'bonnetid', 'local-events', 'microsoft-todo', 'teams', 'todoist',
    'surfline', // experimental
    'aftenposten', 'bring', 'familywall', 'fotmob', 'google-tasks', 'ist-home', 'kidplan', 'listonic', 'meldinga', 'nordnet', 'planta', 'skistar', 'sofascore', 'storm', 'timeanddate', 'transponder', 'vg', 'vigilo', 'yr', // under evaluation
  ])
})

test('Unconnected apps sort alphabetically with Done, Experimental and Under Evaluation groups', () => {
  const apps = INTEGRATION_CATALOGUE.map(definition => ({
    app: { ...definition, name: definition.name.no },
    connected: false,
  }))
  assert.deepEqual(sortConnectedAppsFirst(apps).map(item => item.app.key), [
    'google-calendar', 'bonnetid', 'calendar-link', 'local-events', 'microsoft-todo', 'teams', 'todoist', // available / Done
    'waste', 'spond', 'surfline', // experimental: alphabetical
    'aftenposten', 'bring', 'familywall', 'fotmob', 'google-tasks', 'ist-home', 'kidplan', 'listonic', 'meldinga', 'nordnet', 'planta', 'skistar', 'sofascore', 'storm', 'timeanddate', 'transponder', 'vg', 'vigilo', 'yr', // under evaluation
  ])
})

test('all live Connect descriptions share a short, consistent purpose in both languages', () => {
  for (const integration of INTEGRATION_CATALOGUE.filter(item => item.connectable)) {
    assert.match(integration.description.en, /^Show .+ in Reminders$/, integration.key)
    assert.match(integration.description.no, /^Vis .+ i Påminnelser$/, integration.key)
    assert.ok(integration.description.en.length < 80, integration.key)
    assert.ok(integration.description.no.length < 90, integration.key)
  }
})

test('module filtering shows only supported apps and clearing restores the full catalogue', () => {
  const keys = (module) => INTEGRATION_CATALOGUE.filter(item => integrationMatchesModule(item, module)).map(item => item.key)
  assert.deepEqual(keys(null), INTEGRATION_CATALOGUE.map(item => item.key))
  assert.ok(keys('reminders').includes('teams'))
  assert.ok(keys('reminders').includes('familywall'))
  assert.deepEqual(keys('weather'), ['yr', 'storm'])
  assert.deepEqual(keys('groceries'), ['bring', 'listonic'])
  const multiModule = { ...INTEGRATION_CATALOGUE[0], modules: ['reminders', 'groceries'] }
  assert.equal(integrationMatchesModule(multiModule, 'reminders'), true)
  assert.equal(integrationMatchesModule(multiModule, 'groceries'), true)
  assert.equal(integrationMatchesModule(multiModule, 'surf'), false)
  assert.deepEqual(INTEGRATION_CATALOGUE.filter(item => integrationMatchesModule(item, 'reminders') && integrationMatchesSearch(item, 'Todoist')).map(item => item.key), ['todoist'])
})

test('new candidates are module-specific and never connectable before evaluation', () => {
  const expected = {
    surf: ['surfline', 'meldinga'],
    soccer: ['fotmob', 'sofascore'],
    weather: ['yr', 'storm'],
    ski: ['skistar'],
    groceries: ['bring', 'listonic'],
    stocks: ['nordnet'],
    news: ['vg', 'aftenposten'],
    countdown: ['timeanddate'],
    date: ['timeanddate'],
    assistant: [],
  }
  for (const [module, keys] of Object.entries(expected)) {
    const apps = INTEGRATION_CATALOGUE.filter(item => integrationMatchesModule(item, module))
    assert.deepEqual(apps.map(item => item.key), keys)
    for (const app of apps) {
      assert.equal(app.status, app.key === 'surfline' ? 'experimental' : 'under-evaluation')
      assert.equal(app.connectable, false)
    }
  }
})

test('active scope includes active modules and connected apps, with explicit module precedence', () => {
  const keys = (scope, active, connected = [], module = null) => INTEGRATION_CATALOGUE
    .filter(app => integrationMatchesScope(app, connected.includes(app.key), scope, active, module))
    .map(app => app.key)
  assert.deepEqual(keys('active', ['weather']), ['yr', 'storm'])
  assert.deepEqual(keys('active', ['weather'], ['todoist']), ['todoist', 'yr', 'storm'])
  assert.deepEqual(keys('active', ['countdown']), ['timeanddate'])
  assert.deepEqual(keys('active', [], ['todoist']), ['todoist'])
  assert.deepEqual(keys('active', []), [])
  assert.deepEqual(keys('all', ['weather']), INTEGRATION_CATALOGUE.map(app => app.key))
  assert.deepEqual(keys('active', null), INTEGRATION_CATALOGUE.map(app => app.key))
  assert.deepEqual(keys('active', ['weather'], ['todoist'], 'surf'), ['surfline', 'meldinga'])
  assert.deepEqual(keys('all', ['weather'], ['todoist'], 'surf'), ['surfline', 'meldinga'])
})

 test('school communication candidates are searchable and visible for Reminders only', () => {
  for (const [key, query] of [['ist-home', 'IST Home'], ['kidplan', 'Kidplan']]) {
    const app = INTEGRATION_CATALOGUE.find(item => item.key === key)
    assert.equal(app.status, 'under-evaluation')
    assert.equal(app.connectable, false)
    assert.deepEqual(app.modules, ['reminders'])
    assert.equal(integrationMatchesSearch(app, query), true)
    assert.equal(integrationMatchesScope(app, false, 'active', ['reminders'], null), true)
    assert.equal(integrationMatchesScope(app, false, 'active', ['weather'], null), false)
  }
})
