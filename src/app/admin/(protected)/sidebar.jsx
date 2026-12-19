"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useState } from "react"
import { LayoutDashboard, BriefcaseBusiness, LogOut, Menu, X } from "lucide-react"

const navItems = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Project", href: "/admin/project", icon: BriefcaseBusiness },
]

export default function AdminSidebar() {
  const pathname = usePathname()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <aside className="flex w-full flex-col overflow-y-auto border-b border-[#B58A2A]/60 bg-black text-[#E8C678] lg:h-full lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-[#B58A2A]/60 px-4 py-2 lg:justify-center lg:px-5 lg:py-7">
        <Image
          src={'/mimz-mascut.png'}
          alt="Mimz Interiors"
          width={84}
          height={84}
          className="h-12 w-12 object-contain lg:h-21 lg:w-21"
          priority
        />
        <button
          type="button"
          aria-label={isMobileMenuOpen ? "Close admin navigation" : "Open admin navigation"}
          aria-expanded={isMobileMenuOpen}
          aria-controls="admin-navigation"
          onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
          className="rounded-lg p-2 text-[#E8C678] hover:bg-[#120C03] focus:outline-none focus:ring-2 focus:ring-[#CBA14A] lg:hidden"
        >
          {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      <nav
        id="admin-navigation"
        className={`${isMobileMenuOpen ? "block" : "hidden"} flex-1 px-3 py-3 lg:block lg:py-5`}
      >
        <ul className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-base font-medium transition-all duration-200 ${
                    isActive
                      ? "border-[#CBA14A] bg-[#1A1205] text-[#F4D891]"
                      : "border-transparent text-[#E8C678] hover:border-[#B58A2A]/60 hover:bg-[#120C03]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className={`${isMobileMenuOpen ? "block" : "hidden"} border-t border-[#B58A2A]/60 p-3 lg:block`}>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/admin/login" })}
          className="flex w-full items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-left text-base font-medium text-[#E8C678] transition-all duration-200 hover:border-[#B58A2A]/60 hover:bg-[#120C03]"
        >
          <LogOut className="h-5 w-5" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
