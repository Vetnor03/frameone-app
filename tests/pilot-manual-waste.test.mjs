import test from 'node:test'
import assert from 'node:assert/strict'
import { PILOT_WASTE_SCHEDULES, pilotWasteScheduleForAddress, searchPilotWasteAddresses, resolvePilotWasteAddress, pilotWasteCollections } from '../app/lib/integrations/waste/pilotManualSchedules.ts'

test('Trondheim pilot schedule preserves the six originally verified dates and fractions', () => {
  const schedule = pilotWasteScheduleForAddress('Haldor Flatens veg', '27', '7081')
  assert.ok(schedule)
  assert.equal(PILOT_WASTE_SCHEDULES.length, 6)
  assert.equal(schedule.source.includes('Trondheim Renholdsverk'), true)
  assert.deepEqual(schedule.pickups.filter(row => row.date <= '2027-01-04'), [
    { date: '2026-11-03', fractions: ['restavfall', 'matavfall'] },
    { date: '2026-11-17', fractions: ['matavfall', 'papir'] },
    { date: '2026-12-01', fractions: ['restavfall', 'matavfall'] },
    { date: '2026-12-08', fractions: ['plast', 'glass_metall'] },
    { date: '2026-12-15', fractions: ['matavfall', 'papir'] },
    { date: '2027-01-04', fractions: ['restavfall', 'matavfall'] },
  ])
  assert.equal(schedule.lastProvidedPickup, '2027-03-16')
})

test('Manual schedule lookup requires exact street, house number and postcode', () => {
  assert.equal(pilotWasteScheduleForAddress('Haldor Flatens veg', '28', '7081'), null)
  assert.equal(pilotWasteScheduleForAddress('Haldor Flatens veg', '27', '7082'), null)
  assert.equal(pilotWasteScheduleForAddress('Unknown street', '27', '7081'), null)
  assert.equal(pilotWasteScheduleForAddress('HALDOR FLATENS VEG', '27', '7081')?.key, 'trondheim-haldor-flatens-veg-27')
})

test('Fredrikstad pilot pickup data matches the photographed November–December 2026 timetable', () => {
  const schedule = pilotWasteScheduleForAddress('Rødsmyraskogen', '21', '1671')
  assert.ok(schedule)
  assert.equal(schedule.source.includes('Fredrikstad kommune'), true)
  assert.equal(schedule.lastProvidedPickup, '2026-12-23')
  assert.deepEqual(schedule.pickups, [
    { date: '2026-11-04', fractions: ['restavfall'] },
    { date: '2026-11-09', fractions: ['papir', 'plast'] },
    { date: '2026-11-10', fractions: ['hazardous'], starred: true },
    { date: '2026-11-11', fractions: ['matavfall'] },
    { date: '2026-11-18', fractions: ['restavfall'] },
    { date: '2026-11-24', fractions: ['hazardous'], starred: true },
    { date: '2026-11-25', fractions: ['matavfall'] },
    { date: '2026-12-02', fractions: ['restavfall'] },
    { date: '2026-12-07', fractions: ['papir', 'plast', 'glass_metall'] },
    { date: '2026-12-08', fractions: ['hazardous'], starred: true },
    { date: '2026-12-09', fractions: ['matavfall'] },
    { date: '2026-12-16', fractions: ['restavfall'] },
    { date: '2026-12-23', fractions: ['matavfall'] },
  ])
})

test('Fredrikstad manual calendar cannot match another address', () => {
  assert.equal(pilotWasteScheduleForAddress('Rødsmyraskogen', '22', '1671'), null)
  assert.equal(pilotWasteScheduleForAddress('Rødsmyraskogen', '21', '1672'), null)
  assert.equal(pilotWasteScheduleForAddress('RØDSMYRASKOGEN', '21', '1671')?.key, 'fredrikstad-rodsmyraskogen-21')
})

test('Ålesund pilot calendar preserves originally verified dates through February 2027', () => {
  const schedule = pilotWasteScheduleForAddress('Hatlen', '55B', '6016')
  assert.ok(schedule)
  assert.equal(schedule.lastProvidedPickup, '2027-12-29')
  assert.deepEqual(schedule.pickups.filter(row => row.date <= '2027-02-24'), [
    { date: '2026-11-18', fractions: ['matavfall'] },
    { date: '2026-11-25', fractions: ['restavfall'] },
    { date: '2026-11-30', fractions: ['papir', 'plast'] },
    { date: '2026-12-02', fractions: ['matavfall'] },
    { date: '2026-12-09', fractions: ['restavfall'] },
    { date: '2026-12-16', fractions: ['matavfall'] },
    { date: '2026-12-21', fractions: ['restavfall'] },
    { date: '2026-12-30', fractions: ['matavfall'] },
    { date: '2027-01-04', fractions: ['papir', 'plast'] },
    { date: '2027-01-06', fractions: ['restavfall'] },
    { date: '2027-01-11', fractions: ['glass_metall'] },
    { date: '2027-01-13', fractions: ['matavfall'] },
    { date: '2027-01-20', fractions: ['restavfall'] },
    { date: '2027-01-27', fractions: ['matavfall'] },
    { date: '2027-02-01', fractions: ['papir', 'plast'] },
    { date: '2027-02-03', fractions: ['restavfall'] },
    { date: '2027-02-10', fractions: ['matavfall'] },
    { date: '2027-02-17', fractions: ['restavfall'] },
    { date: '2027-02-24', fractions: ['matavfall'] },
  ])
  assert.equal(new Set(schedule.pickups.filter(row => row.date <= '2027-02-24').map(row => row.date)).size, 19)
  assert.equal(schedule.pickups.some(row => row.date > '2027-12-29'), false)
})

test('Ålesund pilot calendar requires correct house letter and postal code', () => {
  assert.equal(pilotWasteScheduleForAddress('Hatlen', '55', '6016'), null)
  assert.equal(pilotWasteScheduleForAddress('Hatlen', '55A', '6016'), null)
  assert.equal(pilotWasteScheduleForAddress('Hatlen', '55B', '6015'), null)
  assert.equal(pilotWasteScheduleForAddress('HATLEN', '55b', '6016')?.key, 'alesund-hatlen-55b')
})

test('Stavanger manual calendar preserves the photographed July–December 2026 collections', () => {
  const schedule = pilotWasteScheduleForAddress('Bjørn Farmanns gate', '57B', '4041')
  assert.ok(schedule)
  assert.equal(schedule.source.includes('Stavanger kommune'), true)
  assert.equal(schedule.lastProvidedPickup, '2027-06-30')
  const monthData = [
    ['2026-07-01', 'papir,restavfall'],
    ['2026-07-08', 'matavfall,hageavfall'],
    ['2026-07-15', 'restavfall'],
    ['2026-07-22', 'matavfall,hageavfall'],
    ['2026-07-29', 'papir,restavfall'],
    ['2026-08-05', 'matavfall,hageavfall'],
    ['2026-08-12', 'restavfall'],
    ['2026-08-19', 'matavfall,hageavfall'],
    ['2026-08-26', 'papir,restavfall'],
    ['2026-09-02', 'matavfall,hageavfall'],
    ['2026-09-09', 'restavfall'],
    ['2026-09-16', 'matavfall,hageavfall'],
    ['2026-09-23', 'papir,restavfall'],
    ['2026-09-30', 'matavfall,hageavfall'],
    ['2026-10-07', 'restavfall'],
    ['2026-10-14', 'matavfall,hageavfall'],
    ['2026-10-21', 'papir,restavfall'],
    ['2026-10-28', 'matavfall,hageavfall'],
    ['2026-11-04', 'restavfall'],
    ['2026-11-11', 'matavfall,hageavfall'],
    ['2026-11-18', 'papir,restavfall'],
    ['2026-11-25', 'matavfall,hageavfall'],
    ['2026-12-01', 'restavfall'],
    ['2026-12-09', 'matavfall,hageavfall'],
    ['2026-12-16', 'papir,restavfall'],
    ['2026-12-23', 'matavfall,hageavfall'],
    ['2026-12-30', 'restavfall'],
  ]
  assert.equal(monthData.length, 27)
  assert.deepEqual(schedule.pickups.filter(row => row.date < '2027-01-01'), monthData.map(([date, fractions]) => ({ date, fractions: fractions.split(',') })))
  assert.equal(schedule.pickups.some(pickup => pickup.date > '2027-06-30'), false)
})

test('Stavanger pilot address lookup requires exact house letter and postcode', () => {
  assert.equal(pilotWasteScheduleForAddress('Bjørn Farmanns gate', '57', '4041'), null)
  assert.equal(pilotWasteScheduleForAddress('Bjørn Farmanns gate', '57A', '4041'), null)
  assert.equal(pilotWasteScheduleForAddress('Bjørn Farmanns gate', '57B', '4042'), null)
  assert.equal(pilotWasteScheduleForAddress('BJØRN FARMANNS GATE', '57b', '4041')?.key, 'stavanger-bjorn-farmanns-gate-57b')
})

test('MOVAR PDF for Goenveien 5A preserves the original seven dates through 23 December 2026', () => {
  const schedule = pilotWasteScheduleForAddress('Goenveien', '5A', '1580')
  assert.ok(schedule)
  assert.equal(schedule.source.includes('MOVAR'), true)
  assert.equal(schedule.lastProvidedPickup, '2027-11-30')
  assert.deepEqual(schedule.pickups.filter(row => row.date < '2027-01-01'), [
    { date: '2026-11-18', fractions: ['restavfall'] },
    { date: '2026-11-25', fractions: ['matavfall', 'plast'] },
    { date: '2026-12-02', fractions: ['restavfall'] },
    { date: '2026-12-03', fractions: ['papir'] },
    { date: '2026-12-09', fractions: ['glass_metall', 'matavfall'] },
    { date: '2026-12-16', fractions: ['restavfall'] },
    { date: '2026-12-23', fractions: ['matavfall', 'plast'] },
  ])
  assert.equal(schedule.pickups.some(item => item.date > '2027-11-30'), false)
})

test('MOVAR manual timetable applies only to exact Goenveien 5A address', () => {
  assert.equal(pilotWasteScheduleForAddress('Goenveien', '5', '1580'), null)
  assert.equal(pilotWasteScheduleForAddress('Goenveien', '5B', '1580'), null)
  assert.equal(pilotWasteScheduleForAddress('Goenveien', '5A', '1581'), null)
  assert.equal(pilotWasteScheduleForAddress('GOENVEIEN', '5a', '1580')?.key, 'moss-goenveien-5a')
})

test('Boganesstraen 36B preserves the photographed July–December 2026 dates', () => {
  const schedule = pilotWasteScheduleForAddress('Boganesstraen', '36B', '4020')
  assert.ok(schedule)
  assert.equal(schedule.source.includes('Stavanger kommune'), true)
  assert.equal(schedule.lastProvidedPickup, '2027-06-29')
  const documented = [
    ['2026-07-07', 'matavfall,hageavfall'],
    ['2026-07-14', 'papir,restavfall'],
    ['2026-07-21', 'matavfall,hageavfall'],
    ['2026-07-28', 'restavfall'],
    ['2026-08-04', 'matavfall,hageavfall'],
    ['2026-08-11', 'papir,restavfall'],
    ['2026-08-18', 'matavfall,hageavfall'],
    ['2026-08-25', 'restavfall'],
    ['2026-09-01', 'matavfall,hageavfall'],
    ['2026-09-08', 'papir,restavfall'],
    ['2026-09-15', 'matavfall,hageavfall'],
    ['2026-09-22', 'restavfall'],
    ['2026-09-29', 'matavfall,hageavfall'],
    ['2026-10-06', 'papir,restavfall'],
    ['2026-10-13', 'matavfall,hageavfall'],
    ['2026-10-20', 'restavfall'],
    ['2026-10-27', 'matavfall,hageavfall'],
    ['2026-11-03', 'papir,restavfall'],
    ['2026-11-10', 'matavfall,hageavfall'],
    ['2026-11-17', 'restavfall'],
    ['2026-11-24', 'matavfall,hageavfall'],
    ['2026-12-01', 'papir,restavfall'],
    ['2026-12-08', 'matavfall,hageavfall'],
    ['2026-12-15', 'restavfall'],
    ['2026-12-22', 'matavfall,hageavfall'],
    ['2026-12-29', 'papir,restavfall'],
  ]
  assert.equal(documented.length, 26)
  assert.deepEqual(schedule.pickups.filter(row => row.date < '2027-01-01'), documented.map(([date, fractions]) => ({date, fractions: fractions.split(',')})))
  assert.equal(schedule.pickups.some(pickup => pickup.date > '2027-06-29'), false)
})

test('Boganesstraen calendar cannot match wrong house number, letter or postcode', () => {
  assert.equal(pilotWasteScheduleForAddress('Boganesstraen', '36', '4020'), null)
  assert.equal(pilotWasteScheduleForAddress('Boganesstraen', '36A', '4020'), null)
  assert.equal(pilotWasteScheduleForAddress('Boganesstraen', '36B', '4021'), null)
  assert.equal(pilotWasteScheduleForAddress('BOGANESSTRAEN', '36b', '4020')?.key, 'stavanger-boganesstraen-36b')
})

test('Search returns the six shared addresses and exact identifiers without a provider API', () => {
  const expected = [
    ['Haldor Flatens veg 27', '5001', 'trondheim-haldor-flatens-veg-27'],
    ['Rødsmyraskogen 21', '3107', 'fredrikstad-rodsmyraskogen-21'],
    ['Hatlen 55B', '1508', 'alesund-hatlen-55b'],
    ['Bjørn Farmanns gate 57B', '1103', 'stavanger-bjorn-farmanns-gate-57b'],
    ['Goenveien 5A', '3103', 'moss-goenveien-5a'],
    ['Boganesstraen 36B', '1103', 'stavanger-boganesstraen-36b'],
  ]
  for (const [input, municipality, key] of expected) {
    const results = searchPilotWasteAddresses(input)
    assert.equal(results.length, 1, input)
    assert.equal(results[0].addressId, `pilot:${key}`)
    assert.equal(results[0].municipalityNumber, municipality)
    assert.equal(resolvePilotWasteAddress(results[0])?.schedule.key, key)
  }
  assert.equal(searchPilotWasteAddresses('Boganesstraen').length, 1)
  assert.equal(searchPilotWasteAddresses('boganesstraen 36b').length, 1)
  assert.equal(searchPilotWasteAddresses('Rodsmyraskogen 21').length, 1)
  assert.equal(searchPilotWasteAddresses('Stavanger').length, 2)
  assert.deepEqual(searchPilotWasteAddresses('boganestraen 99'), [])
  assert.deepEqual(searchPilotWasteAddresses('bo'), [])
})

test('Server resolution ignores spoofed labels and rejects fabricated IDs or municipality numbers', () => {
  const [address] = searchPilotWasteAddresses('Goenveien 5A')
  assert.ok(address)
  assert.equal(resolvePilotWasteAddress({ ...address, label: 'Unrelated address 1', streetName: 'Unrelated address', houseNumber: '1' })?.address.label, address.label)
  assert.equal(resolvePilotWasteAddress({ ...address, municipalityNumber: '1103' }), null)
  assert.equal(resolvePilotWasteAddress({ ...address, addressId: 'pilot:unregistered' }), null)
})

test('Preview collections exactly preserve dates and hide unverified starred hazardous-pickup rows', () => {
  const address = resolvePilotWasteAddress(searchPilotWasteAddresses('Rødsmyraskogen')[0])
  assert.ok(address)
  const items = pilotWasteCollections(address.schedule)
  assert.ok(items.length > 0)
  assert.equal(items.some(item => item.normalizedType === 'hazardous'), false)
  assert.ok(items.some(item => item.date === '2026-12-07' && item.normalizedType === 'glass_metall'))
  assert.ok(items.every(item => item.providerEventId.startsWith(`pilot:${address.schedule.key}:`)))
  assert.equal(items.some(item => item.date > address.schedule.lastProvidedPickup), false)
})

// Compact record of the provided municipal 2027 calendar snapshots.
const expected2027 = {
  'trondheim-haldor-flatens-veg-27': '01-04:RM 01-18:MP 01-26:GL 02-02:RM 02-16:MP 03-02:RM 03-09:GL 03-16:MP',
  'fredrikstad-rodsmyraskogen-21': '',
  'alesund-hatlen-55b': '01-04:PL 01-06:R 01-11:G 01-13:M 01-20:R 01-27:M 02-01:PL 02-03:R 02-10:M 02-17:R 02-24:M 03-01:PL 03-03:R 03-10:M 03-17:R 03-22:M 04-01:R 04-05:PL 04-07:M 04-12:G 04-14:R 04-21:M 04-28:R 05-03:PL 05-05:M 05-12:R 05-20:M 05-26:R 05-31:PL 06-02:M 06-09:R 06-16:M 06-23:R 06-28:PLG 06-30:M 07-07:R 07-14:M 07-21:R 07-26:PL 07-28:M 08-04:R 08-11:M 08-18:R 08-23:PL 08-25:M 09-01:R 09-08:M 09-15:R 09-20:PLG 09-22:M 09-29:R 10-06:M 10-13:R 10-18:PL 10-20:M 10-27:R 11-03:M 11-10:R 11-15:PL 11-17:M 11-24:R 12-01:M 12-08:R 12-13:PLG 12-15:M 12-21:R 12-29:M',
  'stavanger-bjorn-farmanns-gate-57b': '01-06:MHJ 01-13:PR 01-20:MHJ 01-27:R 02-03:MH 02-10:PR 02-17:MH 02-24:R 03-03:MH 03-10:PR 03-17:MH 03-23:R 03-31:MH 04-07:PR 04-14:MH 04-21:R 04-28:MH 05-05:PR 05-12:MH 05-19:R 05-26:MH 06-02:PR 06-09:MH 06-16:R 06-23:MH 06-30:PR',
  'moss-goenveien-5a': '01-05:R 01-06:P 01-12:M 01-19:R 01-26:ML 02-02:R 02-03:P 02-09:GM 02-16:R 02-23:ML 03-02:R 03-03:P 03-09:M 03-16:R 03-23:ML 04-02:R 04-05:P 04-09:GM 04-16:R 04-23:ML 04-30:R 05-03:P 05-10:M 05-18:R 05-25:ML 06-01:R 06-02:P 06-08:GM 06-15:R 06-22:ML 06-29:R 06-30:P 07-06:M 07-13:R 07-20:ML 07-27:R 07-28:P 08-03:GM 08-10:R 08-17:ML 08-24:R 08-25:P 08-31:M 09-07:R 09-14:ML 09-21:R 09-22:P 09-28:GM 10-05:R 10-12:ML 10-19:R 10-20:P 10-26:M 11-02:R 11-09:ML 11-16:R 11-17:P 11-23:GM 11-30:R',
  'stavanger-boganesstraen-36b': '01-05:MHJ 01-12:R 01-19:MHJ 01-26:PR 02-02:MH 02-09:R 02-16:MH 02-23:PR 03-02:MH 03-09:R 03-16:MH 03-22:PR 03-30:MH 04-06:R 04-13:MH 04-20:PR 04-27:MH 05-04:R 05-11:MH 05-18:PR 05-25:MH 06-01:R 06-08:MH 06-15:PR 06-22:MH 06-29:R',
}
const fractionBySymbol = { R: 'restavfall', M: 'matavfall', P: 'papir', L: 'plast', G: 'glass_metall', H: 'hageavfall', J: 'christmas_tree' }

test('2027 pilot snapshots match exact published dates and fractions; no unverified regular dates', () => {
  for (const schedule of PILOT_WASTE_SCHEDULES) {
    const encoded = expected2027[schedule.key]
    assert.notEqual(encoded, undefined, schedule.key)
    const expected = encoded ? encoded.split(' ').map(entry => {
      const [date, fractions] = entry.split(':')
      return { date: '2027-' + date, fractions: [...fractions].map(symbol => fractionBySymbol[symbol]) }
    }) : []
    const actual = schedule.pickups.filter(row => row.date.startsWith('2027-'))
    assert.deepEqual(actual, expected, schedule.key)
    assert.equal(new Set(actual.map(row => row.date)).size, actual.length, schedule.key)
    const collections = pilotWasteCollections(schedule).filter(row => row.date.startsWith('2027-'))
    assert.equal(collections.length, expected.reduce((sum, row) => sum + row.fractions.length, 0), schedule.key)
    assert.equal(new Set(collections.map(row => row.providerEventId)).size, collections.length, schedule.key)
    assert.equal(collections.some(row => row.date > schedule.lastProvidedPickup), false, schedule.key)
  }
})

test('2027 holiday shifts and combined Christmas-tree pickup remain exactly as published', () => {
  const own = pilotWasteScheduleForAddress('Boganesstraen', '36B', '4020')
  assert.ok(own)
  assert.ok(pilotWasteCollections(own).some(row => row.date === '2027-01-05' && row.normalizedType === 'christmas_tree'))
  assert.ok(pilotWasteCollections(own).some(row => row.date === '2027-03-22' && row.normalizedType === 'papir'))
  assert.equal(pilotWasteCollections(own).some(row => row.date === '2027-03-23'), false)
  const fredrikstad = pilotWasteScheduleForAddress('Rødsmyraskogen', '21', '1671')
  assert.ok(fredrikstad)
  assert.equal(pilotWasteCollections(fredrikstad).some(row => row.date.startsWith('2027-')), false)
})
