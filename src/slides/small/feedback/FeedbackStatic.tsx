import {
  Answer,
  AnswerFooter,
  Card,
  Head,
  Notice,
  ReplyInput,
  Stars,
  StarsBubble,
  UserLine,
} from "./FeedbackCard";
import styles from "./FeedbackCard.module.css";

const REPLY = "Не смог найти в выписке операции по депозитному счету";

export function FeedbackStatic({ stage }: { stage: 6 | 7 | 8 | 9 }) {
  const isInitial = stage === 6;
  const isAnswered = stage === 9;
  const isReply = stage === 7 || stage === 8;

  return (
    <Card>
      <Head className={isReply ? styles.replyHead : undefined}>
        <Notice
          icon="sparkles"
          title="Насколько легко вам было сформировать выписку в интернет-банке?"
          text="Ваше мнение — это важно"
          closable
          className={isInitial ? styles.initialNotice : isAnswered ? styles.answeredNotice : undefined}
        />
        {!isInitial && (
          <>
            <StarsBubble filled={4} />
            <Notice
              icon="hand"
              title="Расскажите подробнее, что пошло не так"
              text="Поможем в чате Альфа-Интеллекта. Если нужен звонок — менеджер перезвонит"
              className={isAnswered ? styles.answeredFollowup : undefined}
            />
          </>
        )}
        {isAnswered && (
          <>
            <UserLine>{REPLY}</UserLine>
            <Answer title="Спасибо, что поделились!">
              <p className={styles.answerIntro}>
                Понимаю, как неприятно, когда нужные операции не попадают в выписку. Скорее всего причина
                <br />
                в фильтрах — не выбран депозитный счёт или период не охватывает нужные даты
              </p>
              <p>Что сделать:</p>
              <ul>
                <li>Откройте раздел «Выписка» → Исполненные операции</li>
                <li>В строке фильтров выберите «Счёт» и укажите ваш депозитный счёт</li>
                <li>Установите период, включающий даты интересующих операций</li>
                <li>Нажмите «Скачать выписку» и проверьте полученный файл</li>
              </ul>
            </Answer>
          </>
        )}
      </Head>
      {isInitial && <Stars filled={4} className={styles.initialStars} />}
      {isReply && (
        <ReplyInput
          value={stage === 8 ? REPLY : undefined}
          placeholder="Расскажите, что повлияло на оценку"
        />
      )}
      {isAnswered && <AnswerFooter className={styles.answeredFooter} />}
    </Card>
  );
}
