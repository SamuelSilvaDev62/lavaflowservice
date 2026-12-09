import { createFileRoute } from "@tanstack/react-router";
import { BookingPage, bookingRouteOptions } from "@/components/booking/public-booking-page";

export const Route = createFileRoute("/agendar/$slug")({
  ...bookingRouteOptions,
  component: function BookingRoute() {
    const { slug } = Route.useParams();
    const { utm_source } = Route.useSearch();
    return <BookingPage key={slug} slug={slug} utm_source={utm_source} />;
  },
});
