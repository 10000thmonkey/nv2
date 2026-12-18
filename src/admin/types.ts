export type Cabin = { id: number; name: string; slug: string; capacity: number }
export type Booking = {
  id: string; cabin_id: number; arrival: string; departure: string;
  guest_name: string | null; guest_email: string | null; guest_phone: string | null;
  adults: number; children: number; status: string; source: string;
  amount_czk: number; admin_note: string | null; created_at: string;
  hold_expires_at: string | null
}
export type Block = { id: number; cabin_id: number; arrival: string; departure: string; note: string | null }
export type ImportedEvent = { id: number; cabin_id: number; source_id: number; arrival: string; departure: string; summary: string | null }
export type CalendarSource = { id: number; cabinId: number; name: string; source: string; enabled: boolean; lastSuccessAt: string | null; lastError: string; url?: string }
export type Conflict = { id: number; cabin_id: number; booking_id: string | null; arrival: string; departure: string }
export type OperationsData = { cabins: Cabin[]; bookings: Booking[]; blocks: Block[]; events: ImportedEvent[]; sources: CalendarSource[]; conflicts: Conflict[] }
