import assert from "node:assert/strict";
import test from "node:test";
import { available, balancePreviewSize, balanceRows, bankGroups, companies } from "../src/slides/large/expert/expertAccounts.ts";

test("Переключение «По банкам» сохраняет все счета компаний и итог ответа ассистента", () => {
  const rows = (groups) => groups.flatMap(({ accounts }) => accounts).sort((a, b) => a.id.localeCompare(b.id));
  const accounts = rows(bankGroups);
  assert.deepEqual(accounts, rows(companies));
  assert.equal(new Set(accounts.map(({ id }) => id)).size, accounts.length);
  assert.deepEqual(bankGroups.map(({ name }) => name), ["Альфа-Банк", "ВТБ", "Сбер"]);
  for (const { logo, accounts } of bankGroups) {
    assert.ok(accounts.length > 0);
    assert.ok(accounts.every(({ bank }) => logo === `expert-${bank}`));
  }
  const rubles = accounts.filter(({ yuan }) => !yuan);
  assert.equal(rubles.reduce((sum, account) => sum + available(account), 0), 109_955_000);
});

test("Альфа-Интеллект показывает по два счёта каждого банка и учитывает все 12 в итоге", () => {
  const first = balanceRows.slice(0, balancePreviewSize);
  assert.deepEqual(first.map(({ id }) => id.slice(-4)), ["5250", "1376", "7184", "9036", "8902", "1154"]);
  assert.equal(balanceRows.length - first.length, 6);
  assert.equal(new Set(balanceRows.map(({ id }) => id)).size, balanceRows.length);
  for (const { name, logo, accounts } of bankGroups) {
    assert.equal(first.filter((row) => row.bank === name).length, 2);
    const rubles = accounts.filter(({ yuan }) => !yuan);
    assert.deepEqual(balanceRows.filter((row) => row.bank === name),
      rubles.map((account) => ({ id: account.id, bank: name, logo, balance: available(account) })));
  }
  assert.equal(balanceRows.reduce((sum, account) => sum + account.balance, 0), 109_955_000);
});
