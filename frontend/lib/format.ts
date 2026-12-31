const zone = "Asia/Karachi";
export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: zone }).format(new Date(iso));
export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).format(new Date(iso));
export const seatText = (left: number) => (left > 0 ? `${left} seat${left === 1 ? "" : "s"} left` : "Sold out");

