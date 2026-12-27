export const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
export const day = (d: Date) => d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
export const time = (d: Date) => d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
export const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Enugu"];
