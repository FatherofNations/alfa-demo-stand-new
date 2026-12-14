import assert from "node:assert/strict";
import test from "node:test";
import { demoCalendar } from "../src/lib/demoCalendar.ts";
import {
  AFTER_EXCHANGE, AFTER_TRANSFER, BEFORE_EXCHANGE, EXCHANGE_AMOUNT, SALARY_TRANSFER,
} from "../src/slides/small/benefits/exchange.ts";

const normalize = (text) => text.replaceAll("\u00a0", " ");

test("Баллы и рубли до обмена, после него и после пополнения перед зарплатой", () => {
  assert.equal(normalize(EXCHANGE_AMOUNT), "4 000");
  assert.equal(normalize(SALARY_TRANSFER), "380 000 ₽");
  assert.deepEqual([BEFORE_EXCHANGE, AFTER_EXCHANGE, AFTER_TRANSFER].map(b => [normalize(b.points), normalize(b.rubles)]), [
    ["4 100", "1 570 880,95 ₽"],
    ["100", "1 574 880,95 ₽"],
    ["100", "1 954 880,95 ₽"],
  ]);
});

test("Даты ленты, выписки и прогноза привязаны к 16 декабря 2026 года", () => {
  assert.equal(demoCalendar.todayNumeric, "16.12.2026");
  assert.equal(demoCalendar.yesterdayNumeric, "15.12.2026");
  assert.equal(normalize(demoCalendar.monthToDate), "1–16 декабря");
  assert.equal(normalize(demoCalendar.week), "14–20 декабря");
  assert.equal(demoCalendar.paydayIndex, 3);
  assert.equal(normalize(demoCalendar.payday), "17 декабря");
  assert.equal(normalize(demoCalendar.marketplace), "18 декабря");
});
