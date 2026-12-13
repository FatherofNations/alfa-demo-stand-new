"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { asset } from "@/lib/basePath";
import { AccountLogo } from "../expert/AccountLogo";
import { balancePreviewSize, balanceRows } from "../expert/expertAccounts";
import styles from "./BalancesAnswer.module.css";

/** Ответ «Сколько денег на всех счетах?» (Figma 7293:157331, Bubble :: Incoming → Table :: Payments) */
export const KSB_BALANCES_QUESTION = "Сколько денег на всех счетах?";
export const KSB_STATEMENT_SUGGESTION = "Скачать выписку за месяц по всем счетам";

const format = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
const total = format.format(balanceRows.reduce((sum, account) => sum + account.balance, 0));
const hiddenCount = Math.max(0, balanceRows.length - balancePreviewSize);
const plural = new Intl.PluralRules("ru-RU");

function moreLabel(count: number) {
  if (!count) return "К началу";
  const form = plural.select(count);
  const word = form === "one" ? "счёт" : form === "few" ? "счёта" : "счетов";
  return `Ещё ${count} ${word}`;
}

function rowsBelow(body: HTMLTableSectionElement) {
  const rowHeight = body.scrollHeight / balanceRows.length;
  const passed = Math.max(0, Math.round(body.scrollTop / rowHeight));
  return Math.max(0, hiddenCount - passed);
}

/** Во время смены слайда предыдущая копия чата ещё видна под новой. */
function restoreScroll(list: HTMLTableSectionElement | null) {
  if (!list) return;
  const previous = list.closest('[aria-roledescription="слайд"]')?.previousElementSibling;
  const accounts = previous?.getElementsByClassName(styles.accounts)[0];
  if (accounts) list.scrollTop = accounts.scrollTop;
}

export function BalancesAnswer() {
  const listId = useId();
  const list = useRef<HTMLTableSectionElement>(null);
  const [remaining, setRemaining] = useState(hiddenCount);
  useLayoutEffect(() => restoreScroll(list.current), []);

  function showOtherAccounts() {
    const body = list.current;
    if (!body) return;
    body.scrollTo({
      top: remaining ? body.scrollTop + body.clientHeight : 0,
      behavior: reducedMotion() ? "instant" : "smooth",
    });
  }

  return (
    <div className={styles.answer} data-node-id="7293:157331">
      <p className={styles.summary}>
        <span>Всего на {balanceRows.length} рублёвых счетах</span>
        <span className={styles.balance}>{total}</span>
      </p>
      <table className={styles.table} aria-label="Остатки на рублёвых счетах">
        <thead>
          <tr>
            <th scope="col">Счёт</th>
            <th scope="col" className={styles.balance}>Остаток</th>
          </tr>
        </thead>
        <tbody
          id={listId}
          ref={list}
          className={styles.accounts}
          aria-label="Рублёвые счета"
          tabIndex={0}
          data-slide-action=""
          onScrollEnd={({ currentTarget }) => setRemaining(rowsBelow(currentTarget))}
        >
          {balanceRows.map(({ id, bank, logo, balance }) => (
            <tr key={id}>
              <th scope="row">
                <AccountLogo name={logo} size={20} alt={bank} />
                Рублёвый счёт ••{id.slice(-4)}
              </th>
              <td className={styles.balance}>{format.format(balance)}</td>
            </tr>
          ))}
        </tbody>
        {hiddenCount > 0 && (
          <tfoot data-slide-action="">
            <tr>
              <td colSpan={2}>
                <button className={styles.more} type="button" aria-controls={listId} onClick={showOtherAccounts}>
                  {moreLabel(remaining)}
                  {/* eslint-disable-next-line @next/next/no-img-element -- локальная иконка чата */}
                  <img src={asset("/svg/assistant/chevron-down.svg")} alt="" width={20} height={20} data-up={!remaining || undefined} />
                </button>
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
