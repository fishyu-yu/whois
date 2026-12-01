import type { Metadata } from 'next'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { MotionProvider } from '@/components/motion-provider'

const title = 'Whale Whois · 域名与网络查询'
const description = '查询域名、IP、CIDR 与 ASN 的公开注册信息，查看 Nazhumi 收录的当前注册商参考报价。'
export const metadata: Metadata = {
  title, description,
  manifest: '/manifest.json',
  openGraph: { title, description, type: 'website', locale: 'zh_CN' },
  twitter: { card: 'summary', title, description },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Whale Whois' },
  icons: {
    icon: [{ url: '/icon-192.svg', sizes: '192x192', type: 'image/svg+xml' }, { url: '/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}
export const viewport = { themeColor: '#ffffff' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN" suppressHydrationWarning>
    <body><ThemeProvider attribute="class" defaultTheme="light" enableSystem><MotionProvider>{children}</MotionProvider></ThemeProvider>
      {process.env.NODE_ENV === 'production' && <script dangerouslySetInnerHTML={{ __html: `if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));` }} />}
    </body>
  </html>
}
