import type { Metadata, Viewport } from 'next'
import { Rubik } from 'next/font/google'
import './globals.css'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProvider } from '@/components/theme-provider'
import { NavigationProgress } from '@/components/navigation-progress'

const rubik = Rubik({
  subsets: ['latin', 'hebrew'],
  variable: '--font-rubik',
})

export const metadata: Metadata = {
  title: 'רשימת קניות',
  description: 'רשימת קניות משותפת',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'קניות',
    startupImage: '/apple-touch-icon.png',
  },
  icons: {
    icon: [
      { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#2D6A4F',
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="he" dir="rtl" className={`${rubik.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Splash screen — injected before React hydrates so it appears instantly on cold load */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
(function(){
  var isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var bg = isDark ? '#131A14' : '#F4F7F4';
  var fg = isDark ? '#52B788' : '#2D6A4F';
  var el = document.createElement('div');
  el.id = 'app-splash';
  el.style.cssText = [
    'position:fixed','inset:0','z-index:99999',
    'display:flex','align-items:center','justify-content:center',
    'background:' + bg,
    'transition:opacity 220ms ease',
    'opacity:1',
  ].join(';');
  var ring = document.createElement('div');
  ring.style.cssText = [
    'width:48px','height:48px','border-radius:50%',
    'border:3px solid ' + fg + '33',
    'border-top-color:' + fg,
    'animation:splash-spin 700ms linear infinite',
  ].join(';');
  var style = document.createElement('style');
  style.textContent = '@keyframes splash-spin{to{transform:rotate(360deg)}}';
  el.appendChild(style);
  el.appendChild(ring);
  document.documentElement.appendChild(el);
  var minShown = false;
  var pageReady = false;
  setTimeout(function(){ minShown = true; maybeHide(); }, 400);
  document.addEventListener('DOMContentLoaded', function(){ pageReady = true; maybeHide(); });
  function maybeHide(){
    if (!minShown || !pageReady) return;
    el.style.opacity = '0';
    setTimeout(function(){ el.remove(); }, 230);
  }
})();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-[family-name:var(--font-rubik)] antialiased">
        <ThemeProvider>
          <NavigationProgress />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
