import React,{useRef,useState} from 'react';
import {ArrowRight,Bell,BookOpen,CalendarDays,ChevronLeft,ChevronRight,CodeXml,Radical,Sparkles} from 'lucide-react';
import {Dialog} from '../shared.jsx';
import {SubjectArt,Summit} from './Art.jsx';
import {addDays,dayLabel,iso,lessons,notices,refDay,tasks} from './data.js';

const href=target=>`#/student/${target}`;
const initialGoals=['Закончить ДЗ сегодня','Подготовиться к контрольной','Прочитать 2 главы книги'];
const taskGlyph={math:Radical,letters:BookOpen,code:CodeXml};
const eventDays=['2026-12-10','2026-12-11','2026-12-16'];
function Pillar({title,to,aside,children}) {
  return <section className="st-glass"><header className="st-pillar-head"><h2>{title}</h2><a href={href(to)} aria-label={`Открыть: ${title}`} onClick={aside?.action}>{aside?.label&&<span className="ui-badge">{aside.label}</span>}<ArrowRight size={16}/></a></header>{children}</section>;
}
function CalendarMini({onPick}) {
  const [offset,setOffset]=useState(0);
  const [picked,setPicked]=useState(refDay);
  const month=new Date(Date.UTC(2026,11+offset,1,12));
  const start=(month.getUTCDay()+6)%7;
  const count=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
  return <section className="st-glass st-minical"><header className="st-pillar-head"><h2>{dayLabel(month,{month:'long'})}</h2><div className="st-cal-arrows"><button className="ui-icon" aria-label="Предыдущий месяц" onClick={()=>setOffset(offset-1)}><ChevronLeft size={17}/></button><button className="ui-icon" aria-label="Следующий месяц" onClick={()=>setOffset(offset+1)}><ChevronRight size={17}/></button></div></header><div className="st-minical-grid">{['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=><span className="st-minical-weekday" key={d}>{d}</span>)}{Array.from({length:start},(_,i)=><span key={`blank${i}`}/>)}{Array.from({length:count},(_,i)=>{const date=addDays(month,i);return <button key={i} type="button" className={`st-date ${iso(picked)===iso(date)?'picked':''} ${eventDays.includes(iso(date))?'marked':''}`} aria-pressed={iso(picked)===iso(date)} aria-label={dayLabel(date)} onClick={()=>setPicked(date)}>{i+1}</button>})}</div><a className="st-minical-link" href={href('schedule')} onClick={()=>onPick(picked)}>{dayLabel(picked)} в расписании <ChevronRight size={14}/></a></section>;
}
export default function Home({goals,setGoals,submissions,read,onPick,setDiaryMode}) {
  const strip=useRef(null);
  const [goalsOpen,setGoalsOpen]=useState(false);
  const [newGoal,setNewGoal]=useState('');
  const goalsPercent=goals.length ? Math.round(goals.filter(item=>item.done).length/goals.length*100):0;
  const openTasks=tasks.filter(item=>item.status==='open'&&!submissions[item.id]?.length);
  const unread=notices.filter(item=>!read.includes(item.id));
  const sent=28+(3-openTasks.length);
  const toggleGoal=i=>setGoals(items=>items.map((item,k)=>k===i?{...item,done:!item.done}:item));
  function goalList(items){return items.map((item,i)=><label className="st-goal" key={i}><input type="checkbox" checked={item.done} onChange={()=>toggleGoal(i)}/><span>{item.title}</span></label>);}
  const scrollStrip=direction=>strip.current?.scrollBy({left:direction*260,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  return <div className="st-home">
    <div className="st-room" aria-hidden="true"><img src="./art/study-window.webp" alt=""/></div>
    <section className="st-opening" aria-label="Начало учебного дня"><div className="st-hello"><span className="st-class-pill">Ученик · 9А класс</span><h1>Доброе утро,<br/>Алексей <span className="st-wave-hi">👋</span></h1><p>Новый учебный день. Давай продолжим<br className="st-desktop-only"/> движение к своим целям.</p></div><div className="st-goals"><div className="st-goal-ring" style={{'--value':`${goalsPercent}%`}} aria-label={`Выполнено ${goalsPercent}% целей`}><b>{goalsPercent}%</b></div><div className="st-goals-info"><button className="st-plain st-goals-title" onClick={()=>setGoalsOpen(true)}>Мои цели <ChevronRight size={17}/></button>{goalList(goals.slice(0,3))}</div></div></section>
    <section className="st-today" aria-labelledby="st-today-heading"><div className="st-today-label"><h2 id="st-today-heading">Сегодня</h2><p>{dayLabel(refDay,{weekday:'short',day:'numeric',month:'long'})}</p></div><div className="st-ribbon" ref={strip} tabIndex="0" aria-label="Уроки сегодня">{lessons.filter(item=>item.day===3).map((item,i)=><a href={href(`lesson/${item.id}`)} className={`st-ribbon-card ${i===0?'now':''}`} key={item.id}>{i===0&&<span className="st-now">Сейчас</span>}<time>{item.time} – {item.end}</time><b>{item.subject}</b><SubjectArt className="st-subject-art" kind={item.art}/></a>)}</div><div className="st-ribbon-buttons"><button className="ui-icon" onClick={()=>scrollStrip(-1)} aria-label="Предыдущие уроки"><ChevronLeft size={20}/></button><button className="ui-icon" onClick={()=>scrollStrip(1)} aria-label="Следующие уроки"><ChevronRight size={20}/></button></div></section>
    <svg className="st-horizon" viewBox="0 0 1440 91" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="home-wave"><stop stopColor="#b1acff" stopOpacity=".6"/><stop offset=".52" stopColor="#e5cfff" stopOpacity=".21"/><stop offset="1" stopColor="#a98bf1" stopOpacity=".55"/></linearGradient></defs><path d="M0 32C190 -21 291 93 440 65 652 24 741 4 931 32c230 34 314 39 509-20v79H0Z" fill="url(#home-wave)"/><path d="M0 33C190 -21 291 93 440 65 652 24 741 4 931 32c230 34 314 39 509-20" fill="none" stroke="#b79ce3" strokeOpacity=".6"/><g fill="#f0fbff" stroke="#a58cec"><circle cx="110" cy="19" r="3"/><circle cx="320" cy="60" r="3"/><circle cx="685" cy="26" r="3"/><circle cx="870" cy="25" r="3"/><circle cx="1220" cy="55" r="3"/></g></svg>
    <div className="st-daily-grid">
      <Pillar title="Домашние задания" to="homework" aside={{label:`${openTasks.length} активных`}}><div className="st-home-task-list">{openTasks.length ? openTasks.map(item=>{const Glyph=taskGlyph[item.art];return <a href={href(`task/${item.id}`)} key={item.id}><span className="st-tile-icon"><Glyph size={22}/></span><span className="st-row-text"><b>{item.subject}</b><small>{item.short}</small></span><span className={`ui-badge ${item.id==='h1'?'st-due-now':''}`}>{item.label}</span></a>}) : <p className="ui-empty">На сегодня всё отправлено.</p>}</div></Pillar>
      <Pillar title="Мой прогресс" to="diary" aside={{action:()=>setDiaryMode('progress')}}><div className="st-summit-line"><Summit/><div><p>Средний балл</p><strong>4,6</strong><small>↑ +0,3 к прошлой четверти</small></div></div><div className="st-progress-label"><span>Выполнено заданий</span><b>{sent} из 36</b></div><progress className="st-progress" aria-label="Выполнено заданий" value={sent} max="36"/></Pillar>
      <Pillar title="Важное" to="notifications" aside={{label:`${unread.length}`}}><div className="st-home-important">{[notices[1],notices[0]].map(item=><a href={href(item.href)} key={item.id}><span className="st-tile-icon"><CalendarDays size={20}/></span><span className="st-row-text"><b>{item.title}</b><small>{item.id==='n2'?'16 декабря, ср':'Сегодня, 10:30'}</small></span><ChevronRight size={14}/></a>)}</div></Pillar>
      <CalendarMini onPick={onPick}/>
    </div>
    <button className="st-fab" type="button" aria-label="Открыть цели" onClick={()=>setGoalsOpen(true)}><Sparkles size={29}/></button>
    {goalsOpen&&<Dialog title="Мои учебные цели" onClose={()=>setGoalsOpen(false)}><p>Личный список в этом браузере. Он не меняет статусы домашних заданий.</p><div className="st-goal-stack">{goalList(goals)}</div><form onSubmit={event=>{event.preventDefault();if(newGoal.trim()){setGoals([...goals,{title:newGoal.trim(),done:false}]);setNewGoal('')}}}><label className="ui-field">Новая цель<input required maxLength={70} value={newGoal} onChange={event=>setNewGoal(event.target.value)} placeholder="Повторить формулы"/></label><button className="ui-btn primary">Добавить цель</button></form></Dialog>}
    </div>;
}
export const startingGoals=initialGoals.map((title,i)=>({title,done:i!==1}));
