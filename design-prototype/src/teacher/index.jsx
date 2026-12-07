import React, { useState } from 'react';
import { CalendarDays, ClipboardCheck, LayoutGrid, NotebookPen } from 'lucide-react';
import { ASSIGNMENTS, INITIAL_ENTRIES, INITIAL_RESULTS, REVIEWS, ROSTER, TEACHER, byLesson, date, stamp } from './data.js';
import { AssignmentList, AttendanceForm, Home, Schedule } from './lessons.jsx';
import { Room } from '../classroom/Room.jsx';
import { Grades, Journal, Roster } from './records.jsx';
import { Queue, Review, ReviewHistory, pendingReviews } from './review.jsx';
import { Action, Avatar, Empty, PageHeader, SectionTabs, route } from './ui.jsx';
import './style.css';

const STORAGE_KEY = 'og-prototype:teacher:v1';
const BASE = { drafts: {}, results: INITIAL_RESULTS, entries: INITIAL_ENTRIES, extraAssignments: [] };
const MODULES = [
  { id: 'home', title: 'Рабочий день', icon: LayoutGrid, pages: ['home'] },
  { id: 'schedule', title: 'Расписание', icon: CalendarDays, pages: ['schedule', 'lesson'] },
  { id: 'queue', title: 'Проверка', icon: ClipboardCheck, pages: ['queue', 'review', 'history', 'assignments'] },
  { id: 'journal', title: 'Журнал', icon: NotebookPen, pages: ['journal', 'grades', 'roster'] },
];
const journalTabs = [{ text: 'Классный журнал', to: route('journal') }, { text: 'Оценки', to: route('grades') }, { text: 'Ученики и группы', to: route('roster') }];

function loadStore() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && typeof stored === 'object') return { ...BASE, ...stored };
  } catch { /* The demo can run without browser storage. */ }
  return BASE;
}

function TeacherNav({ page, pending }) {
  const active = MODULES.find((module) => module.pages.includes(page))?.id ?? 'home';
  const queueTabs = [{ text: 'Очередь проверки', to: route('queue'), current: ['review', 'history'].includes(page) }, { text: 'Задания', to: route('assignments') }];
  return <div className="t-navigation">
    <div className="t-nav-inner">
      <nav className="t-main-nav" aria-label="Разделы преподавателя">
        {MODULES.map(({ id, title, icon: Icon }) => <a key={id} href={route(id)} aria-current={active === id ? 'page' : undefined}><Icon size={18} /><span>{title}</span>{id === 'queue' && pending ? <b className="t-nav-count" aria-label={`${pending} на проверке`}>{pending}</b> : null}</a>)}
      </nav>
      <div className="t-teacher-id"><Avatar name="Мария Волкова" /><span><strong>{TEACHER}</strong><small>Алгебра и геометрия</small></span></div>
    </div>
    {active === 'queue' || active === 'journal' ? <div className="t-context-wrap"><SectionTabs label={active === 'queue' ? 'Проверка и задания' : 'Журнал и классы'} items={active === 'queue' ? queueTabs : journalTabs} page={page} /></div> : null}
  </div>;
}

export default function Teacher({ page = 'home', id, notify }) {
  const [store, setStore] = useState(loadStore);
  const { drafts, results, entries, extraAssignments } = store;
  const assignments = [...ASSIGNMENTS, ...extraAssignments];

  function persist(next, message, keepInMemory = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      if (keepInMemory) setStore(next);
      notify?.(keepInMemory ? 'Хранилище браузера недоступно. Изменения останутся до закрытия страницы.' : 'Браузер не смог сохранить черновик. Не закрывайте работу, чтобы не потерять текст.', 'error');
      return false;
    }
    setStore(next);
    notify?.(message, 'success');
    return true;
  }
  const saveDraft = (review, draft) => persist({ ...store, drafts: { ...drafts, [review]: draft } }, 'Черновик сохранён в этом браузере', false);
  function commit(review, result) {
    const nextDrafts = { ...drafts };
    delete nextDrafts[review];
    persist({ ...store, drafts: nextDrafts, results: { ...results, [review]: { ...result, date: stamp() } } }, result.kind === 'published' ? 'Оценка опубликована в прототипе' : 'Работа возвращена на доработку в прототипе');
  }
  const saveEntries = (lesson, values) => persist({ ...store, entries: { ...entries, [lesson]: values } }, 'Записи сохранены в журнале');
  function createAssignment(assignment) {
    persist({ ...store, extraAssignments: [...extraAssignments, { ...assignment, id: `own-${Date.now()}` }] }, 'Задание добавлено к уроку');
  }

  let view;
  switch (page) {
    case 'home': view = <Home results={results} />; break;
    case 'schedule': view = <Schedule />; break;
    case 'queue': view = <Queue results={results} drafts={drafts} />; break;
    case 'lesson': {
      const lesson = byLesson(id ?? 't1');
      if (lesson) view = <Room key={lesson.id} kind="teacher" lesson={lesson} date={date(lesson.date)} outline={lesson.id==='t1'?['Читаем координаты вершины','Сдвигаем параболу','Проверяем нули функции']:[`Обсуждаем тему: ${lesson.title}`,'Решаем пример','Подводим итоги']} materials={lesson.id==='t1'?[{title:'Парабола: вершина и ось',kind:'Объяснение',body:'В формуле y = (x − h)² + k точка (h; k) — вершина, а x = h — ось симметрии. Найдите h и k на графике.',frame:0},{title:'Перенос графика',kind:'Разбор примера',body:'Сравните y = x² и y = (x − 1)² − 2. Сдвиньте исходную параболу на одну клетку вправо и на две вниз.',frame:1}]:[]} people={ROSTER[lesson.group]} assignmentsCount={assignments.filter(item=>item.lesson===lesson.id).length} renderJournal={()=> <AttendanceForm lesson={lesson} savedEntries={entries[lesson.id]} onSave={saveEntries}/>} renderAssignments={()=> <AssignmentList lesson={lesson} assignments={assignments} onCreate={createAssignment}/>}/>;
      break;
    }
    case 'review':
    case 'history': {
      const review = REVIEWS.find((item) => item.id === (id ?? 'r1'));
      if (review) view = page === 'review'
        ? <Review key={review.id} review={review} results={results} drafts={drafts} saveDraft={saveDraft} commit={commit} />
        : <ReviewHistory key={review.id} review={review} result={results[review.id]} />;
      break;
    }
    case 'grades': view = <Grades entries={entries} results={results} />; break;
    case 'assignments': view = <AssignmentList assignments={assignments} onCreate={createAssignment} />; break;
    case 'roster': view = <Roster />; break;
    case 'journal': view = <Journal entries={entries} onSave={saveEntries} />; break;
    default: break;
  }

  return <div className="t-shell">
    {page!=='lesson'&&<TeacherNav page={page} pending={pendingReviews(results).length} />}
    <div className={page==='lesson'?'t-classroom':`t-content${page === 'review' ? ' t-content-desk' : ''}`}>
      {view ?? <><PageHeader title="Раздел недоступен" /><Empty title="Запись не найдена">Здесь доступны только ваши уроки, задания и классы.</Empty><Action href={route('home')}>На рабочий день</Action></>}
    </div>
  </div>;
}
