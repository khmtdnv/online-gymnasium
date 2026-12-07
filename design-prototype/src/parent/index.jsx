import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Bell, BookOpen, ChartNoAxesCombined,
  Check, ChevronLeft, ChevronRight, CircleCheck, FlaskConical, Minus, ReceiptText, X,
} from 'lucide-react';
import { attendanceLabel, average, children, delta, notices, quarters, rub, score, weeks } from './data.js';
import './style.css';

const chapters = [
  ['home', 'Главная'], ['diary', 'Дневник'], ['progress', 'Успеваемость'],
  ['billing', 'Счета и оплата'], ['notifications', 'Уведомления'],
];
const noticeTypes = {
  diary: { Icon: BookOpen, label: 'Дневник', link: 'Открыть дневник' },
  billing: { Icon: ReceiptText, label: 'Счета и оплата', link: 'Посмотреть счета' },
  progress: { Icon: ChartNoAxesCombined, label: 'Успеваемость', link: 'Посмотреть оценки' },
};
const href = (page, id) => `#/parent/${page}${id ? `/${id}` : ''}`;
const dateShort = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const pageSize = 4;

function ChapterNav({ page, unread }) {
  return (
    <nav className="p-chapters" aria-label="Разделы родительского кабинета">
      {chapters.map(([key, title]) => (
        <a key={key} href={href(key)} aria-label={title} aria-current={page === key ? 'page' : undefined}>
          {key === 'billing' ? <><span className="p-full-label">{title}</span><span className="p-short-label" aria-hidden="true">Счета</span></> : title}
          {key === 'notifications' && unread > 0 ? <span className="p-nav-count" aria-hidden="true">{unread}</span> : null}
        </a>
      ))}
    </nav>
  );
}

function ChildSelector({ active, onChange }) {
  return (
    <div className="p-family" role="group" aria-label="Выбор ребёнка">
      <span className="p-family-label">Мои дети</span>
      {children.map((child) => (
        <button key={child.id} data-testid={`parent-child-${child.id}`} type="button" className={`p-child p-child--${child.tone}`} aria-pressed={active === child.id} onClick={() => onChange(child.id)}>
          <span className="p-initials" aria-hidden="true">{child.initials}</span>
          <span className="p-child-text"><strong>{child.full}</strong><small>{child.grade} класс</small></span>
          {active === child.id ? <Check className="p-child-check" size={15} aria-hidden="true" /> : null}
        </button>
      ))}
    </div>
  );
}

function ChapterTitle({ title, child, description }) {
  return (
    <header className="p-title">
      <div className="p-context">{child.full} <span aria-hidden="true">/</span> {child.grade} класс</div>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

function TextLink({ to, children: text }) {
  return <a className="p-text-link" href={href(to)}>{text}<ArrowRight size={17} aria-hidden="true" /></a>;
}

function FolioArtwork() {
  return (
    <svg className="p-folio-art" width="540" height="300" viewBox="0 0 540 300" fill="none" aria-hidden="true" focusable="false">
      <ellipse cx="354" cy="182" rx="173" ry="111" transform="rotate(-22 354 182)" fill="#decdf8" />
      <path d="M34 238C61 225 65 212 99 208c69-8 66 44 131 41 35-2 60-25 66-37m94-49c28 4 59 16 93 9 16-3 33-15 47-31" stroke="#ad89e4" strokeWidth="1.5" strokeDasharray="4 5" strokeLinecap="round" />
      <path d="M415 76h22m-11-11v22m55 111h14m-7-7v14M146 166h19m-9.5-9.5v19" stroke="#7a51cc" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="128" cy="122" r="3.5" fill="#926bd6" /><circle cx="469" cy="103" r="4" fill="#b092e3" />
      <g transform="rotate(12 291 174)">
        <rect x="207" y="69" width="175" height="210" rx="13" fill="#432571" fillOpacity=".14" transform="translate(10 10)" />
        <rect x="207" y="69" width="175" height="210" rx="13" fill="#4e2d88" />
        <path d="M224 258h157v8a13 13 0 0 1-13 13H224c-5.8 0-10.5-4.7-10.5-10.5S218.2 258 224 258Z" fill="#f2e9fd" />
        <path d="M225 268h145m-145 5h145" stroke="#c9afea" strokeLinecap="round" />
        <path d="M221 69v190" stroke="#9f79df" strokeOpacity=".7" />
        <rect x="245" y="102" width="109" height="118" rx="48" stroke="#a88bd6" strokeOpacity=".72" />
        <rect x="252" y="109" width="95" height="104" rx="41" stroke="#a88bd6" strokeOpacity=".55" />
        <path d="M299.5 129c0 21-9 30-28 33 19 3 28 12 28 33 0-21 9-30 28-33-19-3-28-12-28-33Z" fill="#e9d8fc" />
        <circle cx="299.5" cy="162" r="5" fill="#6c49ad" />
        <path d="M322 275v24l9-7 9 7v-24" fill="#eab2cd" />
      </g>
      <g transform="rotate(-14 369 208)">
        <rect x="349" y="169" width="95" height="100" rx="5" fill="#432571" fillOpacity=".10" transform="translate(4 5)" />
        <rect x="349" y="169" width="95" height="100" rx="5" fill="#fcf7ff" />
        <path d="M349 193h95M349 216h95M349 239h95M375 169v100M398 169v100M421 169v100" stroke="#eadbf6" />
        <path d="m389 216 9 9 15-19" stroke="#794dc3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="399" cy="215" r="20" stroke="#be96e6" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

function Grade({ value }) {
  return value == null
    ? <span className="p-grade p-grade--none" aria-label="Нет оценки">—</span>
    : <span className={`p-grade p-grade--${value}`}>{value}</span>;
}

function Home({ child, invoice, unread }) {
  const recent = child.diary[0].filter((item) => item.grade !== null).slice(0, 3);
  return (
    <div className="p-home">
      <header className="p-hero">
        <div className="p-hero-copy">
          <p className="p-snapshot"><span aria-hidden="true" />{weeks[0].compact} 2026</p>
          <h1>Семейный кабинет</h1>
          <p className="p-hero-deck">Дневник, итоги четвертей и счета за обучение {child.genitive}.</p>
          <a className="p-btn p-btn--primary" href={href('diary')}>Открыть дневник <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
        <FolioArtwork />
      </header>
      <div className="p-home-content">
        <section className="p-week-preview" aria-labelledby="p-preview-title">
          <div className="p-section-heading">
            <div><h2 id="p-preview-title">Дневник недели</h2><p>{child.full}, {child.grade} класс</p></div>
            <TextLink to="diary">Вся неделя</TextLink>
          </div>
          <ul className="p-preview-list" aria-label="Недавние оценки">
            {recent.map((item) => (
              <li key={`${item.day}-${item.subject}`}><div><strong>{item.subject}</strong><span>{item.topic}</span></div><Grade value={item.grade} /></li>
            ))}
          </ul>
          <div className="p-progress-ribbon">
            <div className="p-ribbon-stat"><strong>{score(average(child))}</strong><span>Средний балл<br />во II четверти</span></div>
            <TextLink to="progress">Сравнить четверти</TextLink>
          </div>
        </section>
        <section className="p-family-notes" aria-labelledby="p-family-notes">
          <h2 id="p-family-notes">Для родителей</h2>
          <a className="p-home-note" href={href('billing')}>
            <span className="p-note-icon p-note-icon--bill"><ReceiptText size={22} aria-hidden="true" /></span>
            <span className="p-note-text"><strong>{invoice.paid ? 'Счёт за декабрь оплачен в демо' : 'Счёт за декабрь'}</strong><small>{invoice.paid ? 'Оплата отмечена в истории' : `К оплате до 15 декабря: ${rub(invoice.amount)}`}</small></span>
            <ArrowUpRight size={19} aria-hidden="true" />
          </a>
          <a className="p-home-note" href={href('notifications')}>
            <span className="p-note-icon"><Bell size={22} aria-hidden="true" /></span>
            <span className="p-note-text"><strong>Уведомления</strong><small>{unread > 0 ? `Непрочитанных: ${unread}` : 'Все сообщения прочитаны'}</small></span>
            <ArrowUpRight size={19} aria-hidden="true" />
          </a>
        </section>
      </div>
    </div>
  );
}

function Attendance({ state }) {
  const Icon = state === 'present' ? Check : state === 'absent' ? X : Minus;
  return (
    <span className={`p-attend p-attend--${state}`}>
      <Icon size={16} aria-hidden="true" /><span className="p-attend-label">{attendanceLabel(state)}</span>
    </span>
  );
}

function EntryDate({ week, day }) {
  const date = new Date(Date.parse(week.start) + day * 86400000);
  return <time dateTime={date.toISOString().slice(0, 10)}><strong>{weekdays[day]}</strong><span>{dateShort.format(date)}</span></time>;
}

function Diary({ child, weekStart }) {
  const [offset, setOffset] = useState(() => Math.max(0, weeks.findIndex(({ start }) => start === weekStart)));
  const week = weeks[offset];
  const entries = child.diary[offset];
  const grades = entries.flatMap(({ grade }) => (grade == null ? [] : [grade]));
  const present = entries.filter(({ attendance }) => attendance === 'present').length;
  return (
    <div>
      <ChapterTitle title="Дневник" child={child} description="Оценки и отметки о посещаемости за неделю." />
      <section className="p-sheet" aria-label="Записи дневника">
        <div className="p-week-toolbar">
          <div className="p-week-heading" aria-live="polite"><BookOpen size={23} aria-hidden="true" /><h2 data-testid="parent-week">{week.title}</h2></div>
          <div className="p-week-actions">
            <button type="button" className="p-btn p-btn--text" onClick={() => setOffset(0)} disabled={offset === 0}>Текущая неделя</button>
            <button type="button" className="p-icon-btn" aria-label="Предыдущая неделя" onClick={() => setOffset((week) => Math.min(week + 1, weeks.length - 1))} disabled={offset === weeks.length - 1}><ChevronLeft size={21} aria-hidden="true" /></button>
            <button type="button" className="p-icon-btn" aria-label="Следующая неделя" onClick={() => setOffset((week) => Math.max(week - 1, 0))} disabled={offset === 0}><ChevronRight size={21} aria-hidden="true" /></button>
          </div>
        </div>
        {entries.length ? (
          <>
            <div className="v11-scroll" role="region" aria-label="Записи дневника" tabIndex={0}><table className="p-table p-diary-table">
              <caption className="sr-only">Записи дневника за {week.title}</caption>
              <thead><tr><th scope="col">День</th><th scope="col">Предмет и тема</th><th scope="col">Оценка</th><th scope="col"><span className="p-attend-long">Посещаемость</span><span className="p-attend-short" aria-hidden="true">Явка</span></th></tr></thead>
              <tbody>
                {entries.map((item) => (
                  <tr key={`${item.day}-${item.subject}`}>
                    <td><EntryDate week={week} day={item.day} /></td>
                    <th scope="row"><strong>{item.subject}</strong><small>{item.topic}</small></th>
                    <td><Grade value={item.grade} /></td>
                    <td><Attendance state={item.attendance} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <div className="p-table-footer"><span>Средний балл за неделю <strong>{grades.length ? score(grades.reduce((sum, grade) => sum + grade, 0) / grades.length) : '—'}</strong></span><span>Посещено уроков <strong>{present} из {entries.length}</strong></span></div>
          </>
        ) : <Empty icon={BookOpen} title="За эту неделю записей нет" detail="Выберите другую неделю, чтобы посмотреть оценки и посещаемость." />}
      </section>
      <TextLink to="progress">Средние баллы и сравнение четвертей</TextLink>
    </div>
  );
}

function Change({ value }) {
  const Icon = value.tone === 'positive' ? ArrowUpRight : value.tone === 'negative' ? ArrowDownRight : null;
  return <span className={`p-change p-change--${value.tone}`}>{Icon ? <Icon size={15} aria-hidden="true" /> : null}{value.text}</span>;
}

function Progress({ child }) {
  const [quarterIndex, setQuarterIndex] = useState(1);
  const current = quarters[0];
  const compared = quarters[quarterIndex];
  const baseline = average(child, compared);
  const active = average(child, current);
  return (
    <div>
      <ChapterTitle title="Успеваемость" child={child} description="Сравните текущие средние баллы с результатами прошлой четверти." />
      <section className="p-progress" aria-labelledby="p-comparison-title">
        <div className="p-section-heading p-progress-heading">
          <div><h2 id="p-comparison-title">Сравнение четвертей</h2><p>Среднее по {child.subjects.length} предметам</p></div>
          <label className="p-select-label">Четверть для сравнения
            <select value={quarterIndex} onChange={(event) => setQuarterIndex(Number(event.target.value))}>
              {quarters.slice(1).map((quarter, index) => <option key={quarter.column} value={index + 1}>{quarter.label} / {quarter.year}</option>)}
            </select>
          </label>
        </div>
        <div className="p-compare" aria-live="polite">
          <div className="p-score p-score--current"><span>{current.label} / {current.year}</span><strong data-testid="parent-current-average">{score(active)}</strong><small>{current.date} • идёт сейчас</small></div>
          <div className="p-score"><span>{compared.label} / {compared.year}</span><strong data-testid="parent-comparison-average">{score(baseline)}</strong><small>{compared.date}</small></div>
          <div className="p-score p-score--difference"><span>Разница</span><Change value={delta(active, baseline)} /><small>в баллах</small></div>
        </div>
        <div className="v11-scroll" role="region" aria-label="Средние баллы по предметам" tabIndex={0}><table className="p-table p-progress-table">
          <caption className="sr-only">Средние баллы по предметам</caption>
          <thead><tr><th scope="col">Предмет</th><th scope="col">{current.label}</th><th scope="col">{compared.label}</th><th scope="col">Разница</th></tr></thead>
          <tbody>
            {child.subjects.map(([name, ...scores]) => {
              const now = scores[current.column - 1];
              const previous = scores[compared.column - 1];
              return <tr key={name}><th scope="row">{name}</th><td><div className="p-meter"><span className="p-meter-bar" aria-hidden="true"><i style={{ width: `${now * 20}%` }} /></span><strong>{score(now)}</strong></div></td><td>{score(previous)}</td><td><Change value={delta(now, previous)} /></td></tr>;
            })}
          </tbody>
        </table></div>
        <p className="p-footnote">Во II четверти показаны текущие средние, а не итоговые оценки. Общий балл — среднее баллов по предметам.</p>
      </section>
    </div>
  );
}

function Empty({ icon: Icon, title, detail }) {
  return <div className="p-empty"><span className="p-note-icon"><Icon size={23} aria-hidden="true" /></span><h3>{title}</h3><p>{detail}</p></div>;
}

function LocalDialog({ title, onClose, fallback, children: body }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      queueMicrotask(() => {
        if (!element.isConnected && document.activeElement === document.body) fallback?.current?.focus();
      });
    };
  }, [fallback]);
  return (
    <dialog ref={dialog} className="p-dialog" aria-labelledby="p-dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="p-dialog-header"><h2 id="p-dialog-title">{title}</h2><button className="p-icon-btn" type="button" aria-label="Закрыть окно" onClick={onClose}><X size={21} aria-hidden="true" /></button></div>
      {body}
    </dialog>
  );
}

function SandboxNote() {
  return (
    <div className="p-sandbox"><FlaskConical size={21} aria-hidden="true" /><div><strong>Песочница: демонстрационная оплата</strong><p>Деньги не списываются. Запросы в банк и платёжную систему не отправляются.</p></div></div>
  );
}

function PaymentBadge({ invoice }) {
  return <span className={`p-payment-status${invoice.paid ? ' is-settled' : ''}`}>{invoice.paid ? <CircleCheck size={15} aria-hidden="true" /> : <i aria-hidden="true" />}{invoice.paid ? (invoice.demo ? 'Оплачено в демо' : 'Оплачено') : 'К оплате'}</span>;
}

function Billing({ child, invoices, onPay }) {
  const [view, setView] = useState(null);
  const current = invoices[0];
  const paid = invoices.filter((invoice) => invoice.paid);
  const viewed = view ? invoices.find((invoice) => invoice.number === view.number) : null;
  return (
    <div>
      <ChapterTitle title="Счета и оплата" child={child} description="Счета за обучение и история платежей выбранного ребёнка." />
      <SandboxNote />
      <section className="p-receipt" aria-labelledby="p-receipt-title">
        <span className="p-receipt-icon"><ReceiptText size={29} aria-hidden="true" /></span>
        <div className="p-receipt-info"><div className="p-receipt-tag">Текущий счёт <span>№ {current.number}</span></div><h2 id="p-receipt-title">{current.period}</h2><p>{current.paid ? `Дата оплаты: ${current.paid}` : `Оплатить до ${current.due}`}</p></div>
        <div className="p-receipt-total"><PaymentBadge invoice={current} /><strong>{rub(current.amount)}</strong></div>
        {current.paid ? <button type="button" className="p-btn" onClick={() => setView({ number: current.number, mode: 'detail' })}>Детали счёта</button> : <button type="button" className="p-btn p-btn--primary" onClick={() => setView({ number: current.number, mode: 'pay' })}>Попробовать демооплату</button>}
      </section>
      <section className="p-billing-ledger" aria-labelledby="p-invoices-title">
        <div className="p-section-heading"><div><h2 id="p-invoices-title">Счета за обучение</h2><p>За последние три месяца</p></div></div>
        <ul className="p-money-list">
          {invoices.map((invoice) => (
            <li key={invoice.number}>
              <button type="button" className="p-money-row" aria-label={`Открыть счёт № ${invoice.number}, ${invoice.period}`} onClick={() => setView({ number: invoice.number, mode: 'detail' })}>
                <span className="p-money-period"><strong>{invoice.period}</strong><small>№ {invoice.number}</small></span><PaymentBadge invoice={invoice} /><strong className="p-money-amount">{rub(invoice.amount)}</strong><ChevronRight size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="p-billing-ledger" aria-labelledby="p-payment-title">
        <div className="p-section-heading"><div><h2 id="p-payment-title">История платежей</h2><p>Только платежи с подтверждённым статусом в демоданных</p></div></div>
        <ul className="p-money-list" data-testid="parent-payment-history">
          {paid.map((invoice) => (
            <li className="p-money-row p-money-row--history" key={invoice.number}>
              <span className="p-money-period"><strong>{invoice.paid}</strong><small>Счёт № {invoice.number}</small></span><PaymentBadge invoice={invoice} /><strong className="p-money-amount">{rub(invoice.amount)}</strong>
            </li>
          ))}
        </ul>
      </section>
      {viewed ? (
        <LocalDialog title={view.mode === 'pay' ? 'Подтверждение демооплаты' : `Счёт № ${viewed.number}`} onClose={() => setView(null)}>
          <dl className="p-invoice-details"><div><dt>Ученик</dt><dd>{child.full}</dd></div><div><dt>Период</dt><dd>{viewed.period}</dd></div><div><dt>Сумма</dt><dd>{rub(viewed.amount)}</dd></div><div><dt>Статус</dt><dd><PaymentBadge invoice={viewed} /></dd></div></dl>
          <SandboxNote />
          <div className="p-dialog-actions">
            <button type="button" className="p-btn" onClick={() => setView(null)}>{view.mode === 'pay' ? 'Отмена' : 'Закрыть'}</button>
            {viewed.paid ? null : view.mode === 'pay' ? <button type="button" className="p-btn p-btn--primary" onClick={() => { onPay(viewed.number); setView(null); }}>Подтвердить демооплату</button> : <button type="button" className="p-btn p-btn--primary" onClick={() => setView({ number: viewed.number, mode: 'pay' })}>Попробовать демооплату</button>}
          </div>
        </LocalDialog>
      ) : null}
    </div>
  );
}

function Notifications({ child, scoped, read, onRead }) {
  const [filter, setFilter] = useState('all');
  const [listPage, setListPage] = useState(0);
  const [open, setOpen] = useState(null);
  const activeFilter = useRef(null);
  const isUnread = (item) => item.unread && !read.includes(item.id);
  const filtered = filter === 'unread' ? scoped.filter(isUnread) : scoped;
  const unread = scoped.filter(isUnread).length;
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.min(listPage, Math.max(0, pages - 1));
  const shown = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const shownUnread = shown.filter(isUnread);
  const view = open ? scoped.find(({ id }) => id === open) : null;

  function markShown() {
    onRead(shownUnread.map(({ id }) => id));
    if (filter === 'unread') setListPage(Math.min(page, Math.max(0, Math.ceil((filtered.length - shownUnread.length) / pageSize) - 1)));
    activeFilter.current?.focus();
  }

  return (
    <div>
      <ChapterTitle title="Уведомления" child={child} description="Сообщения о выбранном ребёнке и общие уведомления семьи." />
      <section className="p-inbox" aria-label="Входящие сообщения">
        <div className="p-inbox-toolbar">
          <div className="p-filter" role="group" aria-label="Фильтр уведомлений">
            <button ref={filter === 'all' ? activeFilter : null} type="button" aria-pressed={filter === 'all'} onClick={() => { setFilter('all'); setListPage(0); }}>Все</button>
            <button ref={filter === 'unread' ? activeFilter : null} type="button" aria-pressed={filter === 'unread'} onClick={() => { setFilter('unread'); setListPage(0); }}>Непрочитанные <span aria-hidden="true">{unread}</span></button>
          </div>
          <button type="button" className="p-btn p-btn--text" disabled={!shownUnread.length} onClick={markShown}><Check size={16} aria-hidden="true" />Отметить показанные</button>
          <span className="sr-only" role="status">Непрочитанных: {unread}</span>
        </div>
        {shown.length ? (
          <ul className="p-inbox-list">
            {shown.map((item) => {
              const { Icon, label } = noticeTypes[item.kind];
              const unreadItem = isUnread(item);
              return (
                <li className={`p-inbox-row${unreadItem ? ' is-unread' : ''}`} key={item.id}>
                  <button type="button" className="p-notice-open" aria-haspopup="dialog" aria-labelledby={`p-notice-${item.id}`} onClick={() => { if (unreadItem) onRead([item.id]); setOpen(item.id); }}>
                    <span className={`p-note-icon p-notice-icon--${item.kind}`}><Icon size={21} aria-hidden="true" /></span>
                    <span className="p-notice-text"><span className="p-notice-category">{label}</span><strong id={`p-notice-${item.id}`}>{item.title}{unreadItem ? <><i aria-hidden="true" /><span className="sr-only"> (непрочитанное)</span></> : null}</strong><small>{item.excerpt}</small></span>
                    <time dateTime={item.iso}>{item.date}</time><ChevronRight size={17} aria-hidden="true" />
                  </button>
                  {unreadItem ? <button type="button" className="p-icon-btn p-mark-one" aria-label={`Отметить прочитанным: ${item.title}`} title="Отметить прочитанным" onClick={(event) => {
                    const nextFocus = filter === 'all' ? event.currentTarget.previousElementSibling : activeFilter.current;
                    onRead([item.id]);
                    nextFocus?.focus();
                  }}><Check size={17} aria-hidden="true" /></button> : null}
                </li>
              );
            })}
          </ul>
        ) : <Empty icon={Bell} title="Непрочитанных сообщений нет" detail="Откройте «Все», чтобы вернуться к прочитанным сообщениям." />}
        {pages > 1 ? <div className="p-inbox-pager"><span>Страница {page + 1} из {pages}</span><button type="button" className="p-icon-btn" disabled={page === 0} onClick={() => setListPage(page - 1)} aria-label="Предыдущая страница"><ChevronLeft size={20} aria-hidden="true" /></button><button type="button" className="p-icon-btn" disabled={page + 1 === pages} onClick={() => setListPage(page + 1)} aria-label="Следующая страница"><ChevronRight size={20} aria-hidden="true" /></button></div> : null}
      </section>
      {view ? <LocalDialog title={view.title} fallback={activeFilter} onClose={() => setOpen(null)}><p className="p-notice-detail">{view.body}</p><time className="p-notice-date" dateTime={view.iso}>{view.date}</time><div className="p-dialog-actions"><a className="p-btn p-btn--primary" href={href(view.kind, view.weekStart)} onClick={() => setOpen(null)}>{noticeTypes[view.kind].link}</a></div></LocalDialog> : null}
    </div>
  );
}

export default function ParentRole({ page = 'home', id, notify }) {
  const [childId, setChildId] = useState(children[0].id);
  const [read, setRead] = useState([]);
  const [payments, setPayments] = useState([]);
  const child = children.find(({ id }) => id === childId);
  const scoped = notices.filter((item) => item.child == null || item.child === childId);
  const unread = scoped.filter((item) => item.unread && !read.includes(item.id)).length;
  const invoices = child.invoices.map((item) => payments.includes(item.number) ? { ...item, paid: '7 декабря 2026', demo: true } : item);
  const chapter = chapters.some(([key]) => key === page) ? page : 'home';

  function markRead(ids) {
    setRead((previous) => [...new Set([...previous, ...ids])]);
  }

  function pay(number) {
    setPayments((previous) => previous.includes(number) ? previous : [...previous, number]);
    notify?.('Демоплатёж подтверждён. Деньги не списаны.', 'success');
  }

  return (
    <div className="p-folio">
      <ChapterNav page={chapter} unread={unread} />
      <ChildSelector active={childId} onChange={setChildId} />
      {chapter === 'home' ? <Home child={child} invoice={invoices[0]} unread={unread} /> : null}
      {chapter === 'diary' ? <Diary key={id} child={child} weekStart={id} /> : null}
      {chapter === 'progress' ? <Progress child={child} /> : null}
      {chapter === 'billing' ? <Billing key={childId} child={child} invoices={invoices} onPay={pay} /> : null}
      {chapter === 'notifications' ? <Notifications key={childId} child={child} scoped={scoped} read={read} onRead={markRead} /> : null}
    </div>
  );
}
