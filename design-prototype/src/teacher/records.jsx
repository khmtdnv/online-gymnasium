import React, { useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, ClipboardList, Users } from 'lucide-react';
import { ASSIGNMENTS, CLASSES, LESSONS, REVIEWS, ROSTER, TODAY, addDays, byLesson, date, gradeFrom } from './data.js';
import { Action, Avatar, Badge, Empty, LessonStatus, PageHeader, Project, route } from './ui.jsx';
import { AttendanceForm } from './lessons.jsx';

function ClassFilter({ group, setGroup, label }) {
  return <label className="t-inline-field">Класс <select aria-label={label} value={group} onChange={(event) => setGroup(event.target.value)}>{CLASSES.map((item) => <option key={item}>{item}</option>)}</select></label>;
}

export function Journal({ entries, onSave }) {
  const [day, setDay] = useState(TODAY);
  const [group, setGroup] = useState(CLASSES[0]);
  const [selectedId, setSelectedId] = useState('t1');
  const lessons = LESSONS.filter((lesson) => lesson.date === day && lesson.group === group);
  const selected = lessons.find((lesson) => lesson.id === selectedId) ?? lessons[0];
  return <>
    <PageHeader title="Классный журнал">Посещаемость и оценки по урокам ваших классов.</PageHeader>
    <section className="t-ledger t-journal">
      <div className="t-control-bar"><ClassFilter group={group} setGroup={setGroup} label="Класс журнала" /><div className="t-schedule-controls">
        <Action className="t-icon" aria-label="Предыдущий день" onClick={() => setDay(addDays(day, -1))}><ChevronLeft size={18} /></Action>
        <input aria-label="Дата журнала" type="date" value={day} onChange={(event) => { if (event.target.value) setDay(event.target.value); }} />
        <Action className="t-icon" aria-label="Следующий день" onClick={() => setDay(addDays(day, 1))}><ChevronRight size={18} /></Action>
      </div></div>
      {selected ? <>
        <div className="t-journal-period"><label className="t-inline-field">Урок <select aria-label="Урок в журнале" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>{lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.start} · {lesson.title}</option>)}</select></label><LessonStatus state={selected.state} /></div>
        <AttendanceForm key={selected.id} lesson={selected} savedEntries={entries[selected.id]} onSave={onSave} />
      </> : <Empty title={`Нет уроков ${date(day)}`}>Для этого класса на выбранную дату нет записей. Смените дату или класс.</Empty>}
    </section>
  </>;
}

export function Grades({ entries, results }) {
  const [group, setGroup] = useState(CLASSES[0]);
  const [kind, setKind] = useState('all');
  const lessonGrades = LESSONS.filter((lesson) => lesson.group === group).flatMap((lesson) => Object.entries(entries[lesson.id] ?? {}).filter(([, entry]) => entry.grade).map(([student, entry]) => ({ source: 'class', href: route('lesson', lesson.id), lesson, student, grade: entry.grade, label: lesson.title, key: `${lesson.id}-${student}` })));
  const homeworkGrades = REVIEWS.flatMap((review) => {
    const result = results[review.id];
    const assignment = ASSIGNMENTS.find((item) => item.id === review.assignment);
    const lesson = byLesson(assignment.lesson);
    return result?.kind === 'published' && lesson.group === group ? [{ source: 'homework', href: route('review', review.id), lesson, student: review.student, grade: result.grade ?? gradeFrom(result.scores.reduce((sum, score) => sum + Number(score), 0)), label: assignment.title, key: review.id }] : [];
  });
  const rows = [...lessonGrades, ...homeworkGrades].filter((row) => kind === 'all' || row.source === kind).sort((a, b) => b.lesson.date.localeCompare(a.lesson.date));
  return <>
    <PageHeader title="Оценки" actions={<Action href={route('journal')}><ClipboardList size={17} />В журнал</Action>}>Оценки за уроки и проверенные домашние работы.</PageHeader>
    <Project>Сводка объединяет записи уроков и результаты проверки. Отдельный контракт на такую выгрузку не подтверждён.</Project>
    <section className="t-ledger">
      <div className="t-control-bar"><ClassFilter group={group} setGroup={setGroup} label="Класс оценок" /><label className="t-inline-field">Тип работы <select value={kind} aria-label="Тип работы" onChange={(event) => setKind(event.target.value)}><option value="all">Все оценки</option><option value="class">На уроке</option><option value="homework">Домашняя работа</option></select></label></div>
      {rows.length ? <div className="v11-scroll" role="region" aria-label="Таблица оценок" tabIndex={0}><table className="t-table t-grades-table"><thead><tr><th scope="col">Ученик</th><th scope="col">Работа</th><th scope="col">Оценка</th></tr></thead><tbody>{rows.map((row) => <tr key={row.key}><th scope="row">{row.student}</th><td><a href={row.href}>{row.label}</a><small>{row.source === 'homework' ? 'Домашняя работа' : date(row.lesson.date)}</small></td><td><span className="t-mark-number">{row.grade}</span></td></tr>)}</tbody></table></div> : <Empty title="Нет оценок по этому фильтру">Измените класс или тип работы.</Empty>}
    </section>
  </>;
}

export function Roster() {
  const [group, setGroup] = useState(CLASSES[0]);
  const [query, setQuery] = useState('');
  const pupils = ROSTER[group];
  const rows = pupils.filter((name) => name.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  return <>
    <PageHeader title="Ученики и группы">Состав классов, в которых вы преподаёте.</PageHeader>
    <Project>Сводный список групп и учеников показан по демонстрационным данным. Менять состав класса и открывать личные данные здесь нельзя.</Project>
    <section className="t-ledger t-roster">
      <div className="t-control-bar"><div className="t-filters" aria-label="Мои классы">{CLASSES.map((item) => <button key={item} type="button" aria-pressed={group === item} onClick={() => { setGroup(item); setQuery(''); }}><Users size={16} /> {item} класс</button>)}</div><label className="t-inline-field"><span className="t-visually-hidden">Найти ученика</span><input type="search" value={query} aria-label="Найти ученика" placeholder="Найти ученика" onChange={(event) => setQuery(event.target.value)} /></label></div>
      <header className="t-section-head"><div><h2>{group} класс</h2><p>{pupils.length} {pupils.length <= 4 ? 'ученика' : 'учеников'}</p></div><Badge tone="active">Мой класс</Badge></header>
      {rows.length ? <ul className="t-roster-list">{rows.map((name) => <li key={name}><span className="t-person"><Avatar name={name} /><strong>{name}</strong></span></li>)}</ul> : <Empty title="Ученик не найден">Проверьте имя или попробуйте другой класс.</Empty>}
      <div className="t-ledger-foot"><Action href={route('schedule')} variant="quiet"><BookOpen size={16} />Моё расписание <ArrowRight size={16} /></Action></div>
    </section>
  </>;
}
