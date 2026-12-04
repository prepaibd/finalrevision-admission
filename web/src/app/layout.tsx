import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Last Moment · DU Preparation",
  description: "DU admission final revision: paper finals, subject finals and weekly exams with solutions.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Sets the theme before first paint so there is no light/dark flash.
const THEME = `try{var s=JSON.parse(localStorage.getItem('lm_state_v2')||'{}');var l=JSON.parse(localStorage.getItem('lm_state')||'{}');var t=s.theme||l.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  );
}
