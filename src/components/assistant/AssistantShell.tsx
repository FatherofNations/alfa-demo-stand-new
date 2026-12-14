/* eslint-disable @next/next/no-img-element -- Local SVG exports use native images. */
import { demoUser } from "@/lib/demoUser";
import { BranchMarks } from "@/components/BranchMarks/BranchMarks";
import type { ReactNode } from "react";
import { Picture, type AssetName } from "@/components/Picture/Picture";
import styles from "./AssistantShell.module.css";
import { asset } from "@/lib/basePath";

type Thread = { title: string; active?: boolean };
type Account = { company: string; name: string; role: string };
type AccountProps = { account?: Account; companyLogo?: AssetName | "branches"; roleAvatar?: AssetName };

const defaultAccount: Account = {
  company: "ООО «Умные и свободные»",
  name: demoUser.surnameWithInitials,
  role: "Предприниматель",
};

function Icon({ name, size }: { name: string; size: 20 | 24 | 40 }) {
  return (
    <img
      className={styles[`icon${size}`]}
      src={asset(`/svg/assistant/${name}.svg`)}
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  );
}

export function AssistantHeader({ account = defaultAccount, companyLogo, roleAvatar = "accountant/avatar-entrepreneur" }: AccountProps) {
  return (
    <header className={styles.header}>
      <div className={styles.headerBackground} data-part="header-bg" />
      <div className={styles.logoCell}>
        <div className={styles.brand} data-flip="brand">
          <span className={styles.brandIcon}>
            <Icon name="hdr-logo-a" size={24} />
          </span>
          <img
            className={styles.wordmark}
            src={asset("/svg/assistant/hdr-wordmark.svg")}
            alt="Альфа-Бизнес"
            width={123}
            height={16}
            draggable={false}
          />
        </div>
      </div>
      <div className={styles.headerRight} data-branches={companyLogo === "branches" || undefined}>
        <div className={styles.notifications}>
          <span className={styles.iconFrame} data-flip="mail">
            <Icon name="hdr-mail" size={20} />
          </span>
          <span className={styles.iconFrame} data-flip="bell">
            <Icon name="hdr-bell" size={20} />
          </span>
        </div>
        <span
          className={styles.divider}
          data-flip="divider-company"
          data-flip-scale=""
        />
        <div className={styles.company} data-flip="company">
          {companyLogo === "branches" ? (
            <span className={styles.branchMarks}><BranchMarks /></span>
          ) : (
            <span className={companyLogo ? styles.companyLogo : styles.companyAvatar}>
              <Picture name={companyLogo ?? "assistant/company"} className={styles.companyImage} />
            </span>
          )}
          <div>
            <div className={styles.companyName}>{account.company}</div>
            <div className={styles.accountName}>{account.name}</div>
          </div>
        </div>
        <span
          className={styles.divider}
          data-flip="divider-role"
          data-flip-scale=""
        />
        <div className={styles.role} data-flip="role">
          <span className={styles.roleAvatar}>
            <Picture name={roleAvatar} className={styles.roleImage} alt={demoUser.firstName} />
          </span>
          <span className={styles.roleLabel}>{account.role}</span>
        </div>
        <span
          className={styles.divider}
          data-flip="divider-exit"
          data-flip-scale=""
        />
        <span className={styles.iconFrame} data-flip="exit">
          <Icon name="hdr-exit" size={20} />
        </span>
      </div>
    </header>
  );
}

function Sidebar({ threads }: { threads: Thread[] }) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.sidebarTitle}>
        <Icon name="neuro-sign" size={40} />
        <span>Альфа-Интеллект</span>
      </div>
      <div className={styles.menuItem}>
        <div className={styles.menuRow}>
          <span className={styles.smallIconFrame}>
            <Icon name="nav-plus" size={24} />
          </span>
          Новый чат
        </div>
      </div>
      <div className={styles.menuItem}>
        <div className={`${styles.menuRow} ${styles.recent}`}>
          Недавние
          <Icon name="chevron-up" size={20} />
        </div>
      </div>
      <ul className={styles.threadList}>
        {threads.map(({ title, active }, index) => (
          <li
            key={index}
            className={styles.thread}
            aria-current={active ? "true" : undefined}
          >
            <div className={styles.threadRow}>
              <span>{title}</span>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function ChatFooter({ children }: { children?: ReactNode }) {
  return (
    <footer className={styles.footer}>
      <Picture name="assistant/footer-bg" className={styles.footerBackground} />
      <div className={styles.inputArea}>
        <img
          className={styles.inputGlow}
          src={asset("/svg/assistant/input-glow.svg")}
          alt=""
          width={1057.62}
          height={305.615}
          draggable={false}
        />
        <div className={styles.input}>
          <span className={styles.smallIconFrame}>
            <Icon name="input-clip" size={24} />
          </span>
          <span>Спросите что угодно</span>
        </div>
        {children}
      </div>
    </footer>
  );
}

export function AssistantShell({
  threads,
  account,
  companyLogo,
  roleAvatar,
  className,
  scrollMessages = false,
  footer,
  children,
}: AccountProps & {
  threads: Thread[];
  className?: string;
  scrollMessages?: boolean;
  /** Поверх поля ввода (например, форма уточнения, которая вырастает из поля) */
  footer?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `${styles.shell} ${className}` : styles.shell}>
      <AssistantHeader account={account} companyLogo={companyLogo} roleAvatar={roleAvatar} />
      <section className={styles.panel} data-part="panel">
        <Sidebar threads={threads} />
        <div className={styles.chat}>
          <div className={styles.chatControls}>
            <span className={`${styles.iconFrame} ${styles.roundControl}`}>
              <Icon name="info" size={20} />
            </span>
            <span
              className={`${styles.iconFrame} ${styles.roundControl}`}
              data-control="close"
            >
              <Icon name="close" size={24} />
            </span>
          </div>
          <div
            className={scrollMessages ? `${styles.messages} ${styles.scrollMessages}` : styles.messages}
            data-part="messages"
            tabIndex={scrollMessages ? 0 : undefined}
            role={scrollMessages ? "region" : undefined}
            aria-label={scrollMessages ? "Лента сообщений" : undefined}
          >
            {scrollMessages ? <div className={styles.messageList}>{children}</div> : children}
          </div>
          <ChatFooter>{footer}</ChatFooter>
        </div>
      </section>
    </div>
  );
}
