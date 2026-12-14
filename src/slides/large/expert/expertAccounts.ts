import type { CompanyLogoName } from "@/components/CompanyLogo/CompanyLogo";

const banks = { alfa: "Альфа-Банк", vtb: "ВТБ", "teal-bank": "Сбер" };
type Bank = keyof typeof banks;
type Account = {
  id: string;
  bank: Bank;
  opening: number;
  incoming: number;
  outgoing: number;
  closing: number;
  available: number;
};

const money = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
export const formatBalance = (kopecks: number) => money.format(kopecks / 100);

const plural = new Intl.PluralRules("ru-RU");
export function formatAccountCount(count: number) {
  const form = plural.select(count);
  const word = form === "one" ? "счёт" : form === "few" ? "счёта" : "счетов";
  return `${count} ${word}`;
}

// Исходные суммы в рублях. Обороты, остатки и итоги складываются в копейках.
const kopecks = (rubles: number) => Math.round(rubles * 100);
function account(bank: Bank, id: string, balance: number, credits: number, debits: number, held = 0): Account {
  const available = kopecks(balance);
  const incoming = kopecks(credits);
  const outgoing = kopecks(debits);
  const closing = available + kopecks(held);
  return { id, bank, opening: closing - incoming + outgoing, incoming, outgoing, closing, available };
}

// До подключения Мультибанка видны только компании со счетами в Альфа-Банке.
const groups: { name: string; logo: CompanyLogoName; accounts: Account[] }[] = [
  {
    name: "ООО «АНАЛИТИК РЕСЕЧ ГРУП»", logo: "ksb-boss/company-1",
    accounts: [
      account("alfa", "0025250", 12_480_215.40, 4_460_000, 4_530_000),
      account("vtb", "0037184", 6_665_000, 3_315_200, 2_490_700),
      account("teal-bank", "0048902", 1_700_000, 1_480_000, 2_735_000, 250_000),
    ],
  },
  {
    name: "ООО «АУДИТОРСКИЕ РЕШЕНИЯ»", logo: "ksb-boss/company-2",
    accounts: [
      account("alfa", "0051376", 9_315_760.25, 2_145_000, 1_260_000),
      account("vtb", "0079036", 5_560_000, 3_940_000, 2_610_000),
      account("teal-bank", "0081154", 1_480_000, 860_000, 1_340_000, 155_000),
    ],
  },
  {
    name: "ООО «ПРАВОВАЯ ПОДДЕРЖКА»", logo: "ksb-boss/company-3",
    accounts: [
      account("alfa", "0063815", 7_842_130, 2_860_000, 3_540_000),
      account("vtb", "0093742", 2_700_000, 1_275_000, 1_985_000),
      account("teal-bank", "0098571", 1_640_000, 590_000, 640_000, 130_000),
    ],
  },
  {
    name: "ООО «УЧЕТ И ОТЧЕТНОСТЬ»", logo: "ksb-boss/company-4",
    accounts: [
      account("alfa", "0072418", 6_205_480.75, 9_120_000, 11_870_000),
      account("teal-bank", "0106524", 1_365_388.80, 980_000, 595_000),
      account("teal-bank", "0116433", 2_100_000, 715_000, 835_000),
    ],
  },
  {
    name: "ООО «ФИНАНСОВОЕ СОПРОВОЖДЕНИЕ»", logo: "lime-fan",
    accounts: [
      account("teal-bank", "0082903", 5_118_904.30, 1_715_000, 1_475_000),
      account("teal-bank", "0127362", 1_280_000, 285_000, 385_000),
    ],
  },
  {
    name: "ООО «БИЗНЕС ПОДДЕРЖКА»", logo: "courier",
    accounts: [
      account("teal-bank", "0084627", 4_367_250, 940_000, 700_000),
      account("teal-bank", "0134728", 1_150_000, 350_000, 220_000),
    ],
  },
  {
    name: "ООО «ЭКСПЕРТНЫЙ ЦЕНТР»", logo: "ksb-boss/company-7",
    accounts: [
      account("teal-bank", "0090315", 2_954_318.60, 4_650_000, 5_320_000),
      account("teal-bank", "0148012", 680_000, 575_000, 635_000),
    ],
  },
  {
    name: "ООО «КОРПОРАТИВНЫЕ КОНСУЛЬТАЦИИ»", logo: "ksb-boss/company-8",
    accounts: [
      account("teal-bank", "0096208", 1_586_262.20, 1_380_000, 815_000),
      account("teal-bank", "0152286", 760_000, 190_000, 255_000),
    ],
  },
];

function withTotal<T extends { accounts: Account[] }>(group: T) {
  const total = group.accounts.reduce((sum, row) => sum + row.available, 0);
  return { ...group, total: formatBalance(total) };
}

export const companies = groups.map(withTotal);
export const initialCompanies = groups
  .map(group => ({ ...group, accounts: group.accounts.filter(row => row.bank === "alfa") }))
  .filter(group => group.accounts.length > 0)
  .map(withTotal);
export const afterMultibank = withTotal({ accounts: groups.flatMap(group => group.accounts) });
export const bankGroups = Object.entries(banks).map(([bank, name]) => withTotal({
  name, kind: "bank" as const, logo: `expert-${bank}`,
  accounts: afterMultibank.accounts.filter(row => row.bank === bank),
}));

export const beforeMultibank = withTotal({ accounts: initialCompanies.flatMap(group => group.accounts) });

// Сначала показываем по два счёта каждого банка, затем остальные.
const previewPerBank = 2;
export const balancePreviewSize = previewPerBank * bankGroups.length;
const byBank = bankGroups.map(({ name, logo, accounts }) => accounts.map(({ id, available }) =>
  ({ id, bank: name, logo, balance: available })
));
export const balanceRows = [
  ...byBank.flatMap(rows => rows.slice(0, previewPerBank)),
  ...byBank.flatMap(rows => rows.slice(previewPerBank)),
];
