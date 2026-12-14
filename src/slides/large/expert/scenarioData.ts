import { demoUser } from "@/lib/demoUser";

export const EXPERT_ACCOUNT = {
  company: "Филиалы северо-запад",
  name: demoUser.surnameWithInitials,
  role: "Финансовый эксперт",
};

// Депозит учитывается отдельно от доступных денег на расчётных счетах.
const principal = 23_000_000;
const payment = 4_500_000;
const millions = (amount: number) => `${(amount / 1_000_000).toLocaleString("ru-RU")} млн ₽`;
export const DEPOSIT = {
  account: `Депозитный счёт ••9090 — ${principal.toLocaleString("ru-RU")} ₽`,
  principal: millions(principal),
  payment: millions(payment),
  remainder: millions(principal - payment),
  due: "30 декабря",
  cancelBy: "18 декабря",
  renewal: "19 декабря",
};
