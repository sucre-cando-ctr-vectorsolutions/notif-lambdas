import { Bell, GitBranch } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

export default function Header() {
  const { pathname } = useLocation()

  const navLink = (to, icon, label) => {
    const active = pathname === to
    return (
      <Link
        to={to}
        className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
          active
            ? 'bg-blue-50 text-blue-700'
            : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
        }`}
      >
        {icon}
        {label}
      </Link>
    )
  }

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
      <div className="max-w-screen-xl mx-auto px-4 h-14 flex items-center gap-3">
        <img src="./vs-logo.png" alt="Vector Solutions" className="h-7 object-contain" />
        <div className="w-px h-6 bg-gray-200" />
        <Bell size={18} className="text-blue-600" />
        <span className="text-lg font-bold text-blue-600">Lookup SafeLMS Emails</span>

        <div className="ml-auto flex items-center gap-1">
          {navLink('/',       <Bell size={14} />,       'Lookup')}
          {navLink('/editor', <GitBranch size={14} />,  'Rule Editor')}
        </div>
      </div>
    </header>
  )
}
