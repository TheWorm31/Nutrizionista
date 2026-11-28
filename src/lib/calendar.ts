import { google } from 'googleapis'
import { appendToSheet } from './sheets'

// Initialize Google Calendar API
const calendar = google.calendar({ version: 'v3' })

export interface CalendarSlot {
  id: string
  title: string
  start: Date
  end: Date
  description?: string
  isAvailable: boolean
}

export async function getAvailableSlots(): Promise<CalendarSlot[]> {
  try {
    const slots = await getRealCalendarEvents()
    
    if (slots && slots.length > 0) {
      console.log(`Found ${slots.length} available calendar slots from Google Calendar`)
      return slots
    }
    
    console.log('No specific events returned, generating default slots for Mercoledì e Sabato')
    return calculateAvailableSlots([])

  } catch (error) {
    console.error('Error fetching available slots, falling back to default slots:', error)
    return calculateAvailableSlots([])
  }
}

// Helper to create an exact date in Europe/Rome timezone
function createRomeDate(year: number, month: number, day: number, hour: number, minute = 0): Date {
  const m = String(month).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  const h = String(hour).padStart(2, '0')
  const min = String(minute).padStart(2, '0')

  const testIso = `${year}-${m}-${d}T12:00:00Z`
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Rome',
    timeZoneName: 'shortOffset'
  }).formatToParts(new Date(testIso))
  const tzPart = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+1'
  const match = tzPart.match(/GMT([+-]\d+)(?::(\d+))?/)
  let offsetHours = 1
  let offsetMins = 0
  if (match) {
    offsetHours = parseInt(match[1], 10)
    offsetMins = match[2] ? parseInt(match[2], 10) : 0
  }
  const sign = offsetHours >= 0 ? '+' : '-'
  const absH = String(Math.abs(offsetHours)).padStart(2, '0')
  const absM = String(offsetMins).padStart(2, '0')
  const offsetString = `${sign}${absH}:${absM}`

  return new Date(`${year}-${m}-${d}T${h}:${min}:00${offsetString}`)
}

export async function getRealCalendarEvents(): Promise<CalendarSlot[]> {
  try {
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    
    if (!process.env.GOOGLE_CALENDAR_CLIENT_EMAIL || !process.env.GOOGLE_CALENDAR_PRIVATE_KEY) {
      console.log('Google Calendar credentials not configured, falling back to standard slots')
      return calculateAvailableSlots([])
    }

    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: process.env.GOOGLE_CALENDAR_CLIENT_EMAIL,
        private_key: process.env.GOOGLE_CALENDAR_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      },
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    })

    const calendar = google.calendar({ version: 'v3', auth })

    // Get events from Google Calendar for the next 28 days (4 weeks)
    const response = await calendar.events.list({
      calendarId: calendarId,
      timeMin: new Date().toISOString(),
      timeMax: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    })

    const events = response.data.items || []
    console.log(`Retrieved ${events.length} events from Google Calendar`)

    // Calculate available slots by finding gaps in your schedule
    const availableSlots = calculateAvailableSlots(events)
    
    return availableSlots

  } catch (error) {
    console.error('Error fetching real calendar events, using standard availability:', error)
    return calculateAvailableSlots([])
  }
}

function calculateAvailableSlots(events: any[]): CalendarSlot[] {
  const slots: CalendarSlot[] = []
  const now = new Date()

  // Potential appointment times (8 AM - 7 PM, 1-hour slots, 12-13 lunch break)
  const potentialSlots = [
    { start: 8, end: 9 },
    { start: 9, end: 10 },
    { start: 10, end: 11 },
    { start: 11, end: 12 },
    { start: 13, end: 14 },
    { start: 14, end: 15 },
    { start: 15, end: 16 },
    { start: 16, end: 17 },
    { start: 17, end: 18 },
    { start: 18, end: 19 }
  ]

  // Get current date components in Europe/Rome
  const romeNowStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now) // Format: YYYY-MM-DD

  const [currentY, currentM, currentD] = romeNowStr.split('-').map(Number)
  const baseRomeDate = new Date(Date.UTC(currentY, currentM - 1, currentD))

  // Generate appointment slots for the next 28 days (4 weeks)
  for (let i = 1; i <= 28; i++) {
    const targetDate = new Date(baseRomeDate)
    targetDate.setUTCDate(baseRomeDate.getUTCDate() + i)

    const year = targetDate.getUTCFullYear()
    const month = targetDate.getUTCMonth() + 1
    const day = targetDate.getUTCDate()
    const dayOfWeek = targetDate.getUTCDay() // 0 = Sun, 3 = Wed, 6 = Sat

    // ONLY Wednesday (3) and Saturday (6) are available for visits
    if (dayOfWeek !== 3 && dayOfWeek !== 6) {
      continue
    }

    potentialSlots.forEach((slotDef) => {
      const slotStart = createRomeDate(year, month, day, slotDef.start, 0)
      const slotEnd = createRomeDate(year, month, day, slotDef.end, 0)

      // Skip past slots or slots starting in less than 2 hours
      if (slotStart.getTime() <= Date.now() + 2 * 60 * 60 * 1000) {
        return
      }

      // Check if this slot conflicts with any existing Google Calendar events
      const hasConflict = events.some(event => {
        // Ignore cancelled events and transparent ("free") events
        if (event.status === 'cancelled') return false
        if (event.transparency === 'transparent') return false

        let eventStart: Date
        let eventEnd: Date

        if (event.start?.dateTime && event.end?.dateTime) {
          eventStart = new Date(event.start.dateTime)
          eventEnd = new Date(event.end.dateTime)
        } else if (event.start?.date && event.end?.date) {
          // All-day event
          const [sy, sm, sd] = event.start.date.split('-').map(Number)
          const [ey, em, ed] = event.end.date.split('-').map(Number)
          eventStart = createRomeDate(sy, sm, sd, 0, 0)
          eventEnd = createRomeDate(ey, em, ed, 0, 0)
        } else {
          return false
        }

        // Check if the appointment slot overlaps with the existing event
        return (slotStart < eventEnd && slotEnd > eventStart)
      })

      // If no conflict, this slot is available
      if (!hasConflict) {
        slots.push({
          id: `slot-${year}-${month}-${day}-${slotDef.start}`,
          title: 'Disponibile',
          start: slotStart,
          end: slotEnd,
          description: 'Prima visita nutrizionale',
          isAvailable: true
        })
      }
    })
  }

  console.log(`Calculated ${slots.length} available slots (Mercoledì e Sabato) from calendar data`)
  return slots
}

export async function syncWithGoogleCalendar(): Promise<boolean> {
  try {
    // For demo purposes, we'll use wizliza@gmail.com as the calendar
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    
    if (!process.env.GOOGLE_CALENDAR_API_KEY) {
      console.log('Google Calendar API key not configured, skipping sync')
      return true
    }

    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: process.env.GOOGLE_CALENDAR_CLIENT_EMAIL,
        private_key: process.env.GOOGLE_CALENDAR_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      },
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    })

    const calendar = google.calendar({ version: 'v3', auth })

    // Get events from Google Calendar
    const response = await calendar.events.list({
      calendarId: calendarId,
      timeMin: new Date().toISOString(),
      timeMax: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // Next 30 days
      singleEvents: true,
      orderBy: 'startTime',
    })

    const events = response.data.items || []

    // No longer caching in Supabase
    return true
  } catch (error) {
    console.error('Error syncing with Google Calendar:', error)
    return false
  }
}

export async function bookAppointment(slot: CalendarSlot, contactData: {
  nome: string
  cognome: string
  email: string
  telefono?: string
  messaggio?: string
  visitType?: string
  studio?: string
  serviceName?: string
  servicePrice?: string
}): Promise<boolean> {
  try {
    // Using 'primary' or the specific calendar ID
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: process.env.GOOGLE_CALENDAR_CLIENT_EMAIL,
        private_key: process.env.GOOGLE_CALENDAR_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      },
      scopes: [
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/spreadsheets'
      ],
    })

    const calendar = google.calendar({ version: 'v3', auth })

    const studioName = contactData.studio === 'milano' ? 'Studio di psicologia Michele Facci (Milano)' : 'Osteopatia Brambilla (Carugate)'
    const modalityLabel = `In Studio (${studioName})`
    
    const locationStr = contactData.studio === 'milano'
      ? 'Piazza Emilia 5, Milano 20129 (Studio di psicologia Michele Facci)'
      : 'Via Garibaldi 23, Carugate 20061 (Osteopatia Brambilla)'

    const serviceStr = contactData.serviceName 
      ? (contactData.servicePrice ? `${contactData.serviceName} (${contactData.servicePrice})` : contactData.serviceName)
      : 'Non specificato'

    // 1. Try to create Google Calendar Event (Non-blocking)
    try {
      await calendar.events.insert({
        calendarId: calendarId,
        requestBody: {
          summary: `Prenotazione: ${contactData.nome} ${contactData.cognome} - ${contactData.serviceName || 'Visita'}`,
          location: locationStr,
          description: `Cliente: ${contactData.nome} ${contactData.cognome}\nEmail: ${contactData.email}\nTelefono: ${contactData.telefono || 'Non fornito'}\nPrestazione: ${serviceStr}\nSede: ${modalityLabel}\n\nMotivo della visita:\n${contactData.messaggio || 'Non specificato'}`,
          start: {
            dateTime: new Date(slot.start).toISOString(),
          },
          end: {
            dateTime: new Date(slot.end).toISOString(),
          },
        },
      })
      console.log('Google Calendar event created successfully')
    } catch (calError: any) {
      console.error('FAILED to create Google Calendar event:', calError.message)
      if (calError.response) {
        console.error('Calendar API Error Details:', JSON.stringify(calError.response.data, null, 2))
      }
    }

    // 2. Save appointment to Google Sheets (including Modalità, Sede e Prestazione)
    const timestamp = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })
    const success = await appendToSheet([
      timestamp,
      contactData.nome.trim(),
      contactData.cognome.trim(),
      contactData.email.trim().toLowerCase(),
      contactData.telefono?.trim() || 'N/A',
      contactData.messaggio || 'Nessun messaggio',
      'PRENOTAZIONE',
      new Date(slot.start).toLocaleString('it-IT'),
      'In Presenza',
      studioName,
      serviceStr
    ])

    return success
  } catch (error: any) {
    console.error('CRITICAL ERROR in bookAppointment:', error.message || error)
    return false
  }
}

// Generate realistic available slots based on your actual schedule
export function generateSampleSlots(): CalendarSlot[] {
  // Based on your actual calendar, you're completely booked with:
  // 8-9 AM Break, 9-10 AM GYM, 10-12 PM Coursera, 12-2 PM Break, 2-4 PM Learning
  // You have NO availability during normal business hours
  
  console.log('Calendar is fully booked - no availability slots to show')
  return [] // Return empty array - no availability
}
