import React, { useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, ChevronRight, CircleAlert, ClipboardList, FileText, History as HistoryIcon, MessageSquare, Paperclip, RotateCcw, Save, Send } from 'lucide-react';
import { CLASSES, REVIEWS, RUBRICS, TEACHER, byAssignment, byLesson, gradeFrom } from './data.js';
import { Action, Avatar, Badge, Empty, Modal, PageHeader, Project, Status, route } from './ui.jsx';

const FILTERS = [['all', 'Все'], ['pending', 'На проверке'], ['published', 'Опубликовано'], ['revision', 'На доработке']];
const PANES = [['stack', 'Работы', ClipboardList], ['answer', 'Ответ', FileText], ['marking', 'Проверка', MessageSquare]];
const PENDING = (results, review) => !results[review.id];
export const pendingReviews = (results) => REVIEWS.filter((review) => PENDING(results, review));
const lessonFor = (review) => byLesson(byAssignment(review.assignment).lesson);

export function Queue({ results, drafts }) {
  const [status, setStatus] = useState('all');
  const [group, setGroup] = useState('all');
  const classRows = REVIEWS.filter((review) => group === 'all' || lessonFor(review).group === group);
  const shown = classRows.filter((review) => status === 'all' || (results[review.id]?.kind || 'pending') === status);
  const pending = classRows.filter((review) => PENDING(results, review));
  return <>
    <PageHeader title="Очередь проверки" actions={pending.length ? <Action href={route('review', pending[0].id)} variant="primary">Открыть первую работу <ArrowRight size={17} /></Action> : null}>Работы ваших классов. Ответы к проверке — в порядке поступления.</PageHeader>
    <section className="t-ledger" aria-label="Работы на проверку">
      <div className="t-control-bar">
        <div className="t-filters" aria-label="Статус работы">{FILTERS.map(([value, name]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>{name}{value === 'pending' ? <span>{pending.length}</span> : null}</button>)}</div>
        <label className="t-inline-field">Класс <select aria-label="Класс очереди" value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">Все мои классы</option>{CLASSES.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>
      {shown.length ? <div className="t-queue-list">
        <div className="t-queue-cols" aria-hidden="true"><span>Ученик</span><span>Задание</span><span>Статус</span><span /></div>
        {shown.map((review) => <a className="t-queue-row" key={review.id} href={route('review', review.id)} data-testid={`teacher-queue-${review.id}`}>
          <span className="t-person"><Avatar name={review.student} /><span><strong>{review.student}</strong><small>{lessonFor(review).group} класс</small></span></span>
          <span><strong>{byAssignment(review.assignment).title}</strong><small>{review.date}{review.attachment ? <Paperclip size={13} aria-label="Есть вложение" /> : null}</small></span>
          <span className="t-queue-state"><Status kind={results[review.id]?.kind} />{results[review.id]?.grade ? <small>Оценка {results[review.id].grade}</small> : drafts[review.id] ? <small>Есть черновик</small> : null}</span>
          <ChevronRight className="t-link-arrow" size={17} aria-hidden="true" />
        </a>)}
      </div> : <Empty title="Нет работ с таким статусом">Выберите другой статус или класс.</Empty>}
    </section>
  </>;
}

const graphPath = Array.from({ length: 49 }, (_, i) => {
  const x = i / 10 - 0.4;
  return `${i ? 'L' : 'M'}${(105 + x * 36).toFixed(1)} ${(180 - ((x - 2) ** 2 - 1) * 32).toFixed(1)}`;
}).join(' ');

function Attachment({ onClose }) {
  return <Modal title="График параболы" onClose={onClose} className="t-attachment-modal">
    <p className="t-muted">Софья Морозова · рисунок к ответу · локальный образец</p>
    <figure className="t-graph">
      <svg viewBox="0 0 350 280" role="img" aria-label="Парабола с вершиной (2; −1) и нулями 1 и 3. Ось симметрии — x = 2.">
        <defs><pattern id="teacher-graph-paper" width="18" height="16" patternUnits="userSpaceOnUse" x="15" y="4"><path d="M 18 0 H 0 V 16" fill="none" stroke="#e1d7f0" strokeWidth="1"/></pattern></defs>
        <rect width="350" height="280" rx="8" fill="url(#teacher-graph-paper)" />
        <path d="M 25 180 H 326 l -7 -4 m 7 4 l -7 4 M 105 255 V 26 l -4 7 m 4 -7 l 4 7" stroke="#3f3157" strokeWidth="1.5" fill="none" />
        <path d="M 177 44 V 253" stroke="#8d73c2" strokeWidth="1.25" strokeDasharray="5 5" />
        <path d={graphPath} fill="none" stroke="#693bd8" strokeWidth="3" strokeLinecap="round" />
        <g fill="#693bd8">{[[141,180],[177,212],[213,180],[105,84]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="4.5" />)}</g>
        <g fill="#3f3157" fontFamily="system-ui" fontSize="12"><text x="332" y="183">x</text><text x="105" y="20">y</text><text x="90" y="196">0</text><text x="137" y="195">1</text><text x="208" y="195">3</text><text x="185" y="231">(2; −1)</text><text x="114" y="87">3</text><text x="185" y="53">x = 2</text></g>
      </svg>
      <figcaption>y = x² − 4x + 3</figcaption>
    </figure>
  </Modal>;
}

function Answer({ review }) {
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const assignment = byAssignment(review.assignment);
  const lesson = lessonFor(review);
  return <div className="t-answer-page">
    <header className="t-answer-head"><div className="t-person"><Avatar name={review.student} /><div><h2>{review.student}</h2><p>{lesson.group} класс <span aria-hidden="true">·</span> {lesson.subject}</p></div></div><span className="t-answer-date">Сдано {review.date}</span></header>
    <details className="t-prompt"><summary><BookOpen size={16} />Условие задания</summary><p>{assignment.description}</p></details>
    <div className="t-manuscript">
      <div className="t-manuscript-title"><span>Ответ ученика</span><span>Текст работы</span></div>
      {review.response.map(({ title, prose, math, tail }, i) => <section key={title} className="t-answer-step">
        <span className="t-step-no" aria-hidden="true">{i + 1}.</span><div><h3>{title}</h3><p>{prose}</p>{math ? <p className="t-equation">{math}</p> : null}{tail ? <p>{tail}</p> : null}</div>
      </section>)}
      {review.attachment ? <button className="t-file" data-testid="teacher-view-attachment" type="button" onClick={() => setAttachmentOpen(true)}><span className="t-file-icon"><Paperclip size={19} /></span><span><strong>График параболы</strong><small>Рисунок к заданию · открыть</small></span><ChevronRight size={16} /></button> : null}
    </div>
    {attachmentOpen ? <Attachment onClose={() => setAttachmentOpen(false)} /> : null}
  </div>;
}

function ReviewForm({ review, result, draft, saveDraft, commit }) {
  const rubric = RUBRICS[review.assignment];
  const [scores, setScores] = useState(() => draft?.scores ?? rubric.map(() => ''));
  const [feedback, setFeedback] = useState(() => draft?.feedback ?? '');
  const [saved, setSaved] = useState(Boolean(draft));
  const [error, setError] = useState(null);
  const feedbackRef = useRef(null);
  const scoreRefs = useRef([]);
  const total = scores.reduce((sum, score) => sum + Number(score), 0);
  const max = rubric.reduce((sum, item) => sum + item.max, 0);
  const grade = gradeFrom(total);
  const firstInvalid = rubric.findIndex(({ max: points }, index) => !/^\d+$/.test(scores[index] ?? '') || Number(scores[index]) > points);
  const allScored = firstInvalid === -1;

  function record(kind) {
    if (kind === 'published' && !allScored) {
      setError({ target: 'scores', text: 'Выберите балл по каждому критерию, в том числе если это 0.' });
      scoreRefs.current[firstInvalid]?.focus();
      return;
    }
    if (!feedback.trim()) {
      setError({ target: 'feedback', text: kind === 'revision' ? 'Напишите, что нужно исправить.' : 'Добавьте комментарий к оценке.' });
      feedbackRef.current?.focus();
      return;
    }
    commit(review.id, { kind, ...(kind === 'published' ? { grade, scores } : {}), feedback: feedback.trim() });
    setError(null);
  }

  if (result) return <div className="t-mark-card">
    <div className="t-mark-lead"><div><h2>Проверка</h2><p>Результат сохранён</p></div><Check size={20} /></div>
    <Status kind={result.kind} />
    {result.grade ? <div className="t-grade-summary"><strong>{result.grade}</strong><div>Итоговая оценка<small>{result.scores.reduce((sum, score) => sum + Number(score), 0)} из {max} баллов</small></div></div> : null}
    <div className="t-read-feedback"><strong>Комментарий ученику</strong><p>{result.feedback}</p><small>{result.date} · сохранено в прототипе</small></div>
    {result.kind === 'revision' ? <Project>В этом примере работа ждёт новой отправки от ученика. Повторную отправку здесь не моделируем.</Project> : null}
    {result.kind === 'published' ? <details className="t-review-project"><summary>Баллы по критериям <CircleAlert size={14} /></summary><Project>Шкала баллов — сценарий прототипа. Оценка и комментарий — подтверждённые поля проверки.</Project><dl>{rubric.map(({ name, max: points }, index) => <div key={name}><dt>{name}</dt><dd>{result.scores[index]} / {points}</dd></div>)}</dl></details> : null}
  </div>;

  return <form className="t-mark-card" onSubmit={(event) => { event.preventDefault(); record('published'); }} noValidate>
    <div className="t-mark-lead"><div><h2>Проверка</h2><p>Критерии задания</p></div><div className="t-total" aria-live="polite"><strong>{total}</strong><span> / {max}</span></div></div>
    <div className="t-rubric">
      {rubric.map(({ name, hint, max: points }, index) => <div className="t-criterion" key={name}>
        <label htmlFor={`teacher-score-${index}`}><strong>{name}</strong><small>{hint}</small></label>
        <select ref={(node) => { scoreRefs.current[index] = node; }} id={`teacher-score-${index}`} className="t-number" value={scores[index]} aria-invalid={error?.target === 'scores' && scores[index] === '' || undefined} aria-describedby={error?.target === 'scores' ? 'teacher-review-error' : undefined} onChange={(event) => { setScores((old) => old.map((score, i) => i === index ? event.target.value : score)); setSaved(false); setError(null); }}>
          <option value="">—</option>{Array.from({ length: points + 1 }, (_, value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>)}
    </div>
    <p className="t-mark-scale"><span>Оценка по шкале</span><strong>{allScored ? grade : '—'}</strong></p>
    <label className="t-field t-feedback"><span>Комментарий ученику</span><textarea rows={3} ref={feedbackRef} value={feedback} data-testid="teacher-review-feedback" maxLength={1000} aria-invalid={error?.target === 'feedback' || undefined} aria-describedby={error?.target === 'feedback' ? 'teacher-review-error' : undefined} placeholder="Что получилось? Что стоит уточнить?" onChange={(event) => { setFeedback(event.target.value); setSaved(false); setError(null); }} /></label>
    {error ? <p role="alert" id="teacher-review-error" className="t-form-error" data-testid="teacher-review-error">{error.text}</p> : null}
    <div className="t-mark-actions">
      <Action type="submit" variant="primary" data-testid="teacher-publish-review"><Send size={16} />Опубликовать оценку</Action>
      <Action data-testid="teacher-request-revision" onClick={() => record('revision')}><RotateCcw size={16} />Вернуть на доработку</Action>
      <Action variant="quiet" data-testid="teacher-save-draft" onClick={() => { setSaved(saveDraft(review.id, { scores, feedback })); setError(null); }}><Save size={16} />Сохранить черновик</Action>
    </div>
    <p className="t-draft-status" aria-live="polite">{saved ? <><Check size={14} /> Черновик сохранён в этом браузере</> : 'Черновик можно сохранить без сети.'}</p>
    <details className="t-review-project"><summary>проект / контракт не подтверждён</summary><p>Критерии, локальный черновик и возврат на доработку — сценарии прототипа. Оценка и комментарий — подтверждённые поля проверки.</p><p>Шкала: 0–2 балла → 2, 3–4 → 3, 5 → 4, 6 → 5.</p></details>
  </form>;
}

export function Review({ review, results, drafts, saveDraft, commit }) {
  const [pane, setPane] = useState('answer');
  const tabsRef = useRef(null);
  const assignment = byAssignment(review.assignment);
  const stack = REVIEWS.filter((item) => item.assignment === review.assignment);
  const index = stack.findIndex((item) => item.id === review.id);
  const pending = pendingReviews(results).filter((item) => item.id !== review.id);
  const next = [...stack.slice(index + 1), ...stack.slice(0, index)].find((item) => PENDING(results, item)) ?? pending[0];
  const historyHref = route('history', review.id);
  function moveTab(event) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const offset = PANES.findIndex(([value]) => value === pane);
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (offset + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
    setPane(PANES[nextIndex][0]);
    tabsRef.current.querySelectorAll('button')[nextIndex].focus();
  }
  return <>
    <PageHeader title="Проверка работы" back={{ href: route('queue'), label: 'Очередь проверки' }} actions={<>
      <Action href={historyHref} data-testid="teacher-review-history"><HistoryIcon size={16} />История работы</Action>
      {next ? <Action variant="tint" href={route('review', next.id)} data-testid="teacher-next-review">Следующая работа <ArrowRight size={16} /></Action> : null}
    </>}><span>{assignment.title}</span><Status kind={results[review.id]?.kind} /></PageHeader>
    <div className="t-pane-tabs" role="tablist" aria-label="Панели проверки" ref={tabsRef} onKeyDown={moveTab}>
      {PANES.map(([value, label, Icon]) => <button key={value} type="button" role="tab" id={`teacher-tab-${value}`} aria-controls={`teacher-pane-${value}`} aria-selected={pane === value} tabIndex={pane === value ? 0 : -1} onClick={() => setPane(value)}><Icon size={17} /> {label}</button>)}
    </div>
    <div className="t-desk" data-pane={pane}>
      <aside className="t-stack" id="teacher-pane-stack" aria-label="Работы по заданию">
        <header><span>Работы по заданию</span><p>{index + 1} из {stack.length}</p></header>
        <div className="t-stack-list">{stack.map((item) => <a key={item.id} href={route('review', item.id)} aria-current={item.id === review.id ? 'page' : undefined}>
          <Avatar name={item.student} /><span><strong>{item.student}</strong><small>{results[item.id]?.kind === 'published' ? `Оценка ${results[item.id].grade}` : results[item.id]?.kind === 'revision' ? 'На доработке' : drafts[item.id] ? 'Есть черновик' : item.date}</small></span>{item.id === review.id ? <span className="t-stack-indicator" aria-hidden="true" /> : null}
        </a>)}</div>
        <a className="t-stack-link" href={route('queue')}>Вся очередь <ArrowRight size={15} /></a>
      </aside>
      <section id="teacher-pane-answer" className="t-answer" aria-label="Ответ ученика"><Answer review={review} /></section>
      <section id="teacher-pane-marking" className="t-mark" aria-label="Оценка и обратная связь"><ReviewForm review={review} result={results[review.id]} draft={drafts[review.id]} saveDraft={saveDraft} commit={commit} /></section>
    </div>
  </>;
}

const FIRST_VERSION = 'Нашла нули: 1 и 3. Вершина находится между ними, при x = 2. Пока не отметила ось симметрии на рисунке.';

export function ReviewHistory({ review, result }) {
  const hasOlder = review.id === 'r1';
  const latest = hasOlder ? 'v2' : 'v1';
  const [version, setVersion] = useState(latest);
  const assignment = byAssignment(review.assignment);
  const old = hasOlder && version === 'v1';
  return <>
    <PageHeader title="История работы" back={{ href: route('review', review.id), label: 'Назад к проверке' }}><span>{review.student}</span><span>{assignment.title}</span></PageHeader>
    <Project>История версий и лента комментариев — демонстрационный экран. В текущем контракте подтверждены ответ ученика и результат проверки, не их хронология.</Project>
    <div className="t-history-grid">
      <section className="t-ledger t-versions"><h2>Версии ответа</h2>
        <div className="t-version-list">{(hasOlder ? ['v2', 'v1'] : ['v1']).map((item) => <button key={item} type="button" aria-pressed={version === item} onClick={() => setVersion(item)}><FileText size={17} /><span><strong>Версия {item.slice(1)}</strong><small>{item === latest ? review.date : '18 ноя, 10:56'}</small></span>{item === latest ? <Badge tone="active">Текущая</Badge> : null}</button>)}</div>
        <article className="t-version-body" aria-live="polite"><h3>{old ? 'Первый ответ' : 'Отправленный ответ'}</h3>{old ? <p>{FIRST_VERSION}</p> : review.response.map(({ title, prose, math, tail }) => <div key={title}><strong>{title}</strong><p>{prose}</p>{math ? <p>{math}</p> : null}{tail ? <p>{tail}</p> : null}</div>)}{!old && review.attachment ? <small><Paperclip size={14} /> Добавлен рисунок «График параболы»</small> : null}</article>
      </section>
      <section className="t-ledger t-comments"><h2>Комментарии</h2>
        {result || hasOlder ? <div className="t-timeline">
          {result ? <article><span className="t-timeline-dot"><Check size={14} /></span><div><strong>{TEACHER}</strong><small>{result.date}</small><Status kind={result.kind} /><p>{result.feedback}</p></div></article> : null}
          {hasOlder ? <article><span className="t-timeline-dot"><MessageSquare size={14} /></span><div><strong>{review.student}</strong><small>18 ноя, 11:24 · Версия 2</small><p>Добавила ось симметрии и приложила рисунок. Промежутки описала словами.</p></div></article> : null}
        </div> : <Empty title="Комментариев пока нет">После проверки здесь появится комментарий к работе.</Empty>}
      </section>
    </div>
  </>;
}
