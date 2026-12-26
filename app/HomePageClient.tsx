// app/page.tsx
'use client'

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { readLaunchPreview, writeLaunchPreview, clearLaunchPreview } from './lib/launchPreviewCache.mjs'
import { readTabSnapshot, writeTabSnapshot, clearTabSnapshotsForUser } from './lib/tabSnapshotCache.mjs'
import { readConnectStatusCache, writeConnectStatusCache, clearConnectStatusCacheForUser, resolveConnectBadge } from './lib/integrations/connectStatusCache.mjs'
import { appendCachedModuleTab, planModuleTabWarmup, tabCacheScope, type WarmModuleKey } from './lib/tabWarmup.mjs'
import { fetchSurfScore } from './lib/fetchSurfScore'
import { findSpotByLabel } from './lib/surf/spots'
import { formatAppDate, formatAppNumericDate } from './lib/dateDisplay'
import { clampAngleToSector, normalizeAngle, sectorMidpoint } from './lib/surf/customSpotMath'
import { normalizeSurfRating1to6, surfRatingColor, surfRatingIsExperienceBased, surfRatingLabel } from './lib/surf/ratings'
const SoccerTeamSheet = dynamic(() => import('./components/SoccerTeamSheet'))
const AIAssistantTab = dynamic(() => import('./components/AIAssistantTab'))
const SensitiveInformationHelper = dynamic(() => import('./components/SensitiveInformationHelper'))
const FrameAssistant = dynamic(() => import('./components/FrameAssistant'))
import type { AssistantDestination } from './lib/assistant/types'
const SubscriptionSettingsPage = dynamic(() => import('./components/SubscriptionSettingsPage'))
import { findGrocerySuggestionByExactKey, mergeGrocerySuggestionsByExactKey, normalizeGrocerySuggestionKey, rankGrocerySuggestionsForInput } from './lib/groceries/suggestions'
import { addGroceryItemsCanonical } from './lib/groceries/actions'
import { groceryItemEditPayload, isUnmeasuredGroceryItem, parseManualIngredients, recipeMergeDecision, recipeSourceLink, scaleRecipeQuantity, selectedRecipeGroceries, type GroceryRecipeItem, type RecipeDraft, type RecipeIngredient } from './lib/groceries/recipes.mjs'
import { sanitizeAiAssistantMirrorSummary } from './lib/device/aiAssistantFrame'
import { isUpcomingIntegratedCalendarItem } from './lib/device/calendarVisibility'
import { REMINDER_CELL_SOURCES, reminderCellSourceKey, readReminderCellSources, writeReminderCellSources, type ReminderCellSource } from './lib/device/reminderCellSources.mjs'
import { nextBonnetidWithOccasions } from './lib/integrations/bonnetid/nextOccurrence.mjs'
import { aiAssistantDefaultTopicTitle, aiAssistantNoUpdatesHeader, simplifyAiAssistantTopicTitle } from './lib/device/aiAssistantTopicTitle.ts'
import { DEFAULT_LOCAL_EVENT_AREA, getLocalEventPlace, normalizeLocalEventAreaPreference, nationwideLocalEventArea, type LocalEventAreaPreference } from './lib/integrations/local-events/places'
import { localEventGroupKeyFromRaw, groupSkipId } from './lib/integrations/local-events/grouping'
import { INTEGRATION_CATALOGUE, integrationActiveForPilot, integrationMatchesModule, integrationMatchesScope, integrationMatchesSearch, integrationStatusLabel, sortConnectedAppsFirst, type ConnectAppKey } from './lib/integrations/catalog'
const WasteSetupModal = dynamic(() => import('./components/WasteSetupModal'))
const BonnetidSetupModal = dynamic(() => import('./components/BonnetidSetupModal'))
const CalendarLinkSetup = dynamic(() => import('./components/CalendarLinkSetup'))
const IntegrationRequestCard = dynamic(() => import('./components/IntegrationRequestCard'))
import ConnectAppLogo from './components/ConnectAppLogo'
import AppSheet, { AppSheetVisibilityContext } from './components/AppSheet'
import { StartupSplash } from './components/StartupSplash'
const NewsModuleSettingsTab = dynamic(() => import('./components/NewsModuleSettingsTab'))
const SkiModuleSettingsTab = dynamic(() => import('./components/SkiModuleSettingsTab'))
import { wasteCollectionDisplayTitle } from './lib/integrations/waste/display'
import { hasChosenWeatherLocation, norwegianStarterCountdowns, norwegianStarterReminderDate, norwegianStarterReminders } from './lib/onboardingDefaults'
import { firstReminderOccurrenceDate, nextReminderOccurrenceDate as nextReminderOccurrenceDateShared, normalizeRepeatWeekdays } from './lib/reminders/recurrence'
import { applyDocumentTheme, initialTheme, isAppTheme, persistTheme, type AppTheme } from './lib/theme'
import { deriveDynamicModuleKeys, readPinnedModuleTabs, writePinnedModuleTabs, togglePinnedModuleTab } from './lib/dynamicModuleTabs.mjs'
import { dynamicPeriodAt, normalizeDynamicLayout, resolveDynamicFrameSettings } from './lib/device/dynamicLayout.mjs'
import type { DynamicChoice, DynamicConfig, DynamicPeriod } from './lib/device/dynamicLayout.mjs'
import { calendarErrorCode, calendarMessage } from './lib/integrations/google-calendar/feedback'
import { initializeProductAnalytics, trackProductEvent } from './lib/productAnalytics.mjs'
import {
  DEVICE_UPDATE_POLL_MS,
  DEVICE_UPDATE_TIMEOUT_MS,
  getDeviceUpdateStatus,
  requestDeviceUpdate,
  revisionHasBeenDisplayed,
} from './lib/device/updateStateClient'
import { clearManualUpdate, readManualUpdate, writeManualUpdate, type PersistedManualUpdate } from './lib/device/manualUpdateState'
import { confirmFrameSaveForRevision, frameSaveFeedbackPhase } from './lib/device/frameSaveFeedback.mjs'
import { saveFrameSettings } from './lib/device/saveFrameSettings.mjs'
import { enqueueSerializedSettingsSave } from './lib/device/serialSettingsSave.mjs'
import { reconcilePersistedDesiredState } from './lib/device/desiredStateReconciliation.mjs'
import { DEFAULT_PRESET_ID, DEFAULT_PRESET_ASSIGNMENTS, defaultPresetLayout, orderedLayoutItems, customPhysicalPayload, nextCustomLayoutName, normalizeLayoutName, remapAssignmentsAfterGeometryEdit, validateCustomGeometry, geometryWithAssignments, supportsPhysicalCustomLayout, type CustomLayout, type CustomLayoutCell } from './lib/customLayouts'
import { projectSlotMemoryIntoBuiltInLayout, sanitizeLayoutModuleMemory as sanitizeCanonicalLayoutModuleMemory, serializeBuiltInLayoutCells } from './lib/frameLayoutTransition'
import { editorCells, initialEditorCells, withSlots } from './lib/customLayoutEditorState'
const AddLayoutCard = dynamic(() => import('./components/CustomLayoutLibrary').then((mod) => mod.AddLayoutCard))
const CustomLayoutPreview = dynamic(() => import('./components/CustomLayoutLibrary').then((mod) => mod.CustomLayoutPreview))
const InlineCustomLayoutEditor = dynamic(() => import('./components/CustomLayoutLibrary').then((mod) => mod.InlineCustomLayoutEditor))
import type { EditorCell } from './lib/frameLayoutEditor.mjs'
import { MAX_FRAME_NAME_LENGTH, normalizeFrameName } from './lib/frameName.mjs'
import { recommendedModuleKeys, additionalModuleGroups, isVisibleAppModule } from './lib/modulePickerCatalog.mjs'

type CoreTabKey = 'frame' | 'connect' | 'settings'
type ModuleKey = 'assistant' | 'date' | 'weather' | 'surf' | 'ski' | 'reminders' | 'news' | 'countdown' | 'soccer' | 'stocks' | 'groceries'
type CellSize = 'small' | 'medium' | 'large'
type LayoutKey = 'default' | 'pyramid' | 'square' | 'full'
type TabKey = CoreTabKey | ModuleKey
type FrameSetupSelection = { modules: NonNullable<SettingsJson['modules']> }

// Release visibility switches. Keep the underlying implementation/data intact so
// these features can be re-enabled without rebuilding them.
const SHOW_AI_FOLLOW_UI = false
const SHOW_CUSTOM_LAYOUT_UI = true
const SHOW_NOTIFICATIONS_UI = false
// Start new frames in responsive/Instant mode; existing saved preferences take precedence.
const DEFAULT_POWER_SAVER = false
// MQTT presence remains server gated. The app itself works with any paired frame.

type AppLanguage = 'en' | 'no'
type AppFontSize = 'normal' | 'large'
type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported'
type NotificationState =
  | { status: 'loading'; permission: null }
  | { status: 'account-disabled' | 'device-disabled' | 'device-enabled'; permission: NotificationPermissionState }

const loadingNotificationState: NotificationState = { status: 'loading', permission: null }

const UI = {
  en: {
    frame: 'FRAME',
    settings: 'SETTINGS',
    assistant: 'AI Assistant',

    modules: {
      date: 'DATE',
      weather: 'WEATHER',
      surf: 'SURF',
      ski: 'SKI',
      reminders: 'REMINDERS',
      news: 'NEWS',
      countdown: 'COUNTDOWN',
      soccer: 'SOCCER',
      stocks: 'INVESTMENTS',
      groceries: 'GROCERIES',
      assistant: 'AI Assistant',
    },

    layouts: {
      default: { title: 'LAYOUT 5', subtitle: 'CLASSIC' },
      pyramid: { title: 'LAYOUT 2', subtitle: 'PYRAMID' },
      square: { title: 'LAYOUT 3', subtitle: 'SQUARE' },
      full: { title: 'LAYOUT 4', subtitle: 'FULL' },
    },

    saved: 'SAVED',
    saving: 'SAVING…',
    update: 'UPDATE',
    loadingFrame: 'LOADING FRAME…',

    selectWidget: 'CHOOSE MODULE',
    clearCell: 'CLEAR CELL',

    themeTitle: 'THEME',
    appThemeTab: 'APP',
    frameThemeTab: 'FRAME',
    dark: 'DARK',
    light: 'LIGHT',

    languageTitle: 'LANGUAGE',
    english: 'English',
    norwegian: 'Norwegian',

    appThemeRow: 'App theme',
    languageRow: 'Language',
    subscription: 'Subscription',
    privacyPolicy: 'Privacy policy',
    termsAndConditions: 'Terms and conditions',
    contact: 'Contact',
    shop: 'Shop',
    logout: 'Log out',
    logoutTitle: 'LOG OUT?',
    logoutConfirm: 'Are you sure you want to log out of the app?',
    logoutConfirmButton: 'LOG OUT',
    loggingOut: 'LOGGING OUT…',

    myFrames: 'MY FRAMES',
    addFrame: '+ ADD FRAME',
    editFrames: 'EDIT',
    doneEditingFrames: 'DONE',
    renameFrame: 'RENAME',
    frameName: 'Frame name',
    saveFrameName: 'SAVE',
    cancelFrameName: 'CANCEL',
    emptyFrameName: 'Enter a frame name.',
    frameNameTooLong: 'Frame names can be up to 40 characters.',
    deleteFrame: 'DELETE',
    deleteFrameTitle: 'DELETE FRAME',
    deleteFrameConfirm: 'This removes the frame from your app. This action cannot be undone.',
    deleteFrameConfirmButton: 'DELETE FRAME',
    noFramesYet: 'No frames yet',
    loading: 'Loading…',
    addFramePrompt: 'Enter 4-character pair code (example: K7D4)',
    invalidPairCode: 'Invalid or expired code.',
    frameAdded: 'Frame added!',

    selectFrameFirst: 'Select a frame first',
    chooseTeam: 'Choose team',
    chooseLocation: 'Choose location',
    change: 'CHANGE',

    slotLabels: {
      default: { 0: 'Top', 1: 'Middle', 2: 'Bottom' },
      pyramid: { 0: 'Top', 1: 'Middle', 2: 'Bottom Left', 3: 'Bottom Right' },
      square: { 0: 'Upper Left', 1: 'Upper Right', 2: 'Lower Left', 3: 'Lower Right' },
      full: { 0: 'Full' },
    },

    soccerTeam: 'Team',
    soccerTeamFor: 'Team',
    stock: 'Investment',
    stockSymbol: 'Symbol',
    chart: 'Chart',
    chartToday: 'Today',
    chartWeek: 'Week',
    chartMonth: 'Month',
    chartYear: 'Year',
    groceriesInputPlaceholder: 'Add grocery item',
    groceriesAdd: 'ADD',
    groceriesSuggestions: 'Suggestions',
    groceriesNoItems: 'No grocery items yet',
    groceriesCheckedLabel: 'Bought',
    groceriesUntickHint: 'You can undo for 10min',
    groceriesQty: 'Qty',

    countdownNoEvents: 'No events yet',
    newEvent: 'NEW EVENT',
    edit: 'EDIT',
    pinToFrame: 'PIN TO FRAME',
    pinned: 'PINNED',
    notPinned: 'NOT PINNED',
    eventTitle: 'Event title',
    title: 'TITLE',
    date: 'DATE',
    cancel: 'CANCEL',
    delete: 'DELETE',
    deleting: 'DELETING…',
    saveChanges: 'SAVE CHANGES',
    saveEvent: 'SAVE EVENT',
    newEventTitle: 'NEW EVENT',
    editEventTitle: 'EDIT EVENT',
    deleteEventTitle: 'DELETE EVENT',
    areYouSure: 'Are you sure?',
    updated: 'Updated',
    savedWord: 'Saved',

    reminders: 'REMINDERS',
    weatherLocation: 'Location',
    surfSpot: 'Spot',
  },

  no: {
    frame: 'FRAME',
    settings: 'INNSTILLINGER',
    assistant: 'KI-assistent',

    modules: {
      date: 'DATO',
      weather: 'VÆR',
      surf: 'SURF',
      ski: 'SKI',
      reminders: 'PÅMINNELSER',
      news: 'NYHETER',
      countdown: 'NEDTELLING',
      soccer: 'FOTBALL',
      stocks: 'INVESTERINGER',
      groceries: 'HANDLELISTE',
      assistant: 'KI-assistent',
    },

    layouts: {
      default: { title: 'OPPSETT 5', subtitle: 'KLASSISK' },
      pyramid: { title: 'OPPSETT 2', subtitle: 'PYRAMIDE' },
      square: { title: 'OPPSETT 3', subtitle: 'RUTE' },
      full: { title: 'OPPSETT 4', subtitle: 'FULL' },
    },

    saved: 'LAGRET',
    saving: 'LAGRER…',
    update: 'OPPDATER',
    loadingFrame: 'LASTER FRAME…',

    selectWidget: 'VELG MODUL',
    clearCell: 'TØM FELT',

    themeTitle: 'TEMA',
    appThemeTab: 'APP',
    frameThemeTab: 'RAMME',
    dark: 'MØRK',
    light: 'LYS',

    languageTitle: 'SPRÅK',
    english: 'Engelsk',
    norwegian: 'Norsk',

    appThemeRow: 'Apptema',
    languageRow: 'Språk',
    subscription: 'Abonnement',
    privacyPolicy: 'Personvern',
    termsAndConditions: 'Vilkår og betingelser',
    contact: 'Kontakt',
    shop: 'Butikk',
    logout: 'Logg ut',
    logoutTitle: 'LOGG UT?',
    logoutConfirm: 'Er du sikker på at du vil logge ut av appen?',
    logoutConfirmButton: 'LOGG UT',
    loggingOut: 'LOGGER UT…',

    myFrames: 'MINE FRAMES',
    addFrame: '+ LEGG TIL FRAME',
    editFrames: 'REDIGER',
    doneEditingFrames: 'FERDIG',
    renameFrame: 'ENDRE NAVN',
    frameName: 'Navn på frame',
    saveFrameName: 'LAGRE',
    cancelFrameName: 'AVBRYT',
    emptyFrameName: 'Skriv inn et navn på framen.',
    frameNameTooLong: 'Navnet kan ha opptil 40 tegn.',
    deleteFrame: 'SLETT',
    deleteFrameTitle: 'SLETT FRAME',
    deleteFrameConfirm: 'Dette fjerner framen fra appen din. Denne handlingen kan ikke angres.',
    deleteFrameConfirmButton: 'SLETT FRAME',
    noFramesYet: 'Ingen frames ennå',
    loading: 'Laster…',
    addFramePrompt: 'Skriv inn 4-tegns paringskode (eksempel: K7D4)',
    invalidPairCode: 'Ugyldig eller utløpt kode.',
    frameAdded: 'Frame lagt til!',

    selectFrameFirst: 'Velg et frame først',
    chooseTeam: 'Velg lag',
    chooseLocation: 'Velg sted',
    change: 'ENDRE',

    slotLabels: {
      default: { 0: 'Topp', 1: 'Midt', 2: 'Bunn' },
      pyramid: { 0: 'Topp', 1: 'Midt', 2: 'Nede venstre', 3: 'Nede høyre' },
      square: { 0: 'Oppe venstre', 1: 'Oppe høyre', 2: 'Nede venstre', 3: 'Nede høyre' },
      full: { 0: 'Full' },
    },

    soccerTeam: 'Lag',
    soccerTeamFor: 'Lag',
    stock: 'Investering',
    stockSymbol: 'Symbol',
    chart: 'Chart',
    chartToday: 'I dag',
    chartWeek: 'Uke',
    chartMonth: 'Måned',
    chartYear: 'År',
    groceriesInputPlaceholder: 'Legg til vare',
    groceriesAdd: 'LEGG TIL',
    groceriesSuggestions: 'Forslag',
    groceriesNoItems: 'Ingen varer ennå',
    groceriesCheckedLabel: 'Kjøpt',
    groceriesUntickHint: 'Kan angres i 10 min',
    groceriesQty: 'Antall',

    countdownNoEvents: 'Ingen hendelser ennå',
    newEvent: 'NY HENDELSE',
    edit: 'REDIGER',
    pinToFrame: 'FEST TIL FRAME',
    pinned: 'FESTET',
    notPinned: 'IKKE FESTET',
    eventTitle: 'Tittel på hendelse',
    title: 'TITTEL',
    date: 'DATO',
    cancel: 'AVBRYT',
    delete: 'SLETT',
    deleting: 'SLETTER…',
    saveChanges: 'LAGRE ENDRINGER',
    saveEvent: 'LAGRE HENDELSE',
    newEventTitle: 'NY HENDELSE',
    editEventTitle: 'REDIGER HENDELSE',
    deleteEventTitle: 'SLETT HENDELSE',
    areYouSure: 'Er du sikker?',
    updated: 'Oppdatert',
    savedWord: 'Lagret',

    reminders: 'PÅMINNELSER',
    weatherLocation: 'Sted',
    surfSpot: 'Spot',
  },
} as const

function tx(language: AppLanguage) {
  return UI[language]
}

function moduleLabel(language: AppLanguage, key: ModuleKey) {
  return UI[language].modules[key]
}

function moduleLoadingText(language: AppLanguage, key: ModuleKey) {
  const label = moduleLabel(language, key).toLowerCase()
  return language === 'no' ? `Laster ${label}…` : `Loading ${label}…`
}

function moduleUnavailableText(language: AppLanguage, key: ModuleKey) {
  const label = moduleLabel(language, key)
  return language === 'no' ? `${label} utilgjengelig` : `${label} unavailable`
}

function allLayouts(language: AppLanguage): { key: LayoutKey; title: string; subtitle: string }[] {
  const t = tx(language)
  return [
    { key: 'default', title: t.layouts.default.title, subtitle: t.layouts.default.subtitle },
    { key: 'pyramid', title: t.layouts.pyramid.title, subtitle: t.layouts.pyramid.subtitle },
    { key: 'square', title: t.layouts.square.title, subtitle: t.layouts.square.subtitle },
    { key: 'full', title: t.layouts.full.title, subtitle: t.layouts.full.subtitle },
  ]
}

type MirrorSurfDaypart = {
  label?: string
  rating?: number
  waveRange?: string
  swellPeriodS?: number
  windSpeedMs?: number
  ratingFromExperience?: boolean
  experienceDiceValue?: number
  dateLocal?: string
  date_local?: string
  wave_height_range_label?: string
  wave_range?: string
  swell_period_s?: number
  wind_speed_ms?: number
  ratingSource?: string
  source?: string
  finalRating?: number
  experienceRating?: number
}

type MirrorWeatherDay = {
  label: string
  lowTemp: string
  highTemp: string
  windLine: string
  precipLine: string
  wmo: number | null
}

type MirrorModuleDetail = {
  primary: string
  secondary?: string
  tertiary?: string
  module?: ModuleKey
  rating?: number
  waveRange?: string
  swellPeriodS?: number
  windSpeedMs?: number
  surfDayparts?: MirrorSurfDaypart[]
  surfDaily?: MirrorSurfDaypart[]
  isTodaysBest?: boolean
  isExperienceBased?: boolean
  ratingFromExperience?: boolean
  experienceDiceValue?: number
  basedOnExperience?: boolean
  ratingSource?: string
  source?: string
  experience?: unknown
  breakdown?: unknown
  picked?: unknown
  swellDirectionDeg?: number
  windDirectionDeg?: number
  groceryItems?: string[]
  reminderItems?: string[]
  reminderMediumItems?: string[]
  reminderComingUp?: string
  reminderCalendarDates?: string[]
  reminderNextItems?: Array<{ date: string; title: string }>
  reminderHeader?: string
  reminderOverflowCount?: number
  reminderMediumOverflowCount?: number
  reminderTomorrowCount?: number
  reminderDateBadge?: string
  newsItems?: Array<{ title: string; compactTitle?: string; standardTitle?: string; url?: string }>
  aiAssistantItems?: Array<{ id: string; headline: string; summary?: string | null; created_at: string; topicTitle?: string }>
  aiAssistantOverflowCount?: number
  aiAssistantActiveWatchCount?: number
  aiAssistantLastCheckedAt?: string | null
  aiAssistantTopicTitle?: string
  aiAssistantActiveWatchTopics?: string[]
  dinnerTodayTitle?: string
  groceryDinnerPlan?: Array<{ date: string; title: string }>
  groceryRunningLow?: Array<{ name: string; label?: string }>
  groceryMealIdeas?: Array<{ name: string; missing?: string[] }>
  weatherLowTemp?: string
  weatherHighTemp?: string
  weatherAdvice?: string
  weatherWindLine?: string
  weatherPrecipLine?: string
  weatherSunLine?: string
  weatherHumidityLine?: string
  weatherWmo?: number | null
  weatherIsTomorrow?: boolean
  weatherTomorrowSummary?: string
  weatherDays?: MirrorWeatherDay[]
  surfAirMinC?: number
  surfAirMaxC?: number
  surfWaterMinC?: number
  surfWaterMaxC?: number
  surfSunrise?: string
  surfSunset?: string
  skiFreshCm?: number | null
  skiTotalCm?: number | null
  skiTempC?: number | null
  skiWindMps?: number | null
  skiWindDirDeg?: number | null
  skiAvalancheAvailable?: boolean
  skiAvalancheAssessed?: boolean
  skiAvalancheLevel?: number | null
  skiResortAvailable?: boolean
  skiResortName?: string
  skiResortOpen?: boolean
  skiLiftsOpen?: number | null
  skiLiftsTotal?: number | null
  skiSlopesOpen?: number | null
  skiSlopesTotal?: number | null
  skiPowderFound?: boolean
  skiPowderDate?: string
  skiPowderLowCm?: number | null
  skiPowderHighCm?: number | null
  skiPowderMidCm?: number | null
  stockTitle?: string
  stockSymbol?: string
  stockPrice?: string
  stockDayPercent?: string
  stockRangePercent?: string
  stockOpen?: string
  stockHigh?: string
  stockLow?: string
  stockPreviousCloseText?: string
  stockChange?: string
  stockPositionPercent?: string
  stockModuleId?: number
  stockChartRange?: StockChartRange
  stockSeries?: number[]
  stockSeriesTimestamps?: Array<number | null>
  stockPreviousClose?: number | null
  stockBaselinePrice?: number | null
  stockPurchasePrice?: number | null
  countdownTitle?: string
  countdownDaysLeft?: number
  countdownTargetDate?: string
  countdownPinned?: boolean
  countdownUpcoming?: Array<{ title: string; targetDate: string; daysLeft: number }>
  soccerFixtureLine?: string
  soccerKickoffLine?: string
  soccerPositionLine?: string
  soccerPointsLine?: string
  soccerNextDayLine?: string
  soccerNextTimeLine?: string
  soccerNextHomeLine?: string
  soccerNextAwayLine?: string
  soccerLastHomeLine?: string
  soccerLastAwayLine?: string
  soccerLastHomeGoalsLine?: string
  soccerLastAwayGoalsLine?: string
  soccerLeagueLine?: string
  soccerTopScorerLine?: string
  soccerRecordLine?: string
  soccerGoalsLine?: string
  soccerTableRows?: Array<{
    position: number | null
    teamShort: string
    points: number | null
    gap: number | null
    goalDifference: number | null
    isSelected: boolean
  }>
}


type MirrorHoliday = {
  date: string
  name: string
}

type PhysicalFrameSnapshot = {
  theme: 'dark' | 'light'
  language: AppLanguage
  fontSize: AppFontSize
  layoutKey: LayoutKey
  defaultPreset?: boolean
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, unknown>
  detailsBySlot: Record<string, MirrorModuleDetail>
  updatedAt: string | null
  renderAt: string | null
}

type SettingsJson = {
  theme?: 'dark' | 'light'
  powerSaver?: boolean
  language?: AppLanguage
  fontSize?: AppFontSize
  layout?: LayoutKey | 'custom'
  custom_layout_id?: string
  cells?: { slot: number; module: string; col?:number; row?:number; colSpan?:number; rowSpan?:number }[]
  modules?: Record<string, any>
  pinned_tabs?: ModuleKey[]
  layout_module_memory?: (ModuleKey | null)[]
  dynamic_layout?: DynamicConfig
}

type MemberRow = {
  device_id: string
  role: string | null
  display_name?: string | null
  current_version?: string | null
  battery_percent?: number | null
  battery_voltage?: number | null
  is_charging?: boolean | null
  is_usb_present?: boolean | null
  last_seen_at?: string | null
  last_render_at?: string | null
}

type DeviceStatusMeta = {
  current_version: string | null
  battery_percent: number | null
  battery_voltage: number | null
  is_charging: boolean | null
  is_usb_present: boolean | null
  last_seen_at: string | null
  last_render_at: string | null
}

type DeviceStatusRow = {
  device_id: string
  current_version: string | null
  battery_percent: number | string | null
  battery_voltage: number | string | null
  is_charging: boolean | string | number | null
  is_usb_present: boolean | string | number | null
  last_seen_at: string | null
  last_render_at: string | null
  last_refresh_at?: string | null
}


function BatteryIcon({ percent, className = 'h-3.5 w-[18px] opacity-80' }: { percent: number; className?: string }) {
  const p = Math.max(0, Math.min(100, percent))
  const bars = p >= 75 ? 3 : p >= 35 ? 2 : p >= 10 ? 1 : 0

  return (
    <svg
      aria-hidden
      viewBox="0 0 20 12"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1" y="1" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.2" />
      <rect x="17.4" y="4" width="1.6" height="4" rx="0.8" fill="currentColor" />
      {bars >= 1 && <rect x="3.1" y="3" width="3.2" height="6" rx="0.8" fill="currentColor" />}
      {bars >= 2 && <rect x="7.1" y="3" width="3.2" height="6" rx="0.8" fill="currentColor" />}
      {bars >= 3 && <rect x="11.1" y="3" width="3.2" height="6" rx="0.8" fill="currentColor" />}
    </svg>
  )
}

function ChargingBoltIcon({ className = 'h-3.5 w-2.5 opacity-90' }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 8 12"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M4.7 0.9 1.9 6h2l-0.6 5.1 2.8-5.1h-2Z" fill="currentColor" />
    </svg>
  )
}

function normalizeBatteryPercent(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const rounded = Math.round(n)
  if (rounded < 0) return 0
  if (rounded > 100) return 100
  return rounded
}

function normalizeBatteryVoltage(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  return Number(n.toFixed(3))
}

function normalizeBoolean(value: boolean | string | number | null | undefined): boolean | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (value === 1) return true
    if (value === 0) return false
    return null
  }

  const normalized = String(value).trim().toLowerCase()
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true
  if (['false', '0', 'no', 'n', 'off'].includes(normalized)) return false
  return null
}

function buildLatestStatusMap(rows: DeviceStatusRow[]): Map<string, DeviceStatusMeta> {
  const map = new Map<string, DeviceStatusMeta>()

  for (const row of rows) {
    if (!row?.device_id) continue
    if (map.has(row.device_id)) continue

    map.set(row.device_id, {
      current_version: row.current_version ?? null,
      battery_percent: normalizeBatteryPercent(row.battery_percent),
      battery_voltage: normalizeBatteryVoltage(row.battery_voltage),
      is_charging: normalizeBoolean(row.is_charging),
      is_usb_present: normalizeBoolean(row.is_usb_present),
      last_seen_at: row.last_seen_at ?? row.last_refresh_at ?? null,
      last_render_at: row.last_render_at ?? row.last_refresh_at ?? null,
    })
  }

  return map
}

async function fetchStatusMapFromApi(deviceIds: string[]): Promise<Map<string, DeviceStatusMeta>> {
  const map = new Map<string, DeviceStatusMeta>()
  if (deviceIds.length === 0) return map

  const results = await Promise.all(
    deviceIds.map(async (deviceId) => {
      try {
        const resp = await fetch(`/api/device/status?device_id=${encodeURIComponent(deviceId)}`, { cache: 'no-store' })
        if (!resp.ok) return null

        const data = await resp.json()
        return {
          device_id: deviceId,
          current_version: data?.current_version ?? null,
          battery_percent: normalizeBatteryPercent(data?.battery_percent),
          battery_voltage: normalizeBatteryVoltage(data?.battery_voltage),
          is_charging: normalizeBoolean(data?.is_charging),
          is_usb_present: normalizeBoolean(data?.is_usb_present),
          last_seen_at: data?.last_seen_at ?? null,
          last_render_at: data?.last_render_at ?? null,
        }
      } catch {
        return null
      }
    })
  )

  for (const row of results) {
    if (!row?.device_id) continue
    map.set(row.device_id, row)
  }

  return map
}

async function fetchDeviceStatusMap(deviceIds: string[]): Promise<Map<string, DeviceStatusMeta>> {
  if (deviceIds.length === 0) return new Map<string, DeviceStatusMeta>()

  let directMap = new Map<string, DeviceStatusMeta>()

  try {
    const { data: statuses } = await supabase
      .from('device_status')
      .select(
        'device_id, current_version, battery_percent, battery_voltage, is_charging, is_usb_present, last_seen_at, last_render_at, last_refresh_at'
      )
      .in('device_id', deviceIds)
      .order('last_seen_at', { ascending: false, nullsFirst: false })

    directMap = buildLatestStatusMap((statuses || []) as DeviceStatusRow[])
  } catch {
    directMap = new Map<string, DeviceStatusMeta>()
  }

  const missingIds = deviceIds.filter((id) => !directMap.has(id))
  if (missingIds.length === 0) return directMap

  const apiMap = await fetchStatusMapFromApi(missingIds)
  for (const [id, meta] of apiMap.entries()) {
    directMap.set(id, meta)
  }

  return directMap
}

// Membership is the only frame query required before the first screen. Names
// and physical status are supplementary and can arrive after the UI is usable.
async function fetchCurrentUserFrameMembership(userId: string): Promise<MemberRow[]> {
  const { data: members, error } = await supabase
    .from('device_members')
    .select('device_id, role')
    .eq('user_id', userId)
    .order('device_id', { ascending: true })

  if (error) throw error

  return ((members || []) as Array<{ device_id: string; role: string | null }>).map((member) => ({
    device_id: member.device_id,
    role: member.role,
    display_name: null,
    current_version: null,
    battery_percent: null,
    battery_voltage: null,
    is_charging: null,
    is_usb_present: null,
    last_seen_at: null,
    last_render_at: null,
  }))
}

async function enrichFrameMetadata(memberRows: MemberRow[]): Promise<MemberRow[]> {
  const deviceIds = memberRows.map((m) => m.device_id).filter(Boolean)
  if (deviceIds.length === 0) return memberRows

  // Previously these requests ran one after another, delaying frame loading.
  const [statusMap, nameRows] = await Promise.all([
    fetchDeviceStatusMap(deviceIds),
    supabase.rpc('get_accessible_frame_names').then(({ data }) => data || []),
  ])
  const nameMap = new Map<string, string | null>()
  for (const device of nameRows) nameMap.set(device.device_id, device.display_name)

  return memberRows.map((m) => ({
    ...m,
    display_name: nameMap.get(m.device_id) ?? null,
    current_version: statusMap.get(m.device_id)?.current_version ?? null,
    battery_percent: statusMap.get(m.device_id)?.battery_percent ?? null,
    battery_voltage: statusMap.get(m.device_id)?.battery_voltage ?? null,
    is_charging: statusMap.get(m.device_id)?.is_charging ?? null,
    is_usb_present: statusMap.get(m.device_id)?.is_usb_present ?? null,
    last_seen_at: statusMap.get(m.device_id)?.last_seen_at ?? null,
    last_render_at: statusMap.get(m.device_id)?.last_render_at ?? null,
  }))
}

async function fetchCurrentUserFrames(userId: string): Promise<MemberRow[]> {
  return enrichFrameMetadata(await fetchCurrentUserFrameMembership(userId))
}

async function claimPairCodeAndLoadFrames(code: string, currentFrames: MemberRow[]) {
  const cleaned = code.trim().toUpperCase()
  const existingDeviceIds = new Set(currentFrames.map((f) => f.device_id))

  const resp = await fetch('/api/frame/claim-pair-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairCode: cleaned, existingDeviceIds: Array.from(existingDeviceIds) }),
  })
  const payload = await resp.json().catch(() => null)
  if (!resp.ok || payload?.ok !== true) throw new Error(payload?.error || 'INVALID_PAIR_CODE')

  const { data: sessionData } = await supabase.auth.getSession()
  const session = sessionData.session
  if (!session) return { frames: [] as MemberRow[], newlyAddedDeviceId: null as string | null, isFreshFrame: false }

  const frames = await fetchCurrentUserFrames(session.user.id)
  const newlyAddedFrame = frames.find((f) => !existingDeviceIds.has(f.device_id))
  const newlyAddedDeviceId = newlyAddedFrame?.device_id ?? (typeof payload?.deviceId === 'string' ? payload.deviceId : null)

  return {
    frames,
    newlyAddedDeviceId,
    isFreshFrame: payload?.isFreshFrame === true,
  }
}

function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof Error && error.message.trim()) return error.message.trim()
  if (error && typeof error === 'object') {
    const value = error as Record<string, unknown>
    if (typeof value.message === 'string' && value.message.trim()) return value.message.trim()
    for (const key of ['error', 'details', 'code'] as const) {
      if (typeof value[key] === 'string' && value[key].trim()) return value[key].trim()
    }
  }
  if (typeof error === 'string' && error.trim() && error !== '[object Object]') return error.trim()
  return fallback
}


function isLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'no'
}

function isFontSize(value: unknown): value is AppFontSize {
  return value === 'normal' || value === 'large'
}

function isLayoutKey(value: unknown): value is LayoutKey {
  return value === 'default' || value === 'pyramid' || value === 'square' || value === 'full'
}

function modulesRecordFromUnknown(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}


const SHARED_USER_MODULE_KEYS: ModuleKey[] = ['reminders', 'countdown', 'groceries', 'surf', 'weather']

function mergeReusableUserModules(current: Record<string, any>, reusable: Record<string, any>) {
  const next = { ...current }
  for (const key of SHARED_USER_MODULE_KEYS) {
    if (next[key] == null && reusable[key] != null) next[key] = reusable[key]
  }
  if (next.surf_settings == null && reusable.surf_settings != null) next.surf_settings = reusable.surf_settings
  if (next.surf_forecast == null && reusable.surf_forecast != null) next.surf_forecast = reusable.surf_forecast
  return next
}

async function loadReusableUserModules(deviceIds: string[], currentDeviceId: string) {
  const sourceDeviceIds = deviceIds.filter((id) => id && id !== currentDeviceId)
  if (sourceDeviceIds.length === 0) return {}

  const { data, error } = await supabase
    .from('device_settings')
    .select('settings_json, updated_at')
    .in('device_id', sourceDeviceIds)
    .order('updated_at', { ascending: false })

  if (error) throw error

  const reusable: Record<string, any> = {}
  for (const row of data || []) {
    const settings = modulesRecordFromUnknown((row as { settings_json?: unknown }).settings_json)
    const modules = modulesRecordFromUnknown(settings.modules)
    for (const key of SHARED_USER_MODULE_KEYS) {
      if (reusable[key] == null && modules[key] != null) reusable[key] = modules[key]
    }
    if (reusable.surf_settings == null && modules.surf_settings != null) reusable.surf_settings = modules.surf_settings
    if (reusable.surf_forecast == null && modules.surf_forecast != null) reusable.surf_forecast = modules.surf_forecast
  }
  return reusable
}

function normalizePhysicalFrameSnapshot(settings: unknown, updatedAt: string | null, renderAt: string | null): PhysicalFrameSnapshot {
  const json = modulesRecordFromUnknown(settings)
  const layoutKey = isLayoutKey(json.layout) ? json.layout : 'default'
  const storedCells = Array.isArray(json.cells) ? (json.cells as { slot: number; module: string }[]) : []
  const defaultPreset = json.layout === 'custom' && json.custom_layout_id === DEFAULT_PRESET_ID
  const cells = defaultPreset
    ? Object.fromEntries(defaultPresetLayout('', '').cells.map(cell => [cell.slot, baseModuleKeyFromStored(storedCells.find(row => row.slot === cell.slot)?.module ?? '')]))
    : cellsArrayToMap(layoutKey, storedCells)

  return {
    theme: isAppTheme(json.theme) ? json.theme : 'dark',
    language: isLanguage(json.language) ? json.language : 'en',
    fontSize: isFontSize(json.fontSize) ? json.fontSize : 'normal',
    layoutKey,
    defaultPreset,
    cells,
    modulesJson: modulesRecordFromUnknown(json.modules),
    detailsBySlot: {},
    updatedAt,
    renderAt,
  }
}

// Keep the normal app on rotation until Mirror supports custom cell layouts.
const PHONE_MIRROR_ENABLED = false

function usePhoneLandscapeMirror() {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    if (!PHONE_MIRROR_ENABLED || typeof window === 'undefined') return

    const query = '(orientation: landscape) and (pointer: coarse) and (max-height: 540px)'
    const mql = window.matchMedia(query)
    const update = () => setEnabled(mql.matches)

    update()
    mql.addEventListener('change', update)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)

    return () => {
      mql.removeEventListener('change', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  return enabled
}

function emptyCellsFor(layout: LayoutKey): Record<number, ModuleKey | null> {
  if (layout === 'default') return { 0: null, 1: null, 2: null }
  if (layout === 'pyramid') return { 0: null, 1: null, 2: null, 3: null }
  if (layout === 'square') return { 0: null, 1: null, 2: null, 3: null }
  return { 0: null }
}

function isModuleKey(value: unknown): value is ModuleKey {
  return (
    value === 'assistant' ||
    value === 'date' ||
    value === 'weather' ||
    value === 'surf' ||
    value === 'reminders' ||
    value === 'news' ||
    value === 'countdown' ||
    value === 'soccer' ||
    value === 'stocks' ||
    value === 'groceries'
  )
}

function baseModuleKeyFromStored(moduleStr: string): ModuleKey | null {
  const raw = String(moduleStr || '').trim()
  if (!raw) return null

  const base = raw.split(':')[0].toLowerCase()

  if (isModuleKey(base)) {
    return base
  }

  return null
}

function cellsMapToArray(
  map: Record<number, ModuleKey | null>,
  options?: { includeEmptySlots?: boolean }
) {
  if (!options?.includeEmptySlots) return serializeBuiltInLayoutCells(map)
  let weatherCounter = 0
  let surfCounter = 0
  let soccerCounter = 0
  let stocksCounter = 0
  let groceriesCounter = 0

  return Object.entries(map)
    .filter(([, mod]) => options?.includeEmptySlots || !!mod)
    .map(([slot, mod]) => {
      if (!mod) {
        return { slot: Number(slot), module: '' }
      }

      const m = mod as ModuleKey

      if (m === 'weather') {
        weatherCounter += 1
        return { slot: Number(slot), module: `weather:${weatherCounter}` }
      }

      if (m === 'surf') {
        surfCounter += 1
        return { slot: Number(slot), module: `surf:${surfCounter}` }
      }

      if (m === 'soccer') {
        soccerCounter += 1
        return { slot: Number(slot), module: `soccer:${soccerCounter}` }
      }

      if (m === 'stocks') {
        stocksCounter += 1
        return { slot: Number(slot), module: `stocks:${stocksCounter}` }
      }

      if (m === 'groceries') {
        groceriesCounter += 1
        return { slot: Number(slot), module: `groceries:${groceriesCounter}` }
      }

      return { slot: Number(slot), module: m }
    })
}

function cellsArrayToMap(layout: LayoutKey, arr: { slot: number; module: string }[]) {
  const base = emptyCellsFor(layout)

  for (const c of arr || []) {
    if (!c) continue
    if (!Object.prototype.hasOwnProperty.call(base, String(c.slot))) continue

    const mk = baseModuleKeyFromStored(c.module)
    if (mk) base[c.slot] = mk
  }

  return base
}

function makeEmptyCellsByLayout() {
  return {
    default: emptyCellsFor('default'),
    pyramid: emptyCellsFor('pyramid'),
    square: emptyCellsFor('square'),
    full: emptyCellsFor('full'),
  } as Record<LayoutKey, Record<number, ModuleKey | null>>
}

type FeelingChoice = 'flat' | 'poor' | 'poor_fair' | 'fair' | 'good' | 'epic'

const FEELING_OPTIONS: Array<{ key: FeelingChoice; rating: number }> = [
  { key: 'flat', rating: 1 },
  { key: 'poor', rating: 2 },
  { key: 'poor_fair', rating: 3 },
  { key: 'fair', rating: 4 },
  { key: 'good', rating: 5 },
  { key: 'epic', rating: 6 },
]

function feelingLabel(language: AppLanguage, key: FeelingChoice) {
  if (language === 'no') {
    if (key === 'flat') return 'Flatt'
    if (key === 'poor') return 'Svakt'
    if (key === 'poor_fair') return 'Litt liv'
    if (key === 'fair') return 'Verdt turen'
    if (key === 'good') return 'Solid'
    return 'Heilt Texas'
  }

  if (key === 'flat') return 'Flat'
  if (key === 'poor') return 'Poor'
  if (key === 'poor_fair') return 'Poor to Fair'
  if (key === 'fair') return 'Fair'
  if (key === 'good') return 'Good'
  return 'Epic'
}

function roundToNearest5Min(d: Date) {
  const x = new Date(d)
  const mins = x.getMinutes()
  const rounded = Math.round(mins / 5) * 5
  x.setMinutes(rounded, 0, 0)
  return x
}

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toDateInputValue(d: Date) {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`
}

function formatTimeLabel(language: AppLanguage, d: Date) {
  const x = new Date(d)
  const now = new Date()

  const sameDay =
    x.getFullYear() === now.getFullYear() &&
    x.getMonth() === now.getMonth() &&
    x.getDate() === now.getDate()

  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)

  const isTomorrow =
    x.getFullYear() === tomorrow.getFullYear() &&
    x.getMonth() === tomorrow.getMonth() &&
    x.getDate() === tomorrow.getDate()

  const datePart = sameDay
    ? language === 'no'
      ? 'I dag'
      : 'Today'
    : isTomorrow
      ? language === 'no'
        ? 'I morgen'
        : 'Tomorrow'
      : `${pad2(x.getDate())}.${pad2(x.getMonth() + 1)}.${x.getFullYear()}`

  const timePart = `${pad2(x.getHours())}:${pad2(x.getMinutes())}`

  return `${datePart} ${timePart}`
}

function setDateParts(base: Date, dateYmd: string, hour: number, minute: number) {
  const next = new Date(base)
  const [y, m, d] = String(dateYmd || '').split('-').map((v) => Number(v))
  if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
    next.setFullYear(y, m - 1, d)
  }
  next.setHours(hour, minute, 0, 0)
  return next
}

function feelingToRating(choice: FeelingChoice | null) {
  if (!choice) return null
  return FEELING_OPTIONS.find((x) => x.key === choice)?.rating ?? null
}

function ratingToFeelingChoice(rating: number | null | undefined): FeelingChoice | null {
  const r = Number(rating)
  if (r === 1) return 'flat'
  if (r === 2) return 'poor'
  if (r === 3) return 'poor_fair'
  if (r === 4) return 'fair'
  if (r === 5) return 'good'
  if (r === 6) return 'epic'
  return null
}

function formatFeelingFromRating(language: AppLanguage, rating: number | null | undefined) {
  const choice = ratingToFeelingChoice(rating)
  if (!choice) return '--'
  return feelingLabel(language, choice)
}

function feelingTextColorClass(choice: FeelingChoice | null) {
  if (choice === 'flat') return 'text-[#dc2626]'
  if (choice === 'poor') return 'text-[#d97706]'
  if (choice === 'poor_fair') return 'text-[#facc15]'
  if (choice === 'fair') return 'text-[#84cc16]'
  if (choice === 'good') return 'text-[#15803d]'
  if (choice === 'epic') return 'text-[#a855f7]'
  return 'text-[color:var(--fg-60)]'
}

function isSpotReadyForExperience(spotLabel: string, spotId: string) {
  const label = String(spotLabel || '').trim()
  const id = String(spotId || '').trim()
  if (!label || label === 'Not set') return false
  if (!id) return false
  if (id === '__todays_best__') return false
  return true
}

function ReMindSplash({ language }: { language: AppLanguage }) {
  return <StartupSplash language={language} />
}

export default function HomePage() {
  useEffect(() => initializeProductAnalytics(), [])
  const router = useRouter()
  const searchParams = useSearchParams()

  const [lastPhysicalDisplayUpdatedAt, setLastPhysicalDisplayUpdatedAt] = useState<string | null>(null)
  // A cached frame must not claim there was no confirmed update while the
  // first live hardware status lookup is still in flight.
  const [frameStatusLoad, setFrameStatusLoad] = useState<{ deviceId: string; loaded: boolean } | null>(null)
  const [, setNextUpdateTick] = useState(0)
  const [physicalFrameSnapshot, setPhysicalFrameSnapshot] = useState<PhysicalFrameSnapshot | null>(null)
  const physicalFrameSnapshotRef = useRef<PhysicalFrameSnapshot | null>(null)
  const physicalFrameRenderAtRef = useRef<string | null>(null)
  const physicalFrameSnapshotSignatureRef = useRef<string | null>(null)
  const pendingFrameConfigUpdatedAtRef = useRef<string | null>(null)
  const isPhoneLandscapeMirror = usePhoneLandscapeMirror()
  const previewTrackedRef = useRef(false)
  useEffect(() => {
    if (isPhoneLandscapeMirror && !previewTrackedRef.current) {
      previewTrackedRef.current = true
      trackProductEvent({ event: 'frame_preview_opened', surface: 'frame' })
    } else if (!isPhoneLandscapeMirror) previewTrackedRef.current = false
  }, [isPhoneLandscapeMirror])

  const [activeTab, setActiveTab] = useState<TabKey>('frame')
  const [connectModuleFilter, setConnectModuleFilter] = useState<ModuleKey | null>(null)
  // Module content is retained only in authenticated in-memory React state,
  // never persisted to the browser's long-term storage.
  const [moduleTabCache, setModuleTabCache] = useState<{ scope: string; keys: WarmModuleKey[] }>({ scope: '', keys: [] })
  const [assistantDeepLink, setAssistantDeepLink] = useState<{ watchId: string; updateId: string | null } | null>(null)
  const [dirty, setDirty] = useState(false)

  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null)
  const [loadedSettingsDeviceId, setLoadedSettingsDeviceId] = useState<string | null>(null)
  const [frames, setFrames] = useState<MemberRow[]>([])
  const [authReady, setAuthReady] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [notificationState, setNotificationState] = useState<NotificationState>(loadingNotificationState)
  const [framesLoaded, setFramesLoaded] = useState(false)
  const [isFirstFramePairingComplete, setIsFirstFramePairingComplete] = useState(false)
  // Server-render the splash before hydration; it stays until an authenticated
  // cached preview has a verified frame membership or live settings are ready.
  const [booting, setBooting] = useState(true)
  const [showSplash, setShowSplash] = useState(true)
  // Reveal the ready app behind the splash in two stages: fade the wordmark
  // against the opaque canvas, then fade the canvas. Leave a small margin
  // after both CSS transitions before unmounting the overlay.
  useEffect(() => {
    if (booting || !showSplash) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timeout = window.setTimeout(() => setShowSplash(false), reducedMotion ? 0 : 320)
    return () => window.clearTimeout(timeout)
  }, [booting, showSplash])
  const [startupLoadError, setStartupLoadError] = useState(false)
  const [shouldRenderApp, setShouldRenderApp] = useState(false)
  const [setupDeviceId, setSetupDeviceId] = useState<string | null>(null)
  const [cachedPreviewDeviceId, setCachedPreviewDeviceId] = useState<string | null>(null)
  const [cachedPreviewSyncFailed, setCachedPreviewSyncFailed] = useState(false)

  const [appTheme, setAppTheme] = useState<AppTheme>(initialTheme)
  const [appThemePickerOpen, setAppThemePickerOpen] = useState(false)
  const [frameTheme, setFrameTheme] = useState<AppTheme>('dark')
  const [powerSaver, setPowerSaver] = useState(DEFAULT_POWER_SAVER)
  const [powerSaverSaving, setPowerSaverSaving] = useState(false)
  const [language, setLanguage] = useState<AppLanguage>('en')
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false)
  const [fontSize, setFontSize] = useState<AppFontSize>('normal')
  const [showFrameAssistant, setShowFrameAssistant] = useState(true)
  const [proactiveAssistantTips, setProactiveAssistantTips] = useState(true)
  const [assistantTipsShown, setAssistantTipsShown] = useState<number[]>([])
  const [assistantPreferencesLoaded, setAssistantPreferencesLoaded] = useState(false)
  const [assistantTipPresentedThisSession, setAssistantTipPresentedThisSession] = useState(false)
  const [assistantVisitId, setAssistantVisitId] = useState(0)
  const assistantVisitRefreshRef = useRef(0)

  const [cellsByLayout, setCellsByLayout] = useState<Record<LayoutKey, Record<number, ModuleKey | null>>>(
    makeEmptyCellsByLayout()
  )

  const [layoutKey, setLayoutKey] = useState<LayoutKey>('default')
  const [dynamicLayout, setDynamicLayout] = useState<DynamicConfig | null>(null)
  const [dynamicPeriod, setDynamicPeriod] = useState<DynamicPeriod>('morning')
  const [userCustomLayouts, setCustomLayouts] = useState<CustomLayout[]>([])
  const customLayouts = useMemo(() => activeDeviceId
    ? [defaultPresetLayout(activeDeviceId, userId ?? ''), ...userCustomLayouts]
    : userCustomLayouts, [activeDeviceId, userId, userCustomLayouts])
  const presetChoiceRef = useRef<DynamicChoice | null>(null)
  const [activeCustomLayoutId, setActiveCustomLayoutId] = useState<string | null>(null)
  const [customAssignments, setCustomAssignments] = useState<Record<string, Record<number, ModuleKey | null>>>({})
  const [layoutFlow, setLayoutFlow] = useState<{mode:'create'}|{mode:'edit';layout:CustomLayout}|null>(null)
  const [layoutDraftName,setLayoutDraftName]=useState('')
  const [layoutDraftCells,setLayoutDraftCells]=useState<EditorCell[]>(initialEditorCells)
  const [layoutDraftError,setLayoutDraftError]=useState('')
  const [layoutDraftUnsupported,setLayoutDraftUnsupported]=useState<number[]>([])
  const [layoutDraftSaving,setLayoutDraftSaving]=useState(false)
  const [carouselItemId, setCarouselItemId] = useState<string>('built-in:default')

  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSlot, setPickerSlot] = useState<number | null>(null)

  const [modulesJson, setModulesJson] = useState<Record<string, any>>({})
  // Keep rapid edits from different module tabs from overwriting one another.
  const latestModulesJsonRef = useRef(modulesJson)
  latestModulesJsonRef.current = modulesJson
  const settingsSaveQueueRef = useRef<Promise<unknown>>(Promise.resolve())
  const [persisting, setPersisting] = useState(false)
  const [frameUpdateError, setFrameUpdateError] = useState('')
  const [frameSaveFeedback, setFrameSaveFeedback] = useState<{ deviceId: string; savedAt: string; phase: 'waiting' | 'confirmed' } | null>(null)
  const [explicitUpdateStatus, setExplicitUpdateStatus] = useState<'idle' | 'saving' | 'requesting' | 'waiting_for_display'>('idle')
  const updateActionInFlightRef = useRef(false)
  const manualUpdateCompletionRef = useRef<{ deviceId: string; promise: Promise<void> } | null>(null)
  const updateOperationRef = useRef<{ id: number; deviceId: string; requestedRevision: number } | null>(null)
  const updateOperationIdRef = useRef(0)
  const activeDeviceIdRef = useRef(activeDeviceId)
  activeDeviceIdRef.current = activeDeviceId
  const [pinnedModuleTabs, setPinnedModuleTabsState] = useState<ModuleKey[]>([])
  const pinnedModuleTabsRef = useRef<ModuleKey[]>([])
  function setPinnedModuleTabs(next: ModuleKey[]) {
    pinnedModuleTabsRef.current = next
    setPinnedModuleTabsState(next)
  }

  function restoreManualUpdateState(deviceId: string | null) {
    const persisted = deviceId && typeof window !== 'undefined'
      ? readManualUpdate(window.localStorage, deviceId)
      : null
    if (persisted && Date.now() >= persisted.deadline) clearManualUpdate(window.localStorage, deviceId!)
    const active = persisted && Date.now() < persisted.deadline ? persisted : null
    setExplicitUpdateStatus(active?.phase ?? 'idle')
    return persisted
  }

  // Smart Instant sends best-effort foreground hints only for frames explicitly
  // allowlisted by the backend. No traffic for unapproved frames or background
  // tabs, and no new Update/revision is requested.
  // After hints stop, the frame returns to low-power mode within 75 seconds
  // independently, even if the browser is killed without an unload event.
  useEffect(() => {
    if (!userId || !activeDeviceId || powerSaver) return

    let cancelled = false
    let inFlight = false
    let disabledOnServer = false
    let lastInteractionAt = Date.now()
    let lastSentAt = 0
    const deviceId = activeDeviceId

    async function signalActivity() {
      if (cancelled || disabledOnServer || inFlight ||
          document.visibilityState !== 'visible' ||
          Date.now() - lastInteractionAt >= 60_000 ||
          Date.now() - lastSentAt < 30_000) return

      lastSentAt = Date.now()
      inFlight = true
      try {
        const { data } = await supabase.auth.getSession()
        if (cancelled || !data.session?.access_token) return
        const response = await fetch('/api/device/mqtt-pilot/activity', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({ device_id: deviceId }),
        })
        if (cancelled) return
        if (response.ok) {
          const result = await response.json() as { enabled?: boolean }
          if (result.enabled === false) disabledOnServer = true
        }
      } catch {
        // The app remains fully usable when broker, network or hint API fails.
      } finally {
        inFlight = false
      }
    }

    function noteInteraction() {
      const now = Date.now()
      const wasInactive = now - lastInteractionAt >= 60_000
      lastInteractionAt = now
      if (wasInactive) lastSentAt = 0
      if (wasInactive) void signalActivity()
    }

    function onVisibility() {
      if (document.visibilityState === 'visible') {
        lastInteractionAt = Date.now()
        lastSentAt = 0
        void signalActivity()
      }
    }

    if (document.visibilityState === 'visible') void signalActivity()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onVisibility)
    document.addEventListener('pointerdown', noteInteraction, { passive: true })
    document.addEventListener('keydown', noteInteraction)
    const interval = window.setInterval(() => { void signalActivity() }, 15_000)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onVisibility)
      document.removeEventListener('pointerdown', noteInteraction)
      document.removeEventListener('keydown', noteInteraction)
    }
  }, [activeDeviceId, userId, powerSaver])

  useEffect(() => {
    physicalFrameSnapshotRef.current = physicalFrameSnapshot
  }, [physicalFrameSnapshot])

  useEffect(() => {
    updateOperationIdRef.current += 1
    updateOperationRef.current = null
    updateActionInFlightRef.current = false
    restoreManualUpdateState(activeDeviceId)
  }, [activeDeviceId, userId])

  useEffect(() => {
    if (!activeDeviceId || !userId || typeof window === 'undefined' || updateActionInFlightRef.current) return
    const persisted = readManualUpdate(window.localStorage, activeDeviceId)

    if (!persisted) {
      return
    }

    let cancelled = false
    const deviceId = activeDeviceId
    const operationId = ++updateOperationIdRef.current
    updateActionInFlightRef.current = true
    let resolvedRevision = persisted.requestedRevision

    ;(async () => {
      let update = persisted
      while (!cancelled && Date.now() < update.deadline) {
        try {
          // Only an already accepted manual revision may be recovered. A failed
          // request stays dirty and is retried by a new explicit button press.
          const requestedRevision = update.requestedRevision
          if (requestedRevision == null) break
          resolvedRevision = requestedRevision
          const backend = await getDeviceUpdateStatus(supabase, deviceId)
          if (requestedRevision > 0 && revisionHasBeenDisplayed(backend.displayedRevision, requestedRevision)) {
            if (cancelled || activeDeviceIdRef.current !== deviceId) return
            clearManualUpdate(window.localStorage, deviceId)
            confirmFrameSaveOnRevision(deviceId, update.savedAt)
            setExplicitUpdateStatus('idle')
            await refreshPhysicalFrameState(deviceId, { forceSnapshot: true })
            return
          }
        } catch {
          // Confirmation is diagnostic only; it never changes visible progress.
        }
        await new Promise((resolve) => window.setTimeout(resolve, DEVICE_UPDATE_POLL_MS))
      }
    })().finally(() => {
      if (!cancelled && Date.now() >= persisted.deadline) {
        clearManualUpdate(window.localStorage, deviceId)
        setExplicitUpdateStatus('idle')
        setFrameUpdateError(resolvedRevision == null
          ? (language === 'no' ? 'Innstillingene ble lagret, men oppdateringen kunne ikke startes.' : 'Settings were saved, but the update could not be started.')
          : (language === 'no' ? 'Rammen har ikke bekreftet oppdateringen ennå.' : "Frame hasn’t confirmed the update yet."))
      }
      if (updateOperationIdRef.current === operationId) updateActionInFlightRef.current = false
    })

    return () => { cancelled = true }
  }, [activeDeviceId, userId])

  // Resolve this as soon as authentication is ready, rather than waiting for
  // Settings to mount. Settings can then render the shared, already-known state.
  useEffect(() => {
    if (!SHOW_NOTIFICATIONS_UI || !userId) {
      setNotificationState(loadingNotificationState)
      return
    }
    let cancelled = false
    loadNotificationState().then((state) => {
      if (!cancelled) setNotificationState(state)
    })
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    if (!userId) return

    let cancelled = false
    let wasHidden = document.visibilityState === 'hidden'

    const beginForegroundVisit = async () => {
      if (!wasHidden) return
      wasHidden = false
      const refreshId = ++assistantVisitRefreshRef.current
      setAssistantPreferencesLoaded(false)

      const { data, error } = await supabase
        .from('user_app_preferences')
        .select('show_ai_assistant,proactive_assistant_tips,assistant_tips_shown')
        .eq('user_id', userId)
        .maybeSingle()

      if (cancelled || refreshId !== assistantVisitRefreshRef.current) return
      if (error) {
        console.warn('[assistant-tips:foreground-refresh-failed]', { code: error.code || 'unknown' })
        return
      }

      setShowFrameAssistant(data?.show_ai_assistant !== false)
      setProactiveAssistantTips(data?.proactive_assistant_tips !== false)
      setAssistantTipsShown(Array.isArray(data?.assistant_tips_shown) ? data.assistant_tips_shown : [])
      setAssistantTipPresentedThisSession(false)
      setAssistantVisitId((current) => current + 1)
      setAssistantPreferencesLoaded(true)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') wasHidden = true
      else if (document.visibilityState === 'visible') void beginForegroundVisit()
    }
    const onPageHide = () => { wasHidden = true }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && document.visibilityState === 'visible') void beginForegroundVisit()
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [userId])

  useEffect(() => {
    applyDocumentTheme(appTheme)
  }, [appTheme])

  useEffect(() => {
    setAssistantPreferencesLoaded(false)
    setAssistantTipPresentedThisSession(false)
    if (!userId) return

    let cancelled = false

    async function loadAccountAppTheme() {
      const { data, error } = await supabase
        .from('user_app_preferences')
        .select('app_theme,show_ai_assistant,proactive_assistant_tips,assistant_tips_shown')
        .eq('user_id', userId)
        .maybeSingle()

      if (cancelled) return
      if (error) {
        console.warn('[app-theme:account-load-failed]', { message: error.message })
        return
      }

      const accountTheme: AppTheme = isAppTheme(data?.app_theme) ? data.app_theme : 'light'
      setShowFrameAssistant(data?.show_ai_assistant !== false)
      setProactiveAssistantTips(data?.proactive_assistant_tips !== false)
      setAssistantTipsShown(Array.isArray(data?.assistant_tips_shown) ? data.assistant_tips_shown : [])
      setAssistantPreferencesLoaded(true)

      if (!data) {
        const { error: insertError } = await supabase
          .from('user_app_preferences')
          .upsert({ user_id: userId, app_theme: accountTheme }, { onConflict: 'user_id' })
        if (insertError) console.warn('[app-theme:account-migration-failed]', { message: insertError.message })
      }

      if (cancelled) return
      persistTheme(accountTheme)
      setAppTheme(accountTheme)
    }

    void loadAccountAppTheme()
    return () => { cancelled = true }
  }, [userId])

  useEffect(() => {
    if (!activeDeviceId) return
    if (activeTab !== 'frame' && !isPhoneLandscapeMirror) return

    let statusTimer: number | null = null
    let snapshotTimer: number | null = null

    const isPollingAllowed = () => !isPhoneLandscapeMirror || document.visibilityState === 'visible'

    const refreshStatus = (forceSnapshot = false) => {
      if (!isPollingAllowed()) return
      refreshPhysicalFrameState(activeDeviceId, { forceSnapshot })
    }

    const start = () => {
      if (!isPollingAllowed()) return
      if (statusTimer == null) {
        refreshStatus(true)
        statusTimer = window.setInterval(() => refreshStatus(false), 15000)
      }
      if (snapshotTimer == null) {
        snapshotTimer = window.setInterval(() => refreshStatus(true), 60000)
      }
    }

    const stop = () => {
      if (statusTimer != null) {
        window.clearInterval(statusTimer)
        statusTimer = null
      }
      if (snapshotTimer != null) {
        window.clearInterval(snapshotTimer)
        snapshotTimer = null
      }
    }

    const handleVisibilityChange = () => {
      if (isPollingAllowed()) {
        refreshStatus(true)
        start()
      } else {
        stop()
      }
    }

    start()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleVisibilityChange)

    return () => {
      stop()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleVisibilityChange)
    }
    // refreshPhysicalFrameState is intentionally omitted so polling is keyed only by device/tab/mirror mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId, activeTab, isPhoneLandscapeMirror])

  useEffect(() => {
    return () => {
      if (dirtyFrameRef.current != null) window.cancelAnimationFrame(dirtyFrameRef.current)
    }
  }, [])

  const layoutMeta = SHOW_CUSTOM_LAYOUT_UI && carouselItemId==='add-layout'
    ? {title:'CUSTOM',subtitle:'Tap + to create your own layout'}
    : activeCustomLayoutId === DEFAULT_PRESET_ID
      ? { title: language === 'no' ? 'OPPSETT 1' : 'LAYOUT 1', subtitle: language === 'no' ? 'STANDARD' : 'DEFAULT' }
    : SHOW_CUSTOM_LAYOUT_UI && activeCustomLayoutId
      ? {title:normalizeLayoutName(customLayouts.find(item=>item.id===activeCustomLayoutId)?.name)||'CUSTOM LAYOUT',subtitle:'CUSTOM'}
      : (allLayouts(language).find((l) => l.key === layoutKey) || allLayouts(language)[0])
  const activeFrameStatus = frames.find((frame) => frame.device_id === activeDeviceId) ?? null
  const mirrorSnapshot = useMemo<PhysicalFrameSnapshot | null>(() => {
    if (physicalFrameSnapshot) {
      return physicalFrameSnapshot
    }

    const defaultPreset = activeCustomLayoutId === DEFAULT_PRESET_ID
    const currentCells = defaultPreset ? customAssignments[DEFAULT_PRESET_ID] || {} : cellsByLayout[layoutKey] || emptyCellsFor(layoutKey)

    return {
      theme: frameTheme,
      language,
      fontSize,
      layoutKey,
      defaultPreset,
      cells: currentCells,
      modulesJson: normalizeModulesForSave(modulesJson),
      detailsBySlot: {},
      updatedAt: null,
      renderAt: null,
    }
  }, [activeCustomLayoutId, customAssignments, cellsByLayout, fontSize, frameTheme, language, layoutKey, modulesJson, physicalFrameSnapshot])

  const stickySettingsRef = useRef(false)
  const [settingsSubpage, setSettingsSubpage] = useState<'subscription' | null>(null)
  const preferInstantScrollRef = useRef(false)
  const isLoadedRef = useRef(false)
  const getTabScrollBehavior = useCallback((): ScrollBehavior => {
    const instant = preferInstantScrollRef.current
    preferInstantScrollRef.current = false
    return instant ? 'auto' : 'smooth'
  }, [])

  const disableLaunchSplash = searchParams?.get('nosplash') === '1'

  useEffect(() => {
    const tab = searchParams?.get('tab')
    const watchId = searchParams?.get('watch')?.trim()
    if (SHOW_AI_FOLLOW_UI && (tab === 'assistant' || tab === 'ai-assistant') && watchId) {
      preferInstantScrollRef.current = true
      setActiveTab('assistant')
      setAssistantDeepLink({ watchId, updateId: searchParams?.get('update')?.trim() || null })
      return
    }
    if (tab === 'connect' || searchParams?.has('teams') || searchParams?.has('google_calendar') || searchParams?.has('todoist') || searchParams?.has('microsoft_todo') || searchParams?.has('google_tasks')) {
      preferInstantScrollRef.current = true
      setConnectModuleFilter(null)
      setActiveTab('connect')
      return
    }
    if (tab === 'settings') {
      stickySettingsRef.current = true
      preferInstantScrollRef.current = true
      setSettingsSubpage(searchParams?.get('subpage') === 'subscription' ? 'subscription' : null)
      setActiveTab('settings')
    }
  }, [searchParams])

  const finishAssistantDeepLink = useCallback(() => {
    setAssistantDeepLink(null)
    const url = new URL(window.location.href)
    url.searchParams.delete('tab')
    url.searchParams.delete('watch')
    url.searchParams.delete('update')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }, [])

  const dynamicTabs = useMemo(() => {
    const activeLayoutModules = activeCustomLayoutId
      ? customAssignments[activeCustomLayoutId]
      : cellsByLayout[layoutKey]

    return deriveDynamicModuleKeys<ModuleKey>(activeLayoutModules, pinnedModuleTabs)
      .filter((m) => isVisibleAppModule(m) && (SHOW_AI_FOLLOW_UI || m !== 'assistant'))
      .map((m) => ({
        key: m as ModuleKey,
        label: moduleLabel(language, m),
      }))
  }, [activeCustomLayoutId, cellsByLayout, customAssignments, language, layoutKey, pinnedModuleTabs])

  const tabs = useMemo(() => {
    return [
      { key: 'frame' as const, label: tx(language).frame },
      ...dynamicTabs,
      { key: 'connect' as const, label: 'CONNECT' },
      { key: 'settings' as const, label: tx(language).settings },
    ]
  }, [dynamicTabs, language])

  const moduleTabScope = tabCacheScope(userId, activeDeviceId)
  // Authenticated frame membership unlocks separately scoped display snapshots,
  // without waiting for the independent frame-layout/settings request.
  const verifiedModuleTabsReady = !!moduleTabScope && authReady && framesLoaded &&
    frames.some((frame) => frame.device_id === activeDeviceId)
  const cachedModuleKeys = moduleTabCache.scope === moduleTabScope ? moduleTabCache.keys : []
  const configuredModuleKeys = useMemo(() => dynamicTabs.map((tab) => tab.key), [dynamicTabs])

  useEffect(() => {
    if (!verifiedModuleTabsReady) return
    setModuleTabCache((cache) => appendCachedModuleTab(cache, moduleTabScope, activeTab))
  }, [activeTab, moduleTabScope, verifiedModuleTabsReady])

  useEffect(() => {
    // Only the tab the user opens may load early from authenticated snapshots.
    // Hidden warmups wait for verified configuration to avoid starting stale
    // settings-dependent requests while the launch is still settling.
    if (!verifiedModuleTabsReady || loadedSettingsDeviceId !== activeDeviceId) return
    // Warm configured module tabs progressively after the frame is ready.
    // Avoid starting all Supabase requests at once during initial launch.
    const pending = planModuleTabWarmup(configuredModuleKeys, cachedModuleKeys, activeTab)
    let timers: number[] = []
    const schedule = () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      timers = []
      if (document.visibilityState !== 'visible') return
      timers = pending.map((key, index) => window.setTimeout(() => {
        if (document.visibilityState !== 'visible') return
        // Hidden tab hydration is background work: do not compete with taps,
        // swipes or urgent navigation renders on the main thread.
        React.startTransition(() => {
          setModuleTabCache((cache) => appendCachedModuleTab(cache, moduleTabScope, key))
        })
      }, 6500 + index * 1600))
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      document.removeEventListener('visibilitychange', schedule)
      timers.forEach((timer) => window.clearTimeout(timer))
    }
    // User navigation cancels pending warmups, preserving the tap's priority.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleTabScope, verifiedModuleTabsReady, loadedSettingsDeviceId, activeDeviceId, configuredModuleKeys, activeTab, moduleTabCache])

  const renderedModuleKeys = verifiedModuleTabsReady
    ? configuredModuleKeys.filter((key) => key === activeTab || cachedModuleKeys.includes(key as WarmModuleKey))
    : []
  // Opening Assistant must not tear down prewarmed module panels: their scroll
  // positions, pending revalidations and in-memory state belong to this frame.
  const mountedModuleKeys = activeTab === 'assistant'
    ? Array.from(new Set([...renderedModuleKeys, 'assistant' as ModuleKey]))
    : renderedModuleKeys

  const remindersShownOnFrame = Object.values(
    activeCustomLayoutId ? (customAssignments[activeCustomLayoutId] || {}) : (cellsByLayout[layoutKey] || {}),
  ).includes('reminders')


  useEffect(() => {
    if (tabs.some((tab) => tab.key === activeTab)) return
    stickySettingsRef.current = false
    setActiveTab('frame')
  }, [activeTab, tabs])

  const shouldShowFirstFrameOnboarding =
    authReady &&
    !!userId &&
    framesLoaded &&
    frames.length === 0 &&
    !isFirstFramePairingComplete

  const savedStateRef = useRef<string>('')
  const desiredStateRef = useRef<string>('')
  const savedFrameStateRef = useRef<{
    frameTheme: 'dark' | 'light'
    powerSaver: boolean
    language: AppLanguage
    fontSize: AppFontSize
    layoutKey: LayoutKey
    cellsByLayout: Record<LayoutKey, Record<number, ModuleKey | null>>
  } | null>(null)
  const layoutModuleMemoryRef = useRef<(ModuleKey | null)[]>([])

  function serializeComparableState(args: {
    frameTheme: 'dark' | 'light'
    powerSaver: boolean
    language: AppLanguage
    fontSize: AppFontSize
    layoutKey: LayoutKey
    cellsByLayout: Record<LayoutKey, Record<number, ModuleKey | null>>
    modulesJson: Record<string, any>
    dynamicLayout?: DynamicConfig | null
    presetChoice?: DynamicChoice | null
  }) {
    const normalizedModules = normalizeModulesForSave(args.modulesJson)
    const presetChoice = args.presetChoice === undefined ? presetChoiceRef.current : args.presetChoice

    return JSON.stringify({
      theme: args.frameTheme,
      powerSaver: args.powerSaver,
      language: args.language,
      fontSize: args.fontSize,
      // The slider selects an editor view, not a physical edit. With Dynamic
      // Layout enabled, all four persisted periods determine the desired state;
      // switching the preview period must never make Update look dirty.
      layout: args.dynamicLayout?.enabled ? 'dynamic' : presetChoice?.layout ?? args.layoutKey,
      cells: args.dynamicLayout?.enabled ? [] : presetChoice?.cells ?? cellsMapToArray(args.cellsByLayout[args.layoutKey]),
      modules: normalizedModules,
      // Pinning is app navigation, not a physical frame configuration change.
      dynamic_layout: args.dynamicLayout ?? null,
    })
  }

  const dirtyFrameRef = useRef<number | null>(null)
  const pendingDirtyStateRef = useRef<{
    frameTheme?: 'dark' | 'light'
    powerSaver?: boolean
    language?: AppLanguage
    fontSize?: AppFontSize
    layoutKey?: LayoutKey
    cellsByLayout?: Record<LayoutKey, Record<number, ModuleKey | null>>
    modulesJson?: Record<string, any>
    dynamicLayout?: DynamicConfig | null
  } | null>(null)

  type DesiredFrameState = {
    frameTheme?: 'dark' | 'light'
    powerSaver?: boolean
    language?: AppLanguage
    fontSize?: AppFontSize
    layoutKey?: LayoutKey
    cellsByLayout?: Record<LayoutKey, Record<number, ModuleKey | null>>
    modulesJson?: Record<string, any>
    dynamicLayout?: DynamicConfig | null
  }

  function serializeDesiredState(next?: DesiredFrameState) {
    return serializeComparableState({
      frameTheme: next?.frameTheme ?? frameTheme,
      powerSaver: next?.powerSaver ?? powerSaver,
      language: next?.language ?? language,
      fontSize: next?.fontSize ?? fontSize,
      layoutKey: next?.layoutKey ?? layoutKey,
      cellsByLayout: next?.cellsByLayout ?? cellsByLayout,
      modulesJson: next?.modulesJson ?? modulesJson,
      dynamicLayout: next?.dynamicLayout === undefined ? dynamicLayout : next.dynamicLayout,
    })
  }

  function refreshDirtyState(next?: DesiredFrameState) {
    const serialized = serializeDesiredState(next)

    const nextDirty = serialized !== savedStateRef.current
    desiredStateRef.current = serialized
    setDirty(nextDirty)
    if (nextDirty) {
      if (!updateActionInFlightRef.current) setExplicitUpdateStatus('idle')
    }
  }

  function markDirty(next?: DesiredFrameState) {
    // Record desired state synchronously. An older network save may resolve
    // before the next animation frame and must still see that a newer edit won.
    desiredStateRef.current = serializeDesiredState(next)
    pendingDirtyStateRef.current = next ?? null
    if (dirtyFrameRef.current != null) return
    dirtyFrameRef.current = window.requestAnimationFrame(() => {
      dirtyFrameRef.current = null
      const pending = pendingDirtyStateRef.current
      pendingDirtyStateRef.current = null
      refreshDirtyState(pending ?? undefined)
    })
  }


  function orderedSlotsForLayout(targetLayout: LayoutKey) {
    return Object.keys(emptyCellsFor(targetLayout)).map(Number).sort((a, b) => a - b)
  }

  function sanitizeLayoutModuleMemory(value: unknown): (ModuleKey | null)[] {
    return sanitizeCanonicalLayoutModuleMemory(value)
  }

  function mergeCellsIntoSlotMemory(
    memory: (ModuleKey | null)[],
    layout: LayoutKey,
    cells: Record<number, ModuleKey | null>
  ) {
    const next = [...memory]
    const validSlots = emptyCellsFor(layout)

    Object.keys(validSlots)
      .map(Number)
      .forEach((slot) => {
        while (next.length <= slot) next.push(null)
        next[slot] = cells[slot] ?? null
      })

    return next
  }

  function projectSlotMemoryIntoLayout(moduleMemory: (ModuleKey | null)[], targetLayout: LayoutKey) {
    return projectSlotMemoryIntoBuiltInLayout(moduleMemory, targetLayout)
  }

  function replaceMemoryAtSlotIndex(
    memory: (ModuleKey | null)[],
    layout: LayoutKey,
    slot: number,
    nextValue: ModuleKey | null
  ) {
    const validSlots = emptyCellsFor(layout)
    if (!Object.prototype.hasOwnProperty.call(validSlots, String(slot))) return memory

    const next = [...memory]
    // Keep sparse slot alignment by extending with nulls before writing.
    while (next.length <= slot) next.push(null)

    next[slot] = nextValue ?? null
    return next
  }

  function isFrameUpdatePending(configUpdatedAt: string | null, renderAt: string | null) {
    return frameSaveFeedbackPhase(configUpdatedAt, renderAt) === 'waiting'
  }

  function confirmFrameSaveOnRender(deviceId: string, renderAt: string | null) {
    if (!renderAt || activeDeviceIdRef.current !== deviceId) return
    setFrameSaveFeedback((current) => {
      if (!current || current.deviceId !== deviceId || current.phase !== 'waiting') return current
      return frameSaveFeedbackPhase(current.savedAt, renderAt) === 'confirmed'
        ? { ...current, phase: 'confirmed' } : current
    })
  }

  function confirmFrameSaveOnRevision(deviceId: string, savedAt: string | null | undefined) {
    // A displayed revision ACK is stronger evidence than comparing server
    // timestamps; never confirm a newer, unrelated save with an older ACK.
    if (!savedAt || activeDeviceIdRef.current !== deviceId) return
    setFrameSaveFeedback((current) => confirmFrameSaveForRevision(current, deviceId, savedAt))
    if (pendingFrameConfigUpdatedAtRef.current === savedAt) pendingFrameConfigUpdatedAtRef.current = null
  }

  function rememberPendingFrameUpdate(configUpdatedAt: string | null, renderAt: string | null) {
    const isPending = isFrameUpdatePending(configUpdatedAt, renderAt)
    pendingFrameConfigUpdatedAtRef.current = isPending ? configUpdatedAt : null
  }

  function formatRelative(iso: string) {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return null

    const diffMs = Date.now() - d.getTime()
    const diffSec = Math.floor(diffMs / 1000)

    if (language === 'no') {
      const prefix = 'Sist oppdatert'

      if (diffSec < 10) return `${prefix} akkurat nå`
      if (diffSec < 60) return `${prefix} for ${diffSec} sekunder siden`

      const diffMin = Math.floor(diffSec / 60)
      if (diffMin < 60) return `${prefix} for ${diffMin} minutt${diffMin === 1 ? '' : 'er'} siden`

      const diffHr = Math.floor(diffMin / 60)
      if (diffHr < 24) return `${prefix} for ${diffHr} time${diffHr === 1 ? '' : 'r'} siden`

      const diffDay = Math.floor(diffHr / 24)
      return `${prefix} for ${diffDay} dag${diffDay === 1 ? '' : 'er'} siden`
    }

    const prefix = 'Updated'

    if (diffSec < 10) return `${prefix} just now`
    if (diffSec < 60) return `${prefix} ${diffSec} seconds ago`

    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${prefix} ${diffMin} minute${diffMin === 1 ? '' : 's'} ago`

    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${prefix} ${diffHr} hour${diffHr === 1 ? '' : 's'} ago`

    const diffDay = Math.floor(diffHr / 24)
    return `${prefix} ${diffDay} day${diffDay === 1 ? '' : 's'} ago`
  }

  const manualUpdateInProgress = explicitUpdateStatus !== 'idle'
  const frameChangesPending = dirty
  const actionDisabled = layoutFlow
    ? layoutDraftSaving || (layoutFlow.mode === 'create' && !activeDeviceId)
    : !activeDeviceId || manualUpdateInProgress
  const visibleSaveFeedback = frameSaveFeedback?.deviceId === activeDeviceId ? frameSaveFeedback : null
  const updateStatusText = manualUpdateInProgress
    ? (language === 'no' ? 'Oppdaterer…' : 'Updating…')
    : visibleSaveFeedback?.phase === 'waiting'
      ? (language === 'no'
        ? (powerSaver ? 'Lagret · Venter på neste oppvåkning' : 'Lagret · Venter på rammen')
        : (powerSaver ? 'Saved · Waiting for next wake' : 'Saved · Waiting for frame'))
      : visibleSaveFeedback?.phase === 'confirmed'
        ? (language === 'no' ? 'Oppdatert på rammen' : 'Updated on the frame')
        : lastPhysicalDisplayUpdatedAt
          ? formatRelative(lastPhysicalDisplayUpdatedAt)
          : !activeDeviceId || frameStatusLoad?.deviceId !== activeDeviceId
            ? '' // Reserve the status line, but avoid a false message during cache-first boot.
            : frameStatusLoad.loaded
              ? (language === 'no' ? 'Ingen bekreftet rammeoppdatering ennå' : 'No confirmed frame update yet')
              : (language === 'no' ? 'Rammestatus er ikke tilgjengelig' : 'Frame status unavailable')

  useEffect(() => {
    if (!frameUpdateError) return
    const timer = window.setTimeout(() => setFrameUpdateError(''), 5000)
    return () => window.clearTimeout(timer)
  }, [frameUpdateError])

  useEffect(() => {
    if (!activeDeviceId || activeTab !== 'frame') return
    // Relative freshness includes seconds, so keep it aging even when no
    // backend/device data changes while the user remains on the Frame page.
    const timer = window.setInterval(() => setNextUpdateTick((value) => value + 1), 1000)

    return () => window.clearInterval(timer)
  }, [activeDeviceId, activeTab])

  async function loadDeviceStatus(deviceId: string): Promise<string | null> {
    let loaded = false
    try {
      const resp = await fetch(`/api/device/status?device_id=${encodeURIComponent(deviceId)}`, { cache: 'no-store' })
      if (!resp.ok) {
        return null
      }

      const data = await resp.json()
      if (activeDeviceIdRef.current !== deviceId) return null
      loaded = true
      const renderIso = data?.last_render_at ? String(data.last_render_at) : ''
      const status: Omit<MemberRow, 'device_id' | 'role'> = {
        current_version: data?.current_version ?? null,
        battery_percent: normalizeBatteryPercent(data?.battery_percent),
        battery_voltage: normalizeBatteryVoltage(data?.battery_voltage),
        is_charging: normalizeBoolean(data?.is_charging),
        is_usb_present: normalizeBoolean(data?.is_usb_present),
        last_seen_at: data?.last_seen_at ? String(data.last_seen_at) : null,
        last_render_at: renderIso || null,
      }

      setFrames((current) =>
        current.map((frame) => (frame.device_id === deviceId ? { ...frame, ...status } : frame))
      )
      if (renderIso) setLastPhysicalDisplayUpdatedAt(renderIso)
      confirmFrameSaveOnRender(deviceId, renderIso || null)
      if (
        pendingFrameConfigUpdatedAtRef.current &&
        !isFrameUpdatePending(pendingFrameConfigUpdatedAtRef.current, renderIso || null)
      ) {
        pendingFrameConfigUpdatedAtRef.current = null
      }
      return renderIso || null
    } catch {
      return null
    } finally {
      if (activeDeviceIdRef.current === deviceId) {
        // A failed later request must not replace an already verified status.
        setFrameStatusLoad((current) => current?.deviceId === deviceId && current.loaded
          ? current : { deviceId, loaded })
      }
    }
  }


  function applyDeviceStatus(deviceId: string, data: Record<string, unknown>) {
    if (activeDeviceIdRef.current === deviceId) setFrameStatusLoad({ deviceId, loaded: true })
    const renderIso = data?.last_render_at ? String(data.last_render_at) : ''
    const status: Omit<MemberRow, 'device_id' | 'role'> = {
      current_version: typeof data?.current_version === 'string' ? data.current_version : null,
      battery_percent: normalizeBatteryPercent(data?.battery_percent as number | string | null | undefined),
      battery_voltage: normalizeBatteryVoltage(data?.battery_voltage as number | string | null | undefined),
      is_charging: normalizeBoolean(data?.is_charging as boolean | string | number | null | undefined),
      is_usb_present: normalizeBoolean(data?.is_usb_present as boolean | string | number | null | undefined),
      last_seen_at: data?.last_seen_at ? String(data.last_seen_at) : null,
      last_render_at: renderIso || null,
    }

    setFrames((current) =>
      current.map((frame) => (frame.device_id === deviceId ? { ...frame, ...status } : frame))
    )
    if (renderIso) setLastPhysicalDisplayUpdatedAt(renderIso)
    confirmFrameSaveOnRender(deviceId, renderIso || null)
    if (
      pendingFrameConfigUpdatedAtRef.current &&
      !isFrameUpdatePending(pendingFrameConfigUpdatedAtRef.current, renderIso || null)
    ) {
      pendingFrameConfigUpdatedAtRef.current = null
    }
    return renderIso || null
  }

  function stableSnapshotString(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map((item) => stableSnapshotString(item)).join(',')}]`
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>
      return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableSnapshotString(record[key])}`).join(',')}}`
    }
    return JSON.stringify(value)
  }

  function snapshotSignature(snapshot: PhysicalFrameSnapshot) {
    return stableSnapshotString({
      theme: snapshot.theme,
      language: snapshot.language,
      fontSize: snapshot.fontSize,
      layoutKey: snapshot.layoutKey,
      defaultPreset: snapshot.defaultPreset,
      cells: snapshot.cells,
      modulesJson: snapshot.modulesJson,
      detailsBySlot: snapshot.detailsBySlot,
      updatedAt: snapshot.updatedAt,
      renderAt: snapshot.renderAt,
    })
  }

  async function loadMirrorSnapshot(deviceId: string): Promise<PhysicalFrameSnapshot | null> {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) return null

      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 9000)
      let resp: Response
      try {
        resp = await fetch(`/api/device/mirror-snapshot?device_id=${encodeURIComponent(deviceId)}`, {
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          signal: controller.signal,
        })
      } finally {
        window.clearTimeout(timeout)
      }

      if (!resp.ok) return null

      const data = await resp.json()
      const status = modulesRecordFromUnknown(data?.status)
      const renderAt = status?.last_render_at ? String(status.last_render_at) : null
      const snapshot = normalizePhysicalFrameSnapshot(
        data?.settings_json,
        data?.updated_at ? String(data.updated_at) : null,
        renderAt
      )

      applyDeviceStatus(deviceId, status)

      return {
        ...snapshot,
        detailsBySlot: modulesRecordFromUnknown(data?.detailsBySlot) as Record<string, MirrorModuleDetail>,
      }
    } catch (error) {
      console.error('[mirror-snapshot:client-load-failed]', { reason: errorMessage(error) })
      return null
    }
  }

  async function loadPhysicalFrameSnapshot(deviceId: string, renderAt: string | null) {
    const snapshot = await loadMirrorSnapshot(deviceId)
    if (!snapshot) return

    const nextSnapshot = { ...snapshot, renderAt: snapshot.renderAt ?? renderAt }
    const nextSignature = snapshotSignature(nextSnapshot)
    if (nextSignature !== physicalFrameSnapshotSignatureRef.current) {
      setPhysicalFrameSnapshot(nextSnapshot)
      physicalFrameSnapshotSignatureRef.current = nextSignature
    }
    physicalFrameRenderAtRef.current = nextSnapshot.renderAt
  }

  async function refreshPhysicalFrameState(deviceId: string, options?: { forceSnapshot?: boolean }) {
    const renderAt = await loadDeviceStatus(deviceId)

    if (
      options?.forceSnapshot ||
      !physicalFrameSnapshotRef.current ||
      (renderAt && renderAt !== physicalFrameRenderAtRef.current)
    ) {
      await loadPhysicalFrameSnapshot(deviceId, renderAt)
    }
  }

  async function loadDeviceSettings(deviceId: string, ownerId: string | null = userId, knownDeviceIds: string[] = frames.map((frame) => frame.device_id)) {
    setLoadedSettingsDeviceId(null)
    // These three independent requests previously serialized custom layouts,
    // then the settings result, then reusable settings from other frames.
    // Issue them together to shorten cold start without changing what is
    // committed or allowing unverified cached controls to become editable.
    const settingsPromise = Promise.resolve(supabase
      .from('device_settings')
      .select('settings_json, updated_at')
      .eq('device_id', deviceId)
      .maybeSingle())
    const customLayoutsPromise = (async (): Promise<{ layouts: CustomLayout[]; fetched: boolean }> => {
      if (!SHOW_CUSTOM_LAYOUT_UI) return { layouts: [], fetched: false }
      try {
        const session = await supabase.auth.getSession()
        const token = session.data.session?.access_token
        if (token) {
          const response = await fetch(`/api/custom-layouts?device_id=${encodeURIComponent(deviceId)}`, { headers: { Authorization: `Bearer ${token}` } })
          if (response.ok) return { layouts: (await response.json()).layouts || [], fetched: true }
        }
      } catch {
        // Keep a previously displayed preview when the optional API is unavailable.
      }
      return { layouts: [], fetched: false }
    })()
    const reusableModulesPromise = loadReusableUserModules(knownDeviceIds, deviceId).catch(() => ({}))
    const [{ data, error }, customLayoutsResult, reusableModules] = await Promise.all([
      settingsPromise, customLayoutsPromise, reusableModulesPromise,
    ])
    const fetchedCustomLayouts = customLayoutsResult.layouts
    const customLayoutsFetched = customLayoutsResult.fetched

    if (activeDeviceIdRef.current !== deviceId) return
    if (error) {
      setCachedPreviewSyncFailed(true)
      return
    }

    const json = (data?.settings_json || {}) as SettingsJson
    const hasSavedSettings =
      !!data?.settings_json &&
      typeof data.settings_json === 'object' &&
      Object.keys(data.settings_json as Record<string, unknown>).length > 0
    // `theme` remains the frame setting for backwards compatibility, so an
    // existing physical frame never changes appearance during migration.
    const nextFrameTheme = isAppTheme(json.theme) ? json.theme : 'dark'
    const nextDynamicLayout = normalizeDynamicLayout(json.dynamic_layout, json)
    const nextDynamicPeriod = nextDynamicLayout ? dynamicPeriodAt(Date.now(), nextDynamicLayout.timezone) : 'morning'
    const periodChoice = nextDynamicLayout?.enabled ? nextDynamicLayout.periods[nextDynamicPeriod] : null
    const shownLayout = periodChoice?.layout ?? json.layout
    const shownCells = periodChoice?.cells ?? json.cells
    const nextPowerSaver = json.powerSaver === true ? true : DEFAULT_POWER_SAVER
    const nextLanguage = (json.language || 'en') as AppLanguage
    const nextFontSize = (json.fontSize || 'normal') as AppFontSize
    const customId = periodChoice?.custom_layout_id ?? json.custom_layout_id
    const storedCustomId = SHOW_CUSTOM_LAYOUT_UI && shownLayout === 'custom' && typeof customId === 'string' ? customId : null
    const nextLayout = (shownLayout === 'custom' ? 'default' : (shownLayout || 'default')) as LayoutKey
    const nextCellsForLayout = cellsArrayToMap(nextLayout, shownCells || [])

    const nextCellsByLayout = {
      ...makeEmptyCellsByLayout(),
      [nextLayout]: nextCellsForLayout,
    }

    layoutModuleMemoryRef.current = mergeCellsIntoSlotMemory(
      sanitizeLayoutModuleMemory(json.layout_module_memory),
      nextLayout,
      nextCellsForLayout
    )

    const rawModules =
      json.modules && typeof json.modules === 'object'
        ? (json.modules as Record<string, any>)
        : ({} as Record<string, any>)

    // Reusable modules were fetched in parallel with settings and layouts.
    const normalizedModules = normalizeModulesForSave(mergeReusableUserModules(rawModules, reusableModules))
    // A stored empty array is an explicit unpin-all, not a cache miss.
    const localPins = typeof window !== 'undefined'
      ? readPinnedModuleTabs(window.localStorage, ownerId, deviceId)
      : null
    const serverPins = Array.isArray(json.pinned_tabs) ? json.pinned_tabs : []
    const nextPinnedTabs = [...new Set((localPins ?? serverPins)
      .filter((m): m is ModuleKey => isModuleKey(m) && m !== 'date'))]

    // Commit layouts and settings in one React update after every fetch settles.
    // A failed custom-layout endpoint must not blank an already shown preview.
    if (customLayoutsFetched || !SHOW_CUSTOM_LAYOUT_UI) setCustomLayouts(fetchedCustomLayouts)
    setFrameTheme(nextFrameTheme)
    setPowerSaver(nextPowerSaver)
    setLanguage(nextLanguage)
    setFontSize(nextFontSize)
    setCellsByLayout(nextCellsByLayout)
    setLayoutKey(nextLayout)
    setDynamicLayout(nextDynamicLayout)
    setDynamicPeriod(nextDynamicPeriod)
    const storedAssignments = Object.fromEntries((shownCells || []).map(cell => [cell.slot, baseModuleKeyFromStored(cell.module)]))
    presetChoiceRef.current = storedCustomId === DEFAULT_PRESET_ID
      ? customPhysicalPayload(defaultPresetLayout(deviceId, ownerId ?? ''), storedAssignments)
      : null
    setActiveCustomLayoutId(storedCustomId)
    setCarouselItemId(storedCustomId || `built-in:${nextLayout}`)
    setCustomAssignments(previous => {
      // The preset has a common ID, but its assignments are per frame.
      const next = { ...previous }
      delete next[DEFAULT_PRESET_ID]
      if (storedCustomId) next[storedCustomId] = storedAssignments
      return next
    })
    latestModulesJsonRef.current = normalizedModules
    setModulesJson(normalizedModules)
    setPinnedModuleTabs(nextPinnedTabs)

    const loadedState = serializeComparableState({
      frameTheme: nextFrameTheme,
      powerSaver: nextPowerSaver,
      language: nextLanguage,
      fontSize: nextFontSize,
      layoutKey: nextLayout,
      cellsByLayout: nextCellsByLayout,
      modulesJson: normalizedModules,
      dynamicLayout: nextDynamicLayout,
    })
    savedStateRef.current = loadedState
    desiredStateRef.current = loadedState
    savedFrameStateRef.current = {
      frameTheme: nextFrameTheme,
      powerSaver: nextPowerSaver,
      language: nextLanguage,
      fontSize: nextFontSize,
      layoutKey: nextLayout,
      cellsByLayout: nextCellsByLayout,
    }

    setDirty(false)
    const renderAt = frames.find((frame) => frame.device_id === deviceId)?.last_render_at ?? null
    const settingsUpdatedAt = hasSavedSettings && data?.updated_at ? String(data.updated_at) : null
    rememberPendingFrameUpdate(settingsUpdatedAt, renderAt)
    // Restore status from backend timestamps after reload or frame switching.
    // No new frame polling or manual update request is created here.
    if (activeDeviceIdRef.current === deviceId) {
      setFrameSaveFeedback((current) => {
        // A recovered, acknowledged Instant revision must not be downgraded by
        // an older heartbeat that arrives while this settings lookup is in flight.
        if (settingsUpdatedAt && current?.deviceId === deviceId && current.savedAt === settingsUpdatedAt && current.phase === 'confirmed') {
          return current
        }
        return settingsUpdatedAt && isFrameUpdatePending(settingsUpdatedAt, renderAt)
          ? { deviceId, savedAt: settingsUpdatedAt, phase: 'waiting' }
          : null
      })
    }

    // Do not override a tab selected while settings were loading. Navigation
    // stays user-controlled even when a slow provider finishes after launch.
    const hasOnboardingDraft = typeof window !== 'undefined' && sessionStorage.getItem(`remind:onboarding:${deviceId}`) !== null
    setSetupDeviceId(!hasSavedSettings || hasOnboardingDraft ? deviceId : null)

    isLoadedRef.current = true
    setLoadedSettingsDeviceId(deviceId)
    setCachedPreviewDeviceId(null)
    setCachedPreviewSyncFailed(false)
    // Only cache the visual structure; never write modulesJson, private module
    // content, access tokens, or live status into local browser storage.
    if (ownerId && typeof window !== 'undefined') {
      const matchingCustom = storedCustomId
        ? storedCustomId === DEFAULT_PRESET_ID
          ? defaultPresetLayout(deviceId, ownerId)
          : fetchedCustomLayouts.find((item) => item.id === storedCustomId)
        : null
      writeLaunchPreview(window.localStorage, ownerId, deviceId, json, matchingCustom)
    }
    // Update battery/online/render acknowledgements after the first usable
    // frame screen; a slow or offline frame must not block the app launch.
    void loadDeviceStatus(deviceId)
  }

  // This is the only policy exception to manual Update: a newly paired frame
  // needs one committed configuration before it can render at all. Never call
  // this helper from post-setup editor handlers.
  async function commitInitialFrameSetup(deviceId: string, settingsJson: SettingsJson) {
    const { data, error } = await supabase.rpc('upsert_device_settings', {
      p_device_id: deviceId,
      p_settings: settingsJson,
    })
    if (error) throw error
    if (data !== true) throw new Error('Not allowed to initialize this frame.')
  }

  function applyCachedLaunchPreview(cached: NonNullable<ReturnType<typeof readLaunchPreview>>, ownerId: string) {
    const { preview } = cached
    const nextLayout = preview.layout === 'custom' ? 'default' : preview.layout
    const nextCells = cellsArrayToMap(nextLayout, preview.cells.map((cell) => ({
      slot: cell.slot,
      module: cell.module ?? '',
    })))
    setFrameTheme(preview.theme)
    setPowerSaver(preview.powerSaver)
    setLanguage(preview.language)
    setFontSize(preview.fontSize)
    setCellsByLayout({ ...makeEmptyCellsByLayout(), [nextLayout]: nextCells })
    setLayoutKey(nextLayout)
    const localPins = readPinnedModuleTabs(window.localStorage, ownerId, cached.deviceId)
    setPinnedModuleTabs((localPins ?? preview.pinned_tabs).filter((key): key is ModuleKey => isModuleKey(key) && key !== 'date'))
    const custom = preview.customLayout
    setCustomLayouts(custom && custom.id !== DEFAULT_PRESET_ID ? [custom] : [])
    presetChoiceRef.current = custom?.id === DEFAULT_PRESET_ID
      ? customPhysicalPayload(custom, Object.fromEntries(preview.cells.map(cell => [cell.slot, baseModuleKeyFromStored(cell.module ?? '')])))
      : null
    setActiveCustomLayoutId(custom?.id ?? null)
    setCarouselItemId(custom?.id ?? `built-in:${nextLayout}`)
    if (custom) {
      setCustomAssignments({ [custom.id]: Object.fromEntries(
        preview.cells.map((cell) => [cell.slot, baseModuleKeyFromStored(cell.module ?? '')])
      ) })
    }
    layoutModuleMemoryRef.current = mergeCellsIntoSlotMemory([], nextLayout, nextCells)
    setCachedPreviewDeviceId(cached.deviceId)
    setCachedPreviewSyncFailed(false)
    // Keep the splash while the membership query verifies this cached frame.
    // Otherwise we briefly expose a stale shell before knowing whose frame it is.
    performance.mark('remind:startup:preview-ready')
    performance.measure('remind:startup:preview', 'remind:startup:start', 'remind:startup:preview-ready')
  }

  useEffect(() => {
    let unsub: { unsubscribe: () => void } | null = null
    let cancelled = false
    performance.mark('remind:startup:start')

    ;(async () => {
      setAuthReady(false)
      setUserId(null)
      setFramesLoaded(false)
      setIsFirstFramePairingComplete(false)
      setBooting(true)
      setShowSplash(!disableLaunchSplash)
      setStartupLoadError(false)
      setShouldRenderApp(false)
      setCachedPreviewDeviceId(null)
      setCachedPreviewSyncFailed(false)
      isLoadedRef.current = false

      const { data: sessionData } = await supabase.auth.getSession()
      const session = sessionData.session

      if (!session) {
        setAuthReady(true)
        setUserId(null)
        setFramesLoaded(false)
        setFrames([])
        setActiveDeviceId(null)
        isLoadedRef.current = false
        // Keep the branded screen visible while Next navigates to sign-in.
        setBooting(true)
        setShowSplash(true)
        setShouldRenderApp(false)
        router.replace('/login')
        return
      }

      const onboardingDraftUser = sessionStorage.getItem('remind:onboarding-user')
      if (onboardingDraftUser && onboardingDraftUser !== session.user.id) {
        for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
          const key = sessionStorage.key(index)
          if (key?.startsWith('remind:onboarding:')) sessionStorage.removeItem(key)
        }
      }
      if (onboardingDraftUser && onboardingDraftUser !== session.user.id) {
        sessionStorage.removeItem('remind:teams-oauth-device')
        sessionStorage.removeItem('remind:teams-oauth-result')
        sessionStorage.removeItem('remind:microsoft-todo-oauth-device')
        sessionStorage.removeItem('remind:microsoft-todo-oauth-result')
      }
      sessionStorage.setItem('remind:onboarding-user', session.user.id)
      setAuthReady(true)
      setUserId(session.user.id)
      const cached = readLaunchPreview(window.localStorage, session.user.id)
      setShouldRenderApp(true)
      if (cached) {
        // Preview is visible immediately, but all controls are inert until
        // membership and the authoritative device settings are validated.
        applyCachedLaunchPreview(cached, session.user.id)
      } else {
        setShowSplash(!disableLaunchSplash)
        setBooting(!disableLaunchSplash)
      }

      const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (!nextSession) {
          cancelled = true
          clearLaunchPreview(window.localStorage, session.user.id)
          clearTabSnapshotsForUser(window.localStorage, session.user.id)
          window.localStorage.removeItem('activeDeviceId')
          setCachedPreviewDeviceId(null)
          setAuthReady(true)
          setUserId(null)
          setFramesLoaded(false)
          setFrames([])
          setActiveDeviceId(null)
          isLoadedRef.current = false
          setIsFirstFramePairingComplete(false)
          for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
            const key = sessionStorage.key(index)
            if (key?.startsWith('remind:onboarding:')) sessionStorage.removeItem(key)
          }
          sessionStorage.removeItem('remind:onboarding-user')
          sessionStorage.removeItem('remind:teams-oauth-device')
          sessionStorage.removeItem('remind:teams-oauth-result')
        sessionStorage.removeItem('remind:microsoft-todo-oauth-device')
        sessionStorage.removeItem('remind:microsoft-todo-oauth-result')
          setShouldRenderApp(false)
          setShowSplash(true)
          setBooting(true)
          router.replace('/login')
        } else if (nextSession.user.id !== session.user.id) {
          // Switching accounts should remount with the other account's cache.
          cancelled = true
          setShouldRenderApp(false)
          window.location.reload()
        }
      })
      unsub = data.subscription

      let list: MemberRow[] = []
      try {
        list = await fetchCurrentUserFrameMembership(session.user.id)
      } catch {
        if (!cached) {
          setFrames([])
          setActiveDeviceId(null)
          setStartupLoadError(true)
        }
        // A stored preview is useful offline, but it remains read-only.
        isLoadedRef.current = false
        setBooting(false)
        setCachedPreviewSyncFailed(true)
        setFramesLoaded(false)
        return
      }
      if (cancelled) return
      setFrames(list)
      setFramesLoaded(true)
      setIsFirstFramePairingComplete(list.length > 0)

      // Enrich only devices that still belong to the current account. Never
      // overwrite newer live status or newly paired/renamed frame information.
      void enrichFrameMetadata(list).then((enriched) => {
        if (cancelled) return
        const metadata = new Map(enriched.map((item) => [item.device_id, item]))
        setFrames((current) => current.map((frame) => {
          const info = metadata.get(frame.device_id)
          if (!info) return frame
          return {
            ...frame,
            display_name: frame.display_name ?? info.display_name,
            current_version: frame.current_version ?? info.current_version,
            battery_percent: frame.battery_percent ?? info.battery_percent,
            battery_voltage: frame.battery_voltage ?? info.battery_voltage,
            is_charging: frame.is_charging ?? info.is_charging,
            is_usb_present: frame.is_usb_present ?? info.is_usb_present,
            last_seen_at: frame.last_seen_at ?? info.last_seen_at,
            last_render_at: frame.last_render_at ?? info.last_render_at,
          }
        }))
      }).catch(() => { /* Status/name data must never block the app. */ })

      const saved = window.localStorage.getItem('activeDeviceId')
      const savedExists = saved && list.some((x) => x.device_id === saved)
      const cachedExists = cached && list.some((x) => x.device_id === cached.deviceId)
      const selected = savedExists ? saved! : (cachedExists ? cached.deviceId : (list[0]?.device_id ?? null))
      if (cached && cached.deviceId === selected) {
        // The cached layout is now tied to a frame this account can access.
        // Show it while settings refresh without a blank frame or large fade.
        setBooting(false)
      }
      if (cached && cached.deviceId !== selected) {
        // Never show a previously paired frame after access was revoked or
        // a different device is selected.
        setCachedPreviewDeviceId(null)
        setCachedPreviewSyncFailed(false)
        setCellsByLayout(makeEmptyCellsByLayout())
        setDynamicLayout(null)
        setDynamicPeriod('morning')
        setLayoutKey('default')
        presetChoiceRef.current = null
        setActiveCustomLayoutId(null)
        setCustomLayouts([])
        setPinnedModuleTabs([])
        setShowSplash(!disableLaunchSplash)
        setBooting(!disableLaunchSplash)
        clearLaunchPreview(window.localStorage, session.user.id)
      }

      restoreManualUpdateState(selected)
      activeDeviceIdRef.current = selected
      setActiveDeviceId(selected)
      // Membership has been verified. Reveal navigation instead of waiting
      // for device settings, custom layouts and reusable modules to finish.
      // Settings-dependent content remains read-only until verified.
      setBooting(false)
      setFrameStatusLoad(null)
      setLastPhysicalDisplayUpdatedAt(null)
      setPhysicalFrameSnapshot(null)
      physicalFrameSnapshotRef.current = null
      physicalFrameRenderAtRef.current = null

      if (selected) {
        await loadDeviceSettings(selected, session.user.id, list.map((item) => item.device_id))
      }

      if (!cancelled) {
        setBooting(false)
        performance.mark('remind:startup:ready')
        performance.measure('remind:startup:total', 'remind:startup:start', 'remind:startup:ready')
      }
    })()

    return () => {
      cancelled = true
      if (unsub) unsub.unsubscribe()
    }
    // Bootstrap must run once per route, not whenever these render-scoped
    // settings/hydration helpers are recreated by a state update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableLaunchSplash, router])

  async function selectDevice(id: string) {
    isLoadedRef.current = false
    setCachedPreviewDeviceId(null)
    setLoadedSettingsDeviceId(null)
    restoreManualUpdateState(id)
    activeDeviceIdRef.current = id
    setActiveDeviceId(id)
    setFrameStatusLoad(null)
    setLastPhysicalDisplayUpdatedAt(null)
    setPhysicalFrameSnapshot(null)
    physicalFrameSnapshotRef.current = null
    physicalFrameRenderAtRef.current = null
    if (typeof window !== 'undefined') localStorage.setItem('activeDeviceId', id)
    await loadDeviceSettings(id)
  }

  function handleFramesChanged(nextFrames: MemberRow[]) {
    setFrames(nextFrames)
    setFramesLoaded(true)
    if (nextFrames.length > 0) setIsFirstFramePairingComplete(true)
  }

  async function handleFirstFramePairingComplete(nextFrames: MemberRow[], preferredDeviceId?: string | null, isFreshFrame?: boolean) {
    if (nextFrames.length === 0) return

    handleFramesChanged(nextFrames)
    setIsFirstFramePairingComplete(true)

    const nextDeviceId = preferredDeviceId && nextFrames.some((frame) => frame.device_id === preferredDeviceId)
      ? preferredDeviceId
      : nextFrames[0].device_id

    await selectDevice(nextDeviceId)
    setSetupDeviceId(isFreshFrame ? nextDeviceId : null)
  }

  async function completeFrameSetup(selection: FrameSetupSelection) {
    if (!activeDeviceId) return

    let nextLayout: LayoutKey = layoutKey
    let nextCellsByLayout = cellsByLayout
    let nextModules = { ...modulesJson, ...selection.modules }
    let nextPinnedTabs: ModuleKey[] = []

    // Every first-time frame starts with a usable layout; customization happens later in the app.
    if (!hasChosenWeatherLocation(nextModules.weather?.[0])) {
      throw new Error(language === 'no' ? 'Velg et sted for værmeldingen før du fullfører.' : 'Choose a weather location before finishing setup.')
    }
    nextLayout = 'default'
    const preset = defaultPresetLayout(activeDeviceId, userId ?? '')
    const presetCells: Record<number, ModuleKey | null> = { ...DEFAULT_PRESET_ASSIGNMENTS }
    const presetPayload = customPhysicalPayload(preset, presetCells)
    if (!presetPayload) throw new Error('Default layout is not supported.')
    nextCellsByLayout = { ...makeEmptyCellsByLayout(), default: cellsArrayToMap('default', presetPayload.cells) }
    const savedNews = nextModules.news && typeof nextModules.news === 'object' && !Array.isArray(nextModules.news) ? nextModules.news : {}
    nextModules.news = { ...savedNews, feed: 'top' }

    nextModules = normalizeModulesForSave(nextModules)
    const nextLayoutModuleMemory = Object.values(presetCells)
    const settingsJson: SettingsJson = {
      theme: frameTheme,
      powerSaver: DEFAULT_POWER_SAVER,
      language,
      fontSize,
      ...presetPayload,
      modules: nextModules,
      pinned_tabs: nextPinnedTabs,
      layout_module_memory: nextLayoutModuleMemory,
    }

    const starterReminders = norwegianStarterReminders(language)
    const starterCountdowns = norwegianStarterCountdowns(language)
    const { data: completed, error: completionError } = await supabase.rpc('complete_initial_device_onboarding', {
      p_device_id: activeDeviceId,
      p_settings: settingsJson,
      p_starter_reminders: starterReminders.map(item => ({ key: item.key, title: item.title, due_date: item.dueDate, repeat_type: item.repeatType })),
      p_starter_countdowns: starterCountdowns.map(item => ({ key: item.key, title: item.title, target_date: item.targetDate })),
    })
    if (completionError) throw completionError
    if (completed !== true) throw new Error('Could not complete frame setup.')

    // Reuse the server's settings timestamp so the first frame render can be
    // distinguished from a successful save, even if the phone clock differs.
    // This read is optional: an unsuccessful status lookup must not trap a
    // correctly completed onboarding flow.
    const { data: initialSavedSettings } = await supabase
      .from('device_settings')
      .select('updated_at')
      .eq('device_id', activeDeviceId)
      .maybeSingle()
    const initialSettingsSavedAt = initialSavedSettings?.updated_at
      ? String(initialSavedSettings.updated_at)
      : new Date().toISOString()

    // Completion owns the same durable revision path as the normal Update
    // action. If requesting it fails, keep onboarding open so a retry can issue
    // the revision without duplicating the transactionally seeded content.
    await requestDeviceUpdate(supabase, activeDeviceId, crypto.randomUUID())

    // First-time setup uses the same persistent saved -> displayed feedback
    // as later edits. Never claim the e-paper has updated just because the
    // settings transaction and revision request succeeded.
    pendingFrameConfigUpdatedAtRef.current = initialSettingsSavedAt
    setFrameSaveFeedback({ deviceId: activeDeviceId, savedAt: initialSettingsSavedAt, phase: 'waiting' })

    layoutModuleMemoryRef.current = nextLayoutModuleMemory
    presetChoiceRef.current = presetPayload
    setActiveCustomLayoutId(DEFAULT_PRESET_ID)
    setCarouselItemId(DEFAULT_PRESET_ID)
    setCustomAssignments(previous => ({ ...previous, [DEFAULT_PRESET_ID]: presetCells }))
    setLayoutKey(nextLayout)
    setCellsByLayout(nextCellsByLayout)
    setModulesJson(nextModules)
    setPinnedModuleTabs(nextPinnedTabs)
    setPowerSaver(DEFAULT_POWER_SAVER)
    setDynamicLayout(null)
    savedStateRef.current = serializeComparableState({ frameTheme, powerSaver: DEFAULT_POWER_SAVER, language, fontSize, layoutKey: nextLayout, cellsByLayout: nextCellsByLayout, modulesJson: nextModules, dynamicLayout: null })
    desiredStateRef.current = savedStateRef.current
    setDirty(false)
    sessionStorage.removeItem(`remind:onboarding:${activeDeviceId}`)
    setSetupDeviceId(null)
    setActiveTab('frame')
    if (userId) writeLaunchPreview(window.localStorage, userId, activeDeviceId, settingsJson, preset)
    await refreshPhysicalFrameState(activeDeviceId, { forceSnapshot: true })
  }

  async function customLayoutRequest(path:string, init?:RequestInit) {
    const session=await supabase.auth.getSession(),token=session.data.session?.access_token
    const response=await fetch(path,{...init,headers:{'content-type':'application/json',Authorization:`Bearer ${token}`,...init?.headers}})
    const json=await response.json().catch(()=>({}));if(!response.ok)throw new Error(json.error||'Unable to update layout.');return json
  }
  function beginCreateLayout(){setLayoutDraftName(nextCustomLayoutName(customLayouts));setLayoutDraftCells(initialEditorCells());setLayoutDraftError('');setLayoutDraftUnsupported([]);setLayoutFlow({mode:'create'})}
  function beginEditLayout(layout:CustomLayout){if(layout.id===DEFAULT_PRESET_ID)return;setLayoutDraftName(layout.name);setLayoutDraftCells(editorCells(layout.cells));setLayoutDraftError('');setLayoutDraftUnsupported([]);setLayoutFlow({mode:'edit',layout})}
  function cancelLayoutEditor(){setLayoutFlow(null);setLayoutDraftError('');setLayoutDraftUnsupported([])}
  async function submitLayoutDraft(){
    const name=normalizeLayoutName(layoutDraftName),cells=withSlots(layoutDraftCells)
    if(!name){setLayoutDraftError('Enter a name for this layout.');return}
    const validation=validateCustomGeometry(cells)
    if(!validation.valid){setLayoutDraftUnsupported(validation.unsupportedSlots);setLayoutDraftError('The layout must cover the whole frame without overlapping.');return}
    setLayoutDraftName(name);setLayoutDraftError('');setLayoutDraftUnsupported([]);setLayoutDraftSaving(true)
    try{await saveCustomLayout(name,cells)}catch(error){setLayoutDraftError(error instanceof Error?error.message:'Unable to save layout.')}finally{setLayoutDraftSaving(false)}
  }
  async function saveCustomLayout(name:string,cells:CustomLayoutCell[]) {
    let nextDynamic = dynamicLayout
    if(layoutFlow?.mode==='edit'){
      const json=await customLayoutRequest(`/api/custom-layouts/${layoutFlow.layout.id}`,{method:'PATCH',body:JSON.stringify({name,cells})})
      const currentAssignments = remapAssignmentsAfterGeometryEdit(
        layoutFlow.layout.cells, cells, customAssignments[json.layout.id] || {},
      )
      setCustomLayouts(items=>items.map(item=>item.id===json.layout.id?json.layout:item))
      setCarouselItemId(json.layout.id)
      presetChoiceRef.current = null
      setActiveCustomLayoutId(json.layout.id)
      setActiveTab('frame')
      setCustomAssignments(items=>({...items,[json.layout.id]:currentAssignments}))
      if (dynamicLayout) {
        const periods = { ...dynamicLayout.periods }
        for (const period of ['morning','afternoon','evening','night'] as const) {
          const current = periods[period]
          if (current.layout !== 'custom' || current.custom_layout_id !== json.layout.id) continue
          const existing = Object.fromEntries(current.cells.map(cell=>[cell.slot,baseModuleKeyFromStored(cell.module)]))
          const assignments = remapAssignmentsAfterGeometryEdit(layoutFlow.layout.cells,cells,existing)
          const updated = customPhysicalPayload(json.layout,assignments)
          if (updated) periods[period] = updated
        }
        nextDynamic = { ...dynamicLayout, periods }
        setDynamicLayout(nextDynamic)
      }
    }else{
      if(!activeDeviceId)throw new Error('Select a frame before creating a layout.')
      const json=await customLayoutRequest('/api/custom-layouts',{method:'POST',body:JSON.stringify({deviceId:activeDeviceId,name,cells})})
      const assignments = Object.fromEntries(cells.map(cell=>[cell.slot,null]))
      setCustomLayouts(items=>[...items,json.layout])
      presetChoiceRef.current = null
      setActiveCustomLayoutId(json.layout.id)
      setCarouselItemId(json.layout.id)
      setCustomAssignments(items=>({...items,[json.layout.id]:assignments}))
      if (dynamicLayout?.enabled) {
        const payload = customPhysicalPayload(json.layout, assignments)
        if (payload) {
          nextDynamic = { ...dynamicLayout, periods: { ...dynamicLayout.periods, [dynamicPeriod]: payload } }
          setDynamicLayout(nextDynamic)
        }
      }
    }
    markDirty({ dynamicLayout: nextDynamic })
    setLayoutFlow(null)
  }

  async function deleteCustom(layout:CustomLayout) {
    if (!window.confirm(`Delete “${layout.name}”?`)) return
    await customLayoutRequest(`/api/custom-layouts/${layout.id}`, { method: 'DELETE' })
    setCustomLayouts(items=>items.filter(item=>item.id!==layout.id))
    const fallback = { layout: 'default' as const, cells: cellsMapToArray(emptyCellsFor('default')) }
    const nextDynamic = dynamicLayout ? {
      ...dynamicLayout,
      periods: Object.fromEntries((['morning','afternoon','evening','night'] as const).map(period => [
        period,
        dynamicLayout.periods[period].custom_layout_id === layout.id ? fallback : dynamicLayout.periods[period],
      ])) as DynamicConfig['periods'],
    } : null
    if (dynamicLayout) setDynamicLayout(nextDynamic)
    if (activeCustomLayoutId === layout.id) {
      const nextCells = { ...cellsByLayout, default: emptyCellsFor('default') }
      presetChoiceRef.current = null
      setActiveCustomLayoutId(null)
      setLayoutKey('default')
      setCellsByLayout(nextCells)
      setCarouselItemId('built-in:default')
      markDirty({ layoutKey: 'default', cellsByLayout: nextCells, dynamicLayout: nextDynamic })
    } else {
      markDirty({ dynamicLayout: nextDynamic })
    }
    setLayoutFlow(null)
  }

  // Each period stores a complete layout snapshot. Switching the slider only
  // switches the editor, never requests a physical refresh on its own.
  function currentDynamicChoice(): DynamicChoice {
    if (SHOW_CUSTOM_LAYOUT_UI && activeCustomLayoutId) {
      const custom = customLayouts.find(item => item.id === activeCustomLayoutId)
      const payload = custom && customPhysicalPayload(custom, customAssignments[activeCustomLayoutId] || {})
      if (payload) return payload
    }
    return { layout: layoutKey, cells: cellsMapToArray(cellsByLayout[layoutKey] || emptyCellsFor(layoutKey)) }
  }

  function withUpdatedDynamicChoice(choice: DynamicChoice): DynamicConfig | null {
    if (!dynamicLayout?.enabled) return dynamicLayout
    const next = { ...dynamicLayout, periods: { ...dynamicLayout.periods, [dynamicPeriod]: choice } }
    setDynamicLayout(next)
    return next
  }

  function selectDynamicPeriod(period: DynamicPeriod, requestedConfig?: DynamicConfig) {
    const config = requestedConfig ?? dynamicLayout
    if (!config?.enabled || (period === dynamicPeriod && !requestedConfig)) return
    const choice = config.periods[period]
    setDynamicPeriod(period)
    if (choice.layout === 'custom' && choice.custom_layout_id) {
      const custom = customLayouts.find(item => item.id === choice.custom_layout_id)
      if (custom) {
        presetChoiceRef.current = custom.id === DEFAULT_PRESET_ID ? choice : null
        setActiveCustomLayoutId(custom.id)
        setCarouselItemId(custom.id)
        setCustomAssignments(current => ({
          ...current,
          [custom.id]: Object.fromEntries(choice.cells.map(cell => [cell.slot, baseModuleKeyFromStored(cell.module)])),
        }))
        return
      }
    }
    const key = isLayoutKey(choice.layout) ? choice.layout : 'default'
    const map = cellsArrayToMap(key, choice.cells)
    presetChoiceRef.current = null
    setActiveCustomLayoutId(null)
    setLayoutKey(key)
    setCellsByLayout(current => ({ ...current, [key]: map }))
    setCarouselItemId(`built-in:${key}`)
    layoutModuleMemoryRef.current = mergeCellsIntoSlotMemory([], key, map)
  }

  function toggleDynamicLayout() {
    if (!activeDeviceId) return
    const next = dynamicLayout
      ? { ...dynamicLayout, enabled: !dynamicLayout.enabled }
      : (() => {
          const choice = currentDynamicChoice()
          return {
            enabled: true,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            periods: { morning: choice, afternoon: choice, evening: choice, night: choice },
          }
        })()
    setDynamicLayout(next)
    if (next.enabled) {
      // Re-enabling restores the appropriate saved period instead of showing an
      // unrelated static layout until the slider is touched.
      selectDynamicPeriod(dynamicPeriodAt(Date.now(), next.timezone), next)
    }
    markDirty({ dynamicLayout: next })
  }

  function selectCarouselItem(id:string) {
    setCarouselItemId(id)
    if (id === 'add-layout') return
    const custom = customLayouts.find(item => item.id === id)
    trackProductEvent({ event: 'layout_selected', surface: 'frame', metadata: { layoutType: custom ? 'custom' : 'built_in' } })
    if (custom) {
      const assignments = customAssignments[id] || (id === DEFAULT_PRESET_ID
        ? { ...DEFAULT_PRESET_ASSIGNMENTS }
        : Object.fromEntries(custom.cells.map(cell => [cell.slot, layoutModuleMemoryRef.current[cell.slot] ?? null])))
      setActiveCustomLayoutId(id)
      setCustomAssignments(items => ({ ...items, [id]: assignments }))
      setActiveTab('frame')
      const payload = customPhysicalPayload(custom, assignments)
      presetChoiceRef.current = id === DEFAULT_PRESET_ID ? payload : null
      if (id === DEFAULT_PRESET_ID) layoutModuleMemoryRef.current = Object.values(assignments)
      const nextDynamic = payload ? withUpdatedDynamicChoice(payload) : dynamicLayout
      markDirty({ dynamicLayout: nextDynamic })
      return
    }
    const key = id.replace('built-in:', '') as LayoutKey
    const projected = projectSlotMemoryIntoLayout(layoutModuleMemoryRef.current, key)
    const nextCells = { ...cellsByLayout, [key]: projected }
    presetChoiceRef.current = null
    setActiveCustomLayoutId(null)
    setLayoutKey(key)
    setCellsByLayout(nextCells)
    setActiveTab('frame')
    const nextDynamic = withUpdatedDynamicChoice({ layout: key, cells: cellsMapToArray(projected) })
    markDirty({ layoutKey: key, cellsByLayout: nextCells, dynamicLayout: nextDynamic })
  }
  function moveCarousel(delta:number){const items=orderedLayoutItems(customLayouts).filter(item=>SHOW_CUSTOM_LAYOUT_UI||item.type==='built-in'),idx=Math.max(0,items.findIndex(item=>item.id===carouselItemId)),next=(idx+delta+items.length)%items.length,target=items[next].id;if(target==='add-layout'){setCarouselItemId(target);return}selectCarouselItem(target)}

  function prevLayout() {
    moveCarousel(-1)
  }

  function nextLayout() {
    moveCarousel(1)
  }

  function openPicker(slot: number) {
    stickySettingsRef.current = false
    setPickerSlot(slot)
    setPickerOpen(true)
  }

  const reminderSourceAssignments = activeCustomLayoutId ? (customAssignments[activeCustomLayoutId] || {}) : (cellsByLayout[layoutKey] || {})
  const reminderSourceCells = Object.entries(reminderSourceAssignments)
    .filter(([, module]) => module === 'reminders')
    .map(([slot]) => Number(slot))
    .sort((a, b) => a - b)

  function reminderSourceKeyForSlot(slot: number) {
    return reminderCellSourceKey(layoutKey, activeCustomLayoutId, dynamicLayout?.enabled ? dynamicPeriod : null, slot)
  }

  function saveReminderCellSources(slot: number, selection: ReminderCellSource[] | null) {
    const key = reminderSourceKeyForSlot(slot)
    const nextModules = writeReminderCellSources(latestModulesJsonRef.current, key, selection)
    latestModulesJsonRef.current = nextModules
    setModulesJson(nextModules)
    markDirty({ modulesJson: nextModules })
  }

  function chooseModule(module: ModuleKey) {
    if (pickerSlot == null) return

    if(activeCustomLayoutId){
      const nextAssignments = {...(customAssignments[activeCustomLayoutId]||{}),[pickerSlot]:module}
      setCustomAssignments(items=>({...items,[activeCustomLayoutId]:nextAssignments}))
      const custom = customLayouts.find(item=>item.id===activeCustomLayoutId)
      const payload = custom && customPhysicalPayload(custom,nextAssignments)
      if (activeCustomLayoutId === DEFAULT_PRESET_ID) {
        presetChoiceRef.current = payload ?? null
        layoutModuleMemoryRef.current = Object.values(nextAssignments)
      }
      const nextDynamic = payload ? withUpdatedDynamicChoice(payload) : dynamicLayout
      setPickerOpen(false);setPickerSlot(null);markDirty({dynamicLayout:nextDynamic});return
    }

    layoutModuleMemoryRef.current = replaceMemoryAtSlotIndex(
      layoutModuleMemoryRef.current,
      layoutKey,
      pickerSlot,
      module
    )

    const nextCellsForLayout = projectSlotMemoryIntoLayout(layoutModuleMemoryRef.current, layoutKey)

    const nextCellsByLayout = {
      ...cellsByLayout,
      [layoutKey]: nextCellsForLayout,
    }

    setCellsByLayout(nextCellsByLayout)
    setPickerOpen(false)
    setPickerSlot(null)
    const nextDynamic = withUpdatedDynamicChoice({ layout: layoutKey, cells: cellsMapToArray(nextCellsForLayout) })
    markDirty({ cellsByLayout: nextCellsByLayout, dynamicLayout: nextDynamic })
  }

  function clearCell() {
    if (pickerSlot == null) return

    if(activeCustomLayoutId){
      const nextAssignments = {...(customAssignments[activeCustomLayoutId]||{}),[pickerSlot]:null}
      setCustomAssignments(items=>({...items,[activeCustomLayoutId]:nextAssignments}))
      const custom = customLayouts.find(item=>item.id===activeCustomLayoutId)
      const payload = custom && customPhysicalPayload(custom,nextAssignments)
      if (activeCustomLayoutId === DEFAULT_PRESET_ID) {
        presetChoiceRef.current = payload ?? null
        layoutModuleMemoryRef.current = Object.values(nextAssignments)
      }
      const nextDynamic = payload ? withUpdatedDynamicChoice(payload) : dynamicLayout
      setPickerOpen(false);setPickerSlot(null);markDirty({dynamicLayout:nextDynamic});return
    }

    layoutModuleMemoryRef.current = replaceMemoryAtSlotIndex(
      layoutModuleMemoryRef.current,
      layoutKey,
      pickerSlot,
      null
    )

    const nextCellsForLayout = projectSlotMemoryIntoLayout(layoutModuleMemoryRef.current, layoutKey)

    const nextCellsByLayout = {
      ...cellsByLayout,
      [layoutKey]: nextCellsForLayout,
    }

    setCellsByLayout(nextCellsByLayout)
    setPickerOpen(false)
    setPickerSlot(null)
    const nextDynamic = withUpdatedDynamicChoice({ layout: layoutKey, cells: cellsMapToArray(nextCellsForLayout) })
    markDirty({ cellsByLayout: nextCellsByLayout, dynamicLayout: nextDynamic })
  }

  async function performSettingsSave(deviceId: string, overrides: { powerSaver?: boolean; modulesJson?: Record<string, unknown> } = {}): Promise<boolean> {
    // A queued save from another frame must not write into the newly selected frame.
    if (activeDeviceIdRef.current !== deviceId) return false
    try {
      setPersisting(true)

      // Snapshot every value used to build the physical draft before awaiting.
      const draftTheme = frameTheme
      const draftPowerSaver = overrides.powerSaver ?? powerSaver
      const draftLanguage = language
      const draftFontSize = fontSize
      const draftLayoutKey = layoutKey
      const draftCellsByLayout = cellsByLayout
      const draftModules = normalizeModulesForSave(overrides.modulesJson ?? latestModulesJsonRef.current)
      const draftPinnedTabs = pinnedModuleTabsRef.current
      const draftDynamicLayout = dynamicLayout
      const draftPresetChoice = presetChoiceRef.current
      const currentCells = draftCellsByLayout[draftLayoutKey] || emptyCellsFor(draftLayoutKey)
      const nextLayoutModuleMemory = activeCustomLayoutId === DEFAULT_PRESET_ID
        ? Object.values(customAssignments[DEFAULT_PRESET_ID] || {})
        : mergeCellsIntoSlotMemory(layoutModuleMemoryRef.current, draftLayoutKey, currentCells)
      const persistedSignature = serializeComparableState({
        frameTheme: draftTheme,
        powerSaver: draftPowerSaver,
        language: draftLanguage,
        fontSize: draftFontSize,
        layoutKey: draftLayoutKey,
        cellsByLayout: draftCellsByLayout,
        modulesJson: draftModules,
        dynamicLayout: draftDynamicLayout,
        presetChoice: draftPresetChoice,
      })

      let settingsJson: SettingsJson = {
        theme: draftTheme,
        powerSaver: draftPowerSaver,
        language: draftLanguage,
        fontSize: draftFontSize,
        layout: draftLayoutKey,
        cells: cellsMapToArray(currentCells),
        modules: draftModules,
        pinned_tabs: draftPinnedTabs,
        layout_module_memory: nextLayoutModuleMemory,
        ...(draftDynamicLayout ? { dynamic_layout: draftDynamicLayout } : {}),
      }
      if (SHOW_CUSTOM_LAYOUT_UI && activeCustomLayoutId) {
        const custom = customLayouts.find((item) => item.id === activeCustomLayoutId)
        const payload = custom && customPhysicalPayload(custom, customAssignments[activeCustomLayoutId] || {})
        if (!payload) throw new Error('This layout isn’t supported on the frame yet.')
        settingsJson = { ...settingsJson, ...payload }
      }

      const session = await supabase.auth.getSession()
      const accessToken = session.data.session?.access_token
      if (!accessToken) throw new Error(draftLanguage === 'no' ? 'Økten er utløpt. Logg inn igjen.' : 'Your session expired. Please sign in again.')
      const savedResult = await saveFrameSettings({ deviceId, settingsJson: { ...settingsJson, theme: draftTheme }, accessToken })
      if (typeof savedResult.updated_at !== 'string' || !Number.isFinite(Date.parse(savedResult.updated_at))) {
        throw new Error('Could not confirm when the frame settings were saved.')
      }
      if (activeDeviceIdRef.current !== deviceId) return false

      // If the server restored locations from a stale partial draft, immediately
      // hydrate the protected values locally too. Do not clobber a newer user edit
      // that happened while this save was in flight.
      const protectedLocationKeys = savedResult.protected_module_locations ?? []
      const confirmedModules = modulesRecordFromUnknown(savedResult.saved_settings_json?.modules)
      const restoredModules = { ...draftModules }
      for (const key of protectedLocationKeys) {
        if (key === 'weather' || key === 'surf' || key === 'surf_forecast') {
          restoredModules[key] = confirmedModules[key]
        }
      }
      const committedModules = protectedLocationKeys.length ? normalizeModulesForSave(restoredModules) : draftModules
      const committedSignature = protectedLocationKeys.length
        ? serializeComparableState({
          frameTheme: draftTheme, powerSaver: draftPowerSaver, language: draftLanguage,
          fontSize: draftFontSize, layoutKey: draftLayoutKey, cellsByLayout: draftCellsByLayout,
          modulesJson: committedModules, dynamicLayout: draftDynamicLayout, presetChoice: draftPresetChoice,
        })
        : persistedSignature
      const nextCellsByLayout = { ...makeEmptyCellsByLayout(), [draftLayoutKey]: { ...currentCells } }
      const reconciliation = reconcilePersistedDesiredState(desiredStateRef.current, persistedSignature)
      if (reconciliation.applyPersistedValues) {
        layoutModuleMemoryRef.current = nextLayoutModuleMemory
        setCellsByLayout(nextCellsByLayout)
        latestModulesJsonRef.current = committedModules
        setModulesJson(committedModules)
        desiredStateRef.current = committedSignature
      }
      savedStateRef.current = committedSignature
      if (userId && typeof window !== 'undefined') {
        // Save the currently effective daypart, not whichever daypart the
        // user happened to be editing. Avoid a misleading launch preview.
        const effectivePreviewSettings = resolveDynamicFrameSettings(settingsJson).settings
        const matchingCustom = effectivePreviewSettings.layout === 'custom'
          ? customLayouts.find((item) => item.id === effectivePreviewSettings.custom_layout_id)
          : null
        writeLaunchPreview(window.localStorage, userId, deviceId, effectivePreviewSettings, matchingCustom)
      }
      savedFrameStateRef.current = {
        frameTheme: draftTheme,
        powerSaver: draftPowerSaver,
        language: draftLanguage,
        fontSize: draftFontSize,
        layoutKey: draftLayoutKey,
        cellsByLayout: nextCellsByLayout,
      }
      setDirty(reconciliation.dirty)
      const savedAt = savedResult.updated_at
      pendingFrameConfigUpdatedAtRef.current = savedAt
      setFrameSaveFeedback({ deviceId, savedAt, phase: 'waiting' })
      return true
    } catch (error) {
      setDirty(true)
      setFrameUpdateError(error instanceof Error ? error.message : String(error))
      return false
    } finally {
      setPersisting(false)
    }
  }

  // Serialize all settings writes so the last choice wins even on slow connections.
  // Callers decide whether a confirmed save requires a physical redraw.
  function enqueueSettingsSave(deviceId: string, overrides: { powerSaver?: boolean; modulesJson?: Record<string, unknown> } = {}): Promise<boolean> {
    return enqueueSerializedSettingsSave(settingsSaveQueueRef, () => performSettingsSave(deviceId, overrides))
  }

  function onModuleLocationChanged(key: 'surf' | 'surf_forecast' | 'weather', value: unknown) {
    setFrameUpdateError('')
    const nextModules = normalizeModulesForSave({ ...latestModulesJsonRef.current, [key]: value })
    latestModulesJsonRef.current = nextModules
    setModulesJson(nextModules)
    markDirty({ modulesJson: nextModules })
    const deviceId = activeDeviceId
    if (deviceId && loadedSettingsDeviceId === deviceId) {
      void enqueueSettingsSave(deviceId, { modulesJson: nextModules })
    }
  }

  async function handlePowerSaverChange(next: boolean) {
    const deviceId = activeDeviceId
    if (!deviceId || powerSaverSaving || next === powerSaver) return

    const previous = powerSaver
    setFrameUpdateError('')
    setPowerSaver(next)
    markDirty({ powerSaver: next })
    setPowerSaverSaving(true)

    const saved = await enqueueSettingsSave(deviceId, { powerSaver: next })
    if (!saved || activeDeviceIdRef.current !== deviceId) {
      if (activeDeviceIdRef.current === deviceId) {
        setPowerSaver(previous)
        markDirty({ powerSaver: previous })
      }
      setPowerSaverSaving(false)
      return
    }

    try {
      // Turning Power Save ON happens while the frame is still in Normal mode,
      // so one explicit revision lets the connected frame adopt deep sleep now.
      // Turning it OFF while sleeping needs no polling request: frame-config is
      // already checked on the next planned wake and Normal mode resumes there.
      if (!previous && next) {
        await requestDeviceUpdate(supabase, deviceId, crypto.randomUUID())
      }
    } catch {
      setFrameUpdateError(language === 'no'
        ? 'Strømsparing er lagret. Framet tar endringen ved neste planlagte oppvåkning.'
        : 'Power Save is saved. The frame will pick it up at its next scheduled wake.')
    } finally {
      setPowerSaverSaving(false)
    }
  }

  function handleExplicitUpdate() {
    const deviceId = activeDeviceId
    if (!deviceId) return

    const existing = manualUpdateCompletionRef.current
    if (existing?.deviceId === deviceId) {
      // The enabled button genuinely joins the durable operation already
      // watching the newest desired revision; it never queues another render.
      setExplicitUpdateStatus('waiting_for_display')
      void existing.promise
      return
    }

    const promise = runExplicitUpdate(deviceId)
    manualUpdateCompletionRef.current = { deviceId, promise }
    void promise.finally(() => {
      if (manualUpdateCompletionRef.current?.promise === promise) {
        manualUpdateCompletionRef.current = null
      }
    })
  }

  async function runExplicitUpdate(deviceId: string) {
    if (SHOW_CUSTOM_LAYOUT_UI && activeCustomLayoutId) {
      const custom = customLayouts.find((item) => item.id === activeCustomLayoutId)
      const assigned = custom && geometryWithAssignments(custom.cells, customAssignments[activeCustomLayoutId] || {})
      if (assigned && !supportsPhysicalCustomLayout(assigned).valid) {
        setFrameUpdateError('This layout isn’t supported on the frame yet.')
        return
      }
    }

    setFrameUpdateError('')
    updateActionInFlightRef.current = true
    trackProductEvent({ event: 'frame_update_requested', surface: 'frame' })
    const operationId = ++updateOperationIdRef.current
    setExplicitUpdateStatus('saving')

    const saved = await enqueueSettingsSave(deviceId)
    const savedAtForRevision = pendingFrameConfigUpdatedAtRef.current
    if (!saved || activeDeviceIdRef.current !== deviceId || updateOperationIdRef.current !== operationId) {
      if (activeDeviceIdRef.current === deviceId && updateOperationIdRef.current === operationId) setExplicitUpdateStatus('idle')
      updateActionInFlightRef.current = false
      return
    }

    if (powerSaver) {
      // Settings were saved; leave a persistent informational status visible
      // until the next physical render, without waking a sleeping frame.
      setExplicitUpdateStatus('idle')
      updateActionInFlightRef.current = false
      return
    }

    setExplicitUpdateStatus('requesting')
    const requestId = crypto.randomUUID()
    let requestedRevision: number
    try {
      requestedRevision = await requestDeviceUpdate(supabase, deviceId, requestId)
    } catch {
      setDirty(true)
      setExplicitUpdateStatus('idle')
      setFrameUpdateError(language === 'no'
        ? 'Innstillingene ble lagret, men oppdateringen kunne ikke startes.'
        : 'Settings were saved, but the update could not be started.')
      updateActionInFlightRef.current = false
      return
    }

    const requestedAt = Date.now()
    const persistedUpdate: PersistedManualUpdate = {
      phase: 'waiting_for_display',
      requestId,
      requestedRevision,
      requestedAt,
      deadline: requestedAt + DEVICE_UPDATE_TIMEOUT_MS,
      ...(savedAtForRevision ? { savedAt: savedAtForRevision } : {}),
    }
    writeManualUpdate(window.localStorage, deviceId, persistedUpdate)
    setExplicitUpdateStatus('waiting_for_display')

    try {
      if (activeDeviceIdRef.current !== deviceId || updateOperationIdRef.current !== operationId) return

      updateOperationRef.current = { id: operationId, deviceId, requestedRevision }

      while (Date.now() < persistedUpdate.deadline) {
        const operation = updateOperationRef.current
        if (!operation || operation.id !== operationId || activeDeviceIdRef.current !== deviceId) return
        try {
          const updateStatus = await getDeviceUpdateStatus(supabase, deviceId)
          if (revisionHasBeenDisplayed(updateStatus.displayedRevision, operation.requestedRevision)) {
            clearManualUpdate(window.localStorage, deviceId)
            updateOperationRef.current = null
            confirmFrameSaveOnRevision(deviceId, savedAtForRevision)
            setExplicitUpdateStatus('idle')
            // The revision ACK establishes completion; physical status alone
            // owns the visible freshness timestamp.
            await refreshPhysicalFrameState(deviceId, { forceSnapshot: true })
            return
          }
        } catch {
          // Keep polling the exact revision through transient network failures.
        }
        await new Promise((resolve) => window.setTimeout(resolve, DEVICE_UPDATE_POLL_MS))
      }

      clearManualUpdate(window.localStorage, deviceId)
      updateOperationRef.current = null
      setExplicitUpdateStatus('idle')
      setFrameUpdateError(language === 'no'
        ? 'Rammen har ikke bekreftet oppdateringen ennå.'
        : "Frame hasn’t confirmed the update yet.")
    } catch {
      if (activeDeviceIdRef.current === deviceId && updateOperationIdRef.current === operationId) {
        clearManualUpdate(window.localStorage, deviceId)
        setExplicitUpdateStatus('idle')
        setFrameUpdateError(language === 'no'
          ? 'Innstillingene ble lagret, men oppdateringen kunne ikke startes.'
          : 'Settings were saved, but the update could not be started.')
      }
    } finally {
      if (updateOperationIdRef.current === operationId) updateActionInFlightRef.current = false
    }
  }


  async function logout() {
    try {
      await unregisterCurrentPushSubscription()
    } catch (error) {
      console.warn('[notifications:logout-cleanup-failed]', { message: errorMessage(error) })
    }
    await supabase.auth.signOut()
    if (userId) {
      clearLaunchPreview(window.localStorage, userId)
      clearTabSnapshotsForUser(window.localStorage, userId)
      clearConnectStatusCacheForUser(window.localStorage, userId)
    }
    router.replace('/login')
  }

  const appBg = 'var(--app-bg)'
  const appText = 'text-[color:var(--fg)]'


async function handleSelectTab(k: TabKey, moduleFilter: ModuleKey | null = null) {
  setConnectModuleFilter(k === 'connect' ? moduleFilter : null)
  preferInstantScrollRef.current = false
  stickySettingsRef.current = k === 'settings'
  if (k !== 'settings') { setSettingsSubpage(null); setAppThemePickerOpen(false) }

  // Re-read device-scoped state in the navigation event, before React is
  // allowed to mount the Frame subtree and consider scheduled presentation.
  if (k === 'frame') restoreManualUpdateState(activeDeviceId)
  trackProductEvent({ event: 'tab_opened', surface: k, metadata: { tab: k } })
  if (k === 'surf') trackProductEvent({ event: 'surf_opened', surface: 'surf' })
  if (k === 'assistant') trackProductEvent({ event: 'assistant_opened', surface: 'assistant' })
  setActiveTab(k)
}

  const saveAssistantPreferences = useCallback((values: { show?: boolean; tips?: boolean; shown?: number[] }) => {
    if (values.show !== undefined) setShowFrameAssistant(values.show)
    if (values.tips !== undefined) setProactiveAssistantTips(values.tips)
    if (values.shown !== undefined) setAssistantTipsShown(values.shown)
    if (!userId) return
    void supabase.from('user_app_preferences').upsert({ user_id: userId, app_theme: appTheme, ...(values.show !== undefined ? { show_ai_assistant: values.show } : {}), ...(values.tips !== undefined ? { proactive_assistant_tips: values.tips } : {}), ...(values.shown !== undefined ? { assistant_tips_shown: values.shown } : {}) }, { onConflict: 'user_id' })
  }, [appTheme, userId])

  const markAssistantTipShown = useCallback(async (index: number) => {
    setAssistantTipPresentedThisSession(true)
    setAssistantTipsShown((current) => current.includes(index) ? current : [...current, index])
    if (!userId) return
    const { error } = await supabase.rpc('mark_assistant_tip_shown', { p_tip: index })
    if (error) console.warn('[assistant-tips:mark-shown-failed]', { tip: index, code: error.code || 'unknown' })
  }, [userId])

  function navigateFromAssistant(destination: AssistantDestination) {
    switch (destination) {
      case 'settings': setActiveTab('settings'); return
      case 'surf': setActiveTab('surf'); return
      case 'weather': setActiveTab('weather'); return
      case 'groceries': case 'recipes': setActiveTab('groceries'); return
      case 'reminders': setActiveTab('reminders'); return
      case 'spond': void handleSelectTab('connect'); return
      case 'countdown': setActiveTab('countdown'); return
      case 'date': setActiveTab('date'); return
      case 'football': setActiveTab('soccer'); return
      case 'stocks': setActiveTab('stocks'); return
      case 'assistant': setActiveTab('assistant'); return
      case 'layout': setActiveTab('frame'); window.requestAnimationFrame(() => document.getElementById('frame-layout-controls')?.focus({ preventScroll: false })); return
      default: { const exhaustive: never = destination; return exhaustive }
    }
  }

  const isCachedLaunchPreview = cachedPreviewDeviceId !== null && (
    !framesLoaded || loadedSettingsDeviceId !== cachedPreviewDeviceId
  )
  const configurationNotReady = !!activeDeviceId && loadedSettingsDeviceId !== activeDeviceId
  const appControlsLocked = isCachedLaunchPreview || configurationNotReady
  // Frame configuration remains locked until verified. Independent data tabs
  // can load and revalidate after account/frame membership is confirmed.
  const independentDataTab = activeTab === 'reminders' || activeTab === 'groceries' || activeTab === 'countdown'
  const activeContentLocked = appControlsLocked && !independentDataTab

  const isPlainFrameAssistantSurface = activeTab === 'frame'
    && !appControlsLocked && !layoutFlow && !pickerOpen && !languagePickerOpen
    && shouldRenderApp && !booting && !shouldShowFirstFrameOnboarding && !setupDeviceId

  if (isPhoneLandscapeMirror) {
    return (
      <LandscapeFrameMirror
        snapshot={mirrorSnapshot}
        fallbackLanguage={language}
        theme={appTheme}
        status={activeFrameStatus}
      />
    )
  }

  return (
    <main className={`remind-app h-screen ${activeTab === 'countdown' ? 'max-h-[min(100%,100dvh)]' : ''} overflow-hidden ${appText} flex justify-center`} style={{ background: appBg }}>
      <div className="w-full max-w-[420px] h-full px-5 pt-10 pb-6 flex flex-col relative">
        {shouldShowFirstFrameOnboarding && (
          <FirstFrameOnboarding
            language={language}
            frames={frames}
            onPairingComplete={handleFirstFramePairingComplete}
          />
        )}

        {setupDeviceId && activeDeviceId === setupDeviceId && (
          <FrameSetupFlow
            language={language}
            activeDeviceId={activeDeviceId}
            onComplete={completeFrameSetup}
          />
        )}
        <div
          className={`remind-app-shell ${!shouldRenderApp || shouldShowFirstFrameOnboarding || setupDeviceId ? 'hidden' : ''} ${booting ? 'remind-app-shell-booting' : 'remind-app-shell-ready'} flex flex-col flex-1 min-h-0`}
          inert={!framesLoaded || booting || showSplash}
          aria-hidden={!shouldRenderApp || !framesLoaded || booting || showSplash || shouldShowFirstFrameOnboarding || !!setupDeviceId}
        >
          <>
            <TabBar
              tabs={tabs}
              activeTab={activeTab}
              onSelect={handleSelectTab}
              getScrollBehavior={getTabScrollBehavior}
            />

            {/* Tab navigation is safe after membership verification, even while
                settings are pending. Editing stays locked until verified. */}
            <div className="relative flex flex-1 min-h-0 flex-col">
              {activeContentLocked && framesLoaded && (
                <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 top-2 z-30 text-center text-[11px] tracking-wide text-[color:var(--fg-60)]">
                  {cachedPreviewSyncFailed
                    ? (language === 'no' ? 'Frakoblet forhåndsvisning · Koble til for å redigere' : 'Offline preview · Reconnect to edit')
                    : (language === 'no' ? 'Laster rammeinnstillinger…' : 'Loading frame settings…')}
                </div>
              )}
              <div className={`flex flex-1 min-h-0 flex-col ${activeContentLocked ? 'opacity-60' : ''}`} inert={activeContentLocked} aria-hidden={activeContentLocked}>
                <div className="mt-6 flex-1 min-h-0">
              {activeTab === 'frame' && (
                <FrameTab
                  title={layoutMeta.title}
                  subtitle={layoutMeta.subtitle}
                  frameTheme={frameTheme}
                  dynamicLayoutEnabled={dynamicLayout?.enabled === true}
                  dynamicPeriod={dynamicPeriod}
                  dynamicTimezone={dynamicLayout?.timezone ?? 'Europe/Oslo'}
                  onDynamicPeriodChange={selectDynamicPeriod}
                  onDynamicLayoutToggle={toggleDynamicLayout}
                  canChangeFrameTheme={!!activeDeviceId}
                  onFrameThemeToggle={() => {
                    const next = frameTheme === 'dark' ? 'light' : 'dark'
                    trackProductEvent({ event: 'theme_changed', surface: 'frame' })
                    setFrameTheme(next)
                    markDirty({ frameTheme: next })
                  }}
                  layoutKey={layoutKey}
                  cells={cellsByLayout[layoutKey]}
                  onPrev={prevLayout}
                  onNext={nextLayout}
                  onCellTap={openPicker}
                  language={language}
                  editorMode={SHOW_CUSTOM_LAYOUT_UI ? layoutFlow?.mode : undefined}
                  editorName={layoutDraftName}
                  editorCells={layoutDraftCells}
                  editorUnsupportedSlots={layoutDraftUnsupported}
                  onEditorNameChange={setLayoutDraftName}
                  onEditorCellsChange={(value)=>{setLayoutDraftCells(value);setLayoutDraftError('');setLayoutDraftUnsupported([])}}
                  onCancelEditor={cancelLayoutEditor}
                  customLayout={SHOW_CUSTOM_LAYOUT_UI ? customLayouts.find(item=>item.id===carouselItemId) : undefined}
                  customAssignments={SHOW_CUSTOM_LAYOUT_UI ? (customAssignments[carouselItemId]||{}) : {}}
                  isAddCard={SHOW_CUSTOM_LAYOUT_UI && carouselItemId==='add-layout'}
                  onAdd={beginCreateLayout}
                  onEdit={beginEditLayout}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsTab
                  language={language}
                  appTheme={appTheme}
                  onOpenAppTheme={() => setAppThemePickerOpen(true)}
                  powerSaver={powerSaver}
                  powerSaverBusy={powerSaverSaving}
                  onPowerSaverChange={handlePowerSaverChange}
                  onOpenLanguage={() => setLanguagePickerOpen(true)}
                  frames={frames}
                  activeDeviceId={activeDeviceId}
                  onSelectDevice={selectDevice}
                  onFramesChanged={handleFramesChanged}
                  onLogout={logout}
                  onGo={(path) => router.push(path)}
                  initialSubpage={settingsSubpage}
                  notificationState={notificationState}
                  onNotificationStateChange={setNotificationState}
                  showAssistant={showFrameAssistant}
                  proactiveAssistantTips={proactiveAssistantTips}
                  onAssistantPreferenceChange={saveAssistantPreferences}
                />
              )}

              {activeTab === 'connect' && (
                <ConnectAppsScreen
                  key={`${userId || ''}:${activeDeviceId || ''}`}
                  userId={userId}
                  language={language}
                  modulesJson={modulesJson}
                  activeDeviceId={activeDeviceId}
                  frameSettingsReady={loadedSettingsDeviceId === activeDeviceId}
                  onBack={() => setActiveTab('reminders')}
                  asTab
                  activeModuleKeys={configuredModuleKeys}
                  moduleFilter={connectModuleFilter}
                  onClearModuleFilter={() => setConnectModuleFilter(null)}
                  remindersVisibleOnFrame={!activeDeviceId || remindersShownOnFrame}
                  onIntegrationChanged={(key, config = { enabled: true }, legacyEnabled = []) => {
                    const nextModules = integrationModulesAfterChange(latestModulesJsonRef.current, key, config, legacyEnabled)
                    latestModulesJsonRef.current = nextModules
                    setModulesJson(nextModules)
                    markDirty({ modulesJson: nextModules })
                    // Enabling an already-authorized account must survive reopening the app.
                    // Save the exact next integration state; React has not applied setModulesJson yet.
                    // Both display paths read the saved frame selection, not the Connect badge.
                    // Request a normal-mode refresh only after the database confirms the selection.
                    if (activeDeviceId) {
                      const deviceId = activeDeviceId
                      void enqueueSettingsSave(deviceId, { modulesJson: nextModules }).then(async saved => {
                        if (!saved || activeDeviceIdRef.current !== deviceId) return
                        // A sleeping frame adopts the change on its next scheduled wake.
                        if (!powerSaver && !updateActionInFlightRef.current) {
                          try {
                            await requestDeviceUpdate(supabase, deviceId, crypto.randomUUID())
                          } catch {
                            setFrameUpdateError(language === 'no'
                              ? 'Tilkoblingen er lagret, men frameoppdateringen kunne ikke startes.'
                              : 'Connection saved, but the frame refresh could not be started.')
                          }
                        }
                        await refreshPhysicalFrameState(deviceId, { forceSnapshot: true })
                      })
                    }
                  }}
                />
              )}

              {mountedModuleKeys.map((moduleKey) => {
                const isActive = activeTab === moduleKey
                return (
                <div key={`${moduleTabScope}:${moduleKey}`} className={isActive ? 'relative h-full' : 'hidden'} aria-hidden={!isActive} inert={!isActive}>
                  <div className="absolute right-0 -top-4 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSelectTab('connect', moduleKey)}
                      className="inline-flex h-7 items-center justify-center rounded-full border border-[color:var(--bd-20)] px-3 text-[10px] tracking-widest text-[color:var(--fg-70)] bg-[color:var(--app-bg)]/80"
                    >
                      {language === 'no' ? 'KOBLE TIL' : 'CONNECT'}
                    </button>

                    <button
                      type="button"
                      disabled={appControlsLocked || !activeDeviceId || !userId}
                      aria-pressed={pinnedModuleTabs.includes(moduleKey)}
                      onClick={() => {
                        if (appControlsLocked || !activeDeviceId || !userId || activeDeviceIdRef.current !== activeDeviceId) return
                        const nextPinned = togglePinnedModuleTab(pinnedModuleTabsRef.current, moduleKey)
                        setPinnedModuleTabs(nextPinned)
                        writePinnedModuleTabs(window.localStorage, userId, activeDeviceId, nextPinned)
                      }}
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full border border-[color:var(--bd-20)] text-[color:var(--fg-70)] disabled:opacity-50"
                      title={pinnedModuleTabs.includes(moduleKey) ? 'Unpin tab' : 'Pin tab'}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className={`w-4 h-4 ${pinnedModuleTabs.includes(moduleKey as ModuleKey) ? 'fill-[#2aa3ff]' : 'fill-none'}`}
                        stroke={pinnedModuleTabs.includes(moduleKey as ModuleKey) ? '#2aa3ff' : 'currentColor'}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 17v5" />
                        <path d="M5 3l14 0" />
                        <path d="M7 3l2 7v3l-2 2v1h10v-1l-2-2v-3l2-7" />
                      </svg>
                    </button>
                  </div>

                  {moduleKey === 'assistant' ? (
                    <React.Suspense fallback={null}>
                      <AIAssistantTab language={language} activeDeviceId={activeDeviceId} deepLink={assistantDeepLink} onDeepLinkHandled={finishAssistantDeepLink} onOpenPlans={() => { stickySettingsRef.current = true; preferInstantScrollRef.current = true; setSettingsSubpage('subscription'); setActiveTab('settings') }} />
                    </React.Suspense>
                  ) : (
                    <AppSheetVisibilityContext.Provider value={isActive}>
                      {/* Prewarmed hidden tabs must never suspend the page-level splash.
                          Their code/data may arrive later without replacing the active tab. */}
                      <React.Suspense fallback={isActive ? (
                        <div role="status" className="py-5 text-xs text-[color:var(--fg-45)]">{language === 'no' ? 'Laster fanen…' : 'Loading tab…'}</div>
                      ) : null}>
                        {(moduleKey === 'weather' || moduleKey === 'surf') && loadedSettingsDeviceId !== activeDeviceId ? (
                          <div role="status" className="mt-5 text-sm text-[color:var(--fg-60)]">
                            {cachedPreviewSyncFailed ? (
                              <div className="space-y-3">
                                <p>{language === 'no' ? 'Kunne ikke hente lagrede steder. Ingenting er slettet.' : 'Could not load saved locations. Nothing has been deleted.'}</p>
                                <button type="button" className="rounded-2xl border border-[color:var(--bd-20)] px-4 py-2" onClick={() => { if (activeDeviceId) void loadDeviceSettings(activeDeviceId) }}>
                                  {language === 'no' ? 'Prøv igjen' : 'Retry'}
                                </button>
                              </div>
                            ) : (language === 'no' ? 'Henter lagrede steder…' : 'Loading saved locations…')}
                          </div>
                        ) : (
                        <ModuleSettingsTab
                          language={language}
                          module={moduleKey as ModuleKey}
                          isActive={isActive}
                          userId={userId}
                          layoutKey={layoutKey}
                          cells={cellsByLayout[layoutKey]}
                          modulesJson={modulesJson}
                          setModulesJson={setModulesJson}
                          markDirty={markDirty}
                          onLocationChanged={onModuleLocationChanged}
                          reminderFrameSettings={moduleKey === 'reminders' && reminderSourceCells.length > 1 && loadedSettingsDeviceId === activeDeviceId ? (availableSources, sourcesReady, sourcesFailed) => (
                            <ReminderFrameSourceSettings
                              language={language}
                              period={dynamicLayout?.enabled ? dynamicPeriod : null}
                              cells={reminderSourceCells.map(slot => ({
                                slot,
                                label: activeCustomLayoutId ? `${language === 'no' ? 'Celle' : 'Cell'} ${slot + 1}` : slotLabel(language, layoutKey, slot),
                                sources: readReminderCellSources(modulesJson, reminderSourceKeyForSlot(slot)),
                              }))}
                              availableSources={availableSources}
                              sourcesReady={sourcesReady}
                              sourcesFailed={sourcesFailed}
                              onChange={saveReminderCellSources}
                            />
                          ) : null}
                          activeDeviceId={activeDeviceId}
                        />
                        )}
                        {(moduleKey === 'weather' || moduleKey === 'surf') && loadedSettingsDeviceId === activeDeviceId && frameUpdateError && (
                          <div role="alert" className="mt-3 text-sm text-[color:var(--danger)]">{frameUpdateError}</div>
                        )}
                      </React.Suspense>
                    </AppSheetVisibilityContext.Provider>
                  )}
                </div>
                )
              })}
            </div>

            {activeTab === 'frame' && (
              <div className="pt-5 pb-[20px] flex flex-col items-center relative z-20">
                <button
                  onClick={layoutFlow?submitLayoutDraft:handleExplicitUpdate}
                  className={`w-[260px] h-[56px] rounded-2xl border tracking-widest transition bg-[color:var(--app-bg)] ${
                    layoutFlow||dirty
                      ? 'border-[#2aa3ff] text-[#2aa3ff]'
                      : 'border-[color:var(--bd-30)] text-[color:var(--fg-50)]'
                  }`}
                  style={{ backgroundColor: 'var(--app-bg)' }}
                  disabled={actionDisabled}
                >
                  {layoutFlow ? (layoutDraftSaving?'Saving…':'SAVE LAYOUT') : persisting
                    ? tx(language).saving
                    : manualUpdateInProgress
                      ? 'Updating RE:MIND…'
                      : tx(language).update}
                </button>

                {layoutFlow?.mode==='edit'&&<button type="button" onClick={()=>deleteCustom(layoutFlow.layout)} className="mt-4 text-xs tracking-[.16em] text-red-400">DELETE LAYOUT</button>}

                {layoutFlow && layoutDraftError && (
                  <div role="alert" className="mt-6 max-w-[360px] text-center text-xs tracking-widest text-[color:var(--fg-40)]">
                    {layoutDraftError}
                  </div>
                )}
                {!layoutFlow && (
                  // Reserve exactly the same footer geometry during background
                  // status updates AND temporary errors. Never insert an alert
                  // above it or change its margin and shift the Frame preview.
                  <div className="mt-6 h-[44px] w-full max-w-[360px] text-center text-xs leading-5 text-[color:var(--fg-60)]">
                    {frameUpdateError ? (
                      <div role="alert" className="line-clamp-2 max-h-[44px] text-[color:var(--danger)]">{frameUpdateError}</div>
                    ) : (
                      <div role="status" aria-live="polite">
                        <div className="h-5 truncate">{updateStatusText}</div>
                        <div className="mt-1 h-5 truncate text-[11px] text-[color:var(--fg-40)]">
                          {visibleSaveFeedback && lastPhysicalDisplayUpdatedAt ? formatRelative(lastPhysicalDisplayUpdatedAt) : ''}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {isPlainFrameAssistantSurface && showFrameAssistant && (
              <React.Suspense fallback={null}>
                <FrameAssistant deviceId={activeDeviceId} language={language} tipsEnabled={proactiveAssistantTips} tipsShown={assistantTipsShown} tipsLoaded={assistantPreferencesLoaded} canSelectTip={!assistantTipPresentedThisSession} assistantVisitId={assistantVisitId} onTipShown={markAssistantTipShown} onNavigate={navigateFromAssistant} onAppThemeChange={(theme) => { applyDocumentTheme(theme); persistTheme(theme); setAppTheme(theme) }} />
              </React.Suspense>
            )}

            {pickerOpen && (
              <PickerModal
                language={language}
                onClose={() => {
                  setPickerOpen(false)
                  setPickerSlot(null)
                }}
                onPick={chooseModule}
                onClear={clearCell}
              />
            )}

            {activeTab === 'settings' && appThemePickerOpen && (
              <AppThemePickerModal
                language={language}
                current={appTheme}
                onClose={() => setAppThemePickerOpen(false)}
                onPick={(next) => {
                  if (next !== appTheme) {
                    trackProductEvent({ event: 'theme_changed', surface: 'settings' })
                    applyDocumentTheme(next)
                    persistTheme(next)
                    setAppTheme(next)
                    if (userId) {
                      void supabase.from('user_app_preferences')
                        .upsert({ user_id: userId, app_theme: next }, { onConflict: 'user_id' })
                        .then(({ error }) => {
                          if (error) console.warn('[app-theme:account-save-failed]', { message: error.message })
                        })
                    }
                  }
                  setAppThemePickerOpen(false)
                }}
              />
            )}

            {languagePickerOpen && (
              <LanguagePickerModal
                current={language}
                onClose={() => setLanguagePickerOpen(false)}
                onPick={(next) => {
                  trackProductEvent({ event: 'language_changed', surface: 'settings' })
                  setLanguage(next)
                  setLanguagePickerOpen(false)
                  markDirty({ language: next })
                }}
              />
            )}

              </div>
            </div>
          </>
        </div>

        {/* Cached data refreshes silently. Show a warning only if verification
            fails; never put a progress label underneath the iOS home indicator. */}
        {isCachedLaunchPreview && cachedPreviewSyncFailed && (
          <div role="status" className="pointer-events-none absolute inset-x-0 top-36 text-center text-[10px] tracking-[0.12em] text-[color:var(--fg-45)]">
            {language === 'no' ? 'OFFLINE FORHÅNDSVISNING' : 'OFFLINE PREVIEW'}
          </div>
        )}
        {startupLoadError && (
          <div role="alert" className="remind-splash-overlay flex flex-col gap-5 px-8 text-center">
            <div className="text-lg tracking-[0.14em] font-semibold">RE:MIND</div>
            <p className="text-sm text-[color:var(--fg-60)]">{language === 'no' ? 'Kunne ikke laste rammene. Kontroller tilkoblingen og prøv igjen.' : 'Could not load your frames. Check your connection and try again.'}</p>
            <button type="button" onClick={() => window.location.reload()} className="rounded-xl border border-[color:var(--bd-30)] px-6 py-3 text-sm tracking-widest">{language === 'no' ? 'PRØV IGJEN' : 'RETRY'}</button>
          </div>
        )}
        {showSplash && (
          <div
            className={`remind-splash-overlay ${booting ? '' : 'remind-splash-overlay-hiding'}`}
            aria-hidden={!booting}
          >
            <ReMindSplash language={language} />
          </div>
        )}
      </div>
    </main>
  )
}

type DisconnectableConnectAppKey = 'spond' | 'teams' | 'google-calendar' | 'google-tasks' | 'todoist' | 'microsoft-todo' | 'waste' | 'bonnetid' | 'calendar-link' | 'local-events' | 'familywall'

function connectAppIsConnected(modulesJson: Record<string, any>, key: ConnectAppKey) {
  const integrations = modulesJson?.integrations
  const candidates = [
    integrations && typeof integrations === 'object' && !Array.isArray(integrations) ? integrations[key] : null,
    Array.isArray(integrations) ? integrations.find((item: any) => String(item?.key ?? item?.name ?? '').toLowerCase() === key) : null,
    modulesJson?.[key],
  ]

  return candidates.some((item) => {
    if (!item || typeof item !== 'object') return false
    return !!(item.connected || item.enabled || item.accessToken || item.access_token || item.refreshToken || item.refresh_token)
  })
}

function frameUsesIntegration(modulesJson: Record<string, any>, key: ConnectAppKey) {
  if (modulesJson?.integration_selection_explicit !== true) return connectAppIsConnected(modulesJson, key)
  return modulesJson?.integrations?.[key]?.enabled === true
}

function integrationModulesAfterChange(modulesJson: Record<string, any>, key: ConnectAppKey, config: Record<string, unknown>, legacyEnabled: ConnectAppKey[] = []) {
  const integrations = modulesJson?.integration_selection_explicit === true
    ? { ...(modulesJson.integrations || {}) }
    : Object.fromEntries(legacyEnabled.map(provider => [provider, { ...(!Array.isArray(modulesJson?.integrations) ? modulesJson?.integrations?.[provider] : null), enabled: true }]))
  return { ...modulesJson, integration_selection_explicit: true, integrations: { ...integrations, [key]: config } }
}

function ConnectedCalendarSelection({ language, onSaved, google = false }: { google?: boolean; language: AppLanguage; onSaved: () => void }) {
  const [calendars, setCalendars] = useState<{ id: string; name: string; isDefaultCalendar: boolean }[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const endpoint = google ? '/api/integrations/google-calendar/calendars' : '/api/integrations/teams/calendars'
  const no = language === 'no'
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void (async () => {
      try {
        const token = (await supabase.auth.getSession())?.data?.session?.access_token
        if (!token) throw new Error('Unauthorized')
        const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
        if (!response.ok && google) {
          const failure = await response.json().catch(() => null)
          if (active) setError(calendarMessage(failure?.code, no))
          return
        }
        if (!response.ok) throw new Error('Calendar list unavailable')
        const data = await response.json()
        if (active) {
          setCalendars(data.calendars)
          setSelected(data.selectedIds.filter((id: string) => data.calendars.some((calendar: {id: string}) => calendar.id === id)))
        }
      } catch {
        if (active) setError(no ? 'Kunne ikke hente kalendere. Prøv igjen.' : 'Could not load calendars. Try again.')
      } finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [attempt, no, endpoint, google])
  async function save() {
    if (!selected.length || saving) return
    setSaving(true)
    setError('')
    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token
      if (!token) throw new Error('Unauthorized')
      const response = await fetch(endpoint, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ calendarIds: selected }),
      })
      if (!response.ok && google) {
        const failure = await response.json().catch(() => null)
        setError(calendarMessage(failure?.code, no))
        return
      }
      if (!response.ok) throw new Error('Calendar selection could not be saved')
      onSaved()
    } catch {
      setError(no ? 'Kunne ikke lagre kalendervalg. Prøv igjen.' : 'Could not save calendar selection. Try again.')
    } finally { setSaving(false) }
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-[color:var(--fg-60)]">{no ? 'Velg hvilke kalendere som skal vises i Påminnelser på dine tilkoblede rammer.' : 'Choose which calendars appear in Reminders on your connected frames.'}</p>
      {google && !loading && calendars.length > 0 && (
        <p aria-live="polite" className="text-sm font-medium">
          {no ? `Valgt ${selected.length} av maks 20. Du kan endre valget senere.` : `${selected.length} selected · 20 maximum. You can change this later.`}
        </p>
      )}
      <div className={google ? 'max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain' : 'space-y-3'}>
      {loading ? <p role="status" className="text-sm">{no ? 'Laster kalendere…' : 'Loading calendars…'}</p> : calendars.map(calendar => (
        <label key={calendar.id} className="flex items-center gap-3 rounded-xl border border-[color:var(--bd-15)] p-3 text-sm">
          <input type="checkbox" checked={selected.includes(calendar.id)} disabled={saving || (!selected.includes(calendar.id) && selected.length >= 20)} onChange={event => setSelected(current => event.target.checked ? [...current, calendar.id] : current.filter(id => id !== calendar.id))} />
          <span className="min-w-0 break-words">{calendar.name}{calendar.isDefaultCalendar && <span className="ml-2 text-xs text-[color:var(--fg-45)]">{no ? 'Standard' : 'Default'}</span>}</span>
        </label>
      ))}
      </div>
      {error && <p role="alert" className="text-xs text-[#ff7a7a]">{error}</p>}
      {!loading && error && calendars.length === 0 && <button type="button" onClick={() => setAttempt(value => value + 1)} className="text-sm text-[#2aa3ff]">{no ? 'Prøv igjen' : 'Retry'}</button>}
      <button type="button" disabled={loading || saving || !selected.length} onClick={() => void save()} className="h-11 w-full rounded-2xl border border-[#2aa3ff] text-xs tracking-widest text-[#2aa3ff] disabled:opacity-40">{saving ? (no ? 'LAGRER…' : 'SAVING…') : (no ? 'LAGRE' : 'SAVE')}</button>
    </div>
  )
}

function ConnectAppsScreen({
  userId = null,
  language,
  modulesJson,
  activeDeviceId = null,
  frameSettingsReady = false,
  onBack,
  startup = false,
  asTab = false,
  activeModuleKeys = null,
  moduleFilter = null,
  onClearModuleFilter,
  onOnboardingConnectionCheckChange,
  remindersVisibleOnFrame = true,
  onIntegrationChanged,
}: {
  userId?: string | null
  language: AppLanguage
  modulesJson: Record<string, unknown>
  activeDeviceId?: string | null
  frameSettingsReady?: boolean
  onBack: () => void
  startup?: boolean
  asTab?: boolean
  activeModuleKeys?: readonly ModuleKey[] | null
  moduleFilter?: ModuleKey | null
  onClearModuleFilter?: () => void
  onOnboardingConnectionCheckChange?: (checking: boolean) => void
  remindersVisibleOnFrame?: boolean
  onIntegrationChanged?: (key: ConnectAppKey, config?: Record<string, unknown>, legacyEnabled?: ConnectAppKey[]) => void
}) {
  const initialTeamsOAuthStatus = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('teams')
  const initialTeamsOAuthMessage = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('message')
  const initialGoogleOAuthStatus = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('google_calendar')
  const initialGoogleError = calendarErrorCode(typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('calendar_error'))
  const initialTodoistOAuthStatus = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('todoist')
  const initialTodoistOAuthMessage = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('message')
  const initialMicrosoftTodoOAuthStatus = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('microsoft_todo')
  const initialGoogleTasksOAuthStatus = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('google_tasks')
  const [statusTone, setStatusTone] = useState<'info' | 'success' | 'error'>(() => initialTeamsOAuthStatus === 'error' || initialGoogleOAuthStatus === 'error' || initialTodoistOAuthStatus === 'error' || initialMicrosoftTodoOAuthStatus === 'error' || initialGoogleTasksOAuthStatus === 'error' ? 'error' : 'info')
  const [status, setStatus] = useState<string | null>(() => {
    if (initialGoogleTasksOAuthStatus === 'connected') return language === 'no' ? 'Fullfører Google Tasks-tilkobling…' : 'Finishing Google Tasks connection…'
    if (initialGoogleTasksOAuthStatus === 'error') return language === 'no' ? 'Kunne ikke koble til Google Tasks. Prøv igjen.' : 'Could not connect Google Tasks. Try again.'
    if (initialMicrosoftTodoOAuthStatus === 'connected') return language === 'no' ? 'Fullfører Microsoft To Do-tilkobling…' : 'Finishing Microsoft To Do connection…'
    if (initialMicrosoftTodoOAuthStatus === 'error') return language === 'no' ? 'Kunne ikke koble til Microsoft To Do. Prøv igjen.' : 'Could not connect Microsoft To Do. Try again.'
    if (initialTodoistOAuthStatus === 'connected') return language === 'no' ? 'Fullfører Todoist-tilkobling…' : 'Finishing Todoist connection…'
    if (initialTodoistOAuthStatus === 'error') return initialTodoistOAuthMessage || (language === 'no' ? 'Kunne ikke koble til Todoist' : 'Could not connect Todoist')
    if (initialGoogleOAuthStatus === 'connected') return language === 'no' ? 'Fullfører Google Calendar-tilkobling…' : 'Finishing Google Calendar connection…'
    if (initialGoogleOAuthStatus === 'error') return calendarMessage(initialGoogleError, language === 'no')
    if (initialTeamsOAuthStatus === 'connected') return language === 'no' ? 'Fullfører Outlook Calendar-tilkobling…' : 'Finishing Outlook Calendar connection…'
    if (initialTeamsOAuthStatus === 'error') return initialTeamsOAuthMessage || (language === 'no' ? 'Kunne ikke koble til Outlook Calendar' : 'Could not connect Outlook Calendar')
    return null
  })
  // Display-only cache: the server stays authoritative for connection actions.
  // Hydrate before paint to avoid reordering the tab as requests finish.
  const [cachedConnectionStatus, setCachedConnectionStatus] = useState<Partial<Record<ConnectAppKey, boolean>>>({})
  const [verifiedConnectionStatus, setVerifiedConnectionStatus] = useState<Partial<Record<ConnectAppKey, boolean>>>({})
  const [connectionCacheHydrated, setConnectionCacheHydrated] = useState(false)
  useLayoutEffect(() => {
    setCachedConnectionStatus(!startup && userId && activeDeviceId
      ? readConnectStatusCache(window.localStorage, userId, activeDeviceId)
      : {})
    setVerifiedConnectionStatus({})
    setConnectionCacheHydrated(true)
  }, [userId, activeDeviceId, startup])

  const updateConnectionDisplayStatus = useCallback((provider: ConnectAppKey, connected: boolean, persist = true) => {
    setVerifiedConnectionStatus(current => ({ ...current, [provider]: connected }))
    if (persist && !startup && userId && activeDeviceId) {
      writeConnectStatusCache(window.localStorage, userId, activeDeviceId, provider, connected)
    }
  }, [startup, userId, activeDeviceId])

  // Meldinga is frame-scoped, not an account credential or cached module flag.
  const meldingaContext = JSON.stringify([userId || '', activeDeviceId || ''])
  const meldingaContextRef = useRef(meldingaContext)
  meldingaContextRef.current = meldingaContext
  const [meldingaState, setMeldingaState] = useState<{ context: string; available: boolean; connected: boolean; canManage: boolean } | null>(null)
  const [meldingaBusyContext, setMeldingaBusyContext] = useState<string | null>(null)
  const meldingaCurrent = meldingaState?.context === meldingaContext ? meldingaState : null
  useEffect(() => {
    if (startup || !userId || !activeDeviceId) return
    let cancelled = false
    void (async () => {
      try {
        const token = (await supabase.auth.getSession()).data.session?.access_token
        if (!token || cancelled) return
        const response = await fetch('/api/integrations/meldinga?deviceId=' + encodeURIComponent(activeDeviceId), { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
        if (!response.ok) return
        const data = await response.json()
        if (!cancelled && meldingaContextRef.current === meldingaContext) setMeldingaState({ context: meldingaContext, available: data.available === true, connected: data.connected === true, canManage: data.canManage === true })
      } catch { /* Leave the integration unavailable if status cannot be verified. */ }
    })()
    return () => { cancelled = true }
  }, [startup, userId, activeDeviceId, meldingaContext])
  async function toggleMeldinga(connected: boolean) {
    if (!activeDeviceId || !meldingaCurrent?.canManage || meldingaBusyContext === meldingaContext) return
    const context = meldingaContext
    const deviceId = activeDeviceId
    setMeldingaBusyContext(context)
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (!token || meldingaContextRef.current !== context) return
      const response = await fetch('/api/integrations/meldinga', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ deviceId, connected }) })
      const data = await response.json()
      if (!response.ok || data.connected !== connected) throw new Error('Connection update failed')
      if (meldingaContextRef.current !== context) return
      setMeldingaState({context,available:data.available === true,connected:data.connected === true,canManage:data.canManage === true})
      appSurfForecastCache.clear()
      setStatusTone('success')
      setStatus(connected ? (language === 'no' ? 'Meldinga er tilkoblet denne rammen' : 'Meldinga connected to this frame') : (language === 'no' ? 'Meldinga er frakoblet' : 'Meldinga disconnected'))
    } catch {
      if (meldingaContextRef.current !== context) return
      setStatusTone('error')
      setStatus(language === 'no' ? 'Kunne ikke endre Meldinga-tilkoblingen. Prøv igjen.' : 'Could not update Meldinga connection. Try again.')
    } finally { setMeldingaBusyContext(current => current === context ? null : current) }
  }

  const [connectSearch, setConnectSearch] = useState('')
  const [connectScope, setConnectScope] = useState<'active' | 'all'>('active')
  useLayoutEffect(() => {
    if (startup || !userId) return
    try {
      setConnectScope(window.localStorage.getItem(`remind:connect-scope:${userId}`) === 'all' ? 'all' : 'active')
    } catch { setConnectScope('active') }
  }, [startup, userId])

  function selectConnectScope(scope: 'active' | 'all') {
    setConnectScope(scope)
    onClearModuleFilter?.()
    if (!startup && userId) {
      try { window.localStorage.setItem(`remind:connect-scope:${userId}`, scope) } catch { /* optional preference */ }
    }
  }
  const [, setSpondConnected] = useState(false)
  const [spondAccount, setSpondAccount] = useState<string | null>(null)
  const [spondAccountConnected, setSpondAccountConnected] = useState(false)
  const [spondStatusResolved, setSpondStatusResolved] = useState(false)
  const [spondStatusFailed, setSpondStatusFailed] = useState(false)
  const [spondModalOpen, setSpondModalOpen] = useState(false)
  const [spondUsername, setSpondUsername] = useState('')
  const [spondPassword, setSpondPassword] = useState('')
  const [spondLoading, setSpondLoading] = useState(false)
  const [teamsConnected, setTeamsConnected] = useState(false)
  const [teamsAccount, setTeamsAccount] = useState<string | null>(null)
  const [teamsAccountConnected, setTeamsAccountConnected] = useState(false)
  const [teamsStatusResolved, setTeamsStatusResolved] = useState(false)
  const [teamsStatusFailed, setTeamsStatusFailed] = useState(false)
  const [pendingTeamsEnableAfterOAuth, setPendingTeamsEnableAfterOAuth] = useState(() => {
    if (typeof window === 'undefined' || !activeDeviceId) return false
    const initiatingDeviceId = sessionStorage.getItem('remind:teams-oauth-device')
    const storedResult = sessionStorage.getItem('remind:teams-oauth-result')
    return initiatingDeviceId === activeDeviceId && (initialTeamsOAuthStatus === 'connected' || storedResult === 'connected')
  })
  const [teamsLoading, setTeamsLoading] = useState(false)
  const [outlookCalendarOpen, setOutlookCalendarOpen] = useState(false)
  const [googleCalendarOpen, setGoogleCalendarOpen] = useState(false)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [googleAccountConnected, setGoogleAccountConnected] = useState(false)
  const [googleAccount, setGoogleAccount] = useState<string | null>(null)
  const [googleStatusResolved, setGoogleStatusResolved] = useState(false)
  const [googleStatusFailed, setGoogleStatusFailed] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [pendingGoogleEnableAfterOAuth, setPendingGoogleEnableAfterOAuth] = useState(() => {
    if (typeof window === 'undefined' || !activeDeviceId) return false
    return sessionStorage.getItem('remind:google-oauth-device') === activeDeviceId &&
      new URLSearchParams(window.location.search).get('google_calendar') === 'connected'
  })
  const [todoistAccountConnected, setTodoistAccountConnected] = useState(false)
  const [todoistAccount, setTodoistAccount] = useState<string | null>(null)
  const [todoistStatusResolved, setTodoistStatusResolved] = useState(false)
  const [todoistStatusFailed, setTodoistStatusFailed] = useState(false)
  const [todoistLoading, setTodoistLoading] = useState(false)
  const [pendingTodoistEnableAfterOAuth, setPendingTodoistEnableAfterOAuth] = useState(() => {
    if (typeof window === 'undefined' || !activeDeviceId) return false
    return sessionStorage.getItem('remind:todoist-oauth-device') === activeDeviceId &&
      (initialTodoistOAuthStatus === 'connected' || sessionStorage.getItem('remind:todoist-oauth-result') === 'connected')
  })
  const [microsoftTodoAccountConnected, setMicrosoftTodoAccountConnected] = useState(false)
  const [microsoftTodoAccount, setMicrosoftTodoAccount] = useState<string | null>(null)
  const [microsoftTodoStatusResolved, setMicrosoftTodoStatusResolved] = useState(false)
  const [microsoftTodoStatusFailed, setMicrosoftTodoStatusFailed] = useState(false)
  const [microsoftTodoLoading, setMicrosoftTodoLoading] = useState(false)
  const [pendingMicrosoftTodoEnableAfterOAuth, setPendingMicrosoftTodoEnableAfterOAuth] = useState(() => {
    if (typeof window === 'undefined' || !activeDeviceId) return false
    return sessionStorage.getItem('remind:microsoft-todo-oauth-device') === activeDeviceId &&
      (initialMicrosoftTodoOAuthStatus === 'connected' || sessionStorage.getItem('remind:microsoft-todo-oauth-result') === 'connected')
  })
  const [googleTasksEligible, setGoogleTasksEligible] = useState(false)
  const [googleTasksAccountConnected, setGoogleTasksAccountConnected] = useState(false)
  const [googleTasksAccount, setGoogleTasksAccount] = useState<string | null>(null)
  const [googleTasksStatusResolved, setGoogleTasksStatusResolved] = useState(false)
  const [googleTasksStatusFailed, setGoogleTasksStatusFailed] = useState(false)
  const [googleTasksLoading, setGoogleTasksLoading] = useState(false)
  const [pendingGoogleTasksEnableAfterOAuth, setPendingGoogleTasksEnableAfterOAuth] = useState(() => {
    if (typeof window === 'undefined' || !activeDeviceId) return false
    return sessionStorage.getItem('remind:google-tasks-oauth-device') === activeDeviceId &&
      (initialGoogleTasksOAuthStatus === 'connected' || sessionStorage.getItem('remind:google-tasks-oauth-result') === 'connected')
  })
  const [familyWallEligible, setFamilyWallEligible] = useState(false)
  const [familyWallConnected, setFamilyWallConnected] = useState(false)
  const [familyWallLoading, setFamilyWallLoading] = useState(false)
  const [familyWallStatusResolved, setFamilyWallStatusResolved] = useState(false)
  const [pendingFamilyWallEnable, setPendingFamilyWallEnable] = useState(() => {
    if (typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).get('familywall') === 'connected' || sessionStorage.getItem('remind:familywall-oauth-result') === 'connected'
  })
  const [calendarLinkOpen, setCalendarLinkOpen] = useState(false)
  const [calendarLinkFeeds, setCalendarLinkFeeds] = useState<Array<{ id: string; label: string }>>([])
  const [calendarLinkConnected, setCalendarLinkConnected] = useState(false)
  const [calendarLinkStatusResolved, setCalendarLinkStatusResolved] = useState(false)
  const [calendarLinkStatusFailed, setCalendarLinkStatusFailed] = useState(false)
  const [disconnectingApp, setDisconnectingApp] = useState<DisconnectableConnectAppKey | null>(null)
  const [locallyDisconnectedApps, setLocallyDisconnectedApps] = useState<Partial<Record<ConnectAppKey, boolean>>>({})
  const [disconnectConfirmApp, setDisconnectConfirmApp] = useState<DisconnectableConnectAppKey | null>(null)
  const [integrationSetupErrors, setIntegrationSetupErrors] = useState<Partial<Record<'spond' | 'teams' | 'google-calendar' | 'todoist' | 'microsoft-todo' | 'google-tasks', string>>>({})
  const [localEventsOpen, setLocalEventsOpen] = useState(false)
  const [wasteModalOpen, setWasteModalOpen] = useState(false)
  const [bonnetidModalOpen, setBonnetidModalOpen] = useState(false)
  const [bonnetidConnected, setBonnetidConnected] = useState(false)
  const [bonnetidCity, setBonnetidCity] = useState<string | null>(null)
  const [bonnetidStatusResolved, setBonnetidStatusResolved] = useState(false)
  useEffect(() => {
    let cancelled = false
    setBonnetidStatusResolved(false)
    void (async () => {
      const token = (await supabase.auth.getSession()).data.session?.access_token || ''
      if (!token) {
        if (!cancelled) { setBonnetidConnected(false); setBonnetidCity(null); setBonnetidStatusResolved(true); updateConnectionDisplayStatus('bonnetid', false, false) }
        return
      }
      const response = await fetch('/api/integrations/bonnetid/status', {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
      })
      if (!response.ok) throw new Error('IRN status unavailable')
      const json = await response.json()
      if (!cancelled) {
        setBonnetidConnected(json.connected === true)
        updateConnectionDisplayStatus('bonnetid', json.connected === true)
        setBonnetidCity(typeof json.city === 'string' ? json.city : null)
        setLocallyDisconnectedApps(current => ({ ...current, bonnetid: false }))
        setBonnetidStatusResolved(true)
      }
    })().catch(() => { if (!cancelled) setBonnetidStatusResolved(true) })
    return () => { cancelled = true }
  }, [activeDeviceId, updateConnectionDisplayStatus])

  const [wasteConnected, setWasteConnected] = useState(() => connectAppIsConnected(modulesJson, 'waste'))
  const [wasteStatusResolved, setWasteStatusResolved] = useState(false)
  useEffect(() => {
    let cancelled = false
    setWasteStatusResolved(false)
    void (async () => {
      const token = (await supabase.auth.getSession()).data.session?.access_token || ''
      if (!token) {
        if (!cancelled) { setWasteConnected(false); setWasteStatusResolved(true); updateConnectionDisplayStatus('waste', false, false) }
        return
      }
      const response = await fetch('/api/integrations/waste/status', {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Waste connection status failed')
      const json = await response.json()
      if (!cancelled) {
        setWasteConnected(json.connected === true)
        updateConnectionDisplayStatus('waste', json.connected === true)
        setLocallyDisconnectedApps(current => ({ ...current, waste: false }))
        setWasteStatusResolved(true)
      }
    })().catch(() => { if (!cancelled) setWasteStatusResolved(true) })
    return () => { cancelled = true }
  }, [activeDeviceId, updateConnectionDisplayStatus])
  const [localEventsLoading, setLocalEventsLoading] = useState(false)
  const [localEventsSearch, setLocalEventsSearch] = useState('')
  const [localEventsPlaceResults, setLocalEventsPlaceResults] = useState<Array<{ id: string; label: string; latitude: number; longitude: number }>>([])
  const [localEventsPlaceSearchError, setLocalEventsPlaceSearchError] = useState('')
  const [localEventsCanManage, setLocalEventsCanManage] = useState(false)
  const [localEventsAccountConnected, setLocalEventsAccountConnected] = useState(false)
  const [localEventsSyncIssue, setLocalEventsSyncIssue] = useState<string | null>(null)
  const [localEventsStatusResolved, setLocalEventsStatusResolved] = useState(false)
  const [localEventsStatusFailed, setLocalEventsStatusFailed] = useState(false)
  const [localEventsStatusDeviceId, setLocalEventsStatusDeviceId] = useState<string | null>(null)
  const localEventsRequestGenerationRef = useRef(0)
  const activeConnectDeviceIdRef = useRef(activeDeviceId)
  activeConnectDeviceIdRef.current = activeDeviceId
  const [localEventsSavedArea, setLocalEventsSavedArea] = useState<LocalEventAreaPreference | null>(() => {
    return frameUsesIntegration(modulesJson, 'local-events') ? normalizeLocalEventAreaPreference((modulesJson as any)?.integrations?.['local-events']?.areaPreference || (modulesJson as any)?.['local-events']?.areaPreference) : null
  })
  const [localEventsDraftArea, setLocalEventsDraftArea] = useState<LocalEventAreaPreference>(() => localEventsSavedArea || DEFAULT_LOCAL_EVENT_AREA)

  async function fetchSpondStatus() {
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!accessToken) { setSpondStatusResolved(true); setSpondConnected(false); updateConnectionDisplayStatus('spond', false, false); return }
    const resp = await fetch('/api/integrations/spond/status', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!resp.ok) { setSpondStatusFailed(true); setSpondConnected(false); setStatusTone('error'); setStatus(language === 'no' ? 'Kunne ikke kontrollere Spond-status' : 'Could not check Spond status'); return }
    const json = await resp.json()
    setSpondStatusResolved(true)
    setSpondStatusFailed(false)
    setLocallyDisconnectedApps((current) => ({ ...current, spond: json?.connected === true ? false : current.spond }))
    setSpondAccountConnected(json?.connected === true)
    updateConnectionDisplayStatus('spond', json?.connected === true)
    setSpondConnected(modulesJson?.integration_selection_explicit === true ? frameUsesIntegration(modulesJson, 'spond') && json?.connected === true : json?.connected === true)
    setSpondAccount(typeof json?.account === 'string' && json.account ? json.account : null)
    if (typeof json?.setup_error?.message === 'string' && json.setup_error.message) {
      setIntegrationSetupErrors((current) => ({ ...current, spond: json.setup_error.message }))
    } else {
      setIntegrationSetupErrors((current) => ({ ...current, spond: undefined }))
    }
  }


  async function fetchTeamsStatus() {
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!accessToken) { setTeamsStatusResolved(true); setTeamsConnected(false); updateConnectionDisplayStatus('teams', false, false); return }
    const resp = await fetch('/api/integrations/teams/status', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!resp.ok) { setTeamsStatusFailed(true); setTeamsConnected(false); setStatusTone('error'); setStatus(language === 'no' ? 'Kunne ikke kontrollere Outlook Calendar-status' : 'Could not check Outlook Calendar status'); return }
    const json = await resp.json()
    setTeamsStatusResolved(true)
    setTeamsStatusFailed(false)
    setLocallyDisconnectedApps((current) => ({ ...current, teams: json?.connected === true ? false : current.teams }))
    setTeamsAccountConnected(json?.connected === true)
    updateConnectionDisplayStatus('teams', json?.connected === true)
    setTeamsConnected(modulesJson?.integration_selection_explicit === true ? frameUsesIntegration(modulesJson, 'teams') && json?.connected === true : json?.connected === true)
    setTeamsAccount(typeof json?.account === 'string' && json.account ? json.account : null)
    if (typeof json?.setup_error?.message === 'string' && json.setup_error.message) {
      setIntegrationSetupErrors((current) => ({ ...current, teams: json.setup_error.message }))
    } else {
      setIntegrationSetupErrors((current) => ({ ...current, teams: undefined }))
    }
  }


  async function fetchGoogleCalendarStatus() {
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!accessToken) { setGoogleStatusResolved(true); setGoogleConnected(false); updateConnectionDisplayStatus('google-calendar', false, false); return }
    const response = await fetch('/api/integrations/google-calendar/status', {
      headers: { Authorization: 'Bearer ' + accessToken },
      cache: 'no-store',
    })
    if (!response.ok) { setGoogleStatusFailed(true); setGoogleConnected(false); setStatusTone('error'); setStatus(language === 'no' ? 'Kunne ikke kontrollere Google Calendar-status' : 'Could not check Google Calendar status'); return }
    const json = await response.json()
    setGoogleStatusResolved(true)
    setGoogleStatusFailed(false)
    setLocallyDisconnectedApps(current => ({ ...current, 'google-calendar': json?.connected === true ? false : current['google-calendar'] }))
    setGoogleAccountConnected(json?.connected === true)
    updateConnectionDisplayStatus('google-calendar', json?.connected === true)
    setGoogleConnected(modulesJson?.integration_selection_explicit === true ? frameUsesIntegration(modulesJson, 'google-calendar') && json?.connected === true : json?.connected === true)
    setGoogleAccount(typeof json?.account === 'string' ? json.account : null)
    setIntegrationSetupErrors(current => ({ ...current, 'google-calendar': typeof json?.setup_error?.message === 'string' ? json.setup_error.message : undefined }))
  }

  async function fetchTodoistStatus() {
    const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!token) { setTodoistStatusResolved(true); setTodoistAccountConnected(false); updateConnectionDisplayStatus('todoist', false, false); return }
    const response = await fetch('/api/integrations/todoist/status', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    })
    if (!response.ok) { setTodoistStatusResolved(true); setTodoistStatusFailed(true); return }
    const json = await response.json()
    setTodoistAccountConnected(json?.connected === true)
    setTodoistAccount(typeof json?.account === 'string' ? json.account : null)
    setTodoistStatusResolved(true)
    setTodoistStatusFailed(false)
    setLocallyDisconnectedApps(current => ({ ...current, todoist: json?.connected === true ? false : current.todoist }))
    updateConnectionDisplayStatus('todoist', json?.connected === true)
    setIntegrationSetupErrors(current => ({ ...current, todoist: typeof json?.setup_error?.message === 'string' ? json.setup_error.message : undefined }))
  }

  async function fetchMicrosoftTodoStatus() {
    const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!token) {
      setMicrosoftTodoStatusResolved(true)
      setMicrosoftTodoAccountConnected(false)
      updateConnectionDisplayStatus('microsoft-todo', false, false)
      return
    }
    const response = await fetch('/api/integrations/microsoft-todo/status', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    })
    if (!response.ok) { setMicrosoftTodoStatusResolved(true); setMicrosoftTodoStatusFailed(true); return }
    const json = await response.json()
    setMicrosoftTodoAccountConnected(json?.connected === true)
    setMicrosoftTodoAccount(typeof json?.account === 'string' ? json.account : null)
    setMicrosoftTodoStatusResolved(true)
    setMicrosoftTodoStatusFailed(false)
    setLocallyDisconnectedApps(current => ({ ...current, 'microsoft-todo': json?.connected === true ? false : current['microsoft-todo'] }))
    updateConnectionDisplayStatus('microsoft-todo', json?.connected === true)
    setIntegrationSetupErrors(current => ({
      ...current,
      'microsoft-todo': typeof json?.setup_error?.message === 'string' ? json.setup_error.message : undefined,
    }))
  }

  async function fetchGoogleTasksStatus() {
    const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!token) {
      setGoogleTasksStatusResolved(true)
      setGoogleTasksAccountConnected(false)
      setGoogleTasksAccount(null)
      updateConnectionDisplayStatus('google-tasks', false, false)
      return
    }
    const response = await fetch('/api/integrations/google-tasks/status', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    })
    if (!response.ok) { setGoogleTasksStatusResolved(true); setGoogleTasksStatusFailed(true); return }
    const json = await response.json()
    setGoogleTasksEligible(json?.eligible === true)
    setGoogleTasksAccountConnected(json?.connected === true)
    setGoogleTasksAccount(typeof json?.account === 'string' ? json.account : null)
    setGoogleTasksStatusResolved(true)
    setGoogleTasksStatusFailed(false)
    setLocallyDisconnectedApps(current => ({ ...current, 'google-tasks': json?.connected === true ? false : current['google-tasks'] }))
    updateConnectionDisplayStatus('google-tasks', json?.connected === true)
    setIntegrationSetupErrors(current => ({
      ...current,
      'google-tasks': typeof json?.setup_error?.message === 'string' ? json.setup_error.message : undefined,
    }))
  }

  async function fetchFamilyWallStatus() {
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (!token) return
      const response = await fetch('/api/integrations/familywall/probe?mode=status', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
      if (!response.ok) return
      const json = await response.json()
      setFamilyWallEligible(json.eligible === true)
      setFamilyWallConnected(json.connected === true)
      updateConnectionDisplayStatus('familywall', json.connected === true)
    } finally { setFamilyWallStatusResolved(true) }
  }

  async function connectFamilyWall() {
    if (familyWallLoading || !familyWallEligible) return
    setFamilyWallLoading(true)
    setStatus(null)
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      if (!token || !activeDeviceId) throw new Error()
      sessionStorage.setItem('remind:familywall-oauth-device', activeDeviceId)
      sessionStorage.removeItem('remind:familywall-oauth-result')
      const response = await fetch('/api/integrations/familywall/probe', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
      const json = await response.json()
      if (!response.ok || typeof json.url !== 'string' || new URL(json.url).protocol !== 'https:') throw new Error()
      window.location.assign(json.url)
    } catch {
      setFamilyWallLoading(false)
      setStatusTone('error')
      setStatus(language === 'no' ? 'Kunne ikke koble til FamilyWall. Prøv igjen.' : 'Could not connect FamilyWall. Try again.')
    }
  }

  async function fetchCalendarLinkStatus() {
    const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!token) {
      setCalendarLinkConnected(false)
      setCalendarLinkFeeds([])
      setCalendarLinkStatusResolved(true)
      updateConnectionDisplayStatus('calendar-link', false, false)
      return
    }
    const response = await fetch('/api/integrations/calendar-link/status', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    })
    if (!response.ok) {
      setCalendarLinkStatusFailed(true)
      setCalendarLinkStatusResolved(true)
      return
    }
    const json = await response.json()
    const connected = json.connected === true
    setCalendarLinkFeeds(Array.isArray(json.feeds) ? json.feeds : [])
    setCalendarLinkConnected(connected)
    setCalendarLinkStatusResolved(true)
    setCalendarLinkStatusFailed(false)
    setLocallyDisconnectedApps(current => ({ ...current, 'calendar-link': connected ? false : current['calendar-link'] }))
    updateConnectionDisplayStatus('calendar-link', connected)
  }

  function legacyEnabledIntegrations(): ConnectAppKey[] {
    return [
      ...(spondAccountConnected ? ['spond' as const] : []),
      ...(teamsAccountConnected ? ['teams' as const] : []),
      ...(googleAccountConnected ? ['google-calendar' as const] : []),
      ...(calendarLinkConnected && frameUsesIntegration(modulesJson, 'calendar-link') ? ['calendar-link' as const] : []),
      ...(familyWallConnected && frameUsesIntegration(modulesJson, 'familywall') ? ['familywall' as const] : []),
      ...(todoistAccountConnected && frameUsesIntegration(modulesJson, 'todoist') ? ['todoist' as const] : []),
      ...(microsoftTodoAccountConnected && frameUsesIntegration(modulesJson, 'microsoft-todo') ? ['microsoft-todo' as const] : []),
      ...(googleTasksAccountConnected && frameUsesIntegration(modulesJson, 'google-tasks') ? ['google-tasks' as const] : []),
      ...(localEventsAccountConnected && localEventsStatusDeviceId === activeDeviceId ? ['local-events' as const] : []),
      ...(connectAppIsConnected(modulesJson, 'waste') || verifiedConnectionStatus.waste === true ? ['waste' as const] : []),
      ...(connectAppIsConnected(modulesJson, 'bonnetid') || verifiedConnectionStatus.bonnetid === true ? ['bonnetid' as const] : []),
    ]
  }

  function changeFrameIntegration(key: ConnectAppKey, config: Record<string, unknown>) {
    onIntegrationChanged?.(key, config, legacyEnabledIntegrations())
  }

  const localEventsResolvedForActiveDevice = !!activeDeviceId && localEventsStatusResolved && localEventsStatusDeviceId === activeDeviceId
  const legacyIntegrationDiscoveryPending = modulesJson?.integration_selection_explicit !== true && !(spondStatusResolved && teamsStatusResolved && googleStatusResolved && localEventsResolvedForActiveDevice)
  const providerDiscoveryFailed = spondStatusFailed || teamsStatusFailed || googleStatusFailed || localEventsStatusFailed

  useEffect(() => {
    if (!startup) return
    onOnboardingConnectionCheckChange?.(
      (!spondStatusResolved && !spondStatusFailed) ||
      (!teamsStatusResolved && !teamsStatusFailed) ||
      (!googleStatusResolved && !googleStatusFailed) ||
      (pendingTeamsEnableAfterOAuth && !teamsStatusFailed) ||
      (pendingGoogleEnableAfterOAuth && !googleStatusFailed),
    )
  }, [startup, onOnboardingConnectionCheckChange, spondStatusResolved, spondStatusFailed, teamsStatusResolved, teamsStatusFailed, googleStatusResolved, googleStatusFailed, pendingTeamsEnableAfterOAuth, pendingGoogleEnableAfterOAuth])

  function retryProviderDiscovery() {
    setStatus(null)
    if (!spondStatusResolved) void fetchSpondStatus().catch(() => setSpondStatusFailed(true))
    if (!teamsStatusResolved) void fetchTeamsStatus().catch(() => setTeamsStatusFailed(true))
    if (!googleStatusResolved) void fetchGoogleCalendarStatus().catch(() => setGoogleStatusFailed(true))
    if (!todoistStatusResolved) void fetchTodoistStatus().catch(() => { setTodoistStatusFailed(true); setTodoistStatusResolved(true) })
    if (!microsoftTodoStatusResolved) void fetchMicrosoftTodoStatus().catch(() => { setMicrosoftTodoStatusFailed(true); setMicrosoftTodoStatusResolved(true) })
    if (!googleTasksStatusResolved) void fetchGoogleTasksStatus().catch(() => { setGoogleTasksStatusFailed(true); setGoogleTasksStatusResolved(true) })
    if (!calendarLinkStatusResolved) void fetchCalendarLinkStatus().catch(() => { setCalendarLinkStatusFailed(true); setCalendarLinkStatusResolved(true) })
    if (!localEventsResolvedForActiveDevice && activeDeviceId) void fetchLocalEventsStatus(activeDeviceId, localEventsRequestGenerationRef.current).catch(() => setLocalEventsStatusFailed(true))
  }

  async function connectTodoist() {
    if (todoistLoading) return
    const setupError = integrationSetupErrors.todoist
    if (setupError) { setStatusTone('error'); setStatus(setupError); return }
    setTodoistLoading(true)
    setStatus(null)
    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!token || !activeDeviceId) throw new Error(language === 'no' ? 'Logg inn og velg ramme først' : 'Sign in and select a frame first')
      sessionStorage.setItem('remind:todoist-oauth-device', activeDeviceId)
      sessionStorage.removeItem('remind:todoist-oauth-result')
      const response = await fetch('/api/integrations/todoist/connect', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Could not start Todoist authorization')
      window.location.assign(payload.url)
    } catch (error) {
      setStatusTone('error')
      setStatus(error instanceof Error ? error.message : 'Todoist connection failed')
      setTodoistLoading(false)
    }
  }

  async function connectMicrosoftTodo() {
    if (microsoftTodoLoading) return
    const setupError = integrationSetupErrors['microsoft-todo']
    if (setupError) { setStatusTone('error'); setStatus(setupError); return }
    setMicrosoftTodoLoading(true)
    setStatus(null)
    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!token || !activeDeviceId) throw new Error(language === 'no' ? 'Logg inn og velg ramme først' : 'Sign in and select a frame first')
      sessionStorage.setItem('remind:microsoft-todo-oauth-device', activeDeviceId)
      sessionStorage.removeItem('remind:microsoft-todo-oauth-result')
      const response = await fetch('/api/integrations/microsoft-todo/connect', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'x-remind-timezone': Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Oslo' },
        cache: 'no-store',
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Could not start Microsoft To Do authorization')
      window.location.assign(payload.url)
    } catch (error) {
      setStatusTone('error')
      setStatus(error instanceof Error ? error.message : 'Microsoft To Do connection failed')
      setMicrosoftTodoLoading(false)
    }
  }

  async function connectGoogleTasks() {
    if (googleTasksLoading || !googleTasksEligible) return
    const setupError = integrationSetupErrors['google-tasks']
    if (setupError) { setStatusTone('error'); setStatus(setupError); return }
    setGoogleTasksLoading(true)
    setStatus(null)
    try {
      const token = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!token || !activeDeviceId) throw new Error(language === 'no' ? 'Logg inn og velg ramme først' : 'Sign in and select a frame first')
      sessionStorage.setItem('remind:google-tasks-oauth-device',activeDeviceId)
      sessionStorage.removeItem('remind:google-tasks-oauth-result')
      const response = await fetch('/api/integrations/google-tasks/connect',{
        method:'POST',headers:{Authorization:'Bearer '+token,'x-remind-timezone':Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Oslo'},
        cache:'no-store',
      })
      const payload = await response.json().catch(() => ({}))
      if(!response.ok || !payload.url) throw new Error(payload.error || 'Could not start Google Tasks authorization')
      window.location.assign(payload.url)
    }catch(error){
      setStatusTone('error')
      setStatus(error instanceof Error ? error.message : 'Google Tasks connection failed')
      setGoogleTasksLoading(false)
    }
  }

  async function connectGoogleCalendar() {
    if (googleLoading || googleConnected) return
    if (integrationSetupErrors['google-calendar']) {
      setStatusTone('error')
      setStatus(integrationSetupErrors['google-calendar'] || '')
      return
    }
    setGoogleLoading(true)
    setStatus(null)
    trackProductEvent({ event: 'connection_started', surface: 'connect', metadata: { provider: 'google-calendar' } })
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å koble til Google Calendar' : 'Sign in to connect Google Calendar')
      if (!activeDeviceId) throw new Error(language === 'no' ? 'Velg en ramme først' : 'Select a frame first')
      sessionStorage.setItem('remind:google-oauth-device', activeDeviceId)
      const response = await fetch('/api/integrations/google-calendar/connect', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + accessToken, 'x-remind-timezone': Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Oslo' },
        cache: 'no-store',
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.url) throw new Error(result?.error || 'Could not start Google Calendar sign-in')
      window.location.assign(result.url)
    } catch (error) {
      setStatusTone('error')
      setStatus(error instanceof Error ? error.message : 'Could not connect Google Calendar')
      trackProductEvent({ event: 'connection_failed', surface: 'connect', metadata: { provider: 'google-calendar' } })
      setGoogleLoading(false)
    }
  }

  async function connectTeams() {
    if (teamsLoading || teamsConnected) return
    const teamsSetupError = integrationSetupErrors.teams
    if (teamsSetupError) {
      setStatusTone('error')
      setStatus(teamsSetupError)
      return
    }
    setTeamsLoading(true)
    trackProductEvent({ event: 'connection_started', surface: 'settings', metadata: { provider: 'teams' } })
    setStatus(null)
    setStatusTone('info')
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å koble til Outlook Calendar' : 'Sign in to connect Outlook Calendar')
      if (!activeDeviceId) throw new Error(language === 'no' ? 'Velg en frame først' : 'Select a frame first')
      sessionStorage.setItem('remind:teams-oauth-device', activeDeviceId)
      sessionStorage.removeItem('remind:teams-oauth-result')
      const params = new URLSearchParams({ access_token: accessToken })
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (timeZone) params.set('tz', timeZone)
      window.location.href = `/api/integrations/teams/connect?${params.toString()}`
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      setTeamsLoading(false)
      trackProductEvent({ event: 'connection_failed', surface: 'settings', metadata: { provider: 'teams' } })
      setStatusTone('error')
      setStatus(message || (language === 'no' ? 'Kunne ikke starte Outlook Calendar-tilkobling' : 'Could not start Outlook Calendar connection'))
    }
  }

  async function connectSpond() {
    const username = spondUsername.trim()
    if (!username || !spondPassword || spondLoading) return
    const spondSetupError = integrationSetupErrors.spond
    if (spondSetupError) {
      setStatusTone('error')
      setStatus(spondSetupError)
      return
    }
    setSpondLoading(true)
    trackProductEvent({ event: 'connection_started', surface: 'settings', metadata: { provider: 'spond' } })
    setStatus(null)
    setStatusTone('info')
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      const resp = await fetch('/api/integrations/spond/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ username, password: spondPassword }),
      })
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) throw new Error(json?.error || 'Failed to connect Spond')
      setLocallyDisconnectedApps((current) => ({ ...current, spond: false }))
      setSpondConnected(true)
      setSpondAccountConnected(true)
      updateConnectionDisplayStatus('spond', true)
      changeFrameIntegration('spond', { enabled: true })
      setSpondAccount(typeof json?.account === 'string' && json.account ? json.account : username)
      setSpondPassword('')
      setSpondModalOpen(false)
      setStatusTone('success')
      setStatus(language === 'no' ? 'Spond er tilkoblet' : 'Spond connected')
      trackProductEvent({ event: 'connection_completed', surface: 'settings', metadata: { provider: 'spond' } })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      trackProductEvent({ event: 'connection_failed', surface: 'settings', metadata: { provider: 'spond' } })
      setStatusTone('error')
      setStatus(message || (language === 'no' ? 'Kunne ikke koble til Spond' : 'Could not connect Spond'))
    } finally {
      setSpondLoading(false)
    }
  }


  async function fetchLocalEventsStatus(deviceId: string, requestGeneration: number) {
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    if (!accessToken || !deviceId) {
      updateConnectionDisplayStatus('local-events', false, false)
      setLocalEventsSavedArea(null)
      setLocalEventsCanManage(false)
      setLocalEventsStatusResolved(true)
      return
    }
    const resp = await fetch(`/api/integrations/local-events/status?deviceId=${encodeURIComponent(deviceId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
    if (requestGeneration !== localEventsRequestGenerationRef.current || deviceId !== activeConnectDeviceIdRef.current) return
    if (!resp.ok) { setLocalEventsStatusFailed(true); setStatusTone('error'); setStatus(language === 'no' ? 'Kunne ikke kontrollere status for lokale arrangementer' : 'Could not check Local Events status'); return }
    const json = await resp.json()
    if (requestGeneration !== localEventsRequestGenerationRef.current || deviceId !== activeConnectDeviceIdRef.current) return
    setLocalEventsStatusDeviceId(deviceId)
    setLocalEventsStatusResolved(true)
    setLocalEventsStatusFailed(false)
    const area = normalizeLocalEventAreaPreference(json?.areaPreference)
    setLocalEventsAccountConnected(json?.connected === true)
    setLocalEventsSyncIssue(json?.syncPending ? (json?.syncError || (language === 'no' ? 'Arrangementskilden oppdateres ikke ennå' : 'Events source not updating yet')) : null)
    // This endpoint validates the selected frame's connection itself; do not
    // render it disconnected while main-tab frame settings hydrate.
    const enabled = json?.connected === true && !!area && (!startup || frameUsesIntegration(modulesJson, 'local-events'))
    setLocalEventsSavedArea(enabled ? area : null)
    updateConnectionDisplayStatus('local-events', enabled)
    setLocalEventsCanManage(json?.canManage === true)
    if (area) setLocalEventsDraftArea(area)
    // A stored connection is not the same as a successful Events import.
    // Surface the actual upstream failure on later visits, not only on connect.
    if (json?.connected === true && json?.syncPending && typeof json?.syncError === 'string') {
      setStatusTone('info')
      setStatus(json.syncError)
    }
  }

  // All-Norway official place search. Debounce to avoid hammering Kartverket.
  useEffect(() => {
    if (!localEventsOpen || localEventsSearch.trim().length < 2) {
      setLocalEventsPlaceResults([])
      setLocalEventsPlaceSearchError('')
      return
    }
    const controller = new AbortController()
    const handle = window.setTimeout(async () => {
      try {
        const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
        if (!accessToken || controller.signal.aborted) return
        const response = await fetch(`/api/integrations/local-events/places?q=${encodeURIComponent(localEventsSearch.trim())}`, {
          headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal,
        })
        if (!response.ok) throw new Error('Place search failed')
        const payload = await response.json()
        if (!controller.signal.aborted) { setLocalEventsPlaceResults(Array.isArray(payload.places) ? payload.places : []); setLocalEventsPlaceSearchError('') }
      } catch {
        if (!controller.signal.aborted) { setLocalEventsPlaceResults([]); setLocalEventsPlaceSearchError(language === 'no' ? 'Stedsøk er ikke tilgjengelig akkurat nå' : 'Place search is unavailable') }
      }
    }, 300)
    return () => { window.clearTimeout(handle); controller.abort() }
  }, [localEventsOpen, localEventsSearch, language])

  async function connectLocalEvents() {
    if (localEventsLoading) return
    const connectingDeviceId = activeDeviceId
    // A discovery request started while this integration was still disabled
    // must never overwrite the explicit connection that follows it.
    const connectionGeneration = ++localEventsRequestGenerationRef.current
    setLocalEventsLoading(true)
    setStatus(null)
    setStatusTone('info')
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å koble til lokale arrangementer' : 'Sign in to connect Local Events')
      if (!connectingDeviceId) throw new Error(language === 'no' ? 'Velg en frame først' : 'Select a frame first')
      // Startup frames can be connected before their initial settings row is
      // complete. The production endpoint remains the authority for membership.
      if (!startup && !localEventsCanManage) throw new Error(language === 'no' ? 'Du har ikke tilgang til å administrere denne framen' : 'You do not have permission to manage this frame')
      const areaPreference = normalizeLocalEventAreaPreference(localEventsDraftArea)
      if (!areaPreference || typeof areaPreference.latitude !== 'number') throw new Error(language === 'no' ? 'Velg et sted fra søkeresultatene først' : 'Select a location from the search results')
      const resp = await fetch('/api/integrations/local-events/connect', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ deviceId: connectingDeviceId, areaPreference }) })
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) throw new Error(json?.error || 'Could not connect Local Events')
      if (connectionGeneration !== localEventsRequestGenerationRef.current || connectingDeviceId !== activeConnectDeviceIdRef.current) return
      const saved = normalizeLocalEventAreaPreference(json?.areaPreference) || areaPreference
      setLocalEventsSavedArea(saved)
      setLocalEventsAccountConnected(true)
      updateConnectionDisplayStatus('local-events', true)
      setLocalEventsStatusDeviceId(connectingDeviceId)
      setLocalEventsStatusResolved(true)
      setLocalEventsStatusFailed(false)
      setLocalEventsCanManage(true)
      changeFrameIntegration('local-events', { enabled: true, areaPreference: saved })
      setLocalEventsDraftArea(saved)
      setLocalEventsOpen(false)
      setLocallyDisconnectedApps((current) => ({ ...current, 'local-events': false }))
      setLocalEventsSyncIssue(json?.syncPending ? (json?.syncError || 'Awaiting event source') : null)
      if (json?.syncPending) {
        setStatusTone('info')
        setStatus(json?.syncError || (language === 'no' ? 'Lokale arrangementer er tilkoblet. Oppdatering prøves igjen automatisk.' : 'Local Events connected. Refresh will retry automatically.'))
      } else {
        setStatusTone('success')
        setStatus(json?.zeroEvents ? 'Connected. No upcoming events were found right now.' : (language === 'no' ? 'Lokale arrangementer er tilkoblet' : 'Local Events connected'))
      }
      window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    } catch (error: unknown) {
      setStatusTone('error')
      setStatus(error instanceof Error && error.message ? error.message : 'Could not connect Local Events. Please try again.')
    } finally {
      setLocalEventsLoading(false)
    }
  }

  async function disconnectLocalEvents() {
    if (localEventsLoading) return
    setLocalEventsLoading(true)
    setDisconnectingApp('local-events')
    setStatus(null)
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å koble fra lokale arrangementer' : 'Sign in to disconnect Local Events')
      if (!activeDeviceId) throw new Error(language === 'no' ? 'Velg en frame først' : 'Select a frame first')
      if (!localEventsCanManage) throw new Error(language === 'no' ? 'Du har ikke tilgang til å administrere denne framen' : 'You do not have permission to manage this frame')
      const resp = await fetch('/api/integrations/local-events/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ deviceId: activeDeviceId }) })
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) throw new Error(json?.error || 'Could not disconnect Local Events')
      setLocalEventsSavedArea(null)
      setLocalEventsAccountConnected(false)
      updateConnectionDisplayStatus('local-events', false)
      setLocalEventsSyncIssue(null)
      changeFrameIntegration('local-events', { enabled: false })
      setLocalEventsDraftArea(DEFAULT_LOCAL_EVENT_AREA)
      setLocalEventsOpen(false)
      setDisconnectConfirmApp(null)
      setLocallyDisconnectedApps((current) => ({ ...current, 'local-events': true }))
      setStatusTone('success')
      setStatus(language === 'no' ? 'Lokale arrangementer er frakoblet' : 'Local Events disconnected')
      window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    } catch (error: unknown) {
      setDisconnectConfirmApp(null)
      setStatusTone('error')
      setStatus(error instanceof Error && error.message ? error.message : 'Could not disconnect Local Events')
    } finally {
      setLocalEventsLoading(false)
      setDisconnectingApp(null)
    }
  }

  async function disconnectIntegration(provider: DisconnectableConnectAppKey) {
    const appName = INTEGRATION_CATALOGUE.find(app => app.key === provider)?.name[language] || provider
    const setProviderLoading = provider === 'google-tasks' ? setGoogleTasksLoading : provider === 'teams' ? setTeamsLoading : provider === 'google-calendar' ? setGoogleLoading : provider === 'todoist' ? setTodoistLoading : provider === 'microsoft-todo' ? setMicrosoftTodoLoading : provider === 'spond' ? setSpondLoading : null
    if (disconnectingApp === provider) return
    setProviderLoading?.(true)
    setDisconnectingApp(provider)
    setStatus(null)
    setStatusTone('info')
    try {
      const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å koble fra appen' : 'Sign in to disconnect this app')
      const resp = await fetch(provider === 'familywall' ? '/api/integrations/familywall/probe?mode=disconnect' : `/api/integrations/${provider}/disconnect`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) throw new Error(json?.error || `Failed to disconnect ${appName}`)
      if (provider === 'teams') {
        setTeamsConnected(false)
        setTeamsAccountConnected(false)
        changeFrameIntegration('teams', { enabled: false })
        setTeamsAccount(null)
      } else if (provider === 'google-calendar') {
        setGoogleConnected(false)
        setGoogleAccountConnected(false)
        changeFrameIntegration('google-calendar', { enabled: false })
        setGoogleAccount(null)
      } else if (provider === 'familywall') {
        setFamilyWallConnected(false)
        changeFrameIntegration('familywall', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'calendar-link') {
        setCalendarLinkConnected(false)
        setCalendarLinkFeeds([])
        setCalendarLinkOpen(false)
        changeFrameIntegration('calendar-link', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'google-tasks') {
        setGoogleTasksAccountConnected(false)
        setGoogleTasksAccount(null)
        changeFrameIntegration('google-tasks', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'microsoft-todo') {
        setMicrosoftTodoAccountConnected(false)
        setMicrosoftTodoAccount(null)
        changeFrameIntegration('microsoft-todo', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'todoist') {
        setTodoistAccountConnected(false)
        setTodoistAccount(null)
        changeFrameIntegration('todoist', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'spond') {
        setSpondConnected(false)
        setSpondAccountConnected(false)
        changeFrameIntegration('spond', { enabled: false })
        setSpondAccount(null)
      } else if (provider === 'waste') {
        setWasteConnected(false)
        changeFrameIntegration('waste', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      } else if (provider === 'bonnetid') {
        setBonnetidConnected(false)
        setBonnetidCity(null)
        changeFrameIntegration('bonnetid', { enabled: false })
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      }
      updateConnectionDisplayStatus(provider, false)
      setLocallyDisconnectedApps((current) => ({ ...current, [provider]: true }))
      setDisconnectConfirmApp(null)
      setStatusTone('success')
      setStatus(language === 'no' ? `${appName} er frakoblet` : `${appName} disconnected`)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      setStatusTone('error')
      setStatus(message || (language === 'no' ? `Kunne ikke koble fra ${appName}` : `Could not disconnect ${appName}`))
    } finally {
      setProviderLoading?.(false)
      setDisconnectingApp(null)
    }
  }

  useEffect(() => {
    void Promise.allSettled([fetchSpondStatus(), fetchTeamsStatus(), fetchGoogleCalendarStatus(), fetchTodoistStatus(), fetchMicrosoftTodoStatus(), fetchGoogleTasksStatus(), fetchCalendarLinkStatus()]).then(results => {
      if (results[0].status === 'rejected') setSpondStatusFailed(true)
      if (results[1].status === 'rejected') setTeamsStatusFailed(true)
      if (results[2].status === 'rejected') setGoogleStatusFailed(true)
      if (results[3].status === 'rejected') { setTodoistStatusFailed(true); setTodoistStatusResolved(true) }
      if (results[4].status === 'rejected') { setMicrosoftTodoStatusFailed(true); setMicrosoftTodoStatusResolved(true) }
      if (results[5].status === 'rejected') { setGoogleTasksStatusFailed(true); setGoogleTasksStatusResolved(true) }
      if (results[6].status === 'rejected') { setCalendarLinkStatusFailed(true); setCalendarLinkStatusResolved(true) }
    })
    void fetchFamilyWallStatus().catch(() => setFamilyWallStatusResolved(true))
    const params = new URLSearchParams(window.location.search)
    if (params.get('familywall') === 'connected') {
      sessionStorage.setItem('remind:familywall-oauth-result', 'connected')
      setPendingFamilyWallEnable(true)
    } else if (params.get('familywall') === 'error') {
      sessionStorage.removeItem('remind:familywall-oauth-result')
      sessionStorage.removeItem('remind:familywall-oauth-device')
      setPendingFamilyWallEnable(false)
      setStatusTone('error')
      setStatus(language === 'no' ? 'Kunne ikke koble til FamilyWall. Prøv igjen.' : 'Could not connect FamilyWall. Try again.')
    }
    if (initialTeamsOAuthStatus === 'connected') {
      sessionStorage.setItem('remind:teams-oauth-result', 'connected')
    } else if (initialTeamsOAuthStatus === 'error') {
      sessionStorage.removeItem('remind:teams-oauth-device')
      sessionStorage.removeItem('remind:teams-oauth-result')
      setPendingTeamsEnableAfterOAuth(false)
    }
    if (initialGoogleOAuthStatus === 'connected') {
      sessionStorage.setItem('remind:google-oauth-result', 'connected')
    } else if (initialGoogleOAuthStatus === 'error') {
      trackProductEvent({ event: 'connection_failed', surface: 'connect', metadata: { provider: 'google-calendar', errorType: initialGoogleError } })
      sessionStorage.removeItem('remind:google-oauth-result')
      sessionStorage.removeItem('remind:google-oauth-device')
      setPendingGoogleEnableAfterOAuth(false)
    }
    if (initialTodoistOAuthStatus === 'connected') {
      sessionStorage.setItem('remind:todoist-oauth-result', 'connected')
    } else if (initialTodoistOAuthStatus === 'error') {
      sessionStorage.removeItem('remind:todoist-oauth-result')
      sessionStorage.removeItem('remind:todoist-oauth-device')
      setPendingTodoistEnableAfterOAuth(false)
    }
    if (initialGoogleTasksOAuthStatus === 'connected') {
      sessionStorage.setItem('remind:google-tasks-oauth-result', 'connected')
    } else if (initialGoogleTasksOAuthStatus === 'error') {
      sessionStorage.removeItem('remind:google-tasks-oauth-result')
      sessionStorage.removeItem('remind:google-tasks-oauth-device')
      setPendingGoogleTasksEnableAfterOAuth(false)
    }
    if (initialMicrosoftTodoOAuthStatus === 'connected') {
      sessionStorage.setItem('remind:microsoft-todo-oauth-result', 'connected')
    } else if (initialMicrosoftTodoOAuthStatus === 'error') {
      sessionStorage.removeItem('remind:microsoft-todo-oauth-result')
      sessionStorage.removeItem('remind:microsoft-todo-oauth-device')
      setPendingMicrosoftTodoEnableAfterOAuth(false)
    }
    if (params.has('teams') || params.has('google_calendar') || params.has('todoist') || params.has('microsoft_todo') || params.has('google_tasks') || params.has('familywall')) window.history.replaceState({}, '', window.location.pathname)
    // Run OAuth callback handling once: functions and URL state intentionally reflect the initial page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const initiatingDeviceId = sessionStorage.getItem('remind:teams-oauth-device')
    const storedResult = sessionStorage.getItem('remind:teams-oauth-result')
    setPendingTeamsEnableAfterOAuth(!!activeDeviceId && initiatingDeviceId === activeDeviceId && storedResult === 'connected')
  }, [activeDeviceId])

  useEffect(() => {
    const initiatingDeviceId = sessionStorage.getItem('remind:google-oauth-device')
    const result = sessionStorage.getItem('remind:google-oauth-result')
    setPendingGoogleEnableAfterOAuth(!!activeDeviceId && initiatingDeviceId === activeDeviceId && result === 'connected')
  }, [activeDeviceId])

  useEffect(() => {
    const device = sessionStorage.getItem('remind:google-tasks-oauth-device')
    const result = sessionStorage.getItem('remind:google-tasks-oauth-result')
    setPendingGoogleTasksEnableAfterOAuth(!!activeDeviceId && device === activeDeviceId && result === 'connected')
  }, [activeDeviceId])

  useEffect(() => {
    const device = sessionStorage.getItem('remind:microsoft-todo-oauth-device')
    const result = sessionStorage.getItem('remind:microsoft-todo-oauth-result')
    setPendingMicrosoftTodoEnableAfterOAuth(!!activeDeviceId && device === activeDeviceId && result === 'connected')
  }, [activeDeviceId])

  useEffect(() => {
    const device = sessionStorage.getItem('remind:todoist-oauth-device')
    const result = sessionStorage.getItem('remind:todoist-oauth-result')
    setPendingTodoistEnableAfterOAuth(!!activeDeviceId && device === activeDeviceId && result === 'connected')
  }, [activeDeviceId])

  useEffect(() => {
    if (spondStatusResolved) {
      setSpondConnected(
        spondAccountConnected &&
        (modulesJson?.integration_selection_explicit !== true || frameUsesIntegration(modulesJson, 'spond')),
      )
    }
    if (teamsStatusResolved) {
      setTeamsConnected(
        teamsAccountConnected &&
        (modulesJson?.integration_selection_explicit !== true || frameUsesIntegration(modulesJson, 'teams')),
      )
    }
    if (googleStatusResolved) {
      setGoogleConnected(googleAccountConnected &&
        (modulesJson?.integration_selection_explicit !== true || frameUsesIntegration(modulesJson, 'google-calendar')))
    }
  }, [activeDeviceId, modulesJson, spondStatusResolved, spondAccountConnected, teamsStatusResolved, teamsAccountConnected, googleStatusResolved, googleAccountConnected])

  // Credential connection is now the only on/off control. A previously disabled
  // per-frame provider must become active once its saved frame settings are loaded.
  // Repair one provider per render so each change uses the latest modules snapshot.
  useEffect(() => {
    // During first-time setup, existing account credentials must never opt a new frame in automatically.
    if (startup || !frameSettingsReady || !activeDeviceId || legacyIntegrationDiscoveryPending) return
    if (pendingTeamsEnableAfterOAuth || pendingGoogleEnableAfterOAuth || pendingTodoistEnableAfterOAuth || pendingMicrosoftTodoEnableAfterOAuth || pendingGoogleTasksEnableAfterOAuth || pendingFamilyWallEnable) return

    // Match the authoritative Connect badge, not the display-only cache.
    // Every supported account provider must be eligible and verified before repair.
    const legacyDisabledProvider = ([
      ['teams', true],
      ['google-calendar', true],
      ['spond', true],
      ['calendar-link', true],
      ['todoist', true],
      ['microsoft-todo', true],
      ['google-tasks', googleTasksEligible],
      ['familywall', familyWallEligible],
      ['waste', true],
      ['bonnetid', true],
    ] as const).find(([key, eligible]) => eligible && verifiedConnectionStatus[key] === true &&
      !locallyDisconnectedApps[key] && (modulesJson?.integration_selection_explicit === true
        ? !frameUsesIntegration(modulesJson, key)
        // Legacy feeds implicitly include the older providers, but the newer
        // task providers and FamilyWall require an actual enabled flag.
        : (key === 'todoist' || key === 'microsoft-todo' || key === 'google-tasks' || key === 'familywall') && modulesRecordFromUnknown(modulesRecordFromUnknown(modulesJson?.integrations)[key]).enabled !== true))

    if (legacyDisabledProvider) changeFrameIntegration(legacyDisabledProvider[0], { enabled: true })
    // changeFrameIntegration is scoped to the current render; modulesJson changes when
    // the parent persists the repaired integration state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId, frameSettingsReady, startup, modulesJson, legacyIntegrationDiscoveryPending, pendingTeamsEnableAfterOAuth, pendingGoogleEnableAfterOAuth, pendingTodoistEnableAfterOAuth, pendingMicrosoftTodoEnableAfterOAuth, pendingGoogleTasksEnableAfterOAuth, pendingFamilyWallEnable, verifiedConnectionStatus, locallyDisconnectedApps, googleTasksEligible, familyWallEligible])

  useEffect(() => {
    if (!pendingTeamsEnableAfterOAuth || !teamsStatusResolved || !teamsAccountConnected) return
    if (!startup && !frameSettingsReady) return
    if (modulesJson?.integration_selection_explicit !== true && legacyIntegrationDiscoveryPending) return
    setTeamsConnected(true)
    setStatusTone('success')
    setStatus(language === 'no' ? 'Outlook Calendar er tilkoblet' : 'Outlook Calendar connected')
    setOutlookCalendarOpen(true)
    changeFrameIntegration('teams', { enabled: true })
    sessionStorage.removeItem('remind:teams-oauth-device')
    sessionStorage.removeItem('remind:teams-oauth-result')
    setPendingTeamsEnableAfterOAuth(false)
    // One-time OAuth completion, using the current render's frame selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTeamsEnableAfterOAuth, teamsStatusResolved, teamsAccountConnected, startup, frameSettingsReady, legacyIntegrationDiscoveryPending, modulesJson?.integration_selection_explicit, language])

  useEffect(() => {
    if (!pendingGoogleEnableAfterOAuth || !googleStatusResolved || !googleAccountConnected) return
    if (!startup && !frameSettingsReady) return
    if (modulesJson?.integration_selection_explicit !== true && legacyIntegrationDiscoveryPending) return
    setGoogleConnected(true)
    setGoogleCalendarOpen(true)
    trackProductEvent({ event: 'connection_completed', surface: 'connect', metadata: { provider: 'google-calendar' } })
    changeFrameIntegration('google-calendar', { enabled: true })
    setStatusTone('success')
    setStatus(language === 'no' ? 'Google Calendar er tilkoblet' : 'Google Calendar connected')
    sessionStorage.removeItem('remind:google-oauth-device')
    sessionStorage.removeItem('remind:google-oauth-result')
    setPendingGoogleEnableAfterOAuth(false)
    window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    // Activation is a one-time OAuth completion action; changeFrameIntegration intentionally follows this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingGoogleEnableAfterOAuth, googleStatusResolved, googleAccountConnected, startup, frameSettingsReady, legacyIntegrationDiscoveryPending, modulesJson?.integration_selection_explicit, language])

  useEffect(() => {
    if (!pendingGoogleTasksEnableAfterOAuth || !googleTasksStatusResolved || !googleTasksAccountConnected || !googleTasksEligible) return
    if (!startup && !frameSettingsReady) return
    if (modulesJson?.integration_selection_explicit !== true && legacyIntegrationDiscoveryPending) return
    changeFrameIntegration('google-tasks', { enabled: true })
    updateConnectionDisplayStatus('google-tasks', true)
    setStatusTone('success')
    setStatus(language === 'no' ? 'Google Tasks er tilkoblet' : 'Google Tasks connected')
    sessionStorage.removeItem('remind:google-tasks-oauth-device')
    sessionStorage.removeItem('remind:google-tasks-oauth-result')
    setPendingGoogleTasksEnableAfterOAuth(false)
    window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingGoogleTasksEnableAfterOAuth, googleTasksStatusResolved, googleTasksAccountConnected, startup, frameSettingsReady, googleTasksEligible, legacyIntegrationDiscoveryPending, modulesJson?.integration_selection_explicit, language])

  useEffect(() => {
    if (!pendingMicrosoftTodoEnableAfterOAuth || !microsoftTodoStatusResolved || !microsoftTodoAccountConnected) return
    if (!startup && !frameSettingsReady) return
    if (modulesJson?.integration_selection_explicit !== true && legacyIntegrationDiscoveryPending) return
    changeFrameIntegration('microsoft-todo', { enabled: true })
    updateConnectionDisplayStatus('microsoft-todo', true)
    setStatusTone('success')
    setStatus(language === 'no' ? 'Microsoft To Do er tilkoblet' : 'Microsoft To Do connected')
    sessionStorage.removeItem('remind:microsoft-todo-oauth-device')
    sessionStorage.removeItem('remind:microsoft-todo-oauth-result')
    setPendingMicrosoftTodoEnableAfterOAuth(false)
    window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    // One-time activation after server has confirmed OAuth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingMicrosoftTodoEnableAfterOAuth, microsoftTodoStatusResolved, microsoftTodoAccountConnected, startup, frameSettingsReady, legacyIntegrationDiscoveryPending, modulesJson?.integration_selection_explicit, language])

  useEffect(() => {
    if (!pendingTodoistEnableAfterOAuth || !todoistStatusResolved || !todoistAccountConnected) return
    if (!startup && !frameSettingsReady) return
    if (modulesJson?.integration_selection_explicit !== true && legacyIntegrationDiscoveryPending) return
    changeFrameIntegration('todoist', { enabled: true })
    updateConnectionDisplayStatus('todoist', true)
    setStatusTone('success')
    setStatus(language === 'no' ? 'Todoist er tilkoblet' : 'Todoist connected')
    sessionStorage.removeItem('remind:todoist-oauth-device')
    sessionStorage.removeItem('remind:todoist-oauth-result')
    setPendingTodoistEnableAfterOAuth(false)
    window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    // Enable the specific frame only after successful OAuth verification.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTodoistEnableAfterOAuth, todoistStatusResolved, todoistAccountConnected, startup, frameSettingsReady, legacyIntegrationDiscoveryPending, modulesJson?.integration_selection_explicit, language])

  useEffect(() => {
    const requestGeneration = ++localEventsRequestGenerationRef.current
    setLocalEventsStatusResolved(false)
    setLocalEventsStatusFailed(false)
    setLocalEventsAccountConnected(false)
    setLocalEventsSavedArea(null)
    setLocalEventsCanManage(false)
    setLocalEventsStatusDeviceId(null)
    if (!activeDeviceId) return
    void fetchLocalEventsStatus(activeDeviceId, requestGeneration).catch(() => {
      if (requestGeneration !== localEventsRequestGenerationRef.current || activeDeviceId !== activeConnectDeviceIdRef.current) return
      setStatusTone('error')
      setStatus(language === 'no' ? 'Kunne ikke kontrollere status for lokale arrangementer' : 'Could not check Local Events status')
      setLocalEventsStatusFailed(true)
    })
  }, [activeDeviceId])
  useEffect(() => {
    if (!pendingFamilyWallEnable || !familyWallStatusResolved || !familyWallConnected || !familyWallEligible || !activeDeviceId || !frameSettingsReady) return
    if (sessionStorage.getItem('remind:familywall-oauth-device') !== activeDeviceId) return
    if (legacyIntegrationDiscoveryPending) return
    changeFrameIntegration('familywall', { enabled: true })
    updateConnectionDisplayStatus('familywall', true)
    sessionStorage.removeItem('remind:familywall-oauth-device')
    sessionStorage.removeItem('remind:familywall-oauth-result')
    setPendingFamilyWallEnable(false)
    window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
    // One-time completion, following the existing OAuth activation pattern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFamilyWallEnable, familyWallStatusResolved, familyWallConnected, familyWallEligible, activeDeviceId, frameSettingsReady, legacyIntegrationDiscoveryPending])

  const apps = INTEGRATION_CATALOGUE.map(definition => (definition.key === 'google-tasks' && googleTasksEligible) || (definition.key === 'familywall' && familyWallEligible)
      ? { ...definition, connectable: true, status: definition.key === 'familywall' ? 'experimental' as const : 'available' as const } : definition)
    .map(definition => definition.key === 'meldinga' && !startup && (meldingaCurrent?.available || meldingaCurrent?.connected)
      ? { ...definition, connectable: true, status: 'available' as const, description: { en: 'Connect Meldinga to your surf forecast. Rating enhancement will follow after validation.', no: 'Koble Meldinga til surfevarselet. Ratingforbedring aktiveres etter validering.' } } : definition)
    .filter(definition => !startup || (definition.connectable && (definition.status === 'available' || definition.key === 'spond' || definition.key === 'familywall')))
    .filter(definition => startup || integrationMatchesModule(definition, moduleFilter))
    .filter(definition => startup || integrationMatchesSearch(definition, connectSearch))
    .map(definition => ({
    ...definition,
    name: definition.name[language],
    description: definition.description[language],
  }))

  function getAppConnected(app: { key: ConnectAppKey; connectable: boolean }) {
    if (app.key === 'meldinga') return meldingaCurrent?.connected === true
    // Server-side authorization is the single source of truth on the Connect tab.
    // A frame's Reminders-module selection must not make an authorized app look disconnected.
    const accountConnected = app.key === 'spond' ? spondAccountConnected
      : app.key === 'teams' ? teamsAccountConnected
      : app.key === 'google-calendar' ? googleAccountConnected
      : app.key === 'calendar-link' ? calendarLinkConnected
      : app.key === 'familywall' ? familyWallConnected
      : app.key === 'todoist' ? todoistAccountConnected
      : app.key === 'microsoft-todo' ? microsoftTodoAccountConnected
      : app.key === 'google-tasks' ? googleTasksAccountConnected && googleTasksEligible
      : app.key === 'local-events' ? !!localEventsSavedArea
      : app.key === 'waste' ? wasteConnected
      : app.key === 'bonnetid' ? bonnetidConnected
      : connectAppIsConnected(modulesJson, app.key)
    return resolveConnectBadge({
      connectable: app.connectable,
      startup,
      frameEnabled: frameUsesIntegration(modulesJson, app.key),
      locallyDisconnected: locallyDisconnectedApps[app.key] === true,
      verified: startup ? undefined : verifiedConnectionStatus[app.key],
      accountConnected,
      cached: startup ? undefined : cachedConnectionStatus[app.key],
    })
  }

  const sortedApps = sortConnectedAppsFirst(apps.map(app => ({ app, connected: getAppConnected(app) })))
    .filter(({ app, connected }) => startup || integrationMatchesScope(app, connected, connectScope, activeModuleKeys, moduleFilter))
  const disconnectAppName = disconnectConfirmApp
    ? INTEGRATION_CATALOGUE.find(app => app.key === disconnectConfirmApp)?.name[language] || disconnectConfirmApp
    : ''
  const connectActionClass = 'min-h-8 rounded-xl border border-[color:var(--bd-20)] bg-[color:var(--panel-05)] px-3 py-1.5 text-[11px] font-medium tracking-[0.08em] text-[color:var(--fg-70)] disabled:opacity-50'
  const disconnectActionClass = 'min-h-8 rounded-xl border border-[#d94b4b]/30 bg-[color:var(--panel-05)] px-3 py-1.5 text-[11px] font-medium tracking-[0.08em] text-[#d94b4b] disabled:opacity-50'
  const statusDiscoveryPending = !startup && (
    (!spondStatusResolved && !spondStatusFailed) || (!teamsStatusResolved && !teamsStatusFailed) ||
    (!googleStatusResolved && !googleStatusFailed) || (!calendarLinkStatusResolved && !calendarLinkStatusFailed) || (!googleTasksStatusResolved && !googleTasksStatusFailed) || (!todoistStatusResolved && !todoistStatusFailed) || (!microsoftTodoStatusResolved && !microsoftTodoStatusFailed) || !wasteStatusResolved || !bonnetidStatusResolved ||
    (!!activeDeviceId && !localEventsStatusResolved && !localEventsStatusFailed)
  )
  // On the very first visit, avoid showing an incorrectly disconnected list.
  const showConnectPlaceholders = !startup && (!connectionCacheHydrated ||
    (['teams', 'google-calendar', 'calendar-link', 'spond', 'local-events', 'waste', 'bonnetid', 'todoist', 'microsoft-todo', 'google-tasks'] as const)
      .some(provider => cachedConnectionStatus[provider] === undefined) && statusDiscoveryPending)

  const renderLocalEventsModal = () => {
    const area = localEventsDraftArea
    const choosePrimaryPlace = (place: { id: string; label: string; latitude: number; longitude: number }) => {
      setLocalEventsDraftArea(nationwideLocalEventArea(place, area.radiusKm || 25))
      setLocalEventsSearch('')
      setLocalEventsPlaceResults([])
    }

    return (
      <AppSheet
        title={language === 'no' ? 'Lokale arrangementer' : 'Local Events'}
        onClose={() => setLocalEventsOpen(false)}
        dismissible={!localEventsLoading}
        footer={
          <div className="flex gap-2">
            <button type="button" onClick={() => setLocalEventsOpen(false)} disabled={localEventsLoading} className="h-11 flex-1 rounded-2xl border border-[color:var(--bd-15)] text-xs tracking-widest text-[color:var(--fg-70)] disabled:opacity-60">{language === 'no' ? 'AVBRYT' : 'CANCEL'}</button>
            <button type="button" onClick={connectLocalEvents} disabled={localEventsLoading || (!startup && !localEventsCanManage) || !activeDeviceId || !area.latitude || !area.longitude} className="h-11 flex-1 rounded-2xl border border-[#2aa3ff] text-xs tracking-widest text-[#2aa3ff] disabled:border-[color:var(--bd-20)] disabled:text-[color:var(--fg-35)]">{localEventsLoading ? (language === 'no' ? 'KOBLER…' : 'CONNECTING…') : (language === 'no' ? 'LAGRE' : 'SAVE')}</button>
          </div>
        }
      >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-base font-semibold text-[color:var(--fg-90)]">{language === 'no' ? 'Events i hele Norge' : 'Events across Norway'}</div>
              <div className="mt-1 text-xs leading-snug text-[color:var(--fg-45)]">{language === 'no' ? 'Velg et sted og avstand. Arrangementer samles fra tilgjengelige kilder.' : 'Choose a place and distance. Events are collected from available sources.'}</div>
            </div>
            <button type="button" onClick={() => setLocalEventsOpen(false)} disabled={localEventsLoading} className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-60)] disabled:opacity-60">×</button>
          </div>
          <div className="mt-4 rounded-xl border border-[color:var(--bd-10)] p-3 text-xs text-[color:var(--fg-70)]">
            {area.placeLabel ? `${language === 'no' ? 'Valgt sted' : 'Selected'}: ${area.placeLabel}` : (language === 'no' ? 'Ingen sted valgt – søk nedenfor' : 'No place selected – search below')}
          </div>
          <label className="mt-4 block text-[10px] tracking-widest text-[color:var(--fg-45)]" htmlFor="local-events-place-search">{language === 'no' ? 'SØK STED I NORGE' : 'SEARCH ALL OF NORWAY'}</label>
          <input id="local-events-place-search" value={localEventsSearch} onChange={(e) => setLocalEventsSearch(e.target.value)} placeholder={language === 'no' ? 'Søk etter by eller sted' : 'Search for a town or place'} className="mt-1 h-11 w-full rounded-2xl border border-[color:var(--bd-15)] bg-transparent px-3 text-sm text-[color:var(--fg-90)] outline-none focus:border-[#2aa3ff]" />
          {localEventsPlaceSearchError ? <div className="mt-2 text-xs text-[#d94b4b]">{localEventsPlaceSearchError}</div> : null}
          {localEventsSearch.trim().length >= 2 ? (
            <div className="mt-2 max-h-40 overflow-y-auto rounded-2xl border border-[color:var(--bd-10)]">
              {localEventsPlaceResults.length ? localEventsPlaceResults.map((place) => (
                <button key={place.id} type="button" onClick={() => choosePrimaryPlace(place)} className="block w-full px-4 py-2.5 text-left text-sm text-[color:var(--fg-80)] hover:bg-[color:var(--panel-05)]">
                  {place.label}
                </button>
              )) : <div className="p-3 text-xs text-[color:var(--fg-45)]">{language === 'no' ? 'Skriv videre for å søke etter steder' : 'Keep typing to search for places'}</div>}
            </div>
          ) : null}
          <label className="mt-4 block text-[10px] tracking-widest text-[color:var(--fg-45)]" htmlFor="local-events-radius">{language === 'no' ? 'AVSTAND' : 'DISTANCE'}</label>
          <select id="local-events-radius" value={area.radiusKm || 25} onChange={(e) => setLocalEventsDraftArea((current) => ({ ...current, radiusKm: Number(e.target.value) }))} className="mt-1 h-11 w-full rounded-2xl border border-[color:var(--bd-15)] bg-[color:var(--sheet-bg)] px-3 text-sm text-[color:var(--fg-90)]">
            {[10, 25, 50, 100].map((km) => <option key={km} value={km}>{km} km</option>)}
          </select>
          <div className="mt-3 text-[10px] leading-relaxed text-[color:var(--fg-45)]">{language === 'no' ? 'Planlagte kilder: Ticketmaster, Tikkio, Billetto, Friskus og TicketCo. Kilder aktiveres når tilgang er konfigurert.' : 'Planned: Ticketmaster, Tikkio, Billetto, Friskus and TicketCo. Sources are activated once access is configured.'}</div>

</AppSheet>
    )
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto no-scrollbar pr-1 [-webkit-overflow-scrolling:touch]">
      <div className="pt-5 pb-6">
        {!startup && <div className={`flex items-center ${asTab ? 'justify-start' : 'justify-between'} gap-3 px-1`}>
          {!asTab && (
            <button
              type="button"
              onClick={onBack}
              className="h-8 px-3 rounded-xl border border-[color:var(--bd-15)] text-[11px] tracking-widest text-[color:var(--fg-70)]"
            >
              {language === 'no' ? 'TILBAKE' : 'BACK'}
            </button>
          )}
          <div className="text-[color:var(--fg-90)] text-sm font-semibold">
            {language === 'no' ? 'Koble til apper' : 'Connect Apps'}
          </div>
        </div>}


        {!startup && (
          <div role="search" className="relative mt-4">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[color:var(--fg-45)]">
              <circle cx="10.8" cy="10.8" r="6.4" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              type="search"
              value={connectSearch}
              onChange={(event) => setConnectSearch(event.target.value)}
              placeholder={language === 'no' ? 'Søk etter apper' : 'Search apps'}
              aria-label={language === 'no' ? 'Søk etter apper' : 'Search apps'}
              autoComplete="off"
              className="h-11 w-full rounded-2xl border border-[color:var(--bd-15)] bg-[color:var(--panel-05)] pl-10 pr-11 text-sm text-[color:var(--fg-90)] placeholder:text-[color:var(--fg-45)] outline-none focus:border-[#2aa3ff] [&::-webkit-search-cancel-button]:hidden"
            />
            {connectSearch.length > 0 && (
              <button
                type="button"
                aria-label={language === 'no' ? 'Tøm søk' : 'Clear search'}
                onClick={() => setConnectSearch('')}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[color:var(--fg-45)] hover:text-[color:var(--fg-90)] focus-visible:outline-2 focus-visible:outline-[#2aa3ff]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </div>
        )}

        {!startup && (
          <div role="group" aria-label={language === 'no' ? 'Apputvalg' : 'App scope'} className="mt-3 grid grid-cols-2 gap-1 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-1">
            {(['active', 'all'] as const).map(scope => (
              <button key={scope} type="button" aria-pressed={!moduleFilter && connectScope === scope}
                onClick={() => selectConnectScope(scope)}
                className={`min-h-9 rounded-xl px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#2aa3ff] ${!moduleFilter && connectScope === scope ? 'bg-[color:var(--panel-10)] text-[color:var(--fg-90)] shadow-sm' : 'text-[color:var(--fg-60)]'}`}>
                {scope === 'active' ? (language === 'no' ? 'Aktive moduler' : 'Active modules') : (language === 'no' ? 'Alle apper' : 'All apps')}
              </button>
            ))}
          </div>
        )}

        {!startup && !moduleFilter && (
          <p className="mt-2 px-2 text-center text-xs leading-snug text-[color:var(--fg-60)]">
            {connectScope === 'active'
              ? (language === 'no' ? 'Appene som vises her, tilpasses modulene du bruker.' : 'Apps shown here adapt to the modules you use.')
              : (language === 'no' ? 'Utforsk apper for alle RE:MIND-moduler.' : 'Explore apps for all RE:MIND modules.')}
          </p>
        )}

        {!startup && moduleFilter && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 px-1">
            <button
              type="button"
              onClick={onClearModuleFilter}
              aria-label={language === 'no' ? `Fjern filter: ${moduleLabel(language, moduleFilter)}` : `Remove filter: ${moduleLabel(language, moduleFilter)}`}
              className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#2aa3ff]/35 bg-[#2aa3ff]/10 pl-3.5 pr-2.5 text-xs font-medium text-[#2aa3ff] transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#2aa3ff]"
            >
              {moduleLabel(language, moduleFilter)}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        )}

        {asTab && (!moduleFilter || moduleFilter === 'reminders') && !remindersVisibleOnFrame && sortedApps.some(({ app }) => app.modules.includes('reminders')) && (
          <div role="note" className="mt-4 rounded-2xl border border-[color:var(--bd-15)] bg-[color:var(--panel-05)] px-4 py-3 text-xs leading-snug text-[color:var(--fg-70)]">
            {language === 'no'
              ? 'Påminnelser fra tilkoblede apper vises ikke på rammen før du legger til Påminnelser-modulen i oppsettet.'
              : 'Reminders from connected apps will not appear on the frame until you add the Reminders module to your layout.'}
          </div>
        )}

        <div className={`${startup ? '' : 'mt-4'} space-y-2.5`}>

          {!startup && sortedApps.length === 0 && (!showConnectPlaceholders || !!moduleFilter) && (
            <div role="status" className="rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-6 text-center">
              <p className="text-sm font-medium text-[color:var(--fg-90)]">{moduleFilter && !INTEGRATION_CATALOGUE.some(definition => integrationMatchesModule(definition, moduleFilter))
                ? (language === 'no' ? 'Ingen apper for denne modulen ennå' : 'No apps for this module yet')
                : !moduleFilter && connectScope === 'active' && !connectSearch.trim()
                  ? (language === 'no' ? 'Ingen apper for aktive moduler ennå' : 'No apps for active modules yet')
                  : (language === 'no' ? 'Ingen apper funnet' : 'No matching apps')}</p>
              <p className="mt-1 text-xs leading-relaxed text-[color:var(--fg-45)]">{moduleFilter && !INTEGRATION_CATALOGUE.some(definition => integrationMatchesModule(definition, moduleFilter))
                ? (language === 'no' ? 'Velg Alle apper for å se hele utvalget, eller foreslå en integrasjon nedenfor.' : 'Choose All apps to explore the catalogue, or request an integration below.')
                : !moduleFilter && connectScope === 'active'
                  ? (language === 'no' ? 'Velg Alle apper for å se hele utvalget.' : 'Choose All apps to explore the full catalogue.')
                  : (language === 'no' ? 'Prøv et annet søk, eller foreslå en integrasjon nedenfor.' : 'Try another search, or request an integration below.')}</p>
            </div>
          )}
          {showConnectPlaceholders && (sortedApps.length > 0 || (!moduleFilter && connectScope === 'active')) && (
            <div role="status" aria-label={language === 'no' ? 'Laster tilkoblinger' : 'Loading connections'} className="space-y-2.5">
              {[0, 1, 2, 3].map(index => (
                <div key={index} className="flex h-[72px] animate-pulse items-center gap-3 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-3">
                  <div className="h-9 w-9 shrink-0 rounded-xl bg-[color:var(--bd-15)]" />
                  <div className="min-w-0 flex-1">
                    <div className="h-3 w-2/5 rounded bg-[color:var(--bd-15)]" />
                    <div className="mt-3 h-2.5 w-3/5 rounded bg-[color:var(--bd-10)]" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {!showConnectPlaceholders && sortedApps.map(({ app, connected }) => {
            const waitingForVerification = connected && !startup && verifiedConnectionStatus[app.key] === undefined
            const setupError = app.key === 'spond' ? integrationSetupErrors.spond : app.key === 'teams' ? integrationSetupErrors.teams : app.key === 'google-calendar' ? integrationSetupErrors['google-calendar'] : app.key === 'todoist' ? integrationSetupErrors.todoist : app.key === 'microsoft-todo' ? integrationSetupErrors['microsoft-todo'] : app.key === 'google-tasks' ? integrationSetupErrors['google-tasks'] : null
            const localEventsSelectedName = localEventsSavedArea ? (localEventsSavedArea.placeLabel || getLocalEventPlace(localEventsSavedArea.primaryPlaceId)?.displayName || '') : null
            // Keep the main description stable. Connection-specific information belongs
            // on its own detail line so every card follows the same hierarchy.
            const connectionDetail = !connected ? null
              : app.key === 'calendar-link' && calendarLinkFeeds.length > 0
                ? (language === 'no'
                  ? `${calendarLinkFeeds.length} ${calendarLinkFeeds.length === 1 ? 'kalender' : 'kalendere'}`
                  : `${calendarLinkFeeds.length} ${calendarLinkFeeds.length === 1 ? 'calendar' : 'calendars'}`)
              : app.key === 'local-events' && localEventsSyncIssue
                ? (language === 'no' ? `Synkronisering venter: ${localEventsSyncIssue}` : `Sync pending: ${localEventsSyncIssue}`)
              : app.key === 'local-events' && localEventsSelectedName
                ? (language === 'no' ? `Område: ${localEventsSelectedName}` : `Area: ${localEventsSelectedName}`)
              : app.key === 'bonnetid' && bonnetidCity
                ? (language === 'no' ? `Sted: ${bonnetidCity}` : `Location: ${bonnetidCity}`)
              : null
            const credentialProvider = app.key === 'spond' || app.key === 'teams' || app.key === 'google-calendar' || app.key === 'calendar-link' || app.key === 'todoist' || app.key === 'microsoft-todo' || app.key === 'google-tasks' || app.key === 'familywall'
            const accountLabel = app.key === 'spond' ? spondAccount : app.key === 'teams' ? teamsAccount : app.key === 'google-calendar' ? googleAccount : app.key === 'todoist' ? todoistAccount : app.key === 'microsoft-todo' ? microsoftTodoAccount : app.key === 'google-tasks' ? googleTasksAccount : null
            const googleTasksMissingAccount = connected && app.key === 'google-tasks' && googleTasksStatusResolved && !googleTasksStatusFailed && !googleTasksAccount
            return (
              <div
                key={app.key}
                className="rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <ConnectAppLogo appKey={app.key} />
                    <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-medium text-[color:var(--fg-90)]"><span>{app.name}</span>{app.status === 'experimental' && app.connectable && <span className="rounded-full border border-[#2aa3ff]/35 px-2 py-0.5 text-[9px] uppercase tracking-wider text-[#2aa3ff]">{integrationStatusLabel(app.status, language)}</span>}</div>
                    <div className="mt-1 text-xs leading-snug text-[color:var(--fg-45)]">{app.description}</div>
                    {connectionDetail && <div className="mt-2 text-xs leading-snug text-[color:var(--fg-60)]">{connectionDetail}</div>}
                    {connected && credentialProvider && (accountLabel || googleTasksMissingAccount) && (
                      <div className="mt-2 text-xs text-[color:var(--fg-60)]">
                        <div className="truncate">
                          {accountLabel
                            ? `${language === 'no' ? 'Konto' : 'Account'}: ${accountLabel}`
                            : (language === 'no' ? 'Google-konto tilkoblet (e-post ikke tilgjengelig)' : 'Google account connected (email unavailable)')}
                        </div>
                        {!startup && googleTasksMissingAccount && (
                          <button type="button" onClick={() => void connectGoogleTasks()}
                            disabled={googleTasksLoading || !googleTasksEligible}
                            className="mt-1 text-left text-[11px] text-[#2aa3ff] underline underline-offset-2 disabled:opacity-50">
                            {language === 'no' ? 'Koble til på nytt for å vise e-post' : 'Reconnect once to show account email'}
                          </button>
                        )}
                      </div>
                    )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-stretch gap-1.5">
                  {app.key === 'google-calendar' && connected && (
                    <button type="button" onClick={() => setGoogleCalendarOpen(true)} disabled={waitingForVerification || googleLoading} className={connectActionClass}>
                      {language === 'no' ? 'ENDRE' : 'EDIT'}
                    </button>
                  )}
                  {app.key === 'meldinga' && app.connectable ? (
                    <button type="button" onClick={() => void toggleMeldinga(!connected)} disabled={!meldingaCurrent?.canManage || meldingaBusyContext === meldingaContext} className={connected ? disconnectActionClass : connectActionClass}>
                      {meldingaBusyContext === meldingaContext ? (language === 'no' ? 'VENTER…' : 'UPDATING…') : connected ? (language === 'no' ? 'KOBLE FRA' : 'DISCONNECT') : (language === 'no' ? 'KOBLE TIL' : 'CONNECT')}
                    </button>
                  ) : !app.connectable ? (
                    <span className="inline-flex min-h-8 items-center justify-center rounded-xl border border-[color:var(--bd-20)] px-3 text-[10px] font-medium tracking-[0.06em] text-[color:var(--fg-60)]">
                      {integrationStatusLabel(app.status, language)}
                    </span>
                  ) : connected ? (
                    startup && credentialProvider ? (
                      <button
                        type="button"
                        onClick={() => changeFrameIntegration(app.key, { enabled: false })}
                        className="shrink-0 h-8 rounded-xl border border-[color:var(--bd-20)] px-3 text-[11px] tracking-widest text-[color:var(--fg-70)]"
                      >
                        {language === 'no' ? 'FJERN' : 'REMOVE'}
                      </button>
                    ) : app.key === 'teams' ? (
                      <>
                        <button type="button" onClick={() => setOutlookCalendarOpen(true)} disabled={waitingForVerification || teamsLoading} className={connectActionClass}>
                          {language === 'no' ? 'ENDRE' : 'EDIT'}
                        </button>
                        <button type="button" onClick={() => setDisconnectConfirmApp('teams')} disabled={waitingForVerification || teamsLoading || disconnectingApp === 'teams'} className={disconnectActionClass}>
                          {language === 'no' ? 'KOBLE FRA' : 'DISCONNECT'}
                        </button>
                      </>
                    ) : app.key === 'calendar-link' ? (
                      <>
                        <button type="button" onClick={() => setCalendarLinkOpen(true)} disabled={disconnectingApp === 'calendar-link' || waitingForVerification} className={connectActionClass}>
                          {language === 'no' ? 'ENDRE' : 'EDIT'}
                        </button>
                        <button type="button" onClick={() => setDisconnectConfirmApp('calendar-link')} disabled={disconnectingApp === 'calendar-link' || waitingForVerification} className={disconnectActionClass}>
                          {language === 'no' ? 'KOBLE FRA' : 'DISCONNECT'}
                        </button>
                      </>
                    ) : app.key === 'local-events' ? (
                      <>
                        <button type="button" onClick={() => { setLocalEventsDraftArea(localEventsSavedArea || DEFAULT_LOCAL_EVENT_AREA); setLocalEventsOpen(true) }} disabled={localEventsLoading || !localEventsCanManage} className={connectActionClass}>
                          {language === 'no' ? 'ENDRE' : 'EDIT'}
                        </button>
                        <button type="button" onClick={() => setDisconnectConfirmApp('local-events')} disabled={localEventsLoading || !localEventsCanManage} className={disconnectActionClass}>
                          {localEventsLoading ? (language === 'no' ? 'KOBLER FRA…' : 'DISCONNECTING…') : (language === 'no' ? 'KOBLE FRA' : 'DISCONNECT')}
                        </button>
                      </>
                    ) : app.key === 'waste' ? (
                      <>
                        <button type="button" onClick={() => setWasteModalOpen(true)} disabled={disconnectingApp === 'waste' || waitingForVerification} className={connectActionClass}>
                          {language === 'no' ? 'ENDRE' : 'EDIT'}
                        </button>
                        <button type="button" onClick={() => setDisconnectConfirmApp('waste')} disabled={disconnectingApp === 'waste' || waitingForVerification} className={disconnectActionClass}>
                          {language === 'no' ? 'KOBLE FRA' : 'DISCONNECT'}
                        </button>
                      </>
                    ) : app.key === 'bonnetid' ? (
                      <>
                        <button type="button" onClick={() => setBonnetidModalOpen(true)} disabled={disconnectingApp === 'bonnetid' || waitingForVerification} className={connectActionClass}>
                          {language === 'no' ? 'ENDRE' : 'EDIT'}
                        </button>
                        <button type="button" onClick={() => setDisconnectConfirmApp('bonnetid')} disabled={disconnectingApp === 'bonnetid' || waitingForVerification} className={disconnectActionClass}>
                          {language === 'no' ? 'KOBLE FRA' : 'DISCONNECT'}
                        </button>
                      </>
                    ) : credentialProvider ? (
                      <button
                        type="button"
                        onClick={() => setDisconnectConfirmApp(app.key as DisconnectableConnectAppKey)}
                        disabled={waitingForVerification || disconnectingApp === app.key || (app.key === 'spond' && spondLoading) || (app.key === 'google-calendar' && googleLoading) || (app.key === 'todoist' && todoistLoading) || (app.key === 'microsoft-todo' && microsoftTodoLoading) || (app.key === 'google-tasks' && googleTasksLoading)}
                        className={disconnectActionClass}
                      >
                        {language === 'no' ? 'KOBLE FRA' : 'DISCONNECT'}
                      </button>
                    ) : (
                      startup ? <span className="inline-flex min-h-8 items-center justify-center rounded-xl border border-[#1f9d4a]/30 px-3 text-[11px] tracking-widest text-[#1f9d4a]">{language === 'no' ? 'TILKOBLET' : 'CONNECTED'}</span> : null
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={legacyIntegrationDiscoveryPending || (app.key === 'waste' && !wasteStatusResolved) || (app.key === 'bonnetid' && !bonnetidStatusResolved) || (app.key === 'teams' && (teamsLoading || !teamsStatusResolved)) || (app.key === 'google-calendar' && (googleLoading || !googleStatusResolved)) || (app.key === 'todoist' && (todoistLoading || !todoistStatusResolved)) || (app.key === 'microsoft-todo' && (microsoftTodoLoading || !microsoftTodoStatusResolved)) || (app.key === 'google-tasks' && (googleTasksLoading || !googleTasksStatusResolved)) || (app.key === 'calendar-link' && !calendarLinkStatusResolved) || (app.key === 'familywall' && (!familyWallStatusResolved || familyWallLoading))}
                      onClick={() => {
                        if (app.key === 'spond') {
                          if (spondAccountConnected) { setSpondConnected(true); changeFrameIntegration('spond', { enabled: true }) }
                          else if (setupError) {
                            setStatusTone('error')
                            setStatus(setupError)
                          } else setSpondModalOpen(true)
                        } else if (app.key === 'teams') {
                          if (teamsAccountConnected) { setTeamsConnected(true); changeFrameIntegration('teams', { enabled: true }); setOutlookCalendarOpen(true) } else connectTeams()
                        } else if (app.key === 'google-calendar') {
                          if (googleAccountConnected) { setGoogleConnected(true); changeFrameIntegration('google-calendar', { enabled: true }); setGoogleCalendarOpen(true) }
                          else void connectGoogleCalendar()
                        } else if (app.key === 'familywall') {
                          if (familyWallConnected) { changeFrameIntegration('familywall', { enabled: true }); window.dispatchEvent(new CustomEvent('remind:refresh-reminders')) }
                          else void connectFamilyWall()
                        } else if (app.key === 'calendar-link') {
                          setCalendarLinkOpen(true)
                        } else if (app.key === 'google-tasks') {
                          if (googleTasksAccountConnected) {
                            changeFrameIntegration('google-tasks', { enabled: true })
                            updateConnectionDisplayStatus('google-tasks', true)
                            window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
                          } else void connectGoogleTasks()
                        } else if (app.key === 'microsoft-todo') {
                          if (microsoftTodoAccountConnected) {
                            changeFrameIntegration('microsoft-todo', { enabled: true })
                            updateConnectionDisplayStatus('microsoft-todo', true)
                            window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
                          } else void connectMicrosoftTodo()
                        } else if (app.key === 'todoist') {
                          if (todoistAccountConnected) {
                            changeFrameIntegration('todoist', { enabled: true })
                            updateConnectionDisplayStatus('todoist', true)
                            window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
                          } else void connectTodoist()
                        } else if (app.key === 'local-events') {
                          setLocalEventsDraftArea(localEventsSavedArea || DEFAULT_LOCAL_EVENT_AREA)
                          setLocalEventsOpen(true)
                        } else if (app.key === 'waste') {
                          setWasteModalOpen(true)
                        } else if (app.key === 'bonnetid') {
                          setBonnetidModalOpen(true)
                        }
                      }}
                      className={connectActionClass}
                    >
                      {app.key === 'local-events'
                        ? (language === 'no' ? 'KOBLE TIL' : 'CONNECT')
                        : (app.key === 'google-calendar' && !googleStatusResolved) || (app.key === 'teams' && !teamsStatusResolved) || (app.key === 'waste' && !wasteStatusResolved) || (app.key === 'bonnetid' && !bonnetidStatusResolved) || (app.key === 'todoist' && !todoistStatusResolved) || (app.key === 'microsoft-todo' && !microsoftTodoStatusResolved)
                          ? (language === 'no' ? 'SJEKKER…' : 'CHECKING…')
                          : ((app.key === 'teams' && teamsLoading) || (app.key === 'google-calendar' && googleLoading) || (app.key === 'todoist' && todoistLoading) || (app.key === 'microsoft-todo' && microsoftTodoLoading) || (app.key === 'familywall' && familyWallLoading))
                            ? (language === 'no' ? 'KOBLER…' : 'CONNECTING…')
                            : (language === 'no' ? 'KOBLE TIL' : 'CONNECT')}
                    </button>
                  )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {!startup && <IntegrationRequestCard language={language} />}

        {providerDiscoveryFailed && (
          <div className="mt-3 rounded-2xl border border-[#d94b4b]/35 bg-[#d94b4b]/10 px-4 py-3 text-sm text-[#ff7a7a]">
            <div>{language === 'no' ? 'Kunne ikke kontrollere tilkoblede tjenester.' : 'Could not check connected services.'}</div>
            <button type="button" onClick={retryProviderDiscovery} className="mt-2 text-xs font-medium tracking-widest text-[#2aa3ff]">{language === 'no' ? 'PRØV IGJEN' : 'RETRY'}</button>
          </div>
        )}

        {status && (
          <div
            className={`mt-3 rounded-2xl border px-4 py-3 text-sm ${
              statusTone === 'error'
                ? 'border-[#d94b4b]/35 bg-[#d94b4b]/10 text-[#ff7a7a]'
                : statusTone === 'success'
                  ? 'border-[#1f9d4a]/35 bg-[#1f9d4a]/10 text-[#35c76a]'
                  : 'border-[#2aa3ff]/30 bg-[#2aa3ff]/10 text-[#2aa3ff]'
            }`}
          >
            {status}
          </div>
        )}
      </div>

      {disconnectConfirmApp && (
        <AppSheet
          title={language === 'no' ? 'Koble fra integrasjon' : 'Disconnect integration'}
          onClose={() => setDisconnectConfirmApp(null)}
          dismissible={disconnectingApp === null}
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDisconnectConfirmApp(null)}
                disabled={disconnectingApp !== null}
                className="h-11 flex-1 rounded-2xl border border-[color:var(--bd-15)] text-xs tracking-widest text-[color:var(--fg-70)] disabled:opacity-60"
              >
                {language === 'no' ? 'AVBRYT' : 'CANCEL'}
              </button>
              <button
                type="button"
                onClick={() => disconnectConfirmApp === 'local-events' ? void disconnectLocalEvents() : void disconnectIntegration(disconnectConfirmApp) }
                disabled={disconnectingApp === disconnectConfirmApp}
                className="h-11 flex-1 rounded-2xl border border-[#d94b4b]/35 bg-[#d94b4b]/10 text-xs tracking-widest text-[#ff7a7a] disabled:opacity-60"
              >
                {(disconnectingApp === disconnectConfirmApp)
                  ? (language === 'no' ? 'KOBLER FRA…' : 'DISCONNECTING…')
                  : (language === 'no' ? 'KOBLE FRA' : 'DISCONNECT')}
              </button>
            </div>
          }
        >
            <div className="text-base font-semibold text-[color:var(--fg-90)]">
              {language === 'no' ? `Koble fra ${disconnectAppName}?` : `Disconnect ${disconnectAppName}?`}
            </div>
            <div className="mt-2 text-xs leading-snug text-[color:var(--fg-45)]">
              {disconnectConfirmApp === 'calendar-link'
                ? (language === 'no'
                  ? 'Alle tilkoblede kalenderlenker og synkroniserte hendelser fjernes fra Påminnelser.'
                  : 'All subscribed calendar links and synced events will be removed from Reminders.')
                : disconnectConfirmApp === 'local-events'
                ? (language === 'no'
                  ? 'Det valgte området og lokale arrangementer fjernes fra Påminnelser.'
                  : 'The selected area and local events will be removed from Reminders.')
                : disconnectConfirmApp === 'waste'
                ? (language === 'no'
                  ? 'Den valgte adressen og tilhørende tømmedatoer fjernes fra Påminnelser.'
                  : 'The selected address and its collection dates will be removed from Reminders.')
                : disconnectConfirmApp === 'bonnetid'
                ? (language === 'no' ? 'Den valgte byen og alle IRN-tider fjernes fra Påminnelser.' : 'Your city and all IRN times will be removed from Reminders.')
                : (language === 'no'
                  ? 'Lagrede innlogginger og synkroniserte data fjernes fra denne integrasjonen.'
                  : 'Stored credentials and synced data will be removed for this integration.')}
            </div>


        </AppSheet>
      )}


      {googleCalendarOpen && (
        <AppSheet title="Google Calendar" onClose={() => setGoogleCalendarOpen(false)}>
          <ConnectedCalendarSelection google language={language} onSaved={() => {
            setGoogleCalendarOpen(false)
            setStatusTone('success')
            setStatus(language === 'no' ? 'Kalendervalg lagret' : 'Calendar selection saved')
            window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
          }} />
        </AppSheet>
      )}
      {outlookCalendarOpen && (
        <AppSheet title="Outlook Calendar" onClose={() => setOutlookCalendarOpen(false)}>
          <ConnectedCalendarSelection language={language} onSaved={() => {
            setOutlookCalendarOpen(false)
            window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
          }} />
        </AppSheet>
      )}
      {calendarLinkOpen && (
        <AppSheet title={language === 'no' ? 'Kalenderlenke' : 'Calendar Link'}
          onClose={() => setCalendarLinkOpen(false)} dismissible>
          <CalendarLinkSetup
            language={language}
            feeds={calendarLinkFeeds}
            getAccessToken={async () => (await supabase.auth.getSession())?.data?.session?.access_token || ''}
            onChanged={(connected) => {
              setCalendarLinkConnected(connected)
              updateConnectionDisplayStatus('calendar-link', connected)
              setLocallyDisconnectedApps(current => ({ ...current, 'calendar-link': !connected }))
              changeFrameIntegration('calendar-link', { enabled: connected })
              void fetchCalendarLinkStatus()
              window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
            }}
            onConnected={() => setCalendarLinkOpen(false)}
          />
        </AppSheet>
      )}
      {localEventsOpen && renderLocalEventsModal()}
      {wasteModalOpen && <WasteSetupModal language={language} onClose={() => setWasteModalOpen(false)} onSaved={(connected) => { setWasteConnected(connected); updateConnectionDisplayStatus('waste', connected); setLocallyDisconnectedApps(current => ({ ...current, waste: false })); changeFrameIntegration('waste', { enabled: connected }); window.dispatchEvent(new CustomEvent('remind:refresh-reminders')) }} />}
      {bonnetidModalOpen && <BonnetidSetupModal language={language} currentCity={bonnetidCity} onClose={() => setBonnetidModalOpen(false)} onSaved={(connected, city) => {
        setBonnetidConnected(connected); updateConnectionDisplayStatus('bonnetid', connected); setBonnetidCity(city);
        setLocallyDisconnectedApps(current => ({ ...current, bonnetid: false }));
        changeFrameIntegration('bonnetid', { enabled: connected });
        window.dispatchEvent(new CustomEvent('remind:refresh-reminders'))
      }} />}

      {spondModalOpen && (
        <AppSheet
          title={language === 'no' ? 'Koble til Spond' : 'Connect Spond'}
          onClose={() => setSpondModalOpen(false)}
          dismissible={!spondLoading}
          footer={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSpondModalOpen(false)}
                className="h-11 flex-1 rounded-2xl border border-[color:var(--bd-15)] text-xs tracking-widest text-[color:var(--fg-70)]"
              >
                {language === 'no' ? 'AVBRYT' : 'CANCEL'}
              </button>
              <button
                type="button"
                onClick={connectSpond}
                disabled={spondLoading || !spondUsername.trim() || !spondPassword}
                className="h-11 flex-1 rounded-2xl border border-[#2aa3ff] text-xs tracking-widest text-[#2aa3ff] disabled:border-[color:var(--bd-20)] disabled:text-[color:var(--fg-35)]"
              >
                {spondLoading ? (language === 'no' ? 'KOBLER…' : 'CONNECTING…') : (language === 'no' ? 'KOBLE TIL' : 'CONNECT')}
              </button>
            </div>
          }
        >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-[color:var(--fg-90)]">{language === 'no' ? 'Koble til Spond-kontoen din' : 'Connect your Spond account'}</div>
                <div className="mt-1 text-xs leading-snug text-[color:var(--fg-45)]">
                  {language === 'no'
                    ? 'Eksperimentell, uoffisiell Spond-tilkobling. Innlogging sendes bare til serveren og lagres kryptert.'
                    : 'Experimental, unofficial Spond connection. Your login is sent only to the server and stored encrypted.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSpondModalOpen(false)}
                className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-60)]"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <label className="block">
                <span className="text-[10px] tracking-widest text-[color:var(--fg-45)]">{language === 'no' ? 'E-POST / TELEFON' : 'EMAIL / PHONE'}</span>
                <input
                  value={spondUsername}
                  onChange={(e) => setSpondUsername(e.target.value)}
                  autoComplete="username"
                  className="mt-1 h-11 w-full rounded-2xl border border-[color:var(--bd-15)] bg-transparent px-3 text-sm text-[color:var(--fg-90)] outline-none focus:border-[#2aa3ff]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] tracking-widest text-[color:var(--fg-45)]">{language === 'no' ? 'PASSORD' : 'PASSWORD'}</span>
                <input
                  type="password"
                  value={spondPassword}
                  onChange={(e) => setSpondPassword(e.target.value)}
                  autoComplete="current-password"
                  className="mt-1 h-11 w-full rounded-2xl border border-[color:var(--bd-15)] bg-transparent px-3 text-sm text-[color:var(--fg-90)] outline-none focus:border-[#2aa3ff]"
                />
              </label>
            </div>


        </AppSheet>
      )}
    </div>
  )
}



function TabBar({
  tabs,
  activeTab,
  onSelect,
  getScrollBehavior,
}: {
  tabs: { key: TabKey; label: string }[]
  activeTab: TabKey
  onSelect: (k: TabKey) => void
  getScrollBehavior: () => ScrollBehavior
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  function recompute() {
    const el = scrollerRef.current
    if (!el) return

    const maxScrollRaw = el.scrollWidth - el.clientWidth
    const maxScroll = Math.max(0, maxScrollRaw)

    setCanLeft(el.scrollLeft > 6)

    const hasOverflow = el.scrollWidth > el.clientWidth + 1
    setCanRight(hasOverflow && el.scrollLeft < maxScroll - 1)
  }

  useEffect(() => {
    const el = btnRefs.current[String(activeTab)]
    if (!el) return

    const behavior = getScrollBehavior()

    const r1 = requestAnimationFrame(() => {
      el.scrollIntoView({ behavior, block: 'nearest', inline: 'center' })
    })
    const r2 = requestAnimationFrame(() => recompute())

    return () => {
      cancelAnimationFrame(r1)
      cancelAnimationFrame(r2)
    }
  }, [activeTab, tabs.length, getScrollBehavior])

  useEffect(() => {
    recompute()
    const r1 = requestAnimationFrame(() => recompute())
    const r2 = requestAnimationFrame(() => recompute())

    const el = scrollerRef.current
    if (!el) return () => {}

    const onScroll = () => recompute()
    el.addEventListener('scroll', onScroll, { passive: true })

    const ro = new ResizeObserver(() => recompute())
    ro.observe(el)

    return () => {
      cancelAnimationFrame(r1)
      cancelAnimationFrame(r2)
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
    }
  }, [tabs.length])

  return (
    <div className="relative select-none touch-pan-x">
      {canLeft && (
        <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-6 bg-gradient-to-r from-[color:var(--app-bg)] to-transparent" />
      )}
      {canRight && (
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-10 bg-gradient-to-l from-[color:var(--app-bg)] to-transparent" />
      )}

      <div ref={scrollerRef} className="flex gap-8 tracking-widest overflow-x-auto overflow-y-hidden tab-scroll pr-6">
        {tabs.map((t) => {
          const isActive = t.key === activeTab
          return (
            <button
              key={t.key}
              data-nav-tab
              aria-current={isActive ? 'page' : undefined}
              ref={(node) => {
                btnRefs.current[String(t.key)] = node
              }}
              onClick={() => onSelect(t.key)}
              className={`pb-2 whitespace-nowrap border-b-2 leading-none transition-[color,border-color,font-size,font-weight] duration-150 ${
                isActive
                  ? 'text-[#2aa3ff] border-b-2 border-[#2aa3ff] text-[15px] font-semibold'
                  : 'border-transparent text-[color:var(--fg-70)] text-[13px] font-normal'
              }`}
            >
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type FrameCellRenderer = (
  module: ModuleKey | null | undefined,
  slot: number,
  size: CellSize
) => React.ReactNode

function FrameLayoutRenderer({
  layoutKey,
  cells,
  onCellTap,
  language,
  renderCellContent,
  frameClassName,
}: {
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  onCellTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
  frameClassName?: string
}) {
  if (layoutKey === 'pyramid') {
    return (
      <LayoutPyramid
        language={language}
        cells={cells}
        onCellTap={onCellTap}
        renderCellContent={renderCellContent}
        frameClassName={frameClassName}
      />
    )
  }
  if (layoutKey === 'square') {
    return (
      <LayoutSquare
        language={language}
        cells={cells}
        onCellTap={onCellTap}
        renderCellContent={renderCellContent}
        frameClassName={frameClassName}
      />
    )
  }
  if (layoutKey === 'full') {
    return (
      <LayoutFull
        language={language}
        cells={cells}
        onCellTap={onCellTap}
        renderCellContent={renderCellContent}
        frameClassName={frameClassName}
      />
    )
  }

  return (
    <LayoutDefault
      language={language}
      cells={cells}
      onCellTap={onCellTap}
      renderCellContent={renderCellContent}
      frameClassName={frameClassName}
    />
  )
}

function FrameTab(props: {
  title: string
  subtitle: string
  frameTheme: AppTheme
  canChangeFrameTheme: boolean
  onFrameThemeToggle: () => void
  dynamicLayoutEnabled: boolean
  dynamicPeriod: DynamicPeriod
  dynamicTimezone: string
  onDynamicPeriodChange: (period: DynamicPeriod) => void
  onDynamicLayoutToggle: () => void
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  onPrev: () => void
  onNext: () => void
  onCellTap: (slot: number) => void
  language: AppLanguage
  editorMode?:'create'|'edit'
  editorName:string
  editorCells:EditorCell[]
  editorUnsupportedSlots:number[]
  onEditorNameChange:(name:string)=>void
  onEditorCellsChange:(cells:EditorCell[])=>void
  onCancelEditor:()=>void
  customLayout?: CustomLayout
  customAssignments: Record<number,ModuleKey|null>
  isAddCard: boolean
  onAdd:()=>void
  onEdit:(layout:CustomLayout)=>void
}) {
  const { title, subtitle, frameTheme, canChangeFrameTheme, onFrameThemeToggle, dynamicLayoutEnabled, dynamicPeriod, dynamicTimezone, onDynamicPeriodChange, onDynamicLayoutToggle, layoutKey, cells, onPrev, onNext, onCellTap, language,editorMode,editorName,editorCells,editorUnsupportedSlots,onEditorNameChange,onEditorCellsChange,onCancelEditor,customLayout,customAssignments,isAddCard,onAdd,onEdit } = props

  // The filled blue dot denotes the current local time, not the preview.
  // The user can select a different period to edit without moving that dot.
  const [currentTimePeriod, setCurrentTimePeriod] = useState<DynamicPeriod>(() =>
    dynamicPeriodAt(Date.now(), dynamicTimezone)
  )
  useEffect(() => {
    if (!dynamicLayoutEnabled) return
    const updateCurrentTimePeriod = () => {
      setCurrentTimePeriod(dynamicPeriodAt(Date.now(), dynamicTimezone))
    }
    // Also sync immediately when another frame/timezone is selected.
    const animationFrame = window.requestAnimationFrame(updateCurrentTimePeriod)
    // Foreground events correct timers throttled while iOS suspends the app.
    const timer = window.setInterval(updateCurrentTimePeriod, 15000)
    document.addEventListener('visibilitychange', updateCurrentTimePeriod)
    window.addEventListener('focus', updateCurrentTimePeriod)
    return () => {
      window.cancelAnimationFrame(animationFrame)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', updateCurrentTimePeriod)
      window.removeEventListener('focus', updateCurrentTimePeriod)
    }
  }, [dynamicLayoutEnabled, dynamicTimezone])

  return (
    <div id="frame-layout-controls" tabIndex={-1} className="h-full flex flex-col outline-none">
      {dynamicLayoutEnabled && !editorMode && (
        <div className="px-3 pb-5" aria-label={language === 'no' ? 'Dynamisk oppsett' : 'Dynamic layout'}>
          <div className="mb-3 text-center text-[10px] tracking-[0.16em] text-[color:var(--fg-45)]">
            {language === 'no' ? 'DYNAMISK OPPSETT' : 'DYNAMIC LAYOUT'}
          </div>
          <div className="relative mx-auto max-w-[360px]">
            <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[6px] h-px bg-[color:var(--fg-20)]" />
            <input type="range" min={0} max={3} step={1}
              value={(['morning','afternoon','evening','night'] as const).indexOf(dynamicPeriod)}
              onChange={event => onDynamicPeriodChange((['morning','afternoon','evening','night'] as const)[Number(event.target.value)])}
              aria-label={language === 'no' ? 'Velg tidspunkt for oppsett' : 'Select layout time of day'}
              className="absolute left-[12.5%] top-0 z-10 h-4 w-3/4 cursor-pointer opacity-0"
            />
            <div className="relative grid grid-cols-4">
              {(['morning','afternoon','evening','night'] as const).map(period => {
                const selected = period === dynamicPeriod
                const isCurrent = period === currentTimePeriod
                const labels = language === 'no'
                  ? { morning: 'Morgen', afternoon: 'Ettermiddag', evening: 'Kveld', night: 'Natt' }
                  : { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' }
                return <button key={period} type="button" aria-pressed={selected} aria-current={isCurrent ? 'time' : undefined}
                  title={isCurrent ? (language === 'no' ? 'Aktivt tidspunkt nå' : 'Current time period') : undefined}
                  onClick={() => onDynamicPeriodChange(period)}
                  className="flex min-h-11 flex-col items-center justify-start gap-2 text-[11px] text-[color:var(--fg-50)]">
                  <span aria-hidden="true" className={`h-[13px] w-[13px] rounded-full border-2 transition-colors ${isCurrent ? 'border-[#2196f3] bg-[#2196f3]' : selected ? 'border-[#2196f3] bg-[color:var(--bg)]' : 'border-[color:var(--fg-35)] bg-[color:var(--bg)]'}`} />
                  <span className={selected ? 'font-semibold text-[color:var(--fg)]' : ''}>{labels[period]}</span>
                </button>
              })}
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <button aria-label={editorMode?'Cancel layout editing':'Previous layout'} onClick={editorMode?onCancelEditor:onPrev} className="w-10 h-10 flex items-center justify-center text-[color:var(--fg-60)] text-3xl">
          {editorMode?'×':'‹'}
        </button>

        <div className="min-w-0 flex-1 text-center">
          {editorMode?<input aria-label="Layout name" maxLength={40} value={editorName} onChange={event=>onEditorNameChange(event.target.value)} placeholder="Layout name" className="w-full bg-transparent text-center text-2xl font-semibold uppercase tracking-widest outline-none placeholder:text-[color:var(--fg-35)]"/>:<div className="flex items-center justify-center gap-1"><span className="text-2xl font-semibold tracking-widest">{title}</span>{customLayout&&customLayout.id!==DEFAULT_PRESET_ID&&<button type="button" aria-label="Edit custom layout" title="Edit layout" onClick={()=>onEdit(customLayout)} className="inline-flex h-8 w-8 items-center justify-center text-[color:var(--fg-45)] transition-colors hover:text-[color:var(--fg-75)]"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.5"><path d="m4 20 4.1-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.1 16 4 20Z"/><path d="m14.5 6.5 3 3"/></svg></button>}</div>}
          <div className="mt-1 text-xs tracking-widest text-[color:var(--fg-60)]">{editorMode?'Draw to split · trace to erase':subtitle}</div>
          {!editorMode && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                role="switch"
                aria-checked={frameTheme === 'light'}
                aria-label={language === 'no' ? 'Lys eller mørk ramme' : 'Light or dark frame'}
                title={language === 'no' ? `Ramme: ${frameTheme === 'dark' ? 'Mørk' : 'Lys'}` : `Frame: ${frameTheme === 'dark' ? 'Dark' : 'Light'}`}
                disabled={!canChangeFrameTheme}
                onClick={onFrameThemeToggle}
                className="inline-flex min-h-6 items-center justify-center gap-2 rounded-full px-2 text-[10px] tracking-[0.08em] text-[color:var(--fg-45)] disabled:opacity-40"
              >
                <span>{frameTheme === 'light' ? 'LIGHT' : 'DARK'}</span>
                <span aria-hidden="true" className={`relative h-[14px] w-[26px] rounded-full border transition-colors ${frameTheme === 'dark' ? 'border-[#354653] bg-[#263440]' : 'border-[#cbd5dc] bg-[#f4f6f8]'}`}>
                  <span className={`absolute left-[2px] top-[2px] h-2 w-2 rounded-full transition-[transform,background-color] ${frameTheme === 'dark' ? 'bg-[#f5f6f8]' : 'bg-[#586773] translate-x-3'}`} />
                </span>
              </button>
              <button type="button" role="switch" aria-checked={dynamicLayoutEnabled}
                aria-label={language === 'no' ? 'Dynamisk oppsett' : 'Dynamic Layout'}
                disabled={!canChangeFrameTheme} onClick={onDynamicLayoutToggle}
                className="inline-flex min-h-6 items-center justify-center gap-2 rounded-full px-2 text-[10px] tracking-[0.08em] text-[color:var(--fg-45)] disabled:opacity-40">
                <span>{language === 'no' ? 'DYNAMISK OPPSETT' : 'DYNAMIC LAYOUT'}</span>
                <span aria-hidden="true" className={`relative h-[14px] w-[26px] rounded-full border transition-colors ${dynamicLayoutEnabled ? 'border-[#2196f3] bg-[#2196f3]' : 'border-[#354653] bg-[#263440]'}`}>
                  <span className={`absolute left-[2px] top-[2px] h-2 w-2 rounded-full bg-white transition-transform ${dynamicLayoutEnabled ? 'translate-x-3' : ''}`} />
                </span>
              </button>
            </div>
          )}
        </div>

        <button onClick={onNext} disabled={!!editorMode} aria-hidden={!!editorMode} className={`w-10 h-10 flex items-center justify-center text-[color:var(--fg-60)] text-3xl ${editorMode?'invisible':''}`}>
          ›
        </button>
      </div>

      <div className="mt-6 flex-1 min-h-0">
        {editorMode?<InlineCustomLayoutEditor cells={editorCells} onChange={onEditorCellsChange} unsupportedSlots={editorUnsupportedSlots}/>:isAddCard?<AddLayoutCard onClick={onAdd}/>:customLayout?<CustomLayoutPreview cells={customLayout.cells} assignments={customAssignments} onCellTap={onCellTap} renderCellLabel={(assignment,cell)=><AdaptiveCustomCellLabel language={language} module={assignment as ModuleKey|null} colSpan={cell.colSpan} rowSpan={cell.rowSpan}/>}/>:<FrameLayoutRenderer layoutKey={layoutKey} language={language} cells={cells} onCellTap={onCellTap} />}
      </div>
    </div>
  )
}

function LayoutDefault({
  cells,
  onCellTap,
  language,
  renderCellContent,
  frameClassName,
}: {
  cells: Record<number, ModuleKey | null>
  onCellTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
  frameClassName?: string
}) {
  return (
    <FramePreview className={frameClassName}>
      <div className="h-1/2 flex flex-col">
        <div className="flex-1">
          <CellButton language={language} slot={0} size="small" module={cells[0]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>
        <HLine />
        <div className="flex-1">
          <CellButton language={language} slot={1} size="small" module={cells[1]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>
      </div>

      <HLine />

      <div className="h-1/2">
        <CellButton language={language} slot={2} size="large" module={cells[2]} onTap={onCellTap} renderCellContent={renderCellContent} />
      </div>
    </FramePreview>
  )
}

function LayoutPyramid({
  cells,
  onCellTap,
  language,
  renderCellContent,
  frameClassName,
}: {
  cells: Record<number, ModuleKey | null>
  onCellTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
  frameClassName?: string
}) {
  return (
    <FramePreview className={frameClassName}>
      <div className="h-1/2 flex flex-col">
        <div className="flex-1">
          <CellButton language={language} slot={0} size="small" module={cells[0]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>
        <HLine />
        <div className="flex-1">
          <CellButton language={language} slot={1} size="small" module={cells[1]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>
      </div>

      <HLine />

      <div className="h-1/2 grid grid-cols-[1fr_auto_1fr]">
        <CellButton language={language} slot={2} size="medium" module={cells[2]} onTap={onCellTap} renderCellContent={renderCellContent} />
        <VLine />
        <CellButton language={language} slot={3} size="medium" module={cells[3]} onTap={onCellTap} renderCellContent={renderCellContent} />
      </div>
    </FramePreview>
  )
}

function LayoutSquare({
  cells,
  onCellTap,
  language,
  renderCellContent,
  frameClassName,
}: {
  cells: Record<number, ModuleKey | null>
  onCellTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
  frameClassName?: string
}) {
  return (
    <FramePreview className={frameClassName}>
      <div className="h-full grid grid-rows-[1fr_auto_1fr]">
        <div className="grid grid-cols-[1fr_auto_1fr]">
          <CellButton language={language} slot={0} size="medium" module={cells[0]} onTap={onCellTap} renderCellContent={renderCellContent} />
          <VLine />
          <CellButton language={language} slot={1} size="medium" module={cells[1]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>

        <HLine />

        <div className="grid grid-cols-[1fr_auto_1fr]">
          <CellButton language={language} slot={2} size="medium" module={cells[2]} onTap={onCellTap} renderCellContent={renderCellContent} />
          <VLine />
          <CellButton language={language} slot={3} size="medium" module={cells[3]} onTap={onCellTap} renderCellContent={renderCellContent} />
        </div>
      </div>
    </FramePreview>
  )
}

function LayoutFull({
  cells,
  onCellTap,
  language,
  renderCellContent,
  frameClassName,
}: {
  cells: Record<number, ModuleKey | null>
  onCellTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
  frameClassName?: string
}) {
  return (
    <FramePreview className={frameClassName}>
      <div className="h-full">
        <CellButton language={language} slot={0} size="large" module={cells[0]} onTap={onCellTap} renderCellContent={renderCellContent} />
      </div>
    </FramePreview>
  )
}

function CellButton({
  slot,
  size,
  module,
  onTap,
  language,
  renderCellContent,
}: {
  slot: number
  size: CellSize
  module: ModuleKey | null | undefined
  onTap?: (slot: number) => void
  language: AppLanguage
  renderCellContent?: FrameCellRenderer
}) {
  const content = renderCellContent ? renderCellContent(module, slot, size) : null
  const body = content ?? <FrameCellLabel language={language} module={module}/>

  if (!onTap) {
    return <div className="w-full h-full flex items-center justify-center">{body}</div>
  }

  return (
    <button onClick={() => onTap(slot)} className="w-full h-full flex items-center justify-center">
      {body}
    </button>
  )
}

function FrameCellLabel({language,module}:{language:AppLanguage;module:ModuleKey|null|undefined}) {
  return <div className={`tracking-widest ${module?'text-[color:var(--fg)] font-semibold text-lg':'text-[color:var(--fg-50)] text-2xl'}`}>
    {module?moduleLabel(language,module):'+'}
  </div>
}

function AdaptiveCustomCellLabel({language,module,colSpan,rowSpan}:{language:AppLanguage;module:ModuleKey|null|undefined;colSpan:number;rowSpan:number}) {
  const boxRef=useRef<HTMLDivElement>(null),labelRef=useRef<HTMLSpanElement>(null)
  const [fit,setFit]=useState({rotated:false,scale:1})
  const text=module?moduleLabel(language,module):'+'
  useLayoutEffect(()=>{
    const box=boxRef.current,label=labelRef.current
    if(!box||!label)return
    const update=()=>{
      const availableWidth=Math.max(1,box.clientWidth-12),availableHeight=Math.max(1,box.clientHeight-12)
      const labelWidth=Math.max(1,label.scrollWidth),labelHeight=Math.max(1,label.scrollHeight)
      const horizontal=Math.min(1,availableWidth/labelWidth,availableHeight/labelHeight)
      const rotated=Math.min(1,availableWidth/labelHeight,availableHeight/labelWidth)
      const useRotation=!!module&&rowSpan>colSpan&&rotated>horizontal*1.15
      setFit({rotated:useRotation,scale:useRotation?rotated:horizontal})
    }
    update()
    const observer=new ResizeObserver(update);observer.observe(box)
    return()=>observer.disconnect()
  },[text,module,colSpan,rowSpan])
  return <div ref={boxRef} data-custom-cell-label data-col-span={colSpan} data-row-span={rowSpan} data-orientation={fit.rotated?'rotated':'horizontal'} className="pointer-events-none relative h-full w-full overflow-hidden">
    <span ref={labelRef} className={`absolute left-1/2 top-1/2 whitespace-nowrap ${module?'text-lg font-semibold tracking-widest text-[color:var(--fg)]':'text-2xl text-[color:var(--fg-50)]'}`} style={{transform:`translate(-50%, -50%) rotate(${fit.rotated?-90:0}deg) scale(${fit.scale})`}}>
      {text}
    </span>
  </div>
}


function moduleConfigForSlot(
  module: ModuleKey,
  slot: number,
  cells: Record<number, ModuleKey | null>,
  modulesJson: Record<string, unknown>
): Record<string, unknown> {
  const moduleSlots = Object.keys(cells)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((cellSlot) => cells[cellSlot] === module)
  const instanceId = Math.max(1, moduleSlots.indexOf(slot) + 1)
  const raw = modulesJson[module]

  if (Array.isArray(raw)) {
    const exact = raw.find((item) => modulesRecordFromUnknown(item).id === instanceId)
    return modulesRecordFromUnknown(exact ?? raw[instanceId - 1])
  }

  return modulesRecordFromUnknown(raw)
}

function frameModuleDetail(
  module: ModuleKey,
  slot: number,
  modulesJson: Record<string, unknown>,
  language: AppLanguage,
  cells: Record<number, ModuleKey | null>
): MirrorModuleDetail {
  const cfg = moduleConfigForSlot(module, slot, cells, modulesJson)
  const t = tx(language)

  if (module === 'date') {
    return {
      primary: new Intl.DateTimeFormat(language === 'no' ? 'nb-NO' : 'en-GB', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(new Date()),
      secondary: language === 'no' ? 'Dato' : 'Date',
    }
  }

  if (module === 'weather') {
    const label = String(cfg.label ?? '').trim()
    return {
      module: 'weather',
      primary: '--°',
      secondary: label || moduleUnavailableText(language, 'weather'),
      tertiary: language === 'no' ? 'Ingen live værdata' : 'No live weather data',
      weatherLowTemp: '--°',
      weatherHighTemp: '--°',
      weatherAdvice: language === 'no' ? 'Prøv igjen snart' : 'Try again soon',
      weatherWindLine: language === 'no' ? 'Vind --' : 'Wind --',
      weatherPrecipLine: language === 'no' ? 'Nedbør --' : 'Precip --',
      weatherWmo: null,
      weatherDays: [],
    }
  }

  if (module === 'surf') {
    const spot = String(cfg.spot ?? cfg.label ?? '').trim()
    return { primary: t.modules.surf, secondary: spot || (language === 'no' ? 'Lagret spot' : 'Saved spot') }
  }

  if (module === 'ski') {
    const label = String(cfg.label ?? cfg.name ?? '').trim()
    return { module: 'ski', primary: label || t.modules.ski, secondary: language === 'no' ? 'Lagret skiområde' : 'Saved ski area' }
  }

  if (module === 'soccer') {
    const team = String(cfg.teamName ?? cfg.team ?? '').trim()
    const competition = String(cfg.competitionName ?? '').trim()
    return { primary: team || t.modules.soccer, secondary: competition || (language === 'no' ? 'Lagret lag' : 'Saved team') }
  }

  if (module === 'stocks') {
    const symbol = String(cfg.symbol ?? '').trim().toUpperCase()
    const name = String(cfg.name ?? '').trim()
    return { primary: symbol || t.modules.stocks, secondary: name || (language === 'no' ? 'Lagret investering' : 'Saved investment') }
  }

  if (module === 'groceries') {
    return { primary: t.modules.groceries, secondary: language === 'no' ? 'Synkronisert med frame' : 'Synced with frame' }
  }

  if (module === 'countdown') {
    const title = String(cfg.title ?? cfg.name ?? '').trim()
    return { primary: title || t.modules.countdown, secondary: language === 'no' ? 'Lagret nedtelling' : 'Saved countdown' }
  }

  if (module === 'reminders') {
    return { primary: t.modules.reminders, secondary: language === 'no' ? 'Lagrede påminnelser' : 'Saved reminders' }
  }

  if (module === 'news') {
    return { primary: language === 'no' ? 'Nyheter' : 'News', secondary: 'NRK' }
  }

  if (module === 'assistant') {
    return { primary: 'AI Assistant', secondary: language === 'no' ? 'Nye oppdateringer' : 'New updates' }
  }

  return { primary: moduleLabel(language, module) }
}


function formatSmallMirrorDate(language: AppLanguage) {
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  const now = new Date()
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now)
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(now)

  return `${weekday} ${now.getDate()}. ${month}`
}

function mirrorMediumDateParts(language: AppLanguage) {
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  const now = new Date()
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(now)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now)

  return {
    year: String(now.getFullYear()),
    month: month.toLocaleUpperCase(locale),
    day: String(now.getDate()),
    weekday: weekday.toLocaleUpperCase(locale),
  }
}

const MIRROR_CALENDAR_WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

function mirrorCalendarDays(now = new Date(), monthOffset = 0) {
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const year = target.getFullYear()
  const month = target.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const mondayFirstOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const usedRows = Math.min(6, Math.max(4, Math.ceil((mondayFirstOffset + daysInMonth) / 7)))

  return {
    days: [
      ...Array.from({ length: mondayFirstOffset }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ],
    usedRows,
  }
}

function mirrorIsoWeekNumber(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month, day))
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
}


function formatMirrorCountdownTimeLeftLong(days: number) {
  if (days <= 0) return 'today'

  const years = Math.floor(days / 365)
  const rem = days % 365
  const months = Math.floor(rem / 30)
  const d = rem % 30

  if (years > 0) {
    let text = `${years} ${years === 1 ? 'year' : 'years'}`
    if (months > 0) text += ` and ${months} ${months === 1 ? 'month' : 'months'}`
    else if (d > 0) text += ` and ${d} ${d === 1 ? 'day' : 'days'}`
    return text
  }

  if (months > 0) {
    let text = `${months} ${months === 1 ? 'month' : 'months'}`
    if (d > 0) text += ` and ${d} ${d === 1 ? 'day' : 'days'}`
    return text
  }

  return `${d} ${d === 1 ? 'day' : 'days'}`
}

type MirrorCountdownTemplate =
  | 'onlyUntil'
  | 'in'
  | 'leftToGo'
  | 'countingTo'
  | 'isIn'
  | 'comingUp'
  | 'nextStop'
  | 'notLongNow'
  | 'bigDay'
  | 'almostThere'
  | 'lastStretch'
  | 'soonNow'
  | 'closeNow'

function pickMirrorCountdownTemplate(daysLeft: number, now = new Date()): MirrorCountdownTemplate {
  const rotation = Math.floor(now.getTime() / (4 * 60 * 60 * 1000))
  const farSet: MirrorCountdownTemplate[] = ['onlyUntil', 'in', 'leftToGo', 'countingTo', 'isIn', 'comingUp', 'nextStop']
  const midSet: MirrorCountdownTemplate[] = ['onlyUntil', 'in', 'leftToGo', 'countingTo', 'isIn', 'comingUp', 'notLongNow', 'bigDay']
  const nearSet: MirrorCountdownTemplate[] = ['onlyUntil', 'in', 'almostThere', 'soonNow', 'lastStretch', 'closeNow', 'bigDay', 'notLongNow']
  const set = daysLeft <= 7 ? nearSet : daysLeft <= 45 ? midSet : farSet
  return set[((rotation % set.length) + set.length) % set.length]
}

function buildSmallMirrorCountdownLine(title: string, daysLeft: number) {
  const cleanTitle = title.trim() || 'COUNTDOWN'
  const timeLong = formatMirrorCountdownTimeLeftLong(daysLeft)

  if (daysLeft <= 0) return `${cleanTitle} today`

  switch (pickMirrorCountdownTemplate(daysLeft)) {
    case 'onlyUntil':
      return `Only ${timeLong} until ${cleanTitle}`
    case 'in':
      return `${cleanTitle} in ${timeLong}`
    case 'leftToGo':
      return `${timeLong} left to ${cleanTitle}`
    case 'countingTo':
      return `Counting to ${cleanTitle} in ${timeLong}`
    case 'isIn':
      return `${cleanTitle} is in ${timeLong}`
    case 'comingUp':
      return `${cleanTitle} coming up in ${timeLong}`
    case 'nextStop':
      return `Next stop ${cleanTitle} in ${timeLong}`
    case 'notLongNow':
      return `Not long now ${timeLong} until ${cleanTitle}`
    case 'bigDay':
      return `Big day ${cleanTitle} in ${timeLong}`
    case 'almostThere':
      return `Almost there ${timeLong} to ${cleanTitle}`
    case 'soonNow':
      return `${cleanTitle} soon ${timeLong}`
    case 'lastStretch':
      return `Last stretch - ${timeLong} until ${cleanTitle}`
    case 'closeNow':
    default:
      return `${cleanTitle} in ${timeLong}`
  }
}

function formatMirrorCountdownDaysNumber(days: number) {
  return String(Math.max(0, days))
}

function formatMirrorCountdownDaysUnit(days: number) {
  return 'DAYS'
}


const MIRROR_MODULE_HEADER_CLASS = "max-w-full shrink-0 truncate border-b border-current px-[clamp(0.24rem,0.72vw,0.55rem)] pb-[clamp(0.06rem,0.18vw,0.12rem)] text-[clamp(0.72rem,1.75vw,1.08rem)] font-medium leading-none tracking-[0.12em] uppercase"
const MIRROR_PRIMARY_TEXT_CLASS = "text-[clamp(0.7rem,1.5vw,0.98rem)] font-medium tracking-[0.04em]"
const MIRROR_SECONDARY_TEXT_CLASS = "text-[clamp(0.66rem,1.48vw,0.94rem)] font-medium tracking-[0.035em]"
const MIRROR_SUBTLE_TEXT_CLASS = "text-[clamp(0.5rem,1.08vw,0.72rem)] font-medium tracking-[0.04em]"

function MirrorModuleHeader({
  title,
  className = '',
  style,
}: {
  title: string
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <div className={`${MIRROR_MODULE_HEADER_CLASS}${className ? ` ${className}` : ''}`} style={style} title={title}>
      {title}
    </div>
  )
}

function parseMirrorCountdownDate(date: string | undefined) {
  const match = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(date) : null
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  return new Date(year, month - 1, day)
}

function mirrorCountdownWeekdayName(date: Date) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(date)
}

function formatMirrorCountdownShortStatus(daysLeft: number) {
  if (daysLeft <= 0) return 'Today'
  if (daysLeft === 1) return 'Tomorrow'
  return `In ${daysLeft} days`
}

function formatMirrorCountdownMediumBadge(language: AppLanguage, daysLeft: number, targetDate: string | undefined) {
  const date = parseMirrorCountdownDate(targetDate)
  if (!date) return ''
  if (daysLeft <= 0) return language === 'no' ? 'I dag' : 'Today'
  if (daysLeft === 1) return language === 'no' ? 'I morgen' : 'Tomorrow'
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date)
  if (daysLeft <= 6) return weekday
  if (daysLeft <= 13) return language === 'no' ? `Neste ${weekday}` : `Next ${weekday}`
  if (daysLeft < 60) return new Intl.DateTimeFormat(locale, { month: 'long' }).format(date)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date)
}

function formatMirrorCountdownUpcomingStatus(daysLeft: number, targetDate: string | undefined) {
  if (daysLeft <= 0) return 'Today'
  if (daysLeft === 1) return 'Tomorrow'

  const date = parseMirrorCountdownDate(targetDate)

  if (daysLeft <= 13) {
    if (!date) return `${daysLeft} days`
    const weekday = mirrorCountdownWeekdayName(date)
    return daysLeft <= 6 ? weekday : `Next ${weekday}`
  }

  if (daysLeft === 14) return 'In 2 weeks'

  return `${daysLeft} days`
}

function formatMirrorCountdownUpcomingLine(item: { title: string; targetDate?: string; daysLeft: number }) {
  return `${item.title} - ${formatMirrorCountdownUpcomingStatus(item.daysLeft, item.targetDate)}`
}

function mirrorCountdownYmdNumber(year: number, month: number, day: number) {
  return year * 10000 + (month + 1) * 100 + day
}

function mirrorCountdownTargetParts(targetDate: string | undefined) {
  const date = parseMirrorCountdownDate(targetDate)
  if (!date) return null
  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  }
}

function MirrorCountdownDayMarker({ kind }: { kind: 'crossed' | 'target' }) {
  if (kind === 'target') {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[clamp(0.02rem,0.1vw,0.08rem)] rounded-full border-[clamp(0.12rem,0.34vw,0.22rem)] border-current"
      />
    )
  }

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="absolute h-[clamp(0.12rem,0.34vw,0.22rem)] w-[88%] rotate-45 rounded-full bg-current" />
      <span className="absolute h-[clamp(0.12rem,0.34vw,0.22rem)] w-[88%] -rotate-45 rounded-full bg-current" />
    </span>
  )
}

function MirrorCountdownCalendarMonth({
  textColor,
  targetDate,
  monthOffset = 0,
  showWeekdays = true,
}: {
  textColor: string
  targetDate?: string
  monthOffset?: number
  showWeekdays?: boolean
}) {
  const now = new Date()
  const targetMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const { days, usedRows } = mirrorCalendarDays(now, monthOffset)
  const target = mirrorCountdownTargetParts(targetDate)
  const todayKey = mirrorCountdownYmdNumber(now.getFullYear(), now.getMonth(), now.getDate())
  const targetKey = target ? mirrorCountdownYmdNumber(target.year, target.month, target.day) : null
  const monthTitle = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(targetMonth)
  const year = targetMonth.getFullYear()
  const month = targetMonth.getMonth()

  return (
    <div className="flex h-full w-full min-w-0 items-center justify-center overflow-hidden px-[clamp(0.3rem,0.82vw,0.55rem)] py-[clamp(0.26rem,0.72vw,0.48rem)] leading-none">
      <div className="grid h-full max-h-[min(100%,11.25rem)] w-full max-w-[min(100%,15.8rem)] grid-rows-[auto_auto_1fr] gap-[clamp(0.16rem,0.46vw,0.34rem)]">
        <div className="min-w-0 truncate text-center text-[clamp(0.68rem,1.55vw,1rem)] font-bold tracking-[0.08em]">
          {monthTitle}
        </div>

        {showWeekdays ? (
          <div className="grid grid-cols-7 gap-x-[clamp(0.1rem,0.5vw,0.36rem)] text-center text-[clamp(0.54rem,1.18vw,0.78rem)] font-bold tracking-[0.1em]">
            {MIRROR_CALENDAR_WEEKDAYS.map((weekday) => (
              <div key={weekday} className="opacity-80">
                {weekday}
              </div>
            ))}
          </div>
        ) : (
          <div aria-hidden="true" className="h-0" />
        )}

        <div
          className="grid min-h-0 grid-cols-7 items-center gap-x-[clamp(0.1rem,0.5vw,0.36rem)] gap-y-[clamp(0.1rem,0.48vw,0.32rem)] text-center text-[clamp(0.72rem,1.72vw,1.12rem)] font-semibold tracking-[0.02em]"
          style={{ gridTemplateRows: `repeat(${usedRows}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: usedRows * 7 }).map((_, index) => {
            const day = days[index] ?? null
            const dayKey = day == null ? null : mirrorCountdownYmdNumber(year, month, day)
            const isTarget = !!target && target.year === year && target.month === month && target.day === day
            const isCrossed = dayKey !== null && targetKey !== null && dayKey < todayKey && dayKey < targetKey

            return (
              <div key={index} className="flex min-h-0 items-center justify-center">
                {day == null ? null : (
                  <span
                    className="relative flex aspect-square h-[clamp(1.24rem,3.35vw,2.12rem)] items-center justify-center"
                    style={{ color: textColor, opacity: 0.9 }}
                  >
                    <span className="relative z-10">{day}</span>
                    {isCrossed ? <MirrorCountdownDayMarker kind="crossed" /> : null}
                    {isTarget ? <MirrorCountdownDayMarker kind="target" /> : null}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function MirrorMediumCountdownCard({
  detail,
  fallbackTitle,
  language,
}: {
  detail: MirrorModuleDetail
  fallbackTitle: string
  language: AppLanguage
}) {
  const title = detail.countdownTitle || detail.primary || fallbackTitle || 'COUNTDOWN'
  const daysLeft = typeof detail.countdownDaysLeft === 'number' ? detail.countdownDaysLeft : null

  if (daysLeft === null) {
    return (
      <div className="flex h-full w-full items-center justify-center px-4 text-center leading-tight">
        <MirrorModuleHeader title={title} />
      </div>
    )
  }

  const daysNumber = formatMirrorCountdownDaysNumber(daysLeft)
  const daysUnit = formatMirrorCountdownDaysUnit(daysLeft)
  const badge = formatMirrorCountdownMediumBadge(language, daysLeft, detail.countdownTargetDate)

  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.5rem,1.45vw,0.95rem)] py-[clamp(0.45rem,1.2vw,0.8rem)] text-center leading-none">
      <div className="flex max-h-full w-full flex-col items-center justify-center gap-[clamp(0.42rem,1.22vw,0.72rem)] overflow-hidden">
        <MirrorModuleHeader title={title} />

        <div className="max-w-full shrink-0 truncate text-[clamp(2.2rem,7.4vw,4.8rem)] font-semibold tracking-[-0.06em]" title={daysNumber}>
          {daysNumber}
        </div>

        <div className="max-w-full shrink-0 truncate text-[clamp(0.58rem,1.34vw,0.86rem)] font-semibold tracking-[0.16em]" title={daysUnit}>
          {daysUnit}
        </div>

        {badge && <div
          className="max-w-[calc(100%-clamp(0.7rem,2vw,1.2rem))] shrink-0 truncate bg-white px-[clamp(0.78rem,2.1vw,1.25rem)] py-[clamp(0.36rem,0.92vw,0.62rem)] text-[clamp(0.72rem,1.65vw,1.08rem)] font-semibold tracking-[0.08em] text-black"
          title={badge}
        >
          {badge}
        </div>}
      </div>
    </div>
  )
}

function MirrorLargeCountdownCard({
  detail,
  fallbackTitle,
  language,
}: {
  detail: MirrorModuleDetail
  fallbackTitle: string
  language: AppLanguage
}) {
  const upcoming = Array.isArray(detail.countdownUpcoming) ? detail.countdownUpcoming : []

  return (
    <div className="grid h-full w-full grid-cols-[1fr_1fr] gap-[clamp(0.45rem,1.45vw,0.95rem)] overflow-hidden">
      <div className="min-w-0 overflow-hidden">
        <MirrorMediumCountdownCard detail={detail} fallbackTitle={fallbackTitle} language={language} />
      </div>

      <div className="flex min-w-0 items-center justify-center overflow-hidden px-[clamp(0.25rem,0.75vw,0.5rem)] py-[clamp(0.45rem,1.2vw,0.8rem)] text-center leading-none">
        {upcoming.length === 0 ? (
          <div className="max-w-full truncate text-[clamp(0.78rem,1.8vw,1.18rem)] font-semibold tracking-[0.08em]">
            No more events
          </div>
        ) : (
          <div className="flex max-h-full max-w-full flex-col items-stretch justify-center overflow-hidden">
            <div className="mb-[clamp(0.42rem,1.22vw,0.72rem)] flex shrink-0 justify-center">
              <MirrorModuleHeader title="COMING UP" />
            </div>

            <div className="flex max-w-full flex-col gap-[clamp(0.48rem,1.45vw,0.9rem)] overflow-hidden text-left">
              {upcoming.map((item, index) => {
                const line = formatMirrorCountdownUpcomingLine(item)

                return (
                  <div key={`${item.targetDate}-${item.title}-${index}`} className="flex min-w-0 items-center gap-[clamp(0.34rem,0.9vw,0.55rem)]" title={line}>
                    <span className="h-[clamp(0.28rem,0.7vw,0.42rem)] w-[clamp(0.28rem,0.7vw,0.42rem)] shrink-0 rounded-full bg-current" aria-hidden="true" />
                    <span className="min-w-0 truncate text-[clamp(0.58rem,1.34vw,0.86rem)] font-semibold tracking-[0.04em]">
                      {line}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function MirrorXLCountdownCard({
  detail,
  fallbackTitle,
  language,
  textColor,
}: {
  detail: MirrorModuleDetail
  fallbackTitle: string
  language: AppLanguage
  textColor: string
}) {
  const upcoming = Array.isArray(detail.countdownUpcoming) ? detail.countdownUpcoming : []

  return (
    <div className="grid h-full w-full grid-cols-[1fr_1fr] grid-rows-[1fr_1fr] gap-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
      <div className="min-h-0 min-w-0 overflow-hidden">
        <MirrorMediumCountdownCard detail={detail} fallbackTitle={fallbackTitle} language={language} />
      </div>

      <div className="min-h-0 min-w-0 overflow-hidden">
        <MirrorCountdownCalendarMonth textColor={textColor} targetDate={detail.countdownTargetDate} showWeekdays />
      </div>

      <div className="flex min-h-0 min-w-0 items-center justify-center overflow-hidden px-[clamp(0.25rem,0.75vw,0.5rem)] py-[clamp(0.45rem,1.2vw,0.8rem)] text-center leading-none">
        {upcoming.length === 0 ? (
          <div className="max-w-full truncate text-[clamp(0.78rem,1.8vw,1.18rem)] font-semibold tracking-[0.08em]">
            No more events
          </div>
        ) : (
          <div className="flex max-h-full max-w-full flex-col items-stretch justify-center overflow-hidden">
            <div className="mb-[clamp(0.42rem,1.22vw,0.72rem)] flex shrink-0 justify-center">
              <MirrorModuleHeader title="COMING UP" />
            </div>

            <div className="flex max-w-full flex-col gap-[clamp(0.48rem,1.45vw,0.9rem)] overflow-hidden text-left">
              {upcoming.map((item, index) => {
                const line = formatMirrorCountdownUpcomingLine(item)

                return (
                  <div key={`${item.targetDate}-${item.title}-${index}`} className="flex min-w-0 items-center gap-[clamp(0.34rem,0.9vw,0.55rem)]" title={line}>
                    <span className="h-[clamp(0.28rem,0.7vw,0.42rem)] w-[clamp(0.28rem,0.7vw,0.42rem)] shrink-0 rounded-full bg-current" aria-hidden="true" />
                    <span className="min-w-0 truncate text-[clamp(0.58rem,1.34vw,0.86rem)] font-semibold tracking-[0.04em]">
                      {line}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="min-h-0 min-w-0 overflow-hidden">
        <MirrorCountdownCalendarMonth textColor={textColor} targetDate={detail.countdownTargetDate} monthOffset={1} showWeekdays={false} />
      </div>
    </div>
  )
}

function MirrorMediumDateCard({
  language,
  textColor,
  frameBackground,
}: {
  language: AppLanguage
  textColor: string
  frameBackground: string
}) {
  const dateParts = mirrorMediumDateParts(language)

  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.42rem,1.15vw,0.72rem)] py-[clamp(0.28rem,0.76vw,0.52rem)] text-center leading-none">
      <div className="flex h-full max-h-[min(100%,10.35rem)] w-full max-w-[min(100%,8.4rem)] flex-col items-stretch overflow-hidden bg-transparent">
        <div className="flex shrink-0 items-center justify-center px-[clamp(0.26rem,0.75vw,0.5rem)] py-[clamp(0.12rem,0.32vw,0.22rem)] text-[clamp(0.48rem,1.15vw,0.72rem)] font-medium tracking-[0.32em] opacity-75">
          {dateParts.year}
        </div>

        <div className="flex shrink-0 items-center justify-center px-[clamp(0.28rem,0.8vw,0.52rem)] pt-[clamp(0.18rem,0.5vw,0.34rem)] text-[clamp(0.72rem,1.8vw,1.08rem)] font-bold tracking-[0.12em]">
          <span className="max-w-full truncate">{dateParts.month}</span>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center px-[clamp(0.3rem,0.86vw,0.56rem)] text-[clamp(2.25rem,6.8vw,4.35rem)] font-semibold tracking-[-0.08em]">
          {dateParts.day}
        </div>

        <div
          className="flex min-h-[clamp(1.28rem,3.05vw,1.9rem)] shrink-0 items-center justify-center px-[clamp(0.3rem,0.86vw,0.56rem)] py-[clamp(0.28rem,0.72vw,0.5rem)] text-[clamp(0.55rem,1.32vw,0.82rem)] font-bold tracking-[0.18em]"
          style={{ backgroundColor: '#ffffff', color: '#000000' }}
        >
          <span className="max-w-full truncate">{dateParts.weekday}</span>
        </div>
      </div>
    </div>
  )
}

function ymdKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function mirrorHolidaysFromConfig(cfg: Record<string, unknown>): MirrorHoliday[] {
  const raw = Array.isArray(cfg.holidays) ? cfg.holidays : []
  return raw
    .map((item) => {
      const record = modulesRecordFromUnknown(item)
      const date = String(record.date ?? '').slice(0, 10)
      const name = String(record.name ?? '').trim()
      return date && name ? { date, name } : null
    })
    .filter((item): item is MirrorHoliday => !!item)
    .sort((a, b) => a.date.localeCompare(b.date))
}

function isMirrorHoliday(holidays: MirrorHoliday[], year: number, month: number, day: number) {
  const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return holidays.some((holiday) => holiday.date === date)
}

function upcomingMirrorHolidays(holidays: MirrorHoliday[], today = new Date()) {
  const todayKey = ymdKey(today)
  const seenDates = new Set<string>()

  return holidays.filter((holiday) => {
    if (holiday.date < todayKey || seenDates.has(holiday.date)) return false
    seenDates.add(holiday.date)
    return true
  }).slice(0, 5)
}

function formatMirrorHolidayDate(date: string) {
  const [, month = '', day = ''] = date.split('-')
  return `${day.padStart(2, '0')}.${month.padStart(2, '0')}`
}

function MirrorMonthCalendar({
  textColor,
  language,
  monthOffset = 0,
  holidays = [],
  showHolidayDots = false,
  highlightDates = [],
  showMonthTitle = true,
  showWeekNumbers = false,
}: {
  textColor: string
  language: AppLanguage
  monthOffset?: number
  holidays?: MirrorHoliday[]
  showHolidayDots?: boolean
  highlightDates?: string[]
  showMonthTitle?: boolean
  showWeekNumbers?: boolean
}) {
  const now = new Date()
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const today = monthOffset === 0 ? now.getDate() : -1
  const { days, usedRows } = mirrorCalendarDays(now, monthOffset)
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  const monthTitle = new Intl.DateTimeFormat(locale, { month: 'long' }).format(target).toLocaleUpperCase(locale)
  const year = target.getFullYear()
  const month = target.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const highlightedDateCounts = highlightDates.reduce<Record<string, number>>((acc, date) => {
    const key = String(date).slice(0, 10)
    if (key) acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="flex h-full w-full min-w-0 translate-y-[clamp(0.18rem,0.62vw,0.42rem)] items-center justify-center overflow-hidden px-0 py-[clamp(0.16rem,0.44vw,0.32rem)] leading-none">
      <div className="grid h-full max-h-[min(90%,11.1rem)] w-full max-w-[min(100%,15.8rem)] grid-rows-[auto_auto_1fr] gap-[clamp(0.18rem,0.5vw,0.38rem)]">
        {showMonthTitle ? (
          <div className="min-w-0 truncate text-center text-[clamp(0.68rem,1.55vw,1rem)] font-bold tracking-[0.14em]">
            {monthTitle}
          </div>
        ) : (
          <div aria-hidden="true" className="h-0" />
        )}

        <div
          className="grid gap-x-[clamp(0.1rem,0.5vw,0.36rem)] text-center text-[clamp(0.54rem,1.18vw,0.78rem)] font-bold tracking-[0.1em]"
          style={{ gridTemplateColumns: `${showWeekNumbers ? 'minmax(1.15rem, 0.52fr) ' : ''}repeat(7, minmax(0, 1fr))` }}
        >
          {showWeekNumbers ? <div aria-hidden="true" /> : null}
          {MIRROR_CALENDAR_WEEKDAYS.map((weekday, index) => (
            <div key={weekday} className={index >= 5 ? 'opacity-45' : 'opacity-80'}>
              {weekday}
            </div>
          ))}
        </div>

        <div
          className="grid min-h-0 items-center gap-x-[clamp(0.1rem,0.5vw,0.36rem)] gap-y-[clamp(0.1rem,0.48vw,0.32rem)] text-center text-[clamp(0.72rem,1.72vw,1.12rem)] font-semibold tracking-[0.02em]"
          style={{
            gridTemplateColumns: `${showWeekNumbers ? 'minmax(1.15rem, 0.52fr) ' : ''}repeat(7, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${usedRows}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: usedRows }).map((_, rowIndex) => {
            const rowStart = rowIndex * 7
            const rowDays = days.slice(rowStart, rowStart + 7)
            const numberedRowDays = rowDays.filter((day): day is number => day != null)
            const sampleDay = Math.min(daysInMonth, Math.max(1, numberedRowDays[0] ?? 1))

            return (
              <React.Fragment key={`calendar-row-${rowIndex}`}>
                {showWeekNumbers ? (
                  <div className="flex min-h-0 items-center justify-center border-r border-current pr-[clamp(0.12rem,0.34vw,0.22rem)] text-[clamp(0.52rem,1.12vw,0.74rem)] opacity-70">
                    {numberedRowDays.length > 0 ? mirrorIsoWeekNumber(year, month, sampleDay) : null}
                  </div>
                ) : null}

                {rowDays.map((day, weekdayIndex) => {
                  const isWeekend = weekdayIndex >= 5
                  const isToday = day === today
                  const dateKey = day == null ? '' : `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                  const isHoliday = day != null && showHolidayDots && isMirrorHoliday(holidays, target.getFullYear(), target.getMonth(), day)
                  const highlightCount = day == null ? 0 : Math.min(3, highlightedDateCounts[dateKey] ?? 0)
                  const isHighlighted = highlightCount > 0

                  return (
                    <div key={`${rowIndex}-${weekdayIndex}`} className="flex min-h-0 items-center justify-center">
                      {day == null ? null : (
                        <span
                          className="relative flex aspect-square h-[clamp(1.24rem,3.35vw,2.12rem)] items-center justify-center rounded-full"
                          style={{
                            backgroundColor: isToday ? '#ffffff' : 'transparent',
                            color: isToday ? '#061b24' : textColor,
                            opacity: isToday ? 1 : isWeekend ? 0.42 : 0.88,
                          }}
                        >
                          {day}
                          {isHoliday || isHighlighted ? (
                            <span aria-hidden="true" className="absolute bottom-[clamp(0.1rem,0.32vw,0.2rem)] flex items-center justify-center gap-[clamp(0.05rem,0.16vw,0.1rem)]">
                              {Array.from({ length: isHighlighted ? highlightCount : 1 }).map((_, dotIndex) => (
                                <span
                                  key={dotIndex}
                                  className="h-[clamp(0.1rem,0.3vw,0.2rem)] w-[clamp(0.1rem,0.3vw,0.2rem)] rounded-full"
                                  style={{ backgroundColor: isToday ? '#061b24' : textColor }}
                                />
                              ))}
                            </span>
                          ) : null}
                        </span>
                      )}
                    </div>
                  )
                })}
              </React.Fragment>
            )
          })}
        </div>
      </div>
    </div>
  )
}


function MirrorHolidayList({ holidays, language }: { holidays: MirrorHoliday[]; language: AppLanguage }) {
  const upcoming = upcomingMirrorHolidays(holidays)
  const emptyLabel = language === 'no' ? 'Ingen helligdager' : 'No holidays'

  if (upcoming.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.8rem,2vw,1.6rem)] text-center text-[clamp(0.76rem,1.9vw,1.2rem)] font-semibold tracking-[0.08em] opacity-75">
        {emptyLabel}
      </div>
    )
  }

  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.8rem,2vw,1.6rem)] py-[clamp(0.75rem,1.9vw,1.45rem)]">
      <div className="grid w-fit max-w-full gap-[clamp(0.22rem,0.65vw,0.42rem)]">
        {upcoming.map((holiday) => (
          <div key={`${holiday.date}-${holiday.name}`} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-[clamp(0.5rem,1.45vw,1rem)] leading-none">
            <div className="shrink-0 text-[clamp(0.56rem,1.35vw,0.86rem)] font-medium tracking-[0.08em] opacity-80">
              {formatMirrorHolidayDate(holiday.date)}
            </div>
            <div className="min-w-0 truncate text-[clamp(0.7rem,1.8vw,1.16rem)] font-semibold tracking-[0.02em]">
              {holiday.name}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MirrorXLDateView({
  language,
  textColor,
  frameBackground,
  holidays,
}: {
  language: AppLanguage
  textColor: string
  frameBackground: string
  holidays: MirrorHoliday[]
}) {
  return (
    <div className="grid h-full w-full grid-rows-[1fr_1fr] gap-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
      <div className="grid min-h-0 grid-cols-[0.42fr_0.58fr] gap-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
        <div className="min-w-0 overflow-hidden">
          <MirrorMediumDateCard language={language} textColor={textColor} frameBackground={frameBackground} />
        </div>
        <div className="min-w-0 overflow-hidden">
          <MirrorMonthCalendar textColor={textColor} language={language} holidays={holidays} showHolidayDots />
        </div>
      </div>

      <div className="grid min-h-0 grid-cols-[0.42fr_0.58fr] gap-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
        <div className="min-w-0 overflow-hidden">
          <MirrorHolidayList holidays={holidays} language={language} />
        </div>
        <div className="min-w-0 overflow-hidden">
          <MirrorMonthCalendar textColor={textColor} language={language} monthOffset={1} holidays={holidays} showHolidayDots />
        </div>
      </div>
    </div>
  )
}

function mirrorSurfRatingWord(rating: number | undefined) {
  return rating == null ? '--' : surfRatingLabel(rating)
}

type MirrorSurfTrend = { symbol: '↑' | '−' | '↓'; label: string }

function mirrorOsloHour(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo',
    hour: '2-digit',
    hour12: false,
  }).format(now))

  return Number.isFinite(hour) ? hour : now.getHours()
}

function mirrorCurrentSurfDaypartIndex(now = new Date()) {
  const hour = mirrorOsloHour(now)
  if (hour >= 21) return 0
  if (hour < 10) return 0
  if (hour < 14) return 1
  if (hour < 18) return 2
  return 3
}

function mirrorSurfTrend(detail: MirrorModuleDetail): MirrorSurfTrend | null {
  const rawDayparts = Array.isArray(detail.surfDayparts) ? detail.surfDayparts : []
  const dayparts = rawDayparts
    .map((part, index) => normalizeMirrorLargeSurfDaypart(part, `Daypart ${index + 1}`))
    .filter((part) => part.rating !== undefined)

  if (dayparts.length <= 1) return null

  const currentIndex = Math.min(mirrorCurrentSurfDaypartIndex(), dayparts.length - 1)
  const fromIndex = currentIndex >= dayparts.length - 1 ? dayparts.length - 2 : currentIndex
  const toIndex = Math.min(fromIndex + 1, dayparts.length - 1)
  const fromRating = dayparts[fromIndex]?.rating ?? finiteMirrorNumber(detail.rating ?? detail.primary)
  const compareRating = dayparts[toIndex]?.rating

  if (fromRating === undefined || compareRating === undefined) return null

  const delta = compareRating - fromRating
  if (delta >= 0.5) return { symbol: '↑', label: 'Surf trend: improving' }
  if (delta <= -0.5) return { symbol: '↓', label: 'Surf trend: worsening' }
  return { symbol: '−', label: 'Surf trend: staying steady' }
}

const MIRROR_GROCERIES_EMPTY_MESSAGES: Record<AppLanguage, string[]> = {
  en: ['Fridge is stacked', 'Kitchen looks good', 'Nothing needed', 'Grocery run complete', 'Fully stocked', 'Looking good'],
  no: ['Kjøleskapet er fullt', 'Kjøkkenet ser bra ut', 'Ingenting trengs', 'Handleturen er ferdig', 'Alt er på lager', 'Ser bra ut'],
}

function mirrorGroceriesRotationStep() {
  return Math.floor(Date.now() / (4 * 60 * 60 * 1000))
}

function mirrorGroceriesEmptyMessage(language: AppLanguage) {
  const messages = MIRROR_GROCERIES_EMPTY_MESSAGES[language] ?? MIRROR_GROCERIES_EMPTY_MESSAGES.en
  return messages[mirrorGroceriesRotationStep() % messages.length]
}

function mirrorGroceriesHeader(detail: MirrorModuleDetail, language: AppLanguage) {
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  const dinnerTitle = typeof detail.dinnerTodayTitle === 'string' ? detail.dinnerTodayTitle.trim() : ''
  if (dinnerTitle) return dinnerTitle.toLocaleUpperCase(locale)
  const listHeader = language === 'no' ? 'Handleliste:' : 'Grocery List:'
  return listHeader.toLocaleUpperCase(locale)
}

function mirrorGroceriesItems(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.groceryItems) ? detail.groceryItems : []
  return rawItems.map((item) => String(item).trim()).filter(Boolean)
}

function mirrorGroceriesVisibleItems(detail: MirrorModuleDetail, maxVisibleItems = 3) {
  const items = mirrorGroceriesItems(detail)
  const visibleCount = Math.min(items.length, maxVisibleItems)
  if (visibleCount <= 0) return []
  if (items.length <= visibleCount) return items.slice(0, visibleCount)

  const start = mirrorGroceriesRotationStep() % items.length
  return Array.from({ length: visibleCount }, (_, index) => items[(start + index) % items.length])
}

function mirrorGroceriesOverflowLabel(detail: MirrorModuleDetail, language: AppLanguage, maxVisibleItems = 3) {
  const remainingCount = Math.max(0, mirrorGroceriesItems(detail).length - maxVisibleItems)
  if (remainingCount <= 0) return ''

  return language === 'no' ? `+${remainingCount} varer` : `+${remainingCount} items`
}

function mirrorGroceriesUppercase(value: string, language: AppLanguage) {
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  return value.toLocaleUpperCase(locale)
}

function mirrorGroceriesListHeader(language: AppLanguage) {
  return mirrorGroceriesUppercase(language === 'no' ? 'Handleliste' : 'Grocery List', language)
}

function mirrorGroceriesMediumHeader(detail: MirrorModuleDetail, language: AppLanguage) {
  const dinnerTitle = typeof detail.dinnerTodayTitle === 'string' ? detail.dinnerTodayTitle.trim() : ''
  return mirrorGroceriesUppercase(dinnerTitle || (language === 'no' ? 'Handleliste' : 'Grocery List'), language)
}

function mirrorGroceriesTodayDinnerLabel(language: AppLanguage) {
  return language === 'no' ? 'Middag i dag' : "Today's Dinner"
}

function mirrorGroceriesMediumEmptyLine(language: AppLanguage) {
  return mirrorGroceriesEmptyMessage(language)
}

function mirrorGroceriesRunningLowLine(name: string, label: string) {
  const normalizedLabel = label.trim().toLocaleLowerCase()
  return normalizedLabel ? `${name} · ${normalizedLabel}` : name
}

function mirrorGroceriesRunningLow(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.groceryRunningLow) ? detail.groceryRunningLow : []
  return rawItems
    .map((item) => ({
      name: String(item?.name ?? '').trim(),
      label: String(item?.label ?? '').trim(),
    }))
    .filter((item) => item.name)
    .slice(0, 3)
}

function mirrorGroceriesMealIdeas(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.groceryMealIdeas) ? detail.groceryMealIdeas : []
  return rawItems
    .map((item) => ({
      name: String(item?.name ?? '').trim(),
      missing: Array.isArray(item?.missing) ? item.missing.map((value) => String(value).trim()).filter(Boolean).slice(0, 2) : [],
    }))
    .filter((item) => item.name)
    .slice(0, 2)
}

function mirrorGroceriesDinnerPlan(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.groceryDinnerPlan) ? detail.groceryDinnerPlan : []
  return rawItems
    .map((item) => ({
      date: String(item?.date ?? '').slice(0, 10),
      title: String(item?.title ?? '').trim(),
    }))
    .filter((item) => item.date && item.title)
    .slice(0, 7)
}

function mirrorGroceriesDinnerDayLabel(date: string, language: AppLanguage) {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return date.slice(5)
  const locale = language === 'no' ? 'nb-NO' : 'en-GB'
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(parsed).replace('.', '')
}

function mirrorGroceriesMediumEmptyInsight(detail: MirrorModuleDetail, language: AppLanguage) {
  const runningLow = mirrorGroceriesRunningLow(detail)
  if (runningLow.length > 0) {
    return {
      title: language === 'no' ? 'Snart lite av' : 'Might be low on',
      lines: runningLow.map((item) => mirrorGroceriesRunningLowLine(item.name, item.label)),
    }
  }

  const mealIdeas = mirrorGroceriesMealIdeas(detail)
  if (mealIdeas.length > 0) {
    return {
      title: language === 'no' ? 'Middagstips' : 'Dinner ideas',
      lines: mealIdeas.map((item) => {
        if (item.missing.length <= 0) return item.name
        const missingPrefix = language === 'no' ? 'mangler' : 'missing'
        return `${item.name} (${missingPrefix}: ${item.missing.join(', ')})`
      }),
    }
  }

  return null
}

function MirrorGroceryMediumList({ items, overflowLabel, mutedColor }: { items: string[]; overflowLabel: string; mutedColor: string }) {
  if (items.length <= 0) return null

  if (items.length <= 6) {
    return (
      <div className="flex min-h-0 flex-1 items-start justify-center pt-[clamp(0.36rem,0.9vw,0.58rem)]">
        <div className="flex w-fit max-w-full flex-col items-start gap-[clamp(0.34rem,0.9vw,0.58rem)]">
          {items.map((item, index) => (
            <div key={`${item}-${index}`} className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.42rem,1.15vw,0.68rem)] text-left leading-none">
              <span className="h-[clamp(0.28rem,0.62vw,0.4rem)] w-[clamp(0.28rem,0.62vw,0.4rem)] rounded-full bg-current" aria-hidden="true" />
              <span className="min-w-0 truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" title={item}>
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const leftCount = Math.ceil(items.length / 2)
  const columns = [items.slice(0, leftCount), items.slice(leftCount)]

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-start pt-[clamp(0.36rem,0.9vw,0.58rem)]">
      <div className="grid min-h-0 w-full grid-cols-2 gap-x-[clamp(0.42rem,1.1vw,0.72rem)]">
        {columns.map((column, columnIndex) => (
          <div key={columnIndex} className="flex min-w-0 justify-center">
            <div className="flex w-fit max-w-full flex-col items-start gap-[clamp(0.34rem,0.9vw,0.58rem)]">
              {column.map((item, index) => (
                <div key={`${item}-${columnIndex}-${index}`} className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.42rem,1.15vw,0.68rem)] text-left leading-none">
                  <span className="h-[clamp(0.28rem,0.62vw,0.4rem)] w-[clamp(0.28rem,0.62vw,0.4rem)] rounded-full bg-current" aria-hidden="true" />
                  <span className="min-w-0 truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" title={item}>
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {overflowLabel && (
        <div className="mt-[clamp(0.34rem,0.9vw,0.58rem)] max-w-full truncate text-center text-[clamp(0.58rem,1.25vw,0.78rem)] font-medium tracking-[0.055em]" style={{ color: mutedColor }} title={overflowLabel}>
          {overflowLabel}
        </div>
      )}
    </div>
  )
}

function MirrorGroceriesHeader({ header }: { header: string }) {
  return <MirrorModuleHeader title={header} />
}

function MirrorGroceriesMediumPanel({
  detail,
  language,
  mutedColor,
  header,
  showDinnerLabel = false,
  showEmptyInsight = true,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
  header: string
  showDinnerLabel?: boolean
  showEmptyInsight?: boolean
}) {
  const visibleItems = mirrorGroceriesVisibleItems(detail, 12)
  const overflowLabel = mirrorGroceriesOverflowLabel(detail, language, 12)
  const emptyInsight = visibleItems.length <= 0 && showEmptyInsight ? mirrorGroceriesMediumEmptyInsight(detail, language) : null

  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden text-center leading-none">
      {showDinnerLabel && (
        <div
          className="max-w-full truncate pb-[clamp(0.22rem,0.58vw,0.4rem)] text-[clamp(0.52rem,1.16vw,0.74rem)] font-medium tracking-[0.055em]"
          style={{ color: mutedColor }}
          title={mirrorGroceriesTodayDinnerLabel(language)}
        >
          {mirrorGroceriesTodayDinnerLabel(language)}
        </div>
      )}

      <MirrorGroceriesHeader header={header} />

      {visibleItems.length <= 0 ? (
        emptyInsight ? (
          <div className="mt-[clamp(0.44rem,1.1vw,0.74rem)] flex min-h-0 w-full flex-1 flex-col items-center justify-start gap-[clamp(0.26rem,0.7vw,0.46rem)] overflow-hidden">
            <div className="max-w-full truncate text-[clamp(0.56rem,1.25vw,0.78rem)] font-semibold tracking-[0.075em]" style={{ color: mutedColor }} title={emptyInsight.title}>
              {emptyInsight.title}
            </div>
            <div className="flex max-w-full flex-col items-center gap-[clamp(0.24rem,0.58vw,0.38rem)]">
              {emptyInsight.lines.map((line, index) => (
                <div key={`${line}-${index}`} className="max-w-full truncate text-[clamp(0.62rem,1.4vw,0.88rem)] font-medium tracking-[0.045em]" title={line}>
                  {line}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-[clamp(0.48rem,1.25vw,0.82rem)] max-w-full truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" style={{ color: mutedColor }} title={mirrorGroceriesMediumEmptyLine(language)}>
            {mirrorGroceriesMediumEmptyLine(language)}
          </div>
        )
      ) : (
        <MirrorGroceryMediumList items={visibleItems} overflowLabel={overflowLabel} mutedColor={mutedColor} />
      )}
    </div>
  )
}

function MirrorGroceriesMediumCard({
  detail,
  language,
  mutedColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
}) {
  const dinnerTitle = typeof detail.dinnerTodayTitle === 'string' ? detail.dinnerTodayTitle.trim() : ''

  return (
    <div className="flex h-full w-full flex-col px-[clamp(0.62rem,1.7vw,1.2rem)] py-[clamp(0.58rem,1.55vw,0.95rem)]">
      <MirrorGroceriesMediumPanel
        detail={detail}
        language={language}
        mutedColor={mutedColor}
        header={mirrorGroceriesMediumHeader(detail, language)}
        showDinnerLabel={dinnerTitle.length > 0}
      />
    </div>
  )
}

function MirrorGroceriesDinnerPlanList({ detail, language, mutedColor }: { detail: MirrorModuleDetail; language: AppLanguage; mutedColor: string }) {
  const plan = mirrorGroceriesDinnerPlan(detail)

  if (plan.length <= 0) {
    return (
      <div className="mt-[clamp(0.48rem,1.25vw,0.82rem)] max-w-full truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" style={{ color: mutedColor }}>
        {language === 'no' ? 'Ingen middager planlagt' : 'No dinners planned'}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 items-start justify-center pt-[clamp(0.36rem,0.9vw,0.58rem)]">
      <div className="grid w-fit max-w-full grid-cols-[auto_minmax(0,1fr)] gap-x-[clamp(0.52rem,1.25vw,0.84rem)] gap-y-[clamp(0.34rem,0.9vw,0.58rem)] text-left leading-none">
        {plan.map((item, index) => {
          const label = `${mirrorGroceriesDinnerDayLabel(item.date, language)}:`
          return (
            <React.Fragment key={`${item.date}-${item.title}-${index}`}>
              <div className="max-w-full truncate text-[clamp(0.58rem,1.3vw,0.82rem)] font-semibold tracking-[0.05em]" title={label}>
                {label}
              </div>
              <div className="min-w-0 truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" title={item.title}>
                {item.title}
              </div>
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}

function MirrorGroceriesLargeCard({
  detail,
  language,
  mutedColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
}) {
  const dinnerTitle = typeof detail.dinnerTodayTitle === 'string' ? detail.dinnerTodayTitle.trim() : ''
  const rightHeader = mirrorGroceriesUppercase(dinnerTitle || (language === 'no' ? 'Ukemeny' : 'Weekly Menu'), language)

  return (
    <div className="grid h-full w-full grid-cols-2 gap-[clamp(0.75rem,2vw,1.4rem)] overflow-hidden px-[clamp(0.62rem,1.7vw,1.2rem)] py-[clamp(0.58rem,1.55vw,0.95rem)]">
      <MirrorGroceriesMediumPanel
        detail={detail}
        language={language}
        mutedColor={mutedColor}
        header={mirrorGroceriesListHeader(language)}
      />

      <div className="flex h-full w-full flex-col items-center overflow-hidden text-center leading-none">
        {dinnerTitle && (
          <div
            className="max-w-full truncate pb-[clamp(0.22rem,0.58vw,0.4rem)] text-[clamp(0.52rem,1.16vw,0.74rem)] font-medium tracking-[0.055em]"
            style={{ color: mutedColor }}
            title={mirrorGroceriesTodayDinnerLabel(language)}
          >
            {mirrorGroceriesTodayDinnerLabel(language)}
          </div>
        )}
        <MirrorGroceriesHeader header={rightHeader} />
        <MirrorGroceriesDinnerPlanList detail={detail} language={language} mutedColor={mutedColor} />
      </div>
    </div>
  )
}

function MirrorGroceriesRunningLowList({ detail, mutedColor, language }: { detail: MirrorModuleDetail; mutedColor: string; language: AppLanguage }) {
  const runningLow = mirrorGroceriesRunningLow(detail)

  if (runningLow.length <= 0) {
    return (
      <div className="mt-[clamp(0.48rem,1.25vw,0.82rem)] max-w-full truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" style={{ color: mutedColor }}>
        {language === 'no' ? 'Alt ser bra ut' : 'All stocked'}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 items-start justify-center pt-[clamp(0.36rem,0.9vw,0.58rem)]">
      <div className="flex w-fit max-w-full flex-col items-start gap-[clamp(0.34rem,0.9vw,0.58rem)]">
        {runningLow.map((item, index) => {
          const line = mirrorGroceriesRunningLowLine(item.name, item.label)
          return (
            <div key={`${line}-${index}`} className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.34rem,0.95vw,0.58rem)] text-left leading-none">
              <span className="h-[clamp(0.2rem,0.46vw,0.3rem)] w-[clamp(0.2rem,0.46vw,0.3rem)] rounded-[0.08rem] bg-current opacity-80" aria-hidden="true" />
              <span className="min-w-0 truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" title={line}>
                {line}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MirrorGroceriesMealIdeasList({ detail, mutedColor, language }: { detail: MirrorModuleDetail; mutedColor: string; language: AppLanguage }) {
  const mealIdeas = mirrorGroceriesMealIdeas(detail)

  if (mealIdeas.length <= 0) {
    return (
      <div className="mt-[clamp(0.48rem,1.25vw,0.82rem)] flex max-w-full flex-col items-center gap-[clamp(0.24rem,0.58vw,0.38rem)] text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" style={{ color: mutedColor }}>
        <div className="max-w-full truncate" title={language === 'no' ? 'Lærer fortsatt kjøkkenet ditt' : 'Still learning your kitchen'}>
          {language === 'no' ? 'Lærer fortsatt kjøkkenet ditt' : 'Still learning your kitchen'}
        </div>
        <div className="max-w-full truncate" title={language === 'no' ? 'Forslag kommer over tid' : 'Suggestions appear over time'}>
          {language === 'no' ? 'Forslag kommer over tid' : 'Suggestions appear over time'}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 items-start justify-center pt-[clamp(0.36rem,0.9vw,0.58rem)]">
      <div className="flex w-fit max-w-full flex-col items-start gap-[clamp(0.54rem,1.28vw,0.9rem)] text-left leading-none">
        {mealIdeas.map((item, index) => {
          const missingLine = item.missing.length > 0 ? `${language === 'no' ? 'mangler' : 'missing'}: ${item.missing.join(', ')}` : ''
          return (
            <div key={`${item.name}-${index}`} className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] gap-x-[clamp(0.42rem,1.15vw,0.68rem)]">
              <span className="mt-[clamp(0.18rem,0.42vw,0.28rem)] h-[clamp(0.28rem,0.62vw,0.4rem)] w-[clamp(0.28rem,0.62vw,0.4rem)] rounded-full bg-current" aria-hidden="true" />
              <div className="min-w-0">
                <div className="truncate text-[clamp(0.64rem,1.45vw,0.9rem)] font-medium tracking-[0.045em]" title={item.name}>
                  {item.name}
                </div>
                {missingLine && (
                  <div className="mt-[clamp(0.16rem,0.42vw,0.28rem)] truncate text-[clamp(0.54rem,1.15vw,0.74rem)] font-medium tracking-[0.04em]" style={{ color: mutedColor }} title={missingLine}>
                    {missingLine}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MirrorGroceriesXLInsightPanel({
  header,
  children,
}: {
  header: string
  children: React.ReactNode
}) {
  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden text-center leading-none">
      <MirrorGroceriesHeader header={header} />
      {children}
    </div>
  )
}

function MirrorGroceriesXLCard({ detail, language, mutedColor }: { detail: MirrorModuleDetail; language: AppLanguage; mutedColor: string }) {
  const dinnerTitle = typeof detail.dinnerTodayTitle === 'string' ? detail.dinnerTodayTitle.trim() : ''
  const rightHeader = mirrorGroceriesUppercase(dinnerTitle || (language === 'no' ? 'Ukemeny' : 'Weekly Menu'), language)

  return (
    <div className="grid h-full w-full grid-rows-2 gap-[clamp(1.44rem,3.5vw,2.1rem)] overflow-hidden px-[clamp(0.62rem,1.7vw,1.2rem)] py-[clamp(0.58rem,1.55vw,0.95rem)]">
      <div className="grid min-h-0 w-full grid-cols-2 gap-[clamp(0.75rem,2vw,1.4rem)] overflow-hidden">
        <MirrorGroceriesMediumPanel
          detail={detail}
          language={language}
          mutedColor={mutedColor}
          header={mirrorGroceriesListHeader(language)}
          showEmptyInsight={false}
        />

        <div className="flex h-full w-full flex-col items-center overflow-hidden text-center leading-none">
          {dinnerTitle && (
            <div
              className="max-w-full truncate pb-[clamp(0.22rem,0.58vw,0.4rem)] text-[clamp(0.52rem,1.16vw,0.74rem)] font-medium tracking-[0.055em]"
              style={{ color: mutedColor }}
              title={mirrorGroceriesTodayDinnerLabel(language)}
            >
              {mirrorGroceriesTodayDinnerLabel(language)}
            </div>
          )}
          <MirrorGroceriesHeader header={rightHeader} />
          <MirrorGroceriesDinnerPlanList detail={detail} language={language} mutedColor={mutedColor} />
        </div>
      </div>

      <div className="grid min-h-0 w-full grid-cols-2 gap-[clamp(0.95rem,2.35vw,1.65rem)] overflow-hidden">
        <MirrorGroceriesXLInsightPanel header={mirrorGroceriesUppercase(language === 'no' ? 'Snart tom' : 'Running Low', language)}>
          <MirrorGroceriesRunningLowList detail={detail} mutedColor={mutedColor} language={language} />
        </MirrorGroceriesXLInsightPanel>

        <MirrorGroceriesXLInsightPanel header={mirrorGroceriesUppercase(language === 'no' ? 'Middagstips' : 'Meal Ideas', language)}>
          <MirrorGroceriesMealIdeasList detail={detail} mutedColor={mutedColor} language={language} />
        </MirrorGroceriesXLInsightPanel>
      </div>
    </div>
  )
}

function mirrorRemindersHeader(detail: MirrorModuleDetail, language: AppLanguage) {
  const header = typeof detail.reminderHeader === 'string' ? detail.reminderHeader.trim() : ''
  if (header) return header

  const fallbackDate = typeof detail.tertiary === 'string' ? detail.tertiary.trim() : ''
  return fallbackDate || (language === 'no' ? 'Påminnelser' : 'Reminders')
}

function mirrorReminderItems(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.reminderItems) ? detail.reminderItems : []
  return rawItems.map((item) => String(item).trim()).filter(Boolean).slice(0, 3)
}

function mirrorMediumReminderItems(detail: MirrorModuleDetail) {
  const rawItems = Array.isArray(detail.reminderMediumItems) ? detail.reminderMediumItems : detail.reminderItems
  return (Array.isArray(rawItems) ? rawItems : []).map((item) => String(item).trim()).filter(Boolean).slice(0, 4)
}

function mirrorReminderCalendarDates(detail: MirrorModuleDetail) {
  return (Array.isArray(detail.reminderCalendarDates) ? detail.reminderCalendarDates : [])
    .map((date) => String(date).slice(0, 10))
    .filter(Boolean)
}

function mirrorReminderNextItems(detail: MirrorModuleDetail) {
  return (Array.isArray(detail.reminderNextItems) ? detail.reminderNextItems : [])
    .map((item) => ({
      date: String(item?.date ?? '').slice(0, 10),
      title: String(item?.title ?? '').trim(),
    }))
    .filter((item) => item.date && item.title)
    .slice(0, 5)
}

function formatMirrorReminderListDate(date: string) {
  const [, month = '', day = ''] = String(date).slice(0, 10).split('-')
  return `${day.padStart(2, '0')}.${month.padStart(2, '0')}`
}

function mirrorRemindersEmptyMessage(language: AppLanguage) {
  return language === 'no' ? 'Alt gjort' : 'All done'
}



function mirrorAiAssistantHeader(detail: MirrorModuleDetail, language: AppLanguage) {
  const raw = typeof detail.aiAssistantTopicTitle === 'string' ? detail.aiAssistantTopicTitle : ''
  return raw.trim() || aiAssistantDefaultTopicTitle(language)
}

// Empty unread state headers: English NOTHING NEW, Norwegian INGENTING NYTT.
function mirrorAiAssistantEmptyHeader(detail: MirrorModuleDetail, language: AppLanguage) {
  const count = Math.max(0, Math.floor(Number(detail.aiAssistantActiveWatchCount) || 0))
  if (count <= 0) return 'RE:MIND'
  return aiAssistantNoUpdatesHeader(language)
}

function mirrorAiAssistantItems(detail: MirrorModuleDetail, maxItems: number, recapWords: number, language: AppLanguage) {
  return (Array.isArray(detail.aiAssistantItems) ? detail.aiAssistantItems : [])
    .map((item) => {
      const headline = String(item?.headline ?? '').trim()
      return {
        id: String(item?.id ?? '').trim(),
        headline,
        summary: sanitizeAiAssistantMirrorSummary(item?.summary, headline, recapWords),
        created_at: String(item?.created_at ?? '').trim(),
        topicTitle: simplifyAiAssistantTopicTitle(item?.topicTitle, language),
      }
    })
    .filter((item) => item.id && item.headline)
    .slice(0, maxItems)
}

function mirrorAiAssistantNothingFollowedMessage(language: AppLanguage) {
  return language === 'no' ? 'Følger ikke med på noe ennå' : 'Nothing followed yet'
}

function mirrorAiAssistantFollowingHeader(language: AppLanguage) {
  return language === 'no' ? 'FØLGER MED' : 'FOLLOWING'
}

function mirrorAiAssistantNoUpdatesBody(language: AppLanguage) {
  return language === 'no' ? 'Ingen nye oppdateringer' : 'No new updates'
}

function mirrorAiAssistantActiveWatchTopics(detail: MirrorModuleDetail, language: AppLanguage) {
  const seen = new Set<string>()
  return (Array.isArray(detail.aiAssistantActiveWatchTopics) ? detail.aiAssistantActiveWatchTopics : [])
    .map((topic) => simplifyAiAssistantTopicTitle(topic, language))
    .filter((topic) => {
      if (!topic || seen.has(topic)) return false
      seen.add(topic)
      return true
    })
}

function mirrorAiAssistantCheckedLabel(value: string | null | undefined, language: AppLanguage) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startValue = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const dayDiff = Math.round((startToday - startValue) / (24 * 60 * 60 * 1000))
  const time = new Intl.DateTimeFormat(language === 'no' ? 'nb-NO' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
  if (dayDiff <= 0) return language === 'no' ? `Sjekket i dag ${time}` : `Checked today ${time}`
  if (dayDiff === 1) return language === 'no' ? `Sjekket i går ${time}` : `Checked yesterday ${time}`
  return language === 'no' ? `Sjekket ${date.toLocaleDateString('nb-NO')} ${time}` : `Checked ${date.toLocaleDateString('en-GB')} ${time}`
}

function mirrorAiAssistantEmptyStatus(detail: MirrorModuleDetail, language: AppLanguage) {
  const count = Math.max(0, Math.floor(Number(detail.aiAssistantActiveWatchCount) || 0))
  if (count <= 0) return mirrorAiAssistantNothingFollowedMessage(language)
  const countLabel = language === 'no' ? `Følger ${count} ${count === 1 ? 'ting' : 'ting'}` : `Following ${count} ${count === 1 ? 'thing' : 'things'}`
  const checked = mirrorAiAssistantCheckedLabel(detail.aiAssistantLastCheckedAt, language)
  return checked ? `${countLabel} · ${checked}` : countLabel
}

function mirrorAiAssistantDiscoveredLabel(value: string, language: AppLanguage) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return language === 'no' ? 'Oppdaget nylig' : 'Discovered recently'
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startValue = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const dayDiff = Math.round((startToday - startValue) / (24 * 60 * 60 * 1000))
  if (dayDiff <= 0) return language === 'no' ? 'Oppdaget i dag' : 'Discovered today'
  if (dayDiff === 1) return language === 'no' ? 'Oppdaget i går' : 'Discovered yesterday'
  return language === 'no' ? `Oppdaget for ${dayDiff} dager siden` : `Discovered ${dayDiff} days ago`
}

function mirrorAiAssistantMoreLabel(count: number, language: AppLanguage) {
  if (count <= 0) return ''
  return language === 'no' ? `+ ${count} til` : `+ ${count} more`
}

function MirrorAiAssistantHeadline({ children, lines, className = '' }: { children: React.ReactNode; lines: 2 | 3; className?: string }) {
  return <div className={`mx-auto overflow-hidden text-balance text-center [-webkit-box-orient:vertical] [display:-webkit-box] ${lines === 2 ? '[-webkit-line-clamp:2]' : '[-webkit-line-clamp:3]'} ${className}`}>{children}</div>
}

function MirrorAiAssistantRecap({ children, lines, className = '', mutedColor }: { children: React.ReactNode; lines: 2 | 3 | 4; className?: string; mutedColor: string }) {
  if (!children) return null
  return <div className={`mx-auto overflow-hidden text-balance text-center font-medium leading-[1.18] tracking-[0.01em] [-webkit-box-orient:vertical] [display:-webkit-box] ${lines === 4 ? '[-webkit-line-clamp:4]' : lines === 3 ? '[-webkit-line-clamp:3]' : '[-webkit-line-clamp:2]'} ${className}`} style={{ color: mutedColor }}>{children}</div>
}

const MIRROR_ASSISTANT_SHELL_CLASS = "px-[clamp(0.8rem,2vw,1.35rem)] py-[clamp(0.75rem,1.85vw,1.25rem)]"
const MIRROR_ASSISTANT_SMALL_SHELL_CLASS = "px-[clamp(0.45rem,1.2vw,0.8rem)] pb-[clamp(0.38rem,0.95vw,0.62rem)] pt-[clamp(0.65rem,1.7vw,1rem)]"
const MIRROR_ASSISTANT_BODY_CLASS = "gap-[clamp(0.58rem,1.35vw,0.96rem)] py-[clamp(0.5rem,1.2vw,0.95rem)]"
const MIRROR_ASSISTANT_SMALL_BODY_CLASS = "w-full"
const MIRROR_ASSISTANT_SMALL_HEADLINE_CLASS = "w-full max-w-full text-[clamp(0.68rem,1.6vw,0.96rem)] font-medium leading-[1.09] tracking-[0.04em]"
const MIRROR_ASSISTANT_HEADER_ROW_CLASS = "flex h-[clamp(1.02rem,2.48vw,1.52rem)] shrink-0 items-start justify-center"

function MirrorAiAssistantLayout({ header, children, className = '', contentClassName = '' }: { header: string; children: React.ReactNode; className?: string; contentClassName?: string }) {
  return (
    <div className={`relative flex h-full w-full flex-col items-center overflow-hidden text-center leading-none ${className}`}>
      <div className={MIRROR_ASSISTANT_HEADER_ROW_CLASS}>
        <MirrorModuleHeader title={header} className="mx-auto" />
      </div>
      <div className={`flex min-h-0 w-full flex-1 flex-col items-center justify-center ${contentClassName}`}>
        {children}
      </div>
    </div>
  )
}

function MirrorAiAssistantCard({ detail, language, mutedColor, borderColor, maxItems, variant }: { detail: MirrorModuleDetail; language: AppLanguage; mutedColor: string; borderColor: string; maxItems: number; variant: 'small' | 'medium' | 'large' | 'xl' }) {
  const displayLimit = variant === 'small' || variant === 'medium' ? 1 : 2
  const recapWords = variant === 'large' || variant === 'xl' ? 42 : variant === 'medium' ? 28 : 0
  const items = mirrorAiAssistantItems(detail, Math.min(maxItems, displayLimit), recapWords, language)
  const header = items[0]?.topicTitle || mirrorAiAssistantEmptyHeader(detail, language)
  const overflowCount = Math.max(0, Math.floor(Number(detail.aiAssistantOverflowCount) || 0))
  const moreLabel = mirrorAiAssistantMoreLabel(overflowCount, language)

  if (items.length <= 0) {
    return (
      <MirrorAiAssistantLayout
        header={header}
        className={variant === 'small' ? MIRROR_ASSISTANT_SMALL_SHELL_CLASS : MIRROR_ASSISTANT_SHELL_CLASS}
        contentClassName={variant === 'small' ? MIRROR_ASSISTANT_SMALL_BODY_CLASS : MIRROR_ASSISTANT_BODY_CLASS}
      >
        <div className={`max-w-full leading-[1.18] ${MIRROR_SECONDARY_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantEmptyStatus(detail, language)}</div>
      </MirrorAiAssistantLayout>
    )
  }

  if (variant === 'small') {
    const item = items[0]
    return (
      <MirrorAiAssistantLayout
        header={header}
        className={MIRROR_ASSISTANT_SMALL_SHELL_CLASS}
        contentClassName={MIRROR_ASSISTANT_SMALL_BODY_CLASS}
      >
        <MirrorAiAssistantHeadline lines={2} className={MIRROR_ASSISTANT_SMALL_HEADLINE_CLASS}>{item.headline}</MirrorAiAssistantHeadline>
      </MirrorAiAssistantLayout>
    )
  }

  const primary = items[0]
  const secondary = items[1]
  const isMedium = variant === 'medium'
  return (
    <MirrorAiAssistantLayout
      header={header}
      className={MIRROR_ASSISTANT_SHELL_CLASS}
      contentClassName={MIRROR_ASSISTANT_BODY_CLASS}
    >
      <div className={`${isMedium ? 'max-w-[34ch]' : 'max-w-[42ch]'} min-h-0 w-full`}>
        <MirrorAiAssistantHeadline lines={3} className={`${MIRROR_PRIMARY_TEXT_CLASS} leading-[1.12]`}>{primary.headline}</MirrorAiAssistantHeadline>
        <MirrorAiAssistantRecap mutedColor={mutedColor} lines={isMedium ? 2 : 3} className={`mt-[clamp(0.38rem,0.9vw,0.62rem)] ${MIRROR_SECONDARY_TEXT_CLASS}`}>{primary.summary}</MirrorAiAssistantRecap>
        <div className={`mt-[clamp(0.42rem,1vw,0.7rem)] text-center ${MIRROR_SUBTLE_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantDiscoveredLabel(primary.created_at, language)}</div>
      </div>
      {!isMedium && secondary && <div className="w-full max-w-[26ch] border-t pt-[clamp(0.55rem,1.2vw,0.82rem)]" style={{ borderColor }}><MirrorAiAssistantHeadline lines={2} className={`${MIRROR_PRIMARY_TEXT_CLASS} leading-[1.12]`}>{secondary.headline}</MirrorAiAssistantHeadline></div>}
      {moreLabel && <div className="shrink-0 text-center text-[clamp(0.5rem,1vw,0.68rem)] font-medium tracking-[0.04em]" style={{ color: mutedColor }}>{moreLabel}</div>}
    </MirrorAiAssistantLayout>
  )
}


function MirrorAiAssistantLargeCard({ detail, language, mutedColor, variant }: { detail: MirrorModuleDetail; language: AppLanguage; mutedColor: string; variant: 'large' | 'xl' }) {
  const [item] = mirrorAiAssistantItems(detail, 1, 42, language)
  const topics = mirrorAiAssistantActiveWatchTopics(detail, language)
  const visibleTopics = topics.slice(0, 5)
  const overflowCount = Math.max(0, topics.length - visibleTopics.length)
  const checked = mirrorAiAssistantCheckedLabel(detail.aiAssistantLastCheckedAt, language)
  return (
    <div className={`grid h-full w-full grid-cols-2 overflow-hidden text-center leading-none ${MIRROR_ASSISTANT_SHELL_CLASS}`}>
      <MirrorAiAssistantLayout
        header={item?.topicTitle || aiAssistantNoUpdatesHeader(language)}
        className="min-w-0 pr-[clamp(0.7rem,1.65vw,1.15rem)]"
        contentClassName={MIRROR_ASSISTANT_BODY_CLASS}
      >
        {item ? (
          <div className={`${variant === 'xl' ? 'max-w-[44ch]' : 'max-w-[40ch]'} min-h-0 w-full`}>
            <MirrorAiAssistantHeadline lines={3} className={`${MIRROR_PRIMARY_TEXT_CLASS} leading-[1.12]`}>{item.headline}</MirrorAiAssistantHeadline>
            <MirrorAiAssistantRecap mutedColor={mutedColor} lines={3} className={`mt-[clamp(0.38rem,0.9vw,0.62rem)] ${MIRROR_SECONDARY_TEXT_CLASS}`}>{item.summary}</MirrorAiAssistantRecap>
            <div className={`mt-[clamp(0.42rem,1vw,0.7rem)] text-center ${MIRROR_SUBTLE_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantDiscoveredLabel(item.created_at, language)}</div>
          </div>
        ) : (
          <div className="max-w-[28ch]">
            <div className={`leading-[1.18] ${MIRROR_SECONDARY_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantNoUpdatesBody(language)}</div>
            {checked && <div className={`mt-[clamp(0.38rem,0.9vw,0.62rem)] ${MIRROR_SUBTLE_TEXT_CLASS}`} style={{ color: mutedColor }}>{checked}</div>}
          </div>
        )}
      </MirrorAiAssistantLayout>
      <MirrorAiAssistantLayout
        header={mirrorAiAssistantFollowingHeader(language)}
        className="min-w-0 pl-[clamp(0.7rem,1.65vw,1.15rem)]"
        contentClassName={MIRROR_ASSISTANT_BODY_CLASS}
      >
        {visibleTopics.length > 0 ? (
          <div className="w-full max-w-[30ch]">
            {visibleTopics.map((topic, index) => (
              <div key={`${topic}-${index}`} className={`mx-auto py-[clamp(0.18rem,0.52vw,0.34rem)] text-center ${MIRROR_SECONDARY_TEXT_CLASS}`} style={{ color: mutedColor }}>{topic}</div>
            ))}
            {overflowCount > 0 && <div className={`mt-[clamp(0.28rem,0.72vw,0.48rem)] ${MIRROR_SUBTLE_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantMoreLabel(overflowCount, language)}</div>}
          </div>
        ) : (
          <div className={`max-w-[26ch] leading-[1.18] ${MIRROR_SECONDARY_TEXT_CLASS}`} style={{ color: mutedColor }}>{mirrorAiAssistantNothingFollowedMessage(language)}</div>
        )}
      </MirrorAiAssistantLayout>
    </div>
  )
}

function MirrorLargeRemindersCard({
  detail,
  language,
  mutedColor,
  frameBackground,
  textColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
  frameBackground: string
  textColor: string
}) {
  return (
    <div className="grid h-full w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-[clamp(0.45rem,1.15vw,0.88rem)] overflow-hidden">
      <div className="min-w-0 overflow-hidden">
        <MirrorMediumRemindersCard
          detail={detail}
          language={language}
          mutedColor={mutedColor}
          frameBackground={frameBackground}
          textColor={textColor}
        />
      </div>
      <div className="min-w-0 overflow-hidden pr-[clamp(0.45rem,1.15vw,0.88rem)]">
        <MirrorMonthCalendar
          textColor={textColor}
          language={language}
          highlightDates={mirrorReminderCalendarDates(detail)}
          showMonthTitle={false}
          showWeekNumbers
        />
      </div>
    </div>
  )
}

function MirrorXLRemindersNextList({ detail, language, mutedColor }: { detail: MirrorModuleDetail; language: AppLanguage; mutedColor: string }) {
  const items = mirrorReminderNextItems(detail)
  const emptyLabel = language === 'no' ? 'Ingen flere påminnelser' : 'No more reminders'

  if (items.length <= 0) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.8rem,2vw,1.35rem)] text-center text-[clamp(0.7rem,1.55vw,0.98rem)] font-semibold tracking-[0.06em]" style={{ color: mutedColor }}>
        {emptyLabel}
      </div>
    )
  }

  return (
    <div className="flex h-full w-full items-end justify-start overflow-hidden px-[clamp(0.8rem,2.05vw,1.35rem)] pb-[clamp(0.72rem,1.85vw,1.2rem)] leading-none">
      <div className="grid w-full max-w-full gap-[clamp(0.28rem,0.82vw,0.5rem)]">
        {items.map((item, index) => (
          <div key={`${item.date}-${item.title}-${index}`} className="grid min-w-0 grid-cols-[clamp(2.1rem,5.3vw,3.15rem)_minmax(0,1fr)] items-baseline gap-[clamp(0.55rem,1.38vw,0.86rem)] text-left" title={`${formatMirrorReminderListDate(item.date)} ${item.title}`}>
            <div className="justify-self-end text-[clamp(0.68rem,1.55vw,0.85rem)] font-semibold tracking-[0.05em]">
              {formatMirrorReminderListDate(item.date)}
            </div>
            <div className="min-w-0 truncate text-[clamp(0.68rem,1.55vw,0.85rem)] font-semibold tracking-[0.025em]">
              {item.title}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MirrorXLRemindersCard({
  detail,
  language,
  mutedColor,
  frameBackground,
  textColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
  frameBackground: string
  textColor: string
}) {
  const highlightDates = mirrorReminderCalendarDates(detail)

  return (
    <div className="grid h-full w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
      <div className="grid min-h-0 grid-rows-2 gap-y-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden">
        <div className="min-h-0 overflow-hidden">
          <MirrorMediumRemindersCard
            detail={detail}
            language={language}
            mutedColor={mutedColor}
            frameBackground={frameBackground}
            textColor={textColor}
          />
        </div>
        <div className="min-h-0 overflow-hidden">
          <MirrorXLRemindersNextList detail={detail} language={language} mutedColor={mutedColor} />
        </div>
      </div>

      <div className="grid min-h-0 grid-rows-2 gap-y-[clamp(0.52rem,1.55vw,0.9rem)] overflow-hidden pr-[clamp(0.25rem,0.85vw,0.55rem)]">
        <div className="min-h-0 overflow-hidden">
          <MirrorMonthCalendar textColor={textColor} language={language} highlightDates={highlightDates} showWeekNumbers />
        </div>
        <div className="min-h-0 overflow-hidden">
          <MirrorMonthCalendar textColor={textColor} language={language} monthOffset={1} highlightDates={highlightDates} showWeekNumbers />
        </div>
      </div>
    </div>
  )
}

function MirrorMediumRemindersCard({
  detail,
  language,
  mutedColor,
  frameBackground,
  textColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  mutedColor: string
  frameBackground: string
  textColor: string
}) {
  const visibleItems = mirrorMediumReminderItems(detail)
  const header = mirrorRemindersHeader(detail, language)
  const headerIsToday = header.trim().toLowerCase() === (language === 'no' ? 'i dag' : 'today')
  const headerIsTomorrow = header.trim().toLowerCase() === (language === 'no' ? 'i morgen' : 'tomorrow')
  const showBottomBadge = !headerIsToday && !headerIsTomorrow
  const overflowCount = Math.max(0, Math.floor(Number(detail.reminderMediumOverflowCount ?? detail.reminderOverflowCount) || 0))
  const tomorrowCount = Math.max(0, Math.floor(Number(detail.reminderTomorrowCount) || 0))
  const comingUp = overflowCount === 0 && visibleItems.length > 0
    ? String(detail.reminderComingUp || '').trim() : ''
  const moreLabel = overflowCount > 0 ? `+${overflowCount} ${language === 'no' ? 'til' : 'more'}` : ''
  const tomorrowLabel = !comingUp && headerIsToday && tomorrowCount > 0 ? `${language === 'no' ? 'I morgen' : 'Tomorrow'}: ${tomorrowCount}` : ''
  const badgeLabel = typeof detail.reminderDateBadge === 'string' && detail.reminderDateBadge.trim() ? detail.reminderDateBadge.trim() : header

  if (visibleItems.length <= 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-[clamp(0.28rem,0.72vw,0.5rem)] px-[clamp(0.75rem,1.9vw,1.2rem)] py-[clamp(0.7rem,1.7vw,1.1rem)] text-center leading-none">
        <MirrorModuleHeader title={header} />
        <div className="max-w-full truncate text-[clamp(0.72rem,1.45vw,0.96rem)] font-medium tracking-[0.05em]" style={{ color: mutedColor }}>
          {mirrorRemindersEmptyMessage(language)}
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden px-[clamp(0.75rem,1.9vw,1.2rem)] pb-[clamp(0.78rem,1.9vw,1.18rem)] pt-[clamp(0.92rem,2.3vw,1.45rem)] text-center leading-none">
      {moreLabel && (
        <div className="absolute right-[clamp(0.55rem,1.35vw,0.92rem)] top-[clamp(0.5rem,1.25vw,0.78rem)] max-w-[34%] truncate text-[clamp(0.48rem,1vw,0.66rem)] font-medium tracking-[0.04em]" title={moreLabel}>
          {moreLabel}
        </div>
      )}

      <div className="flex shrink-0 justify-center">
        <MirrorModuleHeader title={header} />
      </div>

      <div className={`flex min-h-0 flex-1 ${comingUp ? (showBottomBadge ? 'flex-col items-center justify-center pb-[clamp(0.2rem,0.55vw,0.4rem)] pt-[clamp(0.25rem,0.7vw,0.5rem)]' : 'flex-col items-center justify-center pb-[clamp(0.2rem,0.55vw,0.4rem)] pt-[clamp(0.45rem,1.1vw,0.75rem)]') : showBottomBadge ? 'items-center justify-center pb-[clamp(1.35rem,3vw,1.9rem)] pt-[clamp(0.55rem,1.35vw,0.9rem)]' : tomorrowLabel ? 'items-center justify-center pb-[clamp(0.95rem,2.2vw,1.35rem)] pt-[clamp(0.62rem,1.55vw,0.98rem)]' : 'items-center justify-center pb-[clamp(0.18rem,0.55vw,0.38rem)] pt-[clamp(0.68rem,1.65vw,1.05rem)]'}`}>
        <div className={`flex max-w-full flex-col items-start gap-[clamp(0.42rem,1.05vw,0.72rem)] text-left ${comingUp ? 'min-h-0 flex-1 justify-center' : ''}`}>
          {visibleItems.map((item, index) => (
            <div key={`${item}-${index}`} className="grid max-w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.42rem,1.05vw,0.68rem)]">
              <span className="h-[clamp(0.24rem,0.55vw,0.36rem)] w-[clamp(0.24rem,0.55vw,0.36rem)] rounded-full bg-current" aria-hidden="true" />
              <span className="min-w-0 truncate text-[clamp(0.68rem,1.55vw,0.85rem)] font-medium tracking-[0.04em]" title={item}>{item}</span>
            </div>
          ))}
        </div>
        {showBottomBadge && comingUp && (
          <div className="mt-[clamp(0.3rem,0.8vw,0.52rem)] max-w-[72%] shrink-0 truncate px-[clamp(0.55rem,1.35vw,0.88rem)] py-[clamp(0.32rem,0.8vw,0.5rem)] text-[clamp(0.5rem,1.08vw,0.72rem)] font-semibold tracking-[0.045em]" style={{ backgroundColor: '#ffffff', color: '#000000' }} title={badgeLabel}>
            {badgeLabel}
          </div>
        )}
        {comingUp && (
          <div className="mt-[clamp(0.4rem,1.1vw,0.75rem)] flex min-h-0 w-full max-w-[94%] shrink flex-col items-center justify-center overflow-hidden text-center">
            <span className={`${visibleItems.length === 1 ? 'line-clamp-4' : visibleItems.length === 2 ? 'line-clamp-3' : 'line-clamp-2'} max-w-full text-[clamp(0.58rem,1.23vw,0.78rem)] font-medium leading-snug`}>{comingUp}</span>
          </div>
        )}
      </div>

      {showBottomBadge && !comingUp && (
        <div className="absolute bottom-[clamp(1.05rem,2.55vw,1.55rem)] left-1/2 max-w-[72%] -translate-x-1/2 truncate px-[clamp(0.55rem,1.35vw,0.88rem)] py-[clamp(0.32rem,0.8vw,0.5rem)] text-[clamp(0.5rem,1.08vw,0.72rem)] font-semibold tracking-[0.045em]" style={{ backgroundColor: '#ffffff', color: '#000000' }} title={badgeLabel}>
          {badgeLabel}
        </div>
      )}

      {tomorrowLabel && (
        <div className="absolute bottom-[clamp(0.62rem,1.55vw,0.95rem)] left-1/2 max-w-[72%] -translate-x-1/2 truncate text-[clamp(0.5rem,1.08vw,0.72rem)] font-medium tracking-[0.04em]" title={tomorrowLabel}>
          {tomorrowLabel}
        </div>
      )}
    </div>
  )
}

function MirrorSmallRemindersCard({ detail, language, borderColor, mutedColor }: { detail: MirrorModuleDetail; language: AppLanguage; borderColor: string; mutedColor: string }) {
  const visibleItems = mirrorReminderItems(detail)
  const header = mirrorRemindersHeader(detail, language)
  const overflowCount = Math.max(0, Math.floor(Number(detail.reminderOverflowCount) || 0))
  const tomorrowCount = Math.max(0, Math.floor(Number(detail.reminderTomorrowCount) || 0))
  const moreLabel = overflowCount > 0 ? `+${overflowCount} ${language === 'no' ? 'til' : 'more'}` : ''
  const tomorrowLabel = tomorrowCount > 0 ? `${language === 'no' ? 'I morgen' : 'Tomorrow'}: ${tomorrowCount}` : ''
  const showTomorrowNote = tomorrowLabel.length > 0

  if (visibleItems.length <= 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-[clamp(0.26rem,0.72vw,0.46rem)] px-[clamp(0.45rem,1.2vw,0.8rem)] py-[clamp(0.35rem,0.9vw,0.55rem)] text-center leading-none">
        <MirrorModuleHeader title={header} />
        <div className="max-w-full truncate text-[clamp(0.68rem,1.55vw,0.92rem)] font-medium tracking-[0.06em]" style={{ color: mutedColor }}>
          {mirrorRemindersEmptyMessage(language)}
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden px-[clamp(0.45rem,1.2vw,0.8rem)] pb-[clamp(0.38rem,0.95vw,0.62rem)] pt-[clamp(0.65rem,1.7vw,1rem)] text-center leading-none">
      {moreLabel && (
        <div className="absolute right-[clamp(0.45rem,1.2vw,0.8rem)] top-[clamp(0.36rem,0.95vw,0.58rem)] max-w-[38%] truncate text-[clamp(0.48rem,1.05vw,0.66rem)] font-medium tracking-[0.04em]" title={moreLabel}>
          {moreLabel}
        </div>
      )}

      <div className="flex shrink-0 justify-center">
        <MirrorModuleHeader title={header} />
      </div>

      <div className={`relative min-h-0 w-full flex-1 ${showTomorrowNote ? 'mb-[clamp(0.78rem,1.75vw,1.08rem)] mt-[clamp(0.44rem,1.1vw,0.68rem)]' : 'mb-[clamp(0.12rem,0.38vw,0.28rem)] mt-[clamp(0.52rem,1.28vw,0.78rem)]'}`}>
        {visibleItems.length > 1 && Array.from({ length: visibleItems.length - 1 }).map((_, index) => (
          <div
            key={index}
            className="pointer-events-none absolute top-[12%] h-[76%] w-px"
            style={{ left: `${((index + 1) * 100) / visibleItems.length}%`, backgroundColor: borderColor }}
            aria-hidden="true"
          />
        ))}
        <div className="grid h-full w-full items-center" style={{ gridTemplateColumns: `repeat(${visibleItems.length}, minmax(0, 1fr))` }}>
          {visibleItems.map((item, index) => (
            <div key={`${item}-${index}`} className="flex min-w-0 items-center justify-center px-[clamp(0.32rem,0.9vw,0.58rem)] text-[clamp(0.68rem,1.55vw,0.85rem)] font-medium tracking-[0.04em]" title={item}>
              <span className="block max-w-full truncate">{item}</span>
            </div>
          ))}
        </div>
      </div>

      {showTomorrowNote && (
        <div className="absolute bottom-[clamp(0.36rem,0.95vw,0.58rem)] left-1/2 max-w-[72%] -translate-x-1/2 truncate text-[clamp(0.48rem,1.05vw,0.66rem)] font-medium tracking-[0.04em]" title={tomorrowLabel}>
          {tomorrowLabel}
        </div>
      )}
    </div>
  )
}




function MirrorSkiCard({
  detail,
  language,
  size,
  full,
  borderColor,
  mutedColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  size: CellSize
  full?: boolean
  borderColor: string
  mutedColor: string
}) {
  const isNo = language === 'no'
  const title = detail.primary || 'Ski'
  const fresh = detail.skiFreshCm == null ? '--' : `${Math.round(detail.skiFreshCm)} cm`
  const total = detail.skiTotalCm == null ? '--' : `${Math.round(detail.skiTotalCm)} cm`
  const temp = detail.skiTempC == null ? '--°' : `${Math.round(detail.skiTempC)}°`
  const wind = detail.skiWindMps == null
    ? '-- m/s'
    : `${skiWindDirectionLabel(detail.skiWindDirDeg)} ${Math.round(detail.skiWindMps)} m/s`
  const avalanche = detail.skiAvalancheAssessed && Number(detail.skiAvalancheLevel) > 0
    ? `${isNo ? 'Skredfare' : 'Avalanche'} ${Math.round(Number(detail.skiAvalancheLevel))}`
    : (isNo ? 'Ikke vurdert' : 'Not assessed')
  const resort = detail.skiResortAvailable
    ? `${detail.skiResortName || (isNo ? 'Anlegg' : 'Resort')} ${detail.skiResortOpen ? (isNo ? 'åpent' : 'open') : (isNo ? 'stengt' : 'closed')}${detail.skiLiftsOpen != null && detail.skiLiftsTotal ? ` · ${Math.round(detail.skiLiftsOpen)}/${Math.round(detail.skiLiftsTotal)} ${isNo ? 'heiser' : 'lifts'}` : ''}`
    : ''
  const powderCm = detail.skiPowderLowCm != null && detail.skiPowderHighCm != null
    ? `${Math.round(detail.skiPowderLowCm)}–${Math.round(detail.skiPowderHighCm)} cm`
    : detail.skiPowderMidCm != null ? `${Math.round(detail.skiPowderMidCm)} cm` : ''
  const powder = detail.skiPowderFound && detail.skiPowderDate
    ? `${isNo ? 'Neste pudderdag' : 'Next powder'} ${detail.skiPowderDate}${powderCm ? ` · ${powderCm}` : ''}`
    : ''

  if (size === 'small') {
    const stats = [
      `${fresh} ${isNo ? 'nysnø' : 'fresh'}`,
      `${total} ${isNo ? 'totalt' : 'total'}`,
      avalanche,
    ]
    return (
      <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.5rem,1.25vw,0.85rem)] py-[clamp(0.42rem,1vw,0.68rem)] text-center leading-none">
        <div className="flex shrink-0 justify-center"><MirrorModuleHeader title={title} /></div>
        <div className="mt-[clamp(0.35rem,0.9vw,0.58rem)] grid min-h-0 flex-1 grid-cols-3 items-center">
          {stats.map((stat, index) => (
            <div key={stat} className="flex h-full min-w-0 items-center justify-center px-[clamp(0.25rem,0.7vw,0.45rem)] text-[clamp(0.58rem,1.3vw,0.82rem)] font-medium tracking-[0.04em]" style={index ? { borderLeft: `1px solid ${borderColor}` } : undefined}>
              <span className="whitespace-normal leading-tight">{stat}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const extra = (size === 'large' || full) ? [resort, powder].filter(Boolean) : []
  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.65rem,1.7vw,1.15rem)] py-[clamp(0.62rem,1.55vw,1rem)] text-center leading-none">
      <div className="flex shrink-0 justify-center"><MirrorModuleHeader title={title} /></div>
      <div className="mt-[clamp(0.55rem,1.35vw,0.9rem)] grid grid-cols-2 items-center">
        <div className="px-2">
          <div className="text-[clamp(1rem,2.6vw,1.7rem)] font-semibold">{fresh}</div>
          <div className="mt-1 text-[clamp(0.52rem,1.1vw,0.72rem)] tracking-[0.1em]" style={{ color: mutedColor }}>{isNo ? 'NYSNØ' : 'FRESH'}</div>
        </div>
        <div className="px-2" style={{ borderLeft: `1px solid ${borderColor}` }}>
          <div className="text-[clamp(0.82rem,2vw,1.3rem)] font-semibold">{total}</div>
          <div className="mt-1 text-[clamp(0.52rem,1.1vw,0.72rem)] tracking-[0.1em]" style={{ color: mutedColor }}>{isNo ? 'TOTALT' : 'TOTAL'}</div>
        </div>
      </div>
      <div className="mx-auto mt-[clamp(0.45rem,1.15vw,0.72rem)] h-px w-[82%]" style={{ backgroundColor: borderColor }} />
      <div className="mt-[clamp(0.45rem,1.1vw,0.7rem)] flex items-center justify-center gap-[clamp(0.8rem,2vw,1.45rem)] text-[clamp(0.62rem,1.45vw,0.92rem)] font-medium tracking-[0.04em]">
        <span>{temp}</span><span>{wind}</span><span>{avalanche}</span>
      </div>
      {extra.length > 0 && (
        <div className="mt-[clamp(0.45rem,1.15vw,0.72rem)] flex min-h-0 flex-1 flex-col items-center justify-center gap-[clamp(0.28rem,0.7vw,0.45rem)] text-[clamp(0.56rem,1.2vw,0.78rem)] font-medium tracking-[0.035em]" style={{ color: mutedColor }}>
          {extra.map((line) => <div key={line} className="max-w-full whitespace-normal leading-tight">{line}</div>)}
        </div>
      )}
    </div>
  )
}

function MirrorNewsCard({
  detail,
  language,
  size,
  full,
  borderColor,
  mutedColor,
}: {
  detail: MirrorModuleDetail
  language: AppLanguage
  size: CellSize
  full?: boolean
  borderColor: string
  mutedColor: string
}) {
  const header = language === 'no' ? 'Nyheter' : 'News'
  const sourceItems = Array.isArray(detail.newsItems) ? detail.newsItems : []
  const capacity = size === 'small' ? 3 : size === 'medium' ? 6 : full ? 14 : 12
  // The mirror receives raw titles too; never trade a complete headline for a
  // clipped "compact" variant that cannot appear on the physical frame.
  const titles = sourceItems.slice(0, capacity).map((item) => String(item.title || '').trim()).filter(Boolean)
  const titleKey = titles.join('\u0001')
  const bodyRef = useRef<HTMLDivElement>(null)
  const rulerRef = useRef<HTMLDivElement>(null)
  const [visibleIndices, setVisibleIndices] = useState<number[]>([])

  useLayoutEffect(() => {
    const body = bodyRef.current
    const ruler = rulerRef.current
    if (!body || !ruler) {
      setVisibleIndices([])
      return
    }
    let alive = true
    const measure = () => {
      if (!alive) return
      const available = body.clientHeight
      if (available <= 0) return
      const rows = Array.from(ruler.children) as HTMLElement[]
      let selected: number[] = []
      if (size === 'small') {
        // Measure the actual wrapped headline height at each column width;
        // fewer columns means more width per headline, not an ellipsis.
        for (let columns = Math.min(3, rows.length); columns >= 1; --columns) {
          ruler.style.gridTemplateColumns = 'repeat(' + columns + ', minmax(0, 1fr))'
          rows.forEach((row, index) => { row.style.display = index < columns ? 'flex' : 'none' })
          if (ruler.getBoundingClientRect().height <= available + 0.5) {
            selected = Array.from({ length: columns }, (_, index) => index)
            break
          }
        }
        if (!selected.length) {
          ruler.style.gridTemplateColumns = 'minmax(0, 1fr)'
          // A pathological first headline must not hide the next one that fits.
          for (let index = 0; index < rows.length; ++index) {
            rows.forEach((row, current) => { row.style.display = current === index ? 'flex' : 'none' })
            if (ruler.getBoundingClientRect().height <= available + 0.5) {
              selected = [index]
              break
            }
          }
        }
      } else {
        const gap = Number.parseFloat(window.getComputedStyle(ruler).rowGap) || 0
        let usedHeight = 0
        for (let index = 0; index < rows.length; ++index) {
          const height = rows[index].getBoundingClientRect().height
          const nextHeight = usedHeight + (selected.length ? gap : 0) + height
          if (nextHeight > available + 0.5) {
            if (selected.length) break
            continue
          }
          selected.push(index)
          usedHeight = nextHeight
        }
      }
      setVisibleIndices(previous =>
        previous.length === selected.length && previous.every((index, position) => index === selected[position])
          ? previous : selected
      )
    }
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    measure()
    // Custom fonts can change wrapping after the first layout measurement.
    void document.fonts?.ready.then(measure)
    return () => { alive = false; observer.disconnect() }
  }, [size, titleKey])

  const visibleTitles = visibleIndices.map((index) => titles[index]).filter(Boolean)
  if (titles.length <= 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-[clamp(0.26rem,0.72vw,0.46rem)] px-[clamp(0.45rem,1.2vw,0.8rem)] py-[clamp(0.35rem,0.9vw,0.55rem)] text-center leading-none">
        <MirrorModuleHeader title={header} />
        <div className="max-w-full text-[clamp(0.68rem,1.55vw,0.92rem)] font-medium tracking-[0.05em]" style={{ color: mutedColor }}>
          {language === 'no' ? 'Ingen nyheter akkurat nå' : 'No news right now'}
        </div>
      </div>
    )
  }

  if (size === 'small') {
    return (
      <div className="relative flex h-full w-full flex-col overflow-hidden px-[clamp(0.45rem,1.2vw,0.8rem)] pb-[clamp(0.25rem,0.7vw,0.45rem)] pt-[clamp(0.65rem,1.7vw,1rem)] text-center leading-none">
        <div className="flex shrink-0 justify-center"><MirrorModuleHeader title={header} /></div>
        <div ref={bodyRef} className="relative mt-[clamp(0.52rem,1.28vw,0.78rem)] min-h-0 w-full flex-1">
          <div ref={rulerRef} className="pointer-events-none invisible absolute left-0 top-0 grid w-full" aria-hidden="true">
            {titles.map((title, index) => (
              <div key={title + '-ruler-' + index} className="flex min-w-0 items-center justify-center px-[clamp(0.32rem,0.9vw,0.58rem)] text-[clamp(0.68rem,1.6vw,0.96rem)] font-medium tracking-[0.04em]">
                <span className="block max-w-full whitespace-normal break-words text-center leading-tight">{title}</span>
              </div>
            ))}
          </div>
          {visibleTitles.length > 1 && Array.from({ length: visibleTitles.length - 1 }).map((_, index) => (
            <div key={index} className="pointer-events-none absolute top-[12%] h-[76%] w-px" style={{ left: String(((index + 1) * 100) / visibleTitles.length) + '%', backgroundColor: borderColor }} aria-hidden="true" />
          ))}
          <div className="grid h-full w-full items-center" style={{ gridTemplateColumns: 'repeat(' + Math.max(1, visibleTitles.length) + ', minmax(0, 1fr))' }}>
            {visibleTitles.map((title, index) => (
              <div key={title + '-' + index} className="flex min-w-0 items-center justify-center px-[clamp(0.32rem,0.9vw,0.58rem)] text-[clamp(0.68rem,1.6vw,0.96rem)] font-medium tracking-[0.04em]" title={title}>
                <span className="block max-w-full whitespace-normal break-words text-center leading-tight">{title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.65rem,1.7vw,1.15rem)] pb-[clamp(0.45rem,1.05vw,0.72rem)] pt-[clamp(0.8rem,1.95vw,1.2rem)] leading-none">
      <div className="flex shrink-0 justify-center"><MirrorModuleHeader title={header} /></div>
      <div ref={bodyRef} className="relative mt-[clamp(0.48rem,1.2vw,0.8rem)] min-h-0 flex-1 overflow-hidden">
        <div ref={rulerRef} className="pointer-events-none invisible absolute left-0 top-0 grid w-full gap-y-[clamp(0.28rem,0.72vw,0.5rem)]" aria-hidden="true">
          {titles.map((title, index) => (
            <div key={title + '-ruler-' + index} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.38rem,0.9vw,0.62rem)]">
              <span className="h-[clamp(0.22rem,0.48vw,0.32rem)] w-[clamp(0.22rem,0.48vw,0.32rem)] rounded-full bg-current" />
              <span className="min-w-0 whitespace-normal break-words text-[clamp(0.62rem,1.34vw,0.9rem)] font-medium leading-tight tracking-[0.035em]">{title}</span>
            </div>
          ))}
        </div>
        <div className="grid h-full min-h-0 w-full content-center gap-y-[clamp(0.28rem,0.72vw,0.5rem)]" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
          {visibleTitles.map((title, index) => (
            <div key={title + '-' + index} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-[clamp(0.38rem,0.9vw,0.62rem)]">
              <span className="h-[clamp(0.22rem,0.48vw,0.32rem)] w-[clamp(0.22rem,0.48vw,0.32rem)] rounded-full bg-current" aria-hidden="true" />
              <span className="min-w-0 whitespace-normal break-words text-[clamp(0.62rem,1.34vw,0.9rem)] font-medium leading-tight tracking-[0.035em]" title={title}>{title}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function splitMirrorSoccerKickoff(kickoff: string | undefined) {
  const raw = String(kickoff || '').trim()
  if (!raw) return { day: '--', time: '--:--' }
  const parts = raw.split(/\s+/)
  const time = parts.pop() || '--:--'
  const day = parts.join(' ') || '--'
  return { day, time }
}

function MirrorMediumSoccerCard({ detail, fallback }: { detail: MirrorModuleDetail; fallback: { primary: string; secondary?: string; tertiary?: string } }) {
  const kickoff = splitMirrorSoccerKickoff(detail.soccerKickoffLine)
  const nextDay = detail.soccerNextDayLine || kickoff.day
  const nextTime = detail.soccerNextTimeLine || kickoff.time
  const nextHome = detail.soccerNextHomeLine || detail.soccerFixtureLine?.split(/\s+vs\s+/i)[0] || '---'
  const nextAway = detail.soccerNextAwayLine || detail.soccerFixtureLine?.split(/\s+vs\s+/i)[1] || '---'
  const position = detail.soccerPositionLine || (detail.tertiary ? `Position: ${detail.tertiary.replace(/^#/, '')}` : 'Position: --')
  const points = detail.soccerPointsLine || 'Points: --'
  const lastHome = detail.soccerLastHomeLine || '---'
  const lastAway = detail.soccerLastAwayLine || '---'
  const lastHomeGoals = detail.soccerLastHomeGoalsLine || '--'
  const lastAwayGoals = detail.soccerLastAwayGoalsLine || '--'

  if (!detail.soccerFixtureLine && !detail.soccerNextHomeLine && !detail.soccerPositionLine) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-4 text-center leading-tight">
        <MirrorModuleHeader title={fallback.primary || 'Soccer'} />
      </div>
    )
  }

  return (
    <div className="grid h-full w-full grid-rows-7 overflow-hidden px-[clamp(0.55rem,1.5vw,1.1rem)] py-[clamp(0.62rem,1.65vw,1.1rem)] text-center leading-none">
      <div className="flex min-h-0 items-center justify-center text-[clamp(0.56rem,1.24vw,0.78rem)] font-semibold tracking-[0.07em]">
        <span className="truncate px-[clamp(0.3rem,0.8vw,0.62rem)]" title={nextDay}>{nextDay}</span>
        <span className="truncate px-[clamp(0.3rem,0.8vw,0.62rem)]" title={nextTime}>{nextTime}</span>
      </div>

      <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.18rem,0.52vw,0.36rem)] text-[clamp(0.82rem,1.95vw,1.2rem)] font-semibold tracking-[0.07em]">
        <div className="truncate text-right" title={nextHome}>{nextHome}</div>
        <div className="px-[clamp(0.12rem,0.34vw,0.24rem)]">vs</div>
        <div className="truncate text-left" title={nextAway}>{nextAway}</div>
      </div>

      <div className="flex min-h-0 items-center justify-center text-[clamp(0.54rem,1.18vw,0.74rem)] font-semibold tracking-[0.045em]">
        <div className="min-w-0 flex-1 truncate pr-[clamp(0.48rem,1.28vw,0.9rem)] text-right" title={position}>{position}</div>
        <div className="h-[clamp(0.76rem,1.55vw,0.98rem)] w-px shrink-0 bg-current" aria-hidden="true" />
        <div className="min-w-0 flex-1 truncate pl-[clamp(0.48rem,1.28vw,0.9rem)] text-left" title={points}>{points}</div>
      </div>

      <div className="relative min-h-0" aria-hidden="true">
        <div className="absolute left-[5%] right-[5%] top-1/2 h-px -translate-y-1/2 bg-current opacity-70" />
      </div>

      <div className="flex min-h-0 items-center justify-center text-[clamp(0.54rem,1.18vw,0.74rem)] font-semibold tracking-[0.07em]">Last</div>

      <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.16rem,0.46vw,0.32rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.06em]">
        <div className="truncate text-right" title={lastHome}>{lastHome}</div>
        <div className="px-[clamp(0.12rem,0.32vw,0.22rem)]">vs</div>
        <div className="truncate text-left" title={lastAway}>{lastAway}</div>
      </div>

      <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.16rem,0.46vw,0.32rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.06em]">
        <div className="truncate text-right" title={lastHomeGoals}>{lastHomeGoals}</div>
        <div className="px-[clamp(0.12rem,0.32vw,0.22rem)]">-</div>
        <div className="truncate text-left" title={lastAwayGoals}>{lastAwayGoals}</div>
      </div>
    </div>
  )
}

function mirrorSoccerTableWindow(rows: NonNullable<MirrorModuleDetail['soccerTableRows']>, maxRows: number) {
  if (rows.length <= maxRows) return rows

  const selectedIndex = rows.findIndex((row) => row.isSelected)
  if (selectedIndex < 0) return rows.slice(0, maxRows)

  let start = selectedIndex - Math.floor(maxRows / 2)
  start = Math.max(0, Math.min(start, rows.length - maxRows))
  return rows.slice(start, start + maxRows)
}

function formatMirrorSoccerNumber(value: number | null | undefined, signed = false) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return signed ? '' : '--'
  if (signed && value > 0) return `+${value}`
  return String(value)
}

function MirrorSoccerStandingsTable({ detail, maxRows = 6, variant = 'default' }: { detail: MirrorModuleDetail; maxRows?: number; variant?: 'default' | 'xl' }) {
  const rows = mirrorSoccerTableWindow(Array.isArray(detail.soccerTableRows) ? detail.soccerTableRows : [], maxRows)
  const isXl = variant === 'xl'
  const xlTableTop = 'clamp(1.5rem,3.4vw,2.35rem)'
  const xlTableBottom = 'clamp(0.42rem,0.95vw,0.68rem)'
  const xlHeaderHeight = 'clamp(0.9rem,2.05vw,1.32rem)'
  const xlRowGap = 'clamp(0.02rem,0.08vw,0.06rem)'

  if (rows.length <= 0) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-[clamp(0.35rem,0.9vw,0.65rem)] text-center text-[clamp(0.58rem,1.24vw,0.78rem)] font-semibold tracking-[0.07em]">
        No table
      </div>
    )
  }

  return (
    <div
      className={`${isXl ? 'grid' : 'grid grid-rows-[repeat(7,minmax(0,1fr))] py-[clamp(0.36rem,0.9vw,0.62rem)]'} h-full w-full overflow-hidden text-center leading-none`}
      style={isXl ? { gridTemplateRows: `${xlHeaderHeight} repeat(${rows.length}, minmax(0, 1fr))`, rowGap: xlRowGap, paddingTop: xlTableTop, paddingBottom: xlTableBottom } : undefined}
    >
      <div className="grid min-h-0 grid-cols-[1fr_1fr_1fr_1fr_1fr] items-center gap-[clamp(0.08rem,0.22vw,0.16rem)] text-[clamp(0.5rem,1.02vw,0.66rem)] font-semibold tracking-[0.06em]">
        <div>P</div>
        <div>Team</div>
        <div>Pts</div>
        <div>Gap</div>
        <div>GD</div>
      </div>

      {rows.map((row, index) => (
        <div
          key={`${row.position ?? index}-${row.teamShort}`}
          className="relative grid min-h-0 grid-cols-[1fr_1fr_1fr_1fr_1fr] items-center gap-[clamp(0.08rem,0.22vw,0.16rem)] text-[clamp(0.5rem,1.02vw,0.66rem)] font-semibold tracking-[0.045em]"
        >
          {row.isSelected && (
            <>
              <div className="pointer-events-none absolute left-[4%] right-[4%] top-0 h-px bg-current opacity-70" aria-hidden="true" />
              <div className="pointer-events-none absolute bottom-0 left-[4%] right-[4%] h-px bg-current opacity-70" aria-hidden="true" />
            </>
          )}
          <div className="truncate">{formatMirrorSoccerNumber(row.position)}</div>
          <div className="truncate" title={row.teamShort}>{row.teamShort || '--'}</div>
          <div className="truncate">{formatMirrorSoccerNumber(row.points)}</div>
          <div className="truncate">{row.isSelected ? '' : formatMirrorSoccerNumber(row.gap, true)}</div>
          <div className="truncate">{formatMirrorSoccerNumber(row.goalDifference, true) || '--'}</div>
        </div>
      ))}
    </div>
  )
}

function MirrorLargeSoccerCard({ detail, fallback }: { detail: MirrorModuleDetail; fallback: { primary: string; secondary?: string; tertiary?: string } }) {
  return (
    <div className="grid h-full w-full grid-cols-[49fr_12px_minmax(0,51fr)] overflow-hidden">
      <div className="min-w-0 overflow-hidden">
        <MirrorMediumSoccerCard detail={detail} fallback={fallback} />
      </div>
      <div aria-hidden="true" />
      <div className="min-w-0 overflow-hidden">
        <MirrorSoccerStandingsTable detail={detail} />
      </div>
    </div>
  )
}

function MirrorXLSoccerLeftPanel({ detail, fallback }: { detail: MirrorModuleDetail; fallback: { primary: string; secondary?: string; tertiary?: string } }) {
  const kickoff = splitMirrorSoccerKickoff(detail.soccerKickoffLine)
  const nextDay = detail.soccerNextDayLine || kickoff.day
  const nextTime = detail.soccerNextTimeLine || kickoff.time
  const nextHome = detail.soccerNextHomeLine || detail.soccerFixtureLine?.split(/\s+vs\s+/i)[0] || '---'
  const nextAway = detail.soccerNextAwayLine || detail.soccerFixtureLine?.split(/\s+vs\s+/i)[1] || '---'
  const position = detail.soccerPositionLine || (detail.tertiary ? `Position: ${detail.tertiary.replace(/^#/, '')}` : 'Position: --')
  const points = detail.soccerPointsLine || 'Points: --'
  const lastHome = detail.soccerLastHomeLine || '---'
  const lastAway = detail.soccerLastAwayLine || '---'
  const lastHomeGoals = detail.soccerLastHomeGoalsLine || '--'
  const lastAwayGoals = detail.soccerLastAwayGoalsLine || '--'
  const title = detail.primary || fallback.primary || 'Soccer'
  const leagueLine = detail.soccerLeagueLine || detail.secondary || fallback.secondary || 'Premier League'
  const scorerLine = detail.soccerTopScorerLine || 'Top scorer: --'
  const recordLine = detail.soccerRecordLine || 'Record: --'
  const goalsLine = detail.soccerGoalsLine || 'Goals: --'

  if (!detail.soccerFixtureLine && !detail.soccerNextHomeLine && !detail.soccerPositionLine) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-4 text-center leading-tight">
        <MirrorModuleHeader title={fallback.primary || 'Soccer'} />
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.7rem,1.75vw,1.25rem)] py-[clamp(0.7rem,1.7vw,1.15rem)] text-center leading-none">
      <div className="flex min-h-0 shrink-0 items-center justify-center">
        <MirrorModuleHeader title={title} />
      </div>

      <div className="mt-[clamp(0.7rem,1.65vw,1.08rem)] grid shrink-0 grid-rows-7 text-center" style={{ height: 'clamp(6.1rem,16.2vw,10.6rem)' }}>
        <div className="flex min-h-0 items-center justify-center text-[clamp(0.56rem,1.24vw,0.78rem)] font-semibold tracking-[0.07em]">
          <span className="truncate px-[clamp(0.3rem,0.8vw,0.62rem)]" title={nextDay}>{nextDay}</span>
          <span className="truncate px-[clamp(0.3rem,0.8vw,0.62rem)]" title={nextTime}>{nextTime}</span>
        </div>
        <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.18rem,0.52vw,0.36rem)] text-[clamp(0.82rem,1.95vw,1.2rem)] font-semibold tracking-[0.07em]">
          <div className="truncate text-right" title={nextHome}>{nextHome}</div>
          <div className="px-[clamp(0.12rem,0.34vw,0.24rem)]">vs</div>
          <div className="truncate text-left" title={nextAway}>{nextAway}</div>
        </div>
        <div className="flex min-h-0 items-center justify-center text-[clamp(0.54rem,1.18vw,0.74rem)] font-semibold tracking-[0.045em]">
          <div className="min-w-0 flex-1 truncate pr-[clamp(0.48rem,1.28vw,0.9rem)] text-right" title={position}>{position}</div>
          <div className="h-[clamp(0.76rem,1.55vw,0.98rem)] w-px shrink-0 bg-current" aria-hidden="true" />
          <div className="min-w-0 flex-1 truncate pl-[clamp(0.48rem,1.28vw,0.9rem)] text-left" title={points}>{points}</div>
        </div>
        <div className="relative min-h-0" aria-hidden="true"><div className="absolute left-[5%] right-[5%] top-1/2 h-px -translate-y-1/2 bg-current opacity-70" /></div>
        <div className="flex min-h-0 items-center justify-center text-[clamp(0.54rem,1.18vw,0.74rem)] font-semibold tracking-[0.07em]">Last</div>
        <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.16rem,0.46vw,0.32rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.06em]">
          <div className="truncate text-right" title={lastHome}>{lastHome}</div><div className="px-[clamp(0.12rem,0.32vw,0.22rem)]">vs</div><div className="truncate text-left" title={lastAway}>{lastAway}</div>
        </div>
        <div className="grid min-h-0 grid-cols-[1fr_auto_1fr] items-center gap-[clamp(0.16rem,0.46vw,0.32rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.06em]">
          <div className="truncate text-right" title={lastHomeGoals}>{lastHomeGoals}</div><div className="px-[clamp(0.12rem,0.32vw,0.22rem)]">-</div><div className="truncate text-left" title={lastAwayGoals}>{lastAwayGoals}</div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center pt-[clamp(0.65rem,1.45vw,1rem)]">
        <div className="grid w-full shrink-0 grid-rows-4 gap-[clamp(0.18rem,0.42vw,0.3rem)] text-[clamp(0.54rem,1.15vw,0.74rem)] font-semibold tracking-[0.045em]">
          {[leagueLine, scorerLine, recordLine, goalsLine].map((line, index) => (
            <div key={`${line}-${index}`} className="min-h-0 truncate" title={line}>{line}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MirrorXLSoccerCard({ detail, fallback }: { detail: MirrorModuleDetail; fallback: { primary: string; secondary?: string; tertiary?: string } }) {
  return (
    <div className="grid h-full w-full grid-cols-[49fr_10px_minmax(0,51fr)] overflow-hidden">
      <div className="min-w-0 overflow-hidden">
        <MirrorXLSoccerLeftPanel detail={detail} fallback={fallback} />
      </div>
      <div aria-hidden="true" />
      <div className="min-w-0 overflow-hidden">
        <MirrorSoccerStandingsTable detail={detail} maxRows={12} variant="xl" />
      </div>
    </div>
  )
}

function MirrorSmallSoccerCard({ detail, fallback }: { detail: MirrorModuleDetail; fallback: { primary: string; secondary?: string; tertiary?: string } }) {
  const fixture = detail.soccerFixtureLine || detail.secondary || fallback.primary || 'Soccer'
  const kickoff = detail.soccerKickoffLine || '-- --:--'
  const position = detail.soccerPositionLine || (detail.tertiary ? `Position: ${detail.tertiary.replace(/^#/, '')}` : 'Position: --')
  const points = detail.soccerPointsLine || 'Points: --'
  const stats = [kickoff, position, points]

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-hidden px-[clamp(0.45rem,1.15vw,0.8rem)] text-center leading-none">
      <MirrorModuleHeader title={fixture} />
      <div className="mt-[clamp(0.8rem,2.15vw,1.2rem)] flex w-full max-w-full items-center justify-center text-[clamp(0.58rem,1.32vw,0.82rem)] font-semibold tracking-[0.045em]">
        {stats.map((item, index) => (
          <React.Fragment key={`${item}-${index}`}>
            {index > 0 && <div className="mx-[clamp(0.18rem,0.55vw,0.42rem)] h-[clamp(0.85rem,1.8vw,1.1rem)] w-px shrink-0 bg-current opacity-90" aria-hidden="true" />}
            <div className="min-w-0 flex-1 truncate px-[clamp(0.12rem,0.38vw,0.28rem)]" title={item}>
              {item}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

function MirrorSurfRatingBars({ rating, muted, compact = false }: { rating: number | undefined; muted: string; compact?: boolean }) {
  const value = Math.max(0, Math.min(6, Math.round(Number(rating) || 0)))
  const gapClass = compact ? 'gap-[clamp(0.1rem,0.3vw,0.22rem)]' : 'gap-[clamp(0.18rem,0.55vw,0.45rem)]'
  const boxClass = compact
    ? 'h-[clamp(0.34rem,0.85vw,0.52rem)] w-[clamp(0.5rem,1.12vw,0.76rem)] rounded-[0.13rem]'
    : 'h-[clamp(0.42rem,1.15vw,0.72rem)] w-[clamp(0.7rem,1.65vw,1.05rem)] rounded-[0.18rem]'

  return (
    <div className={`flex items-center justify-center ${gapClass}`} aria-label={`Surf rating ${value} of 6`}>
      {Array.from({ length: 6 }).map((_, index) => (
        <span
          key={index}
          className={`block border ${boxClass}`}
          style={{
            backgroundColor: index < value ? 'currentColor' : 'transparent',
            borderColor: index < value ? 'currentColor' : muted,
            opacity: index < value ? 0.95 : 0.55,
          }}
        />
      ))}
    </div>
  )
}

type DiceRatingProps = {
  value?: number
  rating?: number
  isExperienceBased: boolean
  muted: string
  paperColor: string
  className?: string
  compact?: boolean
}

const MIRROR_DICE_DOTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[32, 32], [68, 68]],
  3: [[32, 32], [50, 50], [68, 68]],
  4: [[32, 32], [68, 32], [32, 68], [68, 68]],
  5: [[32, 32], [68, 32], [50, 50], [32, 68], [68, 68]],
  6: [[32, 28], [32, 50], [32, 72], [68, 28], [68, 50], [68, 72]],
}

function booleanish(value: unknown) {
  if (value === true) return true
  if (typeof value === 'number') return value > 0
  if (typeof value === 'string') return ['true', '1', 'yes', 'experience', 'user_surf_experiences'].includes(value.trim().toLowerCase())
  return false
}

function recordFromUnknown(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function isSurfExperienceBased(detail: MirrorModuleDetail | undefined) {
  return surfRatingIsExperienceBased(detail)
}

function DiceRating({ value, rating, isExperienceBased, muted, paperColor, className = '', compact = false }: DiceRatingProps) {
  const displayRating = rating ?? value
  if (!isExperienceBased) return <MirrorSurfRatingBars rating={displayRating} muted={muted} compact={compact} />

  const normalizedValue = Math.max(0, Math.min(6, Math.round(Number(displayRating) || 0)))
  const gapClass = compact ? 'gap-[clamp(0.08rem,0.24vw,0.16rem)]' : 'gap-[clamp(0.12rem,0.38vw,0.28rem)]'
  const dieClass = compact
    ? 'h-[clamp(0.46rem,1.05vw,0.66rem)] w-[clamp(0.46rem,1.05vw,0.66rem)] rounded-[clamp(0.1rem,0.24vw,0.16rem)]'
    : 'h-[clamp(0.58rem,1.42vw,0.9rem)] w-[clamp(0.58rem,1.42vw,0.9rem)] rounded-[clamp(0.12rem,0.32vw,0.22rem)]'
  const dotClass = compact
    ? 'h-[clamp(0.065rem,0.17vw,0.1rem)] w-[clamp(0.065rem,0.17vw,0.1rem)]'
    : 'h-[clamp(0.085rem,0.24vw,0.15rem)] w-[clamp(0.085rem,0.24vw,0.15rem)]'

  return (
    <div className={`flex items-center justify-center ${gapClass} ${className}`} aria-label={`Experience-based surf rating ${normalizedValue} of 6`}>
      {Array.from({ length: 6 }).map((_, index) => {
        const face = index + 1
        const filled = face <= normalizedValue
        const dots = filled ? MIRROR_DICE_DOTS[face] ?? [] : []
        return (
          <span
            key={face}
            className={`relative block shrink-0 border ${dieClass}`}
            style={{
              backgroundColor: filled ? 'currentColor' : 'transparent',
              borderColor: filled ? 'currentColor' : muted,
              borderWidth: filled ? 1 : 1.25,
              opacity: filled ? 0.96 : 0.6,
            }}
          >
            {dots.map(([left, top], dotIndex) => (
              <span
                key={`${face}-${dotIndex}`}
                className={`absolute rounded-full ${dotClass}`}
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  transform: 'translate(-50%, -50%)',
                  backgroundColor: paperColor,
                }}
              />
            ))}
          </span>
        )
      })}
    </div>
  )
}


function finiteMirrorNumber(value: unknown) {
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

function mirrorSurfString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function mirrorSurfPartExperienceBased(part: Record<string, unknown>) {
  return surfRatingIsExperienceBased(part)
}

function mirrorSurfPartDiceValue(part: Record<string, unknown>, fallbackRating: number | undefined) {
  return normalizeSurfRating1to6(part, fallbackRating).experienceDiceValue
}

type MirrorLargeSurfDaypart = {
  label: string
  rating?: number
  waveRange: string
  swellPeriodS?: number
  windSpeedMs?: number
  ratingFromExperience: boolean
  experienceDiceValue?: number
}

function normalizeMirrorLargeSurfDaypart(part: unknown, fallbackLabel: string): MirrorLargeSurfDaypart {
  const record = recordFromUnknown(part)
  const rating = normalizeSurfRating1to6(record).rating
  const waveRange =
    mirrorSurfString(record.waveRange) ||
    mirrorSurfString(record.wave_height_range_label) ||
    mirrorSurfString(record.wave_range) ||
    mirrorSurfString(record.waveHeightRange) ||
    '--'
  const ratingFromExperience = mirrorSurfPartExperienceBased(record)

  return {
    label: mirrorSurfString(record.label) || fallbackLabel,
    rating,
    waveRange,
    swellPeriodS: finiteMirrorNumber(record.swellPeriodS ?? record.swell_period_s ?? record.selectedSwellPeriod),
    windSpeedMs: finiteMirrorNumber(record.windSpeedMs ?? record.wind_speed_ms),
    ratingFromExperience,
    experienceDiceValue: ratingFromExperience ? mirrorSurfPartDiceValue(record, rating) : undefined,
  }
}


function MirrorLargeSurfCard({
  detail,
  mutedColor,
  borderColor,
  frameBackground,
  textColor,
}: {
  detail: MirrorModuleDetail
  mutedColor: string
  borderColor: string
  frameBackground: string
  textColor: string
}) {
  const rating = normalizeSurfRating1to6(detail, detail.primary).rating
  const spotName = detail.secondary || detail.primary || 'Surf'
  const fallbackWaveRange = detail.waveRange || detail.tertiary || '--'
  const fallbackParts: MirrorLargeSurfDaypart[] = [
    { label: 'Morning', rating, waveRange: fallbackWaveRange, ratingFromExperience: false },
    { label: 'Noon', rating, waveRange: fallbackWaveRange, ratingFromExperience: false },
    { label: 'Afternoon', rating, waveRange: fallbackWaveRange, ratingFromExperience: false },
    { label: 'Evening', rating, waveRange: fallbackWaveRange, ratingFromExperience: false },
  ]
  const rawDayparts = Array.isArray(detail.surfDayparts) ? detail.surfDayparts : []
  const dayparts = fallbackParts.map((fallback, index) => (
    rawDayparts.length > 0 ? normalizeMirrorLargeSurfDaypart(rawDayparts[index], fallback.label) : fallback
  ))

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden px-[clamp(0.55rem,1.35vw,0.9rem)] py-[clamp(0.45rem,1.1vw,0.75rem)] text-center leading-tight">
      {detail.isTodaysBest && (
        <div className="absolute left-[clamp(0.55rem,1.35vw,0.9rem)] top-[clamp(0.36rem,0.9vw,0.6rem)] max-w-[44%] truncate text-[clamp(0.42rem,0.95vw,0.62rem)] font-semibold tracking-[0.15em]" style={{ color: mutedColor }}>
          Best next 4h:
        </div>
      )}

      <MirrorModuleHeader title={spotName} className="mx-auto max-w-[72%]" style={{ borderColor: textColor }} />

      <div className="mt-[clamp(0.55rem,1.35vw,0.92rem)] grid min-h-0 flex-1 grid-cols-4 items-stretch">
        {dayparts.map((part, index) => (
          <div key={`${part.label}-${index}`} className="relative grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] items-center px-[clamp(0.26rem,0.75vw,0.58rem)]">
            <div className="min-w-0 truncate text-[clamp(0.58rem,1.32vw,0.82rem)] font-semibold tracking-[0.12em] uppercase" title={part.label}>
              {part.label}
            </div>

            <div aria-hidden="true" />

            <div className="min-w-0 truncate text-[clamp(0.52rem,1.08vw,0.7rem)] font-semibold tracking-[0.1em] uppercase" title={mirrorSurfRatingWord(part.rating)}>
              {mirrorSurfRatingWord(part.rating)}
            </div>

            <div className="flex min-h-0 min-w-0 items-center justify-center py-[clamp(0.18rem,0.52vw,0.36rem)]">
              <DiceRating
                rating={part.experienceDiceValue ?? part.rating}
                isExperienceBased={Boolean(part.ratingFromExperience)}
                muted={mutedColor}
                paperColor={frameBackground}
                compact
              />
            </div>

            <div className="min-w-0 truncate text-[clamp(0.5rem,1.02vw,0.68rem)] tracking-[0.1em]" title={part.waveRange}>
              {part.waveRange}
            </div>

            <div
              className="min-w-0 truncate pt-[clamp(0.06rem,0.18vw,0.12rem)] text-[clamp(0.42rem,0.86vw,0.56rem)] tracking-[0.08em]"
              style={{ color: mutedColor }}
              title={`${formatMirrorMetric(part.swellPeriodS, 's')} / ${formatMirrorMetric(part.windSpeedMs, 'm/s')}`}
            >
              {formatMirrorMetric(part.swellPeriodS, 's')} · {formatMirrorMetric(part.windSpeedMs, 'm/s')}
            </div>

            {index > 0 && (
              <div className="absolute inset-y-[18%] left-0 w-px" style={{ backgroundColor: borderColor }} aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}


function formatMirrorSurfTemp(value: number | undefined) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return String(Math.round(n))
}

function MirrorSurfWaterDropIcon() {
  return (
    <svg className="h-[clamp(1.05rem,2.35vw,1.52rem)] w-[clamp(1.05rem,2.35vw,1.52rem)]" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 4 C16 4 8 14.2 8 21 C8 25.9 11.5 29 16 29 C20.5 29 24 25.9 24 21 C24 14.2 16 4 16 4 Z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function MirrorSurfSunUpDownIcon() {
  return (
    <svg className="h-[clamp(1.05rem,2.35vw,1.52rem)] w-[clamp(1.05rem,2.35vw,1.52rem)]" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 22a9 9 0 0 1 18 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M5 23.5h22" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 4.6v4M8.4 8.2l2.5 3.1M23.6 8.2l-2.5 3.1M4.9 15.8l3.4 1.5M27.1 15.8l-3.4 1.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  )
}

function MirrorXLSurfWeatherIcon({ wmo }: { wmo: number | null | undefined }) {
  const kind = mirrorWeatherIconKind(wmo)
  const isRain = kind === 'rain' || kind === 'sleet' || kind === 'thunder'
  const isSnow = kind === 'snow' || kind === 'sleet'

  return (
    <svg className="h-[clamp(1.05rem,2.35vw,1.52rem)] w-[clamp(1.05rem,2.35vw,1.52rem)] overflow-visible" viewBox="0 0 32 32" aria-hidden="true">
      {(kind === 'sun' || kind === 'partly') && (
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" transform={kind === 'partly' ? 'translate(3 -2) scale(0.72)' : undefined}>
          <circle cx="16" cy="16" r="5.2" />
          <path d="M16 4.5v3M16 24.5v3M4.5 16h3M24.5 16h3M7.9 7.9l2.1 2.1M22 22l2.1 2.1M24.1 7.9 22 10M10 22l-2.1 2.1" />
        </g>
      )}
      {kind !== 'sun' && (
        <path d="M10.2 23.5h12.1c3.3 0 5.7-2.2 5.7-5.2 0-2.8-2.1-5-5-5.3-1-3.8-4.1-6.2-8.1-6.2-3.7 0-6.7 2.1-8 5.4-2.9.4-5 2.8-5 5.6 0 3.2 2.5 5.7 5.8 5.7h2.5Z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {isRain && <path d="M11 27l-1.5 3M17 27l-1.5 3M23 27l-1.5 3" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />}
      {isSnow && <path d="M11 28h3M12.5 26.5v3M19 28h3M20.5 26.5v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      {kind === 'fog' && <path d="M8 27h16M11 30h10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
    </svg>
  )
}

function MirrorSurfTemperatureRow({
  icon,
  left,
  right,
  borderColor,
}: {
  icon: React.ReactNode
  left: string
  right: string
  borderColor: string
}) {
  return (
    <div className="grid min-w-0 grid-cols-[clamp(1.55rem,3.8vw,2.45rem)_1fr] items-center gap-x-[clamp(0.22rem,0.58vw,0.38rem)]">
      <div className="flex items-center justify-center">{icon}</div>
      <div className="grid min-w-0 grid-cols-[1fr_auto_1fr] items-center text-[clamp(0.66rem,1.5vw,0.96rem)] font-semibold tracking-[0.08em]">
        <div className="truncate text-right">{left}°</div>
        <div className="mx-[clamp(0.2rem,0.55vw,0.38rem)] h-[clamp(0.75rem,1.65vw,1.04rem)] w-px" style={{ backgroundColor: borderColor }} aria-hidden="true" />
        <div className="truncate text-left">{right}°</div>
      </div>
    </div>
  )
}

function MirrorXLSurfCard({
  detail,
  mutedColor,
  borderColor,
  frameBackground,
  textColor,
}: {
  detail: MirrorModuleDetail
  mutedColor: string
  borderColor: string
  frameBackground: string
  textColor: string
}) {
  const rating = normalizeSurfRating1to6(detail, detail.primary).rating
  const spotName = detail.secondary || detail.primary || 'Surf'
  const waveRange = detail.waveRange || detail.tertiary || '--'
  const rawDaily = Array.isArray(detail.surfDaily) ? detail.surfDaily : []
  const bottomSource = rawDaily.length > 1 ? rawDaily.slice(1, 5) : rawDaily.slice(0, 4)
  const fallbackDays: MirrorLargeSurfDaypart[] = [
    { label: 'Tomorrow', rating, waveRange, ratingFromExperience: false },
    { label: '--', rating, waveRange, ratingFromExperience: false },
    { label: '--', rating, waveRange, ratingFromExperience: false },
    { label: '--', rating, waveRange, ratingFromExperience: false },
  ]
  const daily = fallbackDays.map((fallback, index) => (
    bottomSource[index] ? normalizeMirrorLargeSurfDaypart(bottomSource[index], fallback.label) : fallback
  ))
  const headerLabel = detail.isTodaysBest ? `Best next 4hrs: ${spotName}` : spotName
  const experienceBased = isSurfExperienceBased(detail)
  const diceValue = detail.experienceDiceValue ?? rating
  const swellPeriod = formatMirrorMetric(detail.swellPeriodS, 's')
  const windSpeed = formatMirrorMetric(detail.windSpeedMs, 'm/s')
  const airMin = formatMirrorSurfTemp(detail.surfAirMinC)
  const airMax = formatMirrorSurfTemp(detail.surfAirMaxC)
  const waterMin = formatMirrorSurfTemp(detail.surfWaterMinC)
  const waterMax = formatMirrorSurfTemp(detail.surfWaterMaxC)
  const sunrise = detail.surfSunrise || '--:--'
  const sunset = detail.surfSunset || '--:--'

  return (
    <div className="relative grid h-full w-full grid-rows-[1fr_auto_1fr] overflow-hidden text-center leading-tight">
      <div className="absolute left-[clamp(0.55rem,1.35vw,0.95rem)] top-[clamp(0.42rem,1vw,0.72rem)] z-[1] max-w-[36%] truncate text-[clamp(0.46rem,1.02vw,0.66rem)] font-semibold tracking-[0.08em]" title={headerLabel}>
        {headerLabel}
      </div>

      <div className="grid min-h-0 grid-cols-3 items-stretch px-[clamp(0.42rem,1.05vw,0.75rem)] pt-[clamp(0.62rem,1.45vw,1rem)] pb-[clamp(0.52rem,1.18vw,0.82rem)]">
        <div className="flex min-h-0 items-center justify-center px-[clamp(0.2rem,0.55vw,0.4rem)] pt-[clamp(0.72rem,1.65vw,1.12rem)]">
          <div className="grid w-full translate-y-[clamp(0.12rem,0.36vw,0.25rem)] grid-cols-2 items-center gap-x-[clamp(0.3rem,0.78vw,0.56rem)] gap-y-[clamp(0.1rem,0.3vw,0.22rem)]">
            <div className="flex justify-center text-[clamp(1rem,2.25vw,1.46rem)] leading-none" style={mirrorDirectionToStyle(detail.swellDirectionDeg)}>↑</div>
            <div className="flex justify-center text-[clamp(1rem,2.25vw,1.46rem)] leading-none" style={mirrorDirectionToStyle(detail.windDirectionDeg)}>↑</div>
            <div className="flex justify-center"><MirrorSurfWaveIcon periodSeconds={detail.swellPeriodS} /></div>
            <div className="flex justify-center"><MirrorSurfWindIcon /></div>
            <div className="text-[clamp(0.62rem,1.4vw,0.9rem)] font-semibold tracking-[0.09em]">{swellPeriod}</div>
            <div className="text-[clamp(0.62rem,1.4vw,0.9rem)] font-semibold tracking-[0.09em]">{windSpeed}</div>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-col items-center justify-center px-[clamp(0.35rem,0.9vw,0.64rem)] pt-[clamp(0.28rem,0.75vw,0.5rem)]">
          <div className="absolute inset-y-[34%] left-0 w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
          <div className="absolute inset-y-[34%] right-0 w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
          <div className="translate-y-[clamp(0.08rem,0.28vw,0.2rem)]">
            <MirrorModuleHeader title="Today" className="mx-auto inline-block" style={{ borderColor: textColor }} />
            <div className="mt-[clamp(0.32rem,0.78vw,0.56rem)] text-[clamp(0.7rem,1.6vw,1rem)] font-semibold tracking-[0.1em] uppercase">{mirrorSurfRatingWord(rating)}</div>
            <div className="mt-[clamp(0.26rem,0.66vw,0.46rem)] flex min-w-0 items-center justify-center">
              <DiceRating rating={diceValue} isExperienceBased={experienceBased} muted={mutedColor} paperColor={frameBackground} />
            </div>
            <div className="mt-[clamp(0.32rem,0.78vw,0.56rem)] text-[clamp(0.66rem,1.48vw,0.94rem)] font-semibold tracking-[0.1em]" title={waveRange}>{waveRange}</div>
          </div>
        </div>

        <div className="flex min-h-0 items-center justify-center px-[clamp(0.48rem,1.15vw,0.82rem)] pt-[clamp(0.72rem,1.65vw,1.12rem)] text-left">
          <div className="grid w-full translate-y-[clamp(0.12rem,0.36vw,0.25rem)] gap-y-[clamp(0.2rem,0.52vw,0.36rem)]">
            <MirrorSurfTemperatureRow icon={<MirrorXLSurfWeatherIcon wmo={detail.weatherWmo} />} left={airMin} right={airMax} borderColor={borderColor} />
            <MirrorSurfTemperatureRow icon={<MirrorSurfWaterDropIcon />} left={waterMin} right={waterMax} borderColor={borderColor} />
            <div className="grid min-w-0 grid-cols-[clamp(1.55rem,3.8vw,2.45rem)_1fr] items-center gap-x-[clamp(0.22rem,0.58vw,0.38rem)]">
              <div className="flex items-center justify-center"><MirrorSurfSunUpDownIcon /></div>
              <div className="grid min-w-0 grid-cols-[1fr_auto_1fr] items-center text-[clamp(0.66rem,1.5vw,0.96rem)] font-semibold tracking-[0.08em]">
                <div className="truncate text-right">{sunrise}</div>
                <div className="mx-[clamp(0.2rem,0.55vw,0.38rem)] h-[clamp(0.75rem,1.65vw,1.04rem)] w-px" style={{ backgroundColor: borderColor }} aria-hidden="true" />
                <div className="truncate text-left">{sunset}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-[clamp(0.48rem,1.15vw,0.82rem)] h-px" style={{ backgroundColor: textColor }} aria-hidden="true" />

      <div className="grid min-h-0 grid-cols-4 items-stretch px-[clamp(0.35rem,0.95vw,0.7rem)] py-[clamp(0.52rem,1.24vw,0.88rem)]">
        {daily.map((part, index) => (
          <div key={`${part.label}-${index}`} className="relative grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] items-center px-[clamp(0.22rem,0.65vw,0.5rem)]">
            {index > 0 && <div className="absolute inset-y-[6%] left-0 w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />}
            <div className="truncate text-[clamp(0.68rem,1.55vw,1rem)] font-semibold tracking-[0.1em]" title={part.label}>{part.label}</div>
            <div aria-hidden="true" />
            <div className="truncate text-[clamp(0.52rem,1.14vw,0.72rem)] font-semibold tracking-[0.1em] uppercase" title={mirrorSurfRatingWord(part.rating)}>{mirrorSurfRatingWord(part.rating)}</div>
            <div className="flex min-h-0 items-center justify-center py-[clamp(0.18rem,0.52vw,0.38rem)]">
              <DiceRating rating={part.experienceDiceValue ?? part.rating} isExperienceBased={Boolean(part.ratingFromExperience)} muted={mutedColor} paperColor={frameBackground} compact />
            </div>
            <div className="truncate text-[clamp(0.5rem,1.08vw,0.68rem)] tracking-[0.1em]" title={part.waveRange}>{part.waveRange}</div>
            <div className="truncate pt-[clamp(0.04rem,0.14vw,0.1rem)] text-[clamp(0.42rem,0.86vw,0.56rem)] tracking-[0.08em]" style={{ color: mutedColor }} title={`${formatMirrorMetric(part.swellPeriodS, 's')} / ${formatMirrorMetric(part.windSpeedMs, 'm/s')}`}>
              {formatMirrorMetric(part.swellPeriodS, 's')} · {formatMirrorMetric(part.windSpeedMs, 'm/s')}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MirrorSmallSurfCard({
  detail,
  mutedColor,
  borderColor,
  frameBackground,
}: {
  detail: MirrorModuleDetail
  mutedColor: string
  borderColor: string
  frameBackground: string
}) {
  const rating = detail.rating ?? Number(detail.primary)
  const spotName = detail.secondary || detail.primary || 'Surf'
  const waveRange = detail.waveRange || detail.tertiary || '--'

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-[clamp(0.45rem,1.15vw,0.78rem)] py-[clamp(0.35rem,0.9vw,0.58rem)] text-center leading-none">
      {detail.isTodaysBest && (
        <div className="absolute left-[clamp(0.36rem,0.9vw,0.6rem)] top-[clamp(0.26rem,0.66vw,0.44rem)] max-w-[46%] truncate text-[clamp(0.38rem,0.82vw,0.56rem)] font-semibold tracking-[0.14em]" style={{ color: mutedColor }}>
          Best next 4h:
        </div>
      )}

      <MirrorModuleHeader title={spotName} className="max-w-[86%]" />

      <div className="mt-[clamp(0.68rem,1.7vw,1.05rem)] grid w-full min-w-0 grid-cols-[1fr_auto_1fr_auto_1fr] items-center">
        <div className="min-w-0 truncate px-[clamp(0.1rem,0.32vw,0.22rem)] text-[clamp(0.56rem,1.24vw,0.78rem)] font-semibold tracking-[0.08em] uppercase" title={mirrorSurfRatingWord(rating)}>
          {mirrorSurfRatingWord(rating)}
        </div>
        <div className="h-[clamp(0.86rem,1.75vw,1.12rem)] w-px shrink-0" style={{ backgroundColor: borderColor }} aria-hidden="true" />
        <div className="flex min-w-0 items-center justify-center overflow-hidden px-[clamp(0.08rem,0.26vw,0.2rem)]">
          <DiceRating rating={rating} isExperienceBased={isSurfExperienceBased(detail)} muted={mutedColor} paperColor={frameBackground} compact />
        </div>
        <div className="h-[clamp(0.86rem,1.75vw,1.12rem)] w-px shrink-0" style={{ backgroundColor: borderColor }} aria-hidden="true" />
        <div className="min-w-0 truncate px-[clamp(0.1rem,0.32vw,0.22rem)] text-[clamp(0.56rem,1.24vw,0.78rem)] font-semibold tracking-[0.08em]" title={waveRange}>
          {waveRange}
        </div>
      </div>
    </div>
  )
}

function formatMirrorMetric(value: number | undefined, suffix: string) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return `${Math.round(n)}${suffix}`
}

function mirrorDirectionToStyle(degreesFrom: number | undefined): React.CSSProperties {
  const n = Number(degreesFrom)
  if (!Number.isFinite(n)) return { opacity: 0.35 }
  return { transform: `rotate(${(n + 180) % 360}deg)` }
}

function mirrorWavePeakCount(periodSeconds: number | undefined) {
  const n = Number(periodSeconds)
  if (!Number.isFinite(n) || n <= 0) return 3
  if (n < 8) return 4
  if (n < 12) return 3
  return 2
}

function MirrorSurfWaveIcon({ periodSeconds, line = false }: { periodSeconds: number | undefined; line?: boolean }) {
  const peaks = mirrorWavePeakCount(periodSeconds)
  const items = Array.from({ length: peaks })
  if (line) {
    return (
      <svg className="h-[clamp(1.05rem,2.35vw,1.52rem)] w-[clamp(1.8rem,3.8vw,2.65rem)]" viewBox="0 0 52 32" aria-hidden="true">
        <path d="M4 20 C9 12, 15 12, 20 20 S31 28, 36 20 S47 12, 50 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 25 H47" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    )
  }

  return (
    <svg className="h-[clamp(1rem,2.2vw,1.45rem)] w-[clamp(2rem,4.2vw,3.2rem)]" viewBox="0 0 64 28" aria-hidden="true">
      {items.map((_, index) => {
        const gap = peaks === 4 ? 2 : 3
        const width = (64 - gap * (peaks - 1)) / peaks
        const x = index * (width + gap)
        return (
          <path
            key={index}
            d={`M ${x} 22 C ${x + width * 0.18} 10, ${x + width * 0.46} 5, ${x + width * 0.72} 10 C ${x + width * 0.56} 12, ${x + width * 0.5} 17, ${x + width * 0.74} 22 Z`}
            fill="currentColor"
          />
        )
      })}
      <rect x="1" y="21" width="62" height="3" rx="1.5" fill="currentColor" />
    </svg>
  )
}

function MirrorSurfWindIcon({ line = false }: { line?: boolean } = {}) {
  if (line) {
    return (
      <svg className="h-[clamp(1.05rem,2.35vw,1.52rem)] w-[clamp(1.8rem,3.8vw,2.65rem)]" viewBox="0 0 52 32" aria-hidden="true">
        <path d="M5 10 H34 C39 10 39 4 34 4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 17 H43 C48 17 48 11 43 11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 24 H35 C40 24 40 30 35 30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg className="h-[clamp(1rem,2.2vw,1.45rem)] w-[clamp(2rem,4.2vw,3.2rem)]" viewBox="0 0 64 28" aria-hidden="true">
      <rect x="4" y="5" width="46" height="4" rx="2" fill="currentColor" />
      <rect x="10" y="13" width="50" height="4" rx="2" fill="currentColor" />
      <rect x="24" y="21" width="32" height="4" rx="2" fill="currentColor" />
    </svg>
  )
}

function mirrorWeatherIconKind(wmo: number | null | undefined) {
  if (wmo === 0) return 'sun'
  if (wmo === 1 || wmo === 2) return 'partly'
  if (wmo === 45 || wmo === 48) return 'fog'
  if (wmo != null && ((wmo >= 51 && wmo <= 65) || (wmo >= 80 && wmo <= 82))) return 'rain'
  if (wmo === 66 || wmo === 67) return 'sleet'
  if (wmo != null && ((wmo >= 71 && wmo <= 77) || wmo === 85 || wmo === 86)) return 'snow'
  if (wmo === 95 || wmo === 96 || wmo === 99) return 'thunder'
  return 'cloud'
}

function mirrorWeatherRainLineCount(wmo: number | null | undefined) {
  if (wmo === 51 || wmo === 53 || wmo === 55) return 2
  if (wmo === 65 || wmo === 82) return 4
  return 3
}

function MirrorWeatherCloud({ mask = false }: { mask?: boolean }) {
  const fill = mask ? 'var(--mirror-bg)' : 'currentColor'
  const stroke = mask ? 'var(--mirror-bg)' : 'currentColor'

  return (
    <path
      d="M27 63 C21.8 63 17.5 58.8 17.5 53.6 C17.5 48.3 21.8 44.1 27.1 44.1 C29.8 34.5 38.5 28.2 49.1 28.2 C60.9 28.2 70.6 36.7 72.5 48 C80.2 49.1 85.8 55.1 85.8 62.4 C85.8 70.4 79.4 76.8 71.1 76.8 H29.1 C22.8 76.8 17.8 71.8 17.8 65.7 C17.8 64.7 17.9 63.8 18.2 62.9 C20.8 63.2 23.8 63.2 27 63 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth={mask ? 10 : 0}
      strokeLinejoin="round"
    />
  )
}

function MirrorWeatherSun({ compact = false }: { compact?: boolean }) {
  const transform = compact ? 'translate(20 -2) scale(0.66)' : undefined

  return (
    <g transform={transform} fill="none" stroke="currentColor" strokeWidth="5.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="50" cy="50" r="15.5" fill="currentColor" stroke="none" />
      <line x1="50" y1="11" x2="50" y2="23" />
      <line x1="50" y1="77" x2="50" y2="89" />
      <line x1="11" y1="50" x2="23" y2="50" />
      <line x1="77" y1="50" x2="89" y2="50" />
      <line x1="22.4" y1="22.4" x2="30.9" y2="30.9" />
      <line x1="69.1" y1="69.1" x2="77.6" y2="77.6" />
      <line x1="77.6" y1="22.4" x2="69.1" y2="30.9" />
      <line x1="30.9" y1="69.1" x2="22.4" y2="77.6" />
    </g>
  )
}

function MirrorWeatherRain({ count }: { count: number }) {
  const drops = count === 4
    ? [29, 43, 57, 71]
    : count === 2
      ? [40, 60]
      : [34, 52, 70]

  return (
    <g fill="none" stroke="currentColor" strokeWidth="5.2" strokeLinecap="round">
      {drops.map((x, index) => (
        <line key={x} x1={x + 4} y1={82 + (index % 2) * 2} x2={x - 1} y2={94 + (index % 2) * 2} />
      ))}
    </g>
  )
}

function MirrorWeatherSnow({ compact = false }: { compact?: boolean }) {
  const flakes = compact ? [{ x: 75, y: 89 }] : [{ x: 33, y: 86 }, { x: 52, y: 91 }, { x: 71, y: 86 }]

  return (
    <g fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round">
      {flakes.map(({ x, y }) => (
        <g key={`${x}-${y}`}>
          <line x1={x - 5.5} y1={y} x2={x + 5.5} y2={y} />
          <line x1={x} y1={y - 5.5} x2={x} y2={y + 5.5} />
          <circle cx={x} cy={y} r="1.5" fill="currentColor" stroke="none" />
        </g>
      ))}
    </g>
  )
}

function MirrorWeatherFog() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="5.2" strokeLinecap="round">
      <line x1="19" y1="84" x2="83" y2="84" />
      <line x1="27" y1="94" x2="75" y2="94" />
    </g>
  )
}

function MirrorWeatherLightning() {
  return <path d="M54 62 L43 82 H54 L49 95 L68 73 H57 L63 62 Z" fill="currentColor" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
}


function fitMirrorStockTitle(detail: MirrorModuleDetail, fallback: { primary: string; secondary?: string }) {
  const title = String(detail.stockTitle || detail.stockSymbol || detail.secondary || fallback.primary || '').trim()
  return title || 'INVESTMENTS'
}

function MirrorSmallStocksCard({
  detail,
  fallback,
  textColor,
}: {
  detail: MirrorModuleDetail
  fallback: { primary: string; secondary?: string; tertiary?: string }
  textColor: string
}) {
  const title = fitMirrorStockTitle(detail, fallback)
  const hasLiveStockLayoutData = Boolean(detail.stockPrice || detail.stockDayPercent || detail.stockRangePercent)
  const price = detail.stockPrice || '--'
  const dayPercent = detail.stockDayPercent || '--'
  const rangePercent = detail.stockRangePercent || '--'

  if (!hasLiveStockLayoutData) {
    return (
      <div className="flex h-full w-full items-center justify-center px-3 text-center leading-tight">
        <MirrorModuleHeader title={title} />
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.5rem,1.4vw,0.95rem)] py-[clamp(0.52rem,1.45vw,1rem)] text-center leading-tight">
      <MirrorModuleHeader title={title} className="mx-auto" />

      <div className="grid min-h-0 flex-1 grid-cols-[1fr_auto_1fr_auto_1fr] items-center pt-[clamp(0.35rem,1.05vw,0.75rem)] pb-[clamp(0.1rem,0.4vw,0.28rem)]">
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.7vw,0.45rem)] text-[clamp(0.72rem,1.75vw,1.08rem)] font-semibold tracking-[0.08em]">
          {price}
        </div>
        <div className="h-[72%] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.7vw,0.45rem)] text-[clamp(0.72rem,1.75vw,1.08rem)] font-semibold tracking-[0.08em]">
          {dayPercent}
        </div>
        <div className="h-[72%] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.7vw,0.45rem)] text-[clamp(0.72rem,1.75vw,1.08rem)] font-semibold tracking-[0.08em]">
          {rangePercent}
        </div>
      </div>
    </div>
  )
}


function mirrorStockRangeLabel(range: StockChartRange | undefined, language: AppLanguage) {
  const labels = language === 'no'
    ? { day: 'I dag', week: 'Uke', month: 'Måned', year: 'År' }
    : { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }
  return labels[range || 'day'] || labels.day
}

const MIRROR_STOCK_CHART_WIDTH = 276
const MIRROR_STOCK_CHART_HEIGHT = 86
const MIRROR_STOCK_LINE_WIDTH = 1.2

type MirrorStockChartGeometry = {
  width: number
  height: number
  min: number
  max: number
  path: string
  referenceY: number | null
  referenceSegments: Array<{ x1: number; x2: number }>
}

function formatMirrorStockChartCoord(value: number) {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function buildStraightMirrorStockChartPath(points: Array<{ x: number; y: number }>) {
  if (!points.length) return ''
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${formatMirrorStockChartCoord(point.x)},${formatMirrorStockChartCoord(point.y)}`)
    .join(' ')
}

function buildSmoothedMirrorStockChartPath(points: Array<{ x: number; y: number }>, sourcePointCount: number) {
  if (points.length < 2) return ''
  if (points.length < 3 || sourcePointCount < 3) return buildStraightMirrorStockChartPath(points)

  const deltas: number[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x
    deltas.push(dx === 0 ? 0 : (points[i + 1].y - points[i].y) / dx)
  }

  const tangents: number[] = new Array(points.length).fill(0)
  tangents[0] = deltas[0]
  tangents[points.length - 1] = deltas[deltas.length - 1]
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = deltas[i - 1]
    const next = deltas[i]
    tangents[i] = prev === 0 || next === 0 || Math.sign(prev) !== Math.sign(next) ? 0 : (prev + next) / 2
  }

  for (let i = 0; i < deltas.length; i += 1) {
    const delta = deltas[i]
    if (delta === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }

    const alpha = tangents[i] / delta
    const beta = tangents[i + 1] / delta
    const magnitude = Math.hypot(alpha, beta)
    if (magnitude > 3) {
      const scale = 3 / magnitude
      tangents[i] = scale * alpha * delta
      tangents[i + 1] = scale * beta * delta
    }
  }

  const commands = [`M${formatMirrorStockChartCoord(points[0].x)},${formatMirrorStockChartCoord(points[0].y)}`]
  for (let i = 0; i < points.length - 1; i += 1) {
    const current = points[i]
    const next = points[i + 1]
    const dx = next.x - current.x
    const cp1x = current.x + dx / 3
    const cp1y = current.y + (tangents[i] * dx) / 3
    const cp2x = next.x - dx / 3
    const cp2y = next.y - (tangents[i + 1] * dx) / 3
    commands.push(
      `C${formatMirrorStockChartCoord(cp1x)},${formatMirrorStockChartCoord(cp1y)} ` +
        `${formatMirrorStockChartCoord(cp2x)},${formatMirrorStockChartCoord(cp2y)} ` +
        `${formatMirrorStockChartCoord(next.x)},${formatMirrorStockChartCoord(next.y)}`,
    )
  }

  return commands.join(' ')
}

function buildMirrorStockChartGeometry(values: number[], baselinePrice?: number | null): MirrorStockChartGeometry {
  const width = MIRROR_STOCK_CHART_WIDTH
  const height = MIRROR_STOCK_CHART_HEIGHT

  let min = Number.isFinite(values[0]) ? values[0] : 0
  let max = min
  for (let i = 1; i < values.length; i += 1) {
    const value = values[i]
    if (!Number.isFinite(value)) continue
    if (value < min) min = value
    if (value > max) max = value
  }

  const seriesMin = min
  const seriesMax = max
  const hasBaselinePrice = typeof baselinePrice === 'number' && Number.isFinite(baselinePrice) && baselinePrice > 0
  const referenceValue = hasBaselinePrice ? baselinePrice : null

  if (hasBaselinePrice) {
    min = Math.min(min, baselinePrice)
    max = Math.max(max, baselinePrice)
  }

  let span = max - min
  if (span < 0.0001) {
    const center = (min + max) / 2
    min = center - 0.5
    max = center + 0.5
    span = max - min
  }

  const padding = span * 0.06
  min -= padding
  max += padding
  span = max - min

  const yForChartValue = (value: number) => height - ((value - min) / span) * (height - 1)
  const yForReferenceValue = (value: number) => height - Math.round(((value - min) / span) * (height - 1))
  const chartPoints: Array<{ x: number; y: number }> = []
  for (let i = 0; i < values.length; i += 1) {
    const x = values.length === 1 ? 0 : (i / (values.length - 1)) * (width - 1)
    chartPoints.push({ x, y: yForChartValue(values[i]) })
  }

  let referenceY: number | null = null
  const hasReferenceValue = typeof referenceValue === 'number' && Number.isFinite(referenceValue) && referenceValue > 0
  const shouldShowReference = hasReferenceValue && (referenceValue >= seriesMin && referenceValue <= seriesMax)
  if (shouldShowReference && max - min >= 0.0001) {
    const y = yForReferenceValue(referenceValue)
    if (y >= 0 && y <= height - 1) referenceY = y
  }

  const referenceSegments: Array<{ x1: number; x2: number }> = []
  if (referenceY != null) {
    for (let x = 0; x <= width - 1; x += 6) {
      const segmentWidth = Math.min(2, width - x)
      if (segmentWidth > 0) referenceSegments.push({ x1: x, x2: x + segmentWidth })
    }
  }

  return {
    width,
    height,
    min,
    max,
    path: buildSmoothedMirrorStockChartPath(chartPoints, values.length),
    referenceY,
    referenceSegments,
  }
}

function MirrorStockChart({
  series,
  baselinePrice,
  textColor,
  moduleId,
  chartRange,
}: {
  series?: number[]
  baselinePrice?: number | null
  textColor: string
  moduleId?: number
  chartRange?: StockChartRange
}) {
  const values = useMemo(() => (series || []).filter((value) => Number.isFinite(value)), [series])

  const geometry = useMemo(() => {
    if (values.length < 2) return null
    return buildMirrorStockChartGeometry(values, baselinePrice)
  }, [values, baselinePrice])

  if (!geometry) {
    return (
      <div className="flex h-full w-full items-center justify-center text-[clamp(0.55rem,1.25vw,0.76rem)] font-semibold tracking-[0.06em]">
        No chart data
      </div>
    )
  }

  const { width, height, path, referenceY, referenceSegments } = geometry

  return (
    <div
      className="flex h-full w-full items-center justify-center overflow-hidden"
      data-mirror-stock-chart="medium"
      data-module-id={moduleId ?? ''}
      data-chart-range={chartRange ?? ''}
    >
      <svg
        className="block max-h-full max-w-full overflow-hidden"
        style={{ aspectRatio: `${width} / ${height}`, width: '100%', height: 'auto' }}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {referenceY != null && (
          <g opacity="0.48" stroke={textColor} strokeWidth="1" shapeRendering="crispEdges">
            {referenceSegments.map((segment) => (
              <line key={`${segment.x1}-${segment.x2}`} x1={segment.x1} x2={segment.x2} y1={referenceY} y2={referenceY} />
            ))}
          </g>
        )}
        <path
          d={path}
          fill="none"
          stroke={textColor}
          strokeWidth={MIRROR_STOCK_LINE_WIDTH}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

function mirrorFrameStockPrice(value: string) {
  return value.replace(/^[A-Z]{3}\s+/, '')
}

function MirrorStockRangeSelector({
  range,
}: {
  range?: StockChartRange
}) {
  const labels = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' }
  const activeRange = range || 'day'

  return (
    <div className="flex items-center justify-center gap-[clamp(0.5rem,1.35vw,1.25rem)] whitespace-nowrap text-[clamp(0.54rem,1.1vw,0.78rem)] font-semibold tracking-[0.06em]">
      {(['day', 'week', 'month', 'year'] as StockChartRange[]).map((item) => {
        const active = activeRange === item
        return (
          <span
            key={item}
            className={active ? 'rounded-[clamp(0.28rem,0.75vw,0.45rem)] bg-[color:var(--mirror-bg-inverse)] px-[clamp(0.28rem,0.75vw,0.48rem)] py-[clamp(0.12rem,0.34vw,0.24rem)] text-[color:var(--mirror-fg-inverse)]' : ''}
          >
            {labels[item]}
          </span>
        )
      })}
    </div>
  )
}

function MirrorLargeStocksCard({
  detail,
  fallback,
  textColor,
}: {
  detail: MirrorModuleDetail
  fallback: { primary: string; secondary?: string; tertiary?: string }
  textColor: string
}) {
  const title = fitMirrorStockTitle(detail, fallback)
  const hasLiveStockLayoutData = Boolean(detail.stockPrice || detail.stockDayPercent || detail.stockRangePercent)
  const rows = [
    { label: 'Open', value: detail.stockOpen || '--' },
    { label: 'High', value: detail.stockHigh || '--' },
    { label: 'Low', value: detail.stockLow || '--' },
    { label: 'Prev close', value: detail.stockPreviousCloseText || '--' },
    { label: 'Change', value: detail.stockChange || '--' },
    { label: detail.stockPositionPercent ? 'Pos %' : 'Range %', value: detail.stockPositionPercent || detail.stockRangePercent || '--' },
  ]

  if (!hasLiveStockLayoutData) {
    return (
      <div className="flex h-full w-full items-center justify-center px-4 text-center leading-tight">
        <MirrorModuleHeader title={title} />
      </div>
    )
  }

  return (
    <div className="grid h-full w-full grid-cols-[1fr_1fr] overflow-hidden px-[clamp(0.65rem,1.65vw,1.25rem)] py-[clamp(0.45rem,1.15vw,0.9rem)] text-center leading-tight">
      <div className="flex min-w-0 flex-col overflow-hidden pr-[clamp(0.35rem,0.95vw,0.8rem)]">
        <MirrorModuleHeader title={title} className="mx-auto" />

        <div className="flex min-h-0 flex-1 flex-col justify-evenly pt-[clamp(0.42rem,1vw,0.72rem)] pb-[clamp(0.08rem,0.3vw,0.22rem)]">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-2 items-center gap-[clamp(0.3rem,0.85vw,0.7rem)] text-[clamp(0.52rem,1.02vw,0.74rem)] font-semibold tracking-[0.055em]">
              <div className="truncate text-right">{row.label}</div>
              <div className="truncate text-left">{row.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col overflow-hidden pl-[clamp(0.35rem,0.95vw,0.8rem)]">
        <div className="shrink-0 pt-[clamp(0.12rem,0.35vw,0.28rem)]">
          <MirrorStockRangeSelector range={detail.stockChartRange} />
        </div>

        <div className="min-h-0 flex-1 px-[clamp(0.28rem,0.85vw,0.65rem)] pt-[clamp(0.75rem,1.55vw,1.15rem)] pb-[clamp(0.75rem,1.85vw,1.35rem)]">
          <MirrorStockChart
            series={detail.stockSeries}
            baselinePrice={detail.stockBaselinePrice}
            textColor={textColor}
            moduleId={detail.stockModuleId}
            chartRange={detail.stockChartRange}
          />
        </div>
      </div>
    </div>
  )
}

function MirrorXLStocksCard({
  detail,
  fallback,
  textColor,
}: {
  detail: MirrorModuleDetail
  fallback: { primary: string; secondary?: string; tertiary?: string }
  textColor: string
}) {
  const title = fitMirrorStockTitle(detail, fallback)
  const hasLiveStockLayoutData = Boolean(detail.stockPrice || detail.stockDayPercent || detail.stockRangePercent)
  const price = mirrorFrameStockPrice(detail.stockPrice || '--')
  const change = detail.stockChange || '--'
  const dayPercent = detail.stockDayPercent || '--'
  const detailGroups = [
    [
      { label: 'High', value: detail.stockHigh || '--' },
      { label: 'Low', value: detail.stockLow || '--' },
    ],
    [
      { label: 'Open', value: detail.stockOpen || '--' },
      { label: 'Prev', value: detail.stockPreviousCloseText || '--' },
    ],
    [
      { label: 'Change', value: change },
      { label: 'Day', value: dayPercent },
    ],
  ]

  if (!hasLiveStockLayoutData) {
    return (
      <div className="flex h-full w-full items-center justify-center px-5 text-center leading-tight">
        <div className="max-w-full truncate text-[clamp(1.1rem,2.8vw,2rem)] font-semibold tracking-[0.08em]">
          {title}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.85rem,2.2vw,1.55rem)] pt-[clamp(0.85rem,2.15vw,1.55rem)] pb-[clamp(0.7rem,1.8vw,1.35rem)] text-center leading-tight">
      <div className="flex min-h-0 flex-[0_0_47%] flex-col overflow-hidden pb-[clamp(0.2rem,0.65vw,0.5rem)]">
        <MirrorModuleHeader title={title} className="mx-auto" />

        <div className="mx-auto grid w-[calc(100%-clamp(2.5rem,7vw,5rem))] shrink-0 grid-cols-[1fr_auto_1fr_auto_1fr] items-center pt-[clamp(0.8rem,1.9vw,1.25rem)]">
          <div className="min-w-0 truncate px-[clamp(0.25rem,0.75vw,0.55rem)] text-[clamp(0.76rem,1.65vw,1.12rem)] font-semibold tracking-[0.08em]">{price}</div>
          <div className="h-[calc(100%+0.3rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
          <div className="min-w-0 truncate px-[clamp(0.25rem,0.75vw,0.55rem)] text-[clamp(0.76rem,1.65vw,1.12rem)] font-semibold tracking-[0.08em]">{change}</div>
          <div className="h-[calc(100%+0.3rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
          <div className="min-w-0 truncate px-[clamp(0.25rem,0.75vw,0.55rem)] text-[clamp(0.76rem,1.65vw,1.12rem)] font-semibold tracking-[0.08em]">{dayPercent}</div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-3 items-center gap-[clamp(0.35rem,1vw,0.8rem)] pt-[clamp(0.75rem,1.75vw,1.15rem)]">
          {detailGroups.map((group, index) => (
            <div key={index} className="grid min-w-0 grid-cols-2 gap-x-[clamp(0.5rem,1.3vw,1rem)] gap-y-[clamp(0.44rem,1vw,0.7rem)] text-[clamp(0.54rem,1.12vw,0.76rem)] font-semibold tracking-[0.06em]">
              {group.map((item) => (
                <div key={item.label} className="min-w-0 truncate">{item.label}</div>
              ))}
              {group.map((item) => (
                <div key={`${item.label}-value`} className="min-w-0 truncate">{item.value}</div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-[clamp(0.25rem,0.75vw,0.55rem)]">
        <div className="shrink-0">
          <MirrorStockRangeSelector range={detail.stockChartRange} />
        </div>

        <div className="min-h-0 flex-1 px-[clamp(0.25rem,0.75vw,0.5rem)] pt-[clamp(0.55rem,1.25vw,0.9rem)] pb-[clamp(0.2rem,0.65vw,0.45rem)]">
          <MirrorStockChart
            series={detail.stockSeries}
            baselinePrice={detail.stockBaselinePrice}
            textColor={textColor}
            moduleId={detail.stockModuleId}
            chartRange={detail.stockChartRange}
          />
        </div>
      </div>
    </div>
  )
}

function MirrorMediumStocksCard({
  detail,
  fallback,
  textColor,
  language,
}: {
  detail: MirrorModuleDetail
  fallback: { primary: string; secondary?: string; tertiary?: string }
  textColor: string
  language: AppLanguage
}) {
  const title = fitMirrorStockTitle(detail, fallback)
  const hasLiveStockLayoutData = Boolean(detail.stockPrice || detail.stockDayPercent || detail.stockRangePercent)
  const price = mirrorFrameStockPrice(detail.stockPrice || '--')
  const dayPercent = detail.stockDayPercent || '--'
  const rangePercent = detail.stockRangePercent || '--'

  if (!hasLiveStockLayoutData) {
    return (
      <div className="flex h-full w-full items-center justify-center px-4 text-center leading-tight">
        <MirrorModuleHeader title={title} />
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.75rem,1.9vw,1.5rem)] pt-[clamp(0.75rem,1.95vw,1.45rem)] pb-[clamp(0.8rem,2vw,1.55rem)] text-center leading-tight">
      <MirrorModuleHeader title={title} className="mx-auto" />

      <div className="shrink-0 pt-[clamp(0.55rem,1.25vw,0.95rem)] text-[clamp(0.56rem,1.22vw,0.78rem)] font-semibold tracking-[0.08em]">
        {mirrorStockRangeLabel(detail.stockChartRange, language)}
      </div>

      <div className="min-h-0 flex-1 px-[clamp(0.45rem,1.15vw,0.85rem)] pt-[clamp(0.45rem,1vw,0.8rem)] pb-[clamp(0.55rem,1.35vw,1rem)]">
        <MirrorStockChart
          series={detail.stockSeries}
          baselinePrice={detail.stockBaselinePrice}
          textColor={textColor}
          moduleId={detail.stockModuleId}
          chartRange={detail.stockChartRange}
        />
      </div>

      <div className="mx-auto grid w-[88%] shrink-0 grid-cols-[1fr_auto_1fr_auto_1fr] items-center">
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.65vw,0.45rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.08em]">
          {price}
        </div>
        <div className="h-[calc(100%+0.25rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.65vw,0.45rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.08em]">
          {dayPercent}
        </div>
        <div className="h-[calc(100%+0.25rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
        <div className="min-w-0 truncate px-[clamp(0.2rem,0.65vw,0.45rem)] text-[clamp(0.58rem,1.28vw,0.82rem)] font-semibold tracking-[0.08em]">
          {rangePercent}
        </div>
      </div>
    </div>
  )
}


function formatMirrorSmallWeatherTempRange(low: string | undefined, high: string | undefined) {
  const lo = String(low || '').trim()
  const hi = String(high || '').trim()
  if (!lo && !hi) return '--°'
  if (!hi || lo === hi) return lo || hi

  const loMatch = lo.match(/^(-?\d+)°([CF])$/)
  const hiMatch = hi.match(/^(-?\d+)°([CF])$/)
  if (loMatch && hiMatch && loMatch[2] === hiMatch[2]) {
    return `${loMatch[1]} to ${hiMatch[1]}°${hiMatch[2]}`
  }

  return `${lo} to ${hi}`
}


function MirrorWeatherTempPair({
  low,
  high,
  textColor,
  className = '',
}: {
  low: string | undefined
  high: string | undefined
  textColor: string
  className?: string
}) {
  return (
    <div className={`flex max-w-full items-center justify-center border-current font-semibold tracking-[0.06em] ${className}`}>
      <span className="min-w-0 truncate px-[clamp(0.12rem,0.38vw,0.28rem)]">{low || '--'}</span>
      <span className="h-[clamp(0.86rem,1.8vw,1.18rem)] w-px shrink-0" style={{ backgroundColor: textColor }} aria-hidden="true" />
      <span className="min-w-0 truncate px-[clamp(0.12rem,0.38vw,0.28rem)]">{high || low || '--'}</span>
    </div>
  )
}

function MirrorWeatherSunRangeLine({ line, textColor }: { line: string | undefined; textColor: string }) {
  const raw = String(line || '').trim()
  const match = /^Sun\s+([^/]+)\s*\/\s*(.+)$/i.exec(raw)
  const left = match ? `Sun ${match[1].trim() || '--:--'}` : 'Sun --:--'
  const right = match ? match[2].trim() || '--:--' : '--:--'

  return (
    <div className="flex max-w-full items-center justify-center font-medium tracking-[0.055em]">
      <span className="min-w-0 truncate px-[clamp(0.08rem,0.3vw,0.22rem)]">{left}</span>
      <span className="h-[clamp(0.72rem,1.45vw,0.92rem)] w-px shrink-0" style={{ backgroundColor: textColor }} aria-hidden="true" />
      <span className="min-w-0 truncate px-[clamp(0.08rem,0.3vw,0.22rem)]">{right}</span>
    </div>
  )
}

function MirrorXLWeatherMiniDay({ day, textColor }: { day: MirrorWeatherDay; textColor: string }) {
  return (
    <div className="flex h-full min-w-0 flex-col items-center justify-between overflow-hidden px-[clamp(0.24rem,0.78vw,0.62rem)] py-[clamp(0.22rem,0.66vw,0.48rem)] text-center leading-none">
      <div className="max-w-full shrink-0 truncate text-[clamp(0.58rem,1.24vw,0.84rem)] font-semibold tracking-[0.08em]" title={day.label}>
        {day.label}
      </div>

      <div className="flex min-h-0 w-full flex-1 items-center justify-center py-[clamp(0.14rem,0.44vw,0.3rem)]">
        <div className="aspect-square h-[clamp(1.75rem,4.8vw,3.25rem)] max-h-full max-w-[58%] overflow-hidden">
          <MirrorWeatherIcon wmo={day.wmo} />
        </div>
      </div>

      <MirrorWeatherTempPair
        low={day.lowTemp}
        high={day.highTemp}
        textColor={textColor}
        className="shrink-0 text-[clamp(0.56rem,1.2vw,0.82rem)]"
      />

      <div className="mt-[clamp(0.2rem,0.55vw,0.38rem)] flex w-full shrink-0 flex-col items-center gap-[clamp(0.1rem,0.28vw,0.2rem)] text-[clamp(0.45rem,0.96vw,0.64rem)] font-medium tracking-[0.035em]">
        <div className="max-w-full truncate" title={day.windLine}>{day.windLine || 'Calm winds'}</div>
        <div className="max-w-full truncate" title={day.precipLine}>{day.precipLine || 'Mostly dry'}</div>
      </div>
    </div>
  )
}

function MirrorXLWeatherCard({
  detail,
  textColor,
}: {
  detail: MirrorModuleDetail
  textColor: string
}) {
  const fallbackDay: MirrorWeatherDay = {
    label: 'Today',
    lowTemp: detail.weatherLowTemp || detail.tertiary?.split('/')[0]?.trim() || '--',
    highTemp: detail.weatherHighTemp || detail.tertiary?.split('/')[1]?.trim() || detail.weatherLowTemp || '--',
    windLine: detail.weatherWindLine || 'Calm winds',
    precipLine: detail.weatherPrecipLine || 'Mostly dry',
    wmo: detail.weatherWmo ?? null,
  }
  const allDays = Array.isArray(detail.weatherDays) && detail.weatherDays.length > 0 ? detail.weatherDays : [fallbackDay]
  const tomorrowDays = allDays.slice(1, 5)

  while (tomorrowDays.length < 4) {
    tomorrowDays.push({
      label: '--',
      lowTemp: '--',
      highTemp: '--',
      windLine: 'Calm winds',
      precipLine: 'Mostly dry',
      wmo: null,
    })
  }

  const currentTemp = String(detail.primary || detail.weatherHighTemp || '--').trim()
  const locationName = String(detail.secondary || 'Weather unavailable').trim()
  const windLine = detail.weatherWindLine || fallbackDay.windLine || 'Calm winds'
  const precipLine = detail.weatherPrecipLine || fallbackDay.precipLine || 'Mostly dry'
  const sunLine = detail.weatherSunLine || 'Sun --:-- / --:--'
  const humidityLine = detail.weatherHumidityLine || 'Humidity --%'
  const advice = detail.weatherAdvice || ''
  const hasAdvice = advice.trim().length > 0

  return (
    <div className="flex h-full w-full flex-col overflow-hidden text-center leading-none">
      <div className="relative grid h-1/2 min-h-0 grid-cols-3 items-stretch overflow-hidden px-[clamp(0.45rem,1.2vw,0.85rem)] pt-[clamp(0.38rem,1vw,0.7rem)] pb-[clamp(0.48rem,1.2vw,0.8rem)]">
        <div className="absolute bottom-0 left-[2.5%] right-[2.5%] h-px" style={{ backgroundColor: textColor }} aria-hidden="true" />

        <div className="flex min-w-0 flex-col overflow-hidden pr-[clamp(0.25rem,0.75vw,0.55rem)]">
          <div className="shrink-0 truncate text-left text-[clamp(0.48rem,1.04vw,0.7rem)] font-medium tracking-[0.055em]" title={locationName}>
            {locationName}
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="flex max-w-full flex-col items-center gap-[clamp(0.12rem,0.34vw,0.24rem)] text-[clamp(0.48rem,1.02vw,0.68rem)]">
              <MirrorWeatherTempPair low={detail.weatherLowTemp} high={detail.weatherHighTemp} textColor={textColor} className="text-[clamp(0.5rem,1.08vw,0.72rem)]" />
              <div className="max-w-full truncate font-medium tracking-[0.055em]" title={windLine}>{windLine}</div>
              <div className="max-w-full truncate font-medium tracking-[0.055em]" title={precipLine}>{precipLine}</div>
              <MirrorWeatherSunRangeLine line={sunLine} textColor={textColor} />
              <div className="max-w-full truncate font-medium tracking-[0.055em]" title={humidityLine}>{humidityLine}</div>
            </div>
          </div>
        </div>

        <div className="relative flex min-w-0 flex-col items-center overflow-hidden px-[clamp(0.35rem,0.95vw,0.72rem)]">
          <div className="absolute bottom-[clamp(0.45rem,1.15vw,0.8rem)] left-0 top-[clamp(1.65rem,4.1vw,2.7rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
          <div className="absolute bottom-[clamp(0.45rem,1.15vw,0.8rem)] right-0 top-[clamp(1.65rem,4.1vw,2.7rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />

          <MirrorModuleHeader title="Today" />

          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center pt-[clamp(0.28rem,0.8vw,0.52rem)]">
            <div className="aspect-square h-[clamp(2.45rem,7vw,4.75rem)] max-h-[72%] max-w-[52%] overflow-hidden">
              <MirrorWeatherIcon wmo={detail.weatherWmo} />
            </div>
            <div className="mt-[clamp(0.16rem,0.45vw,0.32rem)] truncate text-[clamp(0.98rem,2.45vw,1.65rem)] font-semibold tracking-[0.06em]">
              {currentTemp}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-center overflow-hidden pl-[clamp(0.32rem,0.95vw,0.72rem)] pr-[clamp(0.1rem,0.35vw,0.25rem)]">
          {hasAdvice ? (
            <div className="line-clamp-5 max-w-full text-[clamp(0.5rem,1.08vw,0.74rem)] font-medium leading-snug tracking-[0.035em]" title={advice}>
              {advice}
            </div>
          ) : (
            <div className="aspect-square h-[clamp(2.65rem,7.6vw,5.15rem)] max-h-[72%] max-w-[58%] overflow-hidden" aria-hidden="true">
              <MirrorWeatherIcon wmo={detail.weatherWmo} />
            </div>
          )}
        </div>
      </div>

      <div className="grid h-1/2 min-h-0 grid-cols-4 items-stretch overflow-hidden px-[clamp(0.18rem,0.55vw,0.4rem)] py-[clamp(0.24rem,0.72vw,0.5rem)]">
        {tomorrowDays.map((day, index) => (
          <div key={`${day.label}-${index}`} className="relative min-w-0 overflow-hidden">
            {index > 0 && (
              <div className="absolute bottom-[clamp(0.12rem,0.36vw,0.26rem)] left-0 top-[clamp(0.12rem,0.36vw,0.26rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
            )}
            <MirrorXLWeatherMiniDay day={day} textColor={textColor} />
          </div>
        ))}
      </div>
    </div>
  )
}

function MirrorLargeWeatherCard({
  detail,
  textColor,
}: {
  detail: MirrorModuleDetail
  textColor: string
}) {
  const locationName = String(detail.secondary || detail.primary || 'Weather unavailable').trim()
  const fallbackDay: MirrorWeatherDay = {
    label: 'Today',
    lowTemp: detail.weatherLowTemp || detail.tertiary?.split('/')[0]?.trim() || '--',
    highTemp: detail.weatherHighTemp || detail.tertiary?.split('/')[1]?.trim() || detail.weatherLowTemp || '--',
    windLine: detail.weatherWindLine || 'Calm winds',
    precipLine: detail.weatherPrecipLine || 'Mostly dry',
    wmo: detail.weatherWmo ?? null,
  }
  const days = (Array.isArray(detail.weatherDays) && detail.weatherDays.length > 0 ? detail.weatherDays : [fallbackDay])
    .slice(0, 4)

  while (days.length < 4) {
    days.push({
      label: '--',
      lowTemp: '--',
      highTemp: '--',
      windLine: 'Calm winds',
      precipLine: 'Mostly dry',
      wmo: null,
    })
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-[clamp(0.7rem,1.9vw,1.35rem)] pt-[clamp(0.55rem,1.4vw,0.95rem)] pb-[clamp(0.55rem,1.35vw,0.9rem)] text-center leading-none">
      <MirrorModuleHeader title={locationName} className="mx-auto max-w-[86%]" />

      <div className="mt-[clamp(0.5rem,1.25vw,0.82rem)] grid min-h-0 w-full flex-1 grid-cols-4 items-stretch">
        {days.map((day, index) => (
          <div key={`${day.label}-${index}`} className="relative flex min-w-0 flex-col items-center justify-between px-[clamp(0.25rem,0.85vw,0.7rem)] py-[clamp(0.16rem,0.45vw,0.3rem)]">
            {index > 0 && (
              <div
                className="absolute bottom-[clamp(0.12rem,0.34vw,0.25rem)] left-0 top-[clamp(0.12rem,0.34vw,0.25rem)] w-px"
                style={{ backgroundColor: textColor }}
                aria-hidden="true"
              />
            )}

            <div className="max-w-full shrink-0 truncate text-[clamp(0.66rem,1.5vw,0.98rem)] font-semibold tracking-[0.08em]" title={day.label}>
              {day.label}
            </div>

            <div className="flex min-h-0 w-full flex-1 items-center justify-center py-[clamp(0.18rem,0.55vw,0.4rem)]">
              <div className="aspect-square h-[clamp(2.15rem,6.1vw,4.2rem)] max-h-full max-w-[70%] overflow-hidden">
                <MirrorWeatherIcon wmo={day.wmo} />
              </div>
            </div>

            <div className="flex max-w-full shrink-0 items-center justify-center border-current text-[clamp(0.64rem,1.5vw,0.96rem)] font-semibold tracking-[0.06em]">
              <span className="min-w-0 truncate px-[clamp(0.12rem,0.38vw,0.28rem)]">{day.lowTemp}</span>
              <span className="h-[clamp(0.86rem,1.8vw,1.18rem)] w-px shrink-0" style={{ backgroundColor: textColor }} aria-hidden="true" />
              <span className="min-w-0 truncate px-[clamp(0.12rem,0.38vw,0.28rem)]">{day.highTemp}</span>
            </div>

            <div className="mt-[clamp(0.32rem,0.85vw,0.56rem)] flex w-full shrink-0 flex-col items-center gap-[clamp(0.18rem,0.48vw,0.32rem)] text-[clamp(0.52rem,1.14vw,0.74rem)] font-medium tracking-[0.035em]">
              <div className="max-w-full truncate" title={day.windLine}>{day.windLine}</div>
              <div className="max-w-full truncate" title={day.precipLine}>{day.precipLine}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MirrorWeatherIcon({ wmo }: { wmo: number | null | undefined }) {
  const kind = mirrorWeatherIconKind(wmo)

  return (
    <svg className="h-full w-full overflow-visible" viewBox="0 0 100 100" aria-hidden="true">
      {(kind === 'sun' || kind === 'partly') && <MirrorWeatherSun compact={kind === 'partly'} />}
      {kind !== 'sun' && (
        <g>
          {kind === 'partly' && <MirrorWeatherCloud mask />}
          <MirrorWeatherCloud />
        </g>
      )}
      {kind === 'rain' && <MirrorWeatherRain count={mirrorWeatherRainLineCount(wmo)} />}
      {kind === 'sleet' && (
        <>
          <MirrorWeatherRain count={2} />
          <MirrorWeatherSnow compact />
        </>
      )}
      {kind === 'snow' && <MirrorWeatherSnow />}
      {kind === 'thunder' && <MirrorWeatherLightning />}
      {kind === 'fog' && <MirrorWeatherFog />}
    </svg>
  )
}

function LandscapeFrameMirror({
  snapshot,
  fallbackLanguage,
  theme,
  status,
}: {
  snapshot: PhysicalFrameSnapshot | null
  fallbackLanguage: AppLanguage
  theme: 'dark' | 'light'
  status: MemberRow | null
}) {
  const language = snapshot?.language ?? fallbackLanguage
  const isDark = theme === 'dark'
  const background = isDark ? '#061b24' : '#f5f6f8'
  const frameBackground = background
  const textColor = isDark ? '#eef8ff' : '#07141c'
  const mutedColor = isDark ? 'rgba(238,248,255,0.58)' : 'rgba(7,20,28,0.58)'
  const borderColor = isDark ? 'rgba(238,248,255,0.18)' : 'rgba(7,20,28,0.16)'
  const batteryPercent = normalizeBatteryPercent(status?.battery_percent)
  const isCharging = status?.is_usb_present === true || status?.is_charging === true
  const batteryLabel = language === 'no' ? 'Batteri' : 'Battery'
  const inverseColor = isDark ? '#07141c' : '#f5f6f8'
  const mirrorStyle: React.CSSProperties & Record<'--fg' | '--fg-50' | '--bd-15' | '--mirror-bg' | '--mirror-bg-inverse' | '--mirror-fg-inverse', string> = {
    background,
    color: textColor,
    '--fg': textColor,
    '--fg-50': mutedColor,
    '--bd-15': borderColor,
    '--mirror-bg': frameBackground,
    '--mirror-bg-inverse': textColor,
    '--mirror-fg-inverse': inverseColor,
  }

  const renderMirrorCell: FrameCellRenderer = (module, slot, size) => {
    if (!snapshot || !module) {
      return <div className="text-sm tracking-widest opacity-35">—</div>
    }

    const liveDetail = snapshot.detailsBySlot[String(slot)]
    const detail = liveDetail ?? frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
    if (!liveDetail && module !== 'date' && module !== 'soccer') {
      return <div className="text-sm text-[color:var(--fg-50)]">{moduleLoadingText(language, module)}</div>
    }
    const cfg = moduleConfigForSlot(module, slot, snapshot.cells, snapshot.modulesJson)

    if (module === 'weather' && size === 'small' && detail.weatherLowTemp && detail.weatherHighTemp) {
      const locationName = String(detail.secondary || detail.primary || 'Weather unavailable').trim()
      const tempRange = formatMirrorSmallWeatherTempRange(detail.weatherLowTemp, detail.weatherHighTemp)
      const windLine = detail.weatherWindLine || 'Calm winds'
      const precipLine = detail.weatherPrecipLine || 'Mostly dry'

      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-[clamp(0.7rem,1.9vw,1.25rem)] py-[clamp(0.46rem,1.2vw,0.8rem)] text-center leading-none">
          <MirrorModuleHeader title={detail.weatherIsTomorrow ? (language === 'no' ? 'I morgen' : 'Tomorrow') : locationName} className="max-w-[86%]" />
          <div className="mt-[clamp(0.55rem,1.42vw,0.95rem)] grid w-full max-w-[96%] shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center overflow-hidden text-[clamp(0.56rem,1.24vw,0.8rem)] font-medium tracking-[0.045em]">
            <div className="min-w-0 truncate px-[clamp(0.08rem,0.34vw,0.28rem)] text-center" title={tempRange}>{tempRange}</div>
            <div className="h-[clamp(0.72rem,1.45vw,0.92rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
            <div className="min-w-0 truncate px-[clamp(0.08rem,0.34vw,0.28rem)] text-center" title={windLine}>{windLine}</div>
            <div className="h-[clamp(0.72rem,1.45vw,0.92rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
            <div className="min-w-0 truncate px-[clamp(0.08rem,0.34vw,0.28rem)] text-center" title={precipLine}>{precipLine}</div>
          </div>
        </div>
      )
    }

    if (module === 'weather' && size === 'large' && detail.weatherLowTemp && detail.weatherHighTemp) {
      if (snapshot.layoutKey === 'full') {
        return <MirrorXLWeatherCard detail={detail} textColor={textColor} />
      }

      return <MirrorLargeWeatherCard detail={detail} textColor={textColor} />
    }

    if (module === 'weather' && size === 'medium' && detail.weatherLowTemp && detail.weatherHighTemp) {
      const isTomorrow = detail.weatherIsTomorrow === true
      // Daytime keeps its existing weather insight; only the evening
      // composition moves the temperatures down and replaces wind/rain
      // with a full-day Good to know summary.
      const advice = !isTomorrow ? detail.weatherAdvice || '' : ''
      const hasInsightRow = isTomorrow || advice.trim().length > 0

      return (
        <div className="relative flex h-full w-full flex-col items-center overflow-hidden px-[clamp(0.55rem,1.7vw,1.2rem)] pt-[clamp(0.55rem,1.45vw,0.95rem)] pb-[clamp(0.55rem,1.45vw,0.95rem)] text-center leading-tight">
          <div className="flex shrink-0 items-center justify-center border-b border-current pb-[clamp(0.06rem,0.18vw,0.12rem)] text-[clamp(0.88rem,2.05vw,1.35rem)] font-semibold tracking-[0.08em]">
            {isTomorrow ? (
              <span className="min-w-0 truncate px-[clamp(0.32rem,0.8vw,0.62rem)]">{language === 'no' ? 'I morgen' : 'Tomorrow'}</span>
            ) : (
              <>
                <span className="min-w-0 truncate px-[clamp(0.32rem,0.8vw,0.62rem)]">{detail.weatherLowTemp}</span>
                <span className="h-[clamp(1.05rem,2.25vw,1.45rem)] w-px shrink-0" style={{ backgroundColor: textColor }} aria-hidden="true" />
                <span className="min-w-0 truncate px-[clamp(0.32rem,0.8vw,0.62rem)]">{detail.weatherHighTemp}</span>
              </>
            )}
          </div>

          {hasInsightRow ? (
            <div className="mt-[clamp(0.28rem,0.75vw,0.5rem)] flex min-h-[clamp(1.7rem,4.2vw,2.55rem)] w-full shrink-0 items-center justify-center px-[clamp(0.25rem,0.8vw,0.55rem)] text-[clamp(0.66rem,1.55vw,1rem)] font-medium tracking-[0.035em]">
              {isTomorrow ? (
                <div className="flex items-center justify-center gap-[clamp(0.4rem,1.25vw,0.7rem)] whitespace-nowrap text-[clamp(0.84rem,1.9vw,1.25rem)] font-semibold">
                  <span>{detail.weatherLowTemp}</span>
                  <span className="h-[clamp(0.82rem,1.7vw,1.12rem)] w-px" style={{ backgroundColor: textColor }} aria-hidden="true" />
                  <span>{detail.weatherHighTemp}</span>
                </div>
              ) : (
                <div className="line-clamp-2 max-w-full">{advice}</div>
              )}
            </div>
          ) : null}

          <div className="flex min-h-0 w-full flex-1 items-center justify-center py-[clamp(0.14rem,0.45vw,0.35rem)]">
            <div className={`aspect-square h-[clamp(2.4rem,7vw,4.8rem)] max-h-full overflow-hidden ${hasInsightRow ? 'max-w-[34%]' : 'max-w-[48%]'}`}>
              <MirrorWeatherIcon wmo={detail.weatherWmo} />
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center justify-center gap-[clamp(0.1rem,0.35vw,0.24rem)] text-[clamp(0.55rem,1.25vw,0.82rem)] font-medium tracking-[0.06em]">
            {isTomorrow ? (
              <div className="line-clamp-2 w-full max-w-[96%] text-center leading-snug">{detail.weatherTomorrowSummary || 'Forecast details unavailable.'}</div>
            ) : (
              <>
                <div className="max-w-full truncate">{detail.weatherWindLine || 'Calm winds'}</div>
                <div className="max-w-full truncate">{detail.weatherPrecipLine || 'Mostly dry'}</div>
              </>
            )}
          </div>
        </div>
      )
    }

    if (module === 'date' && size === 'large' && snapshot.layoutKey === 'full') {
      return (
        <MirrorXLDateView
          language={language}
          textColor={textColor}
          frameBackground={frameBackground}
          holidays={mirrorHolidaysFromConfig(cfg)}
        />
      )
    }

    if (module === 'date' && size === 'large') {
      return (
        <div className="grid h-full w-full grid-cols-[0.42fr_0.58fr] items-stretch overflow-hidden">
          <div className="min-w-0 overflow-hidden">
            <MirrorMediumDateCard language={language} textColor={textColor} frameBackground={frameBackground} />
          </div>
          <div className="min-w-0 overflow-hidden">
            <MirrorMonthCalendar textColor={textColor} language={language} />
          </div>
        </div>
      )
    }

    if (module === 'date' && size === 'medium') {
      return <MirrorMediumDateCard language={language} textColor={textColor} frameBackground={frameBackground} />
    }

    if (module === 'date' && size === 'small') {
      return (
        <div className="flex h-full w-full items-center justify-center px-3 text-center leading-tight">
          <div className="max-w-full text-[clamp(0.95rem,2.6vw,1.55rem)] font-semibold tracking-[0.08em]">
            {formatSmallMirrorDate(language)}
          </div>
        </div>
      )
    }

    if (module === 'soccer' && size === 'large') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      if (snapshot.layoutKey === 'full') {
        return <MirrorXLSoccerCard detail={detail} fallback={fallback} />
      }
      return <MirrorLargeSoccerCard detail={detail} fallback={fallback} />
    }

    if (module === 'soccer' && size === 'medium') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      return <MirrorMediumSoccerCard detail={detail} fallback={fallback} />
    }

    if (module === 'soccer' && size === 'small') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      return <MirrorSmallSoccerCard detail={detail} fallback={fallback} />
    }

    if (module === 'stocks' && size === 'large') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      if (snapshot.layoutKey === 'full') {
        return <MirrorXLStocksCard detail={detail} fallback={fallback} textColor={textColor} />
      }
      return <MirrorLargeStocksCard detail={detail} fallback={fallback} textColor={textColor} />
    }

    if (module === 'stocks' && size === 'medium') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      return <MirrorMediumStocksCard detail={detail} fallback={fallback} textColor={textColor} language={language} />
    }

    if (module === 'stocks' && size === 'small') {
      const fallback = frameModuleDetail(module, slot, snapshot.modulesJson, language, snapshot.cells)
      return <MirrorSmallStocksCard detail={detail} fallback={fallback} textColor={textColor} />
    }

    if (module === 'groceries' && size === 'large' && snapshot.layoutKey === 'full') {
      return <MirrorGroceriesXLCard detail={detail} language={language} mutedColor={mutedColor} />
    }

    if (module === 'groceries' && size === 'large') {
      return <MirrorGroceriesLargeCard detail={detail} language={language} mutedColor={mutedColor} />
    }

    if (module === 'groceries' && size === 'medium') {
      return <MirrorGroceriesMediumCard detail={detail} language={language} mutedColor={mutedColor} />
    }

    if (module === 'assistant' && size === 'large') {
      return <MirrorAiAssistantLargeCard detail={detail} language={language} mutedColor={mutedColor} variant={snapshot.layoutKey === 'full' ? 'xl' : 'large'} />
    }

    if (module === 'assistant' && size === 'medium') {
      return <MirrorAiAssistantCard detail={detail} language={language} mutedColor={mutedColor} borderColor={borderColor} maxItems={1} variant="medium" />
    }

    if (module === 'assistant' && size === 'small') {
      return <MirrorAiAssistantCard detail={detail} language={language} mutedColor={mutedColor} borderColor={borderColor} maxItems={1} variant="small" />
    }

    if (module === 'ski') {
      return <MirrorSkiCard detail={detail} language={language} size={size} full={snapshot.layoutKey === 'full'} borderColor={borderColor} mutedColor={mutedColor} />
    }

    if (module === 'news') {
      return <MirrorNewsCard detail={detail} language={language} size={size} full={snapshot.layoutKey === 'full'} borderColor={borderColor} mutedColor={mutedColor} />
    }

    if (module === 'reminders' && size === 'large') {
      if (snapshot.layoutKey === 'full') {
        return <MirrorXLRemindersCard detail={detail} language={language} mutedColor={mutedColor} frameBackground={frameBackground} textColor={textColor} />
      }
      return <MirrorLargeRemindersCard detail={detail} language={language} mutedColor={mutedColor} frameBackground={frameBackground} textColor={textColor} />
    }

    if (module === 'reminders' && size === 'medium') {
      return <MirrorMediumRemindersCard detail={detail} language={language} mutedColor={mutedColor} frameBackground={frameBackground} textColor={textColor} />
    }

    if (module === 'reminders' && size === 'small') {
      return <MirrorSmallRemindersCard detail={detail} language={language} borderColor={borderColor} mutedColor={mutedColor} />
    }

    if (module === 'groceries' && size === 'small') {
      const visibleItems = mirrorGroceriesVisibleItems(detail)
      const overflowLabel = mirrorGroceriesOverflowLabel(detail, language)
      const header = mirrorGroceriesHeader(detail, language)
      const emptyMessage = mirrorGroceriesEmptyMessage(language)

      const hasVisibleItems = visibleItems.length > 0
      const headerOffsetStyle = {
        transform: hasVisibleItems
          ? 'translateY(clamp(5px, 0.7vw, 8px))'
          : 'translateY(clamp(1px, 0.25vw, 3px))',
      }
      const contentOffsetStyle = { transform: 'translateY(clamp(3px, 0.45vw, 5px))' }

      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-[clamp(0.22rem,0.65vw,0.42rem)] px-[clamp(0.45rem,1.2vw,0.8rem)] py-[clamp(0.35rem,0.9vw,0.55rem)] text-center leading-none">
          <MirrorModuleHeader title={header} style={headerOffsetStyle} />

          {visibleItems.length <= 0 ? (
            <div className="max-w-full truncate text-[clamp(0.68rem,1.55vw,0.92rem)] font-medium tracking-[0.08em]" style={{ ...contentOffsetStyle, color: mutedColor }}>
              {emptyMessage}
            </div>
          ) : (
            <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col items-stretch justify-center gap-[clamp(0.08rem,0.22vw,0.16rem)]" style={contentOffsetStyle}>
              <div className="flex min-h-0 w-full min-w-0 flex-1 items-center justify-center">
                {visibleItems.map((item, index) => (
                  <React.Fragment key={`${item}-${index}`}>
                    {index > 0 && (
                      <div
                        className="pointer-events-none h-[46%] w-px shrink-0"
                        style={{ backgroundColor: borderColor }}
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className="flex min-w-0 flex-1 items-center justify-center truncate px-[clamp(0.3rem,0.85vw,0.55rem)] text-center text-[clamp(0.68rem,1.6vw,0.96rem)] font-medium tracking-[0.06em]"
                      title={item}
                    >
                      <span className="block max-w-full truncate">{item}</span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              {overflowLabel && (
                <div className="grid w-full shrink-0 grid-cols-3 text-[clamp(0.5rem,1.18vw,0.72rem)] font-medium tracking-[0.06em]" style={{ color: mutedColor }}>
                  <div className="col-start-2 min-w-0 truncate px-[clamp(0.3rem,0.85vw,0.55rem)] text-center" title={overflowLabel}>
                    {overflowLabel}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )
    }


    if (module === 'countdown' && size === 'large') {
      const fallbackTitle = String(cfg.title ?? cfg.name ?? '').trim() || tx(language).modules.countdown
      if (snapshot.layoutKey === 'full') {
        return <MirrorXLCountdownCard detail={detail} fallbackTitle={fallbackTitle} textColor={textColor} language={language} />
      }
      return <MirrorLargeCountdownCard detail={detail} fallbackTitle={fallbackTitle} language={language} />
    }

    if (module === 'countdown' && size === 'medium') {
      const fallbackTitle = String(cfg.title ?? cfg.name ?? '').trim() || tx(language).modules.countdown
      return <MirrorMediumCountdownCard detail={detail} fallbackTitle={fallbackTitle} language={language} />
    }

    if (module === 'countdown' && size === 'small') {
      const title = detail.countdownTitle || detail.primary || String(cfg.title ?? cfg.name ?? '').trim() || tx(language).modules.countdown
      const daysLeft = typeof detail.countdownDaysLeft === 'number' ? detail.countdownDaysLeft : null
      const line = daysLeft === null ? title : buildSmallMirrorCountdownLine(title, daysLeft)

      return (
        <div className="flex h-full w-full items-center justify-center px-[clamp(0.45rem,1.2vw,0.8rem)] text-center leading-tight">
          <div className="max-w-full truncate text-[clamp(0.72rem,1.8vw,1.08rem)] font-semibold tracking-[0.08em]" title={line}>
            {line}
          </div>
        </div>
      )
    }

    if (module === 'surf' && size === 'small') {
      return <MirrorSmallSurfCard detail={detail} mutedColor={mutedColor} borderColor={borderColor} frameBackground={frameBackground} />
    }

    if (module === 'surf' && size === 'large') {
      if (snapshot.layoutKey === 'full') {
        return (
          <MirrorXLSurfCard
            detail={detail}
            mutedColor={mutedColor}
            borderColor={borderColor}
            frameBackground={frameBackground}
            textColor={textColor}
          />
        )
      }

      return (
        <MirrorLargeSurfCard
          detail={detail}
          mutedColor={mutedColor}
          borderColor={borderColor}
          frameBackground={frameBackground}
          textColor={textColor}
        />
      )
    }

    if (module === 'surf' && size === 'medium') {
      const rating = detail.rating ?? Number(detail.primary)
      const waveRange = detail.waveRange || detail.tertiary || '--'
      const spotName = detail.secondary || detail.primary || 'Surf'
      const trend = mirrorSurfTrend(detail)

      return (
        <div className="relative flex h-full w-full flex-col px-[clamp(0.7rem,2.2vw,1.6rem)] py-[clamp(0.45rem,1.5vw,1.1rem)] text-center leading-tight">
          {detail.isTodaysBest && (
            <div className="absolute left-[clamp(0.45rem,1.4vw,0.9rem)] top-[clamp(0.3rem,0.9vw,0.65rem)] max-w-[52%] truncate text-[clamp(0.45rem,1vw,0.68rem)] font-semibold tracking-[0.16em]" style={{ color: mutedColor }}>
              Best next 4h:
            </div>
          )}

          {trend && (
            <div
              className="absolute right-[clamp(0.45rem,1.4vw,0.9rem)] top-[clamp(0.3rem,0.9vw,0.65rem)] text-[clamp(0.45rem,1vw,0.68rem)] font-semibold leading-none tracking-[0.16em]"
              style={{ color: mutedColor }}
              title={trend.label}
              aria-label={trend.label}
            >
              {trend.symbol}
            </div>
          )}

          <MirrorModuleHeader title={spotName} className="mx-auto max-w-[78%]" style={{ borderColor: textColor }} />

          <div className="grid min-h-0 flex-1 grid-cols-[1fr_auto_1fr] grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center pt-[clamp(0.45rem,1.1vw,0.75rem)] pb-[clamp(0.16rem,0.45vw,0.32rem)]">
            <div className="col-start-1 row-start-1 min-w-0 pr-[clamp(0.45rem,1.25vw,0.9rem)]">
              <div className="max-w-full truncate text-[clamp(0.66rem,1.55vw,1rem)] font-semibold tracking-[0.14em] uppercase">
                {mirrorSurfRatingWord(rating)}
              </div>
            </div>

            <div className="col-start-1 row-start-3 flex min-w-0 items-center justify-center self-center pr-[clamp(0.45rem,1.25vw,0.9rem)]">
              <DiceRating rating={rating} isExperienceBased={isSurfExperienceBased(detail)} muted={mutedColor} paperColor={frameBackground} />
            </div>

            <div className="col-start-1 row-start-5 min-w-0 pr-[clamp(0.45rem,1.25vw,0.9rem)]">
              <div className="max-w-full truncate text-[clamp(0.58rem,1.25vw,0.8rem)] tracking-[0.12em]">
                {waveRange}
              </div>
            </div>

            <div className="col-start-2 row-span-5 row-start-1 mx-[clamp(0.35rem,1vw,0.8rem)] h-full w-px" style={{ backgroundColor: borderColor }} />

            <div className="col-start-3 row-start-1 min-w-0 pl-[clamp(0.45rem,1.25vw,0.9rem)] text-[clamp(0.66rem,1.55vw,1rem)] font-semibold tracking-[0.14em] uppercase">
              Details:
            </div>

            <div className="col-start-3 row-start-3 grid min-w-0 grid-cols-2 items-center gap-x-[clamp(0.35rem,1vw,0.8rem)] pl-[clamp(0.45rem,1.25vw,0.9rem)]">
              <div className="flex min-w-0 justify-center text-[clamp(1rem,2.4vw,1.55rem)] leading-none" style={mirrorDirectionToStyle(detail.swellDirectionDeg)}>↑</div>
              <div className="flex min-w-0 justify-center text-[clamp(1rem,2.4vw,1.55rem)] leading-none" style={mirrorDirectionToStyle(detail.windDirectionDeg)}>↑</div>
            </div>

            <div className="col-start-3 row-start-4 grid min-w-0 grid-cols-2 items-center gap-x-[clamp(0.35rem,1vw,0.8rem)] self-center pl-[clamp(0.45rem,1.25vw,0.9rem)]">
              <div className="flex min-w-0 justify-center" title="Wave period">
                <MirrorSurfWaveIcon periodSeconds={detail.swellPeriodS} />
              </div>
              <div className="flex min-w-0 justify-center" title="Wind strength">
                <MirrorSurfWindIcon />
              </div>
            </div>

            <div className="col-start-3 row-start-5 grid min-w-0 grid-cols-2 items-center gap-x-[clamp(0.35rem,1vw,0.8rem)] pl-[clamp(0.45rem,1.25vw,0.9rem)] text-[clamp(0.58rem,1.25vw,0.8rem)] tracking-[0.12em]">
              <div className="truncate">{formatMirrorMetric(detail.swellPeriodS, 's')}</div>
              <div className="truncate">{formatMirrorMetric(detail.windSpeedMs, 'm/s')}</div>
            </div>
          </div>
        </div>
      )
    }

    const secondarySize = size === 'large' ? 'text-[clamp(0.85rem,2vw,1.4rem)]' : 'text-[clamp(0.65rem,1.6vw,1rem)]'

    return (
      <div className="max-w-full px-3 text-center leading-tight">
        <MirrorModuleHeader title={detail.primary} />
        {detail.secondary && (
          <div className={`${secondarySize} mt-2 tracking-[0.18em] uppercase truncate`} style={{ color: mutedColor }}>
            {detail.secondary}
          </div>
        )}
        {detail.tertiary && (
          <div className="mt-1 text-[clamp(0.6rem,1.3vw,0.9rem)] tracking-[0.12em] truncate" style={{ color: mutedColor }}>
            {detail.tertiary}
          </div>
        )}
      </div>
    )
  }

  return (
    <main
      className="fixed inset-0 z-[100] overflow-hidden"
      style={mirrorStyle}
    >
      <div className="relative w-screen h-screen overflow-hidden" style={{ background: frameBackground }}>
        <div
          className="pointer-events-none absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.65rem,calc(env(safe-area-inset-top)+0.15rem))] z-10 inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
          aria-label={
            batteryPercent !== null
              ? `${batteryLabel} ${batteryPercent}%${isCharging ? ' charging' : ''}`
              : `${batteryLabel} unavailable`
          }
          style={{ color: mutedColor }}
        >
          <span className="text-[clamp(0.6rem,1.45vw,0.78rem)] font-medium leading-none tracking-[0.06em] opacity-80">
            {batteryPercent !== null ? `${batteryPercent}%` : '--%'}
          </span>
          <BatteryIcon percent={batteryPercent ?? 0} className="h-[clamp(0.65rem,1.55vw,0.85rem)] w-[clamp(1.05rem,2.55vw,1.35rem)] opacity-75" />
          {isCharging && <ChargingBoltIcon className="h-[clamp(0.7rem,1.65vw,0.9rem)] w-[clamp(0.5rem,1.15vw,0.65rem)] opacity-75" />}
        </div>

        {snapshot?.defaultPreset ? (
          <CustomLayoutPreview cells={defaultPresetLayout('', '').cells} assignments={snapshot.cells}
            renderCellLabel={(assignment, cell) => renderMirrorCell(assignment as ModuleKey | null, cell.slot,
              cell.rowSpan === 1 ? 'small' : cell.rowSpan === 3 ? 'large' : 'medium')} />
        ) : snapshot ? (
          <FrameLayoutRenderer
            layoutKey={snapshot.layoutKey}
            cells={snapshot.cells}
            language={language}
            renderCellContent={renderMirrorCell}
            frameClassName="pointer-events-none select-none"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm tracking-[0.35em] uppercase" style={{ color: mutedColor }}>
            {tx(language).loadingFrame}
          </div>
        )}
      </div>
    </main>
  )
}

function ReminderFrameSourceSettings({ language, period, cells, availableSources, sourcesReady, sourcesFailed, onChange }: {
  language: AppLanguage
  period: DynamicPeriod | null
  cells: { slot: number; label: string; sources: ReminderCellSource[] | null }[]
  availableSources: ReminderCellSource[]
  sourcesReady: boolean
  sourcesFailed: boolean
  onChange: (slot: number, sources: ReminderCellSource[] | null) => void
}) {
  const isNo = language === 'no'
  const periodLabels = isNo ? { morning: 'Morgen', afternoon: 'Ettermiddag', evening: 'Kveld', night: 'Natt' } : { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' }
  const chipClass = (selected: boolean) => `min-h-9 rounded-xl border px-3 py-1.5 text-[11px] transition disabled:opacity-50 ${selected ? 'border-[#2aa3ff] text-[#2aa3ff] bg-[color:var(--panel-05)]' : 'border-[color:var(--bd-15)] text-[color:var(--fg-65)]'}`
  return (
    <section aria-label={isNo ? 'Visning på rammen' : 'On your frame'} className="mb-4 shrink-0 rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[color:var(--fg-90)]">{isNo ? 'Visning på rammen' : 'On your frame'}</h3>
        {period && <span className="text-xs text-[color:var(--fg-55)]">{periodLabels[period]}</span>}
      </div>
      <p className="mt-1 text-xs text-[color:var(--fg-60)]">{isNo ? 'Velg hvilke kilder hver celle skal vise.' : 'Choose which sources each cell displays.'}</p>
      {cells.map((cell, index) => {
        const options = REMINDER_CELL_SOURCES.filter(source => availableSources.includes(source) || cell.sources?.includes(source))
        const label = `${isNo ? 'Celle' : 'Cell'} ${index + 1}`
        const selectedSources = cell.sources ?? availableSources
        return (
          <div key={cell.slot} className="mt-3 border-t border-[color:var(--bd-10)] pt-3" role="group" aria-label={`${label} · ${cell.label}`}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">{label}</span>
              <span className="text-xs text-[color:var(--fg-55)]">{cell.label}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" aria-pressed={cell.sources === null} className={chipClass(cell.sources === null)} onClick={() => onChange(cell.slot, null)} disabled={!sourcesReady}>
                {isNo ? 'Alle kilder' : 'All sources'}
              </button>
              {options.map(source => {
                const selected = selectedSources.includes(source)
                return <button key={source} type="button" aria-pressed={selected} disabled={!sourcesReady || (!selected && !availableSources.includes(source))} className={chipClass(selected)} onClick={() => {
                  const next = new Set(selectedSources)
                  if (next.has(source)) next.delete(source)
                  else next.add(source)
                  const selection = REMINDER_CELL_SOURCES.filter(item => next.has(item))
                  // Selecting every currently connected source restores automatic
                  // All sources, including providers connected later.
                  onChange(cell.slot, selection.length === availableSources.length && availableSources.every(item => next.has(item)) ? null : selection)
                }}>{reminderSourceFilterLabel(language, source)}{!availableSources.includes(source) ? ' · ' + (isNo ? 'Frakoblet' : 'Disconnected') : ''}</button>
              })}
            </div>
          </div>
        )
      })}
      {!sourcesReady && <p role="status" className="mt-2 text-xs text-[color:var(--fg-50)]">{sourcesFailed ? (isNo ? 'Kunne ikke hente kilder. Åpne fanen på nytt for å prøve igjen.' : 'Could not load sources. Reopen the tab to retry.') : (isNo ? 'Henter tilgjengelige kilder…' : 'Checking available sources…')}</p>}
      <p className="mt-3 text-xs text-[color:var(--fg-50)]">{isNo ? 'Oppdater rammen i Frame-fanen for å ta i bruk endringene.' : 'Apply changes with Update in the Frame tab.'}</p>
    </section>
  )
}

function PickerModal({
  onClose,
  onPick,
  onClear,
  language,
}: {
  onClose: () => void
  onPick: (m: ModuleKey) => void
  onClear: () => void
  language: AppLanguage
}) {
  const [moreOpen, setMoreOpen] = useState(false)
  const t = tx(language)
  const groups = additionalModuleGroups(language, (moduleKey) => moduleLabel(language, moduleKey), SHOW_AI_FOLLOW_UI)
  const moreCount = groups.reduce((sum, group) => sum + group.modules.length, 0)
  const isNo = language === 'no'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.selectWidget}
        className="flex max-h-[calc(100dvh-12px)] w-full max-w-[420px] flex-col rounded-t-3xl border-t border-[color:var(--bd-10)] bg-[color:var(--sheet-bg)] px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex shrink-0 items-center justify-between">
          <div className="text-sm tracking-widest text-[color:var(--fg-70)]">{t.selectWidget}</div>
          <button type="button" onClick={onClose} aria-label={isNo ? 'Lukk modulvelger' : 'Close module picker'} className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-[color:var(--fg-60)] transition hover:text-[color:var(--fg)]">
            ✕
          </button>
        </div>

        <div className="mt-4 min-h-0 overflow-y-auto overscroll-contain">
          <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.2em] text-[color:var(--fg-50)]">
            {isNo ? 'Anbefalt' : 'Recommended'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {recommendedModuleKeys.map((moduleKey) => (
              <button
                key={moduleKey}
                type="button"
                onClick={() => onPick(moduleKey)}
                className="min-h-11 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-2 py-3 text-sm tracking-widest text-[color:var(--fg-80)] transition hover:border-[color:var(--bd-30)] hover:text-[color:var(--fg)]"
              >
                {moduleLabel(language, moduleKey)}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls="picker-more-modules"
            onClick={() => setMoreOpen((open) => !open)}
            className="mt-5 flex min-h-11 w-full items-center justify-between rounded-xl border border-[color:var(--bd-10)] px-3.5 text-left text-xs font-medium tracking-[0.12em] text-[color:var(--fg-75)] transition hover:border-[color:var(--bd-30)]"
          >
            <span>{isNo ? 'FLERE MODULER' : 'MORE MODULES'}</span>
            <span className="flex items-center gap-2.5 text-[color:var(--fg-55)]">
              <span className="text-[11px] tabular-nums">{moreCount}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`}>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>

          {moreOpen && (
            <div id="picker-more-modules" className="mt-3 max-h-[min(36dvh,260px)] overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
              {groups.map((group) => (
                <section key={group.key} className="mb-4 last:mb-0" aria-label={group.label}>
                  <h3 className="mb-2 text-[10px] font-medium uppercase tracking-[0.17em] text-[color:var(--fg-50)]">{group.label}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {group.modules.map((moduleKey) => (
                      <button
                        key={moduleKey}
                        type="button"
                        onClick={() => onPick(moduleKey)}
                        className="min-h-11 rounded-xl border border-[color:var(--bd-10)] bg-[color:var(--panel-03)] px-2 py-2 text-xs tracking-[0.12em] text-[color:var(--fg-75)] transition hover:border-[color:var(--bd-30)] hover:text-[color:var(--fg)]"
                      >
                        {moduleLabel(language, moduleKey)}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex shrink-0 justify-center border-t border-[color:var(--bd-10)] pt-3">
          <button
            type="button"
            onClick={onClear}
            className="px-3 py-2 text-[11px] tracking-[0.24em] text-red-500/70 transition hover:text-red-500"
          >
            {t.clearCell}
          </button>
        </div>
      </div>
    </div>
  )
}

function AppThemePickerModal({
  language,
  current,
  onClose,
  onPick,
}: {
  language: AppLanguage
  current: AppTheme
  onClose: () => void
  onPick: (theme: AppTheme) => void
}) {
  const t = tx(language)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{t.appThemeRow.toUpperCase()}</div>
          <button type="button" onClick={onClose} aria-label={language === 'no' ? 'Lukk' : 'Close'} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3" role="group" aria-label={t.appThemeRow}>
          {(['dark', 'light'] as const).map((theme) => (
            <button
              key={theme}
              type="button"
              aria-pressed={current === theme}
              onClick={() => onPick(theme)}
              className={`h-12 rounded-2xl border tracking-widest ${
                current === theme ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-15)] text-[color:var(--fg-80)]'
              }`}
            >
              {theme === 'dark' ? t.dark : t.light}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function LanguagePickerModal({
  current,
  onClose,
  onPick,
}: {
  current: AppLanguage
  onClose: () => void
  onPick: (t: AppLanguage) => void
}) {
  const t = tx(current)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{t.languageTitle}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={() => onPick('en')}
            className={`h-12 rounded-2xl border tracking-widest ${
              current === 'en' ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-15)] text-[color:var(--fg-80)]'
            }`}
          >
            {current === 'no' ? 'Engelsk' : 'English'}
          </button>

          <button
            onClick={() => onPick('no')}
            className={`h-12 rounded-2xl border tracking-widest ${
              current === 'no' ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-15)] text-[color:var(--fg-80)]'
            }`}
          >
            {current === 'no' ? 'Norsk' : 'Norwegian'}
          </button>
        </div>
      </div>
    </div>
  )
}

function SettingsTab({
  language,
  appTheme,
  onOpenAppTheme,
  powerSaver,
  powerSaverBusy,
  onPowerSaverChange,
  onOpenLanguage,
  frames,
  activeDeviceId,
  onSelectDevice,
  onFramesChanged,
  onLogout,
  onGo,
  initialSubpage,
  notificationState,
  onNotificationStateChange,
  showAssistant,
  proactiveAssistantTips,
  onAssistantPreferenceChange,
}: {
  language: AppLanguage
  appTheme: AppTheme
  onOpenAppTheme: () => void
  powerSaver: boolean
  powerSaverBusy: boolean
  onPowerSaverChange: (next: boolean) => Promise<void>
  onOpenLanguage: () => void
  frames: MemberRow[]
  activeDeviceId: string | null
  onSelectDevice: (id: string) => void
  onFramesChanged: (frames: MemberRow[]) => void
  onLogout: () => Promise<void>
  onGo: (path: string) => void
  initialSubpage?: 'subscription' | null
  notificationState: NotificationState
  onNotificationStateChange: (state: NotificationState) => void
  showAssistant: boolean
  proactiveAssistantTips: boolean
  onAssistantPreferenceChange: (values: { show?: boolean; tips?: boolean }) => void
}) {
  const from = '?from=settings'
  const t = tx(language)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [showTopFade, setShowTopFade] = useState(false)
  const [showBottomFade, setShowBottomFade] = useState(false)
  const [subpage, setSubpage] = useState<'subscription' | null>(initialSubpage ?? null)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function confirmLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await onLogout()
    } finally {
      setLoggingOut(false)
    }
  }

  function updateFadeState() {
    const el = scrollRef.current
    if (!el) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    const hasOverflow = el.scrollHeight > el.clientHeight + 1
    if (!hasOverflow) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    setShowTopFade(el.scrollTop > 2)
    setShowBottomFade(el.scrollTop + el.clientHeight < el.scrollHeight - 2)
  }

  useEffect(() => {
    setSubpage(initialSubpage ?? null)
  }, [initialSubpage])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    updateFadeState()

    const onScroll = () => updateFadeState()
    el.addEventListener('scroll', onScroll, { passive: true })

    const ro = new ResizeObserver(() => updateFadeState())
    ro.observe(el)

    const t1 = window.setTimeout(updateFadeState, 50)
    const t2 = window.setTimeout(updateFadeState, 180)

    return () => {
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [frames.length, activeDeviceId, appTheme, powerSaver, language])

  if (subpage === 'subscription') {
    return <SubscriptionSettingsPage language={language} onBack={() => setSubpage(null)} />
  }

  const languageValue = language === 'en' ? 'English' : 'Norsk'

  return (
    <>
      <style jsx>{`
        .settings-scroll {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .settings-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <div className="h-full flex flex-col min-h-0">
        <div className="relative flex-1 min-h-0">
          {showTopFade && (
            <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-6 bg-gradient-to-b from-[color:var(--app-bg)] to-transparent" />
          )}

          {showBottomFade && (
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-12 bg-gradient-to-t from-[color:var(--app-bg)] to-transparent" />
          )}

          <div ref={scrollRef} className="settings-scroll h-full overflow-y-auto pr-1 pb-4">
            <div className="mt-2 divide-y divide-[color:var(--bd-10)]">
              <SettingRow label={t.shop} value="" onClick={() => onGo('/shop')} />
              <SettingRow label={t.appThemeRow} value={appTheme === 'dark' ? t.dark : t.light} onClick={onOpenAppTheme} />
              <SettingRow label={t.languageRow} value={languageValue} onClick={onOpenLanguage} />
              {frames.filter(frame => frame.device_id === activeDeviceId && frame.role === 'owner').map(frame => (
                <WifiSetupRow key={frame.device_id} frame={frame} language={language} />
              ))}
              <SettingRow label={t.subscription} value="" onClick={() => setSubpage('subscription')} />
              <div className="py-3">
                <div className="flex min-h-12 items-center justify-between gap-4">
                  <div className="min-w-0 pr-3">
                    <div className="text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Strømsparing' : 'Power Save'}</div>
                    <div className="mt-0.5 text-xs text-[color:var(--fg-45)]">
                      {language === 'no' ? 'Lengre batteritid, mindre responsiv.' : 'Longer battery life, less responsive.'}
                    </div>
                  </div>
                  <SettingsToggle
                    label={language === 'no' ? 'Strømsparing' : 'Power Save'}
                    checked={powerSaver}
                    disabled={!activeDeviceId || powerSaverBusy}
                    onClick={() => void onPowerSaverChange(!powerSaver)}
                  />
                </div>
              </div>
              {SHOW_NOTIFICATIONS_UI && (
                <NotificationsSetting language={language} state={notificationState} onStateChange={onNotificationStateChange} />
              )}
              <div className="py-4">
                <div className="mb-3 text-xs tracking-[0.22em] text-[color:var(--fg-50)]">{language === 'no' ? 'ASSISTENT & TIPS' : 'ASSISTANT & TIPS'}</div>
                <AssistantPreferenceToggle label={language === 'no' ? 'Vis RE:MIND-assistent' : 'Show RE:MIND Assistant'} checked={showAssistant} onChange={(show) => onAssistantPreferenceChange({ show })} />
                <AssistantPreferenceToggle label={language === 'no' ? 'Tips og triks' : 'Tips & Tricks'} checked={proactiveAssistantTips} disabled={!showAssistant} onChange={(tips) => onAssistantPreferenceChange({ tips })} />
              </div>
              <SettingRow label={t.privacyPolicy} value="" onClick={() => onGo(`/privacy${from}`)} />
              <SettingRow label={t.termsAndConditions} value="" onClick={() => onGo(`/terms${from}`)} />
              <SettingRow label={t.contact} value="" onClick={() => onGo(`/contact${from}`)} />
            </div>

            <div className="mt-8">
              <MyFramesSection
                language={language}
                frames={frames}
                activeDeviceId={activeDeviceId}
                onSelectDevice={onSelectDevice}
                onFramesChanged={onFramesChanged}
              />
            </div>
          </div>
        </div>

        <div className="shrink-0 border-t border-[color:var(--bd-10)] pb-[6px] pt-1">
          <SettingRow label={t.logout} value="" onClick={() => setLogoutConfirmOpen(true)} variant="danger" />
        </div>
      </div>

      {logoutConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]" role="dialog" aria-modal="true" aria-labelledby="logout-confirm-title">
          <div className="w-full max-w-[420px] rounded-t-3xl border-t border-[color:var(--danger-bd)] bg-[color:var(--sheet-bg)] px-5 pb-8 pt-5">
            <div id="logout-confirm-title" className="text-sm tracking-widest text-[color:var(--danger)]">{t.logoutTitle}</div>
            <p className="mt-4 text-sm leading-6 text-[color:var(--fg-70)]">{t.logoutConfirm}</p>

            <button
              type="button"
              onClick={() => void confirmLogout()}
              disabled={loggingOut}
              className="mt-6 h-12 w-full rounded-2xl border border-[color:var(--danger-bd)] bg-[color:var(--danger-bg)] text-sm tracking-widest text-[color:var(--danger)] disabled:opacity-50"
            >
              {loggingOut ? t.loggingOut : t.logoutConfirmButton}
            </button>
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              disabled={loggingOut}
              className="mt-3 h-12 w-full rounded-2xl border border-[color:var(--bd-15)] text-sm tracking-widest text-[color:var(--fg-60)] disabled:opacity-40"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function AssistantPreferenceToggle({ label, checked, disabled = false, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return <div className="flex min-h-12 items-center justify-between gap-4">
    <span className={`text-sm ${disabled ? 'text-[color:var(--fg-30)]' : 'text-[color:var(--fg-80)]'}`}>{label}</span>
    <SettingsToggle label={label} checked={checked} disabled={disabled} onClick={() => onChange(!checked)} />
  </div>
}

function SettingsToggle({ label, checked, disabled = false, onClick }: { label: string; checked: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={onClick} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${checked ? 'bg-[color:var(--accent)]' : 'bg-[color:var(--bd-20)]'}`}>
    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-[left] ${checked ? 'left-6' : 'left-1'}`} />
  </button>
}



async function unregisterCurrentPushSubscription() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return
  const registration = await navigator.serviceWorker.getRegistration('/sw.js')
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription?.endpoint) return
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return
  const response = await fetch('/api/notifications/subscription', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  })
  if (!response.ok) throw new Error('push_subscription_unregister_failed')
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = window.atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)))
}

async function notificationAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  return token ? { authorization: `Bearer ${token}` } : {}
}

async function persistCurrentPushSubscription(subscription: PushSubscription) {
  const response = await fetch('/api/notifications/subscription', { method: 'POST', headers: { 'content-type': 'application/json', ...(await notificationAuthHeaders()) }, body: JSON.stringify(subscription) })
  if (!response.ok) throw new Error('push_subscription_save_failed')
}

async function registerGrantedCurrentDevice() {
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return false
  const keyRes = await fetch('/api/notifications/vapid-key')
  if (!keyRes.ok) throw new Error('vapid_key_request_failed')
  const { publicKey } = await keyRes.json()
  if (!publicKey) throw new Error('missing_vapid_public_key')
  const registration = await navigator.serviceWorker.register('/sw.js')
  const existing = await registration.pushManager.getSubscription()
  const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource })
  await persistCurrentPushSubscription(subscription)
  return true
}

async function loadNotificationState(): Promise<NotificationState> {
  const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
  const res = await fetch('/api/notifications/preference', { headers: await notificationAuthHeaders() }).catch(() => null)
  if (!res?.ok) return loadingNotificationState
  const pref = await res.json()
  const permission: NotificationPermissionState = supported ? Notification.permission : 'unsupported'
  if (pref.push_enabled !== true) return { status: 'account-disabled', permission }
  if (!supported || Notification.permission !== 'granted') return { status: 'device-disabled', permission }
  try {
    const ready = await registerGrantedCurrentDevice()
    return ready ? { status: 'device-enabled', permission } : { status: 'device-disabled', permission }
  } catch (error) {
    console.warn('[notifications:device-reregister-failed]', { message: errorMessage(error) })
    return loadingNotificationState
  }
}

function NotificationsSetting({ language, state, onStateChange }: { language: AppLanguage; state: NotificationState; onStateChange: (state: NotificationState) => void }) {
  const isNo = language === 'no'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const loading = state.status === 'loading'
  const enabled = state.status === 'device-disabled' || state.status === 'device-enabled'
  const deviceReady = state.status === 'device-enabled'
  const permission = state.permission ?? 'default'

  async function authHeaders(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    return token ? { authorization: `Bearer ${token}` } : {}
  }

  async function savePreference(push_enabled: boolean, permission_state: typeof permission, currentDeviceReady = deviceReady) {
    const response = await fetch('/api/notifications/preference', { method: 'PUT', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ push_enabled, permission_state }) })
    if (!response.ok) throw new Error('notification_preference_save_failed')
    onStateChange({ status: push_enabled ? (currentDeviceReady ? 'device-enabled' : 'device-disabled') : 'account-disabled', permission: permission_state })
  }

  async function enableNotifications() {
    if (busy) return
    setBusy(true)
    setMessage(null)
    try {
      const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
      if (!supported) {
        await savePreference(enabled, 'unsupported')
        setMessage(isNo ? 'Varsler støttes ikke på denne enheten.' : 'Notifications are not supported on this device.')
        return
      }
      if (Notification.permission === 'denied') {
        await savePreference(enabled, 'denied')
        setMessage(isNo ? 'Varsler er blokkert i nettleseren.' : 'Notifications are blocked in your browser.')
        return
      }
      const granted = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      if (granted !== 'granted') {
        await savePreference(enabled, granted === 'denied' ? 'denied' : 'default')
        setMessage(isNo ? 'Varsler ble ikke aktivert.' : 'Notifications were not enabled.')
        return
      }
      await registerGrantedCurrentDevice()
      await savePreference(true, 'granted', true)
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function disableNotifications() {
    setBusy(true)
    setMessage(null)
    try { await savePreference(false, permission) } catch (error) { setMessage(errorMessage(error)) } finally { setBusy(false) }
  }

  return (
    <div className="py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[color:var(--fg-70)]">{isNo ? 'Varsler' : 'Notifications'}</div>
          {loading ? <div className="mt-2 h-3 w-36 animate-pulse rounded bg-[color:var(--bd-10)]" aria-label={isNo ? 'Laster varslingsstatus' : 'Loading notification status'} /> : <div className="mt-1 text-xs text-[color:var(--fg-45)]">{enabled ? (deviceReady ? (isNo ? 'På for denne enheten' : 'Turned on for this device') : (isNo ? 'På for kontoen · aktiver denne enheten' : 'On for account · enable this device')) : (isNo ? 'Av' : 'Off')}</div>}
        </div>
        {loading ? <div className="h-7 w-12 animate-pulse rounded-full bg-[color:var(--bd-10)]" aria-hidden="true" /> : <SettingsToggle label={isNo ? 'Varsler' : 'Notifications'} checked={enabled} disabled={busy} onClick={enabled ? disableNotifications : enableNotifications} />}
      </div>
      {!loading && !enabled && permission !== 'denied' && permission !== 'unsupported' && (
        <div className="mt-3 border-t border-[color:var(--bd-10)] pt-3">
          <div className="font-medium text-[color:var(--fg)]">{isNo ? 'Ikke gå glipp av viktige oppdateringer' : 'Never miss an important update'}</div>
          <p className="mt-1 text-sm text-[color:var(--fg-60)]">{isNo ? 'Få et varsel når RE:MIND finner noe nytt for det du følger med på.' : 'Get a notification when RE:MIND finds something new for the things you follow.'}</p>
          <button type="button" disabled={busy} onClick={enableNotifications} className="mt-3 rounded-full bg-[color:var(--fg)] px-4 py-2 text-sm font-medium text-[color:var(--app-bg)]">{isNo ? 'Aktiver varsler' : 'Enable notifications'}</button>
        </div>
      )}
      {!loading && enabled && !deviceReady && permission !== 'denied' && permission !== 'unsupported' && (
        <div className="mt-3 border-t border-[color:var(--bd-10)] pt-3">
          <div className="font-medium text-[color:var(--fg)]">{isNo ? 'Aktiver denne enheten' : 'Enable this device'}</div>
          <p className="mt-1 text-sm text-[color:var(--fg-60)]">{isNo ? 'Varsler er på for kontoen, men denne enheten er ikke klar ennå.' : 'Notifications are on for your account, but this device is not ready yet.'}</p>
          <button type="button" disabled={busy} onClick={enableNotifications} className="mt-3 rounded-full bg-[color:var(--fg)] px-4 py-2 text-sm font-medium text-[color:var(--app-bg)]">{isNo ? 'Aktiver denne enheten' : 'Enable this device'}</button>
        </div>
      )}
      {message && <div className="mt-2 text-xs text-[color:var(--fg-50)]">{message}</div>}
    </div>
  )
}

function WifiSetupRow({ frame, language }: { frame: MemberRow; language: AppLanguage }) {
  const no = language === 'no'
  const [step, setStep] = useState<'closed' | 'confirm' | 'sending' | 'sent' | 'error'>('closed')
  const [major, minor, patch] = (frame.current_version ?? '').replace(/^v/, '').split('.').map(Number)
  const supported = major > 2 || (major === 2 && (minor > 7 || (minor === 7 && patch >= 6)))

  async function start() {
    setStep('sending')
    try {
      const { data } = await supabase.auth.getSession()
      if (!data.session?.access_token) throw new Error('missing session')
      const response = await fetch('/api/device/wifi-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token },
        body: JSON.stringify({ device_id: frame.device_id }),
      })
      setStep(response.status === 202 ? 'sent' : 'error')
    } catch {
      setStep('error')
    }
  }

  return (
    <div>
      <SettingRow label={no ? 'Bytt Wi-Fi' : 'Change Wi-Fi'} value={frame.display_name || frame.device_id}
        onClick={step === 'sending' ? undefined : () => setStep(step === 'closed' ? 'confirm' : 'closed')} />
      {step !== 'closed' && (
        <div className="space-y-3 pb-4 text-sm text-[color:var(--fg-70)]" role="status">
          {step === 'sent' ? (
            <p>{no
              ? 'Forespørsel sendt. La rammen stå tilkoblet strøm. Følg instruksjonene på skjermen innen 10 minutter etter at oppsettet åpner. Hvis ingenting skjer innen 3 minutter, prøv igjen.'
              : 'Request sent. Keep the frame plugged in. Follow the instructions on its screen within 10 minutes of setup opening. If nothing happens within 3 minutes, try again.'}</p>
          ) : (
            <>
              <p>{no
                ? 'Koble rammen til strøm. Bruk passordet på skjermen for å velge nytt nettverk. Du beholder paringen og innstillingene.'
                : 'Plug in the frame. Use the password on its screen to choose a new network. Pairing and settings are kept.'}</p>
              {!supported ? (
                <p>{no ? 'Krever versjon 2.7.6 eller nyere på rammen.' : 'Requires frame firmware 2.7.6 or later.'}</p>
              ) : (
                <button type="button" className="min-h-11 font-medium underline disabled:opacity-50"
                  disabled={step === 'sending'} onClick={() => void start()}>
                  {step === 'sending' ? (no ? 'Sender…' : 'Sending…') : (no ? 'Start Wi-Fi-oppsett' : 'Start Wi-Fi setup')}
                </button>
              )}
              {step === 'error' && <p>{no ? 'Kunne ikke bekrefte forespørselen. Sjekk rammen og prøv igjen.' : 'Could not confirm the request. Check the frame and try again.'}</p>}
            </>
          )}
          <p>{no
            ? 'Er rammen frakoblet? Koble til strøm. Hvis den ikke finner det lagrede nettverket, åpnes oppsettet automatisk.'
            : 'Frame offline? Connect power. Setup opens automatically if the frame cannot reconnect to its saved network.'}</p>
          <button type="button" className="min-h-11" disabled={step === 'sending'} onClick={() => setStep('closed')}>
            {no ? 'Lukk' : 'Close'}
          </button>
        </div>
      )}
    </div>
  )
}

function SettingRow({
  label,
  value,
  onClick,
  variant = 'normal',
}: {
  label: string
  value: string
  onClick?: () => void
  variant?: 'normal' | 'danger'
}) {
  const isDanger = variant === 'danger'
  return (
    <button
      data-settings-row
      onClick={onClick}
      className="flex w-full items-center justify-between bg-transparent py-[18px] text-left"
      disabled={!onClick}
    >
      <div className={isDanger ? 'text-[color:var(--danger)]' : 'text-[color:var(--fg-70)]'}>{label}</div>
      <div className={isDanger ? 'text-[color:var(--danger)] opacity-70' : 'text-[color:var(--fg-50)]'}>{value}</div>
    </button>
  )
}

function PairFrameForm({
  language,
  frames,
  onPairingComplete,
  compact = false,
}: {
  language: AppLanguage
  frames: MemberRow[]
  onPairingComplete: (frames: MemberRow[], preferredDeviceId?: string | null, isFreshFrame?: boolean) => void | Promise<void>
  compact?: boolean
}) {
  const [code, setCode] = useState('')
  const [pairing, setPairing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [messageKind, setMessageKind] = useState<'ok' | 'error'>('ok')
  const t = tx(language)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pairing) return

    const cleaned = code.trim().toUpperCase()
    if (!cleaned) return

    try {
      setPairing(true)
      setMessage(null)

      const result = await claimPairCodeAndLoadFrames(cleaned, frames)
      if (result.frames.length === 0) throw new Error(t.invalidPairCode)

      await onPairingComplete(result.frames, result.newlyAddedDeviceId, result.isFreshFrame)
      setCode('')
      setMessageKind('ok')
      setMessage(t.frameAdded)
    } catch (e: unknown) {
      setMessageKind('error')
      const message = errorMessage(e)
      setMessage(message === 'INVALID_PAIR_CODE' ? t.invalidPairCode : message)
    } finally {
      setPairing(false)
    }
  }

  return (
    <form onSubmit={submit} className={compact ? 'space-y-3' : 'w-full space-y-4'}>
      <label className="block text-left">
        <span className="block mb-2 text-xs uppercase tracking-[0.24em] text-[color:var(--fg-50)]">
          {language === 'no' ? 'Paringskode' : 'Pair code'}
        </span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          autoCapitalize="characters"
          autoComplete="one-time-code"
          inputMode="text"
          maxLength={12}
          placeholder="K7D4"
          className="w-full h-14 rounded-2xl border border-[color:var(--bd-20)] bg-[color:var(--panel-05)] px-4 text-center text-xl tracking-[0.32em] text-[color:var(--fg)] outline-none focus:border-[#2aa3ff]"
          disabled={pairing}
        />
      </label>

      <button
        type="submit"
        disabled={pairing || code.trim().length === 0}
        className="w-full h-14 rounded-2xl border border-[#2aa3ff] bg-[#2aa3ff] text-white tracking-[0.24em] text-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {pairing ? t.loading : (language === 'no' ? 'LEGG TIL FRAME' : 'ADD FRAME')}
      </button>

      {message && (
        <div className={`text-sm ${messageKind === 'ok' ? 'text-[#2aa3ff]' : 'text-[color:var(--danger)]'}`} role="status">
          {message}
        </div>
      )}
    </form>
  )
}


function FrameSetupFlow({
  language,
  activeDeviceId,
  onComplete,
}: {
  language: AppLanguage
  activeDeviceId: string
  onComplete: (selection: FrameSetupSelection) => Promise<void>
}) {
  // Resume the same weather/Connect page after OAuth redirects or a reload.
  // Older onboarding drafts enter the new streamlined flow safely.
  const savedDraft = typeof window === 'undefined' ? null : (() => {
    try { return JSON.parse(sessionStorage.getItem(`remind:onboarding:${activeDeviceId}`) || 'null') }
    catch { return null }
  })()
  const [step, setStep] = useState<'weather' | 'connect'>(() =>
    savedDraft?.step === 'connect' && hasChosenWeatherLocation(savedDraft?.modules?.weather?.[0]) ? 'connect' : 'weather',
  )
  const [modules, setModules] = useState<Record<string, unknown> & {
    weather?: WeatherLocationCfg[]
    integrations?: Record<string, Record<string, unknown>>
  }>({
    ...(savedDraft?.modules || {}),
    integration_selection_explicit: true,
    integrations: { ...(savedDraft?.modules?.integrations || {}) },
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // OAuth/provider discovery must finish before the first frame configuration is committed.
  const [connectionsChecking, setConnectionsChecking] = useState(true)
  const isNo = language === 'no'
  const weatherLocationChosen = hasChosenWeatherLocation(modules.weather?.[0])
  const connectedAppCount = Object.values(modules.integrations || {})
    .filter((config) => config && typeof config === 'object' && (config as Record<string, unknown>).enabled === true).length

  useEffect(() => {
    sessionStorage.setItem(`remind:onboarding:${activeDeviceId}`, JSON.stringify({ step, modules }))
  }, [activeDeviceId, step, modules])

  function selectIntegration(key: ConnectAppKey, config: Record<string, unknown> = { enabled: true }) {
    setModules((value) => ({
      ...value,
      integration_selection_explicit: true,
      integrations: { ...(value.integrations || {}), [key]: config },
    }))
  }

  async function finish() {
    if (saving || connectionsChecking) return
    try {
      setSaving(true)
      setError(null)
      await onComplete({ modules })
    } catch (reason) {
      console.error('Initial frame setup failed', reason)
      setError(errorMessage(reason, isNo ? 'Kunne ikke fullføre oppsettet. Prøv igjen.' : 'Could not finish setup. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const shell = (children: React.ReactNode) => (
    <div className="absolute inset-0 z-40 flex items-center justify-center px-3 text-[color:var(--fg)]" style={{ background: 'radial-gradient(circle at top, rgba(42,163,255,0.12), transparent 34%), var(--app-bg)' }}>
      <div className="flex max-h-[94vh] w-full max-w-[390px] flex-col overflow-hidden rounded-[32px] border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] shadow-[0_28px_90px_rgba(0,0,0,0.22)]">
        <div className="border-b border-[color:var(--bd-10)] px-5 py-4">
          <div className="flex items-center justify-between">
            <button type="button" disabled={step === 'weather' || saving} onClick={() => { setError(null); setStep('weather') }} className="text-xs uppercase tracking-widest disabled:opacity-30">← {isNo ? 'Tilbake' : 'Back'}</button>
            <span className="text-xs text-[color:var(--fg-50)]">{step === 'weather' ? 1 : 2} / 2</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[color:var(--bd-10)]">
            <div className="h-full rounded-full bg-[#2aa3ff]" style={{ width: step === 'weather' ? '50%' : '100%' }} />
          </div>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  )

  if (step === 'weather') return shell(<>
    <div className="text-xs uppercase tracking-[0.24em] text-[#2aa3ff]">RE:MIND</div>
    <h1 className="mt-3 text-2xl font-medium">{isNo ? 'Vær' : 'Weather'}</h1>
    <div className="mt-6">
      <div className="mb-3 text-sm text-[color:var(--fg-65)]">{isNo ? 'Velg stedet der rammen skal stå.' : 'Choose the location where your frame will be used.'}</div>
      <WeatherLocationRow
        language={language}
        id={1}
        title={isNo ? 'Sted' : 'Location'}
        label={modules.weather?.[0]?.label || (isNo ? 'Velg sted' : 'Select location')}
        cfg={modules.weather?.[0] || null}
        showDetails={false}
        onPicked={(picked) => {
          setError(null)
          setModules((value) => ({ ...value, weather: [{ id: 1, ...picked, units: 'metric', refresh: 1800000, hiLo: true, cond: true }] }))
        }}
      />
      {!weatherLocationChosen && <p className="mt-3 text-xs leading-5 text-[color:var(--fg-60)]">{isNo ? 'Velg et sted for å få riktig værmelding. Dette kan endres senere.' : 'Choose a location for an accurate forecast. You can change it later.'}</p>}
    </div>
    {error && <p role="alert" className="mt-4 text-sm text-[color:var(--danger)]">{error}</p>}
    <button onClick={() => { if (weatherLocationChosen) { setError(null); setStep('connect') } }} disabled={saving || !weatherLocationChosen} className="mt-6 h-12 w-full rounded-2xl bg-[#2aa3ff] text-sm uppercase tracking-[0.2em] text-white disabled:opacity-50">{isNo ? 'Neste' : 'Next'}</button>
  </>)

  return shell(<>
    <div className="text-xs uppercase tracking-[0.24em] text-[#2aa3ff]">RE:MIND</div>
    <div className="mt-3 flex items-center gap-2">
      <h1 className="text-2xl font-medium">{isNo ? 'Koble til apper' : 'Connect Apps'}</h1>
      <span className="rounded-full border border-[color:var(--bd-20)] px-2 py-1 text-[10px] text-[color:var(--fg-60)]">{isNo ? 'Valgfritt' : 'Optional'}</span>
    </div>
    <p className="mt-2 text-sm leading-5 text-[color:var(--fg-65)]">
      {isNo ? 'Koble til tjenestene du bruker, så dukker informasjonen deres opp automatisk i RE:MIND. Du kan gjøre dette senere også.' : 'Connect services you use to bring their information into RE:MIND automatically. You can always do this later.'}
    </p>
    <div className="mt-4 h-[min(430px,43vh)] min-h-[180px]">
      <ConnectAppsScreen language={language} modulesJson={modules} activeDeviceId={activeDeviceId} onBack={() => undefined} startup onIntegrationChanged={selectIntegration} onOnboardingConnectionCheckChange={setConnectionsChecking} />
    </div>
    <p className="mt-3 text-xs text-[color:var(--fg-60)]">
      {connectedAppCount > 0 ? (isNo ? `${connectedAppCount} tjeneste${connectedAppCount === 1 ? '' : 'r'} valgt` : `${connectedAppCount} service${connectedAppCount === 1 ? '' : 's'} connected`) : (isNo ? 'Ingen tilkoblinger kreves for å komme i gang.' : 'No connections are required to get started.')}
    </p>
    {error && <p role="alert" className="mt-3 text-sm text-[color:var(--danger)]">{error}</p>}
    <button onClick={finish} disabled={saving || connectionsChecking} className="mt-4 h-12 w-full rounded-2xl bg-[#2aa3ff] text-sm uppercase tracking-[0.15em] text-white disabled:opacity-50">
      {saving ? (isNo ? 'Lagrer…' : 'Saving…') : connectionsChecking ? (isNo ? 'Sjekker tilkoblinger…' : 'Checking connections…') : connectedAppCount ? (isNo ? 'Fullfør oppsettet' : 'Finish setup') : (isNo ? 'Hopp over og fullfør' : 'Skip for now & finish')}
    </button>
    <p className="mt-3 text-center text-[11px] leading-4 text-[color:var(--fg-50)]">{isNo ? 'Du finner alltid tilkoblingene under Connect senere.' : 'You can manage your connections anytime from Connect.'}</p>
  </>)
}

function FirstFrameOnboarding({
  language,
  frames,
  onPairingComplete,
}: {
  language: AppLanguage
  frames: MemberRow[]
  onPairingComplete: (frames: MemberRow[], preferredDeviceId?: string | null, isFreshFrame?: boolean) => void | Promise<void>
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[color:var(--app-bg)] px-5 text-[color:var(--fg)]">
      <div className="w-full max-w-[360px] rounded-[28px] border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-6 py-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.18)] backdrop-blur">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-[color:var(--bd-15)] text-xl tracking-[-0.08em] text-[color:var(--fg-80)]">
          R
        </div>
        <h1 className="text-2xl font-medium tracking-[-0.03em] text-[color:var(--fg)]">{language === 'no' ? 'Legg til din første ramme' : 'Add your first frame'}</h1>
        <p className="mt-3 mb-2 text-sm leading-6 text-[color:var(--fg-60)]">
          {language === 'no' ? 'Koble RE:MIND-rammen din til kontoen for å komme i gang.' : 'Pair your RE:MIND frame to start using the app.'}
        </p>
        <p className="mb-6 text-xs leading-5 text-[color:var(--fg-50)]">
          {language === 'no'
            ? 'Slå på rammen og fullfør Wi-Fi-oppsettet. Skriv inn paringskoden som vises på rammen nedenfor.'
            : 'Turn on the frame and complete its Wi-Fi setup. Enter the pairing code shown on the frame below.'}
        </p>

        <PairFrameForm
          language={language}
          frames={frames}
          onPairingComplete={onPairingComplete}
        />
      </div>
    </div>
  )
}

function MyFramesSection({
  language,
  frames,
  activeDeviceId,
  onSelectDevice,
  onFramesChanged,
}: {
  language: AppLanguage
  frames: MemberRow[]
  activeDeviceId: string | null
  onSelectDevice: (id: string) => void
  onFramesChanged: (frames: MemberRow[]) => void
}) {
  const [loading, setLoading] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareLoading, setShareLoading] = useState(false)
  const [shareCode, setShareCode] = useState('')
  const [shareError, setShareError] = useState<string | null>(null)
  const [copyDone, setCopyDone] = useState(false)
  const [editingFrames, setEditingFrames] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<MemberRow | null>(null)
  const [deletingDeviceId, setDeletingDeviceId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [renameTargetId, setRenameTargetId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)

  const t = tx(language)
  const batteryLabel = language === 'no' ? 'Batteri' : 'Battery'

  async function reload() {
    setLoading(true)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const session = sessionData.session

      if (!session) {
        onFramesChanged([])
        return
      }

      onFramesChanged(await fetchCurrentUserFrames(session.user.id))
    } finally {
      setLoading(false)
    }
  }

  async function addFrame() {
    const existingDeviceIds = new Set(frames.map((f) => f.device_id))

    const code = prompt(t.addFramePrompt)
    if (!code) return

    try {
      const result = await claimPairCodeAndLoadFrames(code, frames)
      onFramesChanged(result.frames)

      const newlyAddedFrame = result.newlyAddedDeviceId
        ? result.frames.find((f) => f.device_id === result.newlyAddedDeviceId)
        : result.frames.find((f) => !existingDeviceIds.has(f.device_id))
      if (newlyAddedFrame) {
        onSelectDevice(newlyAddedFrame.device_id)
      }

      alert(t.frameAdded)
    } catch (e: unknown) {
      const message = errorMessage(e)
      alert(message === 'INVALID_PAIR_CODE' ? t.invalidPairCode : message)
    }
  }

  async function deleteFrame(frame: MemberRow) {
    if (deletingDeviceId) return

    try {
      setDeletingDeviceId(frame.device_id)
      setDeleteError(null)

      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('missing_auth_token')

      const resp = await fetch('/api/frame/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ device_id: frame.device_id }),
      })
      const payload = await resp.json().catch(() => null)
      if (!resp.ok || payload?.ok !== true) throw new Error(payload?.error || 'delete_failed')
      const mqttRevocationFailed = Array.isArray(payload?.warnings) &&
        payload.warnings.some((warning: unknown) =>
          Boolean(warning && typeof warning === 'object' &&
            (warning as { step?: unknown }).step === 'revoke_ably_mqtt'))

      const nextFrames = frames.filter((item) => item.device_id !== frame.device_id)
      onFramesChanged(nextFrames)
      if (activeDeviceId === frame.device_id && nextFrames.length > 0) onSelectDevice(nextFrames[0].device_id)
      if (nextFrames.length === 0) setEditingFrames(false)
      setDeleteTarget(null)
      if (mqttRevocationFailed) {
        alert(language === 'no'
          ? 'Rammen er fjernet, men MQTT-tilgangen kunne ikke trekkes tilbake hos Ably. En eksisterende tilkobling kan vare opptil én time. Kontakt support ved mistanke om uautorisert tilgang.'
          : 'Frame removed, but MQTT access could not be revoked at Ably. An existing connection may remain active for up to one hour. Contact support if unauthorized access is suspected.')
      }
    } catch (e: unknown) {
      setDeleteError(errorMessage(e))
    } finally {
      setDeletingDeviceId(null)
    }
  }

  function beginRename(frame: MemberRow) {
    if (frame.role?.toLowerCase() !== 'owner') return
    setRenameTargetId(frame.device_id)
    setRenameDraft(frame.display_name || '')
    setRenameError(null)
  }

  function cancelRename() {
    setRenameTargetId(null)
    setRenameDraft('')
    setRenameError(null)
  }

  async function saveName(frame: MemberRow) {
    if (frame.role?.toLowerCase() !== 'owner' || renaming) return
    const normalized = normalizeFrameName(renameDraft)
    if (!normalized.ok) {
      setRenameError(normalized.error === 'empty_frame_name' ? t.emptyFrameName : t.frameNameTooLong)
      return
    }

    setRenaming(true)
    setRenameError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('missing_auth_token')
      const response = await fetch('/api/frame/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ device_id: frame.device_id, display_name: normalized.name }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || payload?.ok !== true) throw new Error(payload?.error || 'rename_failed')

      // Optimistic local replacement makes the shared name visible immediately;
      // reload verifies and replaces it with the persisted record.
      onFramesChanged(frames.map((item) => item.device_id === frame.device_id ? { ...item, display_name: normalized.name } : item))
      cancelRename()
      await reload()
    } catch (error) {
      setRenameError(errorMessage(error))
    } finally {
      setRenaming(false)
    }
  }

  async function openShare() {
    if (!activeDeviceId) return

    try {
      setShareOpen(true)
      setShareLoading(true)
      setShareError(null)
      setShareCode('')
      setCopyDone(false)

      const { data, error } = await supabase.rpc('create_member_pair_code', {
        p_device_id: activeDeviceId,
      })

      if (error) throw error

      const code = String(data || '').trim().toUpperCase()
      if (!code) throw new Error(language === 'no' ? 'Kunne ikke lage kode' : 'Could not create code')

      setShareCode(code)
    } catch (e: any) {
      setShareError(String(e?.message || e))
    } finally {
      setShareLoading(false)
    }
  }

  async function copyCode() {
    if (!shareCode) return

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareCode)
      } else {
        const ta = document.createElement('textarea')
        ta.value = shareCode
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        ta.style.pointerEvents = 'none'
        document.body.appendChild(ta)
        ta.focus()
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }

      setCopyDone(true)
      window.setTimeout(() => setCopyDone(false), 1200)
    } catch (e) {
      setShareError(language === 'no' ? 'Klarte ikke kopiere koden' : 'Could not copy the code')
    }
  }

  async function nativeShare() {
    if (!shareCode) return

    const text =
      language === 'no'
        ? `Bruk denne koden for å legge til Frame i appen: ${shareCode}`
        : `Use this code to add the Frame in the app: ${shareCode}`

    try {
      if (navigator.share) {
        await navigator.share({
          title: language === 'no' ? 'Del Frame' : 'Share Frame',
          text,
        })
        return
      }

      await copyCode()
    } catch (e: any) {
      if (e?.name === 'AbortError') return
      await copyCode()
    }
  }

  return (
    <>
      <div className="rounded-[24px] border border-[color:var(--bd-15)] px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="whitespace-pre-line text-sm uppercase leading-6 tracking-[0.28em] text-[color:var(--fg-80)]">
            {t.myFrames.replace(' ', '\n')}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            <button
              onClick={() => {
                setEditingFrames((value) => !value)
                setDeleteError(null)
                cancelRename()
              }}
              disabled={frames.length === 0}
              className={`min-h-10 rounded-xl border px-3 text-[11px] uppercase tracking-[0.22em] transition ${
                frames.length > 0
                  ? editingFrames
                    ? 'border-[#2aa3ff] text-[#2aa3ff]'
                    : 'border-[color:var(--bd-20)] text-[color:var(--fg-70)] hover:border-[#2aa3ff] hover:text-[#2aa3ff]'
                  : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
              }`}
            >
              {editingFrames ? t.doneEditingFrames : t.editFrames}
            </button>

            <button
              onClick={addFrame}
              className="min-h-10 rounded-xl border border-[color:var(--bd-20)] px-3 text-[11px] uppercase tracking-[0.22em] text-[color:var(--fg-70)] transition hover:border-[#2aa3ff] hover:text-[#2aa3ff]"
            >
              <span className="block leading-4">{language === 'no' ? '+ LEGG TIL' : '+ ADD'}</span>
              <span className="block leading-4">FRAME</span>
            </button>

            <button
              onClick={openShare}
              disabled={!activeDeviceId}
              className={`min-h-10 rounded-xl border px-3 text-[11px] uppercase tracking-[0.22em] transition ${
                activeDeviceId
                  ? 'border-[color:var(--bd-20)] text-[color:var(--fg-70)] hover:border-[#2aa3ff] hover:text-[#2aa3ff]'
                  : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
              }`}
            >
              <span className="block leading-4">{language === 'no' ? '+ DEL' : '+ SHARE'}</span>
              <span className="block leading-4">FRAME</span>
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {loading && <div className="text-[color:var(--fg-50)] text-sm">{t.loading}</div>}
          {!loading && frames.length === 0 && <div className="text-[color:var(--fg-40)] text-sm">{t.noFramesYet}</div>}
          {deleteError && <div className="text-[color:var(--danger)] text-sm">{deleteError}</div>}

          {frames.map((f) => {
            const selected = f.device_id === activeDeviceId
            const isOwner = f.role?.toLowerCase() === 'owner'
            const isRenaming = renameTargetId === f.device_id
            const batteryPercent = normalizeBatteryPercent(f.battery_percent)
            const hasBattery = batteryPercent !== null
            const isCharging = f.is_usb_present === true || f.is_charging === true
            return (
              <div
                key={f.device_id}
                className={`w-full flex items-center justify-between gap-2 rounded-[20px] border px-4 py-3 text-left transition ${
                  selected ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-10)] text-[color:var(--fg-70)]'
                }`}
              >
                {!isRenaming && <button onClick={() => onSelectDevice(f.device_id)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-base font-medium tracking-[0.04em]">{f.display_name?.trim() || (language === 'no' ? 'Min Frame' : 'My Frame')}</div>
                  <div className="mt-1 truncate text-[10px] opacity-45 normal-case tracking-[0.08em]" title={f.device_id}>{f.device_id}</div>
                  {!!f.current_version && (
                    <div className="mt-1 text-xs opacity-60 normal-case tracking-[0.06em]">
                      {f.current_version}
                    </div>
                  )}
                </button>}

                {!editingFrames && <div
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs opacity-70 normal-case tracking-[0.06em]"
                  aria-label={hasBattery ? `${batteryLabel} ${batteryPercent}%${isCharging ? ' charging' : ''}` : `${batteryLabel} unavailable`}
                >
                  {isCharging && <ChargingBoltIcon />}
                  <BatteryIcon percent={batteryPercent ?? 0} />
                  <span>{hasBattery ? `${batteryPercent}%` : '--%'}</span>
                </div>}

                {!editingFrames && <div className="shrink-0 text-xs uppercase tracking-[0.06em] opacity-70">{(f.role || 'member').toUpperCase()}</div>}

                {editingFrames && !isRenaming && (
                  <div className="flex shrink-0 gap-2">
                  {isOwner && <button type="button" onClick={() => beginRename(f)} className="rounded-2xl border border-[color:var(--bd-20)] px-3 py-2 text-xs uppercase tracking-[0.12em]">
                    {t.renameFrame}
                  </button>}
                  <button
                    onClick={() => {
                      setDeleteTarget(f)
                      setDeleteError(null)
                    }}
                    disabled={deletingDeviceId === f.device_id}
                    className="shrink-0 rounded-2xl border border-[color:var(--danger-bd)] px-4 py-2 text-xs uppercase tracking-[0.2em] text-[color:var(--danger)] disabled:opacity-50"
                  >
                    {deletingDeviceId === f.device_id ? t.deleting : t.deleteFrame}
                  </button>
                  </div>
                )}
                {editingFrames && isRenaming && isOwner && <div className="min-w-0 flex-1" onClick={(event) => event.stopPropagation()}>
                  <label className="sr-only" htmlFor={`frame-name-${f.device_id}`}>{t.frameName}</label>
                  <input id={`frame-name-${f.device_id}`} autoFocus value={renameDraft} maxLength={MAX_FRAME_NAME_LENGTH} onChange={(event) => { setRenameDraft(event.target.value); setRenameError(null) }} onKeyDown={(event) => { if (event.key === 'Enter') void saveName(f); if (event.key === 'Escape') cancelRename() }} className="h-10 w-full rounded-xl border border-[color:var(--bd-20)] bg-transparent px-3 text-sm outline-none focus:border-[#2aa3ff]" />
                  {renameError && <p role="alert" className="mt-1 text-xs text-[color:var(--danger)]">{renameError}</p>}
                  <div className="mt-2 flex gap-2"><button type="button" disabled={renaming || !renameDraft.trim()} onClick={() => void saveName(f)} className="rounded-xl border border-[#2aa3ff] px-3 py-1.5 text-[10px] tracking-[0.12em] text-[#2aa3ff] disabled:opacity-40">{t.saveFrameName}</button><button type="button" disabled={renaming} onClick={cancelRename} className="px-3 py-1.5 text-[10px] tracking-[0.12em] opacity-70">{t.cancelFrameName}</button></div>
                </div>}
              </div>
            )
          })}
        </div>
      </div>

      {shareOpen && (
        <ShareFrameCodeSheet
          language={language}
          code={shareCode}
          loading={shareLoading}
          error={shareError}
          copied={copyDone}
          onClose={() => {
            setShareOpen(false)
            setShareCode('')
            setShareError(null)
            setCopyDone(false)
          }}
          onCopy={copyCode}
        />
      )}

      {deleteTarget && (
        <DeleteFrameConfirmSheet
          language={language}
          frame={deleteTarget}
          deleting={deletingDeviceId === deleteTarget.device_id}
          error={deleteError}
          onClose={() => {
            if (deletingDeviceId) return
            setDeleteTarget(null)
            setDeleteError(null)
          }}
          onConfirm={() => deleteFrame(deleteTarget)}
        />
      )}
    </>
  )
}

function DeleteFrameConfirmSheet({
  language,
  frame,
  deleting,
  error,
  onClose,
  onConfirm,
}: {
  language: AppLanguage
  frame: MemberRow
  deleting: boolean
  error: string | null
  onClose: () => void
  onConfirm: () => void
}) {
  const t = tx(language)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl border-t border-[color:var(--danger-bd)] bg-[color:var(--sheet-bg)] px-5 pb-8 pt-5">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--danger)]">{t.deleteFrameTitle}</div>
          <button onClick={onClose} disabled={deleting} className="text-[color:var(--fg-60)] text-xl disabled:opacity-40">
            ✕
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-4">
          <div className="text-xs uppercase tracking-[0.24em] text-[color:var(--fg-50)]">Frame</div>
          <div className="mt-2 break-all text-lg tracking-widest text-[color:var(--fg-95)]">{frame.device_id}</div>
        </div>

        <p className="mt-4 text-sm leading-6 text-[color:var(--fg-70)]">{t.deleteFrameConfirm}</p>
        {error && <div className="mt-4 rounded-2xl border border-[color:var(--danger-bd)] px-4 py-3 text-sm text-[color:var(--danger)]">{error}</div>}

        <button
          onClick={onConfirm}
          disabled={deleting}
          className="mt-6 h-12 w-full rounded-2xl border border-[color:var(--danger-bd)] bg-[color:var(--danger-bg)] text-sm tracking-widest text-[color:var(--danger)] disabled:opacity-50"
        >
          {deleting ? t.deleting : t.deleteFrameConfirmButton}
        </button>

        <button
          onClick={onClose}
          disabled={deleting}
          className="mt-3 h-12 w-full rounded-2xl border border-[color:var(--bd-15)] text-sm tracking-widest text-[color:var(--fg-60)] disabled:opacity-40"
        >
          {t.cancel}
        </button>
      </div>
    </div>
  )
}

function ShareFrameCodeSheet({
  language,
  code,
  loading,
  error,
  copied,
  onClose,
  onCopy,
}: {
  language: 'en' | 'no'
  code: string
  loading: boolean
  error: string | null
  copied: boolean
  onClose: () => void
  onCopy: () => void
}) {
  const isNo = language === 'no'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">
            {isNo ? 'DEL FRAME' : 'SHARE FRAME'}
          </div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        {/* Main explanation */}
        <div className="mt-4 text-[color:var(--fg-80)] text-sm leading-relaxed space-y-2">
          <p>
            {isNo
              ? 'Del denne koden for å gi tilgang til din Frame.'
              : 'Share this code to give access to your Frame.'}
          </p>

          <p className="text-[color:var(--fg-60)] text-xs">
            {isNo
              ? 'Den andre brukeren åpner appen, logger inn, trykker "Legg til Frame" og skriver inn koden.'
              : 'The other user opens the app, logs in, taps "+ Add Frame" and enters the code.'}
          </p>
        </div>

        {/* Code box */}
        <div className="mt-5 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-4 text-center">

        {loading ? (
            <div className="text-[color:var(--fg-50)] text-sm">
              {isNo ? 'Laster…' : 'Loading…'}
            </div>
          ) : error ? (
            <div className="text-[color:var(--danger)] text-sm">
              {error}
            </div>
          ) : (
            <div className="text-3xl tracking-widest font-semibold text-[color:var(--fg-95)]">
              {code || '----'}
            </div>
          )}
        </div>

        {/* Status */}
        <div className="mt-3 min-h-[18px] text-xs text-center">
          {copied ? (
            <span className="text-[#2aa3ff]">
              {isNo ? 'Kopiert!' : 'Copied!'}
            </span>
          ) : (
            <span> </span>
          )}
        </div>

        {/* Copy button */}
        <div className="mt-5">
          <button
            onClick={onCopy}
            disabled={loading || !!error}
            className={`w-full h-12 rounded-2xl border tracking-widest text-sm ${
              loading || error
                ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                : 'border-[#2aa3ff] text-[#2aa3ff]'
            }`}
          >
            {copied
              ? isNo
                ? 'KOPIERT'
                : 'COPIED'
              : isNo
                ? 'KOPIER'
                : 'COPY'}
          </button>
        </div>

        {/* Close button */}
        <div className="mt-3">
          <button
            onClick={onClose}
            className="w-full h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {isNo ? 'LUKK' : 'CLOSE'}
          </button>
        </div>
      </div>
    </div>
  )
}

function slotLabel(language: AppLanguage, layoutKey: LayoutKey, slot: number) {
  const map = UI[language].slotLabels as any
  return map[layoutKey]?.[slot] ?? `Slot ${slot}`
}

type FuelPenaltyCfg = {
  enabled?: boolean
  homeAddress?: string
  homeLat?: number
  homeLon?: number
  formatted?: string
}

type SurfCfg = {
  id: number
  spot?: string
  spotId?: string
  lat?: number
  lon?: number
  fuelPenalty?: FuelPenaltyCfg
}

type SurfForecastCfg = Omit<SurfCfg, 'id'>

type SurfSettingsCfg = {
  fuelPenalty?: boolean
  homeLat?: number
  homeLon?: number
  homeLabel?: string
}

type SurfExperienceRowData = {
  id: string
  spot_id: string
  spot: string
  logged_at: string
  rating_1_6: number | null
  wave_height_m?: number | null
  wave_period_s?: number | null
  wave_dir_from_deg?: number | null
  wind_speed_ms?: number | null
  wind_dir_from_deg?: number | null
}


type AppSurfForecastBucket = {
  label: string
  target_time_utc?: string | null
  time_utc?: string | null
  selected_hour_index?: number | null
  rating?: number | null
  ratingFromExperience?: boolean
  experienceDiceValue?: number | null
  wave_height_range_label?: string | null
  swell_height_m?: number | null
  swell_period_s?: number | null
  swell_direction_deg?: number | null
  wind_speed_ms?: number | null
  wind_direction_deg?: number | null
  debug?: Record<string, unknown> | null
}

type AppSurfForecastDay = {
  label: string
  date_local?: string | null
  date_label?: string | null
  buckets?: AppSurfForecastBucket[]
}

type SoccerCfg = {
  id: number
  teamId?: string
  teamName?: string
  competitionId?: string
  competitionName?: string
}

type StockChartRange = 'day' | 'week' | 'month' | 'year'

type StockCfg = {
  id: number
  symbol?: string
  name?: string
  assetType?: 'stock' | 'etf' | 'fund' | 'unknown'
  purchasePrice?: number
  currency?: string
  refresh?: number
  chartRange?: StockChartRange
}

type StockSearchResult = {
  symbol: string
  displayName: string
  exchange: string
  country: string
  assetType?: 'stock' | 'etf' | 'fund' | 'unknown'
}

function normalizeSoccerList(raw: any): SoccerCfg[] {
  const arr = Array.isArray(raw) ? raw : []

  return arr
    .filter((x) => x && typeof x === 'object')
    .map((x) => {
      const id = Number(x.id)
      const teamId = String(x.teamId ?? '').trim().slice(0, 80)
      const teamName = String(x.teamName ?? '').trim().slice(0, 80)
      const competitionId = String(x.competitionId ?? '').trim().slice(0, 40)
      const competitionName = String(x.competitionName ?? '').trim().slice(0, 80)

      const out: SoccerCfg = { id }

      if (teamId) out.teamId = teamId
      if (teamName) out.teamName = teamName
      if (competitionId) out.competitionId = competitionId
      if (competitionName) out.competitionName = competitionName

      return out
    })
    .filter((x) => Number.isFinite(x.id) && x.id >= 1 && x.id <= 255)
}

function normalizeStocksList(raw: any): StockCfg[] {
  const arr = Array.isArray(raw) ? raw : []
  const allowedChartRanges: StockChartRange[] = ['day', 'week', 'month', 'year']
  const allowedAssetTypes = new Set(['stock', 'etf', 'fund', 'unknown'])

  return arr
    .filter((x) => x && typeof x === 'object')
    .map((x) => {
      const id = Number(x.id)
      const symbol = String(x.symbol ?? '').trim().slice(0, 24)
      const name = String(x.name ?? '').trim().slice(0, 80)
      const refreshRaw = Number(x.refresh)
      const refresh = Number.isFinite(refreshRaw) && refreshRaw > 0 ? Math.round(refreshRaw) : 900000
      const chartRangeRaw = String(x.chartRange ?? '').trim().toLowerCase()
      const chartRange: StockChartRange = allowedChartRanges.includes(chartRangeRaw as StockChartRange)
        ? (chartRangeRaw as StockChartRange)
        : 'day'
      const assetTypeRaw = String(x.assetType ?? '').trim().toLowerCase()
      const assetType = allowedAssetTypes.has(assetTypeRaw) ? (assetTypeRaw as StockCfg['assetType']) : 'stock'
      const purchasePriceRaw = Number(x.purchasePrice)
      const purchasePrice = Number.isFinite(purchasePriceRaw) && purchasePriceRaw > 0 ? purchasePriceRaw : undefined
      const currencyRaw = String(x.currency ?? '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8)
      const currency = currencyRaw || 'USD'

      const out: StockCfg = { id, refresh, chartRange }

      if (symbol) out.symbol = symbol
      if (name) out.name = name
      if (assetType) out.assetType = assetType
      if (purchasePrice != null) out.purchasePrice = purchasePrice
      out.currency = currency

      return out
    })
    .filter((x) => Number.isFinite(x.id) && x.id >= 1 && x.id <= 255)
}

function isTodaysBestLabel(spot: string | null | undefined) {
  const s = String(spot ?? '').trim().toLowerCase()
  return s === "today's best" || s === 'todays best' || s === 'dagens beste'
}

function sanitizeFuelPenalty(x: any): FuelPenaltyCfg | undefined {
  if (!x || typeof x !== 'object') return undefined
  const enabled = !!x.enabled
  const homeAddress = String(x.homeAddress ?? '').trim().slice(0, 140)
  const formatted = String(x.formatted ?? '').trim().slice(0, 140)

  const homeLat = Number(x.homeLat)
  const homeLon = Number(x.homeLon)

  const out: FuelPenaltyCfg = { enabled }

  if (homeAddress) out.homeAddress = homeAddress
  if (formatted) out.formatted = formatted
  if (Number.isFinite(homeLat)) out.homeLat = homeLat
  if (Number.isFinite(homeLon)) out.homeLon = homeLon

  if (out.enabled) return out

  if (out.homeAddress || out.formatted || Number.isFinite(out.homeLat) || Number.isFinite(out.homeLon)) return out

  return { enabled: false }
}

function sanitizeSurfForecastCfg(value: unknown): SurfForecastCfg | null {
  if (!value || typeof value !== 'object') return null

  const x = value as Record<string, unknown>
  const spot = String(x.spot || '').trim().slice(0, 80)
  let spotId = String(x.spotId || '').trim().slice(0, 80)

  if (!spotId && spot) {
    const found = findSpotByLabel(spot)
    if (found?.spotId) spotId = found.spotId
  }

  const lat = Number.isFinite(Number(x.lat)) ? Number(x.lat) : undefined
  const lon = Number.isFinite(Number(x.lon)) ? Number(x.lon) : undefined
  const fuelPenalty = sanitizeFuelPenalty(x.fuelPenalty)

  if (!spot && !spotId && lat == null && lon == null) return null

  const out: SurfForecastCfg = {}
  if (spot) out.spot = spot
  if (spotId) out.spotId = spotId
  if (lat != null) out.lat = lat
  if (lon != null) out.lon = lon
  if (fuelPenalty) out.fuelPenalty = fuelPenalty

  return out
}

function deriveSurfSettingsFromModules(mods: Record<string, any>): SurfSettingsCfg {
  const surfList: SurfCfg[] = Array.isArray(mods?.surf) ? (mods.surf as SurfCfg[]) : []

  const best = surfList.find((x) => isTodaysBestLabel(String(x?.spot ?? ''))) || null
  const fp = best ? sanitizeFuelPenalty((best as any).fuelPenalty) : undefined

  const fuelPenalty = !!fp?.enabled
  const homeLat = Number(fp?.homeLat)
  const homeLon = Number(fp?.homeLon)
  const homeLabel = String(fp?.formatted || fp?.homeAddress || '').trim().slice(0, 140)

  return {
    fuelPenalty,
    homeLat: Number.isFinite(homeLat) ? homeLat : 0,
    homeLon: Number.isFinite(homeLon) ? homeLon : 0,
    homeLabel: homeLabel || '',
  }
}

function normalizeModulesForSave(mods: Record<string, any>) {
  const safe = mods && typeof mods === 'object' ? { ...mods } : {}
  const surfForecast = sanitizeSurfForecastCfg(safe.surf_forecast)

  if (surfForecast) safe.surf_forecast = surfForecast
  else delete safe.surf_forecast

  safe.surf_settings = deriveSurfSettingsFromModules(safe)

  return safe
}

type ReminderRepeatKey =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'weekdays'
  | '2weeks'
  | '4weeks'
  | 'monthly'
  | 'halfyear'
  | 'yearly'
  | '2years'
  | 'custom'

type ReminderTag = 'work' | 'personal' | 'sports' | 'chores' | 'event'
type ReminderSource = 'remind' | 'spond' | 'teams' | 'google-calendar' | 'calendar-link' | 'todoist' | 'microsoft-todo' | 'google-tasks' | 'waste' | 'local-events' | 'bonnetid' | 'familywall'
type ReminderSourceFilter = ReminderSource

type ReminderUiItem = {
  id: string
  title: string
  date: string
  time?: any
  endDate?: string | null
  endTime?: string | null
  tag: ReminderTag | null
  repeat: ReminderRepeatKey
  customRepeatDays?: number | null
  repeatWeekdays?: number[] | null
  source?: ReminderSource
  editable?: boolean
  sourceUrl?: string | null
  ticketLinks?: Array<{ source: string; url: string }>
  externalEventId?: string | null
  skippedOnFrame?: boolean
  eventGroupKey?: string | null
  venue?: string | null
  eventSource?: string | null
  sourceEventGroupKey?: string | null
  alternativeCount?: number
  starterKey?: string | null
}

type ReminderCompletionItem = {
  reminderId: string
  occurrenceDate: string
}

type ReminderListItem = ReminderUiItem & { displayDate: string }

type ReminderEditState = {
  reminder: ReminderUiItem
  occurrenceDate: string
} | null

const REMINDER_REPEAT_OPTIONS: Array<{ key: ReminderRepeatKey; label: string; labelNo: string }> = [
  { key: 'none', label: 'None', labelNo: 'Ingen' },
  { key: 'daily', label: 'Daily', labelNo: 'Daglig' },
  { key: 'weekly', label: 'Weekly', labelNo: 'Ukentlig' },
  { key: 'weekdays', label: 'Selected weekdays', labelNo: 'Valgte ukedager' },
  { key: '2weeks', label: 'Every 2 weeks', labelNo: 'Hver 2. uke' },
  { key: '4weeks', label: 'Every 4 weeks', labelNo: 'Hver 4. uke' },
  { key: 'monthly', label: 'Monthly', labelNo: 'Månedlig' },
  { key: 'halfyear', label: 'Half year', labelNo: 'Halvårlig' },
  { key: 'yearly', label: 'Yearly', labelNo: 'Årlig' },
  { key: '2years', label: 'Every 2 years', labelNo: 'Hvert 2. år' },
  { key: 'custom', label: 'Custom days', labelNo: 'Egendefinerte dager' },
]

const REMINDER_TAG_OPTIONS: Array<{ key: ReminderTag | null; label: string; labelNo: string }> = [
  { key: null, label: 'No tag', labelNo: 'Ingen tag' },
  { key: 'work', label: 'Work', labelNo: 'Jobb' },
  { key: 'personal', label: 'Personal', labelNo: 'Personlig' },
  { key: 'sports', label: 'Sports', labelNo: 'Sport' },
  { key: 'chores', label: 'Chores', labelNo: 'Gjøremål' },
  { key: 'event', label: 'Event', labelNo: 'Hendelse' },
]

function reminderRepeatOptionLabel(language: AppLanguage, key: ReminderRepeatKey) {
  const found = REMINDER_REPEAT_OPTIONS.find((x) => x.key === key)
  if (!found) return language === 'no' ? 'Ingen' : 'None'
  return language === 'no' ? found.labelNo : found.label
}

function reminderTagOptionLabel(language: AppLanguage, key: ReminderTag | null) {
  const found = REMINDER_TAG_OPTIONS.find((x) => x.key === key)
  if (!found) return language === 'no' ? 'Ingen tag' : 'No tag'
  return language === 'no' ? found.labelNo : found.label
}

function reminderSourceFilterLabel(language: AppLanguage, source: ReminderSourceFilter) {
  if (source === 'remind') return language === 'no' ? 'Påminnelser' : 'Reminders'
  return integrationReminderSourceLabel(language, source)
}

function isReminderRepeatKey(v: any): v is ReminderRepeatKey {
  return (
    v === 'none' ||
    v === 'daily' ||
    v === 'weekly' ||
    v === 'weekdays' ||
    v === '2weeks' ||
    v === '4weeks' ||
    v === 'monthly' ||
    v === 'halfyear' ||
    v === 'yearly' ||
    v === '2years' ||
    v === 'custom'
  )
}

function isReminderTag(v: any): v is ReminderTag {
  return v === 'work' || v === 'personal' || v === 'sports' || v === 'chores' || v === 'event'
}


function integrationProviderToReminderSource(provider: any): ReminderSource | null {
  const value = String(provider ?? '').trim().toLowerCase()
  if (value === 'edge-of-norway') return 'local-events'
  if (value === 'spond' || value === 'teams' || value === 'google-calendar' || value === 'calendar-link' || value === 'familywall' || value === 'todoist' || value === 'microsoft-todo' || value === 'google-tasks' || value === 'waste' || value === 'bonnetid') return value
  return null
}

function integrationItemDateTime(row: any) {
  const raw = row?.raw && typeof row.raw === 'object' ? row.raw : {}
  const rawDate = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.date) ? raw.date.slice(0, 10) : ''
  if (raw.all_day === true || raw.allDay === true) return { date: rawDate, time: null }
  // A Todoist floating due is a wall-clock time, not a timestamp to convert.
  // Keep its date/time exactly as Todoist displays it on the user's account.
  if ((row?.provider === 'todoist' || row?.provider === 'microsoft-todo' || row?.provider === 'google-tasks') && /^\d{2}:\d{2}$/.test(raw.floating_time || '') && rawDate) {
    return { date: rawDate, time: raw.floating_time as string }
  }
  const timestamp = String(row?.starts_at || row?.due_at || '').trim()
  if (timestamp) {
    const dt = new Date(timestamp)
    if (!Number.isNaN(dt.getTime())) return { date: toLocalYmd(dt), time: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}` }
  }
  return { date: rawDate, time: null }
}

function integrationReminderTitle(row: any, source: ReminderSource, language: AppLanguage) {
  const title = String(row?.title ?? '').trim()
  if (!title) return ''
  if (source === 'teams') return title
  if (source === 'spond') return title
  if (source === 'waste') return wasteCollectionDisplayTitle(row?.raw?.normalized_type || row?.raw?.waste_fraction, language, row?.raw?.original_provider_label) || title
  if (source === 'bonnetid' && row?.raw?.event_origin === 'irn_calendar') {
    const localized = language === 'no' ? row.raw?.title_no : row.raw?.title_en
    return typeof localized === 'string' && localized.trim() ? localized.trim() : title
  }
  return title
}

function integrationReminderTag(source?: ReminderSource): ReminderTag | null {
  if (source === 'teams') return 'work'
  if (source === 'google-calendar' || source === 'calendar-link' || source === 'familywall') return 'event'
  if (source === 'todoist' || source === 'microsoft-todo' || source === 'google-tasks') return 'personal'
  if (source === 'spond') return 'sports'
  if (source === 'waste') return 'chores'
  if (source === 'local-events') return 'event'
  if (source === 'bonnetid') return 'event'
  return null
}

function integrationReminderSourceLabel(language: AppLanguage, source?: ReminderSource) {
  if (source === 'teams') return 'Outlook'
  if (source === 'google-calendar') return 'Google Calendar'
  if (source === 'calendar-link') return language === 'no' ? 'Kalenderlenke' : 'Calendar Link'
  if (source === 'familywall') return 'FamilyWall'
  if (source === 'todoist') return 'Todoist'
  if (source === 'microsoft-todo') return 'Microsoft To Do'
  if (source === 'google-tasks') return 'Google Tasks'
  if (source === 'spond') return 'Spond'
  if (source === 'waste') return language === 'no' ? 'Renovasjon' : 'Waste'
  if (source === 'local-events') return 'Events'
  if (source === 'bonnetid') return 'IRN'
  return language === 'no' ? 'Påminnelse' : 'Reminder'
}

function normalizeReminderItems(raw: any): ReminderUiItem[] {
  const arr = Array.isArray(raw) ? raw : []

  return arr
    .filter((x) => x && typeof x === 'object')
    .map((x, idx) => {
      const id = String(x.id ?? `reminder-${idx + 1}`).trim() || `reminder-${idx + 1}`
      const title = String(x.title ?? '').trim().slice(0, 120)
      const date = String(x.date ?? '').trim()
      const time = normalizeReminderTime(x.time)
      const tag = isReminderTag(x.tag) ? x.tag : null
      const repeat = isReminderRepeatKey(x.repeat) ? x.repeat : 'none'
      const customRepeatDaysRaw = Number(x.customRepeatDays)
      const repeatWeekdays = normalizeRepeatWeekdays(x.repeatWeekdays)

      return {
        id,
        title,
        date,
        time,
        tag,
        repeat,
        customRepeatDays:
          Number.isFinite(customRepeatDaysRaw) && customRepeatDaysRaw > 0
            ? customRepeatDaysRaw
            : null,
        repeatWeekdays,
        source: 'remind' as const,
        editable: true,
      }
    })
    .filter((x) => x.title && x.date)
}

function toLocalYmd(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function parseYmdToLocalDate(ymd: string) {
  const [y, m, d] = String(ymd || '').split('-').map(Number)
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null
  return new Date(y, m - 1, d)
}
function normalizeReminderTime(value: any) {
  const raw = String(value ?? '').trim()
  if (!raw) return null

  const m = raw.match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null

  const hh = Number(m[1])
  const mm = Number(m[2])

  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null

  return `${pad2(hh)}:${pad2(mm)}`
}

function formatReminderTitleWithTime(item: { title: string; time?: string | null }) {
  const t = normalizeReminderTime(item.time)
  return t ? `${item.title} ${t}` : item.title
}

function formatReminderDateLabel(language: AppLanguage, ymd: string) {
  const dt = parseYmdToLocalDate(ymd)
  if (!dt) return ymd || '--'

  const now = new Date()
  const todayYmd = toLocalYmd(now)

  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  const tomorrowYmd = toLocalYmd(tomorrow)

  const valueYmd = toLocalYmd(dt)

  if (valueYmd === todayYmd) return language === 'no' ? 'I dag' : 'Today'
  if (valueYmd === tomorrowYmd) return language === 'no' ? 'I morgen' : 'Tomorrow'

  return formatAppNumericDate(ymd)
}

function reminderRepeatLabel(language: AppLanguage, key: ReminderRepeatKey, customRepeatDays?: number | null, repeatWeekdays?: number[] | null) {
  if (key === 'weekdays') {
    const days = normalizeRepeatWeekdays(repeatWeekdays)
    if (days) {
      const labelsNo = ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø']
      const labelsEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      const labels = language === 'no' ? labelsNo : labelsEn
      return days.map((day) => labels[day - 1]).join(', ')
    }
  }
  if (key === 'custom' && Number.isFinite(Number(customRepeatDays)) && Number(customRepeatDays) > 0) {
    const n = Number(customRepeatDays)
    return language === 'no'
      ? `Hver ${n}. dag`
      : `Every ${n} day${n === 1 ? '' : 's'}`
  }

  return reminderRepeatOptionLabel(language, key)
}

function formatReminderFullDateLabel(language: AppLanguage, ymd: string) {
  return formatAppDate(ymd, language, { weekday: true })
}

function formatReminderPickerDateLabel(language: AppLanguage, ymd: string) {
  return formatAppDate(ymd, language)
}

function addDaysLocal(d: Date, days: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + days)
  return x
}

function getWeekdayOccurrenceInMonth(d: Date) {
  const dayOfMonth = d.getDate()
  return Math.ceil(dayOfMonth / 7)
}

function isLastWeekdayOfMonth(d: Date) {
  const nextSameWeekday = addDaysLocal(d, 7)
  return nextSameWeekday.getMonth() !== d.getMonth()
}

function getNthWeekdayOfMonth(year: number, month: number, weekday: number, occurrence: number) {
  const first = new Date(year, month, 1)
  const firstWeekday = first.getDay()
  const offset = (weekday - firstWeekday + 7) % 7
  const day = 1 + offset + (occurrence - 1) * 7

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  if (day > daysInMonth) return null

  return new Date(year, month, day)
}

function getLastWeekdayOfMonth(year: number, month: number, weekday: number) {
  const lastDay = new Date(year, month + 1, 0)
  const lastWeekday = lastDay.getDay()
  const offsetBack = (lastWeekday - weekday + 7) % 7
  return new Date(year, month, lastDay.getDate() - offsetBack)
}

function addMonthsByWeekdayPattern(d: Date, months: number) {
  const source = new Date(d)
  const targetMonthDate = new Date(source.getFullYear(), source.getMonth() + months, 1)

  const year = targetMonthDate.getFullYear()
  const month = targetMonthDate.getMonth()
  const weekday = source.getDay()

  if (isLastWeekdayOfMonth(source)) {
    return getLastWeekdayOfMonth(year, month, weekday)
  }

  const occurrence = getWeekdayOccurrenceInMonth(source)
  return getNthWeekdayOfMonth(year, month, weekday, occurrence) || getLastWeekdayOfMonth(year, month, weekday)
}

function addYearsLocal(d: Date, years: number) {
  const x = new Date(d)
  const month = x.getMonth()
  const day = x.getDate()
  x.setDate(1)
  x.setFullYear(x.getFullYear() + years)
  const daysInTargetMonth = new Date(x.getFullYear(), month + 1, 0).getDate()
  x.setMonth(month)
  x.setDate(Math.min(day, daysInTargetMonth))
  return x
}

function nextReminderOccurrenceDate(
  base: Date,
  repeat: ReminderRepeatKey,
  customRepeatDays?: number | null,
  repeatWeekdays?: number[] | null
): Date | null {
  return nextReminderOccurrenceDateShared(base, repeat, customRepeatDays, repeatWeekdays)
}

function expandReminderOccurrences(
  items: ReminderUiItem[],
  rangeStartYmd: string,
  rangeEndYmd: string,
  maxPerReminder = 80
) {
  const out: Array<ReminderUiItem & { sourceId: string; occurrenceDate: string }> = []

  const rangeStart = parseYmdToLocalDate(rangeStartYmd)
  const rangeEnd = parseYmdToLocalDate(rangeEndYmd)

  if (!rangeStart || !rangeEnd) return out

  const safeRangeEnd = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate())

  for (const item of items) {
    if (item.starterKey) {
      for (let year = rangeStart.getFullYear(); year <= rangeEnd.getFullYear(); year += 1) {
        const occurrenceDate = norwegianStarterReminderDate(item.starterKey, year)
        if (occurrenceDate && occurrenceDate >= rangeStartYmd && occurrenceDate <= rangeEndYmd) {
          out.push({ ...item, date: occurrenceDate, sourceId: item.id, occurrenceDate })
        }
      }
      if (norwegianStarterReminderDate(item.starterKey, rangeStart.getFullYear())) continue
    }
    const base = parseYmdToLocalDate(item.date)
    if (!base) continue

    const first = firstReminderOccurrenceDate(base, item.repeat, item.repeatWeekdays)
    if (!first) continue
    let current = new Date(first.getFullYear(), first.getMonth(), first.getDate())
    let count = 0

    while (current <= safeRangeEnd && count < maxPerReminder) {
      const ymd = toLocalYmd(current)

      if (ymd >= rangeStartYmd && ymd <= rangeEndYmd) {
        out.push({
          ...item,
          sourceId: item.id,
          occurrenceDate: ymd,
          date: ymd,
        })
      }

      const next = nextReminderOccurrenceDate(current, item.repeat, item.customRepeatDays, item.repeatWeekdays)
      if (!next) break
      if (toLocalYmd(next) <= toLocalYmd(current)) break

      current = next
      count += 1
    }
  }

  return out
}

function filterCompletedOccurrences<
  T extends { sourceId: string; occurrenceDate: string }
>(items: T[], completions: ReminderCompletionItem[]) {
  if (!completions.length) return items

  const done = new Set(completions.map((x) => `${x.reminderId}__${x.occurrenceDate}`))
  return items.filter((x) => !done.has(`${x.sourceId}__${x.occurrenceDate}`))
}

function ModuleSettingsTab({
  language,
  module,
  isActive,
  userId,
  layoutKey,
  cells,
  modulesJson,
  setModulesJson,
  markDirty,
  onLocationChanged,
  reminderFrameSettings,
  activeDeviceId,
}: {
  language: AppLanguage
  module: ModuleKey
  isActive: boolean
  userId: string | null
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, any>
  setModulesJson: React.Dispatch<React.SetStateAction<Record<string, any>>>
  markDirty: (next?: { modulesJson?: Record<string, any> }) => void
  onLocationChanged: (key: 'surf' | 'surf_forecast' | 'weather', value: unknown) => void
  reminderFrameSettings?: ((sources: ReminderSourceFilter[], ready: boolean, failed: boolean) => React.ReactNode) | null
  activeDeviceId: string | null
}) {
  if (module === 'surf') {
    return (
      <SurfModuleSettingsTab
        activeDeviceId={activeDeviceId}
        userId={userId}
        language={language}
        layoutKey={layoutKey}
        cells={cells}
        modulesJson={modulesJson}
        onLocationChanged={onLocationChanged}
      />
    )
  }

  if (module === 'weather') {
    return (
      <WeatherModuleSettingsTab
        language={language}
        layoutKey={layoutKey}
        cells={cells}
        modulesJson={modulesJson}
        onLocationChanged={onLocationChanged}
      />
    )
  }

  if (module === 'ski') {
    return (
      <SkiModuleSettingsTab
        WeatherLocationRow={WeatherLocationRow}
        language={language}
        userId={userId}
        activeDeviceId={activeDeviceId}
        modulesJson={modulesJson}
        setModulesJson={setModulesJson}
        markDirty={markDirty}
      />
    )
  }

  if (module === 'reminders') {
    return <RemindersModuleSettingsTab language={language} activeDeviceId={activeDeviceId} isActive={isActive} userId={userId} frameSettings={reminderFrameSettings} />
  }

  if (module === 'news') {
    const savedFeed = modulesJson.news && typeof modulesJson.news === 'object' && !Array.isArray(modulesJson.news)
      ? modulesJson.news
      : {}
    const feed = savedFeed.feed === 'latest' ? 'latest' : 'top'
    return <NewsModuleSettingsTab
      language={language}
      feed={feed}
      userId={userId}
      activeDeviceId={activeDeviceId}
      onFeedChange={(nextFeed) => {
        if (nextFeed === feed) return
        const nextModules = { ...modulesJson, news: { ...savedFeed, feed: nextFeed } }
        setModulesJson(nextModules)
        markDirty({ modulesJson: nextModules })
      }}
    />
  }

  if (module === 'countdown') {
    return (
      <CountdownModuleSettingsTab
        language={language}
        activeDeviceId={activeDeviceId}
        isActive={isActive}
        userId={userId}
      />
    )
  }

  if (module === 'soccer') {
    return (
      <SoccerModuleSettingsTab
        language={language}
        layoutKey={layoutKey}
        cells={cells}
        modulesJson={modulesJson}
        setModulesJson={setModulesJson}
        markDirty={markDirty}
      />
    )
  }

  if (module === 'stocks') {
    return (
      <StocksModuleSettingsTab
        language={language}
        layoutKey={layoutKey}
        cells={cells}
        modulesJson={modulesJson}
        setModulesJson={setModulesJson}
        markDirty={markDirty}
      />
    )
  }

  if (module === 'groceries') {
    return <GroceriesModuleSettingsTab language={language} activeDeviceId={activeDeviceId} isActive={isActive} userId={userId} />
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mt-2 text-xl font-semibold tracking-widest">{moduleLabel(language, module)}</div>
      <div className="flex-1" />
    </div>
  )
}

function skiWindDirectionLabel(degrees: number | null | undefined) {
  const value = Number(degrees)
  if (!Number.isFinite(value)) return '–'
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const normalized = ((value % 360) + 360) % 360
  return labels[Math.round(normalized / 45) % labels.length]
}

type CountdownItem = {
  id: string
  title: string
  date: string
  pinned: boolean
}

function CountdownModuleSettingsTab({
  language,
  activeDeviceId,
  isActive,
  userId,
}: {
  language: AppLanguage
  activeDeviceId: string | null
  isActive: boolean
  userId: string | null
}) {
  const wasActiveRef = useRef(isActive)
  const requestGenerationRef = useRef(0)
  const [firstSnapshot] = useState(() => readTabSnapshot<{items:CountdownItem[]}>(
    typeof window === 'undefined' ? null : window.localStorage, userId, activeDeviceId, 'countdown'
  ))
  const [items, setItems] = useState<CountdownItem[]>(firstSnapshot?.data.items ?? [])
  const [showingSaved, setShowingSaved] = useState(!!firstSnapshot)
  const [loading, setLoading] = useState(false)

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CountdownItem | null>(null)

  const listRef = useRef<HTMLDivElement | null>(null)
  const [showTopFade, setShowTopFade] = useState(false)
  const [showBottomFade, setShowBottomFade] = useState(false)
  const t = tx(language)

  async function loadItems({ silent = false }: { silent?: boolean } = {}) {
    const generation = ++requestGenerationRef.current
    if (!activeDeviceId) {
      setItems([])
      return
    }

    try {
      if (!silent && !firstSnapshot) setLoading(true)

      const { data, error } = await supabase
        .from('countdown_events')
        .select('id, title, target_date, pinned')
        .eq('device_id', activeDeviceId)
        .order('target_date', { ascending: true })
        .order('title', { ascending: true })

      if (generation !== requestGenerationRef.current) return
      if (error) {
        // Preserve the last known display when offline, never flash an empty list.
        if (!silent && !firstSnapshot) alert(error.message)
        return
      }

      const parsed: CountdownItem[] = (data || [])
        .map((x: any) => ({
          id: String(x.id),
          title: String(x.title ?? '').trim(),
          date: String(x.target_date ?? '').trim(),
          pinned: !!x.pinned,
        }))
        .filter((x) => x.title && x.date)

      setItems(parsed)
      setShowingSaved(false)
      writeTabSnapshot(window.localStorage, userId, activeDeviceId, 'countdown', '', { items: parsed })
    } finally {
      if (generation === requestGenerationRef.current && !silent) setLoading(false)
    }
  }

  async function togglePinned(item: CountdownItem) {
    if (!activeDeviceId || showingSaved) return

    const nextPinned = !item.pinned

    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id ? { ...x, pinned: nextPinned } : x
      )
    )

    const { error } = await supabase
      .from('countdown_events')
      .update({
        pinned: nextPinned,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)
      .eq('device_id', activeDeviceId)

    if (error) {
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, pinned: item.pinned } : x
        )
      )
      alert(error.message)
    }
  }

  useEffect(() => {
    loadItems({ silent: !isActive })
    // Initial fetch is intentionally keyed to the frame; visibility revalidates separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId])

  useEffect(() => {
    const reentered = isActive && !wasActiveRef.current
    wasActiveRef.current = isActive
    if (reentered) void loadItems({ silent: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive])

  function updateFadeState() {
    const el = listRef.current
    if (!el) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    const hasOverflow = el.scrollHeight > el.clientHeight + 1
    if (!hasOverflow) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    setShowTopFade(el.scrollTop > 2)
    setShowBottomFade(el.scrollTop + el.clientHeight < el.scrollHeight - 2)
  }

  useEffect(() => {
    const el = listRef.current
    if (!el) return

    updateFadeState()

    const onScroll = () => updateFadeState()
    el.addEventListener('scroll', onScroll, { passive: true })

    const ro = new ResizeObserver(() => updateFadeState())
    ro.observe(el)

    const t1 = window.setTimeout(updateFadeState, 50)
    const t2 = window.setTimeout(updateFadeState, 180)

    return () => {
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [items.length, loading])

  return (
    <>
      <div className="h-full flex flex-col min-h-0">
        {showingSaved && <div role="status" className="text-[11px] text-[color:var(--fg-45)]">{language === 'no' ? 'Lagrede nedtellinger · oppdateres' : 'Saved countdowns · refreshing'}</div>}
        <div className="mt-4 flex-1 min-h-0 flex flex-col">
          {!activeDeviceId ? (
            <div className="text-sm text-[color:var(--fg-50)]">{t.selectFrameFirst}</div>
          ) : loading ? (
            <div className="text-sm text-[color:var(--fg-50)]">{t.loading}</div>
          ) : items.length === 0 ? (
            <div className="text-sm text-[color:var(--fg-50)]">{t.countdownNoEvents}</div>
          ) : (
            <div className="relative flex-1 min-h-0">
              {showTopFade && (
                <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-6 bg-gradient-to-b from-[color:var(--app-bg)] to-transparent" />
              )}

              {showBottomFade && (
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-12 bg-gradient-to-t from-[color:var(--app-bg)] to-transparent" />
              )}

              <div ref={listRef} className="h-full overflow-y-auto no-scrollbar pr-1">
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[color:var(--fg-95)] text-[15px] leading-tight font-medium">
                            {item.title}
                          </div>

                          <div className="mt-0.5 text-[12px] text-[color:var(--fg-55)]">
                            {formatReminderFullDateLabel(language, item.date)}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-2">
                          <button
                            onClick={() => togglePinned(item)}
                            disabled={showingSaved}
                            className={`h-8 w-8 rounded-full border flex items-center justify-center ${
                              item.pinned
                                ? 'border-[#2aa3ff]'
                                : 'border-[color:var(--bd-20)]'
                            }`}
                            title={item.pinned ? (language === 'no' ? 'Løsne' : 'Unpin') : (language === 'no' ? 'Fest' : 'Pin')}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className={`w-4 h-4 ${
                                item.pinned ? 'fill-[#2aa3ff]' : 'fill-none'
                              }`}
                              stroke={item.pinned ? '#2aa3ff' : 'currentColor'}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 17v5" />
                              <path d="M5 3l14 0" />
                              <path d="M7 3l2 7v3l-2 2v1h10v-1l-2-2v-3l2-7" />
                            </svg>
                          </button>

                          <button
                            onClick={() => {
                              if (showingSaved) return
                              setEditingItem(item)
                              setSheetOpen(true)
                            }}
                            disabled={showingSaved}
                            className="h-7 px-3 rounded-lg border border-[color:var(--bd-20)] text-[10px] tracking-widest text-[color:var(--fg-70)]"
                          >
                            {t.edit}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-auto shrink-0 py-5 flex flex-col items-center relative z-20">
            <button
              onClick={() => {
                setEditingItem({
                  id: '',
                  title: '',
                  date: toLocalYmd(new Date()),
                  pinned: false,
                })
                setSheetOpen(true)
              }}
              disabled={!activeDeviceId || showingSaved}
              className={`w-[260px] max-w-full h-[56px] shrink-0 rounded-2xl border tracking-widest transition bg-[color:var(--app-bg)] ${
                !activeDeviceId
                  ? 'border-[color:var(--bd-30)] text-[color:var(--fg-50)]'
                  : 'border-[#2aa3ff] text-[#2aa3ff]'
              }`}
              style={{ backgroundColor: 'var(--app-bg)' }}
            >
              {t.newEvent}
            </button>
          </div>
        </div>
      </div>

    {sheetOpen && activeDeviceId && (
        <CountdownDraftSheet
          language={language}
          activeDeviceId={activeDeviceId}
          editingItem={editingItem && editingItem.id ? editingItem : null}
          initialDate={editingItem?.date}
          onClose={() => {
            setSheetOpen(false)
            setEditingItem(null)
          }}
          onSaved={async () => {
            setSheetOpen(false)
            setEditingItem(null)
            await loadItems()
          }}
          onDeleted={async () => {
            setSheetOpen(false)
            setEditingItem(null)
            await loadItems()
          }}
        />
      )}
    </>
  )
}

function CountdownDraftSheet({
  language,
  activeDeviceId,
  editingItem,
  initialTitle,
  initialDate,
  onClose,
  onSaved,
  onDeleted,
}: {
  language: AppLanguage
  activeDeviceId: string
  editingItem: CountdownItem | null
  initialTitle?: string
  initialDate?: string
  onClose: () => void
  onSaved: (saved: { title: string; date: string }) => void | Promise<void>
  onDeleted: () => void | Promise<void>
}) {
  const [title, setTitle] = useState(editingItem?.title ?? initialTitle ?? '')
  const [date, setDate] = useState(editingItem?.date ?? initialDate ?? toLocalYmd(new Date()))
  const [pinned, setPinned] = useState(!!editingItem?.pinned)

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [status, setStatus] = useState<string | null>(null)
  const [statusKind, setStatusKind] = useState<'ok' | 'error'>('ok')

  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const canSave = title.trim().length > 0 && date && !saving && !deleting
  const t = tx(language)

  async function save() {
    const cleanTitle = title.trim()

    if (!cleanTitle) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Skriv inn tittel' : 'Enter title')
      return
    }

    try {
      setSaving(true)
      setStatus(null)

      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user?.id

      if (!userId) throw new Error(language === 'no' ? 'Ikke logget inn' : 'Not logged in')

      if (editingItem) {
        const { error } = await supabase
          .from('countdown_events')
          .update({
            title: cleanTitle,
            target_date: date,
            pinned,
            updated_by_user_id: userId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingItem.id)
          .eq('device_id', activeDeviceId)

        if (error) throw error
      } else {
        const { error } = await supabase
          .from('countdown_events')
          .insert({
            device_id: activeDeviceId,
            title: cleanTitle,
            target_date: date,
            pinned,
            created_by_user_id: userId,
            updated_by_user_id: userId,
          })

        if (error) throw error
      }

      setStatusKind('ok')
      setStatus(editingItem ? t.updated : t.savedWord)

      await onSaved({ title: cleanTitle, date })
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!editingItem) return

    try {
      setDeleting(true)

      const { error } = await supabase
        .from('countdown_events')
        .delete()
        .eq('id', editingItem.id)
        .eq('device_id', activeDeviceId)

      if (error) throw error

      await onDeleted()
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setDeleting(false)
      setConfirmDeleteOpen(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
        <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
          <div className="flex items-center justify-between">
            <div className="tracking-widest text-sm text-[color:var(--fg-70)]">
              {editingItem ? t.editEventTitle : t.newEventTitle}
            </div>

            <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
              ✕
            </button>
          </div>

          <div className="mt-5">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{t.title}</div>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setStatus(null)
              }}
              placeholder={t.eventTitle}
              className="mt-2 w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
            />
            <SensitiveInformationHelper language={language} />
          </div>

          <div className="mt-4">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{t.date}</div>

            <button
              onClick={() => setDatePickerOpen(true)}
              className="mt-2 w-full h-12 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
            >
              {formatAppDate(date, language)}
            </button>
          </div>

          <div className="mt-4">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{t.pinToFrame}</div>

            <button
              type="button"
              onClick={() => setPinned((v) => !v)}
              className={`mt-2 w-full h-12 rounded-2xl border flex items-center justify-center gap-2 tracking-widest text-sm ${
                pinned
                  ? 'border-[#2aa3ff] text-[#2aa3ff]'
                  : 'border-[color:var(--bd-10)] text-[color:var(--fg-70)]'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4"
                fill={pinned ? '#2aa3ff' : 'none'}
                stroke={pinned ? '#2aa3ff' : 'currentColor'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 17v5" />
                <path d="M5 3l14 0" />
                <path d="M7 3l2 7v3l-2 2v1h10v-1l-2-2v-3l2-7" />
              </svg>

              {pinned ? t.pinned : t.notPinned}
            </button>
          </div>

          <div className="mt-5 min-h-[18px] text-xs">
            {status && (
              <span className={statusKind === 'error' ? 'text-[color:var(--danger)]' : 'text-[#2aa3ff]'}>
                {status}
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3">
            <button
              onClick={save}
              disabled={!canSave}
              className={`h-12 rounded-2xl border tracking-widest text-sm ${
                canSave
                  ? 'border-[#2aa3ff] text-[#2aa3ff]'
                  : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
              }`}
            >
              {saving ? t.saving : editingItem ? t.saveChanges : t.saveEvent}
            </button>

            {editingItem && (
              <button
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={saving || deleting}
                className="h-12 rounded-2xl border border-[color:var(--danger-bd)] text-[color:var(--danger)] tracking-widest text-sm"
              >
                {t.delete}
              </button>
            )}

            <button
              onClick={onClose}
              className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      </div>

      {datePickerOpen && (
        <DatePickerSheet
          language={language}
          value={parseYmdToLocalDate(date) || new Date()}
          onClose={() => setDatePickerOpen(false)}
          onApply={(d) => {
            setDate(toLocalYmd(d))
            setDatePickerOpen(false)
          }}
        />
      )}

      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[color:var(--overlay-55)]">
          <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
            <div className="tracking-widest text-sm text-[color:var(--fg-70)]">
              {t.deleteEventTitle}
            </div>

            <div className="mt-4 text-[color:var(--fg-90)]">
              {t.areYouSure}
            </div>

            <div className="mt-6 grid gap-3">
              <button
                onClick={remove}
                className="h-12 rounded-2xl border border-[color:var(--danger-bd)] text-[color:var(--danger)]"
              >
                {deleting ? t.deleting : t.delete}
              </button>

              <button
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-12 rounded-2xl border border-[color:var(--bd-15)]"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function SoccerModuleSettingsTab({
  language,
  layoutKey,
  cells,
  modulesJson,
  setModulesJson,
  markDirty,
}: {
  language: AppLanguage
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, any>
  setModulesJson: React.Dispatch<React.SetStateAction<Record<string, any>>>
  markDirty: (next?: { modulesJson?: Record<string, any> }) => void
}) {
  const soccerSlots = Object.entries(cells)
    .filter(([, m]) => m === 'soccer')
    .map(([slot]) => Number(slot))
    .sort((a, b) => a - b)

  const soccerInstances = (soccerSlots.length ? soccerSlots : [0]).map((slot, idx) => ({
    slot,
    id: idx + 1,
  }))

  const single = soccerInstances.length === 1
  const soccerList: SoccerCfg[] = normalizeSoccerList(modulesJson.soccer)

  function commitSoccerList(nextList: SoccerCfg[]) {
    const fixed = normalizeSoccerList(nextList)
    const nextModules = { ...modulesJson, soccer: fixed }
    setModulesJson(nextModules)
    markDirty({ modulesJson: nextModules })
  }

  function upsertTeam(id: number, patch: Partial<SoccerCfg>) {
    const next: SoccerCfg[] = normalizeSoccerList(modulesJson.soccer)
    const idx = next.findIndex((x) => Number(x?.id) === id)

    const merged: SoccerCfg = {
      ...(idx >= 0 ? next[idx] : ({ id } as SoccerCfg)),
      ...patch,
      id,
    }

    if (idx >= 0) next[idx] = merged
    else next.push(merged)

    commitSoccerList(next)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mt-5 space-y-3 overflow-auto pr-1">
        {soccerInstances.map(({ slot, id }) => {
          const cfg = soccerList.find((x) => Number(x?.id) === id) || null
          const teamName = cfg?.teamName ? String(cfg.teamName) : 'Not set'

          const title = single ? tx(language).soccerTeam : `${tx(language).soccerTeam} — ${slotLabel(language, layoutKey, slot)}`

          return (
            <SoccerTeamRow
              language={language}
              key={`${slot}-${id}`}
              id={id}
              title={title}
              teamName={teamName}
              teamId={cfg?.teamId ? String(cfg.teamId) : ''}
              competitionName={cfg?.competitionName ? String(cfg.competitionName) : ''}
              onPicked={(picked) => upsertTeam(id, picked)}
            />
          )
        })}
      </div>

      <div className="flex-1" />
    </div>
  )
}

function SoccerTeamRow({
  language,
  id,
  title,
  teamName,
  teamId,
  competitionName,
  onPicked,
}: {
  language: AppLanguage
  id: number
  title: string
  teamName: string
  teamId: string
  competitionName?: string
  onPicked: (cfgPatch: Partial<SoccerCfg>) => void
}) {
  const [open, setOpen] = useState(false)
  const t = tx(language)

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">
              {title.toUpperCase()}
            </div>

            <div className="mt-1 text-[color:var(--fg-90)] text-xl font-semibold leading-tight truncate">
              {teamName === 'Not set' ? t.chooseTeam : teamName}
            </div>

            {competitionName ? (
              <div className="mt-1 text-sm text-[color:var(--fg-55)] truncate">
                {competitionName}
              </div>
            ) : null}
          </div>

          <button
            onClick={() => setOpen(true)}
            className="shrink-0 h-10 px-4 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs hover:bg-[color:var(--panel-05)]"
          >
            {t.change}
          </button>
        </div>
      </div>

      {open && (
        <SoccerTeamSheet
          title={title}
          onClose={() => setOpen(false)}
          onPicked={(picked) => {
            onPicked(picked)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

type SoccerTeamItem = {
  teamId: string
  teamName: string
  competitionId?: string
  competitionName?: string
}

function StocksModuleSettingsTab({
  language,
  layoutKey,
  cells,
  modulesJson,
  setModulesJson,
  markDirty,
}: {
  language: AppLanguage
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, any>
  setModulesJson: React.Dispatch<React.SetStateAction<Record<string, any>>>
  markDirty: (next?: { modulesJson?: Record<string, any> }) => void
}) {
  const stockSlots = Object.entries(cells)
    .filter(([, m]) => m === 'stocks')
    .map(([slot]) => Number(slot))
    .sort((a, b) => a - b)

  const stockInstances = (stockSlots.length ? stockSlots : [0]).map((slot, idx) => ({
    slot,
    id: idx + 1,
  }))

  const single = stockInstances.length === 1
  const stockList: StockCfg[] = normalizeStocksList(modulesJson.stocks)

  function commitStockList(nextList: StockCfg[]) {
    const fixed = normalizeStocksList(nextList)
    const nextModules = { ...modulesJson, stocks: fixed }
    setModulesJson(nextModules)
    markDirty({ modulesJson: nextModules })
  }

  function upsertStock(id: number, patch: Partial<StockCfg>) {
    const next: StockCfg[] = normalizeStocksList(modulesJson.stocks)
    const idx = next.findIndex((x) => Number(x?.id) === id)

    const merged: StockCfg = {
      ...(idx >= 0 ? next[idx] : ({ id } as StockCfg)),
      ...patch,
      id,
      refresh: 900000,
      chartRange: patch.chartRange ?? (idx >= 0 ? next[idx]?.chartRange : 'day') ?? 'day',
    }

    if (idx >= 0) next[idx] = merged
    else next.push(merged)

    commitStockList(next)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mt-5 space-y-3 overflow-auto pr-1">
        {stockInstances.map(({ slot, id }) => {
          const cfg = stockList.find((x) => Number(x?.id) === id) || null
          const title = single ? tx(language).stock : `${tx(language).stock} — ${slotLabel(language, layoutKey, slot)}`
          return (
            <StockRow
              key={`${slot}-${id}`}
              language={language}
              title={title}
              symbol={cfg?.symbol ? String(cfg.symbol) : ''}
              name={cfg?.name ? String(cfg.name) : ''}
              assetType={cfg?.assetType || 'stock'}
              purchasePrice={typeof cfg?.purchasePrice === 'number' ? cfg.purchasePrice : undefined}
              currency={cfg?.currency ? String(cfg.currency) : 'USD'}
              chartRange={cfg?.chartRange === 'week' || cfg?.chartRange === 'month' || cfg?.chartRange === 'year' ? cfg.chartRange : 'day'}
              onSave={(patch) => upsertStock(id, patch)}
            />
          )
        })}
      </div>
      <div className="flex-1" />
    </div>
  )
}

function StockRow({
  language,
  title,
  symbol,
  name,
  assetType,
  purchasePrice,
  currency,
  chartRange,
  onSave,
}: {
  language: AppLanguage
  title: string
  symbol: string
  name: string
  assetType: 'stock' | 'etf' | 'fund' | 'unknown'
  purchasePrice?: number
  currency?: string
  chartRange: StockChartRange
  onSave: (cfgPatch: Partial<StockCfg>) => void
}) {
  const [open, setOpen] = useState(false)
  const [purchasePriceInput, setPurchasePriceInput] = useState(
    typeof purchasePrice === 'number' && Number.isFinite(purchasePrice) && purchasePrice > 0 ? String(purchasePrice) : ''
  )
  const [currencyInput, setCurrencyInput] = useState(currency ? String(currency).trim().toUpperCase() : 'USD')
  const [purchasePriceError, setPurchasePriceError] = useState('')
  const selectedName = name.trim()
  const selectedSymbol = symbol.trim().toUpperCase()
  const hasSelected = !!selectedSymbol
  const assetTypeLabel =
    assetType === 'etf' ? 'ETF' : assetType === 'fund' ? (language === 'no' ? 'Fond' : 'Fund') : assetType === 'unknown' ? (language === 'no' ? 'Ukjent' : 'Unknown') : (language === 'no' ? 'Aksje' : 'Stock')

  useEffect(() => {
    setPurchasePriceInput(typeof purchasePrice === 'number' && Number.isFinite(purchasePrice) && purchasePrice > 0 ? String(purchasePrice) : '')
  }, [purchasePrice])
  useEffect(() => {
    setCurrencyInput(currency ? String(currency).trim().toUpperCase() : 'USD')
  }, [currency])

  function commitPurchasePrice() {
    const raw = purchasePriceInput.trim()
    if (!raw) {
      setPurchasePriceError('')
      onSave({ purchasePrice: undefined })
      return
    }
    const parsed = Number(raw.replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPurchasePriceError(language === 'no' ? 'Må være et positivt tall' : 'Must be a positive number')
      return
    }
    setPurchasePriceError('')
    onSave({ purchasePrice: parsed })
  }

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{title.toUpperCase()}</div>
            <div className="mt-1 text-[color:var(--fg-90)] text-xl font-semibold leading-tight truncate">
              {hasSelected ? (selectedName || selectedSymbol) : (language === 'no' ? 'Velg investering' : 'Choose investment')}
            </div>
            {hasSelected && (
              <div className="mt-1 text-sm text-[color:var(--fg-55)] truncate">
                {selectedSymbol} · {assetTypeLabel}
              </div>
            )}
          </div>

          <button
            onClick={() => setOpen(true)}
            className="shrink-0 h-10 px-4 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs hover:bg-[color:var(--panel-05)]"
          >
            {tx(language).change}
          </button>
        </div>

        <div className="mt-4">
          <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{tx(language).chart}</div>
          <div className="mt-2 flex justify-end">
            <div className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-03)] p-1">
              {([
                { key: 'day', label: tx(language).chartToday },
                { key: 'week', label: tx(language).chartWeek },
                { key: 'month', label: tx(language).chartMonth },
                { key: 'year', label: tx(language).chartYear },
              ] as { key: StockChartRange; label: string }[]).map((opt) => {
                const active = chartRange === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => onSave({ chartRange: opt.key })}
                    className={`h-9 min-w-[76px] rounded-xl px-3 text-sm transition ${
                      active
                        ? 'bg-[#2aa3ff] text-white shadow-[0_4px_14px_rgba(42,163,255,0.35)]'
                        : 'text-[color:var(--fg-80)] hover:bg-[color:var(--panel-08)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">
                {language === 'no' ? 'KJØPSPRIS' : 'PURCHASE PRICE'}
              </div>
              <input
                value={purchasePriceInput}
                onChange={(e) => setPurchasePriceInput(e.target.value)}
                onBlur={commitPurchasePrice}
                placeholder={language === 'no' ? 'Valgfritt' : 'Optional'}
                inputMode="decimal"
                className="mt-2 w-full h-11 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-90)] outline-none"
              />
            </div>
            <div className="col-span-1">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">
                {language === 'no' ? 'VALUTA' : 'CURRENCY'}
              </div>
              <select
                value={currencyInput}
                onChange={(e) => {
                  const next = String(e.target.value || 'USD')
                    .trim()
                    .toUpperCase()
                    .slice(0, 8)
                  setCurrencyInput(next || 'USD')
                  onSave({ currency: next || 'USD' })
                }}
                className="mt-2 w-full h-11 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-90)] outline-none"
              >
                {['USD', 'EUR', 'NOK', 'GBP', 'SEK', 'DKK', 'CAD', 'AUD', 'CHF', 'JPY'].map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-1 text-[11px] text-[color:var(--fg-45)]">
            {language === 'no'
              ? 'Brukes kun for å vise prosentvis gevinst/tap.'
              : 'Used only to show percentage gain/loss.'}
          </div>
          {purchasePriceError ? (
            <div className="mt-1 text-[11px] text-[#ff6b6b]">{purchasePriceError}</div>
          ) : null}
        </div>
      </div>

      {open && (
        <StockSearchSheet
          language={language}
          title={title}
          initialSymbol={selectedSymbol}
          initialName={selectedName}
          initialAssetType={assetType}
          onClose={() => setOpen(false)}
          onPicked={(picked) => {
            onSave(picked)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function StockSearchSheet({
  language,
  title,
  initialSymbol,
  initialName,
  initialAssetType,
  onClose,
  onPicked,
}: {
  language: AppLanguage
  title: string
  initialSymbol: string
  initialName: string
  initialAssetType: 'stock' | 'etf' | 'fund' | 'unknown'
  onClose: () => void
  onPicked: (cfgPatch: Partial<StockCfg>) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<StockSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualSymbol, setManualSymbol] = useState(initialSymbol)
  const [manualName, setManualName] = useState(initialName)
  const [manualAssetType, setManualAssetType] = useState<'stock' | 'etf' | 'fund' | 'unknown'>(initialAssetType || 'stock')

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setLoading(false)
      return
    }

    setLoading(true)
    const handle = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/stocks/search?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
        if (!resp.ok) throw new Error('Search failed')
        const data = await resp.json()
        const next = Array.isArray(data?.results) ? (data.results as StockSearchResult[]) : []
        setResults(next)
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    }, 250)

    return () => window.clearTimeout(handle)
  }, [query])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{title.toUpperCase()}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">✕</button>
        </div>

        <div className="mt-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'no' ? 'Søk ticker eller selskap' : 'Search ticker or company'}
            className="w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
          />
        </div>

        <div className="mt-3 text-xs tracking-widest text-[color:var(--fg-40)]">
          {loading ? (language === 'no' ? 'SØKER…' : 'SEARCHING…') : results.length > 0 ? (language === 'no' ? 'RESULTATER' : 'RESULTS') : query.trim().length >= 2 ? (language === 'no' ? 'INGEN RESULTATER' : 'NO RESULTS') : ''}
        </div>

        <div className="mt-3 max-h-[42vh] overflow-auto rounded-2xl border border-[color:var(--bd-10)]">
          {results.map((item) => (
            <button
              key={`${item.symbol}-${item.exchange}`}
              onClick={() => onPicked({ symbol: item.symbol, name: item.displayName, assetType: item.assetType || 'unknown', refresh: 900000 })}
              className="w-full text-left px-4 py-4 border-b border-[color:var(--bd-10)] last:border-b-0 hover:bg-[color:var(--panel-05)]"
            >
              <div className="text-[color:var(--fg-90)] text-base font-medium">{item.displayName}</div>
              <div className="text-[color:var(--fg-55)] text-sm mt-0.5">
                {item.symbol} · {item.assetType === 'etf' ? 'ETF' : item.assetType === 'fund' ? 'Fund' : item.assetType === 'stock' ? 'Stock' : 'Unknown'}
              </div>
              <div className="text-[color:var(--fg-35)] text-[11px] mt-1">{[item.exchange, item.country].filter(Boolean).join(' • ')}</div>
            </button>
          ))}
        </div>

        <button
          onClick={() => setManualOpen((v) => !v)}
          className="mt-3 text-xs tracking-widest text-[color:var(--fg-50)] hover:text-[color:var(--fg-70)]"
        >
          {manualOpen
            ? (language === 'no' ? 'SKJUL MANUELL INNSKRIVING' : 'HIDE MANUAL ENTRY')
            : (language === 'no' ? 'SKRIV INN MANUELT' : 'ENTER MANUALLY')}
        </button>

        {manualOpen && (
          <div className="mt-3 rounded-2xl border border-[color:var(--bd-10)] p-3">
            <input
              value={manualSymbol}
              onChange={(e) => setManualSymbol(e.target.value.toUpperCase())}
              placeholder={language === 'no' ? 'Ticker (f.eks. EQNR.OL)' : 'Ticker (e.g. EQNR.OL)'}
              className="w-full h-11 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-90)] outline-none"
            />
            <input
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder={language === 'no' ? 'Navn (valgfritt)' : 'Name (optional)'}
              className="mt-2 w-full h-11 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-90)] outline-none"
            />
            <select
              value={manualAssetType}
              onChange={(e) => setManualAssetType(e.target.value as 'stock' | 'etf' | 'fund' | 'unknown')}
              className="mt-2 w-full h-11 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-90)] outline-none"
            >
              <option value="stock">{language === 'no' ? 'Aksje' : 'Stock'}</option>
              <option value="etf">ETF</option>
              <option value="fund">{language === 'no' ? 'Fond' : 'Fund'}</option>
              <option value="unknown">{language === 'no' ? 'Ukjent' : 'Unknown'}</option>
            </select>
            <button
              onClick={() =>
                onPicked({
                  symbol: manualSymbol.trim().slice(0, 24).toUpperCase(),
                  name: manualName.trim().slice(0, 80),
                  assetType: manualAssetType,
                  refresh: 900000,
                })}
              className="mt-2 h-10 px-3 rounded-xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs"
            >
              {language === 'no' ? 'LAGRE' : 'SAVE'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

type GroceryItem = {
  id: string
  name: string
  quantity: number
  amount: number | null
  unit: string | null
  category: GroceryCategory
  isChecked: boolean
  checkedAt: string | null
  updatedAt: string | null
}

type GroceryCategory =
  | 'fruit_veg'
  | 'bread'
  | 'dairy'
  | 'cold_cuts'
  | 'meat_fish'
  | 'frozen'
  | 'dry_goods'
  | 'spices'
  | 'toiletries'
  | 'snacks'
  | 'drinks'
  | 'household'
  | 'other'

type GrocerySuggestion = {
  name: string
  usageCount: number
  lastUsedAt: string | null
  category: GroceryCategory
}

type GroceryHistoryRow = {
  id: string
  name: string | null
  usage_count?: number | string | null
  last_used_at?: string | null
}



type DinnerPlanItem = { name: string; category: GroceryCategory; quantity: number; isChecked: boolean; checkedAt: string | null; updatedAt: string | null }

type DinnerPlanDay = {
  day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'
  title: string
  items: DinnerPlanItem[]
}

const DINNER_PLAN_DAY_ORDER: DinnerPlanDay['day'][] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
type DinnerPlanWeekOffset = 0 | 1

function defaultDinnerPlanWeekOffset(): DinnerPlanWeekOffset {
  return new Date().getDay() === 0 ? 1 : 0
}

function dinnerPlanDayLabel(language: AppLanguage, day: DinnerPlanDay['day']) {
  const en: Record<DinnerPlanDay['day'], string> = {
    monday: 'Monday', tuesday: 'Tuesday', wednesday: 'Wednesday', thursday: 'Thursday', friday: 'Friday', saturday: 'Saturday', sunday: 'Sunday'
  }
  const no: Record<DinnerPlanDay['day'], string> = {
    monday: 'Mandag', tuesday: 'Tirsdag', wednesday: 'Onsdag', thursday: 'Torsdag', friday: 'Fredag', saturday: 'Lørdag', sunday: 'Søndag'
  }
  return language === 'no' ? no[day] : en[day]
}

function defaultDinnerPlanDays(): DinnerPlanDay[] {
  return DINNER_PLAN_DAY_ORDER.map((day) => ({ day, title: '', items: [] }))
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isoDateForDinnerDay(day: DinnerPlanDay['day'], weekOffset: DinnerPlanWeekOffset = 0): string {
  const now = new Date()
  const jsDay = now.getDay() // sunday=0
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay
  const monday = new Date(now)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(now.getDate() + mondayOffset + weekOffset * 7)
  const targetOffset = DINNER_PLAN_DAY_ORDER.indexOf(day)
  const target = new Date(monday)
  target.setDate(monday.getDate() + targetOffset)
  return formatLocalIsoDate(target)
}

function dinnerDayFromIsoDate(isoDate: string): DinnerPlanDay['day'] | null {
  const parsed = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return null
  const jsDay = parsed.getDay()
  const map: Record<number, DinnerPlanDay['day']> = {
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
    6: 'saturday',
  }
  return map[jsDay] ?? null
}


function stripEmoji(value: string): string {
  return value
    .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function sanitizeDinnerPlanDays(days: DinnerPlanDay[]): DinnerPlanDay[] {
  return days.map((day) => ({
    ...day,
    title: stripEmoji(day.title),
    items: day.items
      .map((item) => ({ ...item, name: stripEmoji(item.name) }))
      .filter((item) => item.name),
  }))
}

function parseDinnerItemsNote(rawNote: unknown): DinnerPlanDay['items'] {
  if (typeof rawNote !== 'string' || !rawNote.trim()) return []
  try {
    const parsed = JSON.parse(rawNote)
    return Array.isArray(parsed)
      ? parsed.map((it: any) => ({
        name: String(it?.name ?? '').trim(),
        category: asGroceryCategory(it?.category),
        quantity: Math.max(1, Number(it?.quantity ?? 1) || 1),
        isChecked: !!it?.isChecked,
        checkedAt: it?.checkedAt ? String(it.checkedAt) : null,
        updatedAt: it?.updatedAt ? String(it.updatedAt) : null,
      })).filter((it: { name: string }) => !!it.name)
      : []
  } catch {
    return []
  }
}

const GROCERY_UNDO_WINDOW_MS = 10 * 60 * 1000

function checkedItemExpiresAtMs(item: Pick<GroceryItem, 'isChecked' | 'checkedAt'>) {
  if (!item.isChecked || !item.checkedAt) return null
  const checkedAtMs = new Date(item.checkedAt).getTime()
  if (Number.isNaN(checkedAtMs)) return null
  return checkedAtMs + GROCERY_UNDO_WINDOW_MS
}

function groceryCheckedExpiresAtMs(item: Pick<GroceryItem, 'isChecked' | 'checkedAt'>) {
  return checkedItemExpiresAtMs(item)
}

function dinnerPlanItemCheckedExpiresAtMs(item: DinnerPlanItem) {
  return checkedItemExpiresAtMs(item)
}

function dinnerPlanItemIsExpired(item: DinnerPlanItem, nowMs: number) {
  const expiresAtMs = dinnerPlanItemCheckedExpiresAtMs(item)
  return expiresAtMs != null && nowMs >= expiresAtMs
}

function stripExpiredDinnerPlanItems(days: DinnerPlanDay[], nowMs = Date.now()): DinnerPlanDay[] {
  return days.map((day) => ({
    ...day,
    items: day.items.filter((item) => !dinnerPlanItemIsExpired(item, nowMs)),
  }))
}

function groceryCheckedExpiryCutoffIso(nowMs = Date.now()) {
  return new Date(nowMs - GROCERY_UNDO_WINDOW_MS).toISOString()
}

function groceryCheckedItemIsExpired(item: Pick<GroceryItem, 'isChecked' | 'checkedAt'>, nowMs: number) {
  const expiresAtMs = groceryCheckedExpiresAtMs(item)
  return expiresAtMs != null && nowMs >= expiresAtMs
}

const GROCERY_CATEGORY_LIST_ORDER: GroceryCategory[] = [
  'bread',
  'cold_cuts',
  'dairy',
  'drinks',
  'dry_goods',
  'frozen',
  'fruit_veg',
  'household',
  'meat_fish',
  'snacks',
  'spices',
  'toiletries',
  'other',
]

function asGroceryCategory(value: string | null | undefined): GroceryCategory {
  const raw = String(value ?? '').trim()
  const normalized = raw === 'paalegg' ? 'cold_cuts' : raw
  const v = normalized as GroceryCategory
  return GROCERY_CATEGORY_LIST_ORDER.includes(v) ? v : 'other'
}

function groceryCategoryLabel(language: AppLanguage, category: GroceryCategory) {
  const labelsEn: Record<GroceryCategory, string> = {
    fruit_veg: 'Fruit & veg',
    bread: 'Bread',
    dairy: 'Dairy',
    cold_cuts: 'Cold cuts',
    meat_fish: 'Meat & fish',
    frozen: 'Frozen',
    dry_goods: 'Dry goods',
    spices: 'Spices',
    toiletries: 'Toiletries',
    snacks: 'Snacks',
    drinks: 'Drinks',
    household: 'Household',
    other: 'Other',
  }
  const labelsNo: Record<GroceryCategory, string> = {
    fruit_veg: 'Frukt og grønt',
    bread: 'Brød',
    dairy: 'Meieri',
    cold_cuts: 'Pålegg',
    meat_fish: 'Kjøtt og fisk',
    frozen: 'Frossen',
    dry_goods: 'Tørrvarer',
    spices: 'Krydder',
    toiletries: 'Toalettsaker',
    snacks: 'Snacks',
    drinks: 'Drikke',
    household: 'Husholdning',
    other: 'Annet',
  }
  return language === 'no' ? labelsNo[category] : labelsEn[category]
}

function groceryIsVisible(item: Pick<GroceryItem, 'isChecked' | 'checkedAt'>, nowMs: number) {
  if (!item.isChecked) return true
  return !groceryCheckedItemIsExpired(item, nowMs)
}

function groceryUndoHint(language: AppLanguage, checkedAt: string | null, nowMs: number) {
  if (!checkedAt) return language === 'no' ? 'Kan angres i 10 min' : 'You can undo for 10min'
  const elapsedMs = Math.max(0, nowMs - new Date(checkedAt).getTime())
  const remainingMinutes = (GROCERY_UNDO_WINDOW_MS - elapsedMs) / (60 * 1000)
  const minuteBucket = Math.max(1, Math.ceil(remainingMinutes))
  if (language === 'no') return `Kan angres i ${minuteBucket} min`
  return `You can undo for ${minuteBucket} min`
}

function GroceriesModuleSettingsTab({
  language,
  activeDeviceId,
  isActive,
  userId,
}: {
  language: AppLanguage
  activeDeviceId: string | null
  isActive: boolean
  userId: string | null
}) {
  const t = tx(language)
  const wasActiveRef = useRef(isActive)
  const groceryRequestGenerationRef = useRef(0)
  const dinnerRequestGenerationRef = useRef(0)
  const [firstGrocerySnapshot] = useState(() => readTabSnapshot<{kind:'list';items:GroceryItem[]}>(
    typeof window === 'undefined' ? null : window.localStorage, userId, activeDeviceId, 'groceries', 'list'
  ))
  const [items, setItems] = useState<GroceryItem[]>(firstGrocerySnapshot?.data.items ?? [])
  const [showingSavedGroceries, setShowingSavedGroceries] = useState(!!firstGrocerySnapshot)
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<GrocerySuggestion[]>([])
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [sheetOpen, setSheetOpen] = useState(false)
  const [recipeOpen, setRecipeOpen] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null)
  const [dinnerPlanOpen, setDinnerPlanOpen] = useState(false)
  const [dinnerPlanLockedByOtherUser, setDinnerPlanLockedByOtherUser] = useState(false)
  const [dinnerPlanWeekOffset, setDinnerPlanWeekOffset] = useState<DinnerPlanWeekOffset>(() => defaultDinnerPlanWeekOffset())
  const [firstDinnerSnapshot] = useState(() => readTabSnapshot<{kind:'dinner';days:DinnerPlanDay[]}>(
    typeof window === 'undefined' ? null : window.localStorage, userId, activeDeviceId, 'groceries', `dinner-${defaultDinnerPlanWeekOffset()}`
  ))
  const [dinnerPlanDays, setDinnerPlanDays] = useState<DinnerPlanDay[]>(() =>
    firstDinnerSnapshot?.data.days.length === 7 ? firstDinnerSnapshot.data.days : defaultDinnerPlanDays()
  )
  // Async fallback must read the latest plan without putting mutable plan data
  // in loadDinnerPlan's dependency list (that would refetch on every response).
  const dinnerPlanDaysRef = useRef(dinnerPlanDays)
  dinnerPlanDaysRef.current = dinnerPlanDays
  const [dinnerPlanMainEditTarget, setDinnerPlanMainEditTarget] = useState<{ day: DinnerPlanDay['day']; idx: number } | null>(null)
  const listScrollRef = useRef<HTMLDivElement | null>(null)
  const pendingScrollTopRef = useRef<number | null>(null)
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null)
  const dinnerRealtimeChannelRef = useRef<RealtimeChannel | null>(null)
  const dinnerLockChannelRef = useRef<RealtimeChannel | null>(null)
  const dinnerPlanOpenRef = useRef(false)
  dinnerPlanOpenRef.current = dinnerPlanOpen
  const dinnerLockClientIdRef = useRef(`dinner-lock-${Math.random().toString(36).slice(2)}`)
  const reloadTimerRef = useRef<number | null>(null)
  const suppressRealtimeUntilRef = useRef(0)
  const userHasScrolledListRef = useRef(false)

  const isRemovedRow = (row: any): boolean => {
    if (!row) return false
    if (row.deleted_at != null) return true
    if (row.archived_at != null) return true
    if (row.is_deleted === true) return true
    if (row.active === false) return true
    if (typeof row.quantity === 'number' && row.quantity <= 0) return true
    if (typeof row.quantity === 'string') {
      const parsed = Number(row.quantity)
      if (!Number.isNaN(parsed) && parsed <= 0) return true
    }
    return false
  }

  const groceryItemFromRow = useCallback((row: any): GroceryItem | null => {
    if (!row || isRemovedRow(row)) return null
    const id = row.id == null ? '' : String(row.id)
    const name = String(row.name ?? '').trim()
    if (!id || !name) return null

    return {
      id,
      name,
      quantity: Math.max(1, Number(row.quantity ?? 1) || 1),
      amount: row.amount == null ? null : Number(row.amount),
      unit: row.unit ? String(row.unit) : null,
      category: asGroceryCategory(row.category),
      isChecked: !!row.is_checked,
      checkedAt: row.checked_at ? String(row.checked_at) : null,
      updatedAt: row.updated_at ? String(row.updated_at) : null,
    }
  }, [])

  const upsertItemInState = useCallback((nextItem: GroceryItem) => {
    setItems((prev) => {
      const idx = prev.findIndex((item) => item.id === nextItem.id)
      if (idx === -1) return [nextItem, ...prev]
      const copy = [...prev]
      copy[idx] = { ...copy[idx], ...nextItem }
      return copy
    })
  }, [])



  const groupedVisibleItems = useMemo(() => {
    const byCategory = new Map<GroceryCategory, GroceryItem[]>()
    for (const category of GROCERY_CATEGORY_LIST_ORDER) byCategory.set(category, [])

    for (const item of items) {
      if (!groceryIsVisible(item, nowMs)) continue
      const list = byCategory.get(item.category)
      if (list) list.push(item)
    }

    const groups = GROCERY_CATEGORY_LIST_ORDER.map((category, order) => {
      const group = byCategory.get(category) || []
      group.sort((a, b) => {
        if (a.isChecked !== b.isChecked) return a.isChecked ? 1 : -1
        const nameCmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        if (nameCmp !== 0) return nameCmp
        const aTime = (a.isChecked ? a.checkedAt : a.updatedAt) ? new Date((a.isChecked ? a.checkedAt : a.updatedAt) || '').getTime() : 0
        const bTime = (b.isChecked ? b.checkedAt : b.updatedAt) ? new Date((b.isChecked ? b.checkedAt : b.updatedAt) || '').getTime() : 0
        return bTime - aTime
      })
      return { category, items: group, allChecked: group.length > 0 && group.every((item) => item.isChecked), order }
    })

    return groups
      .filter((group) => group.items.length > 0)
      .sort((a, b) => {
        if (a.allChecked !== b.allChecked) return a.allChecked ? 1 : -1
        return a.order - b.order
      })
      .map(({ category, items }) => ({ category, items }))
  }, [items, nowMs])

  useLayoutEffect(() => {
    if (pendingScrollTopRef.current == null || !listScrollRef.current) return
    listScrollRef.current.scrollTop = pendingScrollTopRef.current
    pendingScrollTopRef.current = null
  }, [groupedVisibleItems, loading])

  useEffect(() => {
    const el = listScrollRef.current
    if (!el) return
    const onScroll = () => {
      userHasScrolledListRef.current = true
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  async function loadGroceries(options?: { silent?: boolean; preserveScroll?: boolean; keepAnchorUnlessUserScrolled?: boolean }) {
    const generation = ++groceryRequestGenerationRef.current
    const silent = !!options?.silent || !!options?.preserveScroll
    if (options?.preserveScroll || (options?.keepAnchorUnlessUserScrolled && !userHasScrolledListRef.current)) {
      pendingScrollTopRef.current = listScrollRef.current?.scrollTop ?? null
    }
    if (!activeDeviceId) {
      setItems([])
      setSuggestions([])
      return
    }

    if (!silent && !firstGrocerySnapshot) setLoading(true)
    try {
      // Prewarming a hidden tab is strictly read-only. Expired-item cleanup
      // retains its existing behavior when the user actually opens Groceries.
      if (isActive && !showingSavedGroceries) {
        const cleanupCutoffIso = groceryCheckedExpiryCutoffIso()
        const { error: cleanupError } = await supabase
          .from('grocery_items')
          .delete()
          .eq('device_id', activeDeviceId)
          .eq('is_checked', true)
          .lte('checked_at', cleanupCutoffIso)

        if (cleanupError) {
          console.error('Failed to cleanup expired checked grocery items before loading', { error: cleanupError })
        }
      }

      const { data, error } = await supabase
        .from('grocery_items')
        .select('id, name, quantity, amount, unit, category, is_checked, checked_at, updated_at')
        .eq('device_id', activeDeviceId)
        .order('updated_at', { ascending: false })

      if (generation !== groceryRequestGenerationRef.current) return
      if (error) {
        if (!silent && !firstGrocerySnapshot) alert(error.message)
        // Keep saved groceries visible when offline or a fetch fails.
        return
      }

      const parsed: GroceryItem[] = (data || [])
        .map((row: any) => groceryItemFromRow(row))
        .filter((item): item is GroceryItem => !!item && !groceryCheckedItemIsExpired(item, Date.now()))
      setItems(parsed)
      setShowingSavedGroceries(false)
      writeTabSnapshot(window.localStorage, userId, activeDeviceId, 'groceries', 'list', {kind:'list',items:parsed})
    } finally {
      if (generation === groceryRequestGenerationRef.current && !silent) setLoading(false)
    }
  }

  async function loadHistory() {
    if (!activeDeviceId) {
      setSuggestions([])
      return
    }

    // Supabase's default result cap and the former top-50 limit could hide
    // newly added, infrequently used products. Fetch the entire saved history.
    const pageSize = 500
    const historyRows: Array<{ name: string | null; usage_count: number | null; last_used_at: string | null; category: string | null }> = []
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from('grocery_item_history')
        .select('name, usage_count, last_used_at, category')
        .eq('device_id', activeDeviceId)
        .order('last_used_at', { ascending: false })
        .order('name', { ascending: true })
        .range(offset, offset + pageSize - 1)

      if (error) {
        console.error('Failed to load grocery suggestions', { error })
        return
      }
      historyRows.push(...(data || []))
      if ((data || []).length < pageSize) break
    }

    const parsed: GrocerySuggestion[] = historyRows.map((row) => ({
      name: String(row.name ?? '').trim(),
      usageCount: Math.max(1, Number(row.usage_count ?? 1) || 1),
      lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
      category: asGroceryCategory(row.category),
    }))
    setSuggestions(mergeGrocerySuggestionsByExactKey(parsed.filter((x) => x.name)))
  }

  useEffect(() => {
    loadGroceries({ silent: !isActive })
    loadHistory()
    // Separate activation effect silently refreshes mounted tab state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId])

  // A prewarmed tab fetches data once; background realtime subscriptions are
  // established only while someone is actively viewing the grocery list.

  useEffect(() => {
    if (!isActive || !activeDeviceId) return

    const removeItemFromState = (itemId: string | null | undefined) => {
      if (!itemId) return
      setItems((prev) => prev.filter((item) => item.id !== itemId))
    }

    const logRealtime = (payload: any, reloadCalled: boolean, reason: string) => {
      if (process.env.NODE_ENV === 'production') return
      console.debug('[groceries realtime]', {
        eventType: payload?.eventType ?? null,
        table: payload?.table ?? null,
        oldRow: payload?.old ?? null,
        newRow: payload?.new ?? null,
        reloadGroceriesCalled: reloadCalled,
        reason,
      })
    }

    const scheduleReload = (reason: string, payload?: any) => {
      if (Date.now() < suppressRealtimeUntilRef.current) {
        logRealtime(payload, false, `${reason}-suppressed-local-save`)
        return
      }
      logRealtime(payload, true, reason)
      if (reloadTimerRef.current != null) return
      reloadTimerRef.current = window.setTimeout(() => {
        reloadTimerRef.current = null
        loadGroceries({ silent: true, preserveScroll: true })
      }, 150)
    }

    if (realtimeChannelRef.current) {
      supabase.removeChannel(realtimeChannelRef.current)
      realtimeChannelRef.current = null
    }

    const channel = supabase
      .channel(`grocery-items:${activeDeviceId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'grocery_items',
          filter: `device_id=eq.${activeDeviceId}`,
        },
        (payload) => {
          const newRow = (payload as { new?: any })?.new
          const nextItem = groceryItemFromRow(newRow)
          if (nextItem) {
            upsertItemInState(nextItem)
            logRealtime(payload, false, 'insert-local-upsert')
            return
          }
          scheduleReload('insert-fallback', payload)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'grocery_items',
          filter: `device_id=eq.${activeDeviceId}`,
        },
        (payload) => {
          const newRow = (payload as { new?: any })?.new
          const newId = newRow?.id ? String(newRow.id) : null
          if (isRemovedRow(newRow)) {
            removeItemFromState(newId)
            logRealtime(payload, false, 'update-removed-local-delete')
            return
          }
          const nextItem = groceryItemFromRow(newRow)
          if (nextItem) {
            upsertItemInState(nextItem)
            logRealtime(payload, false, 'update-local-upsert')
            return
          }
          scheduleReload('update-fallback', payload)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'grocery_items',
        },
        (payload) => {
          const oldRow = (payload as { old?: { id?: string | null; device_id?: string | null } })?.old
          if (!oldRow) {
            logRealtime(payload, false, 'delete-missing-old-row')
            return
          }
          if (oldRow.device_id && oldRow.device_id !== activeDeviceId) {
            logRealtime(payload, false, 'delete-other-device')
            return
          }
          removeItemFromState(oldRow.id ? String(oldRow.id) : null)
          if (!oldRow.device_id || oldRow.device_id === activeDeviceId) {
            scheduleReload('delete', payload)
          }
        }
      )
      .subscribe()

    realtimeChannelRef.current = channel

    return () => {
      if (reloadTimerRef.current != null) {
        window.clearTimeout(reloadTimerRef.current)
        reloadTimerRef.current = null
      }
      supabase.removeChannel(channel)
      if (realtimeChannelRef.current === channel) {
        realtimeChannelRef.current = null
      }
    }
    // The realtime subscription is deliberately scoped to frame and visibility.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId, isActive, groceryItemFromRow, upsertItemInState])

  useEffect(() => {
    return () => {
      if (reloadTimerRef.current != null) {
        window.clearTimeout(reloadTimerRef.current)
        reloadTimerRef.current = null
      }
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current)
        realtimeChannelRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const refreshNow = () => setNowMs(Date.now())
    const handle = window.setInterval(refreshNow, 60_000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshNow()
    }
    window.addEventListener('focus', refreshNow)
    window.addEventListener('pageshow', refreshNow)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.clearInterval(handle)
      window.removeEventListener('focus', refreshNow)
      window.removeEventListener('pageshow', refreshNow)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    const groceryExpiryTimes = items
      .map((item) => groceryCheckedExpiresAtMs(item))
      .filter((value): value is number => value != null)
    const dinnerExpiryTimes = dinnerPlanDays
      .flatMap((day) => day.items.map((item) => dinnerPlanItemCheckedExpiresAtMs(item)))
      .filter((value): value is number => value != null)
    const nextExpiryMs = [...groceryExpiryTimes, ...dinnerExpiryTimes]
      .reduce<number | null>((soonest, expiresAtMs) => (soonest == null || expiresAtMs < soonest ? expiresAtMs : soonest), null)

    if (nextExpiryMs == null) return

    const delayMs = Math.max(0, nextExpiryMs - Date.now()) + 250
    const handle = window.setTimeout(() => setNowMs(Date.now()), delayMs)
    return () => window.clearTimeout(handle)
  }, [items, dinnerPlanDays])

  useEffect(() => {
    if (!isActive || showingSavedGroceries || !activeDeviceId) return

    const expiredMainIds = items
      .filter((item) => groceryCheckedItemIsExpired(item, nowMs))
      .map((item) => item.id)
      .filter((id) => !isDinnerVirtualId(id))

    if (expiredMainIds.length > 0) {
      const cutoffIso = groceryCheckedExpiryCutoffIso(nowMs)
      setItems((prev) => prev.filter((item) => !expiredMainIds.includes(item.id)))
      void supabase
        .from('grocery_items')
        .delete()
        .in('id', expiredMainIds)
        .eq('is_checked', true)
        .lte('checked_at', cutoffIso)
        .then(({ error }) => {
          if (error) {
            console.error('Failed to auto-remove expired checked grocery items', { error, expiredMainIds })
            void loadGroceries({ silent: true, preserveScroll: true })
          }
        })
    }

  }, [activeDeviceId, isActive, showingSavedGroceries, items, nowMs, loadGroceries])

  useEffect(() => {
    if (!isActive || showingSavedGroceries || !activeDeviceId) return

    const cleanedDinnerPlanDays = stripExpiredDinnerPlanItems(dinnerPlanDays, nowMs)
    const beforeCount = dinnerPlanDays.reduce((count, day) => count + day.items.length, 0)
    const afterCount = cleanedDinnerPlanDays.reduce((count, day) => count + day.items.length, 0)
    if (beforeCount === afterCount) return

    setDinnerPlanDays(cleanedDinnerPlanDays)

    const deleteDates = DINNER_PLAN_DAY_ORDER.map((day) => isoDateForDinnerDay(day, dinnerPlanWeekOffset))
    void (async () => {
      const { error: deleteError } = await supabase
        .from('dinner_plan_days')
        .delete()
        .eq('device_id', activeDeviceId)
        .in('date', deleteDates)
      if (deleteError) {
        console.error('Failed to clear expired checked dinner plan items', { deleteError })
        return
      }

      const payload = cleanedDinnerPlanDays
        .filter((day) => day.title || day.items.length > 0)
        .map((day) => ({
          device_id: activeDeviceId,
          date: isoDateForDinnerDay(day.day, dinnerPlanWeekOffset),
          title: day.title || dinnerPlanDayLabel('en', day.day),
          note: JSON.stringify(day.items),
        }))
      if (payload.length <= 0) return

      const { error } = await supabase.from('dinner_plan_days').upsert(payload, { onConflict: 'device_id,date' })
      if (error) console.error('Failed to persist expired checked dinner plan cleanup', { error })
    })()
  }, [activeDeviceId, isActive, showingSavedGroceries, dinnerPlanDays, dinnerPlanWeekOffset, nowMs])


  const fetchDinnerPlanDays = useCallback(async (weekOffset: DinnerPlanWeekOffset): Promise<DinnerPlanDay[]> => {
    if (!activeDeviceId) return defaultDinnerPlanDays()
    const { data, error } = await supabase
      .from('dinner_plan_days')
      .select('date,title,note')
      .eq('device_id', activeDeviceId)
      .in('date', DINNER_PLAN_DAY_ORDER.map((day) => isoDateForDinnerDay(day, weekOffset)))
    if (error) throw error
    const byDay = new Map<DinnerPlanDay['day'], { title: string; items: DinnerPlanDay['items'] }>()
    for (const row of data ?? []) {
      const day = dinnerDayFromIsoDate(String(row.date))
      if (!day) continue
      byDay.set(day, {
        title: String(row.title ?? '').trim(),
        items: parseDinnerItemsNote(row.note),
      })
    }
    const loadedDays = DINNER_PLAN_DAY_ORDER.map((day) => ({ day, title: byDay.get(day)?.title ?? '', items: byDay.get(day)?.items ?? [] }))
    return stripExpiredDinnerPlanItems(sanitizeDinnerPlanDays(loadedDays))
  }, [activeDeviceId])

  const loadDinnerPlan = useCallback(async (weekOffset: DinnerPlanWeekOffset = dinnerPlanWeekOffset): Promise<DinnerPlanDay[]> => {
    const generation = ++dinnerRequestGenerationRef.current
    try {
      const normalizedDays = await fetchDinnerPlanDays(weekOffset)
      if (generation !== dinnerRequestGenerationRef.current) return normalizedDays
      setDinnerPlanWeekOffset(weekOffset)
      setDinnerPlanDays(normalizedDays)
      if (activeDeviceId && userId) {
        writeTabSnapshot(window.localStorage, userId, activeDeviceId, 'groceries', `dinner-${weekOffset}`, {kind:'dinner',days:normalizedDays})
      }
      return normalizedDays
    } catch {
      // A disconnected device should keep displaying the saved dinner plan.
      return dinnerPlanDaysRef.current
    }
  }, [activeDeviceId, userId, dinnerPlanWeekOffset, fetchDinnerPlanDays])

  useEffect(() => {
    loadDinnerPlan()
  }, [loadDinnerPlan])

  useEffect(() => {
    const reentered = isActive && !wasActiveRef.current
    wasActiveRef.current = isActive
    if (reentered) {
      // Show the retained content immediately; silently fetch any updates
      // made on another device while this tab was hidden.
      void loadGroceries({ silent: true, preserveScroll: true })
      void loadDinnerPlan()
    }
    // Load functions intentionally use the current device's component closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive])

  useEffect(() => {
    if (!isActive || !activeDeviceId) return
    if (dinnerRealtimeChannelRef.current) {
      supabase.removeChannel(dinnerRealtimeChannelRef.current)
      dinnerRealtimeChannelRef.current = null
    }
    const channel = supabase
      .channel(`dinner-plan:${activeDeviceId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dinner_plan_days', filter: `device_id=eq.${activeDeviceId}` }, () => {
        if (dinnerPlanOpen) return
        loadDinnerPlan()
      })
      .subscribe()
    dinnerRealtimeChannelRef.current = channel
    return () => {
      supabase.removeChannel(channel)
      if (dinnerRealtimeChannelRef.current === channel) dinnerRealtimeChannelRef.current = null
    }
  }, [activeDeviceId, isActive, dinnerPlanOpen, loadDinnerPlan])

  useEffect(() => {
    if (!activeDeviceId || !isActive) {
      setDinnerPlanLockedByOtherUser(false)
      return
    }
    if (dinnerLockChannelRef.current) {
      supabase.removeChannel(dinnerLockChannelRef.current)
      dinnerLockChannelRef.current = null
    }
    const channel = supabase.channel(`dinner-plan-lock:${activeDeviceId}`)
    const updateLockedState = () => {
      const state = channel.presenceState<{ clientId?: string; isEditingDinnerPlan?: boolean }>()
      const othersEditing = Object.values(state)
        .flat()
        .some((presence) => presence?.clientId !== dinnerLockClientIdRef.current && presence?.isEditingDinnerPlan)
      setDinnerPlanLockedByOtherUser(othersEditing)
    }
    channel
      .on('presence', { event: 'sync' }, updateLockedState)
      .subscribe(async (status) => {
        if (status !== 'SUBSCRIBED') return
        await channel.track({
          clientId: dinnerLockClientIdRef.current,
          isEditingDinnerPlan: dinnerPlanOpenRef.current,
        })
        updateLockedState()
      })
    dinnerLockChannelRef.current = channel
    return () => {
      supabase.removeChannel(channel)
      if (dinnerLockChannelRef.current === channel) dinnerLockChannelRef.current = null
    }
  }, [activeDeviceId, isActive])

  useEffect(() => {
    const channel = dinnerLockChannelRef.current
    if (!channel) return
    void channel.track({
      clientId: dinnerLockClientIdRef.current,
      isEditingDinnerPlan: dinnerPlanOpen,
    })
  }, [dinnerPlanOpen])


  useEffect(() => {
    if (!dinnerPlanOpen || !dinnerPlanLockedByOtherUser) return
    setDinnerPlanOpen(false)
    void loadDinnerPlan()
  }, [dinnerPlanLockedByOtherUser, dinnerPlanOpen, loadDinnerPlan])

  const hasDinnerPlan = useMemo(() => dinnerPlanDays.some((x) => x.title || x.items.length > 0), [dinnerPlanDays])
  const dinnerPlanOtherItems = useMemo(
    () => dinnerPlanDays.flatMap((d) => d.items).filter((x) => x.category === 'other'),
    [dinnerPlanDays]
  )
  const plannedNameSet = useMemo(() => new Set(dinnerPlanDays.flatMap((d) => d.items.map((i) => i.name.trim().toLowerCase())).filter(Boolean)), [dinnerPlanDays])
  const uncategorizedMainItems = useMemo(
    () =>
      groupedVisibleItems
        .map((g) => ({ ...g, items: g.items.filter((it) => !plannedNameSet.has(it.name.trim().toLowerCase())) }))
        .filter((g) => g.items.length > 0),
    [groupedVisibleItems, plannedNameSet]
  )
  const dinnerPlanGroupedItems = useMemo(() => {
    const byCategory = new Map<GroceryCategory, GroceryItem[]>()
    for (const c of GROCERY_CATEGORY_LIST_ORDER) byCategory.set(c, [])
    const aggregate = new Map<string, { name: string; category: GroceryCategory; quantity: number; isChecked: boolean; checkedAt: string | null; updatedAt: string | null }>()
    for (const day of dinnerPlanDays) {
      for (const item of day.items) {
        const key = `${item.category}__${item.name.trim().toLowerCase()}`
        const existing = aggregate.get(key)
        if (existing) {
          existing.quantity += item.quantity
          existing.isChecked = existing.isChecked && item.isChecked
          if (!existing.checkedAt || (item.checkedAt && item.checkedAt > existing.checkedAt)) existing.checkedAt = item.checkedAt
        } else {
          aggregate.set(key, { ...item })
        }
      }
    }
    for (const entry of aggregate.values()) {
      const groceryItem: GroceryItem = { id: `dinner-${entry.category}-${entry.name}`, ...entry, amount: null, unit: null }
      if (!groceryIsVisible(groceryItem, nowMs)) continue
      const list = byCategory.get(entry.category) || []
      list.push(groceryItem)
      byCategory.set(entry.category, list)
    }
    return GROCERY_CATEGORY_LIST_ORDER.map((category) => ({ category, items: byCategory.get(category) || [] })).filter((g) => g.items.length > 0)
  }, [dinnerPlanDays, nowMs])
  const groupsForDisplay = useMemo(() => {
    const sortGroups = (groups: Array<{ category: GroceryCategory; items: GroceryItem[] }>) =>
      groups
        .map((group) => ({
          ...group,
          allChecked: group.items.length > 0 && group.items.every((item) => item.isChecked),
          order: GROCERY_CATEGORY_LIST_ORDER.indexOf(group.category),
        }))
        .sort((a, b) => {
          if (a.allChecked !== b.allChecked) return a.allChecked ? 1 : -1
          return a.order - b.order
        })
        .map(({ category, items }) => ({ category, items }))

    if (!hasDinnerPlan) return sortGroups(groupedVisibleItems)
    const base = uncategorizedMainItems.map((g) => ({ ...g, items: [...g.items] }))
    for (const dGroup of dinnerPlanGroupedItems) {
      const target = base.find((g) => g.category === dGroup.category)
      if (target) target.items = [...target.items, ...dGroup.items]
      else base.push({ category: dGroup.category, items: [...dGroup.items] })
    }
    return sortGroups(base.filter((g) => g.items.length > 0))
  }, [hasDinnerPlan, groupedVisibleItems, uncategorizedMainItems, dinnerPlanGroupedItems])

  async function rememberHistoryItem(name: string, category: GroceryCategory, nowIso = new Date().toISOString()) {
    if (!activeDeviceId) return
    const normalizedName = name.trim().replace(/\s+/g, ' ')
    const normalizedKey = normalizeGrocerySuggestionKey(normalizedName)
    if (!normalizedKey) return

    const { data: historyRows, error: lookupError } = await supabase
      .from('grocery_item_history')
      .select('id, name, usage_count, last_used_at')
      .eq('device_id', activeDeviceId)
      .limit(200)

    if (lookupError) {
      alert(lookupError.message)
      return
    }

    const matchingRows = ((historyRows || []) as GroceryHistoryRow[]).filter((row) => normalizeGrocerySuggestionKey(String(row.name ?? '')) === normalizedKey)
    const existingHistory = matchingRows.sort((a, b) => {
      const aTime = a.last_used_at ? new Date(a.last_used_at).getTime() : 0
      const bTime = b.last_used_at ? new Date(b.last_used_at).getTime() : 0
      return bTime - aTime
    })[0]

    if (existingHistory?.id) {
      await supabase
        .from('grocery_item_history')
        .update({
          name: normalizedName,
          usage_count: Math.max(1, Number(existingHistory.usage_count ?? 1) || 1) + 1,
          last_used_at: nowIso,
          category,
        })
        .eq('id', existingHistory.id)

      const duplicateIds = matchingRows.map((row) => row.id).filter((id) => id && id !== existingHistory.id)
      if (duplicateIds.length > 0) {
        await supabase
          .from('grocery_item_history')
          .delete()
          .in('id', duplicateIds)
      }
      return
    }

    await supabase
      .from('grocery_item_history')
      .insert({
        device_id: activeDeviceId,
        name: normalizedName,
        usage_count: 1,
        last_used_at: nowIso,
        category,
      })
  }


  async function recordGroceryPurchaseInsight(name: string, quantity: number, category: GroceryCategory) {
    if (!activeDeviceId) return
    const normalizedName = name.trim()
    if (!normalizedName) return

    const { error } = await supabase.rpc('record_grocery_purchase', {
      device_id: activeDeviceId,
      item_name: normalizedName,
      qty: Math.max(1, Number(quantity) || 1),
      category,
    })

    if (error) console.error('Failed to record grocery purchase insight', { error, item: { name: normalizedName, quantity, category } })
  }

  async function markGroceryProbablyOutInsight(name: string) {
    if (!activeDeviceId) return
    const normalizedName = name.trim()
    if (!normalizedName) return

    const { error } = await supabase.rpc('mark_grocery_item_probably_out', {
      device_id: activeDeviceId,
      item_name: normalizedName,
    })

    if (error) console.error('Failed to mark grocery item probably out', { error, item: { name: normalizedName } })
  }



  async function syncMainGroceriesFromDinnerPlan(days: DinnerPlanDay[]) {
    if (!activeDeviceId) return

    const aggregate = new Map<string, { name: string; category: GroceryCategory; quantity: number }>()
    const checkedItems = new Map<string, { name: string; category: GroceryCategory }>()
    for (const day of days) {
      for (const item of day.items) {
        const normalizedName = item.name.trim()
        if (!normalizedName) continue
        const key = `${item.category}__${normalizedName.toLowerCase()}`
        if (item.isChecked) {
          checkedItems.set(key, { name: normalizedName, category: item.category })
          continue
        }
        const existing = aggregate.get(key)
        if (existing) existing.quantity += Math.max(1, item.quantity)
        else aggregate.set(key, { name: normalizedName, category: item.category, quantity: Math.max(1, item.quantity) })
      }
    }

    for (const [key, item] of checkedItems.entries()) {
      if (aggregate.has(key)) continue
      const { error } = await supabase
        .from('grocery_items')
        .delete()
        .eq('device_id', activeDeviceId)
        .ilike('name', item.name)
        .eq('category', item.category)
      if (error) console.error('Failed to remove checked dinner item from main grocery list', { error, item })
    }

    for (const item of aggregate.values()) {
      const { data: existing, error: existingError } = await supabase
        .from('grocery_items')
        .select('id, quantity')
        .eq('device_id', activeDeviceId)
        .ilike('name', item.name)
        .eq('category', item.category)
        .limit(1)
        .maybeSingle()

      if (existingError) {
        console.error('Failed to read existing grocery item for dinner sync', { existingError, item })
        continue
      }

      if (existing?.id) {
        const { error: updateError } = await supabase
          .from('grocery_items')
          .update({ quantity: Math.max(Number(existing.quantity ?? 1) || 1, item.quantity), updated_at: new Date().toISOString() })
          .eq('id', existing.id)
        if (updateError) console.error('Failed to update grocery item from dinner sync', { updateError, item })
        else void markGroceryProbablyOutInsight(item.name)
      } else {
        const { error: insertError } = await supabase
          .from('grocery_items')
          .insert({
            device_id: activeDeviceId,
            name: item.name,
            quantity: item.quantity,
            category: item.category,
            is_checked: false,
            checked_at: null,
          })
        if (insertError) console.error('Failed to insert grocery item from dinner sync', { insertError, item })
        else void markGroceryProbablyOutInsight(item.name)
      }
    }

    await loadGroceries({ silent: true, keepAnchorUnlessUserScrolled: true })
  }
  async function persistDinnerPlan(
    next: DinnerPlanDay[],
    weekOffset: DinnerPlanWeekOffset = dinnerPlanWeekOffset,
    options: { syncGroceries?: boolean } = {},
  ) {
    const normalized = stripExpiredDinnerPlanItems(sanitizeDinnerPlanDays(next))
    const prevByKey = new Map<string, DinnerPlanDay['items'][number]>()
    for (const day of dinnerPlanDays) {
      for (const item of day.items) prevByKey.set(`${day.day}__${item.category}__${item.name.trim().toLowerCase()}`, item)
    }
    const nextByKey = new Map<string, DinnerPlanDay['items'][number]>()
    for (const day of normalized) {
      for (const item of day.items) nextByKey.set(`${day.day}__${item.category}__${item.name.trim().toLowerCase()}`, item)
    }
    const removedItems = [...prevByKey.entries()]
      .filter(([key]) => !nextByKey.has(key))
      .map(([, item]) => item)
    const addedItems = [...nextByKey.entries()]
      .filter(([key]) => !prevByKey.has(key))
      .map(([, item]) => item)

    setDinnerPlanDays(normalized)
    if (!activeDeviceId) return

    const deleteDates = DINNER_PLAN_DAY_ORDER.map((day) => isoDateForDinnerDay(day, weekOffset))
    const { error: deleteError } = await supabase
      .from('dinner_plan_days')
      .delete()
      .eq('device_id', activeDeviceId)
      .in('date', deleteDates)
    if (deleteError) console.error('Failed to clear dinner plan days', { deleteError })

    const payload = normalized
      .filter((d) => d.title || d.items.length > 0)
      .map((d) => ({
        device_id: activeDeviceId,
        date: isoDateForDinnerDay(d.day, weekOffset),
        title: d.title || dinnerPlanDayLabel('en', d.day),
        note: JSON.stringify(d.items),
      }))
    if (payload.length > 0) {
      const { error } = await supabase.from('dinner_plan_days').upsert(payload, { onConflict: 'device_id,date' })
      if (error) console.error('Failed to persist dinner plan', { error })
    }

    if (options.syncGroceries === false) return

    // Keep dinner-plan save snappy for the active editor by moving heavy grocery/history sync
    // to background work after the core dinner_plan_days write has completed.
    void (async () => {
      if (addedItems.length > 0) {
        const historySeen = new Set<string>()
        const nowIso = new Date().toISOString()
        for (const item of addedItems) {
          const historyKey = `${item.name.trim().toLowerCase()}__${item.category}`
          if (historySeen.has(historyKey)) continue
          historySeen.add(historyKey)
          await rememberHistoryItem(item.name, item.category, nowIso)
        }
        await loadHistory()
      }

      if (removedItems.length > 0) {
        for (const item of removedItems) {
          const { error } = await supabase
            .from('grocery_items')
            .delete()
            .eq('device_id', activeDeviceId)
            .ilike('name', item.name.trim())
            .eq('category', item.category)
          if (error) console.error('Failed to remove dinner item from main list', { error, item })
        }
      }

      await syncMainGroceriesFromDinnerPlan(normalized)
    })()
  }
  function isDinnerVirtualId(id: string) {
    return id.startsWith('dinner-')
  }
  function findDinnerTarget(item: GroceryItem) {
    for (const day of dinnerPlanDays) {
      const idx = day.items.findIndex((x) => x.name.trim().toLowerCase() === item.name.trim().toLowerCase() && x.category === item.category)
      if (idx >= 0) return { day: day.day, idx }
    }
    return null
  }

  function toggleDinnerItem(dayKey: DinnerPlanDay['day'], itemIndex: number) {
    const nowIso = new Date().toISOString()
    const next = dinnerPlanDays.map((day) => {
      if (day.day !== dayKey) return day
      return {
        ...day,
        items: day.items.map((item, idx) => idx === itemIndex ? { ...item, isChecked: !item.isChecked, checkedAt: !item.isChecked ? nowIso : null, updatedAt: nowIso } : item),
      }
    })
    void persistDinnerPlan(next)
  }

  function adjustDinnerItemQty(dayKey: DinnerPlanDay['day'], itemIndex: number, delta: number) {
    const day = dinnerPlanDays.find((x) => x.day === dayKey)
    const current = day?.items[itemIndex]
    if (delta < 0 && current && current.quantity <= 1) {
      const confirmed = window.confirm(language === 'no' ? 'Fjerne denne varen fra listen?' : 'Remove this item from the list?')
      if (!confirmed) return
    }
    const next = dinnerPlanDays.map((day) => {
      if (day.day !== dayKey) return day
      const items = day.items
        .map((item, idx) => idx === itemIndex ? { ...item, quantity: Math.max(0, item.quantity + delta), updatedAt: new Date().toISOString() } : item)
        .filter((item) => item.quantity > 0)
      return { ...day, items }
    })
    void persistDinnerPlan(next)
  }

  async function addItem(name: string, quantity: number, category: GroceryCategory) {
    const normalizedName = name.trim().replace(/\s+/g, ' ')
    if (!normalizedName || !activeDeviceId) return
    setAddError(null)
    suppressRealtimeUntilRef.current = Date.now() + 1200
    try {
      await addGroceryItemsCanonical(supabase, activeDeviceId, [{ name: normalizedName, quantity, category }], crypto.randomUUID())
      trackProductEvent({ event: 'grocery_item_added', surface: 'groceries', source: 'manual' })
      await loadGroceries({ silent: true, preserveScroll: true })
      await loadHistory()
    } catch {
      await loadGroceries({ silent: true, preserveScroll: true }).catch(() => undefined)
      await loadHistory().catch(() => undefined)
      setAddError(language === 'no' ? 'Kunne ikke legge til varen. Prøv igjen.' : "Couldn't add item. Try again.")
      throw new Error('grocery_add_failed')
    }
  }

  async function addRecipeItems(recipeItems: Array<GroceryRecipeItem & { category: string }>) {
    if (!activeDeviceId) return
    const working = items.filter((item) => !isDinnerVirtualId(item.id) && groceryIsVisible(item, Date.now())).map((item) => ({ ...item }))
    const { data: authData } = await supabase.auth.getUser()
    let firstError: string | null = null
    for (const incoming of recipeItems) {
      const decision = recipeMergeDecision(working, incoming)
      if (decision.type === 'merge') {
        const existing = working[decision.index]
        const { error } = await supabase.from('grocery_items').update({ quantity: decision.quantity, amount: decision.amount, unit: decision.unit, is_checked: false, checked_at: null }).eq('id', existing.id)
        if (error) { firstError ??= error.message; continue }
        working[decision.index] = { ...existing, quantity: decision.quantity, amount: decision.amount, unit: decision.unit, isChecked: false, checkedAt: null }
      } else {
        const { data, error } = await supabase.from('grocery_items').insert({ device_id: activeDeviceId, created_by: authData.user?.id ?? null, name: incoming.name, quantity: incoming.quantity, amount: incoming.amount, unit: incoming.unit, category: asGroceryCategory(incoming.category), is_checked: false, checked_at: null }).select('id, name, quantity, amount, unit, category, is_checked, checked_at, updated_at').single()
        if (error) { firstError ??= error.message; continue }
        const inserted = groceryItemFromRow(data)
        if (inserted) working.push(inserted)
      }
      await rememberHistoryItem(incoming.name, asGroceryCategory(incoming.category))
    }
    await loadGroceries({ silent: true, preserveScroll: true })
    await loadHistory()
    if (firstError) throw new Error(firstError)
  }


  function setMatchingDinnerPlanItemsChecked(item: GroceryItem, nextChecked: boolean, checkedAtIso: string | null) {
    const itemName = item.name.trim().toLowerCase()
    if (!itemName) return

    let changed = false
    const next = dinnerPlanDays.map((day) => {
      let dayChanged = false
      const nextItems = day.items.map((dinnerItem) => {
        const isMatch = dinnerItem.name.trim().toLowerCase() === itemName && dinnerItem.category === item.category
        if (!isMatch || dinnerItem.isChecked === nextChecked) return dinnerItem
        changed = true
        dayChanged = true
        return {
          ...dinnerItem,
          isChecked: nextChecked,
          checkedAt: nextChecked ? checkedAtIso : null,
          updatedAt: checkedAtIso ?? new Date().toISOString(),
        }
      })
      return dayChanged ? { ...day, items: nextItems } : day
    })

    if (!changed) return
    void persistDinnerPlan(next, dinnerPlanWeekOffset, { syncGroceries: false })
  }

  async function toggleChecked(item: GroceryItem) {
    if (showingSavedGroceries) return
    if (isDinnerVirtualId(item.id)) {
      const nextChecked = !item.isChecked
      const nowIso = new Date().toISOString()
      const next = dinnerPlanDays.map((day) => ({
        ...day,
        items: day.items.map((x) => x.name.trim().toLowerCase() === item.name.trim().toLowerCase() && x.category === item.category ? { ...x, isChecked: nextChecked, checkedAt: nextChecked ? nowIso : null, updatedAt: nowIso } : x),
      }))
      void persistDinnerPlan(next)
      if (nextChecked) void recordGroceryPurchaseInsight(item.name, item.quantity, item.category)
      return
    }
    const nextChecked = !item.isChecked
    const nowIso = new Date().toISOString()
    pendingScrollTopRef.current = listScrollRef.current?.scrollTop ?? null

    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id
          ? {
              ...x,
              isChecked: nextChecked,
              checkedAt: nextChecked ? nowIso : null,
              updatedAt: nowIso,
            }
          : x
      )
    )

    const { error } = await supabase
      .from('grocery_items')
      .update({
        is_checked: nextChecked,
        checked_at: nextChecked ? nowIso : null,
      })
      .eq('id', item.id)

    if (error) {
      alert(error.message)
      await loadGroceries({ preserveScroll: true })
      return
    }

    setMatchingDinnerPlanItemsChecked(item, nextChecked, nextChecked ? nowIso : null)
    if (nextChecked) void recordGroceryPurchaseInsight(item.name, item.quantity, item.category)
  }

  async function adjustQuantity(item: GroceryItem, delta: number) {
    if (showingSavedGroceries) return
    if (isDinnerVirtualId(item.id)) {
      const target = findDinnerTarget(item)
      if (!target) return
      if (delta < 0 && item.quantity <= 1) {
        const confirmed = window.confirm(language === 'no' ? 'Fjerne denne varen fra listen?' : 'Remove this item from the list?')
        if (!confirmed) return
      }
      const next = dinnerPlanDays.map((day) => {
        if (day.day !== target.day) return day
        const items = day.items
          .map((x, idx) => idx === target.idx ? { ...x, quantity: Math.max(0, x.quantity + delta), updatedAt: new Date().toISOString() } : x)
          .filter((x) => x.quantity > 0)
        return { ...day, items }
      })
      void persistDinnerPlan(next)
      return
    }
    if (delta < 0 && item.quantity === 1) {
      const confirmed = window.confirm(language === 'no' ? 'Fjerne denne varen fra listen?' : 'Remove this item from the list?')
      if (!confirmed) return

      setItems((prev) => prev.filter((x) => x.id !== item.id))
      const { error: deleteError } = await supabase
        .from('grocery_items')
        .delete()
        .eq('id', item.id)

      if (deleteError) {
        alert(deleteError.message)
        await loadGroceries({ silent: true, preserveScroll: true })
      }
      return
    }

    const nextQty = Math.max(1, item.quantity + delta)
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, quantity: nextQty, updatedAt: new Date().toISOString() } : x)))

    const { error } = await supabase
      .from('grocery_items')
      .update({
        quantity: nextQty,
      })
      .eq('id', item.id)

    if (error) {
      alert(error.message)
      await loadGroceries({ silent: true, preserveScroll: true })
    }
  }

  async function updateItem(id: string, name: string, quantity: number, category: GroceryCategory, measurement?: { amount: number; unit: string }) {
    if (!activeDeviceId) return
    const normalizedName = name.trim()
    if (!normalizedName) return
    const nowIso = new Date().toISOString()
    const edit = groceryItemEditPayload(normalizedName, quantity, category, measurement)
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, ...edit, updatedAt: nowIso }
          : item
      )
    )
    suppressRealtimeUntilRef.current = Date.now() + 1200

    const { error } = await supabase
      .from('grocery_items')
      .update({
        ...edit,
      })
      .eq('id', id)

    if (error) {
      alert(error.message)
      await loadGroceries({ silent: true, preserveScroll: true })
      return
    }

    await rememberHistoryItem(normalizedName, category, nowIso)


    await loadHistory()
  }

  async function deleteHistorySuggestion(name: string) {
    if (!activeDeviceId) return
    const normalizedKey = normalizeGrocerySuggestionKey(name)
    if (!normalizedKey) return

    const { data: historyRows, error: lookupError } = await supabase
      .from('grocery_item_history')
      .select('id, name')
      .eq('device_id', activeDeviceId)
      .limit(200)

    if (lookupError) {
      alert(lookupError.message)
      return
    }

    const idsToDelete = ((historyRows || []) as GroceryHistoryRow[])
      .filter((row) => normalizeGrocerySuggestionKey(String(row.name ?? '')) === normalizedKey)
      .map((row) => row.id)
      .filter(Boolean)

    if (idsToDelete.length > 0) {
      const { error } = await supabase
        .from('grocery_item_history')
        .delete()
        .in('id', idsToDelete)

      if (error) {
        alert(error.message)
        return
      }
    }

    await loadHistory()
  }

  return (
    <>
    {showingSavedGroceries && (
      <div role="status" className="text-[11px] text-[color:var(--fg-45)]">{language === 'no' ? 'Lagret handleliste · oppdateres' : 'Saved grocery list · refreshing'}</div>
    )}
    <div className="h-full flex flex-col min-h-0">
      <div ref={listScrollRef} className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-sm text-[color:var(--fg-50)]">{language === 'no' ? 'Laster…' : 'Loading…'}</div>
        ) : groupedVisibleItems.length === 0 ? (
          <div className="p-4 text-sm text-[color:var(--fg-50)]">{t.groceriesNoItems}</div>
        ) : (
          <div className="px-2 py-2">
            {groupsForDisplay.map((group) => (
              <div key={group.category} className="mb-3">
                <div className="px-1 pb-1 text-[10px] tracking-widest text-[color:var(--fg-45)]">
                  {groceryCategoryLabel(language, group.category)}
                </div>
                <div className="rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-02)]">
                <ul className="divide-y divide-[color:var(--bd-10)]">
            {group.items.map((item) => (
              <li
                key={item.id}
                className="px-4 py-3 flex items-start gap-3 cursor-pointer"
                onClick={() => {
                  if (showingSavedGroceries) return
                  if (isDinnerVirtualId(item.id)) {
                    const target = findDinnerTarget(item)
                    if (target) setDinnerPlanMainEditTarget(target)
                    return
                  }
                  void loadHistory()
                  setEditingItem(item)
                  setSheetOpen(true)
                }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleChecked(item)
                  }}
                  disabled={showingSavedGroceries}
                  className={`mt-0.5 h-6 w-6 shrink-0 rounded-full border ${item.isChecked ? 'border-[color:var(--fg-35)] bg-[color:var(--fg-35)]/20' : 'border-[color:var(--fg-55)]'} flex items-center justify-center`}
                  aria-label={item.isChecked ? `${t.groceriesCheckedLabel}: ${item.name}` : item.name}
                >
                  {item.isChecked ? <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--fg-60)]" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`text-[color:var(--fg-90)] ${item.isChecked ? 'line-through text-[color:var(--fg-45)]' : ''}`}>
                    {item.name}
                  </div>
                  {item.isChecked ? (
                    <div className="text-[10px] tracking-wide mt-1 text-[color:var(--fg-40)]">
                      {groceryUndoHint(language, item.checkedAt, nowMs)}
                    </div>
                  ) : null}
                </div>
                {item.amount != null && item.unit ? (
                  <div className="shrink-0 text-sm text-[color:var(--fg-55)] [font-variant-numeric:tabular-nums]">{item.amount} {item.unit}</div>
                ) : <div className="shrink-0 flex items-center gap-2.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      adjustQuantity(item, -1)
                    }}
                    disabled={showingSavedGroceries}
                    className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-65)]"
                  >
                    −
                  </button>
                  <div className={`text-sm w-8 text-center [font-variant-numeric:tabular-nums] text-[color:var(--fg-55)] ${item.isChecked ? 'line-through' : ''}`}>
                    {item.quantity}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      adjustQuantity(item, +1)
                    }}
                    disabled={showingSavedGroceries}
                    className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-65)]"
                  >
                    +
                  </button>
                </div>}
              </li>
            ))}
          </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="py-5 flex flex-col items-center relative z-20">
        {addError && <p role="alert" className="mb-1 text-center text-sm text-[color:var(--danger)]">{addError}</p>}
        <button
          onClick={() => {
            void loadHistory()
            setEditingItem(null)
            setSheetOpen(true)
          }}
          disabled={!activeDeviceId || showingSavedGroceries}
          className={`mt-3 w-[260px] h-[56px] rounded-2xl border tracking-widest transition bg-[color:var(--app-bg)] ${
            !activeDeviceId ? 'border-[color:var(--bd-30)] text-[color:var(--fg-50)]' : 'border-[#2aa3ff] text-[#2aa3ff]'
          }`}
          style={{ backgroundColor: 'var(--app-bg)' }}
        >
          {language === 'no' ? 'LEGG TIL VARE' : 'ADD ITEM'}
        </button>
        <div className="mt-3 w-[260px]">
          <button
            data-ui="secondary-control"
            onClick={() => setRecipeOpen(true)}
            disabled={!activeDeviceId || showingSavedGroceries}
            className="h-[44px] w-full rounded-2xl border text-[10px] tracking-widest transition"
          >
            {language === 'no' ? 'OPPSKRIFTER' : 'RECIPES'}
          </button>
        </div>
      </div>
    </div>
    {dinnerPlanOpen && activeDeviceId && (
      <DinnerPlanSheet
        language={language}
        suggestions={suggestions}
        initialDays={dinnerPlanDays}
        initialWeekOffset={dinnerPlanWeekOffset}
        isLocked={dinnerPlanLockedByOtherUser}
        onWeekChange={fetchDinnerPlanDays}
        onItemAdded={async (name, category) => {
          const nowIso = new Date().toISOString()
          await rememberHistoryItem(name, category, nowIso)
          await loadHistory()
        }}
        onCancel={async () => {
          const displayOffset = defaultDinnerPlanWeekOffset()
          setDinnerPlanOpen(false)
          const latest = await loadDinnerPlan(displayOffset)
          await syncMainGroceriesFromDinnerPlan(latest)
        }}
        onSave={async (days, weekOffset) => {
          const nextDays = sanitizeDinnerPlanDays(days)
          await persistDinnerPlan(nextDays, weekOffset)
          setDinnerPlanOpen(false)
          const displayOffset = defaultDinnerPlanWeekOffset()
          if (weekOffset !== displayOffset) {
            await loadDinnerPlan(displayOffset)
          }
          await syncMainGroceriesFromDinnerPlan(nextDays)
        }}
      />
    )}
    {dinnerPlanMainEditTarget ? (
      <DinnerPlanAddItemSheet
        language={language}
        suggestions={suggestions}
        initialItem={dinnerPlanDays.find((d) => d.day === dinnerPlanMainEditTarget.day)?.items[dinnerPlanMainEditTarget.idx] ?? null}
        onClose={() => setDinnerPlanMainEditTarget(null)}
        onAdd={(name, quantity, category) => {
          const next = dinnerPlanDays.map((d) => d.day === dinnerPlanMainEditTarget.day ? { ...d, items: d.items.map((it, i) => i === dinnerPlanMainEditTarget.idx ? { ...it, name, quantity, category, updatedAt: new Date().toISOString() } : it) } : d)
          void persistDinnerPlan(next)
          setDinnerPlanMainEditTarget(null)
        }}
      />
    ) : null}
    {sheetOpen && activeDeviceId && (
      <GroceriesDraftSheet
        language={language}
        suggestions={suggestions}
        onClose={() => {
          setSheetOpen(false)
          setEditingItem(null)
        }}
        onSaved={async () => {
          setSheetOpen(false)
          setEditingItem(null)
          await loadGroceries({ silent: true, keepAnchorUnlessUserScrolled: true })
          await loadHistory()
        }}
        addItem={addItem}
        updateItem={updateItem}
        onDeleteSuggestion={deleteHistorySuggestion}
        editingItem={editingItem}
      />
    )}
    {recipeOpen && activeDeviceId ? (
      <RecipeSheet
        language={language}
        deviceId={activeDeviceId}
        onClose={() => setRecipeOpen(false)}
        onAdd={async (ingredients) => {
          await addRecipeItems(ingredients)
        }}
      />
    ) : null}
    </>
  )
}

type RecipePreviewIngredient = RecipeIngredient & { selected: boolean }

function RecipeSheet({ language, deviceId, onClose, onAdd }: { language: AppLanguage; deviceId: string; onClose: () => void; onAdd: (items: Array<GroceryRecipeItem & { category: string }>) => Promise<void> }) {
  const [mode, setMode] = useState<'start' | 'url' | 'manual' | 'preview' | 'saved'>('saved')
  const [url, setUrl] = useState('')
  const [manualName, setManualName] = useState('')
  const [manualText, setManualText] = useState('')
  const [draft, setDraft] = useState<RecipeDraft | null>(null)
  const [savedRecipeId, setSavedRecipeId] = useState<string | null>(null)
  const [ingredients, setIngredients] = useState<RecipePreviewIngredient[]>([])
  const [servings, setServings] = useState<number | null>(null)
  const [savedRecipes, setSavedRecipes] = useState<any[]>([])
  const [recipeSearch, setRecipeSearch] = useState('')
  const [pendingAction, setPendingAction] = useState<'import' | 'load' | 'save' | 'add' | 'delete' | null>(null)
  const [success, setSuccess] = useState<'saved' | 'added' | 'deleted' | null>(null)
  const [error, setError] = useState('')
  const [recipeLibraryRefreshFailed, setRecipeLibraryRefreshFailed] = useState(false)

  const busy = pendingAction !== null
  const waitForConfirmation = () => new Promise((resolve) => window.setTimeout(resolve, 1400))

  async function showPreview(next: RecipeDraft, recipeId: string | null = null) {
    setDraft(next); setSavedRecipeId(recipeId); setIngredients(next.ingredients.map((item) => ({ ...item, selected: true }))); setServings(next.servings); setMode('preview'); setError('')
  }
  async function importUrl() {
    setPendingAction('import'); setSuccess(null); setError('')
    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token
      const response = await fetch('/api/groceries/recipes/import', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` }, body: JSON.stringify({ url }) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || (language === 'no' ? 'Importeringen mislyktes.' : 'Import failed.'))
      await showPreview(payload)
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : (language === 'no' ? 'Importeringen mislyktes.' : 'Import failed.'))
    } finally { setPendingAction(null) }
  }
  const loadSaved = useCallback(async (options?: { preservePending?: boolean; deferMode?: boolean }) => {
    if (!options?.deferMode) setMode('saved')
    if (!options?.preservePending) setPendingAction('load')
    setSuccess(null); setError(''); setRecipeLibraryRefreshFailed(false)
    let refreshed = false
    try {
      const { data, error: loadError } = await supabase.from('grocery_recipes').select('id,name,source_url,base_servings,grocery_recipe_ingredients(name,quantity,unit,category,sort_order)').eq('device_id', deviceId).eq('is_active', true).order('name', { ascending: true })
      if (loadError) throw new Error(loadError.message)
      setSavedRecipes([...(data || [])].sort((a, b) => String(a.name).localeCompare(String(b.name), language, { sensitivity: 'base' })))
      refreshed = true
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : (language === 'no' ? 'Ukjent feil' : 'Unknown error')
      setError(`${language === 'no' ? 'Kunne ikke oppdatere oppskriftsbiblioteket' : 'Could not refresh recipe library'}: ${message}`)
      setRecipeLibraryRefreshFailed(true)
    }
    if (options?.deferMode) setMode('saved')
    if (!options?.preservePending) setPendingAction(null)
    return refreshed
  }, [deviceId, language])
  useEffect(() => { void loadSaved() }, [loadSaved])
  async function saveRecipe() {
    if (!draft || savedRecipeId) return
    setPendingAction('save'); setSuccess(null); setError('')
    // Selection is shopping-session state only. Explicit saves persist every ingredient at the currently previewed serving scale.
    const rows = ingredients.map((item, index) => ({ name: item.name.trim(), quantity: scaleRecipeQuantity(item.quantity, draft.servings, servings), unit: item.unit, category: asGroceryCategory(item.category), sort_order: index }))
    try {
      const { data: recipeId, error: saveError } = await supabase.rpc('save_grocery_recipe_with_ingredients', {
        p_device_id: deviceId, p_name: draft.name, p_locale: language,
        p_source_url: draft.sourceUrl, p_base_servings: servings, p_ingredients: rows,
      })
      if (saveError || !recipeId) throw new Error('save_failed')
      setSavedRecipeId(String(recipeId))
      trackProductEvent({ event: 'recipe_created', surface: 'groceries', source: 'manual' })
      setSuccess('saved')
      window.setTimeout(() => setSuccess((current) => current === 'saved' ? null : current), 1800)
    } catch {
      setError(language === 'no' ? 'Kunne ikke lagre oppskriften. Prøv igjen.' : 'Could not save the recipe. Please try again.')
    } finally { setPendingAction(null) }
  }
  async function deleteRecipe() {
    if (!savedRecipeId || !window.confirm(language === 'no' ? 'Slette denne oppskriften?' : 'Delete this recipe?')) return
    setPendingAction('delete'); setSuccess(null); setError('')
    try {
      // The recipe ingredient foreign key cascades, so deleting the parent removes the complete recipe atomically.
      const { error: deleteError } = await supabase.from('grocery_recipes').delete().eq('id', savedRecipeId).eq('device_id', deviceId)
      if (deleteError) throw new Error(deleteError.message)
      const refreshed = await loadSaved({ preservePending: true, deferMode: true })
      if (!refreshed) setSavedRecipes((current) => current.filter((recipe) => String(recipe.id) !== savedRecipeId))
      setDraft(null); setSavedRecipeId(null); setIngredients([]); setServings(null); setSuccess('deleted')
      window.setTimeout(() => setSuccess((current) => current === 'deleted' ? null : current), 1800)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? `${language === 'no' ? 'Kunne ikke slette oppskriften' : 'Could not delete recipe'}: ${deleteError.message}` : (language === 'no' ? 'Kunne ikke slette oppskriften.' : 'Could not delete recipe.'))
    } finally { setPendingAction(null) }
  }
  async function addSelectedIngredients() {
    setPendingAction('add'); setSuccess(null); setError('')
    try {
      await onAdd(selectedRecipeGroceries(ingredients, draft?.servings ?? null, servings))
      trackProductEvent({ event: 'recipe_added_to_groceries', surface: 'groceries', source: 'manual' })
      setSuccess('added')
      await waitForConfirmation()
      setPendingAction(null)
      onClose()
    } catch (addError) {
      setError(addError instanceof Error ? `${language === 'no' ? 'Kunne ikke legge til i handlelisten' : 'Could not add to groceries'}: ${addError.message}` : (language === 'no' ? 'Kunne ikke legge til i handlelisten.' : 'Could not add to groceries.'))
      setPendingAction(null)
    }
  }
  const selected = ingredients.filter((item) => item.selected)
  const visibleRecipes = savedRecipes.filter((recipe) => String(recipe.name).toLocaleLowerCase(language).includes(recipeSearch.trim().toLocaleLowerCase(language)))
  const sourceLink = recipeSourceLink(draft?.sourceUrl)
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
    <div className="w-full max-w-[420px] max-h-[92vh] overflow-y-auto rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] p-5">
      <div className="flex items-center justify-between"><div className="text-sm tracking-widest text-[color:var(--fg-70)]">{mode === 'saved' ? (language === 'no' ? 'OPPSKRIFTER' : 'RECIPES') : (language === 'no' ? 'OPPSKRIFT' : 'RECIPE')}</div><button onClick={onClose} className="text-xl text-[color:var(--fg-60)]">✕</button></div>
      {mode === 'start' ? <div className="mt-5 grid gap-3">
        <button onClick={() => setMode('url')} className="h-12 rounded-2xl border border-[color:var(--bd-15)]">{language === 'no' ? 'Lim inn oppskriftslenke' : 'Paste recipe URL'}</button>
        <button onClick={() => setMode('manual')} className="h-12 rounded-2xl border border-[color:var(--bd-15)]">{language === 'no' ? 'Skriv inn ingredienser' : 'Enter ingredients manually'}</button>
        <button onClick={() => { void loadSaved() }} className="h-10 text-xs text-[color:var(--fg-55)]">{language === 'no' ? 'LAGREDE OPPSKRIFTER' : 'SAVED RECIPES'}</button>
      </div> : null}
      {mode === 'url' ? <div className="mt-5"><input autoFocus type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="w-full h-12 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 outline-none"/><button disabled={busy || !url.trim()} onClick={importUrl} className="mt-4 h-11 w-full rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] disabled:opacity-40">{pendingAction === 'import' ? (language === 'no' ? 'IMPORTERER OPPSKRIFT…' : 'IMPORTING RECIPE…') : (language === 'no' ? 'IMPORTER' : 'IMPORT')}</button></div> : null}
      {mode === 'manual' ? <div className="mt-5 grid gap-3"><input value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder={language === 'no' ? 'Navn på oppskrift' : 'Recipe name'} className="h-11 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4"/><textarea value={manualText} onChange={(e) => setManualText(e.target.value)} rows={8} placeholder={language === 'no' ? 'Én ingrediens per linje\n2 tomater\n1 l melk' : 'One ingredient per line\n2 tomatoes\n1 L milk'} className="rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-4"/><button disabled={!manualText.trim()} onClick={() => showPreview({ name: manualName.trim() || (language === 'no' ? 'Min oppskrift' : 'My recipe'), sourceUrl: null, servings: null, ingredients: parseManualIngredients(manualText) })} className="h-11 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] disabled:opacity-40">{language === 'no' ? 'FORHÅNDSVIS' : 'PREVIEW'}</button></div> : null}
      {mode === 'saved' ? <div className="mt-4">
        <button onClick={() => setMode('start')} className="h-11 w-full rounded-2xl border border-[#2aa3ff] text-sm tracking-widest text-[#2aa3ff]">{language === 'no' ? '+ LEGG TIL OPPSKRIFT' : '+ ADD RECIPE'}</button>
        <input type="search" value={recipeSearch} onChange={(e) => setRecipeSearch(e.target.value)} placeholder={language === 'no' ? 'Søk i oppskrifter' : 'Search recipes'} aria-label={language === 'no' ? 'Søk i oppskrifter' : 'Search recipes'} className="mt-3 h-11 w-full rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 outline-none"/>
        <div className="mt-3 grid gap-2">{pendingAction === 'load' ? <div role="status" className="py-8 text-center text-sm tracking-wide text-[color:var(--fg-55)]">{language === 'no' ? 'LASTER OPPSKRIFTER…' : 'LOADING RECIPES…'}</div> : visibleRecipes.length ? visibleRecipes.map((recipe) => <button key={recipe.id} onClick={() => showPreview({ name: recipe.name, sourceUrl: recipe.source_url, servings: recipe.base_servings == null ? null : Number(recipe.base_servings), ingredients: [...(recipe.grocery_recipe_ingredients || [])].sort((a,b) => a.sort_order-b.sort_order).map((x) => ({ ...x, quantity: x.quantity == null ? null : Number(x.quantity) })) }, String(recipe.id))} className="rounded-2xl border border-[color:var(--bd-10)] p-4 text-left transition hover:border-[color:var(--bd-30)]"><div className="font-medium">{recipe.name}</div><div className="mt-1 text-xs text-[color:var(--fg-45)]">{recipe.grocery_recipe_ingredients?.length || 0} {language === 'no' ? 'ingredienser' : 'ingredients'}{recipe.base_servings ? ` · ${recipe.base_servings} ${language === 'no' ? 'porsjoner' : 'servings'}` : ''}</div></button>) : savedRecipes.length ? <div className="py-8 text-center text-sm text-[color:var(--fg-45)]">{language === 'no' ? 'Ingen oppskrifter matcher søket' : 'No recipes match your search'}</div> : <div className="py-8 text-center"><div className="text-sm text-[color:var(--fg-45)]">{language === 'no' ? 'Ingen lagrede oppskrifter ennå' : 'No saved recipes yet'}</div><button onClick={() => setMode('start')} className="mt-4 h-10 rounded-2xl border border-[#2aa3ff] px-5 text-xs tracking-widest text-[#2aa3ff]">{language === 'no' ? '+ LEGG TIL OPPSKRIFT' : '+ ADD RECIPE'}</button></div>}</div>
      </div> : null}
      {mode === 'preview' && draft ? <div className="mt-4">
        {savedRecipeId ? <div className="text-lg font-medium">{draft.name}</div> : <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="w-full bg-transparent text-lg font-medium outline-none"/>}
        {sourceLink ? <a href={sourceLink.href} target="_blank" rel="noopener noreferrer" aria-label={`${language === 'no' ? 'Se originaloppskrift' : 'View original recipe'} · ${sourceLink.domain}`} className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm text-[color:var(--fg-70)] transition-colors hover:bg-[color:var(--panel-05)] hover:text-[color:var(--fg-92)] active:bg-[color:var(--panel-10)]">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 13.5l3-3m-5.25 6.75-1.5 1.5a3.182 3.182 0 01-4.5-4.5l3-3a3.182 3.182 0 014.5 0m6-4.5 1.5-1.5a3.182 3.182 0 014.5 4.5l-3 3a3.182 3.182 0 01-4.5 0"/></svg>
          <span className="font-medium">{language === 'no' ? 'Se originaloppskrift' : 'View original recipe'}</span>
          <span aria-hidden="true" className="text-[color:var(--fg-30)]">·</span>
          <span className="min-w-0 truncate text-xs text-[color:var(--fg-45)]">{sourceLink.domain}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="ml-auto h-3.5 w-3.5 shrink-0 text-[color:var(--fg-45)]"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5h6v6m0-6-9 9M19.5 13.5v4.75a1.25 1.25 0 01-1.25 1.25H5.75a1.25 1.25 0 01-1.25-1.25V5.75A1.25 1.25 0 015.75 4.5h4.75"/></svg>
        </a> : null}
        {draft.servings ? <div className="mt-3 flex items-center gap-3 text-sm"><span>{language === 'no' ? 'Porsjoner' : 'Servings'}</span><button onClick={() => setServings(Math.max(1, (servings || 1)-1))} className="h-8 w-8 rounded-full border">−</button><span>{servings}</span><button onClick={() => setServings((servings || 0)+1)} className="h-8 w-8 rounded-full border">+</button></div> : null}
        <div className="mt-4 divide-y divide-[color:var(--bd-10)] rounded-2xl border border-[color:var(--bd-10)]">{ingredients.map((item, index) => {
          const qty = scaleRecipeQuantity(item.quantity, draft.servings, servings)
          return <div key={index} className={`flex items-center gap-2 p-3 transition ${item.selected ? '' : 'bg-[color:var(--panel-05)] text-[color:var(--fg-45)]'}`}>
            <input aria-label={`${item.name}: ${language === 'no' ? 'må kjøpes' : 'needs to be bought'}`} type="checkbox" checked={item.selected} onChange={() => setIngredients((all) => all.map((x,i) => i === index ? { ...x, selected: !x.selected } : x))}/>
            <div className="min-w-0 flex-1">
              {savedRecipeId ? <div>{item.name}</div> : <input value={item.name} onChange={(e) => setIngredients((all) => all.map((x,i) => i === index ? { ...x, name: e.target.value } : x))} className="w-full bg-transparent outline-none"/>}
              {!item.selected ? <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[color:var(--fg-45)]">{language === 'no' ? 'Har hjemme' : 'Already have'}</div> : null}
            </div>
            {savedRecipeId ? <div className="shrink-0 text-right text-[color:var(--fg-55)]">{qty == null ? '' : qty}{qty != null && item.unit ? ' ' : ''}{item.unit || ''}</div> : <>
              <input aria-label="Quantity" type="number" step="any" value={qty ?? ''} onChange={(e) => { const scaled = e.target.value === '' ? null : Number(e.target.value); const base = scaled == null || !draft.servings || !servings ? scaled : scaled * draft.servings / servings; setIngredients((all) => all.map((x,i) => i === index ? { ...x, quantity: base } : x)) }} className="w-14 bg-transparent text-right outline-none"/>
              <input aria-label="Unit" value={item.unit || ''} onChange={(e) => setIngredients((all) => all.map((x,i) => i === index ? { ...x, unit: e.target.value || null } : x))} className="w-12 bg-transparent text-[color:var(--fg-55)] outline-none"/>
            </>}
          </div>
        })}</div>
        <div className={`mt-4 ${savedRecipeId ? '' : 'flex gap-2'}`}>
          {!savedRecipeId ? <button disabled={busy} onClick={saveRecipe} className="h-11 flex-1 rounded-2xl border border-[color:var(--bd-15)] text-xs disabled:opacity-40">{pendingAction === 'save' ? (language === 'no' ? 'LAGRER OPPSKRIFT…' : 'SAVING RECIPE…') : (language === 'no' ? 'LAGRE OPPSKRIFT' : 'SAVE RECIPE')}</button> : null}
          <button disabled={!selected.length || busy} onClick={addSelectedIngredients} className="h-11 w-full flex-1 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] text-xs disabled:opacity-40">{pendingAction === 'add' ? (language === 'no' ? 'LEGGER TIL I HANDLELISTEN…' : 'ADDING TO GROCERIES…') : (language === 'no' ? `LEGG ${selected.length} I HANDLELISTEN` : `ADD ${selected.length} TO GROCERIES`)}</button>
        </div>
        {savedRecipeId ? <button disabled={busy} onClick={deleteRecipe} className="mt-4 w-full py-2 text-[10px] tracking-widest text-red-400/80 transition hover:text-red-400 disabled:opacity-40">{pendingAction === 'delete' ? (language === 'no' ? 'SLETTER OPPSKRIFT…' : 'DELETING RECIPE…') : (language === 'no' ? 'SLETT OPPSKRIFT' : 'DELETE RECIPE')}</button> : null}
      </div> : null}
      {success ? <div role="status" aria-live="polite" className="mt-3 text-center text-sm font-medium tracking-wide text-[#2aa3ff]">{success === 'saved' ? (language === 'no' ? 'OPPSKRIFT LAGRET' : 'RECIPE SAVED') : success === 'deleted' ? (language === 'no' ? 'OPPSKRIFT SLETTET' : 'RECIPE DELETED') : (language === 'no' ? 'LAGT TIL I HANDLELISTEN' : 'ADDED TO GROCERIES')}</div> : null}
      {error ? <div role="alert" className="mt-3 text-sm text-red-400">{error}</div> : null}
      {mode === 'saved' && recipeLibraryRefreshFailed ? <button disabled={busy} onClick={() => { void loadSaved() }} className="mt-3 w-full text-xs tracking-widest text-[color:var(--fg-55)] disabled:opacity-40">{language === 'no' ? 'PRØV Å OPPDATERE IGJEN' : 'RETRY REFRESH'}</button> : null}
      {mode !== 'saved' ? <button onClick={() => { void loadSaved() }} className="mt-4 w-full text-xs text-[color:var(--fg-45)]">← {language === 'no' ? 'TIL OPPSKRIFTER' : 'BACK TO RECIPES'}</button> : null}
    </div>
  </div>
}

function GroceriesDraftSheet({
  language,
  suggestions,
  onClose,
  onSaved,
  addItem,
  updateItem,
  onDeleteSuggestion,
  editingItem,
}: {
  language: AppLanguage
  suggestions: GrocerySuggestion[]
  onClose: () => void
  onSaved: () => void | Promise<void>
  addItem: (name: string, quantity: number, category: GroceryCategory) => Promise<void>
  updateItem: (id: string, name: string, quantity: number, category: GroceryCategory, measurement?: { amount: number; unit: string }) => Promise<void>
  onDeleteSuggestion: (name: string) => Promise<void>
  editingItem: GroceryItem | null
}) {
  const [name, setName] = useState(editingItem?.name ?? '')
  const [quantity, setQuantity] = useState(editingItem?.quantity ?? 1)
  const [amount, setAmount] = useState(editingItem?.amount ?? 1)
  const [unit, setUnit] = useState(editingItem?.unit ?? '')
  const [category, setCategory] = useState<GroceryCategory>(editingItem?.category ?? 'other')
  const [saving, setSaving] = useState(false)
  const [addFailed, setAddFailed] = useState(false)
  const instantAddKeyRef = useRef<string | null>(null)

  useEffect(() => {
    setName(editingItem?.name ?? '')
    setQuantity(editingItem?.quantity ?? 1)
    setAmount(editingItem?.amount ?? 1)
    setUnit(editingItem?.unit ?? '')
    setCategory(editingItem?.category ?? 'other')
  }, [editingItem])

  const filteredSuggestions = useMemo(
    () => rankGrocerySuggestionsForInput(suggestions, name, category),
    [category, name, suggestions],
  )

  useEffect(() => {
    if (editingItem) return
    const found = findGrocerySuggestionByExactKey(suggestions, name)
    setCategory(found?.category ?? 'other')
  }, [editingItem, name, suggestions])

  const matchingSuggestion = useMemo(() => findGrocerySuggestionByExactKey(suggestions, name), [name, suggestions])

  const isMeasuredEdit = editingItem?.amount != null && !!editingItem.unit
  const canSave = !!name.trim() && !saving && (!isMeasuredEdit || (amount > 0 && !!unit.trim())) && (!!editingItem || !matchingSuggestion)

  async function save() {
    if (!canSave) return
    setSaving(true)
    setAddFailed(false)
    try {
      if (editingItem?.id) {
        await updateItem(editingItem.id, name.trim(), quantity, category, isMeasuredEdit ? { amount, unit: unit.trim() } : undefined)
      } else {
        await addItem(name.trim(), quantity, category)
      }
      await onSaved()
    } catch {
      setAddFailed(true)
    } finally {
      setSaving(false)
    }
  }

  async function addSuggestionInstantly(suggestion: GrocerySuggestion) {
    if (editingItem || saving) return
    const suggestionKey = `${suggestion.category}:${normalizeGrocerySuggestionKey(suggestion.name)}`
    if (instantAddKeyRef.current === suggestionKey) return
    instantAddKeyRef.current = suggestionKey

    setSaving(true)
    setAddFailed(false)
    try {
      await addItem(suggestion.name, 1, suggestion.category)
      setName('')
      setQuantity(1)
      setCategory('other')
      onClose()
    } catch {
      setAddFailed(true)
    } finally {
      setSaving(false)
      instantAddKeyRef.current = null
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] flex flex-col max-h-[88vh] px-5 pt-5 pb-6">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">
            {editingItem ? (language === 'no' ? 'REDIGER VARE' : 'EDIT ITEM') : (language === 'no' ? 'LEGG TIL VARE' : 'ADD ITEM')}
          </div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">✕</button>
        </div>

        <input
          autoFocus={!editingItem}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={tx(language).groceriesInputPlaceholder}
          className="mt-4 w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
        />
        {addFailed && <p role="alert" className="mt-3 text-sm text-[color:var(--danger)]">{language === 'no' ? 'Kunne ikke legge til varen. Prøv igjen.' : "Couldn't add item. Try again."}</p>}

        {isMeasuredEdit ? (
          <div className="mt-4 grid grid-cols-[1fr_1fr] gap-3">
            <input aria-label={language === 'no' ? 'Mengde' : 'Amount'} type="number" min="0.01" step="any" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="h-11 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none" />
            <input aria-label={language === 'no' ? 'Enhet' : 'Unit'} value={unit} onChange={(e) => setUnit(e.target.value)} className="h-11 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none" />
          </div>
        ) : <div className="mt-4 flex items-center justify-center gap-3">
          <button onClick={() => setQuantity((v) => Math.max(1, v - 1))} className="h-9 w-9 rounded-full border border-[color:var(--bd-15)]">−</button>
          <div className="w-10 text-center text-[color:var(--fg-85)]">{quantity}</div>
          <button onClick={() => setQuantity((v) => v + 1)} className="h-9 w-9 rounded-full border border-[color:var(--bd-15)]">+</button>
        </div>}

        <select
          value={category}
          onChange={(e) => setCategory(asGroceryCategory(e.target.value))}
          className="mt-4 w-full h-11 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-85)] outline-none"
        >
          {GROCERY_CATEGORY_LIST_ORDER.map((c) => (
            <option key={c} value={c}>{groceryCategoryLabel(language, c)}</option>
          ))}
        </select>

        <div className="mt-4 text-[10px] tracking-widest text-[color:var(--fg-45)]">{tx(language).groceriesSuggestions}</div>
        <div className="mt-2 h-48 overflow-y-auto rounded-2xl border border-[color:var(--bd-10)]">
          {filteredSuggestions.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[color:var(--fg-45)]">
              {language === 'no' ? 'Ingen treff' : 'No matching items'}
            </div>
          ) : filteredSuggestions.map((s) => (
            <GrocerySuggestionSwipeRow
              key={normalizeGrocerySuggestionKey(s.name)}
              language={language}
              suggestion={s}
              onSelect={() => {
                if (editingItem) {
                  setName(s.name)
                  setCategory(s.category)
                  setQuantity(1)
                  return
                }
                void addSuggestionInstantly(s)
              }}
              onDelete={onDeleteSuggestion}
            />
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2">
          <button
            onClick={save}
            disabled={!canSave}
            className={`h-11 rounded-2xl border tracking-widest text-xs ${canSave ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'}`}
          >
            {editingItem ? (language === 'no' ? 'LAGRE ENDRINGER' : 'SAVE CHANGES') : tx(language).groceriesAdd}
          </button>
          <button onClick={onClose} className="h-11 rounded-2xl border border-[color:var(--bd-10)] tracking-widest text-xs text-[color:var(--fg-65)] w-full">
            {language === 'no' ? 'LUKK' : 'CLOSE'}
          </button>
        </div>
      </div>
    </div>
  )
}


function DinnerPlanSheet({
  language,
  suggestions,
  initialDays,
  initialWeekOffset,
  isLocked,
  onWeekChange,
  onCancel,
  onSave,
  onItemAdded,
}: {
  language: AppLanguage
  suggestions: GrocerySuggestion[]
  initialDays: DinnerPlanDay[]
  initialWeekOffset: DinnerPlanWeekOffset
  isLocked: boolean
  onWeekChange: (weekOffset: DinnerPlanWeekOffset) => Promise<DinnerPlanDay[]>
  onCancel: () => void
  onSave: (days: DinnerPlanDay[], weekOffset: DinnerPlanWeekOffset) => void
  onItemAdded: (name: string, category: GroceryCategory) => Promise<void>
}) {
  const [days, setDays] = useState<DinnerPlanDay[]>(() => initialDays.map((d) => ({ ...d, items: [...d.items] })))
  const [weekOffset, setWeekOffset] = useState<DinnerPlanWeekOffset>(initialWeekOffset)
  const [addTargetDay, setAddTargetDay] = useState<DinnerPlanDay['day'] | null>(null)
  const [editingTarget, setEditingTarget] = useState<{ day: DinnerPlanDay['day']; idx: number } | null>(null)
  useEffect(() => {
    setDays(initialDays.map((d) => ({ ...d, items: [...d.items] })))
  }, [initialDays])
  useEffect(() => {
    setWeekOffset(initialWeekOffset)
  }, [initialWeekOffset])
  const blocked = isLocked
  const switchWeek = async (nextWeekOffset: DinnerPlanWeekOffset) => {
    if (nextWeekOffset === weekOffset || blocked) return
    setWeekOffset(nextWeekOffset)
    setAddTargetDay(null)
    setEditingTarget(null)
    const nextDays = await onWeekChange(nextWeekOffset)
    setDays(nextDays.map((d) => ({ ...d, items: [...d.items] })))
  }
  const setTitle = (day: DinnerPlanDay['day'], title: string) => setDays((prev) => prev.map((x) => x.day === day ? { ...x, title } : x))
  const addItemToDay = (day: DinnerPlanDay['day'], name: string, quantity: number, category: GroceryCategory) =>
    setDays((prev) => prev.map((x) => x.day === day ? { ...x, items: [...x.items, { name: name.trim(), quantity: Math.max(1, quantity), category, isChecked: false, checkedAt: null, updatedAt: new Date().toISOString() }] } : x))
  const adjustDayItemQty = (day: DinnerPlanDay['day'], idx: number, delta: number) =>
    setDays((prev) =>
      prev.map((x) => {
        if (x.day !== day) return x
        const current = x.items[idx]
        if (delta < 0 && current && current.quantity <= 1) {
          const confirmed = window.confirm(language === 'no' ? 'Fjerne denne varen fra dagen?' : 'Remove this item from this day?')
          if (!confirmed) return x
        }
        const items = x.items
          .map((it, i) => (i === idx ? { ...it, quantity: Math.max(0, it.quantity + delta), updatedAt: new Date().toISOString() } : it))
          .filter((it) => it.quantity > 0)
        return { ...x, items }
      })
    )
  return <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[color:var(--overlay-55)]">
    <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] flex flex-col max-h-[90vh] px-5 pt-5 pb-6">
      <div className="flex items-center justify-between"><div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'MIDDAGSPLAN' : 'DINNER PLAN'}</div></div>
      <div className="mt-4 grid grid-cols-2 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-1" role="tablist" aria-label={language === 'no' ? 'Velg middagsplanuke' : 'Choose dinner plan week'}>
        <button
          type="button"
          disabled={blocked}
          onClick={() => void switchWeek(0)}
          aria-pressed={weekOffset === 0}
          className={`h-9 rounded-xl text-[10px] tracking-widest transition ${weekOffset === 0 ? 'bg-[#2aa3ff] text-white' : 'text-[color:var(--fg-55)]'}`}
        >
          {language === 'no' ? 'DENNE UKEN' : 'THIS WEEK'}
        </button>
        <button
          type="button"
          disabled={blocked}
          onClick={() => void switchWeek(1)}
          aria-pressed={weekOffset === 1}
          className={`h-9 rounded-xl text-[10px] tracking-widest transition ${weekOffset === 1 ? 'bg-[#2aa3ff] text-white' : 'text-[color:var(--fg-55)]'}`}
        >
          {language === 'no' ? 'NESTE UKE' : 'NEXT WEEK'}
        </button>
      </div>
      {blocked ? <div className="mt-3 text-[10px] tracking-widest text-[color:var(--fg-45)]">{language === 'no' ? 'LÅST AV ANNEN BRUKER' : 'LOCKED BY OTHER USER'}</div> : null}
      <div className="mt-3 overflow-y-auto pr-1">
        {days.map((day) => <div key={day.day} className="mb-3 rounded-2xl border border-[color:var(--bd-10)] p-3">
          <div className="text-[10px] tracking-widest text-[color:var(--fg-45)]">{dinnerPlanDayLabel(language, day.day)}</div>
          <input disabled={blocked} value={day.title} onChange={(e)=>setTitle(day.day,e.target.value)} placeholder={language === 'no' ? 'Hva er til middag?' : 'What is for dinner?'} className="mt-2 w-full h-10 rounded-xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-sm" />
          <div className="mt-2">
            {[...GROCERY_CATEGORY_LIST_ORDER].sort((a, b) => {
              const aItems = day.items.filter((item) => item.category === a)
              const bItems = day.items.filter((item) => item.category === b)
              const aAllChecked = aItems.length > 0 && aItems.every((x) => x.isChecked)
              const bAllChecked = bItems.length > 0 && bItems.every((x) => x.isChecked)
              if (aAllChecked !== bAllChecked) return aAllChecked ? 1 : -1
              return GROCERY_CATEGORY_LIST_ORDER.indexOf(a) - GROCERY_CATEGORY_LIST_ORDER.indexOf(b)
            }).map((c) => {
              const categoryItems = day.items.map((item, idx) => ({ item, idx })).filter((x) => x.item.category === c)
              if (categoryItems.length === 0) return null
              return <div key={`${day.day}-${c}`} className="mb-2">
                <div className="px-1 pb-1 text-[10px] tracking-widest text-[color:var(--fg-45)]">{groceryCategoryLabel(language, c)}</div>
                <div className="rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-02)] divide-y divide-[color:var(--bd-10)]">
                  {categoryItems.map(({ item, idx }) => (
                    <div key={`${day.day}-${c}-${idx}`} className="px-3 py-2 flex items-center gap-3">
                      <button disabled={blocked} onClick={() => setEditingTarget({ day: day.day, idx })} className="min-w-0 flex-1 text-left text-[color:var(--fg-90)]">{item.name}</button>
                      <div className="shrink-0 flex items-center gap-2.5">
                        <button disabled={blocked} onClick={() => adjustDayItemQty(day.day, idx, -1)} className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-65)]">−</button>
                        <div className="text-sm w-8 text-center [font-variant-numeric:tabular-nums] text-[color:var(--fg-55)]">{item.quantity}</div>
                        <button disabled={blocked} onClick={() => adjustDayItemQty(day.day, idx, +1)} className="h-8 w-8 rounded-full border border-[color:var(--bd-15)] text-[color:var(--fg-65)]">+</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            })}
          </div>
          <button disabled={blocked} onClick={() => setAddTargetDay(day.day)} className="mt-2 h-8 px-3 rounded-xl border border-[color:var(--bd-15)] text-[10px] tracking-widest">{language === 'no' ? 'LEGG TIL VARE' : 'ADD ITEM'}</button>
        </div>)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button disabled={blocked} onClick={() => onSave(days.map((d) => ({ ...d, title: d.title.trim(), items: d.items.filter((i) => i.name.trim()) })), weekOffset)} className="h-11 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] tracking-widest text-xs">{language === 'no' ? 'LAGRE' : 'SAVE'}</button>
        <button onClick={onCancel} className="h-11 rounded-2xl border border-[color:var(--bd-10)] tracking-widest text-xs text-[color:var(--fg-65)]">{language === 'no' ? 'AVBRYT' : 'CANCEL'}</button>
      </div>
    </div>
    {addTargetDay ? (
      <DinnerPlanAddItemSheet
        language={language}
        suggestions={suggestions}
        onClose={() => setAddTargetDay(null)}
        onAdd={(name, quantity, category) => {
          addItemToDay(addTargetDay, name, quantity, category)
          void onItemAdded(name, category)
          setAddTargetDay(null)
        }}
      />
    ) : null}
    {editingTarget ? (
      <DinnerPlanAddItemSheet
        language={language}
        suggestions={suggestions}
        initialItem={days.find((d) => d.day === editingTarget.day)?.items[editingTarget.idx] ?? null}
        onClose={() => setEditingTarget(null)}
        onAdd={(name, quantity, category) => {
          setDays((prev) => prev.map((d) => d.day === editingTarget.day ? { ...d, items: d.items.map((it, i) => i === editingTarget.idx ? { ...it, name, quantity, category, updatedAt: new Date().toISOString() } : it) } : d))
          setEditingTarget(null)
        }}
      />
    ) : null}
  </div>
}

function DinnerPlanAddItemSheet({
  language,
  suggestions,
  initialItem,
  onClose,
  onAdd,
}: {
  language: AppLanguage
  suggestions: GrocerySuggestion[]
  initialItem?: { name: string; quantity: number; category: GroceryCategory } | null
  onClose: () => void
  onAdd: (name: string, quantity: number, category: GroceryCategory) => void
}) {
  const [name, setName] = useState(initialItem?.name ?? '')
  const [quantity, setQuantity] = useState(initialItem?.quantity ?? 1)
  const [category, setCategory] = useState<GroceryCategory>(initialItem?.category ?? 'other')
  const filtered = useMemo(() => {
    const q = name.trim().toLowerCase()
    return suggestions.filter((s) => !q || s.name.toLowerCase().includes(q)).slice(0, 30)
  }, [name, suggestions])

  return <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[color:var(--overlay-55)]">
    <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] flex flex-col max-h-[88vh] px-5 pt-5 pb-6">
      <div className="flex items-center justify-between"><div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'LEGG TIL VARE' : 'ADD ITEM'}</div><button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">✕</button></div>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={tx(language).groceriesInputPlaceholder} className="mt-4 w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none" />
      <div className="mt-4 flex items-center justify-center gap-3">
          <button onClick={() => setQuantity((v: number) => Math.max(1, v - 1))} className="h-9 w-9 rounded-full border border-[color:var(--bd-15)]">−</button>
        <div className="w-10 text-center text-[color:var(--fg-85)]">{quantity}</div>
          <button onClick={() => setQuantity((v: number) => v + 1)} className="h-9 w-9 rounded-full border border-[color:var(--bd-15)]">+</button>
      </div>
      <select value={category} onChange={(e) => setCategory(asGroceryCategory(e.target.value))} className="mt-4 w-full h-11 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-3 text-[color:var(--fg-85)] outline-none">
        {GROCERY_CATEGORY_LIST_ORDER.map((c) => <option key={c} value={c}>{groceryCategoryLabel(language, c)}</option>)}
      </select>
      <div className="mt-4 text-[10px] tracking-widest text-[color:var(--fg-45)]">{tx(language).groceriesSuggestions}</div>
      <div className="mt-2 h-56 overflow-y-auto rounded-2xl border border-[color:var(--bd-10)]">
        {filtered.map((s) => <button key={s.name} onClick={() => { setName(s.name); setCategory(s.category) }} className="w-full text-left px-4 py-3 border-b border-[color:var(--bd-10)] last:border-b-0"><div className="text-[color:var(--fg-90)]">{s.name}</div><div className="text-xs text-[color:var(--fg-45)]">{groceryCategoryLabel(language, s.category)}</div></button>)}
      </div>
      <button onClick={() => name.trim() && onAdd(name.trim(), quantity, category)} disabled={!name.trim()} className={`mt-4 h-11 rounded-2xl border tracking-widest text-xs ${name.trim() ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'}`}>{language === 'no' ? 'LEGG TIL' : 'ADD'}</button>
      <button onClick={onClose} className="mt-2 h-11 rounded-2xl border border-[color:var(--bd-10)] tracking-widest text-xs text-[color:var(--fg-65)]">{language === 'no' ? 'LUKK' : 'CLOSE'}</button>
    </div>
  </div>
}

function GrocerySuggestionSwipeRow({
  language,
  suggestion,
  onSelect,
  onDelete,
  disabled = false,
}: {
  language: AppLanguage
  suggestion: GrocerySuggestion
  onSelect: () => void
  onDelete: (name: string) => Promise<void>
  disabled?: boolean
}) {
  const deleteWidth = 88
  const openThreshold = 40
  const [translateX, setTranslateX] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const dragStartXRef = useRef<number | null>(null)

  const closeSwipe = () => setTranslateX(0)

  const handleTouchStart = (event: React.TouchEvent<HTMLButtonElement>) => {
    dragStartXRef.current = event.touches[0]?.clientX ?? null
  }

  const handleTouchMove = (event: React.TouchEvent<HTMLButtonElement>) => {
    if (dragStartXRef.current == null) return
    const currentX = event.touches[0]?.clientX ?? dragStartXRef.current
    const deltaX = currentX - dragStartXRef.current
    const nextTranslate = Math.max(-deleteWidth, Math.min(0, deltaX))
    if (nextTranslate < 0) {
      event.preventDefault()
    }
    setTranslateX(nextTranslate)
  }

  const handleTouchEnd = () => {
    dragStartXRef.current = null
    setTranslateX((prev) => (prev < -openThreshold ? -deleteWidth : 0))
  }

  const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    if (deleting) return
    setDeleting(true)
    try {
      await onDelete(suggestion.name)
      closeSwipe()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="relative overflow-hidden border-b border-[color:var(--bd-10)] last:border-b-0">
      <div className="absolute inset-y-0 right-0 w-[88px] flex items-center justify-center bg-[#d94b4b]">
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="h-full w-full text-[10px] tracking-widest text-white disabled:opacity-70"
        >
          {language === 'no' ? 'SLETT' : 'DELETE'}
        </button>
      </div>
      <button
        onClick={() => {
          if (disabled) return
          if (translateX !== 0) {
            closeSwipe()
            return
          }
          onSelect()
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        disabled={disabled}
        className="relative w-full bg-[color:var(--sheet-bg)] text-left px-3 py-2 transition-transform duration-150 touch-pan-y disabled:opacity-60"
        style={{ transform: `translateX(${translateX}px)` }}
      >
        <div className="text-sm text-[color:var(--fg-85)]">{suggestion.name}</div>
        <div className="text-[10px] text-[color:var(--fg-45)]">{groceryCategoryLabel(language, suggestion.category)}</div>
      </button>
    </div>
  )
}

function RemindersModuleSettingsTab({
  language,
  activeDeviceId,
  isActive,
  userId,
  frameSettings,
}: {
  language: AppLanguage
  activeDeviceId: string | null
  isActive: boolean
  userId: string | null
  frameSettings?: ((sources: ReminderSourceFilter[], ready: boolean, failed: boolean) => React.ReactNode) | null
}) {
  const wasActiveRef = useRef(isActive)
  const requestGenerationRef = useRef(0)
  const providerSyncRef = useRef<{ key: string; promise: Promise<boolean> } | null>(null)
  const [firstReminderSnapshot] = useState(() => readTabSnapshot<{
    items:ReminderUiItem[];completedOccurrences:ReminderCompletionItem[];availableSources:ReminderSourceFilter[]
  }>(typeof window === 'undefined' ? null : window.localStorage,userId,activeDeviceId,'reminders'))
  const [reminders, setReminders] = useState<ReminderUiItem[]>(firstReminderSnapshot?.data.items ?? [])
  const [completedOccurrences, setCompletedOccurrences] = useState<ReminderCompletionItem[]>(firstReminderSnapshot?.data.completedOccurrences ?? [])
  const [showingSavedReminders, setShowingSavedReminders] = useState(!!firstReminderSnapshot)
  const [loading, setLoading] = useState(false)
  const [skipToggleError, setSkipToggleError] = useState<string | null>(null)
  const [expandedEventGroup, setExpandedEventGroup] = useState<string | null>(null)
  const [bookingEventId, setBookingEventId] = useState<string | null>(null)
  const [bookingError, setBookingError] = useState<string | null>(null)

  const [sheetOpen, setSheetOpen] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [composerDraft, setComposerDraft] = useState<ReminderUiItem | null>(null)
  const [editingReminder, setEditingReminder] = useState<ReminderUiItem | null>(null)
  const [sourceFilter, setSourceFilter] = useState<ReminderSourceFilter>('remind')
  const [eventNowMs, setEventNowMs] = useState(() => Date.now())
  const [availableSources, setAvailableSources] = useState<ReminderSourceFilter[]>(
    firstReminderSnapshot?.data.availableSources?.length ? firstReminderSnapshot.data.availableSources : ['remind']
  )

  const [frameSourceDiscovery, setFrameSourceDiscovery] = useState<{ context: string; sources: ReminderSourceFilter[]; failed: boolean } | null>(null)
  const hasFrameSourcePicker = !!frameSettings
  const frameSourceContext = JSON.stringify([userId, activeDeviceId])
  const currentFrameSources = frameSourceDiscovery?.context === frameSourceContext ? frameSourceDiscovery : null
  useEffect(() => {
    if (!hasFrameSourcePicker || !isActive || !userId || !activeDeviceId) return
    let cancelled = false
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token || session.user.id !== userId) throw new Error('No active session')
      const response = await fetch('/api/device/reminder-sources?device_id=' + encodeURIComponent(activeDeviceId), {
        headers: { Authorization: 'Bearer ' + session.access_token }, cache: 'no-store',
      })
      if (!response.ok) throw new Error('Could not discover sources')
      const result = await response.json()
      if (!Array.isArray(result.sources)) throw new Error('Invalid source response')
      if (!cancelled) setFrameSourceDiscovery({ context: frameSourceContext, sources: REMINDER_CELL_SOURCES.filter(source => result.sources.includes(source)), failed: false })
    })().catch(() => {
      if (!cancelled) setFrameSourceDiscovery({ context: frameSourceContext, sources: ['remind'], failed: true })
    })
    return () => { cancelled = true }
  }, [hasFrameSourcePicker, isActive, userId, activeDeviceId, frameSourceContext])
  const [selectedDayYmd, setSelectedDayYmd] = useState<string | null>(null)

  const calendarTouchStartRef = useRef<{ x: number; y: number } | null>(null)

  const [viewYear, setViewYear] = useState(new Date().getFullYear())
  const [viewMonth, setViewMonth] = useState(new Date().getMonth())

  const [calendarAnimClass, setCalendarAnimClass] = useState('')
  const calendarAnimTimerRef = useRef<number | null>(null)

  const todayYmd = toLocalYmd(new Date())
  async function loadReminders({ silent = false }: { silent?: boolean } = {}, skipProviderSync = false) {
    const generation = ++requestGenerationRef.current
    if (!activeDeviceId) {
      setReminders([])
      setAvailableSources(['remind'])
      return
    }

    try {
      if (!silent && !firstReminderSnapshot) setLoading(true)

      const { data, error } = await supabase
        .from('reminders')
        .select('id, title, due_date, due_time, end_date, end_time, tag, repeat_type, custom_repeat_days, repeat_weekdays, is_done, starter_key, source_event_group_key, source_event_url')
        .eq('device_id', activeDeviceId)
        .eq('is_done', false)
        .order('due_date', { ascending: true })
        .order('due_time', { ascending: true, nullsFirst: false })
        .order('title', { ascending: true })

      if (generation !== requestGenerationRef.current) return
      if (error) {
        // Preserve the stored calendar rather than replacing it with empty cells.
        if (!silent && !firstReminderSnapshot) console.warn('[reminders] Failed to refresh',error.message)
        return
      }
      const { data: completionsData, error: completionsError } = await supabase
        .from('reminder_completions')
        .select('reminder_id, occurrence_date')
        .eq('device_id', activeDeviceId)

      if (generation !== requestGenerationRef.current) return
      if (completionsError) {
        if (!silent && !firstReminderSnapshot) console.warn('[reminders] Could not refresh completions',completionsError.message)
        return
      }
      const nextCompletions: ReminderCompletionItem[] = (completionsData || [])
        .map((row: any) => ({
          reminderId: String(row.reminder_id ?? ''),
          occurrenceDate: String(row.occurrence_date ?? ''),
        }))
        .filter((x) => x.reminderId && x.occurrenceDate)

const manualItems: ReminderUiItem[] = (data || [])
  .map((row: any) => ({
    id: String(row.id),
    title: String(row.title ?? '').trim(),
    date: String(row.due_date ?? '').trim(),
    time: row.due_time ?? null,
    endDate: row.end_date ?? null,
    endTime: row.end_time ?? null,
    tag: isReminderTag(row.tag) ? row.tag : null,
    repeat: isReminderRepeatKey(row.repeat_type) ? row.repeat_type : 'none',
    customRepeatDays:
      Number.isFinite(Number(row.custom_repeat_days)) && Number(row.custom_repeat_days) > 0
        ? Number(row.custom_repeat_days)
        : null,
    repeatWeekdays: normalizeRepeatWeekdays(row.repeat_weekdays),
    source: 'remind' as const,
    editable: true,
    starterKey: row.starter_key ? String(row.starter_key) : null,
    sourceEventGroupKey: typeof row.source_event_group_key === 'string' ? row.source_event_group_key : null,
    sourceUrl: typeof row.source_event_url === 'string' ? row.source_event_url : null,
  }))
  .filter((x) => x.title && x.date)

      let integrationItems: ReminderUiItem[] = []
      let nextAvailableSources: ReminderSourceFilter[] = ['remind']
      let providersToSync: { source: ReminderSourceFilter; endpoint: string }[] = []
      const sessionUserId = (await supabase.auth.getUser())?.data?.user?.id
      if (generation !== requestGenerationRef.current) return
      if (!sessionUserId || sessionUserId !== userId) return
      if (sessionUserId && sessionUserId === userId) {
        const { data: connectionData, error: connectionError } = await supabase
          .from('user_integrations')
          .select('provider, status, device_id')
          .eq('status', 'connected')
          .or(`device_id.eq.${activeDeviceId},device_id.is.null`)
        const connectedSources = new Set<ReminderSourceFilter>(['remind'])
        for (const connection of connectionData || []) {
          const source = integrationProviderToReminderSource(connection.provider)
          if (source) connectedSources.add(source)
        }
        nextAvailableSources = ['remind', 'teams', 'google-calendar', 'calendar-link', 'familywall', 'todoist', 'microsoft-todo', 'google-tasks', 'spond', 'local-events', 'waste', 'bonnetid'].filter((source) => connectedSources.has(source as ReminderSourceFilter) && (source !== 'waste' || integrationActiveForPilot('waste'))) as ReminderSourceFilter[]
        // Provider chips do not depend on potentially slow upstream event refreshes.
        if (generation !== requestGenerationRef.current) return
        if (!connectionError) {
          setAvailableSources(nextAvailableSources)
        }

        // Read the persisted reminder feed first. Upstream services must not
        // delay the calendar or its write controls, even on an uncached launch.
        const syncEndpoints: { source: ReminderSourceFilter; endpoint: string }[] = [
          { source: 'teams', endpoint: '/api/integrations/teams/sync' },
          { source: 'google-calendar', endpoint: '/api/integrations/google-calendar/sync' },
          { source: 'familywall', endpoint: '/api/integrations/familywall/probe?mode=sync' },
          { source: 'calendar-link', endpoint: '/api/integrations/calendar-link/sync' },
          { source: 'todoist', endpoint: '/api/integrations/todoist/sync' },
          { source: 'microsoft-todo', endpoint: '/api/integrations/microsoft-todo/sync' },
          { source: 'google-tasks', endpoint: '/api/integrations/google-tasks/sync' },
          { source: 'bonnetid', endpoint: '/api/integrations/bonnetid/sync' },
        ]
        if (isActive && !skipProviderSync) {
          providersToSync = syncEndpoints.filter(({ source }) => connectedSources.has(source))
        }
        const nowIso = new Date().toISOString()
        let localEventSkippedIds = new Set<string>()
        const { data: integrationData, error: integrationError } = await supabase
          .from('integration_items')
          .select('id, provider, external_id, title, starts_at, due_at, raw')
          .in('provider', ['spond', 'teams', 'google-calendar', 'calendar-link', 'familywall', 'todoist', 'microsoft-todo', 'google-tasks', 'waste', 'edge-of-norway', 'bonnetid'])
          .or(activeDeviceId ? `user_id.eq.${sessionUserId},device_id.eq.${activeDeviceId}` : `user_id.eq.${sessionUserId}`)
          .or(`starts_at.gte.${nowIso},due_at.gte.${nowIso},provider.eq.waste,provider.eq.bonnetid,provider.eq.todoist,provider.eq.microsoft-todo,provider.eq.google-tasks,provider.eq.familywall`)
          .order('starts_at', { ascending: true, nullsFirst: false })

        if (integrationError) {
          // Do not replace cached integrated events with a partial manual-only list.
          if (!silent && !firstReminderSnapshot) console.warn('[reminders] Integration read failed',integrationError.message)
          return
        } else {
          const { data: localEventsIntegrationData } = activeDeviceId
            ? await supabase
              .from('user_integrations')
              .select('encrypted_credentials')
              .eq('device_id', activeDeviceId)
              .eq('provider', 'edge-of-norway')
              .maybeSingle()
            : { data: null }
          const selectedLocalEventArea = String(((localEventsIntegrationData?.encrypted_credentials as any)?.areaPreference?.primaryPlaceId) || '').trim()
          const visibleIntegrationData = (integrationData || []).filter((row) =>
            (row.provider !== 'familywall' || (connectedSources.has('familywall') && row.raw?.type === 'event')) &&
            (String(row.provider || '') !== 'waste' || (integrationActiveForPilot('waste') && String(row.raw?.collection_date || row.raw?.date || '') >= todayYmd)) &&
            (String(row.provider || '') !== 'edge-of-norway' || !selectedLocalEventArea || (Array.isArray(row.raw?.areaKeys) ? row.raw.areaKeys.includes(selectedLocalEventArea) : String(row.raw?.areaKey || row.raw?.primaryPlaceId || '').trim() === selectedLocalEventArea)))
          const localEventExternalIds = visibleIntegrationData
            .filter((row: any) => String(row.provider || '') === 'edge-of-norway')
            .map((row: any) => String(row.external_id || '').trim())
            .filter(Boolean)

          if (activeDeviceId && localEventExternalIds.length > 0) {
            const { data: skipData, error: skipError } = await supabase
              .from('local_event_frame_skips')
              .select('external_event_id, skipped')
              .eq('device_id', activeDeviceId)
              .eq('provider', 'edge-of-norway')
              // Read both individual IDs and persistent group-skip markers.
              .limit(2000)
            if (skipError) {
              alert(skipError.message)
            } else {
              localEventSkippedIds = new Set((skipData || [])
                .filter((row: any) => row.skipped !== false)
                .map((row: any) => String(row.external_event_id || '').trim())
                .filter(Boolean))
            }
          }

          integrationItems = visibleIntegrationData
            .map((row: any) => {
              const source = integrationProviderToReminderSource(row.provider)
              if (!source) return null
              if (source === 'bonnetid' && (row.raw?.source !== 'bonnetid' || !['prayer_time', 'holiday', 'event'].includes(row.raw?.type))) return null
              const externalEventId = source === 'local-events' ? String(row.external_id || '').trim() : ''
              const groupKey = source === 'local-events' ? localEventGroupKeyFromRaw(row) : ''
              if (source === 'local-events' && manualItems.some(item => item.sourceEventGroupKey === groupKey && groupKey)) return null
              const { date, time } = integrationItemDateTime(row)
              const title = integrationReminderTitle(row, source, language)
              if (!title || !date || (source === 'bonnetid' && date < todayYmd)) return null
              return {
                id: `${source}:${String(row.external_id || row.id)}`,
                title,
                date,
                time,
                tag: integrationReminderTag(source),
                repeat: 'none' as const,
                customRepeatDays: null,
                source,
                editable: false,
                sourceUrl: typeof row.raw?.sourceUrl === 'string' ? row.raw.sourceUrl : null,
                ticketLinks: Array.isArray(row.raw?.sourceLinks)
                  ? row.raw.sourceLinks.filter((link: { source?: unknown; url?: unknown } | null) => link && typeof link.source === 'string' &&
                      typeof link.url === 'string' && /^https:\/\//i.test(link.url)).slice(0, 5)
                  : [],
                externalEventId: externalEventId || null,
                eventGroupKey: groupKey || null,
                venue: typeof row.raw?.venue === 'string' ? row.raw.venue : null,
                eventSource: typeof row.raw?.eventSource === 'string' ? row.raw.eventSource : null,
                skippedOnFrame: source === 'local-events' ? (localEventSkippedIds.has(externalEventId) || localEventSkippedIds.has(groupSkipId(groupKey))) : false,
              }
            })
            .filter(Boolean) as ReminderUiItem[]
        }
      }

      if (generation !== requestGenerationRef.current) return
      const nextReminders = [...manualItems, ...integrationItems]
      setReminders(nextReminders)
      setCompletedOccurrences(nextCompletions)
      setAvailableSources(nextAvailableSources)
      setShowingSavedReminders(false)
      writeTabSnapshot(window.localStorage, userId, activeDeviceId, 'reminders', '', {
        items:nextReminders, completedOccurrences:nextCompletions, availableSources:nextAvailableSources,
      })
      if (providersToSync.length) {
        const key = JSON.stringify([userId, activeDeviceId, providersToSync.map(({ source }) => source)])
        let sync = providerSyncRef.current
        if (!sync || sync.key !== key) {
          const promise = (async () => {
            const { data: { session } } = await supabase.auth.getSession()
            if (!session?.access_token || session.user.id !== sessionUserId) return false
            if (providerSyncRef.current?.key !== key) return false
            const results = await Promise.allSettled(providersToSync.map(async ({ source, endpoint }) => {
              const response = await fetch(endpoint, {
                method: 'POST',
                headers: { Authorization: 'Bearer ' + session.access_token },
                cache: 'no-store',
              })
              if (!response.ok) {
                console.warn('[reminders] Provider refresh failed', source, response.status)
                return false
              }
              if (source === 'bonnetid') {
                const result = await response.json().catch(() => null)
                return result?.connected === true && Number.isInteger(result?.itemCount)
              }
              return true
            }))
            return results.some(result => result.status === 'fulfilled' && result.value)
          })().catch(error => {
            console.warn('[reminders] Background refresh failed', error)
            return false
          })
          sync = { key, promise }
          providerSyncRef.current = sync
          const currentSync = sync
          void promise.then(() => {
            if (providerSyncRef.current === currentSync) providerSyncRef.current = null
          })
        }
        // A later foreground load may reuse the in-flight batch. Only the most
        // recent read is allowed to publish its follow-up snapshot.
        void sync.promise.then(refreshed => {
          if (refreshed && generation === requestGenerationRef.current) {
            void loadReminders({ silent: true }, true)
          }
        })
      }
    } finally {
      if (generation === requestGenerationRef.current && !silent) setLoading(false)
    }
  }

  useEffect(() => {
    loadReminders({ silent: !isActive })
    // Invalidate old reads and follow-ups when this device/account is left.
    return () => { requestGenerationRef.current += 1; providerSyncRef.current = null }
    // Returning to the tab performs a separate background revalidation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId, userId])

  useEffect(() => {
    const reentered = isActive && !wasActiveRef.current
    wasActiveRef.current = isActive
    if (reentered) void loadReminders({ silent: true })
    // Retained reminder data appears immediately; revalidate when visible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive])

  useEffect(() => {
    if (!availableSources.includes(sourceFilter)) setSourceFilter('remind')
  }, [availableSources, sourceFilter])

  // Keep all timed integration filters current at the exact minute boundary.
  // This timer updates the phone UI only; it does not trigger any API polling.
  useEffect(() => {
    if (sourceFilter !== 'local-events' && sourceFilter !== 'teams' && sourceFilter !== 'google-calendar' && sourceFilter !== 'calendar-link' && sourceFilter !== 'familywall' && sourceFilter !== 'spond' && sourceFilter !== 'bonnetid') return
    setEventNowMs(Date.now())
    let interval: number | undefined
    const delayUntilNextMinute = 60_000 - (Date.now() % 60_000) + 50
    const timeout = window.setTimeout(() => {
      setEventNowMs(Date.now())
      interval = window.setInterval(() => setEventNowMs(Date.now()), 60_000)
    }, delayUntilNextMinute)
    return () => {
      window.clearTimeout(timeout)
      if (interval !== undefined) window.clearInterval(interval)
    }
  }, [sourceFilter])

  useEffect(() => {
    const handler = () => { loadReminders() }
    window.addEventListener('remind:refresh-reminders', handler)
    return () => window.removeEventListener('remind:refresh-reminders', handler)
  }, [activeDeviceId])

  useEffect(() => {
    return () => {
      if (calendarAnimTimerRef.current) window.clearTimeout(calendarAnimTimerRef.current)
    }
  }, [])

  function triggerCalendarAnimation(direction: 'next' | 'prev') {
    if (calendarAnimTimerRef.current) window.clearTimeout(calendarAnimTimerRef.current)

    setCalendarAnimClass(direction === 'next' ? 'animate-[monthSlideLeft_220ms_ease-out]' : 'animate-[monthSlideRight_220ms_ease-out]')

    calendarAnimTimerRef.current = window.setTimeout(() => {
      setCalendarAnimClass('')
    }, 230)
  }

  function moveMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1)
    triggerCalendarAnimation(delta > 0 ? 'next' : 'prev')
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString(language === 'no' ? 'nb-NO' : 'en-GB', {
      month: 'long',
      year: 'numeric',
    })
  }, [viewYear, viewMonth, language])

  const firstDay = new Date(viewYear, viewMonth, 1)
  const startWeekday = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate()

  const gridStartYmd = useMemo(() => {
    const start = new Date(viewYear, viewMonth, 1)
    start.setDate(start.getDate() - startWeekday)
    return toLocalYmd(start)
  }, [viewYear, viewMonth, startWeekday])

  const gridEndYmd = useMemo(() => {
    const end = new Date(viewYear, viewMonth, 1)
    end.setDate(end.getDate() - startWeekday + 41)
    return toLocalYmd(end)
  }, [viewYear, viewMonth, startWeekday])

  const filteredReminders = useMemo(() => {
    const now = new Date(eventNowMs)
    const today = toLocalYmd(now)
    const clock = pad2(now.getHours()) + ':' + pad2(now.getMinutes())
    const upcoming = reminders.filter((item) => (item.source || 'remind') === sourceFilter).filter((item) =>
      isUpcomingIntegratedCalendarItem(item.source, item.date, normalizeReminderTime(item.time), today, clock)
    )
    // Keep the next official occurrence per prayer; preserve distinct all-day IRN events.
    if (sourceFilter === 'bonnetid') {
      return nextBonnetidWithOccasions(upcoming, item => item.title,
        item => item.date, item => normalizeReminderTime(item.time))
    }
    return upcoming
  }, [reminders, sourceFilter, eventNowMs])

  const visibleOccurrences = useMemo(() => {
    return expandReminderOccurrences(filteredReminders, gridStartYmd, gridEndYmd, 180)
  }, [filteredReminders, gridStartYmd, gridEndYmd])

  const reminderDotsByDay = useMemo(() => {
    const map: Record<string, number> = {}

    for (const item of visibleOccurrences) {
      const key = item.occurrenceDate
      if (!key) continue
      if (key < todayYmd) continue
      map[key] = Math.min(3, (map[key] || 0) + 1)
    }

    return map
  }, [visibleOccurrences, todayYmd])

  const calendarCells: Array<{
    ymd: string
    day: number
    inMonth: boolean
    isToday: boolean
    isSelected: boolean
    dotCount: number
  }> = []

  for (let i = 0; i < 42; i++) {
    let y = viewYear
    let m = viewMonth
    let d = 0
    let inMonth = true

    if (i < startWeekday) {
      inMonth = false
      d = prevMonthDays - startWeekday + i + 1
      if (m === 0) {
        y -= 1
        m = 11
      } else {
        m -= 1
      }
    } else if (i >= startWeekday + daysInMonth) {
      inMonth = false
      d = i - (startWeekday + daysInMonth) + 1
      if (m === 11) {
        y += 1
        m = 0
      } else {
        m += 1
      }
    } else {
      d = i - startWeekday + 1
    }

    const dt = new Date(y, m, d)
    const ymd = toLocalYmd(dt)

    calendarCells.push({
      ymd,
      day: d,
      inMonth,
      isToday: ymd === todayYmd,
      isSelected: selectedDayYmd === ymd,
      dotCount: reminderDotsByDay[ymd] || 0,
    })
  }

  const listRangeEnd = useMemo(() => {
    const end = addYearsLocal(new Date(), 3)
    return toLocalYmd(end)
  }, [])

  const allListOccurrences = useMemo(() => {
    return expandReminderOccurrences(filteredReminders, todayYmd, listRangeEnd, 160)
  }, [filteredReminders, todayYmd, listRangeEnd])



  const completedOccurrenceKeySet = useMemo(() => {
    return new Set(completedOccurrences.map((x) => `${x.reminderId}__${x.occurrenceDate}`))
  }, [completedOccurrences])

  function getNextOccurrenceOnOrAfter(item: ReminderUiItem, fromYmd: string) {
    const occurrences = expandReminderOccurrences([item], fromYmd, listRangeEnd, 160)
    if (!occurrences.length) return null
    return occurrences[0].occurrenceDate
  }

const ungroupedSortedReminders = useMemo(() => {
  function timeSortValue(time?: string | null) {
    const t = normalizeReminderTime(time)
    if (!t) return '99:99'
    return t
  }

  if (selectedDayYmd) {
    const matchingIds = new Set(
      allListOccurrences
        .filter((x) => x.occurrenceDate === selectedDayYmd)
        .map((x) => x.sourceId)
    )

    return filteredReminders
      .filter((x) => matchingIds.has(x.id))
      .map((x) => ({
        ...x,
        displayDate: selectedDayYmd,
      }))
      .sort((a, b) => {
        if (a.displayDate < b.displayDate) return -1
        if (a.displayDate > b.displayDate) return 1

        const at = timeSortValue(a.time)
        const bt = timeSortValue(b.time)
        if (at < bt) return -1
        if (at > bt) return 1

        return a.title.localeCompare(b.title)
      })
  }

  return filteredReminders
    .map((x) => {
      const displayDate = getNextOccurrenceOnOrAfter(x, todayYmd)
      if (!displayDate) return null

      return {
        ...x,
        displayDate,
      }
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a!.displayDate < b!.displayDate) return -1
      if (a!.displayDate > b!.displayDate) return 1

      const at = timeSortValue(a!.time)
      const bt = timeSortValue(b!.time)
      if (at < bt) return -1
      if (at > bt) return 1

      return a!.title.localeCompare(b!.title)
    }) as Array<ReminderUiItem & { displayDate: string }>
}, [filteredReminders, selectedDayYmd, allListOccurrences, todayYmd, listRangeEnd])

  const eventGroupPerformances = useMemo(() => {
    const groups = new Map<string, ReminderUiItem[]>()
    for (const item of filteredReminders) {
      if (item.source !== 'local-events' || !item.eventGroupKey || !item.externalEventId) continue
      const existing = groups.get(item.eventGroupKey) || []
      existing.push(item)
      groups.set(item.eventGroupKey, existing)
    }
    for (const items of groups.values()) {
      items.sort((a, b) =>
        (a.date + ' ' + (normalizeReminderTime(a.time) || '')).localeCompare(b.date + ' ' + (normalizeReminderTime(b.time) || '')) ||
        a.id.localeCompare(b.id))
    }
    return groups
  }, [filteredReminders])

  const sortedReminders = useMemo(() => {
    if (sourceFilter !== 'local-events') return ungroupedSortedReminders
    const seen = new Set<string>()
    return ungroupedSortedReminders.filter((item) => {
      if (!item.eventGroupKey) return true
      if (seen.has(item.eventGroupKey)) return false
      seen.add(item.eventGroupKey)
      return true
    }).map((item) => {
      const performances = eventGroupPerformances.get(item.eventGroupKey || '') || []
      const count = Math.max(0, performances.length - 1)
      return { ...item, alternativeCount: count }
    })
  }, [sourceFilter, ungroupedSortedReminders, eventGroupPerformances])

  const expandedEventPerformances = expandedEventGroup
    ? (eventGroupPerformances.get(expandedEventGroup) || [])
    : []




  async function toggleLocalEventFrameSkip(item: ReminderUiItem, nextSkipped: boolean) {
    if (showingSavedReminders) return
    if (!activeDeviceId || item.source !== 'local-events' || !item.externalEventId) return
    const previous = reminders
    setSkipToggleError(null)
    setReminders((current) => current.map((x) => x.source === 'local-events' && x.eventGroupKey === item.eventGroupKey ? { ...x, skippedOnFrame: nextSkipped } : x))
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      if (!accessToken) throw new Error(language === 'no' ? 'Logg inn for å endre frame-visning' : 'Sign in to change frame visibility')
      const resp = await fetch('/api/integrations/local-events/frame-skip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ deviceId: activeDeviceId, externalEventId: item.externalEventId, skipped: nextSkipped, scope: 'group' }),
      })
      const json = await resp.json().catch(() => ({}))
      if (!resp.ok) throw new Error(json?.error || (language === 'no' ? 'Kunne ikke lagre frame-valget' : 'Could not save frame visibility'))
      await loadReminders({ silent: true })
    } catch (error) {
      setReminders(previous)
      setSkipToggleError(error instanceof Error && error.message ? error.message : (language === 'no' ? 'Kunne ikke lagre frame-valget' : 'Could not save frame visibility'))
    }
  }

  async function markEventPerformanceBooked(item: ReminderUiItem) {
    if (showingSavedReminders) return
    if (!activeDeviceId || !item.externalEventId || bookingEventId) return
    setBookingError(null)
    setBookingEventId(item.externalEventId)
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) throw new Error(language === 'no' ? 'Logg inn for å lagre' : 'Sign in to save')
      const response = await fetch('/api/integrations/local-events/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ deviceId: activeDeviceId, externalEventId: item.externalEventId }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Could not save booked event')
      setExpandedEventGroup(null)
      setSourceFilter('remind')
      setSelectedDayYmd(null)
      await loadReminders({ silent: true })
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Could not save booked event')
    } finally { setBookingEventId(null) }
  }

  function toggleSelectedDay(ymd: string) {
    setSelectedDayYmd((prev) => (prev === ymd ? null : ymd))
  }

  function selectReminderDate(ymd: string) {
    const dt = parseYmdToLocalDate(ymd)
    if (dt) {
      setViewYear(dt.getFullYear())
      setViewMonth(dt.getMonth())
    }
    setSelectedDayYmd(ymd)
  }

  function handleCalendarTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0]
    calendarTouchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null
  }

  function handleCalendarTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const start = calendarTouchStartRef.current
    const touch = e.changedTouches[0]
    calendarTouchStartRef.current = null
    if (!start || !touch) return

    const deltaX = touch.clientX - start.x
    const deltaY = touch.clientY - start.y
    if (Math.abs(deltaX) < 36 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return

    if (deltaX < 0) moveMonth(1)
    else moveMonth(-1)
  }

  const addDate = selectedDayYmd || todayYmd
  const weekdayShort = language === 'no' ? ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

  return (
    <>
      <style jsx>{`
        @keyframes monthSlideLeft {
          0% {
            opacity: 0;
            transform: translateX(14px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes monthSlideRight {
          0% {
            opacity: 0;
            transform: translateX(-14px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>

      <div className="absolute inset-0 overflow-y-auto no-scrollbar">
        {showingSavedReminders && <div role="status" className="px-1 text-[11px] text-[color:var(--fg-45)]">{language === 'no' ? 'Lagrede påminnelser · oppdateres' : 'Saved reminders · refreshing'}</div>}
        <div className="box-border flex min-h-full flex-col pt-4 max-[420px]:pt-3">
          {frameSettings?.(currentFrameSources?.sources ?? ['remind'], !!currentFrameSources && !currentFrameSources.failed, currentFrameSources?.failed === true)}
          <div className="shrink-0">
            <div className="flex items-center justify-between px-1">
              <div className="text-[color:var(--fg-90)] text-sm font-semibold capitalize">
                {monthLabel}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => moveMonth(-1)}
                  className="w-8 h-8 flex items-center justify-center text-[color:var(--fg-60)] text-xl"
                >
                  ‹
                </button>

                <button
                  onClick={() => moveMonth(1)}
                  className="w-8 h-8 flex items-center justify-center text-[color:var(--fg-60)] text-xl"
                >
                  ›
                </button>
              </div>
            </div>

            <div className="mt-3.5 max-[420px]:mt-3 grid grid-cols-7 text-center text-[11px] font-medium tracking-wide text-[color:var(--fg-55)]">
              {weekdayShort.map((x) => (
                <div key={x} className="h-[18px] max-[420px]:h-4 flex items-center justify-center">
                  {x}
                </div>
              ))}
            </div>

            <div
              className="mt-1 overflow-hidden touch-pan-y"
              onTouchStart={handleCalendarTouchStart}
              onTouchEnd={handleCalendarTouchEnd}
            >
              <div className={`grid grid-cols-7 gap-y-0.5 max-[420px]:gap-y-0 ${calendarAnimClass}`}>
                {calendarCells.map((cell) => {
                  const showFilledBlue = cell.isSelected || (!selectedDayYmd && cell.isToday)
                  const showBlueTextOnly = selectedDayYmd && cell.isToday && !cell.isSelected

                  return (
                    <button
                      key={cell.ymd}
                      onClick={() => toggleSelectedDay(cell.ymd)}
                      className="h-[38px] max-[420px]:h-9 flex items-center justify-center"
                    >
                      <div className="relative h-[34px] w-[34px] max-[420px]:h-8 max-[420px]:w-8 flex items-start justify-center">
                        <span
                          className={`mt-[1px] flex h-6.5 w-6.5 max-[420px]:h-6 max-[420px]:w-6 items-center justify-center rounded-full text-[13px] max-[420px]:text-xs transition ${
                            showFilledBlue
                              ? 'bg-[#2aa3ff] text-white'
                              : showBlueTextOnly
                                ? 'text-[#2aa3ff]'
                                : cell.inMonth
                                  ? 'text-[color:var(--fg-90)]'
                                  : 'text-[color:var(--fg-35)] opacity-30'
                          }`}
                        >
                          {cell.day}
                        </span>

                        {cell.dotCount > 0 && (
                          <div className="absolute bottom-[1px] max-[420px]:bottom-0 left-1/2 -translate-x-1/2 flex items-center justify-center gap-[3px]">
                            {Array.from({ length: Math.min(3, cell.dotCount) }).map((_, idx) => (
                              <span
                                key={idx}
                                className={`block w-[3.5px] h-[3.5px] max-[420px]:w-[3px] max-[420px]:h-[3px] rounded-full ${
                                  showFilledBlue ? 'bg-white/90' : 'bg-[#2aa3ff]'
                                }`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="mt-2 max-[420px]:mt-1.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm text-[color:var(--fg-90)] truncate">
                {selectedDayYmd ? formatReminderDateLabel(language, selectedDayYmd) : (language === 'no' ? 'Viser alle datoer' : 'Showing all dates')}
              </div>
            </div>

            <button
              onClick={() => setSelectedDayYmd(null)}
              disabled={!selectedDayYmd}
              className={`shrink-0 h-8 px-3 rounded-xl border border-[color:var(--bd-15)] tracking-widest text-[11px] ${
                selectedDayYmd ? 'text-[color:var(--fg-70)]' : 'invisible pointer-events-none'
              }`}
            >
              {language === 'no' ? 'TØM' : 'CLEAR'}
            </button>
          </div>

          <div className="mt-2 max-[420px]:mt-1.5 flex flex-wrap gap-1.5 max-[420px]:gap-1.5">
            {availableSources.map((source) => {
              const active = sourceFilter === source
              return (
                <button
                  key={source}
                  onClick={() => {
                    setSourceFilter(source)
                    setSelectedDayYmd(null)
                  }}
                  className={`h-8 max-[420px]:h-[30px] rounded-xl border px-3 text-[11px] tracking-widest transition ${
                    active
                      ? 'border-[#2aa3ff] text-[#2aa3ff]'
                      : 'border-[color:var(--bd-10)] text-[color:var(--fg-70)]'
                  }`}
                >
                  {reminderSourceFilterLabel(language, source)}
                </button>
              )
            })}
          </div>

          <div className="mt-2 max-[420px]:mt-1.5 relative flex-1 rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-3.5 max-[420px]:px-3 pt-3.5 max-[420px]:pt-3 pb-24">
            <div className="pr-1">
              {!activeDeviceId ? (
                <div className="text-sm text-[color:var(--fg-50)]">{language === 'no' ? 'Velg et frame først' : 'Select a frame first'}</div>
              ) : loading ? (
                <div className="text-sm text-[color:var(--fg-50)]">{language === 'no' ? 'Laster…' : 'Loading…'}</div>
              ) : (
                <>
                  {skipToggleError ? <div className="mb-2 text-xs text-red-500">{skipToggleError}</div> : null}
                  {sortedReminders.length === 0 ? (
                <div className="text-sm text-[color:var(--fg-50)]">
                  {selectedDayYmd
                    ? language === 'no'
                      ? 'Ingen påminnelser på denne datoen'
                      : 'No reminders on this date'
                    : language === 'no'
                      ? 'Ingen påminnelser ennå'
                      : 'No reminders yet'}
                </div>
              ) : (
                <div className="divide-y divide-[color:var(--bd-10)]">
                  {sortedReminders.map((item) => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => { if (item.source === 'local-events') { setBookingError(null); setExpandedEventGroup(item.eventGroupKey || null) } else selectReminderDate(item.displayDate) }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (item.source === 'local-events') { setBookingError(null); setExpandedEventGroup(item.eventGroupKey || null) }
                          else selectReminderDate(item.displayDate)
                        }
                      }}
                      className="flex items-start justify-between gap-2.5 py-1.5 first:pt-0 last:pb-0 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[color:var(--fg-95)] text-sm leading-tight font-medium">
                        {formatReminderTitleWithTime(item)}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[color:var(--fg-35)] opacity-60">
                          {`${formatReminderFullDateLabel(language, item.displayDate)}${
                            normalizeReminderTime(item.time) ? ` • ${normalizeReminderTime(item.time)}` : ''
                          } • ${item.editable === false ? integrationReminderSourceLabel(language, item.source) : reminderRepeatLabel(language, item.repeat, item.customRepeatDays, item.repeatWeekdays)}`}
                        </div>
                        {item.source === 'local-events' && (item.alternativeCount || 0) > 0 && (
                          <div className="mt-0.5 text-[10px] text-[#2aa3ff]">+ {item.alternativeCount} {language === 'no' ? 'andre tidspunkter · trykk for å velge' : 'other performances · tap to choose'}</div>
                        )}
                      </div>
                      {(item.editable !== false || item.source === 'local-events') && (
                      <div className="shrink-0 self-center">
                        {item.editable === false ? (
                          item.source === 'local-events' ? (
                            <div className="flex flex-col items-end gap-1">
                              {(item.ticketLinks?.length ? item.ticketLinks : item.sourceUrl && /^https:\/\//i.test(item.sourceUrl) ? [{ source: 'event', url: item.sourceUrl }] : []).map((link) => (
                                <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex h-6.5 items-center rounded-lg border border-[#2aa3ff]/30 px-2 text-[10px] text-[#2aa3ff]">
                                  {item.ticketLinks && item.ticketLinks.length > 1 ? link.source.toUpperCase() + ' ↗' : language === 'no' ? 'BILLETTER / INFO ↗' : 'TICKETS / INFO ↗'}
                                </a>
                              ))}
                            <button
                              type="button"
                              disabled={showingSavedReminders}
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleLocalEventFrameSkip(item, !item.skippedOnFrame)
                              }}
                              aria-label={item.skippedOnFrame ? 'Show this event on the frame again' : 'Skip this event on the frame'}
                              className={`inline-flex h-6.5 items-center px-2.5 rounded-lg border text-[10px] tracking-widest ${
                                item.skippedOnFrame
                                  ? 'border-[color:var(--bd-20)] bg-[color:var(--panel-05)] text-[color:var(--fg-55)]'
                                  : 'border-[#2aa3ff]/30 bg-[#2aa3ff]/10 text-[#2aa3ff]'
                              }`}
                            >
                              {(item.skippedOnFrame ? (language === 'no' ? 'Hoppet over' : 'Skipped') : (language === 'no' ? 'Hopp over' : 'Skip')).toUpperCase()}
                            </button>
                            </div>
                          ) : null
                        ) : completedOccurrenceKeySet.has(`${item.id}__${item.displayDate}`) ? (
                          <span className="inline-flex h-6.5 items-center px-2.5 rounded-lg border border-[#1f9d4a]/45 bg-[#1f9d4a]/10 text-[10px] tracking-widest text-[#1f9d4a]">
                            {language === 'no' ? 'FULLFØRT' : 'COMPLETED'}
                          </span>
                        ) : (
                          <div className="flex flex-col items-end gap-1">
                            {item.sourceEventGroupKey && item.sourceUrl && /^https:\/\//.test(item.sourceUrl) && (
                              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="h-6.5 px-2.5 rounded-lg border border-[#2aa3ff]/30 text-[10px] text-[#2aa3ff] inline-flex items-center">
                                {language === 'no' ? 'BILLETTER ↗' : 'TICKETS ↗'}
                              </a>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                if (showingSavedReminders) return
                                setEditingReminder(item)
                                setSheetOpen(true)
                              }}
                              disabled={showingSavedReminders}
                              className="h-6.5 px-2.5 rounded-lg border border-[color:var(--bd-20)] text-[10px] tracking-widest text-[color:var(--fg-70)]"
                            >
                              {language === 'no' ? 'REDIGER' : 'EDIT'}
                            </button>
                          </div>
                        )}
                      </div>
                      )}
                    </div>
                  ))}
                </div>
                  )}
                </>
              )}
            </div>
          </div>

        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center py-5">
        <button
          onClick={() => {
            setComposerOpen(true)
          }}
          disabled={!activeDeviceId || showingSavedReminders}
          className={`w-[260px] h-[56px] rounded-2xl border tracking-widest transition bg-[color:var(--app-bg)] ${
            !activeDeviceId
              ? 'border-[color:var(--bd-30)] text-[color:var(--fg-50)]'
              : 'border-[#2aa3ff] text-[#2aa3ff]'
          }`}
          style={{ backgroundColor: 'var(--app-bg)' }}
        >
          {language === 'no' ? 'LEGG TIL PÅMINNELSE' : 'ADD REMINDER'}
        </button>
      </div>

      {expandedEventGroup && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 px-3 pb-3 sm:items-center">
          <div role="dialog" aria-modal="true" aria-label={language === 'no' ? 'Velg forestilling' : 'Choose a performance'} className="max-h-[85vh] w-full max-w-[430px] overflow-y-auto rounded-3xl border border-[color:var(--bd-15)] bg-[color:var(--sheet-bg)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-[color:var(--fg-95)]">{expandedEventPerformances[0]?.title || 'Events'}</div>
                <div className="mt-1 text-xs text-[color:var(--fg-50)]">{expandedEventPerformances[0]?.venue || ''}</div>
                <div className="mt-1 text-[11px] text-[color:var(--fg-50)]">{language === 'no' ? 'Velg datoen du har bestilt billetter til' : 'Choose the date you booked tickets for'}</div>
              </div>
              <button onClick={() => setExpandedEventGroup(null)} type="button" className="text-xl text-[color:var(--fg-60)]">×</button>
            </div>
            {bookingError && <div role="alert" className="mt-3 text-xs text-red-500">{bookingError}</div>}
            <div className="mt-4 divide-y divide-[color:var(--bd-10)]">
              {expandedEventPerformances.map(option => (
                <div key={option.id} className="py-3 first:pt-0">
                  <div className="text-sm text-[color:var(--fg-95)]">{formatReminderFullDateLabel(language, option.date)}{normalizeReminderTime(option.time) ? ' · ' + normalizeReminderTime(option.time) : ''}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={!!bookingEventId || showingSavedReminders} onClick={() => markEventPerformanceBooked(option)} className="rounded-xl border border-[#2aa3ff] px-3 py-2 text-xs text-[#2aa3ff] disabled:opacity-40">
                      {bookingEventId === option.externalEventId ? (language === 'no' ? 'LAGRER…' : 'SAVING…') : (language === 'no' ? 'BESTILT ✓' : 'BOOKED ✓')}
                    </button>
                    {(option.ticketLinks?.length ? option.ticketLinks : option.sourceUrl ? [{ source: 'event', url: option.sourceUrl }] : []).map(link => /^https:\/\//.test(link.url) ? (
                      <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-[color:var(--bd-20)] px-3 py-2 text-[11px] text-[color:var(--fg-70)]">{language === 'no' ? 'BILLETTER ↗' : 'TICKETS ↗'}</a>
                    ) : null)}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setExpandedEventGroup(null)} className="mt-3 h-10 w-full rounded-xl border border-[color:var(--bd-20)] text-xs text-[color:var(--fg-60)]">{language === 'no' ? 'LUKK' : 'CLOSE'}</button>
          </div>
        </div>
      )}

      {composerOpen && activeDeviceId && (
        <NaturalReminderComposer
          language={language}
          activeDeviceId={activeDeviceId}
          fallbackDate={addDate}
          selectedDate={selectedDayYmd}
          onClose={() => setComposerOpen(false)}
          onSaved={async () => { setComposerOpen(false); await loadReminders() }}
          onEditDetails={(draft) => {
            setComposerDraft(draft)
            setComposerOpen(false)
            setEditingReminder(null)
            setSheetOpen(true)
          }}
        />
      )}

    {sheetOpen && activeDeviceId && (
        <ReminderDraftSheet
          language={language}
          activeDeviceId={activeDeviceId}
          editingReminder={editingReminder && editingReminder.id ? editingReminder : null}
          initialDraft={composerDraft}
          initialDate={editingReminder?.date || addDate}
          onClose={() => {
            setSheetOpen(false)
            setEditingReminder(null)
            setComposerDraft(null)
          }}
          onSaved={async () => {
            setSheetOpen(false)
            setEditingReminder(null)
            setComposerDraft(null)
            await loadReminders()
          }}
          onDeleted={async () => {
            setSheetOpen(false)
            setEditingReminder(null)
            await loadReminders()
          }}
          onCompleted={({ reminderId, occurrenceDate, repeat }) => {
            if (repeat === 'none') {
              setReminders((prev) => prev.filter((x) => x.id !== reminderId))
              return
            }
            setCompletedOccurrences((prev) => {
              if (prev.some((x) => x.reminderId === reminderId && x.occurrenceDate === occurrenceDate)) return prev
              return [...prev, { reminderId, occurrenceDate }]
            })
          }}
        />
      )}
    </>
  )
}

function NaturalReminderComposer({ language, activeDeviceId, fallbackDate, selectedDate, onClose, onSaved, onEditDetails }: {
  language: AppLanguage
  activeDeviceId: string
  fallbackDate: string
  selectedDate: string | null
  onClose: () => void
  onSaved: () => void | Promise<void>
  onEditDetails: (draft: ReminderUiItem) => void
}) {
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<any>(null)
  const [clarification, setClarification] = useState<any>(null)
  const [clarificationAnswer, setClarificationAnswer] = useState('')
  const [clarificationRounds, setClarificationRounds] = useState(0)
  const [parsing, setParsing] = useState(false)
  const parsingRef = useRef(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const localNowIso = () => {
    const now = new Date()
    const offset = -now.getTimezoneOffset()
    const sign = offset >= 0 ? '+' : '-'
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}T${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}${sign}${pad2(Math.floor(Math.abs(offset) / 60))}:${pad2(Math.abs(offset) % 60)}`
  }

  const draftFromText = (): ReminderUiItem => ({ id: '', title: text.trim(), date: selectedDate || fallbackDate, time: null, endDate: null, endTime: null, tag: null, repeat: 'none', customRepeatDays: null, repeatWeekdays: null })
  const initialPartial = (): any => selectedDate ? {
    title: text.trim(), due_date: selectedDate, due_time: null, end_date: null, end_time: null,
    repeat_type: 'none', custom_repeat_days: null, repeat_weekdays: null, tag: null, ambiguities: [],
  } : undefined
  const parsedDraft = (): ReminderUiItem => ({
    id: '', title: parsed.title, date: parsed.due_date || fallbackDate, time: parsed.due_time,
    endDate: parsed.end_date, endTime: parsed.end_time, tag: isReminderTag(parsed.tag) ? parsed.tag : null,
    repeat: isReminderRepeatKey(parsed.repeat_type) ? parsed.repeat_type : 'none',
    customRepeatDays: parsed.custom_repeat_days,
    repeatWeekdays: normalizeRepeatWeekdays(parsed.repeat_weekdays),
  })

  async function interpret(completing = false) {
    if (parsingRef.current) return
    if (!text.trim()) return
    if (completing && (!clarificationAnswer.trim() || clarificationRounds >= 2)) return
    parsingRef.current = true
    setParsing(true); setFailed(false); setParsed(null)
    try {
      const { data } = await supabase.auth.getSession()
      const accessToken = data.session?.access_token
      if (!accessToken) throw new Error('sign in')
      const response = await fetch('/api/reminders/parse', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          text: text.trim(), localNow: localNowIso(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null, language,
          ...(completing
            ? { partial: clarification.partial, clarificationQuestion: clarification.question, clarificationAnswer: clarificationAnswer.trim() }
            : selectedDate ? { partial: initialPartial() } : {}),
        }),
      })
      const json = await response.json().catch(() => ({}))
      if (!response.ok || (json.status !== 'ready' && json.status !== 'needs_clarification')) throw new Error('parse failed')
      if (json.status === 'ready' && json.reminder) {
        setParsed(json.reminder); setClarification(null); setClarificationAnswer('')
      } else if (json.status === 'needs_clarification' && json.partial && json.question) {
        const nextRounds = clarificationRounds + (completing ? 1 : 0)
        setClarification(json); setClarificationAnswer(''); setClarificationRounds(nextRounds)
      } else throw new Error('invalid parse result')
    } catch { setFailed(true) } finally { parsingRef.current = false; setParsing(false) }
  }

  async function addReminder() {
    if (!parsed?.due_date) return
    setSaving(true)
    try {
      const { data } = await supabase.auth.getSession()
      const userId = data.session?.user?.id
      if (!userId) throw new Error('sign in')
      const { error } = await supabase.from('reminders').insert({
        device_id: activeDeviceId, created_by_user_id: userId, updated_by_user_id: userId,
        title: parsed.title, due_date: parsed.due_date, due_time: parsed.due_time,
        end_date: parsed.end_date, end_time: parsed.end_time, tag: parsed.tag,
        repeat_type: parsed.repeat_type, custom_repeat_days: parsed.custom_repeat_days, repeat_weekdays: parsed.repeat_weekdays, is_done: false,
      })
      if (error) throw error
      trackProductEvent({ event: 'reminder_created', surface: 'reminders', source: 'manual', metadata: { recurring: parsed.repeat_type !== 'none' } })
      await onSaved()
    } catch { setFailed(true) } finally { setSaving(false) }
  }

  const selectedDateLabel = selectedDate ? formatAppDate(selectedDate, language, { weekday: true }) : null
  const previewDate = parsed?.due_date ? formatAppDate(parsed.due_date, language, { weekday: true }) : null
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
    <div className="w-full max-w-[420px] rounded-t-3xl border-t border-[color:var(--bd-10)] bg-[color:var(--sheet-bg)] px-5 pb-8 pt-5">
      <div className="flex items-center justify-between"><div className="text-sm tracking-widest text-[color:var(--fg-70)]">{language === 'no' ? 'NY PÅMINNELSE' : 'NEW REMINDER'}</div><button onClick={onClose} className="text-xl text-[color:var(--fg-60)]">✕</button></div>
      {!parsed && !clarification ? <>
        <label className="mt-6 block text-lg font-medium text-[color:var(--fg-95)]">{language === 'no' ? 'Hva vil du bli påminnet om?' : 'What should I remind you about?'}</label>
        {selectedDateLabel && <div className="mt-2 text-sm text-[color:var(--fg-60)]">{language === 'no' ? 'Valgt dato' : 'Selected date'} · {selectedDateLabel}</div>}
        <textarea autoFocus rows={4} value={text} onChange={(e) => { setText(e.target.value); setFailed(false); setClarificationRounds(0) }} placeholder={language === 'no' ? 'Tannlege neste tirsdag kl. 14:30' : 'Dentist next Tuesday at 14:30'} className="mt-3 w-full resize-none rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-4 text-[color:var(--fg-90)] outline-none" />
        <SensitiveInformationHelper language={language} compact />
        {failed && <p role="alert" className="mt-3 text-sm text-[color:var(--danger)]">{language === 'no' ? 'Klarte ikke å tolke alt. Prøv igjen eller rediger detaljene manuelt.' : "Couldn't understand that completely. Try again or edit the details manually."}</p>}
        {parsing ? <ReminderThinkingState language={language} completing={false} /> : <button onClick={() => interpret()} disabled={!text.trim()} className="mt-5 h-12 w-full rounded-2xl border border-[#2aa3ff] text-sm tracking-widest text-[#2aa3ff] disabled:opacity-40">{language === 'no' ? (failed ? 'PRØV IGJEN' : 'FORTSETT') : (failed ? 'TRY AGAIN' : 'CONTINUE')}</button>}
        {failed && <button onClick={() => onEditDetails(draftFromText())} className="mt-3 h-10 w-full text-xs tracking-widest text-[color:var(--fg-60)]">{language === 'no' ? 'REDIGER DETALJER' : 'EDIT DETAILS'}</button>}
      </> : clarification ? <>
        <div className="mt-7 rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
          <div className="text-lg font-medium text-[color:var(--fg-95)]">{clarification.partial.title}</div>
          <div className="mt-3 text-sm font-medium text-[color:var(--fg-80)]">{language === 'no' ? 'Jeg trenger bare én detalj til' : 'I just need one more detail'}</div>
          <label className="mt-2 block text-sm text-[color:var(--fg-60)]" htmlFor="reminder-clarification">{clarification.question}</label>
          {clarificationRounds < 2 && <input id="reminder-clarification" autoFocus value={clarificationAnswer} onChange={(e) => { setClarificationAnswer(e.target.value); setFailed(false) }} placeholder={language === 'no' ? 'I dag kl. 16:00' : 'Today at 16:00'} className="mt-3 h-12 w-full rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--sheet-bg)] px-4 text-[color:var(--fg-90)] outline-none" />}
          {clarificationRounds >= 2 && <p className="mt-3 text-sm text-[color:var(--fg-60)]">{language === 'no' ? 'Rediger detaljene for å fullføre påminnelsen.' : 'Edit the details to finish the reminder.'}</p>}
          {failed && <p role="alert" className="mt-3 text-sm text-[color:var(--danger)]">{language === 'no' ? 'Noe gikk galt. Prøv igjen eller rediger detaljene manuelt.' : 'Something went wrong. Try again or edit the details manually.'}</p>}
        </div>
        {clarificationRounds < 2 && (parsing ? <ReminderThinkingState language={language} completing /> : <button onClick={() => interpret(true)} disabled={!clarificationAnswer.trim()} className="mt-5 h-12 w-full rounded-2xl border border-[#2aa3ff] text-sm tracking-widest text-[#2aa3ff] disabled:opacity-40">{language === 'no' ? 'FORTSETT' : 'CONTINUE'}</button>)}
        <button onClick={() => onEditDetails({ id: '', title: clarification.partial.title, date: clarification.partial.due_date || fallbackDate, time: clarification.partial.due_time, endDate: clarification.partial.end_date, endTime: clarification.partial.end_time, tag: isReminderTag(clarification.partial.tag) ? clarification.partial.tag : null, repeat: isReminderRepeatKey(clarification.partial.repeat_type) ? clarification.partial.repeat_type : 'none', customRepeatDays: clarification.partial.custom_repeat_days, repeatWeekdays: normalizeRepeatWeekdays(clarification.partial.repeat_weekdays) })} className="mt-3 h-10 w-full text-xs tracking-widest text-[color:var(--fg-60)]">{language === 'no' ? 'REDIGER DETALJER' : 'EDIT DETAILS'}</button>
        <button onClick={() => { setClarification(null); setClarificationAnswer('') }} className="mt-1 h-10 w-full text-xs tracking-widest text-[color:var(--fg-50)]">{language === 'no' ? 'ENDRE TEKST' : 'CHANGE TEXT'}</button>
      </> : <>
        <div className="mt-7 rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
          <div className="text-lg font-medium text-[color:var(--fg-95)]">{parsed.title}</div>
          <div className="mt-2 text-sm text-[color:var(--fg-60)]">{[previewDate, parsed.due_time, parsed.end_date && parsed.end_date !== parsed.due_date ? `– ${parsed.end_date}` : parsed.end_time ? `– ${parsed.end_time}` : null, parsed.repeat_type !== 'none' ? reminderRepeatLabel(language, parsed.repeat_type, parsed.custom_repeat_days, parsed.repeat_weekdays) : null].filter(Boolean).join(' · ') || (language === 'no' ? 'Tidspunkt ikke angitt' : 'When not specified')}</div>
          {parsed.ambiguities?.length > 0 && <div className="mt-3 text-sm text-[color:var(--fg-60)]"><div>{language === 'no' ? 'Klarte ikke å tolke alt:' : "Couldn't understand that completely:"}</div><ul className="mt-1 list-disc pl-5">{parsed.ambiguities.map((x: string) => <li key={x}>{x}</li>)}</ul></div>}
        </div>
        <button onClick={addReminder} disabled={!parsed.due_date || saving} className="mt-5 h-12 w-full rounded-2xl border border-[#2aa3ff] text-sm tracking-widest text-[#2aa3ff] disabled:opacity-40">{saving ? (language === 'no' ? 'LEGGER TIL…' : 'ADDING…') : (language === 'no' ? 'LEGG TIL PÅMINNELSE' : 'ADD REMINDER')}</button>
        <button onClick={() => onEditDetails(parsedDraft())} className="mt-3 h-10 w-full text-xs tracking-widest text-[color:var(--fg-60)]">{language === 'no' ? 'REDIGER DETALJER' : 'EDIT DETAILS'}</button>
        <button onClick={() => setParsed(null)} className="mt-1 h-10 w-full text-xs tracking-widest text-[color:var(--fg-50)]">{language === 'no' ? 'ENDRE TEKST' : 'CHANGE TEXT'}</button>
      </>}
    </div>
  </div>
}

function ReminderThinkingState({ language, completing }: { language: AppLanguage; completing: boolean }) {
  const copy = completing
    ? (language === 'no' ? 'Fullfører påminnelsen …' : 'Finishing your reminder …')
    : (language === 'no' ? 'Forbereder påminnelsen …' : 'Understanding your reminder …')
  return <div role="status" aria-live="polite" aria-busy="true" className="mt-5 flex h-12 w-full items-center justify-center gap-3 text-sm text-[color:var(--fg-70)]">
    <span aria-hidden="true" className="flex items-center gap-1.5">
      {[0, 1, 2].map((dot) => <span key={dot} className="reminder-thinking-dot h-1.5 w-1.5 rounded-full bg-current" style={{ animationDelay: `${dot * 160}ms` }} />)}
    </span>
    <span>{copy}</span>
  </div>
}

function ReminderDraftSheet({
  language,
  activeDeviceId,
  editingReminder,
  initialDraft,
  initialDate,
  onClose,
  onSaved,
  onDeleted,
  onCompleted,
}: {
  language: AppLanguage
  activeDeviceId: string
  editingReminder: ReminderUiItem | null
  initialDraft?: ReminderUiItem | null
  initialDate: string
  onClose: () => void
  onSaved: () => void | Promise<void>
  onDeleted: () => void | Promise<void>
  onCompleted?: (completion: { reminderId: string; occurrenceDate: string; repeat: ReminderRepeatKey }) => void
}) {
const [title, setTitle] = useState(editingReminder?.title ?? initialDraft?.title ?? '')
const [date, setDate] = useState(editingReminder?.date ?? initialDraft?.date ?? initialDate ?? toLocalYmd(new Date()))
const [time, setTime] = useState<string>(normalizeReminderTime(editingReminder?.time ?? initialDraft?.time) ?? '')
const [endDate, setEndDate] = useState(editingReminder?.endDate ?? initialDraft?.endDate ?? '')
const [endTime, setEndTime] = useState(normalizeReminderTime(editingReminder?.endTime ?? initialDraft?.endTime) ?? '')
const [tag, setTag] = useState<ReminderTag | null>(isReminderTag(editingReminder?.tag ?? initialDraft?.tag) ? (editingReminder?.tag ?? initialDraft?.tag)! : null)
const [repeat, setRepeat] = useState<ReminderRepeatKey>(editingReminder?.repeat ?? initialDraft?.repeat ?? 'none')
const [customRepeatDays, setCustomRepeatDays] = useState<number | ''>(
  Number.isFinite(Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays)) && Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays) > 0
    ? Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays)
    : ''
)
const [repeatWeekdays, setRepeatWeekdays] = useState<number[]>(
  normalizeRepeatWeekdays(editingReminder?.repeatWeekdays ?? initialDraft?.repeatWeekdays) ?? []
)

const [saving, setSaving] = useState(false)
const [deleting, setDeleting] = useState(false)
const [status, setStatus] = useState<string | null>(null)
const [statusKind, setStatusKind] = useState<'ok' | 'error' | 'info'>('info')

const [datePickerOpen, setDatePickerOpen] = useState(false)
const [timePickerOpen, setTimePickerOpen] = useState(false)
const [endDatePickerOpen, setEndDatePickerOpen] = useState(false)
const [endTimePickerOpen, setEndTimePickerOpen] = useState(false)
const [tagPickerOpen, setTagPickerOpen] = useState(false)
const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
const [confirmCompleteOpen, setConfirmCompleteOpen] = useState(false)
const [completing, setCompleting] = useState(false)

const normalizedCustomRepeatDays =
  Number.isFinite(Number(customRepeatDays)) && Number(customRepeatDays) > 0
    ? Number(customRepeatDays)
    : null

const normalizedTime = normalizeReminderTime(time)

  useEffect(() => {
  setTitle(editingReminder?.title ?? initialDraft?.title ?? '')
  setDate(editingReminder?.date ?? initialDraft?.date ?? initialDate ?? toLocalYmd(new Date()))
  setTime(normalizeReminderTime(editingReminder?.time ?? initialDraft?.time) ?? '')
  setEndDate(editingReminder?.endDate ?? initialDraft?.endDate ?? '')
  setEndTime(normalizeReminderTime(editingReminder?.endTime ?? initialDraft?.endTime) ?? '')
  setTag(isReminderTag(editingReminder?.tag ?? initialDraft?.tag) ? (editingReminder?.tag ?? initialDraft?.tag)! : null)
  setRepeat(editingReminder?.repeat ?? initialDraft?.repeat ?? 'none')
  setCustomRepeatDays(
    Number.isFinite(Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays)) && Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays) > 0
      ? Number(editingReminder?.customRepeatDays ?? initialDraft?.customRepeatDays)
      : ''
  )
  setRepeatWeekdays(normalizeRepeatWeekdays(editingReminder?.repeatWeekdays ?? initialDraft?.repeatWeekdays) ?? [])
  setStatus(null)
}, [editingReminder, initialDraft, initialDate])

  const canSave =
    title.trim().length > 0 &&
    date.trim().length > 0 &&
    !saving &&
    !deleting &&
    (repeat !== 'custom' || !!normalizedCustomRepeatDays) &&
    (repeat !== 'weekdays' || repeatWeekdays.length > 0)

  async function saveReminder() {
    const cleanTitle = title.trim()
    const cleanDate = date.trim()

    if (!cleanTitle) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Skriv inn en tittel' : 'Enter a title')
      return
    }

    if (!cleanDate) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Velg en dato' : 'Choose a date')
      return
    }

    if (repeat === 'custom' && !normalizedCustomRepeatDays) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Skriv inn antall dager' : 'Enter custom repeat days')
      return
    }
    if (repeat === 'weekdays' && repeatWeekdays.length === 0) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Velg minst én ukedag' : 'Choose at least one weekday')
      return
    }
    const effectiveEndDate = endDate || cleanDate
    if ((endDate && endDate < cleanDate) || (endTime && effectiveEndDate === cleanDate && normalizedTime && endTime < normalizedTime)) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Slutten kan ikke være før starten' : 'End cannot be before start')
      return
    }

    try {
      setSaving(true)
      setStatus(null)

      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user?.id

      if (!userId) throw new Error(language === 'no' ? 'Du må være logget inn' : 'You must be logged in')

      if (editingReminder) {
        const { error } = await supabase
  .from('reminders')
  .update({
    title: cleanTitle,
    due_date: cleanDate,
    due_time: normalizedTime,
    end_date: endDate || null,
    end_time: normalizeReminderTime(endTime),
    tag,
    repeat_type: repeat,
    custom_repeat_days: repeat === 'custom' ? normalizedCustomRepeatDays : null,
    repeat_weekdays: repeat === 'weekdays' ? normalizeRepeatWeekdays(repeatWeekdays) : null,
    updated_by_user_id: userId,
    updated_at: new Date().toISOString(),
  })
  .eq('id', editingReminder.id)
  .eq('device_id', activeDeviceId)

        if (error) throw error
      } else {
        const { error } = await supabase
  .from('reminders')
  .insert({
    device_id: activeDeviceId,
    created_by_user_id: userId,
    updated_by_user_id: userId,
    title: cleanTitle,
    due_date: cleanDate,
    due_time: normalizedTime,
    end_date: endDate || null,
    end_time: normalizeReminderTime(endTime),
    tag,
    repeat_type: repeat,
    custom_repeat_days: repeat === 'custom' ? normalizedCustomRepeatDays : null,
    repeat_weekdays: repeat === 'weekdays' ? normalizeRepeatWeekdays(repeatWeekdays) : null,
    is_done: false,
  })
        if (error) throw error
      }

      setStatusKind('ok')
      setStatus(editingReminder ? (language === 'no' ? 'Påminnelse oppdatert' : 'Reminder updated') : (language === 'no' ? 'Påminnelse lagret' : 'Reminder saved'))
      await onSaved()
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setSaving(false)
    }
  }

  async function deleteReminder() {
    if (!editingReminder) return

    try {
      setDeleting(true)
      setStatus(null)

      const { error } = await supabase
        .from('reminders')
        .delete()
        .eq('id', editingReminder.id)
        .eq('device_id', activeDeviceId)

      if (error) throw error

      await onDeleted()
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setDeleting(false)
      setConfirmDeleteOpen(false)
    }
  }

async function completeReminderFromEditor() {
    if (!editingReminder) return
    const selectedOccurrenceDate =
      String((editingReminder as ReminderUiItem & { displayDate?: string }).displayDate ?? '').trim() || date
    try {
      setCompleting(true)
      setStatus(null)
      if (editingReminder.repeat === 'none') {
        const { error } = await supabase
          .from('reminders')
          .update({ is_done: true })
          .eq('id', editingReminder.id)
          .eq('device_id', activeDeviceId)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('reminder_completions')
          .upsert(
            { device_id: activeDeviceId, reminder_id: editingReminder.id, occurrence_date: selectedOccurrenceDate },
            { onConflict: 'reminder_id,occurrence_date', ignoreDuplicates: true }
          )
        if (error) throw error
      }
      onCompleted?.({ reminderId: editingReminder.id, occurrenceDate: selectedOccurrenceDate, repeat: editingReminder.repeat })
      setConfirmCompleteOpen(false)
      onClose()
      void onSaved()
    } catch (e: any) {
      setConfirmCompleteOpen(false)
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setCompleting(false)
    }
  }

    const scrollRef = useRef<HTMLDivElement | null>(null)
  
  return (
    <>
<div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
  <style jsx>{`
    .reminder-sheet-scroll {
      -ms-overflow-style: none;
      scrollbar-width: none;
      overscroll-behavior-x: none;
      touch-action: pan-y;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      overflow-x: hidden;
    }
    .reminder-sheet-scroll > * {
      min-width: 0;
      max-width: 100%;
    }
    .reminder-sheet-scroll::-webkit-scrollbar {
      display: none;
    }
  `}</style>

  <div className="w-full min-w-0 max-w-[420px] overflow-x-hidden overscroll-x-none touch-pan-y rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] flex flex-col max-h-[88vh]">
    <div
      ref={scrollRef}
      className="reminder-sheet-scroll flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-x-none touch-pan-y px-5 pt-5 pb-4"
    >
          <div className="flex items-center justify-between">
            <div className="tracking-widest text-sm text-[color:var(--fg-70)]">
              {editingReminder ? (language === 'no' ? 'REDIGER PÅMINNELSE' : 'EDIT REMINDER') : (language === 'no' ? 'LEGG TIL PÅMINNELSE' : 'ADD REMINDER')}
            </div>

            <button onClick={onClose} disabled={saving || deleting || completing} className="text-[color:var(--fg-60)] text-xl">
              ✕
            </button>
          </div>

          <div className="mt-5">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'TITTEL' : 'TITLE'}</div>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setStatus(null)
              }}
              placeholder={language === 'no' ? 'Tittel på påminnelse' : 'Reminder title'}
              className="mt-2 w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
            />
            <SensitiveInformationHelper language={language} />
          </div>

          <div className="mt-4">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'DATO' : 'DATE'}</div>
            <button
              type="button"
              onClick={() => setDatePickerOpen(true)}
              className="mt-2 flex w-full h-12 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
            >
              {formatReminderPickerDateLabel(language, date)}
            </button>
          </div>

          <div className="mt-4">
  <div className="tracking-widest text-xs text-[color:var(--fg-50)]">
    {language === 'no' ? 'TID (VALGFRITT)' : 'TIME (OPTIONAL)'}
  </div>

  <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
    <button
      type="button"
      onClick={() => setTimePickerOpen(true)}
      className="flex w-full h-12 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
    >
      {normalizedTime || (language === 'no' ? 'Ingen tid valgt' : 'No time selected')}
    </button>

    <button
      type="button"
      onClick={() => {
        setTime('')
        setStatus(null)
      }}
      className={`h-12 px-4 rounded-2xl border tracking-widest text-xs ${
        normalizedTime
          ? 'border-[color:var(--bd-15)] text-[color:var(--fg-70)]'
          : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
      }`}
    >
      {language === 'no' ? 'FJERN' : 'CLEAR'}
    </button>
  </div>
</div>

          <div className="mt-4 grid min-w-0 grid-cols-1 gap-4">
            {[
              {
                label: language === 'no' ? 'SLUTTDATO · VALGFRITT' : 'END DATE · OPTIONAL',
                value: endDate ? formatReminderPickerDateLabel(language, endDate) : (language === 'no' ? 'Ingen sluttdato' : 'No end date'),
                open: () => setEndDatePickerOpen(true),
                clear: () => setEndDate(''),
                selected: !!endDate,
              },
              {
                label: language === 'no' ? 'SLUTTID · VALGFRITT' : 'END TIME · OPTIONAL',
                value: normalizeReminderTime(endTime) || (language === 'no' ? 'Ingen sluttid' : 'No end time'),
                open: () => setEndTimePickerOpen(true),
                clear: () => setEndTime(''),
                selected: !!normalizeReminderTime(endTime),
              },
            ].map((field) => (
              <div key={field.label} className="min-w-0">
                <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{field.label}</div>
                <div className="mt-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <button type="button" onClick={field.open} className="flex h-12 min-w-0 items-center truncate rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]">
                    {field.value}
                  </button>
                  <button type="button" disabled={!field.selected} onClick={() => { field.clear(); setStatus(null) }} className="h-12 rounded-2xl border border-[color:var(--bd-10)] px-4 text-xs tracking-widest text-[color:var(--fg-60)] disabled:text-[color:var(--fg-40)]">
                    {language === 'no' ? 'FJERN' : 'CLEAR'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">TAG</div>
            <button
              type="button"
              onClick={() => setTagPickerOpen(true)}
              className="mt-2 flex w-full h-12 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
            >
              {reminderTagOptionLabel(language, tag)}
            </button>
          </div>

          <div className="mt-4">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'GJENTAS' : 'REPEATS'}</div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              {REMINDER_REPEAT_OPTIONS.map((opt) => {
                const active = repeat === opt.key

                return (
                  <button
                    key={opt.key}
                    onClick={() => {
                      setRepeat(opt.key)
                      if (opt.key !== 'custom') setCustomRepeatDays('')
                      if (opt.key !== 'weekdays') setRepeatWeekdays([])
                      setStatus(null)
                    }}
                    className={`h-11 rounded-2xl border text-sm transition ${
                      active
                        ? 'border-[#2aa3ff] text-[#2aa3ff]'
                        : 'border-[color:var(--bd-10)] text-[color:var(--fg-80)]'
                    }`}
                  >
                    {reminderRepeatOptionLabel(language, opt.key)}
                  </button>
                )
              })}
            </div>
          </div>

          {repeat === 'custom' && (
            <div className="mt-4">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'EGENDEFINERTE DAGER' : 'CUSTOM DAYS'}</div>
              <input
                type="number"
                min={1}
                step={1}
                value={customRepeatDays}
                onChange={(e) => {
                  const raw = e.target.value
                  setCustomRepeatDays(raw === '' ? '' : Math.max(1, Number(raw)))
                  setStatus(null)
                }}
                placeholder={language === 'no' ? 'Antall dager' : 'Number of days'}
                className="mt-2 w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
              />
            </div>
          )}

          {repeat === 'weekdays' && (
            <div className="mt-4">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'UKEDAGER' : 'WEEKDAYS'}</div>
              <div className="mt-2 grid grid-cols-7 gap-1.5">
                {(language === 'no'
                  ? ['Ma', 'Ti', 'On', 'To', 'Fr', 'Lø', 'Sø']
                  : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
                ).map((label, index) => {
                  const day = index + 1
                  const active = repeatWeekdays.includes(day)
                  return (
                    <button
                      type="button"
                      key={day}
                      aria-pressed={active}
                      onClick={() => {
                        setRepeatWeekdays((current) =>
                          current.includes(day)
                            ? current.filter((value) => value !== day)
                            : [...current, day].sort((a, b) => a - b)
                        )
                        setStatus(null)
                      }}
                      className={`h-10 rounded-xl border text-xs ${active ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-10)] text-[color:var(--fg-70)]'}`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="mt-5 min-h-[18px] text-xs">
            {status ? (
              <span
                className={
                  statusKind === 'error'
                    ? 'text-[color:var(--danger)]'
                    : statusKind === 'ok'
                      ? 'text-[#2aa3ff]'
                      : 'text-[color:var(--fg-50)]'
                }
              >
                {status}
              </span>
            ) : (
              <span> </span>
            )}
          </div>
               </div>

                           <div className="px-5 pt-4 pb-6 border-t border-[color:var(--bd-10)] bg-[color:var(--sheet-bg)]">
                <div className="grid grid-cols-1 gap-3">
            <button
              onClick={saveReminder}
              disabled={!canSave}
              className={`h-12 rounded-2xl border tracking-widest text-sm ${
                canSave
                  ? 'border-[#2aa3ff] text-[#2aa3ff]'
                  : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
              }`}
            >
              {saving ? (language === 'no' ? 'LAGRER…' : 'SAVING…') : editingReminder ? (language === 'no' ? 'LAGRE ENDRINGER' : 'SAVE CHANGES') : (language === 'no' ? 'LAGRE PÅMINNELSE' : 'SAVE REMINDER')}
            </button>

            {editingReminder && (
              <button
                onClick={() => setConfirmCompleteOpen(true)}
                disabled={saving || deleting || completing}
                className={`h-12 rounded-2xl border tracking-widest text-sm ${
                  saving || deleting || completing
                    ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                    : 'border-[#2ea75d] text-[#2ea75d]'
                }`}
              >
                {language === 'no' ? 'FULLFØR' : 'COMPLETE'}
              </button>
            )}
            {editingReminder && (
              <button
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={saving || deleting || completing}
                className={`h-12 rounded-2xl border tracking-widest text-sm ${
                  saving || deleting
                    ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                    : 'border-[color:var(--danger-bd)] text-[color:var(--danger)]'
                }`}
              >
                {language === 'no' ? 'SLETT' : 'DELETE'}
              </button>
            )}

            <button
              onClick={onClose}
              disabled={saving || deleting || completing}
              className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
            >
              {language === 'no' ? 'LUKK' : 'CLOSE'}
            </button>
          </div>
      </div>
    </div>
  </div>

      {datePickerOpen && (
        <DatePickerSheet
          language={language}
          value={parseYmdToLocalDate(date) || new Date()}
          onClose={() => setDatePickerOpen(false)}
          onApply={(d) => {
            setDate(toLocalYmd(d))
            setStatus(null)
            setDatePickerOpen(false)
          }}
        />
      )}

      {timePickerOpen && (
  <TimePickerSheet
    language={language}
    value={(() => {
      const base = parseYmdToLocalDate(date) || new Date()
      const t = normalizedTime || '12:00'
      const [hh, mm] = t.split(':').map(Number)
      base.setHours(Number.isFinite(hh) ? hh : 12, Number.isFinite(mm) ? mm : 0, 0, 0)
      return base
    })()}
    onClose={() => setTimePickerOpen(false)}
    onApply={(d) => {
      const rounded = roundToNearest5Min(d)
      setTime(`${pad2(rounded.getHours())}:${pad2(rounded.getMinutes())}`)
      setStatus(null)
      setTimePickerOpen(false)
    }}
  />
)}

      {endDatePickerOpen && (
        <DatePickerSheet
          language={language}
          value={parseYmdToLocalDate(endDate || date) || new Date()}
          onClose={() => setEndDatePickerOpen(false)}
          onApply={(d) => {
            setEndDate(toLocalYmd(d))
            setStatus(null)
            setEndDatePickerOpen(false)
          }}
        />
      )}

      {endTimePickerOpen && (
        <TimePickerSheet
          language={language}
          value={(() => {
            const base = parseYmdToLocalDate(endDate || date) || new Date()
            const [hh, mm] = (normalizeReminderTime(endTime) || normalizedTime || '12:00').split(':').map(Number)
            base.setHours(hh, mm, 0, 0)
            return base
          })()}
          onClose={() => setEndTimePickerOpen(false)}
          onApply={(d) => {
            const rounded = roundToNearest5Min(d)
            setEndTime(`${pad2(rounded.getHours())}:${pad2(rounded.getMinutes())}`)
            setStatus(null)
            setEndTimePickerOpen(false)
          }}
        />
      )}

      {tagPickerOpen && (
        <ReminderTagPickerSheet
          language={language}
          current={tag}
          onClose={() => setTagPickerOpen(false)}
          onPick={(next) => {
            setTag(next)
            setStatus(null)
            setTagPickerOpen(false)
          }}
        />
      )}

      {confirmDeleteOpen && (
        <DeleteReminderSheet
          language={language}
          deleting={deleting}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={deleteReminder}
        />
      )}
      {confirmCompleteOpen && editingReminder && (
        <CompleteReminderSheet
          language={language}
          repeating={editingReminder.repeat !== 'none'}
          completing={completing}
          onCancel={() => setConfirmCompleteOpen(false)}
          onConfirm={completeReminderFromEditor}
        />
      )}
    </>
  )
}

function DeleteReminderSheet({
  language,
  deleting,
  onCancel,
  onConfirm,
}: {
  language: AppLanguage
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'SLETT PÅMINNELSE' : 'DELETE REMINDER'}</div>
          <button onClick={onCancel} disabled={deleting} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4 text-[color:var(--fg-90)] text-base font-medium">
          {language === 'no' ? 'Er du sikker på at du vil slette denne påminnelsen?' : 'Are you sure you want to delete this reminder?'}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3">
          <button
            onClick={onConfirm}
            disabled={deleting}
            className={`h-12 rounded-2xl border tracking-widest text-sm ${
              deleting
                ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                : 'border-[color:var(--danger-bd)] text-[color:var(--danger)]'
            }`}
          >
            {deleting ? (language === 'no' ? 'SLETTER…' : 'DELETING…') : (language === 'no' ? 'SLETT' : 'DELETE')}
          </button>

          <button
            onClick={onCancel}
            disabled={deleting}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>
        </div>
      </div>
    </div>
  )
}

function CompleteReminderSheet({
  language,
  repeating,
  completing,
  onCancel,
  onConfirm,
}: {
  language: AppLanguage
  repeating: boolean
  completing: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="mt-2 text-[color:var(--fg-90)] text-base font-medium">
          {repeating
            ? language === 'no'
              ? 'Fullføre bare denne forekomsten?'
              : 'Complete this occurrence only?'
            : language === 'no'
              ? 'Fullføre denne påminnelsen?'
              : 'Complete this reminder?'}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-3">
          <button
            onClick={onCancel}
            disabled={completing}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>
          <button
            onClick={onConfirm}
            disabled={completing}
            className={`h-12 rounded-2xl border tracking-widest text-sm ${
              completing ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]' : 'border-[#2ea75d] text-[#2ea75d]'
            }`}
          >
            {completing ? (language === 'no' ? 'FULLFØRER…' : 'COMPLETING…') : language === 'no' ? 'FULLFØR' : 'COMPLETE'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ReminderTagPickerSheet({
  language,
  current,
  onClose,
  onPick,
}: {
  language: AppLanguage
  current: ReminderTag | null
  onClose: () => void
  onPick: (tag: ReminderTag | null) => void
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">TAG</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {REMINDER_TAG_OPTIONS.map((opt) => {
            const active = current === opt.key

            return (
              <button
                key={opt.key ?? 'none'}
                onClick={() => onPick(opt.key)}
                className={`h-12 rounded-2xl border tracking-widest ${
                  active ? 'border-[#2aa3ff] text-[#2aa3ff]' : 'border-[color:var(--bd-15)] text-[color:var(--fg-80)]'
                }`}
              >
                {language === 'no' ? opt.labelNo : opt.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function SurfModuleSettingsTab({
  activeDeviceId,
  userId,
  language,
  layoutKey,
  cells,
  modulesJson,
  onLocationChanged,
}: {
  activeDeviceId: string | null
  userId: string | null
  language: AppLanguage
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, any>
  onLocationChanged: (key: 'surf' | 'surf_forecast' | 'weather', value: unknown) => void
}) {
  const [surfView, setSurfView] = useState<'main' | 'log'>('main')
  const [, setSurfViewTitle] = useState('SURF')
  const [editingExperienceId, setEditingExperienceId] = useState<string | null>(null)
  const [experienceListVersion, setExperienceListVersion] = useState(0)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [showTopFade, setShowTopFade] = useState(false)
  const [showBottomFade, setShowBottomFade] = useState(false)

  const surfSlots = Object.entries(cells)
    .filter(([, m]) => m === 'surf')
    .map(([slot]) => Number(slot))
    .sort((a, b) => a - b)

  const surfInstances = (surfSlots.length ? surfSlots : [0]).map((slot, idx) => ({
    slot,
    id: idx + 1,
  }))

  const single = surfInstances.length === 1
  const surfList: SurfCfg[] = Array.isArray(modulesJson.surf) ? (modulesJson.surf as SurfCfg[]) : []

  function updateFadeState() {
    const el = scrollRef.current
    if (!el) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    const hasOverflow = el.scrollHeight > el.clientHeight + 1
    if (!hasOverflow) {
      setShowTopFade(false)
      setShowBottomFade(false)
      return
    }

    setShowTopFade(el.scrollTop > 2)
    setShowBottomFade(el.scrollTop + el.clientHeight < el.scrollHeight - 2)
  }

  function scrollToBottomSmooth() {
    if (!scrollRef.current) return
    const scroller = scrollRef.current

    const target = scroller.scrollHeight - scroller.clientHeight
    const start = scroller.scrollTop
    const distance = target - start
    const duration = 360
    const startTime = performance.now()

    function step(now: number) {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      scroller.scrollTop = start + distance * eased
      updateFadeState()
      if (t < 1) requestAnimationFrame(step)
    }

    requestAnimationFrame(step)
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    updateFadeState()

    const onScroll = () => updateFadeState()
    el.addEventListener('scroll', onScroll, { passive: true })

    const ro = new ResizeObserver(() => updateFadeState())
    ro.observe(el)

    const t1 = window.setTimeout(updateFadeState, 50)
    const t2 = window.setTimeout(updateFadeState, 180)

    return () => {
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [surfView, experienceListVersion, surfList.length])

  function commitSurfList(nextList: SurfCfg[]) {
    const fixed: SurfCfg[] = nextList
      .filter((x) => x && typeof x === 'object')
      .map((x: any) => {
        const id = Number(x.id)
        const spot = String(x.spot || '').trim().slice(0, 80)
        let spotId = String(x.spotId || '').trim().slice(0, 80)

        if (!spotId && spot) {
          const found = findSpotByLabel(spot)
          if (found?.spotId) spotId = found.spotId
        }

        const fuelPenalty = sanitizeFuelPenalty(x.fuelPenalty)
        const lat = Number.isFinite(Number(x.lat)) ? Number(x.lat) : undefined
        const lon = Number.isFinite(Number(x.lon)) ? Number(x.lon) : undefined

        const out: SurfCfg = { id, spot, spotId }
        if (lat != null) out.lat = lat
        if (lon != null) out.lon = lon
        if (fuelPenalty) out.fuelPenalty = fuelPenalty

        return out
      })
      .filter((x) => Number.isFinite(x.id) && x.id >= 1 && x.id <= 255)

    onLocationChanged('surf', fixed)
  }

  function upsertSurf(id: number, patch: Partial<SurfCfg>) {
    const next: SurfCfg[] = Array.isArray(modulesJson.surf) ? ([...modulesJson.surf] as SurfCfg[]) : []
    const idx = next.findIndex((x) => Number(x?.id) === id)

    const merged: SurfCfg = {
      ...(idx >= 0 ? (next[idx] as SurfCfg) : ({ id } as SurfCfg)),
      ...patch,
      id,
    }

    if (idx >= 0) next[idx] = merged
    else next.push(merged)

    commitSurfList(next)
  }

  const firstConfiguredSurf =
    surfInstances
      .map(({ id }) => surfList.find((x) => Number(x?.id) === id) || null)
      .find((cfg) => cfg && String(cfg.spot || cfg.spotId || '').trim()) ||
    null
  const savedForecastCfg = sanitizeSurfForecastCfg(modulesJson.surf_forecast)
  const forecastSurfCfg = savedForecastCfg || firstConfiguredSurf

  function pickForecastSpot(picked: Partial<SurfCfg>) {
    const currentFuel = sanitizeFuelPenalty(forecastSurfCfg?.fuelPenalty || { enabled: false }) || { enabled: false }
    const nextSpot = String(picked?.spot ?? '').trim()
    const forecastPatch = !isTodaysBestLabel(nextSpot)
      ? { ...picked, fuelPenalty: { ...currentFuel, enabled: false } }
      : picked
    const nextForecast = sanitizeSurfForecastCfg(forecastPatch)

    onLocationChanged('surf_forecast', nextForecast || undefined)
  }

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="relative mt-5 flex-1 min-h-0">
        {surfView === 'main' && showTopFade && (
          <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-6 bg-gradient-to-b from-[color:var(--app-bg)] to-transparent" />
        )}

        <div
          ref={scrollRef}
          className={`h-full pr-1 no-scrollbar ${
            surfView === 'main' ? 'overflow-y-auto pb-[90px]' : 'overflow-y-auto'
          }`}
        >
          {surfView === 'main' ? (
            <div className="space-y-3">
              {surfInstances.map(({ slot, id }) => {
                const cfg = surfList.find((x) => Number(x?.id) === id) || null
                const spot = cfg?.spot ? String(cfg.spot) : 'Not set'
                const fuel = (cfg?.fuelPenalty && typeof cfg.fuelPenalty === 'object' ? cfg.fuelPenalty : undefined) as
                  | FuelPenaltyCfg
                  | undefined

                const title = single ? (language === 'no' ? 'Spot' : 'Spot') : `${language === 'no' ? 'Spot' : 'Spot'} — ${slotLabel(language, layoutKey, slot)}`

                return (
                  <SurfSpotRow
                    language={language}
                    key={`${slot}-${id}`}
                    id={id}
                    title={title}
                    spotLabel={spot}
                    spotId={cfg?.spotId ? String(cfg.spotId) : ''}
                    fuelPenalty={fuel}
                    onPicked={(picked) => upsertSurf(id, picked)}
                  />
                )
              })}

              <SurfForecastCard
                activeDeviceId={activeDeviceId}
                userId={userId}
                language={language}
                cfg={forecastSurfCfg || null}
                active={surfView === 'main'}
                onPicked={pickForecastSpot}
              />

              <SurfExperienceCard
                language={language}
                refreshKey={experienceListVersion}
                onOpenLog={() => {
                  setEditingExperienceId(null)
                  setSurfView('log')
                  setSurfViewTitle('LOG EXPERIENCE')
                  requestAnimationFrame(() => {
                    if (scrollRef.current) scrollRef.current.scrollTop = 0
                  })
                }}
                onEditExperience={(experienceId) => {
                  setEditingExperienceId(experienceId)
                  setSurfView('log')
                  setSurfViewTitle('EDIT EXPERIENCE')
                  requestAnimationFrame(() => {
                    if (scrollRef.current) scrollRef.current.scrollTop = 0
                  })
                }}
                onExpandedLatest={() => {
                  window.setTimeout(() => {
                    scrollToBottomSmooth()
                  }, 80)
                }}
              />
            </div>
          ) : (
            <SurfExperienceEditor
              language={language}
              experienceId={editingExperienceId}
              onCancel={() => {
                setEditingExperienceId(null)
                setSurfView('main')
                setSurfViewTitle('SURF')
                requestAnimationFrame(() => {
                  if (scrollRef.current) scrollRef.current.scrollTop = 0
                })
              }}
              onSaved={() => {
                setEditingExperienceId(null)
                setSurfView('main')
                setSurfViewTitle('SURF')
                setExperienceListVersion((v) => v + 1)
                requestAnimationFrame(() => {
                  if (scrollRef.current) scrollRef.current.scrollTop = 0
                })
              }}
              onDeleted={() => {
                setEditingExperienceId(null)
                setSurfView('main')
                setSurfViewTitle('SURF')
                setExperienceListVersion((v) => v + 1)
                requestAnimationFrame(() => {
                  if (scrollRef.current) scrollRef.current.scrollTop = 0
                })
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}


const appSurfForecastCache = new Map<string, { exp: number; data: { spot?: string; appForecast?: AppSurfForecastDay[] } }>()

function appSurfForecastCacheKey(cfg: SurfForecastCfg) {
  const fuel = sanitizeFuelPenalty(cfg.fuelPenalty)
  return [
    String(cfg.spotId || ''),
    String(cfg.spot || ''),
    Number.isFinite(Number(cfg.lat)) ? Number(cfg.lat).toFixed(5) : '',
    Number.isFinite(Number(cfg.lon)) ? Number(cfg.lon).toFixed(5) : '',
    fuel?.enabled ? 'fuel' : 'nofuel',
    Number.isFinite(Number(fuel?.homeLat)) ? Number(fuel?.homeLat).toFixed(5) : '',
    Number.isFinite(Number(fuel?.homeLon)) ? Number(fuel?.homeLon).toFixed(5) : '',
  ].join('|')
}

function formatForecastDate(language: AppLanguage, day: AppSurfForecastDay) {
  const raw = String(day.date_local || '').trim()
  if (!raw) return String(day.date_label || '')
  const date = new Date(`${raw}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return String(day.date_label || raw)
  return new Intl.DateTimeFormat(language === 'no' ? 'nb-NO' : 'en-GB', { day: 'numeric', month: 'short' }).format(date)
}

function forecastDayTitle(language: AppLanguage, index: number, fallback: string) {
  if (index === 0) return language === 'no' ? 'I dag' : 'Today'
  if (index === 1) return language === 'no' ? 'I morgen' : 'Tomorrow'
  return fallback
}

function compactMetric(value: number | null | undefined, suffix: string) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return `${Math.round(n)}${suffix}`
}

function formatSurfForecastSwellLine(rangeLabel: string | null | undefined, periodS: number | null | undefined) {
  const range = String(rangeLabel || '--').replace(/-/g, '–')
  const period = Number(periodS)
  if (!Number.isFinite(period)) return range
  return `${range} · ${Math.round(period)}s`
}

function ForecastDirectionArrow({ degrees }: { degrees: number | null | undefined }) {
  return (
    <span className="inline-flex w-4 shrink-0 justify-center text-[color:var(--fg-70)] leading-none" style={mirrorDirectionToStyle(degrees ?? undefined)}>
      ↑
    </span>
  )
}

function AppSurfForecastRatingBars({ rating, isExperienceBased }: { rating: number | null | undefined; isExperienceBased?: boolean }) {
  const value = Math.max(0, Math.min(6, Math.round(Number(rating) || 0)))
  const color = surfRatingColor(rating)

  if (isExperienceBased) {
    return (
      <div className="flex items-center gap-1.5" aria-label={`Experience-based surf rating ${value} of 6`}>
        {Array.from({ length: 6 }).map((_, index) => {
          const face = index + 1
          const filled = face <= value
          const dots = filled ? MIRROR_DICE_DOTS[face] ?? [] : []

          return (
            <span
              key={face}
              className="relative block h-3.5 w-3.5 shrink-0 rounded-[0.2rem] border"
              style={{
                backgroundColor: filled ? color : 'transparent',
                borderColor: filled ? color : 'rgba(255,255,255,0.24)',
                borderWidth: filled ? 1 : 1.25,
                opacity: filled ? 0.96 : 0.72,
              }}
            >
              {dots.map(([left, top], dotIndex) => (
                <span
                  key={`${face}-${dotIndex}`}
                  className="absolute h-0.5 w-0.5 rounded-full"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: 'var(--app-bg)',
                  }}
                />
              ))}
            </span>
          )
        })}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5" aria-label={`Surf rating ${value} of 6`}>
      {Array.from({ length: 6 }).map((_, index) => (
        <span
          key={index}
          className="block h-2.5 w-3.5 rounded-[0.2rem] border"
          style={{
            backgroundColor: index < value ? color : 'transparent',
            borderColor: color,
            opacity: index < value ? 0.96 : 0.72,
          }}
        />
      ))}
    </div>
  )
}

function SurfForecastCard({ language, cfg, active, onPicked, activeDeviceId, userId }: { activeDeviceId: string | null; userId: string | null; language: AppLanguage; cfg: SurfForecastCfg | null; active: boolean; onPicked: (cfgPatch: Partial<SurfCfg>) => void }) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [spotName, setSpotName] = useState('')
  const [days, setDays] = useState<AppSurfForecastDay[]>([])

  const spotLabel = String(cfg?.spot || cfg?.spotId || '').trim()
  const cacheKey = cfg ? JSON.stringify([userId, activeDeviceId, appSurfForecastCacheKey(cfg)]) : ''

  useEffect(() => {
    let cancelled = false

    async function loadForecast() {
      if (!active || !cfg || !spotLabel || spotLabel === 'Not set') {
        setLoading(false)
        setError('')
        setSpotName(spotLabel || '')
        setDays([])
        return
      }

      const cached = appSurfForecastCache.get(cacheKey)
      if (cached && cached.exp > Date.now()) {
        setSpotName(String(cached.data.spot || spotLabel))
        setDays(Array.isArray(cached.data.appForecast) ? cached.data.appForecast : [])
        setError('')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      try {
        const fuel = sanitizeFuelPenalty(cfg.fuelPenalty)
        const homeLat = Number(fuel?.homeLat)
        const homeLon = Number(fuel?.homeLon)
        const data = await fetchSurfScore({
          deviceId: activeDeviceId,
          spotId: cfg.spotId,
          spot: cfg.spot,
          lat: cfg.lat,
          lon: cfg.lon,
          hours: 4,
          best: true,
          appForecast: true,
          fuelPenalty: !!fuel?.enabled,
          homeLat: Number.isFinite(homeLat) ? homeLat : undefined,
          homeLon: Number.isFinite(homeLon) ? homeLon : undefined,
        })

        if (cancelled) return
        const next = Array.isArray(data?.appForecast) ? (data.appForecast as AppSurfForecastDay[]) : []
        if (data?.meldinga_enhancement_context === true) appSurfForecastCache.delete(cacheKey)
        else appSurfForecastCache.set(cacheKey, { exp: Date.now() + 10 * 60 * 1000, data: { spot: data?.spot, appForecast: next } })
        setSpotName(String(data?.spot || spotLabel))
        setDays(next)
      } catch (e: unknown) {
        if (cancelled) return
        setDays([])
        setSpotName(spotLabel)
        setError(e instanceof Error ? e.message : String(e || 'Forecast unavailable'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadForecast()

    return () => {
      cancelled = true
    }
  }, [active, cacheKey, cfg, spotLabel, activeDeviceId])

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">FORECAST</div>
            <div className="mt-1 truncate text-xl font-semibold leading-tight text-[color:var(--fg-90)]" title={spotName || spotLabel || 'Surf forecast'}>
              {spotName || spotLabel || (language === 'no' ? 'Velg spot' : 'Choose spot')}
            </div>
            <div className="mt-1 text-sm text-[color:var(--fg-80)]">
              Only visible in app
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="shrink-0 h-10 px-4 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs hover:bg-[color:var(--panel-05)]"
          >
            {language === 'no' ? 'ENDRE' : 'CHANGE'}
          </button>
        </div>

        {!spotLabel || spotLabel === 'Not set' ? (
        <div className="mt-4 text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Velg en surfspot for å se varselet.' : 'Choose a surf spot to see the forecast.'}</div>
      ) : loading ? (
        <div className="mt-4 text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Laster varsel…' : 'Loading forecast…'}</div>
      ) : error ? (
        <div className="mt-4 text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Varsel er ikke tilgjengelig akkurat nå.' : 'Forecast is unavailable right now.'}</div>
      ) : days.length === 0 ? (
        <div className="mt-4 text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Ingen varseldata tilgjengelig.' : 'No forecast data available.'}</div>
      ) : (
        <div className="relative mt-4">
          <div className="-mx-1 flex gap-3 overflow-x-auto no-scrollbar px-1 pb-1 [-webkit-overflow-scrolling:touch] [scroll-snap-type:x_proximity]">
            {days.map((day, index) => {
              const buckets = Array.isArray(day.buckets) ? day.buckets : []
              const title = forecastDayTitle(language, index, day.label)
              return (
                <div key={String(day.date_local || day.label)} className="w-[calc((100%_-_0.75rem)/2)] shrink-0 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-3 [scroll-snap-align:start]">
                  <div className="text-lg font-medium leading-tight text-[color:var(--fg-80)]">{title}</div>

                  <div className="mt-3 space-y-3">
                    {buckets.length ? buckets.map((bucket) => (
                      <div key={`${day.date_local}-${bucket.label}`}>
                        <div className="text-[11px] tracking-[0.16em] text-[color:var(--fg-45)] uppercase">{bucket.label}</div>
                        <div className="mt-1 text-[color:var(--fg-85)]">
                          <AppSurfForecastRatingBars rating={bucket.experienceDiceValue ?? bucket.rating} isExperienceBased={Boolean(bucket.ratingFromExperience)} />
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-[color:var(--fg-65)]">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <ForecastDirectionArrow degrees={bucket.swell_direction_deg} />
                            <span className="truncate">{formatSurfForecastSwellLine(bucket.wave_height_range_label, bucket.swell_period_s)}</span>
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            <ForecastDirectionArrow degrees={bucket.wind_direction_deg} />
                            <span className="truncate">{compactMetric(bucket.wind_speed_ms, 'm/s')}</span>
                          </div>
                        </div>
                      </div>
                    )) : (
                      <div className="text-xs text-[color:var(--fg-80)]">{language === 'no' ? 'Ingen data.' : 'No data.'}</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        )}
      </div>

      {open && (
        <SurfSpotSheet
          language={language}
          title={language === 'no' ? 'Varsel' : 'Forecast'}
          hideTodaysBest={false}
          onClose={() => setOpen(false)}
          onPicked={(picked) => {
            onPicked(picked)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function WeatherModuleSettingsTab({
  language,
  layoutKey,
  cells,
  modulesJson,
  onLocationChanged,
}: {
  language: AppLanguage
  layoutKey: LayoutKey
  cells: Record<number, ModuleKey | null>
  modulesJson: Record<string, any>
  onLocationChanged: (key: 'surf' | 'surf_forecast' | 'weather', value: unknown) => void
}) {
  const weatherSlots = Object.entries(cells)
    .filter(([, m]) => m === 'weather')
    .map(([slot]) => Number(slot))
    .sort((a, b) => a - b)

  const weatherInstances = (weatherSlots.length ? weatherSlots : [0]).map((slot, idx) => ({
    slot,
    id: idx + 1,
  }))

  const single = weatherInstances.length === 1
  const weatherList: any[] = Array.isArray(modulesJson.weather) ? modulesJson.weather : []

  function commitWeatherList(nextList: any[]) {
    const fixed = nextList
      .filter((x) => x && typeof x === 'object')
      .map((x) => ({
        id: Number(x.id),
        label: String(x.label || '').slice(0, 40),
        lat: Number(x.lat),
        lon: Number(x.lon),
        units: 'metric',
        refresh: 1800000,
        hiLo: true,
        cond: true,
      }))
      .filter((x) => Number.isFinite(x.id) && x.id >= 1 && x.id <= 255 && Number.isFinite(x.lat) && Number.isFinite(x.lon))

    onLocationChanged('weather', fixed)
  }

  function upsertLocation(id: number, patch: any) {
    const next = Array.isArray(modulesJson.weather) ? [...modulesJson.weather] : []

    const idx = next.findIndex((x) => Number(x?.id) === id)

    const merged = {
      ...(idx >= 0 ? next[idx] : { id }),
      ...patch,
      id,
      units: 'metric',
      refresh: 1800000,
      hiLo: true,
      cond: true,
    }

    if (idx >= 0) next[idx] = merged
    else next.push(merged)

    commitWeatherList(next)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="mt-5 space-y-3 overflow-auto pr-1">
        {weatherInstances.map(({ slot, id }) => {
          const cfg = weatherList.find((x) => Number(x?.id) === id) || null
          const label = cfg?.label ? String(cfg.label) : 'Not set'

          const title = single ? (language === 'no' ? 'Sted' : 'Location') : `${language === 'no' ? 'Sted' : 'Location'} — ${slotLabel(language, layoutKey, slot)}`

          return (
            <WeatherLocationRow
              language={language}
              key={`${slot}-${id}`}
              id={id}
              title={title}
              label={label}
              cfg={cfg}
              onPicked={(picked) => upsertLocation(id, picked)}
            />
          )
        })}
      </div>
      <div className="flex-1" />
    </div>
  )
}

function SurfSpotRow({
  language,
  id,
  title,
  spotLabel,
  spotId,
  fuelPenalty,
  onPicked,
}: {
  language: AppLanguage
  id: number
  title: string
  spotLabel: string
  spotId: string
  fuelPenalty?: FuelPenaltyCfg
  onPicked: (cfgPatch: Partial<SurfCfg>) => void
}) {
  const [open, setOpen] = useState(false)

  const isBest = isTodaysBestLabel(spotLabel)

  const enabled = !!fuelPenalty?.enabled
  const savedAddr = String(fuelPenalty?.homeAddress ?? '').trim()
  const savedFmt = String(fuelPenalty?.formatted ?? '').trim()
  const savedLat = Number(fuelPenalty?.homeLat)
  const savedLon = Number(fuelPenalty?.homeLon)

  const hasCoords = Number.isFinite(savedLat) && Number.isFinite(savedLon)
  const homeLabel = (savedFmt || savedAddr || '').trim()

  const [homeInput, setHomeInput] = useState('')
  const [homeDirty, setHomeDirty] = useState(false)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [geoOk, setGeoOk] = useState<string | null>(null)

  useEffect(() => {
    setHomeInput('')
    setHomeDirty(false)
    setGeoError(null)
    setGeoOk(null)
  }, [spotLabel, savedAddr, savedFmt, fuelPenalty?.homeLat, fuelPenalty?.homeLon])

  function setFuelEnabled(next: boolean) {
    const curr = sanitizeFuelPenalty(fuelPenalty || { enabled: false }) || { enabled: false }
    onPicked({ fuelPenalty: { ...curr, enabled: next } })

    if (!next) {
      setHomeInput('')
      setHomeDirty(false)
      setGeoError(null)
      setGeoOk(null)
    }
  }

  async function setHome() {
    const text = homeInput.trim()
    if (!text) return

    try {
      setGeoLoading(true)
      setGeoError(null)
      setGeoOk(null)

      const resp = await fetch(`/api/geo/geocode?text=${encodeURIComponent(text)}`, { cache: 'no-store' })
      if (!resp.ok) throw new Error(`Geocode failed (${resp.status})`)

      const data: any = await resp.json()
      const lat = Number(data?.lat)
      const lon = Number(data?.lon)
      const formatted = String(data?.formatted ?? '').trim()

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error(language === 'no' ? 'Ingen koordinater returnert' : 'No coordinates returned')

      const curr = sanitizeFuelPenalty(fuelPenalty || { enabled: true }) || { enabled: true }

      onPicked({
        fuelPenalty: {
          ...curr,
          enabled: true,
          homeAddress: text,
          formatted: formatted || text,
          homeLat: lat,
          homeLon: lon,
        },
      })

      setHomeInput('')
      setHomeDirty(false)

      setGeoOk(formatted || (language === 'no' ? 'Lagret' : 'Saved'))
      setGeoError(null)
    } catch (e: any) {
      setGeoOk(null)
      setGeoError(String(e?.message || e))
    } finally {
      setGeoLoading(false)
    }
  }

  const canSet = enabled && homeDirty && !!homeInput.trim() && !geoLoading

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{title.toUpperCase()}</div>
<div className="mt-1 text-[color:var(--fg-90)] text-xl font-semibold leading-tight truncate">
  {spotLabel === 'Not set'
    ? (language === 'no' ? 'Velg spot' : 'Choose spot')
    : isBest && language === 'no'
      ? 'Dagens Beste'
      : spotLabel}
</div>
            <div className="mt-1 text-sm text-[color:var(--fg-80)]">
              {language === 'no' ? 'Dette er spoten som vises på framen.' : 'This is the spot shown on your frame.'}
            </div>
          </div>

          <button
            onClick={() => setOpen(true)}
            className="shrink-0 h-10 px-4 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs hover:bg-[color:var(--panel-05)]"
          >
            {language === 'no' ? 'ENDRE' : 'CHANGE'}
          </button>
        </div>

        {isBest && (
          <div className="mt-4 w-full">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
<div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'DIESELKNEKKEN' : 'FUEL PENALTY'}</div>
<div className="mt-1 text-[color:var(--fg-80)] text-sm">{language === 'no' ? 'Gjør spots langt unna mindre attraktive' : 'Makes far spots less attractive'}</div>
              </div>

              <Switch checked={enabled} onChange={setFuelEnabled} />
            </div>

            {enabled && (
              <div className="mt-4">
                <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'HJEMMEADRESSE' : 'HOME ADDRESS'}</div>

                <div className="mt-2 flex gap-2">
                  <input
                    value={homeInput}
                    onChange={(e) => {
                      setHomeInput(e.target.value)
                      setHomeDirty(true)
                      setGeoError(null)
                      setGeoOk(null)
                    }}
                    placeholder={homeLabel ? homeLabel : language === 'no' ? 'Skriv hjemmeadresse' : 'Type home address'}
                    className="flex-1 h-11 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none placeholder:text-[color:var(--fg-50)]"
                  />

                  <button
                    onClick={setHome}
                    disabled={!canSet}
                    className={`h-11 px-4 rounded-2xl border tracking-widest text-xs transition ${
                      !canSet ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]' : 'border-[#2aa3ff] text-[#2aa3ff]'
                    }`}
                  >
                    {geoLoading ? '…' : language === 'no' ? 'SETT' : 'SET'}
                  </button>
                </div>

                <div className="mt-2 text-xs text-[color:var(--fg-50)]">
                  {geoError ? (
                    <span className="text-[color:var(--danger)]">{geoError}</span>
                  ) : hasCoords && homeLabel ? (
                    <span className="text-[#2aa3ff]">{homeLabel}</span>
                  ) : geoOk ? (
                    <span className="text-[#2aa3ff]">{geoOk}</span>
                  ) : (
                    <span> </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {open && (
        <SurfSpotSheet
          language={language}
          title={title}
          hideTodaysBest={false}
          onClose={() => setOpen(false)}
          onPicked={(picked) => {
            const nextSpot = String(picked?.spot ?? '').trim()
            if (!isTodaysBestLabel(nextSpot)) {
              const curr = sanitizeFuelPenalty(fuelPenalty || { enabled: false }) || { enabled: false }
              onPicked({ ...picked, fuelPenalty: { ...curr, enabled: false } })
            } else {
              onPicked(picked)
            }
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function SurfExperienceCard({
  language,
  refreshKey,
  onOpenLog,
  onEditExperience,
  onExpandedLatest,
}: {
  language: AppLanguage
  refreshKey: number
  onOpenLog: () => void
  onEditExperience: (experienceId: string) => void
  onExpandedLatest: () => void
}) {
  const [items, setItems] = useState<SurfExperienceRowData[]>([])
  const [loading, setLoading] = useState(false)
  const [latestOpen, setLatestOpen] = useState(false)
  const [latestListMaxHeight, setLatestListMaxHeight] = useState<number | null>(null)
  const latestListRef = useRef<HTMLDivElement | null>(null)

  async function loadRecent() {
    try {
      setLoading(true)

      const { data: sessionData } = await supabase.auth.getSession()
      const userId = sessionData.session?.user?.id
      if (!userId) {
        setItems([])
        return
      }

      const { data, error } = await supabase
        .from('user_surf_experiences')
        .select('id, spot_id, spot, logged_at, rating_1_6, wave_height_m, wave_period_s, wave_dir_from_deg, wind_speed_ms, wind_dir_from_deg')
        .eq('user_id', userId)
        .order('logged_at', { ascending: false })

      if (error) {
        setItems([])
        return
      }

      setItems((data || []) as SurfExperienceRowData[])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRecent()
  }, [refreshKey])

  useEffect(() => {
    if (!latestOpen) {
      setLatestListMaxHeight(null)
      return
    }

    const updateListMaxHeight = () => {
      const el = latestListRef.current
      if (!el) return
      const bottomGap = 20
      const available = Math.floor(window.innerHeight - el.getBoundingClientRect().top - bottomGap)
      setLatestListMaxHeight(Math.max(available, 160))
    }

    const raf = window.requestAnimationFrame(() => {
      if (latestListRef.current) latestListRef.current.scrollTop = 0
      updateListMaxHeight()
    })
    const settleTimer = window.setTimeout(updateListMaxHeight, 220)

    window.addEventListener('resize', updateListMaxHeight)

    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(settleTimer)
      window.removeEventListener('resize', updateListMaxHeight)
    }
  }, [latestOpen])

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'LOGG ERFARING' : 'LOG EXPERIENCE'}</div>

        <div className="mt-3 text-[color:var(--fg-80)] text-sm">{language === 'no' ? 'Lagre hvordan surfen faktisk føltes.' : 'Save how the surf actually felt.'}</div>

        <div className="mt-4">
          <button
            onClick={onOpenLog}
            className="w-full h-12 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] tracking-widest text-sm transition"
          >
            {language === 'no' ? 'LOGG NY ERFARING' : 'LOG NEW EXPERIENCE'}
          </button>
        </div>

        <div className="mt-5">
          <button
            type="button"
            onClick={() => {
              setLatestOpen((v) => {
                const next = !v
                if (next) onExpandedLatest()
                return next
              })
            }}
            className="w-full flex items-center justify-between rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-3"
          >
            <div className="text-left">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'SISTE' : 'LATEST'}</div>
              <div className="mt-1 text-xs text-[color:var(--fg-80)]">
                {latestOpen
                  ? language === 'no'
                    ? 'Trykk for å skjule nylige erfaringer'
                    : 'Tap to hide recent experiences'
                  : language === 'no'
                    ? 'Trykk for å vise nylige erfaringer'
                    : 'Tap to show recent experiences'}
              </div>
            </div>

            <div
              className={`text-[color:var(--fg-60)] text-base leading-none transition-transform duration-200 ${
                latestOpen ? 'rotate-180' : 'rotate-0'
              }`}
            >
              ▾
            </div>
          </button>

          {latestOpen && (
            <div
              ref={latestListRef}
              style={latestListMaxHeight ? { maxHeight: `${latestListMaxHeight}px` } : undefined}
              className="mt-3 space-y-2 overflow-y-auto no-scrollbar pr-1 [-webkit-overflow-scrolling:touch]"
            >
                      {loading ? (
                <div className="text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Laster…' : 'Loading…'}</div>
              ) : items.length === 0 ? (
                <div className="text-sm text-[color:var(--fg-80)]">{language === 'no' ? 'Ingen erfaringer logget ennå.' : 'No experiences logged yet.'}</div>
              ) : (
                items.map((item) => {
                  const feelingChoice = ratingToFeelingChoice(item.rating_1_6)
                  const feeling = formatFeelingFromRating(language, item.rating_1_6)

                  return (
                    <div key={item.id} className="rounded-2xl border border-[color:var(--bd-10)] px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[color:var(--fg-90)] font-medium truncate">{item.spot || '--'}</div>
                          <div className="mt-1 text-xs flex items-center gap-1.5">
                            <span className={`font-medium ${feelingTextColorClass(feelingChoice)}`}>{feeling}</span>
                            <span className="text-[color:var(--fg-40)]">•</span>
                            <span className="text-[color:var(--fg-50)]">{formatTimeLabel(language, new Date(item.logged_at))}</span>
                          </div>
                        </div>

                        <div className="shrink-0 self-center">
                          <button
                            onClick={() => onEditExperience(item.id)}
                            className="h-9 px-3 rounded-xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs"
                          >
                            {language === 'no' ? 'REDIGER' : 'EDIT'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function snapMinutesTo5(min: number) {
  const rounded = Math.round(min / 5) * 5
  if (rounded >= 60) return 55
  if (rounded < 0) return 0
  return rounded
}

function SurfExperienceEditor({
  language,
  experienceId,
  onCancel,
  onSaved,
  onDeleted,
}: {
  language: AppLanguage
  experienceId: string | null
  onCancel: () => void
  onSaved: () => void
  onDeleted: () => void
}) {
  const isEdit = !!experienceId

  const [spotPickerOpen, setSpotPickerOpen] = useState(false)
  const [spotLabel, setSpotLabel] = useState(language === 'no' ? 'Velg spot' : 'Select spot')
  const [spotId, setSpotId] = useState('')

  const [feeling, setFeeling] = useState<FeelingChoice | null>(null)
  const [experienceComment, setExperienceComment] = useState('')
  const [selectedAt, setSelectedAt] = useState<Date>(() => roundToNearest5Min(new Date()))
  const [dateYmd, setDateYmd] = useState<string>(() => toDateInputValue(roundToNearest5Min(new Date())))
  const [timeHm, setTimeHm] = useState<string>(() => {
    const d = roundToNearest5Min(new Date())
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  })

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [loadingExisting, setLoadingExisting] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [statusKind, setStatusKind] = useState<'ok' | 'error' | 'info'>('info')
  const [duplicateData, setDuplicateData] = useState<any | null>(null)

  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [timePickerOpen, setTimePickerOpen] = useState(false)

  const ready = isSpotReadyForExperience(spotLabel, spotId)
  const rating_1_6 = feelingToRating(feeling)
  const canSave = !saving && ready && !!rating_1_6

  const twoColRowClass = 'grid grid-cols-2 gap-2 w-full'

  useEffect(() => {
    const [hh, mm] = String(timeHm || '00:00')
      .split(':')
      .map((v) => Number(v))

    const next = setDateParts(
      selectedAt,
      dateYmd,
      Number.isFinite(hh) ? hh : 0,
      Number.isFinite(mm) ? mm : 0
    )
    setSelectedAt(next)
  }, [dateYmd, timeHm])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (!isEdit || !experienceId) {
        const now = roundToNearest5Min(new Date())
        setSpotLabel(language === 'no' ? 'Velg spot' : 'Select spot')
        setSpotId('')
        setFeeling(null)
        setExperienceComment('')
        setSelectedAt(now)
        setDateYmd(toDateInputValue(now))
        setTimeHm(`${pad2(now.getHours())}:${pad2(now.getMinutes())}`)
        setStatus(null)
        setDuplicateData(null)
        return
      }

      try {
        setLoadingExisting(true)
        setStatus(null)
        setDuplicateData(null)

        const { data: sessionData } = await supabase.auth.getSession()
        const userId = sessionData.session?.user?.id
        if (!userId) return

        const { data, error } = await supabase
          .from('user_surf_experiences')
          .select('id, spot_id, spot, logged_at, rating_1_6, comment')
          .eq('id', experienceId)
          .eq('user_id', userId)
          .maybeSingle()

        if (error) throw error
        if (!data) throw new Error(language === 'no' ? 'Erfaring ikke funnet' : 'Experience not found')
        if (cancelled) return

        const dt = data.logged_at ? roundToNearest5Min(new Date(data.logged_at)) : roundToNearest5Min(new Date())

        setSpotLabel(String(data.spot || (language === 'no' ? 'Velg spot' : 'Select spot')))
        setSpotId(String(data.spot_id || ''))
        setFeeling(ratingToFeelingChoice(data.rating_1_6))
        setExperienceComment(String(data.comment || ''))
        setSelectedAt(dt)
        setDateYmd(toDateInputValue(dt))
        setTimeHm(`${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`)
      } catch (e: any) {
        if (!cancelled) {
          setStatusKind('error')
          setStatus(String(e?.message || e))
        }
      } finally {
        if (!cancelled) setLoadingExisting(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [experienceId, isEdit, language])

  async function doSave(mode: 'detect' | 'update_existing' | 'force_new', existingId?: string) {
    if (!ready) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Velg en surfespot først' : 'Choose a surf spot first')
      return
    }

    if (!rating_1_6) {
      setStatusKind('error')
      setStatus(language === 'no' ? 'Velg hvordan det føltes først' : 'Select how it felt first')
      return
    }

    try {
      setSaving(true)
      setStatus(null)

      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token || ''

      const effectiveMode = isEdit ? 'update_existing' : mode
      const effectiveId = isEdit ? experienceId || undefined : existingId || undefined

      const resp = await fetch('/api/surf/experience/log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
        body: JSON.stringify({
          spotId,
          spot: spotLabel,
          loggedAt: selectedAt.toISOString(),
          rating_1_6,
          mode: effectiveMode,
          existingId: effectiveId,
          comment: experienceComment,
        }),
      })

      const data: any = await resp.json().catch(() => ({}))

      if (!resp.ok) {
        throw new Error(String(data?.error || `Save failed (${resp.status})`))
      }

      if (data?.duplicate && !isEdit) {
        setDuplicateData(data)
        setStatusKind('info')
        setStatus(language === 'no' ? 'Du har allerede logget denne surfen' : 'You already logged this surf')
        return
      }

      setDuplicateData(null)
      setStatusKind('ok')
      setStatus(isEdit ? (language === 'no' ? 'Erfaring oppdatert' : 'Experience updated') : (language === 'no' ? 'Erfaring lagret' : 'Experience saved'))
      onSaved()
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setSaving(false)
    }
  }

  async function deleteExperienceFromEditor() {
    if (!experienceId) return

    try {
      setDeleting(true)
      setStatus(null)

      const { error } = await supabase.from('user_surf_experiences').delete().eq('id', experienceId)
      if (error) throw error

      onDeleted()
    } catch (e: any) {
      setStatusKind('error')
      setStatus(String(e?.message || e))
    } finally {
      setDeleting(false)
      setConfirmDeleteOpen(false)
    }
  }

  function feelingButtonClass(optKey: FeelingChoice, active: boolean) {
    if (!active) {
      return 'border-[color:var(--bd-10)] text-[color:var(--fg-80)]'
    }

    if (optKey === 'flat') return 'border-[#dc2626] text-[#dc2626]'
    if (optKey === 'poor') return 'border-[#d97706] text-[#d97706]'
    if (optKey === 'poor_fair') return 'border-[#facc15] text-[#facc15]'
    if (optKey === 'fair') return 'border-[#84cc16] text-[#84cc16]'
    if (optKey === 'good') return 'border-[#15803d] text-[#15803d]'
    if (optKey === 'epic') return 'border-[#a855f7] text-[#a855f7]'
    return 'border-[color:var(--bd-10)] text-[color:var(--fg-80)]'
  }

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        {loadingExisting ? (
          <div className="text-sm text-[color:var(--fg-50)]">{language === 'no' ? 'Laster…' : 'Loading…'}</div>
        ) : (
          <>
            <div>
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'SPOT' : 'SPOT'}</div>
              <button
                onClick={() => setSpotPickerOpen(true)}
                className="mt-2 flex w-full h-11 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
              >
                {spotLabel}
              </button>
            </div>

            <div className="mt-4">
              <div className={twoColRowClass}>
                <div className="min-w-0">
                  <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'DATO' : 'DATE'}</div>
                  <button
                    type="button"
                    onClick={() => setDatePickerOpen(true)}
                    className="mt-2 flex w-full h-11 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
                  >
                    {formatAppDate(dateYmd, language)}
                  </button>
                </div>

                <div className="min-w-0">
                  <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'TID' : 'TIME'}</div>
                  <button
                    type="button"
                    onClick={() => setTimePickerOpen(true)}
                    className="mt-2 flex w-full h-11 items-center rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 text-left text-[color:var(--fg-90)]"
                  >
                    {timeHm}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3 text-xs text-[color:var(--fg-80)]">
              {formatTimeLabel(language, selectedAt)}
            </div>

            <div className="mt-4">
              <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'HVORDAN VAR DET?' : 'HOW WAS IT?'}</div>

              <div className={`mt-2 ${twoColRowClass}`}>
                {FEELING_OPTIONS.map((opt) => {
                  const active = feeling === opt.key
                  return (
                    <button
                      key={opt.key}
                      onClick={() => setFeeling(opt.key)}
                      className={`h-11 rounded-2xl border text-sm transition ${feelingButtonClass(opt.key, active)}`}
                    >
                      {feelingLabel(language, opt.key)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="surf-experience-comment" className="tracking-widest text-xs text-[color:var(--fg-50)]">
                {language === 'no' ? 'KOMMENTAR (VALGFRITT)' : 'COMMENT (OPTIONAL)'}
              </label>
              <textarea
                id="surf-experience-comment"
                value={experienceComment}
                onChange={(event) => setExperienceComment(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder={language === 'no' ? 'Noe scoren ikke fanget opp? Vind, størrelse, kvalitet…' : "Anything the score didn't capture? Wind, size, quality…"}
                className="mt-2 w-full resize-none rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-3 text-sm text-[color:var(--fg-90)] placeholder:text-[color:var(--fg-40)]"
              />
              <div className="mt-1 text-right text-xs text-[color:var(--fg-40)]">{experienceComment.length}/500</div>
            </div>

            <div className="mt-4 space-y-2">
              <button
                onClick={() => doSave('detect')}
                disabled={!canSave}
                className={`w-full h-12 rounded-2xl border tracking-widest text-sm transition ${
                  canSave
                    ? 'border-[#2aa3ff] text-[#2aa3ff]'
                    : 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                }`}
              >
                {saving ? (language === 'no' ? 'LAGRER…' : 'SAVING…') : isEdit ? (language === 'no' ? 'LAGRE ENDRINGER' : 'SAVE CHANGES') : (language === 'no' ? 'LAGRE ERFARING' : 'SAVE EXPERIENCE')}
              </button>

              <button
                onClick={onCancel}
                disabled={saving || deleting}
                className="w-full h-12 rounded-2xl border border-[color:var(--bd-10)] text-[color:var(--fg-60)] tracking-widest text-sm"
              >
                {language === 'no' ? 'AVBRYT' : 'CANCEL'}
              </button>

              {isEdit && (
                <button
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={saving || deleting}
                  className={`w-full h-12 rounded-2xl border tracking-widest text-sm ${
                    deleting
                      ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                      : 'border-[color:var(--danger-bd)] text-[color:var(--danger)]'
                  }`}
                >
                  {deleting ? '…' : language === 'no' ? 'SLETT ERFARING' : 'DELETE EXPERIENCE'}
                </button>
              )}
            </div>

            <div className="mt-2 min-h-[18px] text-xs">
              {status ? (
                <span
                  className={
                    statusKind === 'error'
                      ? 'text-[color:var(--danger)]'
                      : statusKind === 'ok'
                        ? 'text-[#2aa3ff]'
                        : 'text-[color:var(--fg-80)]'
                  }
                >
                  {status}
                </span>
              ) : (
                <span> </span>
              )}
            </div>
          </>
        )}
      </div>

      {spotPickerOpen && (
        <SurfSpotSheet
          language={language}
          title={isEdit ? (language === 'no' ? 'Rediger erfaring' : 'Edit experience') : (language === 'no' ? 'Logg erfaring' : 'Log experience')}
          hideTodaysBest={true}
          onClose={() => setSpotPickerOpen(false)}
          onPicked={(picked) => {
            setSpotLabel(String(picked?.spot ?? (language === 'no' ? 'Velg spot' : 'Select spot')))
            setSpotId(String(picked?.spotId ?? ''))
            setSpotPickerOpen(false)
          }}
        />
      )}

      {datePickerOpen && (
        <DatePickerSheet
          language={language}
          value={selectedAt}
          onClose={() => setDatePickerOpen(false)}
          onApply={(d) => {
            const next = new Date(selectedAt)
            next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate())
            setSelectedAt(next)
            setDateYmd(toDateInputValue(next))
            setDatePickerOpen(false)
          }}
        />
      )}

      {timePickerOpen && (
        <TimePickerSheet
          language={language}
          value={selectedAt}
          onClose={() => setTimePickerOpen(false)}
          onApply={(d) => {
            const next = new Date(selectedAt)
            next.setHours(d.getHours(), d.getMinutes(), 0, 0)
            const rounded = roundToNearest5Min(next)
            setSelectedAt(rounded)
            setDateYmd(toDateInputValue(rounded))
            setTimeHm(`${pad2(rounded.getHours())}:${pad2(rounded.getMinutes())}`)
            setTimePickerOpen(false)
          }}
        />
      )}

      {duplicateData && (
        <DuplicateExperienceSheet
          language={language}
          duplicate={duplicateData}
          saving={saving}
          onClose={() => setDuplicateData(null)}
          onUpdateExisting={() => doSave('update_existing', duplicateData?.existing?.id)}
          onSaveAsNew={() => doSave('force_new')}
        />
      )}

      {confirmDeleteOpen && (
        <DeleteExperienceSheet
          language={language}
          deleting={deleting}
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={deleteExperienceFromEditor}
        />
      )}
    </>
  )
}

function DuplicateExperienceSheet({
  language,
  duplicate,
  saving,
  onClose,
  onUpdateExisting,
  onSaveAsNew,
}: {
  language: AppLanguage
  duplicate: any
  saving: boolean
  onClose: () => void
  onUpdateExisting: () => void
  onSaveAsNew: () => void
}) {
  const existing = duplicate?.existing

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'DUPLIKAT ERFARING' : 'DUPLICATE EXPERIENCE'}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4 text-[color:var(--fg-90)] text-base font-medium">{language === 'no' ? 'Du har allerede logget denne surfen.' : 'You already logged this surf.'}</div>

        <div className="mt-4 rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-4">
          <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'EKSISTERENDE' : 'EXISTING'}</div>
          <div className="mt-2 text-[color:var(--fg-90)]">{existing?.spot || '--'}</div>
          <div className="mt-1 text-sm text-[color:var(--fg-80)]">
            {existing?.logged_at ? formatTimeLabel(language, new Date(existing.logged_at)) : '--'}
          </div>
          <div className="mt-1 text-sm text-[color:var(--fg-80)]">{formatFeelingFromRating(language, existing?.rating_1_6)}</div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3">
          <button
            onClick={onUpdateExisting}
            disabled={saving}
            className={`h-12 rounded-2xl border tracking-widest text-sm ${
              saving ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]' : 'border-[#2aa3ff] text-[#2aa3ff]'
            }`}
          >
            {saving ? (language === 'no' ? 'JOBBER…' : 'WORKING…') : (language === 'no' ? 'OPPDATER EKSISTERENDE' : 'UPDATE EXISTING')}
          </button>

          <button
            onClick={onSaveAsNew}
            disabled={saving}
            className={`h-12 rounded-2xl border tracking-widest text-sm ${
              saving
                ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                : 'border-[color:var(--bd-15)] text-[color:var(--fg-80)]'
            }`}
          >
            {saving ? (language === 'no' ? 'JOBBER…' : 'WORKING…') : (language === 'no' ? 'LAGRE SOM NY' : 'SAVE AS NEW')}
          </button>

          <button
            onClick={onClose}
            disabled={saving}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>
        </div>
      </div>
    </div>
  )
}

function DeleteExperienceSheet({
  language,
  deleting,
  onCancel,
  onConfirm,
}: {
  language: AppLanguage
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'SLETT ERFARING' : 'DELETE EXPERIENCE'}</div>
          <button onClick={onCancel} disabled={deleting} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4 text-[color:var(--fg-90)] text-base font-medium">
          {language === 'no' ? 'Er du sikker på at du vil slette denne surferfaringen?' : 'Are you sure you want to delete this surf experience?'}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3">
          <button
            onClick={onConfirm}
            disabled={deleting}
            className={`h-12 rounded-2xl border tracking-widest text-sm ${
              deleting
                ? 'border-[color:var(--bd-10)] text-[color:var(--fg-40)]'
                : 'border-[color:var(--danger-bd)] text-[color:var(--danger)]'
            }`}
          >
            {deleting ? (language === 'no' ? 'SLETTER…' : 'DELETING…') : (language === 'no' ? 'SLETT' : 'DELETE')}
          </button>

          <button
            onClick={onCancel}
            disabled={deleting}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>
        </div>
      </div>
    </div>
  )
}

function DatePickerSheet({
  language,
  value,
  onClose,
  onApply,
}: {
  language: AppLanguage
  value: Date
  onClose: () => void
  onApply: (d: Date) => void
}) {
  const today = new Date()
  const todayYmd = toDateInputValue(today)

  const initialSelectedYmd = toDateInputValue(value)

  const [selectedYmd, setSelectedYmd] = useState<string>(initialSelectedYmd)
  const [viewYear, setViewYear] = useState<number>(value.getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(value.getMonth())

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(language === 'no' ? 'nb-NO' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  })

  const firstDay = new Date(viewYear, viewMonth, 1)
  const startWeekday = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate()

  const cells: Array<{
    ymd: string
    day: number
    inMonth: boolean
    isToday: boolean
    isSelected: boolean
  }> = []

  for (let i = 0; i < 42; i++) {
    let y = viewYear
    let m = viewMonth
    let d = 0
    let inMonth = true

    if (i < startWeekday) {
      inMonth = false
      d = prevMonthDays - startWeekday + i + 1
      if (m === 0) {
        y -= 1
        m = 11
      } else {
        m -= 1
      }
    } else if (i >= startWeekday + daysInMonth) {
      inMonth = false
      d = i - (startWeekday + daysInMonth) + 1
      if (m === 11) {
        y += 1
        m = 0
      } else {
        m += 1
      }
    } else {
      d = i - startWeekday + 1
    }

    const dt = new Date(y, m, d)
    const ymd = toDateInputValue(dt)

    cells.push({
      ymd,
      day: d,
      inMonth,
      isToday: ymd === todayYmd,
      isSelected: ymd === selectedYmd,
    })
  }

  function moveMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  function applyDate() {
    const [y, m, d] = selectedYmd.split('-').map(Number)
    const next = new Date(value)
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
      next.setFullYear(y, m - 1, d)
    }
    onApply(next)
  }

  const weekdayCaps = language === 'no' ? ['MAN', 'TIR', 'ONS', 'TOR', 'FRE', 'LØR', 'SØN'] : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'VELG DATO' : 'SELECT DATE'}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => moveMonth(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full text-[color:var(--fg-70)] text-2xl"
          >
            ‹
          </button>

          <div className="text-[color:var(--fg-90)] text-lg font-semibold capitalize">
            {monthLabel}
          </div>

          <button
            onClick={() => moveMonth(1)}
            className="w-10 h-10 flex items-center justify-center rounded-full text-[color:var(--fg-70)] text-2xl"
          >
            ›
          </button>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-y-2 text-center text-[11px] tracking-widest text-[color:var(--fg-45)]">
          {weekdayCaps.map((x) => (
            <div key={x}>{x}</div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-7 gap-y-2">
          {cells.map((cell) => {
            const showBlue = cell.isSelected || (!selectedYmd && cell.isToday)

            return (
              <button
                key={cell.ymd}
                onClick={() => setSelectedYmd(cell.ymd)}
                className="h-11 flex items-center justify-center"
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${
                    showBlue
                      ? 'bg-[#2aa3ff] text-white'
                      : cell.inMonth
                        ? 'text-[color:var(--fg-90)]'
                        : 'text-[color:var(--fg-30)]'
                  }`}
                >
                  {cell.day}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={onClose}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>

          <button
            onClick={applyDate}
            className="h-12 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] tracking-widest text-sm"
          >
            {language === 'no' ? 'BRUK' : 'APPLY'}
          </button>
        </div>
      </div>
    </div>
  )
}

function TimePickerSheet({
  language,
  value,
  onClose,
  onApply,
}: {
  language: AppLanguage
  value: Date
  onClose: () => void
  onApply: (d: Date) => void
}) {
  const ROW_H = 44
  const VISIBLE_ROWS = 5
  const PICKER_H = ROW_H * VISIBLE_ROWS
  const CENTER_TOP = Math.floor(VISIBLE_ROWS / 2) * ROW_H

  const BASE_HOURS = Array.from({ length: 24 }, (_, i) => i)
  const BASE_MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)

  const COPIES = 9
  const hoursLoop = Array.from({ length: COPIES }, () => BASE_HOURS).flat()
  const minutesLoop = Array.from({ length: COPIES }, () => BASE_MINUTES).flat()

  const hourSegmentH = BASE_HOURS.length * ROW_H
  const minuteSegmentH = BASE_MINUTES.length * ROW_H

  const initialHour = value.getHours()
  const initialMinute = snapMinutesTo5(value.getMinutes())

  const [hour, setHour] = useState<number>(initialHour)
  const [minute, setMinute] = useState<number>(initialMinute)

  const hourRef = useRef<HTMLDivElement | null>(null)
  const minuteRef = useRef<HTMLDivElement | null>(null)
  const hourTimerRef = useRef<number | null>(null)
  const minuteTimerRef = useRef<number | null>(null)

  const preview = useMemo(() => {
    const next = new Date(value)
    next.setHours(hour, minute, 0, 0)
    return next
  }, [value, hour, minute])

  function normalizeHourScroll(el: HTMLDivElement) {
    const min = hourSegmentH * 2
    const max = hourSegmentH * (COPIES - 2)
    if (el.scrollTop < min) el.scrollTop += hourSegmentH * Math.floor(COPIES / 2)
    if (el.scrollTop > max) el.scrollTop -= hourSegmentH * Math.floor(COPIES / 2)
  }

  function normalizeMinuteScroll(el: HTMLDivElement) {
    const min = minuteSegmentH * 2
    const max = minuteSegmentH * (COPIES - 2)
    if (el.scrollTop < min) el.scrollTop += minuteSegmentH * Math.floor(COPIES / 2)
    if (el.scrollTop > max) el.scrollTop -= minuteSegmentH * Math.floor(COPIES / 2)
  }

  function centerHourIndex(rawIndex: number) {
    const el = hourRef.current
    if (!el) return
    el.scrollTo({
      top: rawIndex * ROW_H - CENTER_TOP,
      behavior: 'smooth',
    })
  }

  function centerMinuteIndex(rawIndex: number) {
    const el = minuteRef.current
    if (!el) return
    el.scrollTo({
      top: rawIndex * ROW_H - CENTER_TOP,
      behavior: 'smooth',
    })
  }

  function pickHourFromScroll() {
    const el = hourRef.current
    if (!el) return
    normalizeHourScroll(el)

    const rawIndex = Math.round((el.scrollTop + CENTER_TOP) / ROW_H)
    const baseIndex = ((rawIndex % BASE_HOURS.length) + BASE_HOURS.length) % BASE_HOURS.length
    setHour(BASE_HOURS[baseIndex])
    centerHourIndex(rawIndex)
  }

  function pickMinuteFromScroll() {
    const el = minuteRef.current
    if (!el) return
    normalizeMinuteScroll(el)

    const rawIndex = Math.round((el.scrollTop + CENTER_TOP) / ROW_H)
    const baseIndex = ((rawIndex % BASE_MINUTES.length) + BASE_MINUTES.length) % BASE_MINUTES.length
    setMinute(BASE_MINUTES[baseIndex])
    centerMinuteIndex(rawIndex)
  }

  useEffect(() => {
    const hourEl = hourRef.current
    const minuteEl = minuteRef.current
    if (!hourEl || !minuteEl) return

    const initialHourIndex = Math.floor(COPIES / 2) * BASE_HOURS.length + initialHour
    const initialMinuteIndex =
      Math.floor(COPIES / 2) * BASE_MINUTES.length + BASE_MINUTES.findIndex((m) => m === initialMinute)

    hourEl.scrollTop = initialHourIndex * ROW_H - CENTER_TOP
    minuteEl.scrollTop = initialMinuteIndex * ROW_H - CENTER_TOP
  }, [initialHour, initialMinute])

  useEffect(() => {
    return () => {
      if (hourTimerRef.current) window.clearTimeout(hourTimerRef.current)
      if (minuteTimerRef.current) window.clearTimeout(minuteTimerRef.current)
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{language === 'no' ? 'VELG TID' : 'SELECT TIME'}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4 text-[color:var(--fg-90)] text-lg font-semibold">
          {formatTimeLabel(language, preview)}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'TIME' : 'HOUR'}</div>

            <div className="mt-2 relative rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] overflow-hidden">
              <div
                className="pointer-events-none absolute left-0 right-0 z-0 border-y border-[color:var(--bd-10)] bg-[color:var(--panel-08)]"
                style={{ top: CENTER_TOP, height: ROW_H }}
              />

              <div
                ref={hourRef}
                onScroll={() => {
                  const el = hourRef.current
                  if (!el) return
                  normalizeHourScroll(el)
                  if (hourTimerRef.current) window.clearTimeout(hourTimerRef.current)
                  hourTimerRef.current = window.setTimeout(() => {
                    pickHourFromScroll()
                  }, 70)
                }}
                className="relative z-10 overflow-x-hidden overflow-y-auto no-scrollbar touch-pan-y"
                style={{
                  height: PICKER_H,
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {hoursLoop.map((h, idx) => {
                  const active = h === hour
                  return (
                    <button
                      key={`h-${idx}`}
                      type="button"
                      onClick={() => {
                        setHour(h)
                        centerHourIndex(idx)
                      }}
                      className={`w-full text-center transition ${
                        active ? 'text-[color:var(--fg-90)] font-semibold' : 'text-[color:var(--fg-50)]'
                      }`}
                      style={{ height: ROW_H }}
                    >
                      {pad2(h)}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div>
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{language === 'no' ? 'MINUTT' : 'MINUTE'}</div>

            <div className="mt-2 relative rounded-2xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] overflow-hidden">
              <div
                className="pointer-events-none absolute left-0 right-0 z-0 border-y border-[color:var(--bd-10)] bg-[color:var(--panel-08)]"
                style={{ top: CENTER_TOP, height: ROW_H }}
              />

              <div
                ref={minuteRef}
                onScroll={() => {
                  const el = minuteRef.current
                  if (!el) return
                  normalizeMinuteScroll(el)
                  if (minuteTimerRef.current) window.clearTimeout(minuteTimerRef.current)
                  minuteTimerRef.current = window.setTimeout(() => {
                    pickMinuteFromScroll()
                  }, 70)
                }}
                className="relative z-10 overflow-x-hidden overflow-y-auto no-scrollbar touch-pan-y"
                style={{
                  height: PICKER_H,
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {minutesLoop.map((m, idx) => {
                  const active = m === minute
                  return (
                    <button
                      key={`m-${idx}`}
                      type="button"
                      onClick={() => {
                        setMinute(m)
                        centerMinuteIndex(idx)
                      }}
                      className={`w-full text-center transition ${
                        active ? 'text-[color:var(--fg-90)] font-semibold' : 'text-[color:var(--fg-50)]'
                      }`}
                      style={{ height: ROW_H }}
                    >
                      {pad2(m)}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            onClick={onClose}
            className="h-12 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-60)] tracking-widest text-sm"
          >
            {language === 'no' ? 'AVBRYT' : 'CANCEL'}
          </button>

          <button
            onClick={() => onApply(preview)}
            className="h-12 rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] tracking-widest text-sm"
          >
            {language === 'no' ? 'BRUK' : 'APPLY'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Switch({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 items-center rounded-full border transition ${
        checked ? 'bg-[#2aa3ff] border-[#2aa3ff]' : 'bg-[color:var(--panel-05)] border-[color:var(--bd-15)]'
      }`}
      style={{ padding: 2 }}
    >
      <span
        className={`block h-6 w-6 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`}
        style={{ boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}
      />
    </button>
  )
}

type SpotItem = {
  spotId: string
  label: string
  lat?: number
  lon?: number
  custom?: boolean
}

type CustomSurfSpot = {
  id: string
  user_id: string
  name: string
  lat: number
  lon: number
  spot_zoom?: number
  parking_lat: number
  parking_lon: number
  parking_zoom?: number
  swell_sector_start_deg: number
  swell_sector_end_deg: number
  swell_main_deg: number
  wind_sector_start_deg: number
  wind_sector_end_deg: number
  wind_main_deg: number
}

type SurfSpotSelection = { spot: string; spotId: string; lat?: number; lon?: number }
type CustomSurfSpotWizardProps = {
  language: AppLanguage
  onClose: () => void
  onSaved: (picked: SurfSpotSelection) => void
  editingSpot?: CustomSurfSpot | null
  onDeleted?: () => void
}

function SurfSpotSheet({
  language,
  title,
  onClose,
  onPicked,
  hideTodaysBest = false,
}: {
  language: AppLanguage
  title: string
  onClose: () => void
  onPicked: (cfgPatch: { spot: string; spotId: string; lat?: number; lon?: number }) => void
  hideTodaysBest?: boolean
}) {
  const [query, setQuery] = useState('')
  const [spots, setSpots] = useState<SpotItem[]>([])
  const [loading, setLoading] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [editingSpot, setEditingSpot] = useState<CustomSurfSpot | null>(null)
  const [customSpots, setCustomSpots] = useState<CustomSurfSpot[]>([])
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      try {
        setLoading(true)
        const resp = await fetch('/api/surf/spots', { cache: 'no-store' })
        if (!resp.ok) throw new Error('Failed')
        const data: any = await resp.json()

        const rawItems = Array.isArray(data?.items) ? data.items : []
        let list: SpotItem[] = []

        if (rawItems.length > 0 && typeof rawItems[0] === 'object') {
          list = rawItems
            .map((s: any) => ({
              spotId: String(s?.spotId ?? '').trim(),
              label: String(s?.label ?? '').trim(),
              lat: Number.isFinite(Number(s?.lat)) ? Number(s.lat) : undefined,
              lon: Number.isFinite(Number(s?.lon)) ? Number(s.lon) : undefined,
            }))
            .filter((s: any) => s.spotId.length > 0 && s.label.length > 0)
        } else {
          const rawSpots = Array.isArray(data?.spots) ? data.spots : []
          list = rawSpots
            .map((name: any) => {
              const label = String(name ?? '').trim()
              const found = findSpotByLabel(label)
              return {
                spotId: found?.spotId ?? '',
                label,
              }
            })
            .filter((s: any) => s.label.length > 0)
        }

        const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
        let customList: SpotItem[] = []
        if (accessToken) {
          const customResp = await fetch('/api/surf/custom-spots', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' })
          if (customResp.ok) {
            const customJson: any = await customResp.json()
            const rows: CustomSurfSpot[] = Array.isArray(customJson?.items) ? customJson.items : []
            if (!cancelled) setCustomSpots(rows)
            customList = rows.map((row: CustomSurfSpot) => ({
              spotId: `custom:${row.id}`,
              label: String(row.name || '').trim(),
              lat: Number(row.lat),
              lon: Number(row.lon),
              custom: true,
            }))
          }
        }
        if (!cancelled) setSpots((hideTodaysBest ? list.filter((s) => String(s.spotId || '').trim() !== '__todays_best__') : list).concat(customList))
      } catch {
        if (!cancelled) setSpots([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [hideTodaysBest])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return spots
    return spots.filter((s) => s.label.toLowerCase().includes(q))
  }, [query, spots])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{title.toUpperCase()}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4">
          <button
            onClick={() => { trackProductEvent({ event: 'custom_spot_started', surface: 'surf' }); setWizardOpen(true) }}
            className="mb-3 h-11 w-full rounded-2xl border border-[#2aa3ff] text-[#2aa3ff] text-sm font-semibold"
          >
            + {language === 'no' ? 'Legg til hemmelig spot' : 'Add secret spot'}
          </button>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'no' ? 'Søk spot' : 'Search spot'}
            className="w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
          />
        </div>

        <div className="mt-3 text-xs tracking-widest text-[color:var(--fg-40)]">
                  {loading ? (language === 'no' ? 'LASTER…' : 'LOADING…') : filtered.length > 0 ? (language === 'no' ? 'SPOTS' : 'SPOTS') : (language === 'no' ? 'INGEN SPOTS' : 'NO SPOTS')}
        </div>

        <div className="mt-3 max-h-[52vh] overflow-auto rounded-2xl border border-[color:var(--bd-10)]">
                  {loading ? (
            <div className="px-4 py-4 text-[color:var(--fg-50)]">{language === 'no' ? 'Laster…' : 'Loading…'}</div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-4 text-[color:var(--fg-50)]">{language === 'no' ? 'Ingen spots funnet' : 'No spots found'}</div>
          ) : (
            filtered.map((s) => {
              const customRow = s.custom ? customSpots.find((row) => `custom:${row.id}` === s.spotId) : null
              return <div key={`${s.spotId || 'label'}-${s.label}`} className="w-full text-left px-4 py-4 border-b border-[color:var(--bd-10)] last:border-b-0 hover:bg-[color:var(--panel-05)]">
                <div className="flex items-center justify-between gap-3">
                  <button onClick={() => onPicked({ spot: s.label, spotId: s.spotId, lat: s.lat, lon: s.lon })} className="text-left flex-1">
                    <div className="text-[color:var(--fg-90)] text-base font-medium">
                      {language === 'no' && isTodaysBestLabel(s.label) ? 'Dagens Beste' : s.label}
                    </div>
                    {s.custom ? <div className="mt-1 text-[10px] tracking-[0.12em] uppercase text-[#26b6b6]">{language === 'no' ? 'Privat' : 'Private'}</div> : null}
                  </button>
                  {s.custom ? (
                    <button
                      onClick={() => customRow && setEditingSpot(customRow)}
                      className="h-6.5 px-2.5 rounded-lg border border-[color:var(--bd-20)] text-[10px] tracking-widest text-[color:var(--fg-70)]"
                    >
                      {language === 'no' ? 'REDIGER' : 'EDIT'}
                    </button>
                  ) : null}
                </div>
              </div>
            })
          )}
        </div>
        {wizardOpen ? (
          <CustomSurfSpotWizard
            language={language}
            onClose={() => setWizardOpen(false)}
            onSaved={(picked: SurfSpotSelection) => {
              onPicked(picked)
              setWizardOpen(false)
              onClose()
            }}
          />
        ) : null}
        {editingSpot ? (
          <CustomSurfSpotWizard
            language={language}
            editingSpot={editingSpot}
            onClose={() => setEditingSpot(null)}
            onDeleted={() => {
              setEditingSpot(null)
              setSpots((prev) => prev.filter((x) => x.spotId !== `custom:${editingSpot.id}`))
            }}
            onSaved={(picked: SurfSpotSelection) => {
              setEditingSpot(null)
              setSpots((prev) => prev.map((x) => x.spotId === picked.spotId ? { ...x, label: picked.spot, lat: picked.lat, lon: picked.lon } : x))
            }}
          />
        ) : null}
      </div>
    </div>
  )
}

function WeatherLocationRow({
  language,
  id,
  title,
  label,
  cfg,
  showDetails = true,
  onPicked,
}: {
  language: AppLanguage
  id: number
  title: string
  label: string
  cfg: WeatherLocationCfg | null
  showDetails?: boolean
  onPicked: (cfgPatch: any) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="rounded-3xl border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="tracking-widest text-xs text-[color:var(--fg-50)]">{title.toUpperCase()}</div>
            <div className="mt-1 text-[color:var(--fg-90)] text-xl font-semibold leading-tight">{label === 'Not set' ? (language === 'no' ? 'Velg sted' : 'Choose location') : label}</div>
          </div>

          <button
            onClick={() => setOpen(true)}
            className="shrink-0 h-10 px-4 rounded-2xl border border-[color:var(--bd-15)] text-[color:var(--fg-70)] tracking-widest text-xs hover:bg-[color:var(--panel-05)]"
          >
            {language === 'no' ? 'ENDRE' : 'CHANGE'}
          </button>
        </div>
      </div>

      {showDetails && cfg && Number.isFinite(Number(cfg.lat)) && Number.isFinite(Number(cfg.lon)) && (
        <WeatherDetailsCard language={language} cfg={cfg} />
      )}

      {open && (
        <WeatherLocationSheet
          language={language}
          title={title}
          onClose={() => setOpen(false)}
          onPicked={(picked) => {
            onPicked(picked)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function CustomSurfSpotWizard({ language, onClose, onSaved, editingSpot = null, onDeleted }: CustomSurfSpotWizardProps) {
  const isEdit = !!editingSpot
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [name, setName] = useState(editingSpot?.name || '')
  const [spotCenter, setSpotCenter] = useState({ lat: Number(editingSpot?.lat ?? 62.2), lon: Number(editingSpot?.lon ?? 10.4) })
  const [parkingCenter, setParkingCenter] = useState({ lat: Number(editingSpot?.parking_lat ?? editingSpot?.lat ?? 62.2), lon: Number(editingSpot?.parking_lon ?? editingSpot?.lon ?? 10.4) })
  const [spotZoom, setSpotZoom] = useState(Number(editingSpot?.spot_zoom ?? 5))
  const [parkingZoom, setParkingZoom] = useState(Number(editingSpot?.parking_zoom ?? Number(editingSpot?.spot_zoom ?? 5)))
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [swellStart, setSwellStart] = useState(Number(editingSpot?.swell_sector_start_deg ?? 315))
  const [swellEnd, setSwellEnd] = useState(Number(editingSpot?.swell_sector_end_deg ?? 45))
  const [swellMain, setSwellMain] = useState(Number(editingSpot?.swell_main_deg ?? 0))
  const [swellArrowMoved, setSwellArrowMoved] = useState(false)
  const [windStart, setWindStart] = useState(Number(editingSpot?.wind_sector_start_deg ?? 45))
  const [windEnd, setWindEnd] = useState(Number(editingSpot?.wind_sector_end_deg ?? 135))
  const [windMain, setWindMain] = useState(Number(editingSpot?.wind_main_deg ?? 90))
  const [windArrowMoved, setWindArrowMoved] = useState(false)

  const lat = spotCenter.lat
  const lon = spotCenter.lon
  const parkingLat = parkingCenter.lat
  const parkingLon = parkingCenter.lon

  useEffect(() => {
    if (!swellArrowMoved) setSwellMain(sectorMidpoint(swellStart, swellEnd))
    else setSwellMain((curr) => clampAngleToSector(curr, swellStart, swellEnd))
  }, [swellStart, swellEnd, swellArrowMoved])
  useEffect(() => {
    if (!windArrowMoved) setWindMain(sectorMidpoint(windStart, windEnd))
    else setWindMain((curr) => clampAngleToSector(curr, windStart, windEnd))
  }, [windStart, windEnd, windArrowMoved])

  async function save() {
    setSaving(true)
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    const payload = { id: editingSpot?.id, name, lat, lon, spot_zoom: spotZoom, parking_lat: parkingLat, parking_lon: parkingLon, parking_zoom: parkingZoom, swell_sector_start_deg: swellStart, swell_sector_end_deg: swellEnd, swell_main_deg: swellMain, wind_sector_start_deg: windStart, wind_sector_end_deg: windEnd, wind_main_deg: windMain }
    const resp = await fetch('/api/surf/custom-spots', { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(payload) })
    setSaving(false)
    if (!resp.ok) return
    const json: any = await resp.json()
    if (!isEdit) trackProductEvent({ event: 'custom_spot_completed', surface: 'surf' })
    onSaved({ spot: name.trim(), spotId: `custom:${json?.item?.id}`, lat, lon })
    onClose()
  }
  async function onDelete() {
    if (!editingSpot?.id) return
    if (!window.confirm(language === 'no' ? 'Slette denne custom spoten?' : 'Delete this custom spot?')) return
    setDeleting(true)
    const accessToken = (await supabase.auth.getSession())?.data?.session?.access_token || ''
    await fetch('/api/surf/custom-spots', { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ id: editingSpot.id }) })
    setDeleting(false)
    onDeleted?.()
    onClose()
  }

  return <div className="fixed inset-0 z-[60] bg-[#0c1117] flex flex-col">
    <div data-ui="custom-spot-sheet" className="absolute left-4 right-4 top-4 z-20 rounded-2xl bg-[color:var(--sheet-bg)] p-4 backdrop-blur-sm border border-[color:var(--bd-15)] shadow-xl">
      <div className="text-xs tracking-[0.14em] text-[color:var(--fg-80)]">{isEdit ? (language === 'no' ? 'REDIGER HEMMELIG SPOT' : 'EDIT SECRET SPOT') : (language === 'no' ? 'LEGG TIL HEMMELIG SPOT' : 'ADD SECRET SPOT')}</div>
      <div className="mt-1 text-[11px] text-[color:var(--fg-65)]">
        {language === 'no' ? 'Kun synlig for deg — denne spoten deles ikke med andre.' : 'Private to your account — this spot is not shared with other users.'}
      </div>
      {step === 1 ? <><input data-ui="themed-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={language === 'no' ? 'Spotnavn' : 'Spot name'} className="mt-2 w-full h-11 rounded-xl border border-[color:var(--bd-15)] bg-[color:var(--input-bg)] px-3 text-[color:var(--fg-90)] outline-none placeholder:text-[color:var(--fg-40)]" />
        <div className="mt-3 text-[11px] tracking-[0.14em] text-[color:var(--fg-70)]">{language === 'no' ? 'BØLGE' : 'WAVE'}</div>
        <div className="mt-1 text-sm text-[color:var(--fg-90)]">• Move the map to center your surf spot</div><div className="text-sm text-[color:var(--fg-90)]">• Drag the handles to set swell exposure</div><div className="text-sm text-[color:var(--fg-90)]">• Drag the arrow to set best swell direction</div></> : null}
      {step === 2 ? <><div className="mt-2 text-[11px] tracking-[0.14em] text-[color:var(--fg-70)]">{language === 'no' ? 'VIND' : 'WIND'}</div><div className="mt-1 text-sm text-[color:var(--fg-90)]">• Drag the handles to set good wind directions</div><div className="text-sm text-[color:var(--fg-90)]">• Drag the arrow to set best wind direction</div></> : null}
      {step === 3 ? <><div className="mt-2 text-[11px] tracking-[0.14em] text-[color:var(--fg-70)]">{language === 'no' ? 'PARKERING' : 'PARKING'}</div><div className="mt-1 text-sm text-[color:var(--fg-90)]">• Move the map to the closest parking spot</div><div className="text-sm text-[color:var(--fg-90)]">• Place the marker where you usually park</div></> : null}
    </div>
    <div className="flex-1 relative">
      <RealTileMap
        center={step === 3 ? parkingCenter : spotCenter}
        onCenterChange={step === 3 ? setParkingCenter : setSpotCenter}
        zoom={step === 3 ? parkingZoom : spotZoom}
        onZoomChange={step === 3 ? setParkingZoom : setSpotZoom}
        markerType={step === 3 ? 'parking' : 'spot'}
        draggable={step !== 2}
      />
      {step === 1 ? <DirectionDial start={swellStart} end={swellEnd} main={swellMain} onStart={setSwellStart} onEnd={setSwellEnd} onMain={(v) => { setSwellArrowMoved(true); setSwellMain(v) }} /> : null}
      {step === 2 ? <DirectionDial start={windStart} end={windEnd} main={windMain} onStart={setWindStart} onEnd={setWindEnd} onMain={(v) => { setWindArrowMoved(true); setWindMain(v) }} /> : null}

    </div>
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-[max(20px,calc(env(safe-area-inset-bottom)+10px))]">
      <div className="pointer-events-auto grid grid-cols-2 gap-3">
        {step === 1 ? <button data-ui="secondary-control" className="h-12 rounded-xl border" onClick={onClose}>{language === 'no' ? 'Lukk' : 'Close'}</button> : <button data-ui="secondary-control" className="h-12 rounded-xl border" onClick={() => setStep((step - 1) as 1 | 2 | 3)}>{language === 'no' ? 'Tilbake' : 'Back'}</button>}
        {step < 3 ? (
          <button
            disabled={step === 1 && !name.trim()}
            className={`h-12 rounded-xl border ${step === 1 && !name.trim() ? 'cursor-not-allowed border-[color:var(--control-disabled-border)] bg-[color:var(--control-disabled-bg)] text-[color:var(--control-disabled-fg)]' : 'border-[#2aa3ff] bg-[#2aa3ff] text-[color:var(--primary-action-fg)]'}`}
            onClick={() => {
              if (step === 1 && !name.trim()) return
              setStep((step + 1) as 1 | 2 | 3)
            }}
          >
            {language === 'no' ? 'Neste' : 'Next'}
          </button>
        ) : (
          <button disabled={saving || !name.trim()} className="h-12 rounded-xl border border-[#2aa3ff] bg-[#2aa3ff] text-[color:var(--primary-action-fg)] disabled:cursor-not-allowed disabled:border-[color:var(--control-disabled-border)] disabled:bg-[color:var(--control-disabled-bg)] disabled:text-[color:var(--control-disabled-fg)]" onClick={save}>{saving ? 'Saving…' : (language === 'no' ? 'Lagre endringer' : 'Save changes')}</button>
        )}
      </div>
      {isEdit ? <div className="pointer-events-auto pt-3"><button disabled={deleting || saving} className="w-full h-12 rounded-xl border border-[color:var(--danger-bd)] bg-[color:var(--danger)]/18 text-[color:var(--danger)] disabled:cursor-not-allowed disabled:opacity-45" onClick={onDelete}>{deleting ? '…' : (language === 'no' ? 'Slett spot' : 'Delete spot')}</button></div> : null}
    </div>
  </div>
}

function RealTileMap({
  center,
  onCenterChange,
  zoom = 5,
  onZoomChange,
  markerType = 'spot',
  draggable = true,
}: {
  center: { lat: number; lon: number }
  onCenterChange: (v: { lat: number; lon: number }) => void
  zoom?: number
  onZoomChange?: (value: number) => void
  markerType?: 'spot' | 'parking'
  draggable?: boolean
}) {
  const TILE = 256
  const [localZoom, setLocalZoom] = useState(Math.max(2, Math.min(18, Math.round(zoom))))
  const [localCenter, setLocalCenter] = useState(center)
  const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180
  const clampLat = (lat: number) => Math.max(-85.0511, Math.min(85.0511, lat))
  const project = (lat: number, lon: number, z: number) => {
    const scale = TILE * (2 ** z)
    const x = (wrapLon(lon) + 180) / 360 * scale
    const sinLat = Math.sin(clampLat(lat) * Math.PI / 180)
    const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale
    return { x, y }
  }
  const unproject = (x: number, y: number, z: number) => {
    const scale = TILE * (2 ** z)
    const lon = x / scale * 360 - 180
    const n = Math.PI - 2 * Math.PI * y / scale
    const lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
    return { lat: clampLat(lat), lon: wrapLon(lon) }
  }

  const rootRef = useRef<HTMLDivElement | null>(null)
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = useRef<{ dist: number; zoomStart: number } | null>(null)
  const [viewport, setViewport] = useState({ w: 390, h: 844 })
  const rafRef = useRef<number | null>(null)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rootRef.current || !pointers.current.has(e.pointerId)) return
    const prev = pointers.current.get(e.pointerId)!
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      const dx = e.clientX - prev.x
      const dy = e.clientY - prev.y
      const c = project(localCenter.lat, localCenter.lon, localZoom)
      const nextCenter = unproject(c.x - dx, c.y - dy, localZoom)
      setLocalCenter(nextCenter)
      if (rafRef.current == null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null
          onCenterChange(nextCenter)
        })
      }
      return
    }
    if (pointers.current.size === 2) {
      const vals = [...pointers.current.values()]
      const dist = Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y)
      if (!pinchRef.current) pinchRef.current = { dist, zoomStart: localZoom }
      const delta = Math.log2(Math.max(0.2, dist / pinchRef.current.dist))
      const rawNext = Math.max(2, Math.min(18, pinchRef.current.zoomStart + delta))
      const snappedNext = Math.round(rawNext)
      if (snappedNext !== localZoom) {
        setLocalZoom(snappedNext)
        onZoomChange?.(snappedNext)
      }
    }
  }
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggable) return
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchRef.current = null
    onCenterChange(localCenter)
  }

  useEffect(() => { setLocalCenter(center) }, [center.lat, center.lon])
  useEffect(() => {
    const next = Math.max(2, Math.min(18, Math.round(zoom)))
    setLocalZoom(next)
  }, [zoom])
  useEffect(() => {
    const updateSize = () => {
      if (!rootRef.current) return
      setViewport({ w: rootRef.current.clientWidth || 390, h: rootRef.current.clientHeight || 844 })
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => {
      window.removeEventListener('resize', updateSize)
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const viewportW = viewport.w
  const viewportH = viewport.h
  const tileZoom = Math.max(2, Math.min(18, Math.round(localZoom)))
  const world = project(localCenter.lat, localCenter.lon, tileZoom)
  const halfW = viewportW / 2
  const halfH = viewportH / 2
  const left = world.x - halfW
  const top = world.y - halfH
  const firstX = Math.floor(left / TILE)
  const firstY = Math.floor(top / TILE)
  const lastX = Math.floor((left + viewportW) / TILE)
  const lastY = Math.floor((top + viewportH) / TILE)
  const maxIdx = 2 ** tileZoom

  const tiles: React.ReactNode[] = []
  for (let tx = firstX; tx <= lastX; tx += 1) {
    for (let ty = firstY; ty <= lastY; ty += 1) {
      if (ty < 0 || ty >= maxIdx) continue
      const wrappedX = ((tx % maxIdx) + maxIdx) % maxIdx
      const leftPx = tx * TILE - left
      const topPx = ty * TILE - top
      tiles.push(<img key={`${tileZoom}-${tx}-${ty}`} src={`https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${tileZoom}/${ty}/${wrappedX}`} alt="Satellite map tile" draggable={false} className="absolute select-none pointer-events-none [image-rendering:auto] [backface-visibility:hidden] [transform:translateZ(0)]" style={{ width: TILE, height: TILE, left: leftPx, top: topPx }} />)
    }
  }

  return <div ref={rootRef} className={`absolute inset-0 overflow-hidden bg-[#253744] ${draggable ? 'touch-none' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
    {tiles}
    <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/30 pointer-events-none" />
    {markerType === 'parking' ? (
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
        <svg width="34" height="42" viewBox="0 0 34 42" fill="none" aria-hidden="true">
          <path d="M17 3.5C9.54416 3.5 3.5 9.54416 3.5 17C3.5 27.1259 17 38.5 17 38.5C17 38.5 30.5 27.1259 30.5 17C30.5 9.54416 24.4558 3.5 17 3.5Z" fill="#2aa3ff" stroke="white" strokeWidth="2" />
          <circle cx="17" cy="17" r="5.2" fill="#0c1117" stroke="white" strokeWidth="1.8" />
        </svg>
      </div>
    ) : (
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-white bg-[#3ad6d0] shadow-[0_0_0_2px_rgba(0,0,0,0.35)] pointer-events-none" />
    )}
  </div>
}

function DirectionDial({ start, end, main, onStart, onEnd, onMain }: { start: number; end: number; main: number; onStart: (v: number) => void; onEnd: (v: number) => void; onMain: (v: number) => void }) {
  const size = 290
  const center = size / 2
  const r = 115
  const toXY = (deg: number, radius = r) => { const rad = (normalizeAngle(deg) - 90) * Math.PI / 180; return { x: center + Math.cos(rad) * radius, y: center + Math.sin(rad) * radius } }
  const s = toXY(start); const e = toXY(end); const m = toXY(main)
  const mainUnit = { x: m.x - center, y: m.y - center }
  const mainLen = Math.hypot(mainUnit.x, mainUnit.y) || 1
  const ux = mainUnit.x / mainLen
  const uy = mainUnit.y / mainLen
  const px = -uy
  const py = ux
  const arrowTip = { x: center, y: center }
  const arrowBase = toXY(main, r * 0.16)
  const arrowHalfWidth = 6
  const largeArc = ((end - start + 360) % 360) > 180 ? 1 : 0
  const move = (clientX: number, clientY: number, setter: (v: number) => void) => {
    const rect = (document.getElementById('direction-dial') as HTMLElement).getBoundingClientRect()
    const x = clientX - rect.left - center
    const y = clientY - rect.top - center
    setter(normalizeAngle(Math.atan2(y, x) * 180 / Math.PI + 90))
  }
  return <div id="direction-dial" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ width: size, height: size }}>
    <svg width={size} height={size} className="pointer-events-none">
      <circle cx={center} cy={center} r={r} stroke="rgba(255,255,255,.55)" strokeWidth="2" fill="none" />
      <path d={`M ${center} ${center} L ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} 1 ${e.x} ${e.y} Z`} fill="rgba(42,211,201,.35)" />
      <line x1={center} y1={center} x2={m.x} y2={m.y} stroke="#3ad6d0" strokeWidth="2.5" />
      <polygon
        points={`${arrowTip.x},${arrowTip.y} ${arrowBase.x + px * arrowHalfWidth},${arrowBase.y + py * arrowHalfWidth} ${arrowBase.x - px * arrowHalfWidth},${arrowBase.y - py * arrowHalfWidth}`}
        fill="#3ad6d0"
      />
      <circle cx={s.x} cy={s.y} r="10" fill="#3ad6d0" style={{ pointerEvents: "auto", touchAction: "none" }} onPointerDown={(ev) => { const mv = (e2: PointerEvent) => move(e2.clientX, e2.clientY, onStart); const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up) }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); ev.preventDefault() }} />
      <circle cx={e.x} cy={e.y} r="10" fill="#3ad6d0" style={{ pointerEvents: "auto", touchAction: "none" }} onPointerDown={(ev) => { const mv = (e2: PointerEvent) => move(e2.clientX, e2.clientY, onEnd); const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up) }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); ev.preventDefault() }} />
      <circle cx={m.x} cy={m.y} r="11" fill="#2aa3ff" style={{ pointerEvents: "auto", touchAction: "none" }} onPointerDown={(ev) => { const mv = (e2: PointerEvent) => move(e2.clientX, e2.clientY, (v) => onMain(clampAngleToSector(v, start, end))); const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up) }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); ev.preventDefault() }} />
    </svg>
  </div>
}


type WeatherLocationCfg = {
  id?: number | string
  label?: string
  lat?: number | string
  lon?: number | string
  units?: string
  refresh?: number
  hiLo?: boolean
  cond?: boolean
}

type WeatherDetailsData = {
  currentTempC: number | null
  apparentTempC: number | null
  wmo: number | null
  highC: number | null
  lowC: number | null
  sunrise: string | null
  sunset: string | null
  uvIndex: number | null
  currentUvIndex: number | null
  windSpeedMs: number | null
  windDirectionDeg: number | null
  precipProbability: number | null
  precipMm: number | null
  waterTempC: number | null
  waterTempMinC: number | null
  waterTempMaxC: number | null
  hourly: Array<{ time: string; tempC: number | null; wmo: number | null }>
  forecastDays: WeatherForecastDay[]
}

type WeatherForecastPeriod = {
  key: 'morning' | 'noon' | 'evening'
  label: string
  tempC: number | null
  windMs: number | null
  precipProbability: number | null
  precipMm: number | null
  wmo: number | null
}

type WeatherForecastDay = {
  date: string
  dayLabel: string
  wmo: number | null
  condition: string
  uvIndex: number | null
  periods: WeatherForecastPeriod[]
}

function weatherDetailNumber(value: unknown): number | null {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function weatherDetailArrayNumberAt(value: unknown, index: number): number | null {
  return Array.isArray(value) ? weatherDetailNumber(value[index]) : null
}

function weatherDetailArrayStringAt(value: unknown, index: number): string | null {
  if (!Array.isArray(value)) return null
  const text = String(value[index] ?? '').trim()
  return text || null
}

function weatherDetailFormatTemp(value: number | null | undefined) {
  if (value == null) return '--°'
  const n = Number(value)
  if (!Number.isFinite(n)) return '--°'
  return `${Math.round(n)}°`
}

function weatherDetailFormatWind(value: number | null | undefined) {
  if (value == null) return '--'
  const n = Number(value)
  if (!Number.isFinite(n)) return '--'
  return `${Math.round(n)} m/s`
}

function weatherDetailPrecipMmNumber(mm: number | null | undefined) {
  if (mm == null) return Number.NaN
  const m = Number(mm)
  return Number.isFinite(m) ? m : Number.NaN
}

function weatherDetailFormatPrecipMm(mm: number | null | undefined) {
  const m = weatherDetailPrecipMmNumber(mm)
  if (!Number.isFinite(m)) return '-- mm'
  const displayMm = m > 0 && m < 0.1 ? 0.1 : m
  return `${displayMm.toFixed(1)} mm`
}

function weatherDetailFormatPrecip(probability: number | null | undefined, mm: number | null | undefined) {
  const p = probability == null ? Number.NaN : Number(probability)
  const hasProbability = Number.isFinite(p)
  const m = weatherDetailPrecipMmNumber(mm)
  const hasAmount = Number.isFinite(m)
  if (!hasProbability && !hasAmount) return '--'
  if (hasAmount && m === 0) return 'Dry'
  if (hasProbability && hasAmount) return `${Math.round(p)}% · ${weatherDetailFormatPrecipMm(m)}`
  if (hasProbability) return `${Math.round(p)}%`
  return weatherDetailFormatPrecipMm(m)
}

function weatherDetailDateKey(value: unknown) {
  const text = String(value || '')
  return text.includes('T') ? text.slice(0, 10) : text
}

function weatherDetailHour(value: unknown) {
  const match = String(value || '').match(/T(\d{2})/)
  if (!match) return null
  const hour = Number(match[1])
  return Number.isFinite(hour) ? hour : null
}

function weatherDetailDayLabel(language: AppLanguage, dateKey: string) {
  if (!dateKey) return '--'
  const date = new Date(`${dateKey}T12:00:00`)
  if (Number.isNaN(date.getTime())) return dateKey.slice(5) || '--'
  return date.toLocaleDateString(language === 'no' ? 'nb-NO' : 'en-GB', { weekday: 'short' }).replace('.', '')
}

function weatherDetailPeriodIndexes(hourlyTimes: unknown[], dateKey: string, startHour: number, endHour: number) {
  return hourlyTimes.reduce<number[]>((indexes, time, index) => {
    if (weatherDetailDateKey(time) !== dateKey) return indexes
    const hour = weatherDetailHour(time)
    if (hour == null || hour < startHour || hour > endHour) return indexes
    indexes.push(index)
    return indexes
  }, [])
}

function weatherDetailNearestIndexFromIndexes(hourlyTimes: unknown[], indexes: number[], targetHour: number) {
  let bestIndex = -1
  let bestDistance = Number.POSITIVE_INFINITY
  indexes.forEach((index) => {
    const hour = weatherDetailHour(hourlyTimes[index])
    if (hour == null) return
    const distance = Math.abs(hour - targetHour)
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = index
    }
  })
  return bestIndex
}

function weatherDetailAggregatePrecipFromHourly(
  hourlyPayload: Record<string, unknown>,
  indexes: number[]
) {
  let precipProbability: number | null = null
  let precipMm = 0
  let hasPrecipMm = false
  indexes.forEach((index) => {
    const probability = weatherDetailArrayNumberAt(hourlyPayload.precipitation_probability, index)
    if (probability != null) {
      precipProbability = precipProbability == null ? probability : Math.max(precipProbability, probability)
    }

    const amountMm = weatherDetailArrayNumberAt(hourlyPayload.precipitation, index)
    if (amountMm != null) {
      precipMm += amountMm
      hasPrecipMm = true
    }
  })

  return {
    precipProbability,
    precipMm: hasPrecipMm ? precipMm : null,
  }
}

function buildWeatherDetailForecastDays(language: AppLanguage, hourlyPayload: Record<string, unknown>, daily: Record<string, unknown>): WeatherForecastDay[] {
  const no = language === 'no'
  const dailyTimes = Array.isArray(daily.time) ? daily.time : []
  const hourlyTimes = Array.isArray(hourlyPayload.time) ? hourlyPayload.time : []
  const periodDefs: Array<{ key: WeatherForecastPeriod['key']; label: string; start: number; end: number; target: number }> = [
    { key: 'morning', label: no ? 'Morgen' : 'Morning', start: 6, end: 10, target: 8 },
    { key: 'noon', label: no ? 'Midt på dagen' : 'Noon', start: 11, end: 15, target: 13 },
    { key: 'evening', label: no ? 'Kveld' : 'Evening', start: 17, end: 21, target: 19 },
  ]

  return dailyTimes.slice(0, 7).map((day, dayIndex) => {
    const dateKey = weatherDetailDateKey(day)
    const periods = periodDefs.map((period) => {
      const periodIndexes = weatherDetailPeriodIndexes(hourlyTimes, dateKey, period.start, period.end)
      const index = weatherDetailNearestIndexFromIndexes(hourlyTimes, periodIndexes, period.target)
      const precip = weatherDetailAggregatePrecipFromHourly(hourlyPayload, periodIndexes)
      return {
        key: period.key,
        label: period.label,
        tempC: index >= 0 ? weatherDetailArrayNumberAt(hourlyPayload.temperature_2m, index) : null,
        windMs: index >= 0 ? weatherDetailArrayNumberAt(hourlyPayload.wind_speed_10m, index) : null,
        precipProbability: precip.precipProbability,
        precipMm: precip.precipMm,
        wmo: index >= 0 ? weatherDetailArrayNumberAt(hourlyPayload.weather_code, index) : null,
      }
    })
    const representativeWmo = periods.find((period) => period.key === 'noon')?.wmo ?? periods.find((period) => period.wmo != null)?.wmo ?? weatherDetailArrayNumberAt(daily.weather_code, dayIndex)
    return {
      date: dateKey,
      dayLabel: weatherDetailDayLabel(language, dateKey),
      wmo: representativeWmo,
      condition: weatherDetailConditionLabel(language, representativeWmo),
      uvIndex: weatherDetailArrayNumberAt(daily.uv_index_max, dayIndex),
      periods,
    }
  })
}

function weatherDetailFormatTime(value: string | null | undefined) {
  if (!value) return '--:--'
  const match = String(value).match(/T(\d{2}:\d{2})/)
  return match?.[1] || String(value).slice(0, 5) || '--:--'
}

function weatherDetailConditionLabel(language: AppLanguage, wmo: number | null | undefined) {
  const no = language === 'no'
  if (wmo === 0) return no ? 'Klart' : 'Clear'
  if (wmo === 1) return no ? 'Mest klart' : 'Mostly clear'
  if (wmo === 2) return no ? 'Delvis skyet' : 'Partly cloudy'
  if (wmo === 3) return no ? 'Skyet' : 'Cloudy'
  if (wmo === 45 || wmo === 48) return no ? 'Tåke' : 'Fog'
  if (wmo != null && wmo >= 51 && wmo <= 57) return no ? 'Yr' : 'Drizzle'
  if (wmo != null && ((wmo >= 61 && wmo <= 67) || (wmo >= 80 && wmo <= 82))) return no ? 'Regn' : 'Rain'
  if (wmo != null && ((wmo >= 71 && wmo <= 77) || wmo === 85 || wmo === 86)) return no ? 'Snø' : 'Snow'
  if (wmo === 95 || wmo === 96 || wmo === 99) return no ? 'Torden' : 'Thunder'
  return no ? 'Skyet' : 'Cloudy'
}

function weatherDetailDirectionText(degrees: number | null | undefined) {
  const n = Number(degrees)
  if (!Number.isFinite(n)) return '--'
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return dirs[Math.round(((n % 360) + 360) % 360 / 45) % 8]
}

function weatherDetailUvLabel(language: AppLanguage, value: number | null | undefined) {
  const n = Number(value)
  const no = language === 'no'
  if (!Number.isFinite(n)) return no ? 'Ukjent' : 'Unavailable'
  if (n < 3) return no ? 'Lav' : 'Low'
  if (n < 6) return no ? 'Moderat' : 'Moderate'
  if (n < 8) return no ? 'Høy' : 'High'
  if (n < 11) return no ? 'Svært høy' : 'Very high'
  return no ? 'Ekstrem' : 'Extreme'
}

function weatherDetailWaterLabel(language: AppLanguage, value: number | null | undefined) {
  const n = Number(value)
  const no = language === 'no'
  if (!Number.isFinite(n)) return no ? 'Ikke tilgjengelig' : 'Unavailable'
  if (n < 10) return no ? 'Kaldt' : 'Cold'
  if (n < 16) return no ? 'Kjølig' : 'Cool'
  if (n < 21) return no ? 'Mildt' : 'Mild'
  return no ? 'Varmt' : 'Warm'
}

const WEATHER_DETAILS_FRESH_MS = 15 * 60 * 1000
const WEATHER_DETAILS_STALE_MS = 4 * 60 * 60 * 1000
const WEATHER_DETAILS_GRID_DEGREES = 0.05

type WeatherDetailsCacheEntry = {
  fetchedAt: number
  data: WeatherDetailsData
}

const weatherDetailsCache = new Map<string, WeatherDetailsCacheEntry>()
const weatherDetailsInFlight = new Map<string, Promise<WeatherDetailsData>>()

function weatherDetailsGridCoord(value: number) {
  return (Math.round(value / WEATHER_DETAILS_GRID_DEGREES) * WEATHER_DETAILS_GRID_DEGREES).toFixed(2)
}

function weatherDetailsCacheKey(cfg: WeatherLocationCfg) {
  const lat = Number(cfg?.lat)
  const lon = Number(cfg?.lon)
  return `grid=${weatherDetailsGridCoord(lat)},${weatherDetailsGridCoord(lon)}`
}

function weatherDetailsCachedState(cfg: WeatherLocationCfg) {
  const key = weatherDetailsCacheKey(cfg)
  const cached = weatherDetailsCache.get(key)
  if (!cached) return { key, cached: null, fresh: false, staleUsable: false, ageMs: null as number | null }
  const ageMs = Date.now() - cached.fetchedAt
  return {
    key,
    cached,
    fresh: ageMs <= WEATHER_DETAILS_FRESH_MS,
    staleUsable: ageMs <= WEATHER_DETAILS_STALE_MS,
    ageMs,
  }
}

function weatherDetailsFromPayload(language: AppLanguage, weatherPayload: unknown, marinePayload: unknown): WeatherDetailsData {
  const weather = recordFromUnknown(weatherPayload)
  const marine = recordFromUnknown(marinePayload)
  const current = recordFromUnknown(weather.current)
  const hourlyPayload = recordFromUnknown(weather.hourly)
  const daily = recordFromUnknown(weather.daily)
  const marineHourly = recordFromUnknown(marine.hourly)
  const hourlyTimes = Array.isArray(hourlyPayload.time) ? hourlyPayload.time : []
  const currentTime = String(current.time || '')
  const firstCurrentOrFutureIndex = currentTime ? hourlyTimes.findIndex((t: unknown) => String(t) >= currentTime) : -1
  const startIndex = Math.max(0, firstCurrentOrFutureIndex)
  const currentPrecipIndexes = firstCurrentOrFutureIndex >= 0 ? [firstCurrentOrFutureIndex] : []
  const currentPrecip = weatherDetailAggregatePrecipFromHourly(hourlyPayload, currentPrecipIndexes)
  const hourly = hourlyTimes.slice(startIndex, startIndex + 6).map((time: unknown, offset: number) => {
    const index = startIndex + offset
    return {
      time: weatherDetailFormatTime(String(time || '')),
      tempC: weatherDetailArrayNumberAt(hourlyPayload.temperature_2m, index),
      wmo: weatherDetailArrayNumberAt(hourlyPayload.weather_code, index),
    }
  })

  const marineTemps = Array.isArray(marineHourly.sea_surface_temperature) ? marineHourly.sea_surface_temperature : []
  const waterValues = marineTemps.map(weatherDetailNumber).filter((n: number | null): n is number => n != null)
  const waterTempC = waterValues.length ? waterValues[Math.min(Math.max(startIndex, 0), waterValues.length - 1)] : null
  const waterTempMinC = waterValues.length ? Math.min(...waterValues) : null
  const waterTempMaxC = waterValues.length ? Math.max(...waterValues) : null

  return {
    currentTempC: weatherDetailNumber(current.temperature_2m),
    apparentTempC: weatherDetailNumber(current.apparent_temperature),
    wmo: weatherDetailNumber(current.weather_code),
    highC: weatherDetailArrayNumberAt(daily.temperature_2m_max, 0),
    lowC: weatherDetailArrayNumberAt(daily.temperature_2m_min, 0),
    sunrise: weatherDetailArrayStringAt(daily.sunrise, 0),
    sunset: weatherDetailArrayStringAt(daily.sunset, 0),
    uvIndex: weatherDetailArrayNumberAt(daily.uv_index_max, 0),
    currentUvIndex: startIndex >= 0 ? weatherDetailArrayNumberAt(hourlyPayload.uv_index, startIndex) : null,
    windSpeedMs: weatherDetailNumber(current.wind_speed_10m),
    windDirectionDeg: weatherDetailNumber(current.wind_direction_10m),
    precipProbability: currentPrecip.precipProbability,
    precipMm: currentPrecip.precipMm ?? weatherDetailNumber(current.precipitation),
    waterTempC,
    waterTempMinC,
    waterTempMaxC,
    hourly,
    forecastDays: buildWeatherDetailForecastDays(language, hourlyPayload, daily),
  }
}

async function refreshWeatherDetailsData(language: AppLanguage, cfg: WeatherLocationCfg, key: string): Promise<WeatherDetailsData> {
  const lat = Number(cfg?.lat)
  const lon = Number(cfg?.lon)
  const existing = weatherDetailsInFlight.get(key)
  if (existing) {
    console.info('[weather-details-client-cache]', { key, status: 'deduped' })
    return existing
  }

  const promise = (async () => {
    console.info('[weather-details-client-cache]', { key, status: 'fresh-fetch' })
    const resp = await fetch(`/api/weather/details?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`, { cache: 'no-store' })
    if (!resp.ok) throw new Error('Weather unavailable')
    let json: unknown
    try {
      json = await resp.json()
    } catch (err) {
      console.error('[weather-details-client]', { stage: 'json-parse-failed', reason: err instanceof Error ? err.message : String(err) })
      throw new Error('Weather unavailable')
    }
    const payload = recordFromUnknown(json)
    if (!payload.weather || typeof payload.weather !== 'object') {
      console.error('[weather-details-client]', { stage: 'invalid-response-shape', reason: 'missing weather object', keys: Object.keys(payload) })
      throw new Error('Weather unavailable')
    }
    const data = weatherDetailsFromPayload(language, payload.weather, payload.marine)
    if (data.currentTempC == null || !data.forecastDays.length) {
      console.error('[weather-details-client]', {
        stage: 'missing-render-fields',
        missingFields: [
          data.currentTempC == null ? 'weather.current.temperature_2m' : '',
          !data.forecastDays.length ? 'weather.daily.time/weather.hourly.time' : '',
        ].filter(Boolean),
      })
      throw new Error('Weather unavailable')
    }
    const fetchedAtPayload = recordFromUnknown(payload.fetched_at)
    const fetchedAtMs = Date.parse(String(fetchedAtPayload.weather || ''))
    weatherDetailsCache.set(key, { fetchedAt: Number.isFinite(fetchedAtMs) ? fetchedAtMs : Date.now(), data })
    return data
  })()

  weatherDetailsInFlight.set(key, promise)
  try {
    return await promise
  } finally {
    weatherDetailsInFlight.delete(key)
  }
}



function WeatherForecastCard({ language, loading, days }: { language: AppLanguage; loading: boolean; days: WeatherForecastDay[] }) {
  const no = language === 'no'
  const visibleDays = days.slice(0, 7)

  return (
    <div className="rounded-[1.75rem] border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-4 shadow-[0_18px_45px_rgba(0,0,0,0.18)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-medium tracking-[0.22em] text-[color:var(--fg-45)]">{no ? 'KOMMENDE UKE' : 'NEXT WEEK'}</div>
          <div className="mt-1 text-base font-semibold text-[color:var(--fg-90)]">{no ? 'Morgen · dag · kveld' : 'Morning · noon · evening'}</div>
        </div>
        <div className="text-right text-[10px] font-medium uppercase tracking-[0.16em] text-[color:var(--fg-45)]">{no ? 'Varsel' : 'Forecast'}</div>
      </div>

      {loading ? (
        <div className="-mx-1 mt-4 flex gap-2 overflow-hidden px-1 pb-1">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="min-w-[9.5rem] rounded-2xl bg-[color:var(--panel-05)] px-3 py-3">
              <div className="h-3 w-10 rounded-full bg-[color:var(--panel-10)]" />
              <div className="mt-3 h-8 w-8 rounded-full bg-[color:var(--panel-10)]" />
              <div className="mt-4 space-y-2">
                <div className="h-3 rounded-full bg-[color:var(--panel-10)]" />
                <div className="h-3 rounded-full bg-[color:var(--panel-10)]" />
                <div className="h-3 rounded-full bg-[color:var(--panel-10)]" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleDays.length ? (
        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar [-webkit-overflow-scrolling:touch]">
          {visibleDays.map((day) => (
            <div key={day.date} className="min-w-[9.75rem] rounded-2xl bg-[color:var(--panel-05)] px-3 py-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--fg-90)]">{day.dayLabel}</div>
                  <div className="mt-0.5 max-w-[6.5rem] truncate text-xs font-medium text-[color:var(--fg-55)]">{day.condition}</div>
                </div>
                <div className="h-8 w-8 shrink-0 text-[color:var(--fg-85)]"><MirrorWeatherIcon wmo={day.wmo} /></div>
              </div>

              <div className="mt-3 divide-y divide-[color:var(--bd-10)] border-t border-[color:var(--bd-10)]">
                {day.periods.map((period) => (
                  <div key={period.key} className="py-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[color:var(--fg-55)]">{period.label}</span>
                      <span className="font-semibold text-[color:var(--fg-90)]">{weatherDetailFormatTemp(period.tempC)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[color:var(--fg-65)]">
                      <span>{weatherDetailFormatWind(period.windMs)}</span>
                      <span className="text-right">{weatherDetailFormatPrecip(period.precipProbability, period.precipMm)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {day.uvIndex != null ? (
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-[color:var(--bd-10)] pt-2 text-[11px] text-[color:var(--fg-65)]">
                  <span>UV</span>
                  <span className="font-semibold text-[color:var(--fg-85)]">{Math.round(day.uvIndex)}</span>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="py-5 text-center text-sm text-[color:var(--fg-65)]">{no ? 'Ukesvarsel er ikke tilgjengelig akkurat nå.' : 'Weekly forecast is unavailable right now.'}</div>
      )}
    </div>
  )
}

function WeatherDetailMetricBar({ value, max, color, min = 0 }: { value: number | null | undefined; max: number | null | undefined; color: string; min?: number | null | undefined }) {
  const n = Number(value)
  const minN = Number(min)
  const maxN = Number(max)
  const hasRange = Number.isFinite(minN) && Number.isFinite(maxN) && maxN > minN
  const pct = Number.isFinite(n)
    ? hasRange
      ? Math.max(0, Math.min(100, ((n - minN) / (maxN - minN)) * 100))
      : Number.isFinite(maxN) && n >= maxN
        ? 100
        : 0
    : 0
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[color:var(--panel-10)]">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color, opacity: Number.isFinite(n) ? 0.95 : 0.25 }} />
    </div>
  )
}

function WeatherDetailsCard({ language, cfg }: { language: AppLanguage; cfg: WeatherLocationCfg }) {
  const [data, setData] = useState<WeatherDetailsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const lat = Number(cfg?.lat)
    const lon = Number(cfg?.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setData(null)
      setError('Weather location unavailable')
      setLoading(false)
      return () => controller.abort()
    }

    const state = weatherDetailsCachedState(cfg)
    if (state.cached && state.staleUsable) {
      setData(state.cached.data)
      setError(null)
      console.info('[weather-details-client-cache]', { key: state.key, status: state.fresh ? 'hit' : 'stale-while-refresh', ageMs: state.ageMs })
      setLoading(!state.fresh)
      if (state.fresh) return () => controller.abort()
    } else {
      setLoading(true)
      setError(null)
    }

    refreshWeatherDetailsData(language, cfg, state.key)
      .then((next) => {
        if (!controller.signal.aborted) setData(next)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Weather unavailable')
        if (!state.cached?.data) setData(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [cfg?.lat, cfg?.lon, language])

  const currentTemp = weatherDetailFormatTemp(data?.currentTempC)
  const condition = weatherDetailConditionLabel(language, data?.wmo)
  const hourly = data?.hourly?.length ? data.hourly : []
  const windDirection = weatherDetailDirectionText(data?.windDirectionDeg)
  const no = language === 'no'

  return (
    <>
      <div className="rounded-[1.75rem] border border-[color:var(--bd-10)] bg-[color:var(--panel-05)] px-4 py-4 shadow-[0_18px_45px_rgba(0,0,0,0.18)]">
      {loading && !data ? (
        <div className="py-5 text-center text-sm tracking-[0.14em] text-[color:var(--fg-45)]">{no ? 'HENTER VÆR…' : 'LOADING WEATHER…'}</div>
      ) : error ? (
        <div className="py-5 text-center text-sm text-[color:var(--fg-65)]">{no ? 'Detaljert varsel er ikke tilgjengelig akkurat nå.' : 'Detailed forecast is unavailable right now.'}</div>
      ) : data ? (
        <>
          <div className="grid grid-cols-[auto_1fr] items-center gap-3">
            <div>
              <div className="text-[10px] font-medium tracking-[0.22em] text-[color:var(--fg-45)]">{no ? 'NÅ' : 'CURRENTLY'}</div>
              <div className="mt-1 text-5xl font-light leading-none tracking-[-0.08em] text-[color:var(--fg-95)]">{currentTemp}</div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="h-11 w-11 shrink-0 text-[color:var(--fg-90)]">
                <MirrorWeatherIcon wmo={data.wmo} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-semibold text-[color:var(--fg-90)]">{condition}</div>
                <div className="mt-0.5 truncate text-sm font-semibold tracking-[0.08em] text-[color:var(--fg-75)]">
                  <span>H: {weatherDetailFormatTemp(data.highC)}</span>
                  <span className="ml-2">L: {weatherDetailFormatTemp(data.lowC)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="my-4 h-px bg-[color:var(--bd-10)]" />

          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar [-webkit-overflow-scrolling:touch]">
            {hourly.map((hour) => (
              <div key={hour.time} className="min-w-[3.35rem] flex-1 rounded-2xl bg-[color:var(--panel-05)] px-2 py-2 text-center">
                <div className="text-xs font-medium text-[color:var(--fg-55)]">{hour.time.slice(0, 2)}</div>
                <div className="mx-auto mt-1 h-7 w-7 text-[color:var(--fg-85)]"><MirrorWeatherIcon wmo={hour.wmo} /></div>
                <div className="mt-1 text-sm font-semibold text-[color:var(--fg-90)]">{weatherDetailFormatTemp(hour.tempC)}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 divide-y divide-[color:var(--bd-10)] border-t border-[color:var(--bd-10)]">
            <div className="grid grid-cols-[1fr_1fr] gap-3 py-3 text-sm">
              <div className="flex items-center justify-between gap-2 text-[color:var(--fg-80)]"><span className="tracking-[0.12em] text-[color:var(--fg-50)]">{no ? 'SOL OPP' : 'SUNRISE'}</span><span className="font-semibold text-[color:var(--fg-90)]">{weatherDetailFormatTime(data.sunrise)}</span></div>
              <div className="flex items-center justify-between gap-2 text-[color:var(--fg-80)]"><span className="tracking-[0.12em] text-[color:var(--fg-50)]">{no ? 'SOL NED' : 'SUNSET'}</span><span className="font-semibold text-[color:var(--fg-90)]">{weatherDetailFormatTime(data.sunset)}</span></div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-3 text-sm"><span className="text-[color:var(--fg-70)]">{no ? 'Dagens UV-topp' : "Today’s UV Peak"}</span><span className="font-semibold text-[color:var(--fg-90)]">{data.uvIndex != null ? Math.round(data.uvIndex) : '--'}</span></div>
                <div className="mt-2"><WeatherDetailMetricBar value={data.currentUvIndex} min={0} max={data.uvIndex} color="#9be66d" /></div>
              </div>
              <div className="w-20 text-right text-sm font-medium text-[color:var(--fg-75)]">{weatherDetailUvLabel(language, data.currentUvIndex)}</div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-3 text-sm"><span className="text-[color:var(--fg-70)]">{no ? 'Vanntemperatur' : 'Water temperature'}</span><span className="font-semibold text-[color:var(--fg-90)]">{data.waterTempC != null ? weatherDetailFormatTemp(data.waterTempC) : '--'}</span></div>
                <div className="mt-2"><WeatherDetailMetricBar value={data.waterTempC} min={data.waterTempMinC} max={data.waterTempMaxC} color="#63c8ff" /></div>
              </div>
              <div className="w-24 text-right text-sm font-medium text-[color:var(--fg-75)]">{weatherDetailWaterLabel(language, data.waterTempC)}</div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-4 py-3 text-sm">
              <div className="text-[color:var(--fg-70)]">{no ? 'Vind' : 'Wind'}</div>
              <div className="flex items-center gap-3 font-semibold text-[color:var(--fg-90)]">
                <span>{data.windSpeedMs != null ? `${Math.round(data.windSpeedMs)} m/s` : '--'}</span>
                <span className="inline-flex text-base leading-none text-[color:var(--fg-70)]" style={mirrorDirectionToStyle(data.windDirectionDeg ?? undefined)}>↑</span>
                <span>{windDirection}</span>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-4 pt-3 text-sm">
              <div className="text-[color:var(--fg-70)]">{no ? 'Nedbør' : 'Precipitation'}</div>
              <div className="font-semibold text-[color:var(--fg-90)]">{weatherDetailFormatPrecip(data.precipProbability, data.precipMm)}</div>
            </div>
          </div>
        </>
      ) : null}
      </div>
      <WeatherForecastCard language={language} loading={loading && !data} days={data?.forecastDays ?? []} />
    </>
  )
}

function WeatherLocationSheet({
  language,
  title,
  onClose,
  onPicked,
}: {
  language: AppLanguage
  title: string
  onClose: () => void
  onPicked: (cfgPatch: any) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setLoading(false)
      return
    }

    setLoading(true)
    const controller = new AbortController()

    const handle = window.setTimeout(async () => {
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=${language === 'no' ? 'no' : 'en'}&format=json`

        const resp = await fetch(url, { signal: controller.signal })
        if (!resp.ok) throw new Error('Search failed')

        const data = await resp.json()
        if (!controller.signal.aborted) setResults(Array.isArray(data?.results) ? data.results : [])
      } catch {
        if (!controller.signal.aborted) setResults([])
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 250)

    return () => { window.clearTimeout(handle); controller.abort() }
  }, [query, language])

  function pick(r: any) {
    const label = String(r?.name || '').trim()

    const lat = Number(r?.latitude)
    const lon = Number(r?.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return

    onPicked({
      label: label.slice(0, 40),
      lat,
      lon,
      units: 'metric',
      refresh: 1800000,
      hiLo: true,
      cond: true,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[color:var(--overlay-55)]">
      <div className="w-full max-w-[420px] rounded-t-3xl bg-[color:var(--sheet-bg)] border-t border-[color:var(--bd-10)] px-5 pt-5 pb-8">
        <div className="flex items-center justify-between">
          <div className="tracking-widest text-sm text-[color:var(--fg-70)]">{title.toUpperCase()}</div>
          <button onClick={onClose} className="text-[color:var(--fg-60)] text-xl">
            ✕
          </button>
        </div>

        <div className="mt-4">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'no' ? 'Søk by' : 'Search city'}
            className="w-full h-12 rounded-2xl bg-[color:var(--panel-05)] border border-[color:var(--bd-10)] px-4 text-[color:var(--fg-90)] outline-none"
          />
        </div>

        <div className="mt-3 text-xs tracking-widest text-[color:var(--fg-40)]">
                  {loading ? (language === 'no' ? 'SØKER…' : 'SEARCHING…') : results.length > 0 ? (language === 'no' ? 'RESULTATER' : 'RESULTS') : query.trim().length >= 2 ? (language === 'no' ? 'INGEN RESULTATER' : 'NO RESULTS') : ''}
        </div>

        <div className="mt-3 max-h-[52vh] overflow-auto rounded-2xl border border-[color:var(--bd-10)]">
          {results.map((r, idx) => {
            const name = String(r?.name || '')
            const admin1 = r?.admin1 ? String(r.admin1) : ''
            const country = r?.country_code ? String(r.country_code) : r?.country ? String(r.country) : ''
            const line = [name, admin1, country].filter(Boolean).join(', ')

            return (
              <button
                key={idx}
                onClick={() => pick(r)}
                className="w-full text-left px-4 py-4 border-b border-[color:var(--bd-10)] last:border-b-0 hover:bg-[color:var(--panel-05)]"
              >
                <div className="text-[color:var(--fg-90)] text-base font-medium">{line}</div>
                <div className="text-[color:var(--fg-40)] text-xs mt-1">{`${r?.latitude}, ${r?.longitude}`}</div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function FramePreview({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`w-full h-full flex flex-col ${className}`}>{children}</div>
}
function HLine() {
  return <div className="h-px bg-[color:var(--bd-15)]" />
}
function VLine() {
  return <div className="w-px bg-[color:var(--bd-15)]" />
}
