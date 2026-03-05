import { Bell } from 'lucide-react'

export default function Header() {
  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
      <div className="max-w-screen-xl mx-auto px-4 h-14 flex items-center gap-3">
        <img src="./vs-logo.png" alt="Vector Solutions" className="h-7 object-contain" />
        <div className="w-px h-6 bg-gray-200" />
        <Bell size={18} className="text-blue-600" />
        <span className="text-lg font-bold text-blue-600">Lookup SafeLMS Emails</span>
      </div>
    </header>
  )
}
