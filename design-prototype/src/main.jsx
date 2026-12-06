import React, {lazy, Suspense, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Bell, ChevronDown, FlaskConical, Search} from 'lucide-react';
import '@fontsource-variable/manrope';
import '@fontsource/source-serif-4/cyrillic-500.css';
import '@fontsource/source-serif-4/latin-500.css';
import './base.css';
import {Dialog} from './shared.jsx';
import Student from './student/index.jsx';

const roles = {
  student: {label:'Ученик', initials:'АВ', View:Student, pages:'home schedule diary homework task lesson materials notifications profile'},
  parent: {label:'Родитель', initials:'ЕВ', View:lazy(() => import('./parent/index.jsx')), pages:'home diary progress billing notifications'},
  teacher: {label:'Преподаватель', initials:'МП', View:lazy(() => import('./teacher/index.jsx')), pages:'home schedule lesson queue review history grades assignments roster journal'},
  admin: {label:'Администратор', initials:'ЛС', View:lazy(() => import('./admin/index.jsx')), pages:'home users students classes schedule payments analytics entities system'},
};
const searchIndex = [
  ['Расписание и переносы','schedule'], ['Дневник и оценки','diary'], ['Домашние задания','homework'], ['Квадратичная функция','lesson/l1'], ['Учебные материалы','materials'], ['Уведомления','notifications'], ['Профиль','profile'],
];

function route() {
  const [role='student', page='home', id] = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!Object.hasOwn(roles, role)) return {role:'student', page:'404'};
  return {role, page:roles[role].pages.split(' ').includes(page) ? page : '404', id};
}
function App() {
  const [{role,page,id}, setRoute] = useState(route);
  const [toast,setToast] = useState(null);
  const [search,setSearch] = useState(null);
  const meta = roles[role];
  useEffect(() => {
    const onHash = () => {setRoute(route());setSearch(null);setToast(null);window.scrollTo(0,0)};
    addEventListener('hashchange',onHash);
    return () => removeEventListener('hashchange',onHash);
  },[]);
  useEffect(() => {
    document.title = `Онлайн гимназия — ${meta.label} · прототип`;
  },[meta.label]);
  useEffect(() => {
    if (!toast) return;
    const timer=setTimeout(() => setToast(null),4200);
    return () => clearTimeout(timer);
  },[toast]);
  const feedback = (message,type='success') => setToast({message,type});
  const matches = searchIndex.filter(([label]) => label.toLocaleLowerCase('ru').includes((search ?? '').trim().toLocaleLowerCase('ru')));
  return <div className={`prototype proto-${role} proto-${page === 'home' ? 'home' : 'inner'}`}>
    <a className="skip-link" href="#workspace" onClick={event => {event.preventDefault();document.getElementById('workspace')?.focus();}}>К содержанию</a>
    <header className="brandbar">
      <a href={`#/${role}/home`} className="brand-link" aria-label="Онлайн гимназия — главная"><img width="43" height="42" src="./art/book.svg" alt=""/><span>Онлайн гимназия</span></a>
      <div className="brand-controls">
        <span className="demo-chip" title="Только демонстрационные данные"><FlaskConical size={13}/><span>Прототип V1</span></span>
        <label className="role-switch"><span className="sr-only">Роль в прототипе</span><select data-testid="role-switch" value={role} onChange={event => {location.hash=`/${event.target.value}/home`}}>{Object.entries(roles).map(([key,{label}]) => <option value={key} key={key}>{label}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></label>
        {role === 'student' && <><button className="ui-icon h-action" type="button" aria-label="Поиск по разделам" onClick={() => setSearch('')}><Search size={20}/></button><a className="ui-icon h-action" href="#/student/notifications" aria-label="Уведомления"><Bell size={20}/></a><a href="#/student/profile" className="header-avatar" aria-label="Профиль ученика">{meta.initials}</a></>}
      </div>
    </header>
    <main id="workspace" tabIndex={-1} className={`role-${role}`}>
      {page === '404' ? <section className="global-not-found"><h1>Экран не найден</h1><p>Этот адрес не относится к разделам выбранной роли.</p><a className="ui-btn primary" href={`#/${role}/home`}>На главную</a></section> : <Suspense fallback={<p className="global-loading" role="status">Открываем кабинет…</p>}><meta.View key={role} page={page} id={id} notify={feedback}/></Suspense>}
    </main>
    <div className="toast-rail" aria-live="polite" aria-atomic="true">{toast && <div className={`global-toast ${toast.type === 'error' ? 'error' : ''}`}>{toast.message}</div>}</div>
    {search !== null && <Dialog title="Поиск по разделам" onClose={() => setSearch(null)}><label className="ui-field">Что ищете?<input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Например, дневник"/></label><ul className="app-search-results">{matches.map(([label,href]) => <li key={href}><a href={`#/student/${href}`} onClick={() => setSearch(null)}>{label}</a></li>)}</ul>{!matches.length && <p className="ui-empty">Ничего не найдено. Попробуйте другое слово.</p>}</Dialog>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
