import type { Metadata } from "next";
import NotFoundPage from "./NotFoundPage";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

// Next attaches this to every page, ready to show. So it is one browser component: written out here
// it added its whole markup to each page, and pulled the home page's code into pages such as Explore.
export default function NotFound() {
  return <NotFoundPage />;
}
