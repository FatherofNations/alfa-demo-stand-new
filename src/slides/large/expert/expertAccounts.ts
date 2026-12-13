type Account = { id: string; bank: "alfa" | "vtb" | "teal-bank"; yuan?: boolean; amounts: string[] };

/** Компании филиала и их счета: «Доступно» по счетам складывается в сумму компании */
type AccountGroup = { name: string; logo: string; accounts: Account[] };

const money = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2 });
export const available = ({ amounts }: Account) => Number(amounts[4].replaceAll(" ", ""));

function withTotal(group: AccountGroup) {
  let rubles = 0, yuan = 0;
  for (const account of group.accounts) {
    if (account.yuan) yuan += available(account);
    else rubles += available(account);
  }
  const total = `${money.format(rubles)} ₽${yuan ? `  ·  ${money.format(yuan)} ¥` : ""}`;
  return { ...group, total };
}

const groups: AccountGroup[] = [
  {
    name: "ООО «Ванкор-Н»",
    logo: "expert-company",
    accounts: [
      { id: "0025250", bank: "alfa", amounts: ["57 320 000", "40 460 000", "48 530 000", "49 250 000", "49 250 000"] },
      { id: "0037184", bank: "vtb", amounts: ["12 840 500", "8 315 200", "6 490 700", "14 665 000", "14 665 000"] },
      { id: "0048902", bank: "teal-bank", amounts: ["3 205 000", "1 480 000", "2 735 000", "1 950 000", "1 700 000"] },
      { id: "0051376", bank: "alfa", amounts: ["890 000", "2 145 000", "1 260 000", "1 775 000", "1 775 000"] },
      { id: "0063815", bank: "alfa", yuan: true, amounts: ["4 120 000", "2 860 000", "3 540 000", "3 440 000", "3 440 000"] },
    ],
  },
  {
    name: "ООО «Ванкор-Сервис»",
    logo: "expert-company-service",
    accounts: [
      { id: "0072418", bank: "alfa", amounts: ["18 450 000", "9 120 000", "11 870 000", "15 700 000", "15 700 000"] },
      { id: "0079036", bank: "vtb", amounts: ["6 230 000", "3 940 000", "2 610 000", "7 560 000", "7 560 000"] },
      { id: "0081154", bank: "teal-bank", amounts: ["2 115 000", "860 000", "1 340 000", "1 635 000", "1 480 000"] },
      { id: "0082903", bank: "alfa", amounts: ["2 940 000", "1 715 000", "1 475 000", "3 180 000", "3 180 000"] },
      { id: "0084627", bank: "alfa", yuan: true, amounts: ["1 260 000", "940 000", "700 000", "1 500 000", "1 500 000"] },
    ],
  },
  {
    name: "ООО «Северный терминал»",
    logo: "expert-company-terminal",
    accounts: [
      { id: "0090315", bank: "alfa", amounts: ["9 870 000", "4 650 000", "5 320 000", "9 200 000", "9 200 000"] },
      { id: "0093742", bank: "vtb", amounts: ["3 410 000", "1 275 000", "1 985 000", "2 700 000", "2 700 000"] },
      { id: "0096208", bank: "alfa", amounts: ["540 000", "1 380 000", "815 000", "1 105 000", "1 105 000"] },
      { id: "0098571", bank: "teal-bank", amounts: ["1 820 000", "590 000", "640 000", "1 770 000", "1 640 000"] },
    ],
  },
];

// Меняется только группировка. В чате и на обеих вкладках одни и те же счета и остатки.
export const companies = groups.map(withTotal);
const banks = { alfa: "Альфа-Банк", vtb: "ВТБ", "teal-bank": "Сбер" } satisfies Record<Account["bank"], string>;
const accounts = groups.flatMap((group) => group.accounts);
export const bankGroups = Object.entries(banks).map(([bank, name]) => withTotal({
  name,
  logo: `expert-${bank}`,
  accounts: accounts.filter((account) => account.bank === bank),
}));

// В первых шести строках ответа показываем по два счёта каждого банка.
export const balancePreviewSize = 6;
const rublesByBank = bankGroups.map(({ name, logo, accounts }) => accounts
  .filter(({ yuan }) => !yuan)
  .map((account) => ({ id: account.id, bank: name, logo, balance: available(account) })));
export const balanceRows = [
  ...rublesByBank.flatMap((rows) => rows.slice(0, 2)),
  ...rublesByBank.flatMap((rows) => rows.slice(2)),
];
