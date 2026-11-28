import { NextRequest, NextResponse } from 'next/server'
import { appendToSheet } from '@/lib/sheets'
import { bookAppointment } from '@/lib/calendar'

// In-memory sliding window rate limiter
interface RateLimitRecord {
  count: number
  resetTime: number
}

const rateLimitMap = new Map<string, RateLimitRecord>()

// Periodic cleanup of expired rate limit entries
if (typeof setInterval !== 'undefined') {
  const cleanup = setInterval(() => {
    const now = Date.now()
    rateLimitMap.forEach((record, ip) => {
      if (now > record.resetTime) {
        rateLimitMap.delete(ip)
      }
    })
  }, 10 * 60 * 1000)
  cleanup.unref?.()
}

function checkRateLimit(ip: string, limit = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now()
  const record = rateLimitMap.get(ip)

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs })
    return true
  }

  if (record.count >= limit) {
    return false
  }

  record.count++
  return true
}

export async function POST(request: NextRequest) {
  try {
    // 1. IP Rate Limiting
    const forwarded = request.headers.get('x-forwarded-for')
    const realIp = request.headers.get('x-real-ip')
    const clientIp = forwarded ? forwarded.split(',')[0].trim() : (realIp || '127.0.0.1')

    if (!checkRateLimit(clientIp)) {
      return NextResponse.json(
        { error: 'Troppe richieste inviate. Per motivi di sicurezza ti chiediamo di attendere qualche minuto prima di riprovare.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const { 
      nome, 
      cognome, 
      email, 
      telefono, 
      messaggio, 
      selectedSlot, 
      visitType, 
      studio, 
      serviceName, 
      servicePrice,
      website // Honeypot field
    } = body

    // 2. Honeypot check: automated spam bots fill invisible fields
    if (website) {
      console.warn(`Spam bot caught via honeypot from IP: ${clientIp}`)
      return NextResponse.json({
        success: true,
        message: 'Richiesta inviata con successo!'
      })
    }

    // 3. Strict Input Validation & Length Limits
    if (!nome || typeof nome !== 'string' || !nome.trim()) {
      return NextResponse.json({ error: 'Il nome è obbligatorio' }, { status: 400 })
    }
    if (nome.trim().length > 80) {
      return NextResponse.json({ error: 'Il nome non può superare gli 80 caratteri' }, { status: 400 })
    }

    if (!cognome || typeof cognome !== 'string' || !cognome.trim()) {
      return NextResponse.json({ error: 'Il cognome è obbligatorio' }, { status: 400 })
    }
    if (cognome.trim().length > 80) {
      return NextResponse.json({ error: 'Il cognome non può superare gli 80 caratteri' }, { status: 400 })
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return NextResponse.json({ error: 'L\'email è obbligatoria' }, { status: 400 })
    }
    if (email.trim().length > 120) {
      return NextResponse.json({ error: 'L\'email non può superare i 120 caratteri' }, { status: 400 })
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json({ error: 'Formato email non valido' }, { status: 400 })
    }

    if (telefono && (typeof telefono !== 'string' || telefono.trim().length > 35)) {
      return NextResponse.json({ error: 'Numero di telefono non valido o troppo lungo' }, { status: 400 })
    }

    if (!messaggio || typeof messaggio !== 'string' || !messaggio.trim()) {
      return NextResponse.json({ error: 'Il motivo della visita è obbligatorio' }, { status: 400 })
    }
    if (messaggio.trim().length < 5) {
      return NextResponse.json({ error: 'Descrivi brevemente il motivo della visita (almeno 5 caratteri)' }, { status: 400 })
    }
    if (messaggio.trim().length > 2500) {
      return NextResponse.json({ error: 'Il messaggio non può superare i 2500 caratteri' }, { status: 400 })
    }

    // 4. Validate Slot Details if Booking
    if (selectedSlot) {
      if (!selectedSlot.start || !selectedSlot.end) {
        return NextResponse.json({ error: 'Slot di appuntamento non valido' }, { status: 400 })
      }

      const slotStart = new Date(selectedSlot.start)
      const slotEnd = new Date(selectedSlot.end)

      if (isNaN(slotStart.getTime()) || isNaN(slotEnd.getTime())) {
        return NextResponse.json({ error: 'Orario di appuntamento non valido' }, { status: 400 })
      }

      if (slotStart.getTime() <= Date.now()) {
        return NextResponse.json({ error: 'L\'orario selezionato è già trascorso. Seleziona una nuova data.' }, { status: 400 })
      }

      // Verify that the booking day is only Wednesday (Wed) or Saturday (Sat) in Europe/Rome
      const dayOfWeekStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Rome',
        weekday: 'short'
      }).format(slotStart)

      if (dayOfWeekStr !== 'Wed' && dayOfWeekStr !== 'Sat') {
        return NextResponse.json(
          { error: 'Le visite presso lo studio di Carugate sono disponibili solo il mercoledì e il sabato' },
          { status: 400 }
        )
      }
    }

    // 5. Save to Google Sheets or Book Appointment
    let success = false
    
    if (selectedSlot) {
      success = await bookAppointment(selectedSlot, { 
        nome: nome.trim(), 
        cognome: cognome.trim(), 
        email: email.trim().toLowerCase(), 
        telefono: telefono?.trim(),
        messaggio: messaggio.trim(),
        visitType: visitType,
        studio: studio,
        serviceName: serviceName,
        servicePrice: servicePrice
      })
    } else {
      const timestamp = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })
      success = await appendToSheet([
        timestamp,
        nome.trim(),
        cognome.trim(),
        email.trim().toLowerCase(),
        telefono?.trim() || 'N/A',
        messaggio.trim(),
        'CONTATTO',
        '', // Empty Appointment Date column
        '', // Empty Modalità Visita
        '', // Empty Sede Studio
        ''  // Empty Prestazione
      ])
    }

    if (!success) {
      return NextResponse.json(
        { error: 'Errore nel salvataggio della richiesta. Riprova più tardi.' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: selectedSlot 
        ? 'Appuntamento prenotato con successo! Controlla la tua email per la conferma.'
        : 'Richiesta inviata con successo! Ti risponderemo al più presto.'
    })

  } catch (error) {
    console.error('API error:', error)
    return NextResponse.json(
      { error: 'Errore interno del server. Riprova più tardi.' },
      { status: 500 }
    )
  }
}
