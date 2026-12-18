// The operations calendar styles still live in Payload's former custom stylesheet.
// Load them here as well because /sprava is now a standalone custom admin route.
import '../(payload)/custom.css'
import './admin.css'

export default function AdminLayout({ children }: { children: React.ReactNode }) { return children }
