import type { Metadata, Viewport } from "next";
import "./panel.css";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel TallerZur" },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { themeColor: "#14532d", colorScheme: "light" };

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <div className="panel">{children}</div>;
}
