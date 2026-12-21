import type { Metadata } from "next";

// The page is a client component, so its title lives here
export const metadata: Metadata = {
  title: "Reset your password",
  description: "Forgot your Trail to Tides password? Enter your email and we'll send you a link to set a new one.",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
