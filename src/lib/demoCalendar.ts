// Дата стенда фиксирована и не зависит от часового пояса устройства.
const today = 16;
const year = 2026;
const monday = today - (new Date(Date.UTC(year, 11, today)).getUTCDay() + 6) % 7;
const december = (day: number) => `${day} декабря`;
const numeric = (day: number) => `${String(day).padStart(2, "0")}.12.${year}`;

export const demoCalendar = {
  year,
  today: december(today),
  yesterday: december(today - 1),
  todayNumeric: numeric(today),
  yesterdayNumeric: numeric(today - 1),
  monthToDate: `1–${december(today)}`,
  week: `${monday}–${december(monday + 6)}`,
  payday: december(today + 1),
  paydayIndex: today + 1 - monday,
  marketplace: december(today + 2),
};
