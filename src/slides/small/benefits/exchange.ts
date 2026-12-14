// Состояние задаётся экраном, чтобы при перемотке и открытии по ссылке суммы совпадали.
const initialPoints = 4_100;
const initialKopecks = 157_088_095;
const exchanged = 4_000; // 1 балл = 1 ₽

const afterExchange = initialKopecks + exchanged * 100;
const shortfall = 380_000;
const whole = new Intl.NumberFormat("ru-RU", { useGrouping: true });
const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });

export const EXCHANGE_AMOUNT = whole.format(exchanged);
export const BEFORE_EXCHANGE = {
  points: whole.format(initialPoints),
  rubles: rubles.format(initialKopecks / 100),
};
export const AFTER_EXCHANGE = {
  points: whole.format(initialPoints - exchanged),
  rubles: rubles.format(afterExchange / 100),
};
export const SALARY_CREDIT = rubles.format(shortfall);
export const SALARY_TRANSFER = `${whole.format(shortfall)} ₽`;
export const AFTER_TRANSFER = {
  points: AFTER_EXCHANGE.points,
  rubles: rubles.format((afterExchange + shortfall * 100) / 100),
};
export type ExchangeBalance = typeof BEFORE_EXCHANGE;
