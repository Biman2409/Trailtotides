"use client";

import { useMemo } from "react";
import DepartureCalendar, { type Departure } from "@/app/experiences/[slug]/DepartureCalendar";
import type { PackedDeparture, TrekRef } from "./packDepartures";

// The operator page's calendar. The server sends each trek's name and link once and the dates as
// short tuples (a quarter of the size of full Departure objects); they are unpacked here.
export default function OperatorDepartures({ operator, treks, dates, today, bookableFrom }: {
  operator: string;
  treks: Record<string, TrekRef>;
  dates: PackedDeparture[];
  today: string;
  bookableFrom: string;
}) {
  const departures = useMemo<Departure[]>(
    () => dates.map(([date, trekSlug, price, days, seats]) => ({
      date,
      operator,
      trekSlug,
      trek: treks[trekSlug]?.name,
      url: treks[trekSlug]?.url,
      price: price ?? undefined,
      days: days ?? undefined,
      seats: seats ?? undefined,
      checked: treks[trekSlug]?.checked,
    })),
    [dates, operator, treks],
  );
  return <DepartureCalendar departures={departures} today={today} bookableFrom={bookableFrom} by="trek" />;
}
