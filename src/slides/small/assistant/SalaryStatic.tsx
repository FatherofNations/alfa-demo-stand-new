import { AFTER_EXCHANGE, AFTER_TRANSFER, SALARY_TRANSFER } from "../benefits/exchange";
import { AssistantShell } from "@/components/assistant/AssistantShell";
import {
  AssistantActions,
  AssistantText,
  DateTag,
  Placeholder,
  Spacer,
  Suggestions,
  UserMessage,
} from "@/components/assistant/messages";

const salaryThreads = [
  { title: "Выплата зарплаты", active: true },
  { title: "Обмен баллов" },
];

const invoiceThreads = [
  { title: "Оплата счёта", active: true },
  { title: "Выплата зарплаты" },
  { title: "Обмен баллов" },
];

const salarySuggestions = [
  "Перевести деньги из другого банка",
  "Воспользоваться овердрафтом",
  "Оформить кредит",
];

const invoicePlaceholder = "какая-то деталка платежа";

export function SalaryStatic({ screen }: { screen: 11 | 12 | 13 | 15 | 16 | 17 }) {
  const isSalary = screen <= 13;

  return (
    <div style={{ position: "absolute", inset: 0, background: "#f2f3f5" }}>
      <AssistantShell threads={isSalary ? salaryThreads : invoiceThreads}>
        {isSalary ? (
          <>
            {screen === 11 && <DateTag>Сегодня</DateTag>}
            <UserMessage width={336} time="12:30">
              У меня накопились баллы,<br />давай переведем их в рубли
            </UserMessage>
            <AssistantText>
              На счёте {AFTER_EXCHANGE.rubles}, в четверг на зарплату нужно {AFTER_TRANSFER.rubles}. На графике видно, что деньги
              от маркетплейса ожидаются в пятницу — на день позже.
            </AssistantText>
            <Placeholder label="какой-то график" height={163} />
            <AssistantActions />
            {screen === 11 ? (
              <Suggestions items={salarySuggestions} />
            ) : (
              <>
                <UserMessage
                  width={336}
                  time="12:30"
                  style={{ marginTop: "2rem", marginBottom: screen === 12 ? "2rem" : undefined }}
                >
                  Перевести деньги из другого банка
                </UserMessage>
                {screen === 12 ? (
                  <>
                    <Spacer height={26} />
                    <Placeholder label="какое-то окно запроса денег" height={163} />
                  </>
                ) : (
                  <>
                    <AssistantText style={{ marginTop: "28rem" }}>
                      {SALARY_TRANSFER} поступили. Теперь на счёте {AFTER_TRANSFER.rubles}. На завтрашнюю зарплату хватает
                    </AssistantText>
                    <AssistantActions />
                  </>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <AssistantText first>На почту пришёл счёт за печать упаковки:</AssistantText>
            <Placeholder label={invoicePlaceholder} height={227} />
            <AssistantText>Проверил получателя и срок оплаты</AssistantText>
            <Placeholder label={invoicePlaceholder} height={227} />
            {screen >= 16 && (
              <>
                <AssistantText>Денег на счёте хватает, можно оплатить сразу.</AssistantText>
                <Placeholder label={invoicePlaceholder} height={227} />
              </>
            )}
            {screen === 17 && (
              <>
                <AssistantText>
                  Готово, оплатил. Квитанция — в истории платежей. Что сделано на этой неделе:
                </AssistantText>
                <Placeholder label="какое-то саммари за неделю" height={227} />
              </>
            )}
            <AssistantActions />
          </>
        )}
      </AssistantShell>
    </div>
  );
}
