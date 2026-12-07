import React, { useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Eye, GraduationCap, ListChecks, Plus, Users } from 'lucide-react';
import { CLASSES, LESSONS, ROSTER, TODAY, addDays, attendanceLabel, byAssignment, byLesson, countWorks, date, weekday } from './data.js';
import { Action, Avatar, Badge, Empty, LessonStatus, LinkRow, Modal, PageHeader, Project, route } from './ui.jsx';
import { pendingReviews } from './review.jsx';

const todayLessons = LESSONS.filter((lesson) => lesson.date === TODAY);
const dateDay = (key) => key.slice(-2).replace(/^0/, '');
const weekStart = (key) => addDays(key, -(new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7);
const GradeOptions = <><option value="">—</option>{['5', '4', '3', '2'].map((value) => <option key={value}>{value}</option>)}</>;

function LessonRows({ lessons }) {
  return <div className="t-day-list">{lessons.map((lesson) => <LinkRow key={lesson.id} href={route('lesson', lesson.id)} className={lesson.state === 'cancelled' ? 'is-cancelled' : ''}>
    <span className="t-time"><b>{lesson.start}</b><small>до {lesson.end}</small></span>
    <span className="t-day-topic"><strong>{lesson.title}</strong><small>{lesson.subject} <span aria-hidden="true">·</span> {lesson.group} класс</small></span>
    <LessonStatus state={lesson.state} />
  </LinkRow>)}</div>;
}

export function Home({ results }) {
  const pending = pendingReviews(results);
  return <>
    <div className="t-home-strip"><div><p><CalendarDays size={16} /> Среда, 18 ноября</p><h1>Рабочий день</h1><p className="t-home-welcome">Мария Андреевна, начните с уроков и работ, которые ждут проверки.</p></div><div className="t-home-date" aria-hidden="true"><strong>18</strong><span>ноября</span></div></div>
    <div className="t-home-layout">
      <section className="t-ledger t-home-agenda"><header className="t-section-head"><div><h2>Уроки на сегодня</h2><p>Время по Москве</p></div><CalendarDays size={22} /></header>
        <LessonRows lessons={todayLessons} /><div className="t-ledger-foot"><Action href={route('schedule')} variant="quiet">Открыть расписание <ArrowRight size={16} /></Action></div>
      </section>
      <aside className="t-home-inlet"><section className="t-ledger t-home-reviews"><div className="t-section-head"><div><h2>На проверке</h2><p>{pending.length ? countWorks(pending.length) : 'Все работы проверены'}</p></div><ListChecks size={23} /></div>
        {pending.length ? <div className="t-home-review-list">{pending.slice(0, 3).map((review) => <LinkRow key={review.id} href={route('review', review.id)}><Avatar name={review.student} /><span><strong>{review.student}</strong><small>{byAssignment(review.assignment).title}</small></span></LinkRow>)}</div> : null}
        <div className="t-ledger-foot"><Action href={route('queue')} variant="tint">К очереди проверки <ArrowRight size={16} /></Action></div>
      </section><div className="t-home-journal"><GraduationCap size={21} /><div><strong>Посещаемость и оценки</strong><a href={route('journal')}>Открыть классный журнал <ArrowRight size={15} /></a></div></div></aside>
    </div>
  </>;
}

export function Schedule() {
  const [selected, setSelected] = useState(TODAY);
  const start = weekStart(selected);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const lessons = LESSONS.filter((lesson) => lesson.date === selected);
  return <>
    <PageHeader title="Моё расписание" actions={<Action onClick={() => setSelected(TODAY)}><CalendarDays size={17} />Сегодня</Action>}>Только ваши уроки. Время по Москве.</PageHeader>
    <section className="t-ledger t-schedule">
      <div className="t-control-bar t-week-controls"><h2>{date(start)} — {date(days[6])}</h2><div className="t-schedule-controls">
        <Action className="t-icon" aria-label="Предыдущая неделя" onClick={() => setSelected(addDays(selected, -7))}><ChevronLeft size={18} /></Action>
        <label className="t-inline-field"><span className="t-visually-hidden">Дата расписания</span><input aria-label="Дата расписания" type="date" value={selected} onChange={(event) => { if (event.target.value) setSelected(event.target.value); }} /></label>
        <Action className="t-icon" aria-label="Следующая неделя" onClick={() => setSelected(addDays(selected, 7))}><ChevronRight size={18} /></Action>
      </div></div>
      <div className="t-week-days" aria-label="Дни недели">{days.map((key) => {
        const events = LESSONS.filter((lesson) => lesson.date === key);
        return <button key={key} type="button" aria-pressed={key === selected} aria-label={`${date(key)}${key === TODAY ? ', сегодня' : ''}`} onClick={() => setSelected(key)}><span>{weekday(key)}</span><strong>{dateDay(key)}</strong><span className="t-day-events" aria-hidden="true">{events.map((event) => <i key={event.id} className={event.state === 'cancelled' ? 'is-cancelled' : ''} />)}</span></button>;
      })}</div>
      <div className="t-selected-day"><h2>{date(selected)}</h2>{selected === TODAY ? <Badge tone="active">Сегодня</Badge> : null}</div>
      {lessons.length ? <LessonRows lessons={lessons} /> : <Empty title="На этот день уроков нет">Выберите другой день в расписании.</Empty>}
    </section>
  </>;
}

export function AttendanceForm({ lesson, savedEntries, onSave }) {
  const [entries, setEntries] = useState(savedEntries ?? {});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const pupils = ROSTER[lesson.group];
  if (lesson.state === 'cancelled') return <Empty title="Записи недоступны">Урок отменён. Отметить посещаемость или поставить оценку нельзя.</Empty>;
  if (!pupils?.length) return <Empty title="Нет списка учеников">Без состава класса сохранить записи нельзя.</Empty>;
  const update = (name, field, value) => {
    setEntries((old) => {
      const row = { ...old[name], [field]: value };
      if (row.attendance === 'absent') row.grade = '';
      const next = { ...old };
      if (row.attendance || row.grade) next[name] = row;
      else delete next[name];
      return next;
    });
    setSaved(false);
    setError('');
  };
  function record(event) {
    event.preventDefault();
    if (!Object.keys(entries).length && !Object.keys(savedEntries ?? {}).length) {
      setError('Отметьте посещаемость или поставьте оценку хотя бы одному ученику.');
      return;
    }
    const graded = pupils.find((name) => entries[name]?.grade && !entries[name]?.attendance);
    if (graded) {
      setError(`Сначала отметьте посещаемость: ${graded}.`);
      return;
    }
    setSaved(onSave(lesson.id, entries));
  }
  return <form className="t-entry-form" onSubmit={record}>
    <div className="t-entry-title"><h2>Посещаемость и оценки</h2><p>Обновите записи для учеников этого урока.</p></div>
    <div className="v11-scroll" role="region" aria-label="Таблица посещаемости" tabIndex={0}><table className="t-table t-entry-table"><thead><tr><th scope="col">Ученик</th><th scope="col">Посещаемость</th><th scope="col">Оценка</th></tr></thead><tbody>
      {pupils.map((name, index) => <tr key={name}><th scope="row"><span className="t-person"><Avatar name={name} /><span>{name}</span></span></th><td><select aria-label={`Посещаемость: ${name}`} value={entries[name]?.attendance || ''} data-testid={`teacher-attendance-${index}`} onChange={(event) => update(name, 'attendance', event.target.value)}><option value="">Не отмечено</option>{['present', 'absent', 'late'].map((key) => <option value={key} key={key}>{attendanceLabel(key)}</option>)}</select></td><td><select aria-label={`Оценка: ${name}`} data-testid={`teacher-lesson-grade-${index}`} value={entries[name]?.grade || ''} disabled={entries[name]?.attendance === 'absent'} onChange={(event) => update(name, 'grade', event.target.value)}>{GradeOptions}</select></td></tr>)}
    </tbody></table></div>
    <footer className="t-ledger-foot"><Action type="submit" variant="primary" data-testid="teacher-save-entries"><Check size={17} />Сохранить записи</Action>{error ? <p role="alert" className="t-form-error">{error}</p> : saved ? <p role="status" className="t-saved">Записи сохранены</p> : null}</footer>
  </form>;
}

const DEMO_PEN_POINTS = 'M 53 73 Q 130 260 219 67 M 132 48 V 189 M 39 134 H 240';
function PenView({ lesson }) {
  const available = lesson.id === 't1';
  return <section className="t-pen"><h2>Поле Pen</h2><p><Eye size={16} /> Только просмотр</p>
    {available ? <><div className="t-pen-sheet"><span>Софья Морозова · лист к уроку</span><svg viewBox="0 0 280 204" role="img" aria-label="Эскиз параболы"><path d={DEMO_PEN_POINTS} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg></div><small>Локальный снимок. Подключение к полю ученика не выполняется.</small></> : <Empty title="Нет снимка поля">В прототипе поле доступно на уроке «Квадратичная функция».</Empty>}
  </section>;
}

function AssignmentForm({ choices, preset, onCreate, onClose }) {
  const [lesson, setLesson] = useState(preset || choices[0]?.id || '');
  const [name, setName] = useState('');
  const [due, setDue] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const minDate = byLesson(lesson)?.date;
  function submit(event) {
    event.preventDefault();
    if (!lesson || !name.trim() || !description.trim() || !due || due < minDate) {
      setError('Укажите урок, название, условие и срок не раньше даты урока.');
      return;
    }
    onCreate({ lesson, title: name.trim(), description: description.trim(), due });
    onClose();
  }
  return <Modal title="Создать задание" onClose={onClose}>
    <form className="t-assignment-form" onSubmit={submit} noValidate>
      <label className="t-field">Урок<select value={lesson} onChange={(event) => setLesson(event.target.value)}>{choices.map((item) => <option key={item.id} value={item.id}>{item.group} · {item.title}</option>)}</select></label>
      <label className="t-field">Название<input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} /></label>
      <label className="t-field">Условие<textarea value={description} rows={4} maxLength={1800} onChange={(event) => setDescription(event.target.value)} /></label>
      <label className="t-field">Срок сдачи<input type="date" value={due} min={minDate} onChange={(event) => setDue(event.target.value)} /></label>
      {error ? <p role="alert" className="t-form-error">{error}</p> : null}
      <div className="t-modal-actions"><Action onClick={onClose}>Отмена</Action><Action type="submit" variant="primary">Сохранить задание</Action></div>
    </form>
  </Modal>;
}

export function AssignmentList({ assignments, onCreate, lesson }) {
  const [dialog, setDialog] = useState(null);
  const [group, setGroup] = useState('all');
  const eligible = LESSONS.filter((item) => item.state !== 'cancelled' && (!lesson || item.id === lesson.id));
  const shown = assignments.filter((item) => lesson ? item.lesson === lesson.id : group === 'all' || byLesson(item.lesson).group === group);
  const create = eligible.length ? <Action variant="primary" onClick={() => setDialog({ kind: 'new' })}><Plus size={17} />Создать задание</Action> : null;
  return <>
    {lesson ? <div className="t-section-head"><div><h2>Домашние задания</h2><p>Задания к этому уроку.</p></div>{create}</div> : <PageHeader title="Задания" actions={create}>Создавайте домашние задания для своих уроков.</PageHeader>}
    {!lesson ? <Project>Список по всем урокам — проект. Создание задания привязано к уроку; редактирование уже выданного задания здесь не предусмотрено.</Project> : null}
    <section className={lesson ? 't-lesson-tasks' : 't-ledger t-lesson-tasks'} aria-label="Список заданий">
      {!lesson ? <div className="t-control-bar"><label className="t-inline-field">Класс <select aria-label="Класс заданий" value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">Все мои классы</option>{CLASSES.map((item) => <option key={item}>{item}</option>)}</select></label></div> : null}
      {lesson?.state === 'cancelled' ? <Empty title="Урок отменён">Новое задание к отменённому уроку создать нельзя.</Empty> : shown.length ? shown.map((item) => <button className="t-assignment-row" key={item.id} type="button" onClick={() => setDialog({ kind: 'view', item })}><span className="t-file-icon"><BookOpen size={19} /></span><span><strong>{item.title}</strong><small>{byLesson(item.lesson).group} класс · {byLesson(item.lesson).subject}</small></span><span className="t-due"><Clock3 size={15} />До {date(item.due)}</span><ChevronRight size={17} /></button>) : <Empty title="Заданий ещё нет">Создайте задание к своему уроку.</Empty>}
    </section>
    {dialog?.kind === 'new' ? <AssignmentForm choices={eligible} preset={lesson?.id} onCreate={onCreate} onClose={() => setDialog(null)} /> : null}
    {dialog?.kind === 'view' ? <Modal title={dialog.item.title} onClose={() => setDialog(null)}><p className="t-muted">{byLesson(dialog.item.lesson).group} класс · срок до {date(dialog.item.due)}</p><p className="t-assignment-description">{dialog.item.description}</p><Project>Задание можно открыть и прочитать. Редактирование уже выданного задания не подтверждено.</Project><Action href={route('lesson', dialog.item.lesson)} onClick={() => setDialog(null)}>Открыть урок <ArrowRight size={15} /></Action></Modal> : null}
  </>;
}

export function Lesson({ lesson, entries, saveEntries, assignments, createAssignment }) {
  const [view, setView] = useState('overview');
  return <>
    <PageHeader title={lesson.title} back={{ href: route('schedule'), label: 'Моё расписание' }}><span>{lesson.group} класс</span><span>{lesson.subject}</span><span>{date(lesson.date)}, {lesson.start}–{lesson.end}</span><LessonStatus state={lesson.state} /></PageHeader>
    <section className="t-ledger t-lesson-view">
      <div className="t-control-bar"><div className="t-filters" aria-label="Раздел урока">{[['overview','Об уроке'],['entries','Посещаемость и оценки'],['tasks','Домашние задания'],['pen','Поле Pen']].map(([value, name]) => <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>{name}</button>)}</div></div>
      {view === 'overview' ? <div className="t-lesson-overview"><div><h2>Тема урока</h2><p>{lesson.id === 't1' ? 'Выделяем полный квадрат, строим параболу и читаем по графику свойства функции.' : `${lesson.subject}: ${lesson.title.toLocaleLowerCase('ru-RU')}.`}</p></div><div className="t-lesson-meta"><span><Users size={18} />{lesson.group} класс</span><span><Clock3 size={18} />{lesson.start}–{lesson.end} МСК</span></div>{lesson.state !== 'cancelled' ? <Action variant="primary" onClick={() => setView('entries')}><ListChecks size={17} />Отметить посещаемость</Action> : <Empty title="Урок отменён">Записи и создание заданий недоступны.</Empty>}</div> : null}
      {view === 'entries' ? <AttendanceForm lesson={lesson} savedEntries={entries[lesson.id]} onSave={saveEntries} /> : null}
      {view === 'tasks' ? <AssignmentList lesson={lesson} assignments={assignments} onCreate={createAssignment} /> : null}
      {view === 'pen' ? <PenView lesson={lesson} /> : null}
    </section>
  </>;
}
