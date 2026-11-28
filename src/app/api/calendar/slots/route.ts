import { NextRequest, NextResponse } from 'next/server'
import { getAvailableSlots } from '@/lib/calendar'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const slots = await getAvailableSlots()

    return NextResponse.json(
      {
        success: true,
        slots: slots.map(slot => ({
          id: slot.id,
          title: slot.title,
          start: slot.start.toISOString(),
          end: slot.end.toISOString(),
          description: slot.description,
          isAvailable: slot.isAvailable
        }))
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        }
      }
    )

  } catch (error) {
    console.error('Error fetching calendar slots:', error)
    
    return NextResponse.json(
      {
        success: false,
        error: 'Impossibile recuperare le disponibilità in questo momento',
        slots: []
      },
      { status: 500 }
    )
  }
}
