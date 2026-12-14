import assert from "node:assert/strict";
import test from "node:test";
import {
  afterMultibank, balancePreviewSize, balanceRows, bankGroups, beforeMultibank, companies, formatAccountCount, initialCompanies,
} from "../src/slides/large/expert/expertAccounts.ts";

const rows = (groups) => groups.flatMap(({ accounts }) => accounts).sort((a, b) => a.id.localeCompare(b.id));
const normalize = (amount) => amount.replaceAll("\u00a0", " ");

test("До подключения у Альфа-Босса и финансиста одни и те же 4 счёта в Альфа-Банке", () => {
  assert.equal(initialCompanies.length, 4);
  assert.ok(initialCompanies.every(({ accounts }) => accounts.length === 1 && accounts[0].bank === "alfa"));
  assert.deepEqual(rows(initialCompanies), rows([beforeMultibank]));
  assert.deepEqual(rows(initialCompanies), rows([bankGroups[0]]));
  assert.equal(normalize(beforeMultibank.total), "35 843 586,40 ₽");
  assert.equal(normalize(formatAccountCount(beforeMultibank.accounts.length)), "4 счёта");
});

test("После подключения в группах по банкам и компаниям совпадают все 20 счетов", () => {
  const accounts = rows(bankGroups);
  assert.equal(companies.length, 8);
  assert.deepEqual(accounts, rows(companies));
  assert.deepEqual(accounts, rows([afterMultibank]));
  assert.equal(new Set(accounts.map(({ id }) => id)).size, 20);
  assert.deepEqual(bankGroups.map(({ name, accounts, total }) => [name, accounts.length, normalize(total)]), [
    ["Альфа-Банк", 4, "35 843 586,40 ₽"], ["ВТБ", 3, "14 925 000,00 ₽"], ["Сбер", 13, "26 182 123,90 ₽"],
  ]);
  const sberIds = bankGroups[2].accounts.map(row => row.id);
  for (const id of ["0082903", "0084627", "0090315", "0096208", "0106524", "0127362", "0148012"]) {
    assert.ok(sberIds.includes(id));
  }
  for (const { logo, accounts } of bankGroups) {
    assert.ok(accounts.every(({ bank }) => logo === `expert-${bank}`));
  }
  assert.equal(normalize(afterMultibank.total), "76 950 710,30 ₽");
});

test("Обороты сходятся до копейки, доступный остаток не превышает исходящий", () => {
  for (const { id, opening, incoming, outgoing, closing, available } of afterMultibank.accounts) {
    assert.ok([opening, incoming, outgoing, closing, available].every(n => Number.isSafeInteger(n) && n >= 0), id);
    assert.equal(opening + incoming - outgoing, closing, id);
    assert.ok(available <= closing, id);
  }
});

test("Альфа-Интеллект показывает по два счёта каждого банка и учитывает ещё 14 в итоге", () => {
  const first = balanceRows.slice(0, balancePreviewSize);
  assert.deepEqual(first.map(({ id }) => id.slice(-4)), ["5250", "1376", "7184", "9036", "8902", "1154"]);
  assert.equal(balanceRows.length - first.length, 14);
  assert.equal(new Set(balanceRows.map(({ id }) => id)).size, balanceRows.length);
  for (const { name, logo, accounts } of bankGroups) {
    assert.equal(first.filter((row) => row.bank === name).length, 2);
    assert.deepEqual(balanceRows.filter((row) => row.bank === name),
      accounts.map(({ id, available }) => ({ id, bank: name, logo, balance: available })));
  }
  assert.equal(balanceRows.reduce((sum, account) => sum + account.balance, 0), 7_695_071_030);
});
