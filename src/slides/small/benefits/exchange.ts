// Состояние задаётся экраном, чтобы при перемотке и открытии по ссылке суммы совпадали.
const initialPoints = 4_100;
const initialRubles = 570_880.95;
const exchanged = 4_000; // 1 балл = 1 ₽

const points = new Intl.NumberFormat("ru-RU", { useGrouping: true });
const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });

export const EXCHANGE_AMOUNT = points.format(exchanged);
export const BEFORE_EXCHANGE = {
  points: points.format(initialPoints),
  rubles: rubles.format(initialRubles),
};
export const AFTER_EXCHANGE = {
  points: points.format(initialPoints - exchanged),
  rubles: rubles.format(initialRubles + exchanged),
};
export type ExchangeBalance = typeof BEFORE_EXCHANGE;
