import React,{useState} from 'react';
import {CalendarDays,ChevronLeft,ChevronRight,MoveRight,TrendingUp} from 'lucide-react';
import {Dialog} from '../shared.jsx';
import {addDays,adjacentLessons,dayLabel,diary,iso,lessons,refDay,refMonday} from './data.js';

export const studentHref=target=>`#/student/${target}`;
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const slots=['08:30','09:30','10:30','11:30','13:00','14:00','15:00'];
const marks2=[['5','4'],['4','5'],['4','5'],['5','5']];
const dateOf=day=>new Date(`${day}T12:00:00Z`);
const weekStart=date=>addDays(date,-((date.getUTCDay()+6)%7));
const weekRange=start=>`${dayLabel(start,{day:'numeric',month:'short'})} — ${dayLabel(addDays(start,6))}`;
const weekFixtures=start=>{const key=iso(start);return key===iso(refMonday)?lessons:adjacentLessons.filter(item=>item.week===key);};

export function PageTitle({label,title,description,actions}){return <header className="st-page-title"><div>{label&&<span className="st-page-kicker">{label}</span>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{actions&&<div className="st-title-actions">{actions}</div>}</header>;}
export function Tabs({options,value,onChange,label}){return <div className="st-switch" role="group" aria-label={label}>{options.map(([key,title])=><button type="button" key={key} aria-pressed={key===value} onClick={()=>onChange(key)}>{title}</button>)}</div>;}
function DateTools({value,go,period,onPeriod}){const start=weekStart(value);return <div className="st-date-tools"><div className="st-date-controls"><button className="ui-icon" aria-label="Предыдущий период" onClick={()=>go(-1)}><ChevronLeft size={20}/></button><strong data-testid="student-period">{period==='day'?dayLabel(value,{day:'numeric',month:'long',weekday:'long'}):period==='month'?dayLabel(value,{month:'long',year:'numeric'}):weekRange(start)}</strong><button className="ui-icon" aria-label="Следующий период" onClick={()=>go(1)}><ChevronRight size={20}/></button></div>{onPeriod&&<Tabs label="Вид календаря" options={[["week","Неделя"],["day","День"],["month","Месяц"]]} value={period} onChange={onPeriod}/>}</div>;}
function LessonLink({lesson}){return <a className={`st-grid-lesson tone-${lesson.art}`} href={studentHref(`lesson/${lesson.id}`)}><b>{lesson.subject}</b><span>{lesson.topic}</span>{lesson.moved&&<small><MoveRight size={12}/> Перенос с {lesson.previous}</small>}</a>;}
export function Schedule({pick,setPick}) {
  const [period,setPeriod]=useState(()=>matchMedia('(max-width: 700px)').matches?'day':'week');
  const date=dateOf(pick);const start=weekStart(date);const current=weekFixtures(start);const dayIdx=(date.getUTCDay()+6)%7;
  const moved=current.filter(item=>item.moved);
  function go(step) {setPick(iso(period==='month'?new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+step,1,12)):addDays(date,step*(period==='day'?1:7))));}
  const monthStart=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1,12));
  const monthDays=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  const firstSlot=(monthStart.getUTCDay()+6)%7;
  return <section className="st-page"><PageTitle label="Учебная неделя · 9А" title="Расписание" description="Занятия, время и изменения в одном календаре." actions={<button className="ui-btn ghost" onClick={()=>setPick(iso(refDay))}><CalendarDays size={16}/>К демодате</button>}/><div className="st-schedule">
    <DateTools value={date} go={go} period={period} onPeriod={setPeriod}/>
    {period!=='month' && (period==='week'?moved:moved.filter(item=>item.day===dayIdx)).map(item=><a className="st-relocation" key={item.id} href={studentHref(`lesson/${item.id}`)}><MoveRight size={20}/><span><b>Перенос · {item.subject}</b><br/>{days[item.day]}, <s>{item.previous}</s> → {item.time}. Кабинет в уроке.</span><ChevronRight size={18}/></a>)}
    {period==='week'&&<div className="st-table-scroll v11-scroll" tabIndex={0} role="region" aria-label="Недельная сетка расписания"><table className="st-week"><thead><tr><th scope="col">Время</th>{days.slice(0,5).map((day,i)=><th scope="col" key={day} className={iso(addDays(start,i))===iso(refDay)?'st-active-day':''}><button className="st-plain" onClick={()=>{setPick(iso(addDays(start,i)));setPeriod('day')}}><b>{day}</b><small>{dayLabel(addDays(start,i))}</small></button></th>)}</tr></thead><tbody>{slots.map(time=><tr key={time}><th scope="row">{time}</th>{days.slice(0,5).map((day,i)=><td key={day}>{current.filter(item=>item.day===i&&item.time===time).map(lesson=><LessonLink key={lesson.id} lesson={lesson}/>)}</td>)}</tr>)}</tbody></table>{!current.length&&<p className="st-schedule-empty">На эту неделю в демоданных нет занятий.</p>}</div>}
    {period==='day'&&<div className="st-day-list"><div className="st-seven" aria-label="Дни недели">{days.map((day,i)=>{const entry=addDays(start,i);return <button key={day} aria-pressed={dayIdx===i} onClick={()=>setPick(iso(entry))}><span>{day.slice(0,2)}</span><b>{entry.getUTCDate()}</b></button>})}</div>{current.some(item=>item.day===dayIdx)?current.filter(item=>item.day===dayIdx).map(item=><div key={item.id} className="st-day-row"><time>{item.time}<small>{item.end}</small></time><LessonLink lesson={item}/></div>):<p className="ui-empty">В этот день занятий нет. Выбери другой день или открой неделю.</p>}</div>}
    {period==='month'&&<div className="st-month-grid" aria-label="Календарь на месяц">{days.map(day=><b className="st-month-day" key={day}>{day.slice(0,2)}</b>)}{Array.from({length:firstSlot},(_,i)=><span key={`blank${i}`}/>)}{Array.from({length:monthDays},(_,i)=>{const entry=addDays(monthStart,i);const idx=(entry.getUTCDay()+6)%7;const count=weekFixtures(weekStart(entry)).filter(item=>item.day===idx).length;return <button key={i} className={iso(entry)===pick?'selected':''} aria-label={`${dayLabel(entry)}: ${count} занятий`} onClick={()=>{setPick(iso(entry));setPeriod('day')}}><strong>{i+1}</strong>{count>0&&<small>{count} {count===1?'урок':'уроков'}</small>}</button>})}</div>}
  </div></section>;
}

const decimal=value=>value.toFixed(1).replace('.',',');
export function Diary({mode,setMode}) {
  const [week,setWeek]=useState(0);
  const [subject,setSubject]=useState('all');
  const [mark,setMark]=useState(null);
  const start=addDays(refMonday,week*7);
  const rows=diary.filter(([name])=>subject==='all'||subject===name);
  return <section className="st-page"><PageTitle label="Итоги и оценки" title="Дневник" description="Смотри оценки за неделю и сравнивай результаты четвертей."/><div className="st-diary-top"><Tabs label="Раздел дневника" options={[["marks","Оценки"],["progress","Динамика"]]} value={mode} onChange={setMode}/><label className="st-inline-field">Предмет <select value={subject} onChange={event=>setSubject(event.target.value)}><option value="all">Все предметы</option>{diary.map(([name])=><option key={name}>{name}</option>)}</select></label></div>
  {mode==='marks'?<div className="st-schedule"><DateTools value={start} go={step=>setWeek(week+step)} period="week"/><div className="st-table-scroll v11-scroll" tabIndex={0} role="region" aria-label="Таблица оценок"><table className="st-grade-table"><thead><tr><th scope="col">Предмет</th>{days.slice(0,5).map((day,i)=><th scope="col" key={day}>{day.slice(0,2)} {addDays(start,i).getUTCDate()}</th>)}<th scope="col">Средний за четверть</th></tr></thead><tbody>{rows.map(([name,art,values,avg],r)=><tr key={name}><th scope="row"><span className={`st-subject-dot tone-${art}`}/>{name}</th>{values.map((value,i)=>{const number=week===0?value:week===-1&&i<2&&r<4?Number(marks2[r][i]):null;return <td key={i}>{number?<button className={`st-mark mark-${number}`} aria-label={`${number} · ${name} · ${dayLabel(addDays(start,i))}`} onClick={()=>setMark({number,name,date:addDays(start,i)})}>{number}</button>:<span className="st-muted">—</span>}</td>})}<td><b>{decimal(avg)}</b></td></tr>)}</tbody></table></div>{Math.abs(week)>1||week>0?<p className="st-schedule-empty">На эту неделю в демоданных нет оценок.</p>:null}</div>:<div className="st-progress-board"><div><span className="st-page-kicker">Вторая четверть</span><strong>{decimal(rows.reduce((acc,row)=>acc+row[3],0)/rows.length)}</strong><p><TrendingUp size={19}/> Средний балл по выбранным предметам</p></div><div className="st-chart"><div className="st-chart-legend"><span>Первая четверть</span><span>Вторая четверть</span></div>{rows.map(([name,art,values,avg,prev])=><div className="st-chart-row" key={name}><b>{name}</b><div><span style={{'--value':`${prev/5*100}%`}}>{decimal(prev)}</span><span style={{'--value':`${avg/5*100}%`}}>{decimal(avg)}</span></div><strong>{avg>=prev?'+':''}{decimal(avg-prev)}</strong></div>)}</div></div>}
  {mark&&<Dialog title={`${mark.name} · оценка ${mark.number}`} onClose={()=>setMark(null)}><p>{dayLabel(mark.date)} · Текущая оценка за занятие</p><p className="ui-note">В демоданных показана оценка и дата, без дополнительных сведений учителя.</p><button className="ui-btn primary" onClick={()=>setMark(null)}>Понятно</button></Dialog>}
  </section>;
}
