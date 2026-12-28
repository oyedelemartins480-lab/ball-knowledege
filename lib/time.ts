// Players live on Lagos time. The database stores UTC.
export const zone = "Africa/Lagos";
export const lagosDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(d); // 2027-01-09
export const lagosHour = (d = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", hourCycle: "h23" }).format(d));
export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
/** The Monday that starts the week. */
export const weekOf = (day = lagosDay()) => addDays(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7));
/** Lagos is UTC+1 all year, with no summer time. */
export const lagosTime = (day: string, hour: number, minute = 0) => new Date(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+01:00`);
export const clock = (d: Date) => d.toLocaleTimeString("en-GB", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true }).replace(":00", "").replace(" ", "");
export const dayName = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long" });
export const dateTime = (d: Date) => d.toLocaleString("en-GB", { timeZone: zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
