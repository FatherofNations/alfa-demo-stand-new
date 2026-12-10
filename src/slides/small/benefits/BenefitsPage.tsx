import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import { AssistantBar } from "@/components/assistant/AssistantBar";
import { DashboardChrome } from "../dashboard/Dashboard";
import { FridayArt } from "./FridayArt";
import s from "./BenefitsPage.module.css";

function Icon({
  name,
  width,
  height = width,
  className,
}: {
  name: string;
  width: number;
  height?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={asset(`/svg/benefits/${name}.svg`)}
      alt=""
      width={width}
      height={height}
      className={className}
      draggable={false}
    />
  );
}

function BenefitsWidgets({ intro }: { intro: boolean }) {
  return (
    <div className={s.widgets}>
      <section className={s.friday} data-intro={intro || undefined}>
        <div className={s.fridayCard}>
          <FridayArt className={s.fridayImage} />
          <h2>Альфа-Пятница</h2>
          <p>Новая выгода<br />раз в неделю</p>
        </div>
      </section>

      <section className={s.cashback}>
        <div className={s.cashbackCard}>
          <h2>Кэшбэк</h2>
          <div className={s.cashbackMonth}>
            <div>
              <p>В августе</p>
              <p className={s.secondary}>4 категории</p>
            </div>
            <Icon name="plus-tile" width={40} />
          </div>
          <p className={s.cashbackNote}>Кэшбэк на сентябрь можно<br />выбрать с 25 августа</p>
        </div>
        <div className={s.wheel}>
          Крутите колесо
          <Icon name="arrow-right" width={16} height={20} />
          <Picture name="benefits/drum" className={s.drum} />
        </div>
      </section>

      <div className={s.widgetStack}>
        <section className={s.smallWidget}>
          <h2>История <Icon name="chevron-right" width={16} /></h2>
          <div className={s.history}>
            <div className={s.legend}>
              <span><Icon name="dot-earned" width={8} />Заработано</span>
              <span><Icon name="dot-spent" width={8} />Потрачено</span>
            </div>
            <div className={s.chart} aria-hidden="true">
              {["Мар", "Апр", "Май"].map((month) => (
                <div key={month}><Icon name="bars" width={24} height={28} />{month}</div>
              ))}
            </div>
          </div>
        </section>

        <section className={s.smallWidget}>
          <h2>Вызовы в сентябре <Icon name="chevron-right" width={16} /></h2>
          <div className={s.challenge}>
            <div>
              <p className={s.secondary}>До конца</p>
              <p>1 д 23 ч 59 м</p>
            </div>
            <Icon name="fire" width={24} />
          </div>
        </section>
      </div>
    </div>
  );
}

type Offer = {
  brand: string;
  logo: "yandex-business" | "yandex-direct" | "vkusvill" | "alfa";
  title: string;
  isNew?: boolean;
  points?: number;
};

const popularOffers: Offer[] = [
  {
    brand: "Яндекс Бизнес — рекламная подписка, которая привлекает клиентов",
    logo: "yandex-business",
    title: "Кэшбэк 40%",
  },
  {
    brand: "Яндекс Директ — мастер кампаний",
    logo: "yandex-direct",
    title: "Кэшбэк 50%",
    isNew: true,
  },
  {
    brand: "ВкусВилл — сеть магазинов здорового питания",
    logo: "vkusvill",
    title: "Кэшбэк 8%",
    isNew: true,
  },
  {
    brand: "Альфа-Банк — тариф Лучший старт",
    logo: "alfa",
    title: "1 месяц подписки на тариф Лучший старт",
    points: 890,
  },
];

const placeholderOffer: Offer = {
  brand: "[Название бренда] – [ценность]",
  logo: "alfa",
  title: "[Предложение] + [Подробности]",
};

function OfferCard({ brand, logo, title, isNew, points }: Offer) {
  return (
    <article className={s.offer}>
      <div className={s.offerBrand}>
        <p>{brand}</p>
        <Picture name={`benefits/${logo}`} className={s.offerLogo} />
        {isNew && <Icon name="new-badge" width={24} className={s.newBadge} />}
      </div>
      <h3>{title}</h3>
      <span className={s.action}>
        {points == null ? "Получить" : `Получить за ${points}`}
        {points != null && <Icon name="points-16" width={16} />}
      </span>
    </article>
  );
}

function OfferCatalog() {
  return (
    <div className={s.catalog}>
      <div className={s.tabs}>
        <span className={s.activeTab}>Все предложения</span>
        <span className={s.favoriteTab}>Избранное <span className={s.favoriteCount}>1</span></span>
      </div>
      <div className={s.filters}>
        <Icon name="filters" width={40} />
        <span>Потратить баллы <Icon name="chevron-down" width={16} /></span>
        <span>Получить баллы</span>
        <span>Получить скидки</span>
        <span>Пожертвовать баллы</span>
      </div>
      <section>
        <div className={s.categoryHeading}>
          <h2>Популярное</h2>
          <span className={s.showMore}>Показать ещё</span>
        </div>
        <div className={s.offerGrid}>
          {popularOffers.map((offer) => <OfferCard key={offer.logo} {...offer} />)}
        </div>
      </section>
      <section>
        <div className={s.categoryHeading}><h2>Популярное</h2></div>
        <div className={s.offerGrid}>
          {Array.from({ length: 4 }, (_, index) => <OfferCard key={index} {...placeholderOffer} />)}
        </div>
      </section>
    </div>
  );
}

function BenefitsAside() {
  return (
    <aside className={s.aside}>
      <section className={s.level}>
        <div className={s.levelCard}>
          <h2>Серебряный <Icon name="chevron-right" width={16} /></h2>
          <p className={s.secondary}>Уровень в сентябре</p>
          <Picture name="benefits/coin-right" className={s.coinRight} />
          <Picture name="benefits/coin-left" className={s.coinLeft} />
          <Picture name="benefits/coin-lion" className={s.coinLion} />
          <div className={s.balance}>
            <div>
              <p className={s.balanceTotal}>12 000 <Icon name="points-24" width={24} /></p>
              <p className={s.secondary}>1 балл = 1 ₽</p>
            </div>
            <span className={s.rubles} data-benefits="get-rubles">Получить рубли</span>
          </div>
        </div>
        <div className={s.levelDetails}>
          <div className={s.levelRow}>Предложения партнёров <strong>0 из 3</strong></div>
          <div className={s.levelRow}>Предложения банка <strong>0 из 3</strong></div>
          <div className={s.levelMore}>Все возможности уровня</div>
        </div>
      </section>
      <div className={s.guarantee}>
        <Picture name="benefits/peach" className={s.peach} />
        <p>С банковской гарантией можно участвовать в госзакупках</p>
        <Icon name="chevron-right-m" width={24} height={44} />
      </div>
      <div className={s.shortcuts}>
        <div className={s.shortcut}>
          Баллы<br />за друга
          <Picture name="benefits/friend" className={s.friend} />
        </div>
        <div className={s.shortcut}>
          Игры<br />с призами
          <Picture name="benefits/games" className={s.games} />
        </div>
      </div>
    </aside>
  );
}

/**
 * `intro` — проиграть появление карточки «Альфа-Пятница»: задние карточки выезжают из-под
 * основной и расходятся веером на свои места (экран, где ассистент закрывается и открывает раздел).
 */
export function BenefitsPage({ className, intro = false }: { className?: string; intro?: boolean }) {
  return (
    <DashboardChrome className={className ? `${s.page} ${className}` : s.page}>
      <main className={s.content} data-part="content">
        <header className={s.heading}>
          <h1>Альфа-Выгодно</h1>
          <span className={s.faq}>
            <Icon name="faq" width={20} />
            Частые вопросы
          </span>
        </header>
        <div className={s.columns}>
          <div>
            <BenefitsWidgets intro={intro} />
            <OfferCatalog />
          </div>
          <BenefitsAside />
        </div>
      </main>
      <AssistantBar prompt="Спросите что угодно" attach />
    </DashboardChrome>
  );
}
