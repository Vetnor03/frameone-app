import type { WasteAddress, WasteCollection } from './providers.ts'

/**
 * Manual pilot-only waste pickup schedules.
 *
 * These are EXACT dates taken from the named provider's timetable, not a repeating
 * prediction or an iCal integration. No live update occurs and no future dates
 * may be inferred. A user can select any of these shared test addresses
 * in Connect. Never associate these dates with a particular tester or frame.
 *
 * Keep this module server-side; return only public address search results and
 * the chosen user's own collection items through authenticated endpoints.
 */
export type PilotWasteFraction = 'restavfall' | 'matavfall' | 'papir' | 'plast' | 'glass_metall' | 'hazardous' | 'hageavfall' | 'christmas_tree'
export type PilotWastePickup = {
  date: string
  fractions: readonly PilotWasteFraction[]
  /** Starred in the source table; the explanatory footnote was not visible. */
  starred?: true
}

export type PilotWasteSchedule = {
  key: string
  address: {
    streetName: string
    houseNumber: string
    postalCode: string
    postalPlace: string
  }
  source: string
  transcribedOn: string
  lastProvidedPickup: string
  pickups: readonly PilotWastePickup[]
}

export const PILOT_WASTE_SCHEDULES: readonly PilotWasteSchedule[] = [
  {
    key: 'trondheim-haldor-flatens-veg-27',
    address: {
      streetName: 'Haldor Flatens veg',
      houseNumber: '27',
      postalCode: '7081',
      postalPlace: 'Sjetnmarka',
    },
    source: 'Trondheim Renholdsverk – pilot screenshot from November 2026 and official 2 January 2027 PDF (January–March)',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2027-03-16',
    // Historical 2026 rows plus exact dates visible in the 2027 source; no recurrence inferred.
    pickups: [
      { date: '2026-11-03', fractions: ['restavfall', 'matavfall'] },
      { date: '2026-11-17', fractions: ['matavfall', 'papir'] },
      { date: '2026-12-01', fractions: ['restavfall', 'matavfall'] },
      { date: '2026-12-08', fractions: ['plast', 'glass_metall'] },
      { date: '2026-12-15', fractions: ['matavfall', 'papir'] },
      { date: '2027-01-04', fractions: ['restavfall', 'matavfall'] },
      { date: '2027-01-18', fractions: ['matavfall', 'papir'] },
      { date: '2027-01-26', fractions: ['glass_metall', 'plast'] },
      { date: '2027-02-02', fractions: ['restavfall', 'matavfall'] },
      { date: '2027-02-16', fractions: ['matavfall', 'papir'] },
      { date: '2027-03-02', fractions: ['restavfall', 'matavfall'] },
      { date: '2027-03-09', fractions: ['glass_metall', 'plast'] },
      { date: '2027-03-16', fractions: ['matavfall', 'papir'] },
    ],
  },
  {
    key: 'fredrikstad-rodsmyraskogen-21',
    address: {
      streetName: 'Rødsmyraskogen',
      houseNumber: '21',
      postalCode: '1671',
      postalPlace: 'Kråkerøy',
    },
    source: 'Fredrikstad kommune – November–December 2026 screenshot; official 2 January 2027 PDF contains only pre-booked hazardous/small-electronics slots, no regular collection dates',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2026-12-23',
    // The supplied 2027 PDF lists only pre-booked hazardous/small-electronics slots.
    // Do not add these as regular collection reminders.
    pickups: [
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
    ],
  },
  {
    key: 'alesund-hatlen-55b',
    address: {
      streetName: 'Hatlen',
      houseNumber: '55B',
      postalCode: '6016',
      postalPlace: 'Ålesund',
    },
    source: 'Attvin – original pilot screenshot and official Hentekalender for Hatlen 55B (2 January 2027, all twelve months)',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2027-12-29',
    // Historical 2026 rows plus exact dates visible in the 2027 source; no recurrence inferred.
    pickups: [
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
      { date: '2027-03-01', fractions: ['papir', 'plast'] },
      { date: '2027-03-03', fractions: ['restavfall'] },
      { date: '2027-03-10', fractions: ['matavfall'] },
      { date: '2027-03-17', fractions: ['restavfall'] },
      { date: '2027-03-22', fractions: ['matavfall'] },
      { date: '2027-04-01', fractions: ['restavfall'] },
      { date: '2027-04-05', fractions: ['papir', 'plast'] },
      { date: '2027-04-07', fractions: ['matavfall'] },
      { date: '2027-04-12', fractions: ['glass_metall'] },
      { date: '2027-04-14', fractions: ['restavfall'] },
      { date: '2027-04-21', fractions: ['matavfall'] },
      { date: '2027-04-28', fractions: ['restavfall'] },
      { date: '2027-05-03', fractions: ['papir', 'plast'] },
      { date: '2027-05-05', fractions: ['matavfall'] },
      { date: '2027-05-12', fractions: ['restavfall'] },
      { date: '2027-05-20', fractions: ['matavfall'] },
      { date: '2027-05-26', fractions: ['restavfall'] },
      { date: '2027-05-31', fractions: ['papir', 'plast'] },
      { date: '2027-06-02', fractions: ['matavfall'] },
      { date: '2027-06-09', fractions: ['restavfall'] },
      { date: '2027-06-16', fractions: ['matavfall'] },
      { date: '2027-06-23', fractions: ['restavfall'] },
      { date: '2027-06-28', fractions: ['papir', 'plast', 'glass_metall'] },
      { date: '2027-06-30', fractions: ['matavfall'] },
      { date: '2027-07-07', fractions: ['restavfall'] },
      { date: '2027-07-14', fractions: ['matavfall'] },
      { date: '2027-07-21', fractions: ['restavfall'] },
      { date: '2027-07-26', fractions: ['papir', 'plast'] },
      { date: '2027-07-28', fractions: ['matavfall'] },
      { date: '2027-08-04', fractions: ['restavfall'] },
      { date: '2027-08-11', fractions: ['matavfall'] },
      { date: '2027-08-18', fractions: ['restavfall'] },
      { date: '2027-08-23', fractions: ['papir', 'plast'] },
      { date: '2027-08-25', fractions: ['matavfall'] },
      { date: '2027-09-01', fractions: ['restavfall'] },
      { date: '2027-09-08', fractions: ['matavfall'] },
      { date: '2027-09-15', fractions: ['restavfall'] },
      { date: '2027-09-20', fractions: ['papir', 'plast', 'glass_metall'] },
      { date: '2027-09-22', fractions: ['matavfall'] },
      { date: '2027-09-29', fractions: ['restavfall'] },
      { date: '2027-10-06', fractions: ['matavfall'] },
      { date: '2027-10-13', fractions: ['restavfall'] },
      { date: '2027-10-18', fractions: ['papir', 'plast'] },
      { date: '2027-10-20', fractions: ['matavfall'] },
      { date: '2027-10-27', fractions: ['restavfall'] },
      { date: '2027-11-03', fractions: ['matavfall'] },
      { date: '2027-11-10', fractions: ['restavfall'] },
      { date: '2027-11-15', fractions: ['papir', 'plast'] },
      { date: '2027-11-17', fractions: ['matavfall'] },
      { date: '2027-11-24', fractions: ['restavfall'] },
      { date: '2027-12-01', fractions: ['matavfall'] },
      { date: '2027-12-08', fractions: ['restavfall'] },
      { date: '2027-12-13', fractions: ['papir', 'plast', 'glass_metall'] },
      { date: '2027-12-15', fractions: ['matavfall'] },
      { date: '2027-12-21', fractions: ['restavfall'] },
      { date: '2027-12-29', fractions: ['matavfall'] },
    ],
  },
  {
    key: 'stavanger-bjorn-farmanns-gate-57b',
    address: {
      streetName: 'Bjørn Farmanns gate',
      houseNumber: '57B',
      postalCode: '4041',
      postalPlace: 'Hafrsfjord',
    },
    source: 'Stavanger kommune – 2026 pilot screenshot and official 2 January 2027 calendar (January–June; July–December blank)',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2027-06-30',
    // Historical 2026 rows plus exact dates visible in the 2027 source; no recurrence inferred.
    pickups: [
      { date: '2026-07-01', fractions: ['papir', 'restavfall'] },
      { date: '2026-07-08', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-07-15', fractions: ['restavfall'] },
      { date: '2026-07-22', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-07-29', fractions: ['papir', 'restavfall'] },
      { date: '2026-08-05', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-08-12', fractions: ['restavfall'] },
      { date: '2026-08-19', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-08-26', fractions: ['papir', 'restavfall'] },
      { date: '2026-09-02', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-09-09', fractions: ['restavfall'] },
      { date: '2026-09-16', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-09-23', fractions: ['papir', 'restavfall'] },
      { date: '2026-09-30', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-10-07', fractions: ['restavfall'] },
      { date: '2026-10-14', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-10-21', fractions: ['papir', 'restavfall'] },
      { date: '2026-10-28', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-11-04', fractions: ['restavfall'] },
      { date: '2026-11-11', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-11-18', fractions: ['papir', 'restavfall'] },
      { date: '2026-11-25', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-01', fractions: ['restavfall'] },
      { date: '2026-12-09', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-16', fractions: ['papir', 'restavfall'] },
      { date: '2026-12-23', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-30', fractions: ['restavfall'] },
      { date: '2027-01-06', fractions: ['matavfall', 'hageavfall', 'christmas_tree'] },
      { date: '2027-01-13', fractions: ['papir', 'restavfall'] },
      { date: '2027-01-20', fractions: ['matavfall', 'hageavfall', 'christmas_tree'] },
      { date: '2027-01-27', fractions: ['restavfall'] },
      { date: '2027-02-03', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-02-10', fractions: ['papir', 'restavfall'] },
      { date: '2027-02-17', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-02-24', fractions: ['restavfall'] },
      { date: '2027-03-03', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-03-10', fractions: ['papir', 'restavfall'] },
      { date: '2027-03-17', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-03-23', fractions: ['restavfall'] },
      { date: '2027-03-31', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-04-07', fractions: ['papir', 'restavfall'] },
      { date: '2027-04-14', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-04-21', fractions: ['restavfall'] },
      { date: '2027-04-28', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-05-05', fractions: ['papir', 'restavfall'] },
      { date: '2027-05-12', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-05-19', fractions: ['restavfall'] },
      { date: '2027-05-26', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-02', fractions: ['papir', 'restavfall'] },
      { date: '2027-06-09', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-16', fractions: ['restavfall'] },
      { date: '2027-06-23', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-30', fractions: ['papir', 'restavfall'] },
    ],
  },
  {
    key: 'moss-goenveien-5a',
    address: {
      streetName: 'Goenveien',
      houseNumber: '5A',
      postalCode: '1580',
      postalPlace: 'Rygge',
    },
    source: 'MOVAR – 2026 pilot PDF and official 2 January 2027 calendar, visible dated collections through 30 November; no December dates provided',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2027-11-30',
    // Historical 2026 rows plus exact dates visible in the 2027 source; no recurrence inferred.
    pickups: [
      { date: '2026-11-18', fractions: ['restavfall'] },
      { date: '2026-11-25', fractions: ['matavfall', 'plast'] },
      { date: '2026-12-02', fractions: ['restavfall'] },
      { date: '2026-12-03', fractions: ['papir'] },
      { date: '2026-12-09', fractions: ['glass_metall', 'matavfall'] },
      { date: '2026-12-16', fractions: ['restavfall'] },
      { date: '2026-12-23', fractions: ['matavfall', 'plast'] },
      { date: '2027-01-05', fractions: ['restavfall'] },
      { date: '2027-01-06', fractions: ['papir'] },
      { date: '2027-01-12', fractions: ['matavfall'] },
      { date: '2027-01-19', fractions: ['restavfall'] },
      { date: '2027-01-26', fractions: ['matavfall', 'plast'] },
      { date: '2027-02-02', fractions: ['restavfall'] },
      { date: '2027-02-03', fractions: ['papir'] },
      { date: '2027-02-09', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-02-16', fractions: ['restavfall'] },
      { date: '2027-02-23', fractions: ['matavfall', 'plast'] },
      { date: '2027-03-02', fractions: ['restavfall'] },
      { date: '2027-03-03', fractions: ['papir'] },
      { date: '2027-03-09', fractions: ['matavfall'] },
      { date: '2027-03-16', fractions: ['restavfall'] },
      { date: '2027-03-23', fractions: ['matavfall', 'plast'] },
      { date: '2027-04-02', fractions: ['restavfall'] },
      { date: '2027-04-05', fractions: ['papir'] },
      { date: '2027-04-09', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-04-16', fractions: ['restavfall'] },
      { date: '2027-04-23', fractions: ['matavfall', 'plast'] },
      { date: '2027-04-30', fractions: ['restavfall'] },
      { date: '2027-05-03', fractions: ['papir'] },
      { date: '2027-05-10', fractions: ['matavfall'] },
      { date: '2027-05-18', fractions: ['restavfall'] },
      { date: '2027-05-25', fractions: ['matavfall', 'plast'] },
      { date: '2027-06-01', fractions: ['restavfall'] },
      { date: '2027-06-02', fractions: ['papir'] },
      { date: '2027-06-08', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-06-15', fractions: ['restavfall'] },
      { date: '2027-06-22', fractions: ['matavfall', 'plast'] },
      { date: '2027-06-29', fractions: ['restavfall'] },
      { date: '2027-06-30', fractions: ['papir'] },
      { date: '2027-07-06', fractions: ['matavfall'] },
      { date: '2027-07-13', fractions: ['restavfall'] },
      { date: '2027-07-20', fractions: ['matavfall', 'plast'] },
      { date: '2027-07-27', fractions: ['restavfall'] },
      { date: '2027-07-28', fractions: ['papir'] },
      { date: '2027-08-03', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-08-10', fractions: ['restavfall'] },
      { date: '2027-08-17', fractions: ['matavfall', 'plast'] },
      { date: '2027-08-24', fractions: ['restavfall'] },
      { date: '2027-08-25', fractions: ['papir'] },
      { date: '2027-08-31', fractions: ['matavfall'] },
      { date: '2027-09-07', fractions: ['restavfall'] },
      { date: '2027-09-14', fractions: ['matavfall', 'plast'] },
      { date: '2027-09-21', fractions: ['restavfall'] },
      { date: '2027-09-22', fractions: ['papir'] },
      { date: '2027-09-28', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-10-05', fractions: ['restavfall'] },
      { date: '2027-10-12', fractions: ['matavfall', 'plast'] },
      { date: '2027-10-19', fractions: ['restavfall'] },
      { date: '2027-10-20', fractions: ['papir'] },
      { date: '2027-10-26', fractions: ['matavfall'] },
      { date: '2027-11-02', fractions: ['restavfall'] },
      { date: '2027-11-09', fractions: ['matavfall', 'plast'] },
      { date: '2027-11-16', fractions: ['restavfall'] },
      { date: '2027-11-17', fractions: ['papir'] },
      { date: '2027-11-23', fractions: ['glass_metall', 'matavfall'] },
      { date: '2027-11-30', fractions: ['restavfall'] },
    ],
  },
  {
    key: 'stavanger-boganesstraen-36b',
    address: {
      streetName: 'Boganesstraen',
      houseNumber: '36B',
      postalCode: '4020',
      postalPlace: 'Stavanger',
    },
    source: 'Stavanger kommune – 2026 pilot screenshot and official 2 January 2027 calendar (January–June; July–December blank)',
    transcribedOn: '2027-01-02',
    lastProvidedPickup: '2027-06-29',
    // Historical 2026 rows plus exact dates visible in the 2027 source; no recurrence inferred.
    pickups: [
      { date: '2026-07-07', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-07-14', fractions: ['papir', 'restavfall'] },
      { date: '2026-07-21', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-07-28', fractions: ['restavfall'] },
      { date: '2026-08-04', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-08-11', fractions: ['papir', 'restavfall'] },
      { date: '2026-08-18', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-08-25', fractions: ['restavfall'] },
      { date: '2026-09-01', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-09-08', fractions: ['papir', 'restavfall'] },
      { date: '2026-09-15', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-09-22', fractions: ['restavfall'] },
      { date: '2026-09-29', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-10-06', fractions: ['papir', 'restavfall'] },
      { date: '2026-10-13', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-10-20', fractions: ['restavfall'] },
      { date: '2026-10-27', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-11-03', fractions: ['papir', 'restavfall'] },
      { date: '2026-11-10', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-11-17', fractions: ['restavfall'] },
      { date: '2026-11-24', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-01', fractions: ['papir', 'restavfall'] },
      { date: '2026-12-08', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-15', fractions: ['restavfall'] },
      { date: '2026-12-22', fractions: ['matavfall', 'hageavfall'] },
      { date: '2026-12-29', fractions: ['papir', 'restavfall'] },
      { date: '2027-01-05', fractions: ['matavfall', 'hageavfall', 'christmas_tree'] },
      { date: '2027-01-12', fractions: ['restavfall'] },
      { date: '2027-01-19', fractions: ['matavfall', 'hageavfall', 'christmas_tree'] },
      { date: '2027-01-26', fractions: ['papir', 'restavfall'] },
      { date: '2027-02-02', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-02-09', fractions: ['restavfall'] },
      { date: '2027-02-16', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-02-23', fractions: ['papir', 'restavfall'] },
      { date: '2027-03-02', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-03-09', fractions: ['restavfall'] },
      { date: '2027-03-16', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-03-22', fractions: ['papir', 'restavfall'] },
      { date: '2027-03-30', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-04-06', fractions: ['restavfall'] },
      { date: '2027-04-13', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-04-20', fractions: ['papir', 'restavfall'] },
      { date: '2027-04-27', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-05-04', fractions: ['restavfall'] },
      { date: '2027-05-11', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-05-18', fractions: ['papir', 'restavfall'] },
      { date: '2027-05-25', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-01', fractions: ['restavfall'] },
      { date: '2027-06-08', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-15', fractions: ['papir', 'restavfall'] },
      { date: '2027-06-22', fractions: ['matavfall', 'hageavfall'] },
      { date: '2027-06-29', fractions: ['restavfall'] },
    ],
  },
]

/**
 * Prefer a complete, exact street address; never use a fuzzy match or just
 * postal code/municipality to assign a family's collection calendar.
 */
const normalized = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase('nb-NO')

export function pilotWasteScheduleForAddress(streetName: string, houseNumber: string, postalCode: string): PilotWasteSchedule | null {
  return PILOT_WASTE_SCHEDULES.find((schedule) =>
    normalized(schedule.address.streetName) === normalized(streetName) &&
    normalized(schedule.address.houseNumber) === normalized(houseNumber) &&
    normalized(schedule.address.postalCode) === normalized(postalCode)
  ) || null
}

/** No live provider integration is used during the pilot. */
const MUNICIPALITIES: Record<string, { number: string; name: string }> = {
  'trondheim-haldor-flatens-veg-27': { number: '5001', name: 'Trondheim' },
  'fredrikstad-rodsmyraskogen-21': { number: '3107', name: 'Fredrikstad' },
  'alesund-hatlen-55b': { number: '1508', name: 'Ålesund' },
  'stavanger-bjorn-farmanns-gate-57b': { number: '1103', name: 'Stavanger' },
  'moss-goenveien-5a': { number: '3103', name: 'Moss' },
  'stavanger-boganesstraen-36b': { number: '1103', name: 'Stavanger' },
}

function pilotAddress(schedule: PilotWasteSchedule): WasteAddress | null {
  const municipality = MUNICIPALITIES[schedule.key]
  if (!municipality) return null
  const { streetName, houseNumber, postalCode, postalPlace } = schedule.address
  return {
    addressId: `pilot:${schedule.key}`,
    label: `${streetName} ${houseNumber}, ${postalCode} ${postalPlace}`,
    municipalityNumber: municipality.number,
    municipalityName: municipality.name,
    streetName,
    houseNumber: houseNumber.replace(/[^0-9]/g, ''),
    houseLetter: houseNumber.match(/[a-z]+$/i)?.[0] || undefined,
    postalCode,
    postalPlace,
  }
}

const normalizeSearch = (input: string) => input
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/æ/gi, 'ae')
  .replace(/ø/gi, 'o')
  .toLocaleLowerCase('nb-NO')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()

/**
 * Return only the six verified addresses. There is no external search or
 * opportunistic fallback to unsupported municipal providers during the pilot.
 */
export function searchPilotWasteAddresses(query: string): WasteAddress[] {
  if (query.trim().length < 3) return []
  const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean)
  return PILOT_WASTE_SCHEDULES.flatMap((schedule) => {
    const address = pilotAddress(schedule)
    if (!address) return []
    const searchText = normalizeSearch(`${address.label} ${address.municipalityName}`)
    return tokens.every(token => searchText.includes(token)) ? [address] : []
  })
}

/** Never trust caller-provided labels or address coordinates when connecting. */
export function resolvePilotWasteAddress(selection: Pick<WasteAddress, 'addressId' | 'municipalityNumber'>): {
  address: WasteAddress
  schedule: PilotWasteSchedule
} | null {
  const schedule = PILOT_WASTE_SCHEDULES.find(item => `pilot:${item.key}` === selection.addressId)
  if (!schedule) return null
  const address = pilotAddress(schedule)
  if (!address || address.municipalityNumber !== selection.municipalityNumber) return null
  return { address, schedule }
}

/** Static collections from the source documents; never generate recurring dates. */
export function pilotWasteCollections(schedule: PilotWasteSchedule): WasteCollection[] {
  return schedule.pickups.filter(pickup => !pickup.starred).flatMap(pickup =>
    pickup.fractions.map(fraction => ({
      date: pickup.date,
      rawType: fraction,
      normalizedType: fraction,
      originalLabel: fraction,
      semanticSource: 'visible_text' as const,
      providerEventId: `pilot:${schedule.key}:${pickup.date}:${fraction}`,
    }))
  )
}
