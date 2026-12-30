import { PageViewTracker } from "@/app/components/analytics/PageViewTracker";
import { heebo } from "@/lib/fonts";
import { siteMetadata } from "@/lib/site-metadata";
import "../globals.css";

export const metadata = siteMetadata;

export default function SystemLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={heebo.variable}>
      <body className="min-h-screen antialiased font-sans">
        <PageViewTracker />
        {children}
      </body>
    </html>
  );
}
