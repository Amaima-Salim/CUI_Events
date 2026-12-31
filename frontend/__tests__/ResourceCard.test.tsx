import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ResourceCard from "@/components/ResourceCard";

test("resource card shows its availability", () => {
  const event = {
    id: "1", title: "AI Seminar", description: "d", venue: "Hall", category: "Seminar" as const,
    startsAt: "2027-01-01T05:00:00Z", endsAt: "2027-01-01T07:00:00Z", capacity: 10, seatsLeft: 3, availableSeats: 3,
  };
  render(<QueryClientProvider client={new QueryClient()}><ResourceCard event={event} /></QueryClientProvider>);
  expect(screen.getByText("3 seats left")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "AI Seminar" })).toHaveAttribute("href", "/resources/1");
});
