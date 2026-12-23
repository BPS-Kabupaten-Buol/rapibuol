import {
  CalendarDays,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListTodo,
  HelpCircle,
  Palette,
  Puzzle,
  Settings,
  SquareKanban,
  Target,
  Wrench,
  Users,
  Users2,
} from 'lucide-react'
import { TEAM_MANAGEMENT_ROLES, USER_MANAGEMENT_ROLES } from '@/lib/roles'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  navGroups: [
    {
      title: 'General',
      items: [
        {
          title: 'Dashboard',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: 'Aktivitas',
          url: '/activities',
          icon: ListTodo,
        },
        {
          title: 'RK KiPApp',
          url: '/rk-kipapp',
          icon: Target,
        },
        {
          title: 'Rekap KiPApp',
          url: '/rekap-kipapp',
          icon: ClipboardList,
        },
        {
          title: 'Kalender',
          url: '/calendar',
          icon: CalendarDays,
        },
        {
          title: 'Board',
          url: '/board',
          icon: SquareKanban,
        },
        {
          title: 'Laporan',
          url: '/reports',
          icon: FileText,
        },
        {
          title: 'Tim',
          url: '/teams',
          icon: Users2,
          roles: TEAM_MANAGEMENT_ROLES,
        },
        {
          title: 'Users',
          url: '/users',
          icon: Users,
          roles: USER_MANAGEMENT_ROLES,
        },
      ],
    },
    {
      title: 'Other',
      items: [
        {
          title: 'Settings',
          icon: Settings,
          items: [
            {
              title: 'Account',
              url: '/settings/account',
              icon: Wrench,
            },
            {
              title: 'Appearance',
              url: '/settings/appearance',
              icon: Palette,
            },
            {
              title: 'Ekstensi KiPApp',
              url: '/settings/extension',
              icon: Puzzle,
            },
          ],
        },
        {
          title: 'Help Center',
          url: '/help-center',
          icon: HelpCircle,
        },
      ],
    },
  ],
}
