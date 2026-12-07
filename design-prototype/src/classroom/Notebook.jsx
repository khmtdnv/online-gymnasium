import React,{useEffect,useRef,useState} from 'react';
import {ArrowDownLeft,ArrowLeft,ChevronLeft,ChevronRight,Cloud,CloudOff,Link2,NotebookPen,PenLine,PlugZap,RotateCw} from 'lucide-react';
import {adjacentLessons,lessons,tasks,addDays,dayLabel,refMonday} from '../student/data.js';
import {acceptBatch,exampleNotebook,examplePhysics,normalizePoint,penBatches,recoverStrokes,seedPage,PEN_MAX_BATCHES,PEN_MAX_POINTS,PEN_MAX_PENDING} from './model.js';
import './studio.css';

const lessonDate=item=>addDays(item.week?new Date(`${item.week}T12:00:00Z`):refMonday,item.day);
const catalog=[...lessons,...adjacentLessons].sort((a,b)=>lessonDate(a)-lessonDate(b)||a.time.localeCompare(b.time));
const storageKey='og-design-v1:notebook-v11';
const blank={confirmed:[],pending:[],task:''};
const defaultSheets=()=>({l1:{...blank,confirmed:seedPage(exampleNotebook)},l3:{...blank,confirmed:seedPage(examplePhysics)}});
function readSheets(){try{return JSON.parse(localStorage.getItem(storageKey)) ?? defaultSheets()}catch{return defaultSheets()}}
const href=id=>`#/student/notebook/${id}`;
const label=lesson=>dayLabel(lessonDate(lesson));

export function Ink({strokes}) {
  return strokes.map(([key,points])=>points.length===1 ? <circle key={key} cx={points[0].x*1000} cy={points[0].y*640} r={2.2} fill="currentColor"/> : <polyline key={key} points={points.map(({x,y})=>`${x*1000},${y*640}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>);
}
export function Paper({strokes,append,canvasId='pen-canvas',surfaceClass='',label}) {
  const active=useRef(null);
  const [ink,setInk]=useState([]);
  const point=event=>normalizePoint(event.clientX,event.clientY,event.currentTarget.getBoundingClientRect());
  function down(event){
    if (!append || active.current || event.button!==0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current={id:event.pointerId,points:[point(event)]};setInk(active.current.points);
  }
  function move(event){
    if (active.current?.id!==event.pointerId || active.current.points.length>=1023) return;
    const next=point(event), previous=active.current.points.at(-1);
    if (Math.hypot(next.x-previous.x,next.y-previous.y)<.0014) return;
    active.current.points.push(next);setInk([...active.current.points]);
  }
  function close(event,finish){
    if (active.current?.id!==event.pointerId) return;
    const stroke=active.current.points;
    active.current=null;setInk([]);
    if (finish) append(stroke);
  }
  return <svg className={`nb-paper ${append?'writable':''} ${surfaceClass}`} data-testid={canvasId} viewBox="0 0 1000 640" preserveAspectRatio="none" role="img" aria-label={label??(append?'Лист в клетку для письма мышью, пальцем или стилусом':'Сохранённые рукописные штрихи')} onPointerDown={down} onPointerMove={move} onPointerUp={event=>close(event,true)} onPointerCancel={event=>close(event,false)} onLostPointerCapture={event=>close(event,false)}><Ink strokes={strokes}/>{ink.length>0&&<Ink strokes={[["draft",ink]]}/>}</svg>;
}
export function ReadonlySheet({strokes}){return <Paper strokes={strokes.map((line,index)=>[index,line])} canvasId="teacher-pen-sheet"/>}

export default function Notebook({id}){
  const lesson=catalog.find(item=>item.id===(id||'l1'));
  const [sheets,setSheets]=useState(readSheets);
  const [connection,setConnection]=useState('online');
  const [storageFailed,setStorageFailed]=useState(false);
  const [error,setError]=useState('');
  const [showHistory,setShowHistory]=useState(false);
  const sheet=(lesson && sheets[lesson.id]) || blank;
  const pendingTotal=Object.values(sheets).reduce((sum,page)=>sum+page.pending.length,0);
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(sheets));setStorageFailed(false)}catch{setStorageFailed(true)}},[sheets]);
  useEffect(()=>{setError('')},[id]);
  useEffect(()=>{
    if (connection!=='connecting') return;
    const timer=setTimeout(()=>setConnection('online'),420);
    return ()=>clearTimeout(timer);
  },[connection]);
  useEffect(()=>{
    if (connection!=='online' || pendingTotal===0) return;
    const timer=setTimeout(()=>setSheets(old=>{
      const entry=Object.entries(old).find(([,page])=>page.pending.length>0);
      if (!entry) return old;
      const [key,page]=entry,[batch,...pending]=page.pending;
      const ack=acceptBatch(page.confirmed,batch);
      if (!ack) return old;
      const confirmed=page.confirmed.some(saved=>saved.batch_id===ack.batch_id)?page.confirmed:[...page.confirmed,ack];
      return {...old,[key]:{...page,confirmed,pending}};
    }),230);
    return ()=>clearTimeout(timer);
  },[connection,pendingTotal]);
  if (!lesson) return <section className="studio-wrap"><a className="studio-back" href={href('l1')}><ArrowLeft size={17}/> К тетради</a><h1>Лист не найден</h1><p>Открой тетрадь из своего расписания.</p></section>;
  const origin=sessionStorageSafe();
  const returnId=catalog.some(item=>item.id===origin)?origin:lesson.id;
  const subjectLessons=catalog.filter(item=>item.subject===lesson.subject);
  const subjectIndex=subjectLessons.findIndex(item=>item.id===lesson.id);
  const linkedTasks=tasks.filter(item=>item.lesson===lesson.id);
  const strokes=recoverStrokes([...sheet.confirmed,...sheet.pending]);
  const savedPages=catalog.filter(item=>sheets[item.id]?.confirmed.length || sheets[item.id]?.pending.length);
  function write(points){
    const accumulated=sheet.confirmed.length+sheet.pending.length;
    const batches=penBatches(points,accumulated);
    if(pendingTotal+batches.length>PEN_MAX_PENDING){setError('Очередь заполнена. Восстанови связь симулятора, чтобы продолжить.');return}
    if(accumulated+batches.length>PEN_MAX_BATCHES || [...sheet.confirmed,...sheet.pending].reduce((sum,batch)=>sum+batch.points.length,0)+points.length>PEN_MAX_POINTS){setError('На листе достигнут предел записи. Открой лист другого урока.');return}
    setError('');setSheets(old=>({...old,[lesson.id]:{...sheet,pending:[...sheet.pending,...batches]}}));
  }
  const syncText=storageFailed?'Не удалось сохранить в браузере':connection==='connecting'?'Восстанавливаем связь…':sheet.pending.length?(connection==='online'?'Сохраняем штрихи…':`Ожидают синхронизации: ${sheet.pending.length}`):sheet.confirmed.length?'Сохранено в браузере':'Новый лист';
  const changeTask=event=>setSheets(old=>({...old,[lesson.id]:{...sheet,task:event.target.value}}));
  const CloudIcon=connection==='online'?Cloud:CloudOff;
  return <section className="studio-wrap notebook">
    <div className="studio-crumb"><a className="studio-back" href={`#/student/lesson/${returnId}`}><ArrowLeft size={17}/> К текущему уроку</a><span>Учебная тетрадь / {lesson.subject}</span></div>
    <header className="studio-heading"><div><p className="studio-kicker"><NotebookPen size={17}/> Кабинет ученика · 9А</p><h1>Тетрадь умной ручки</h1><p>Учебные листы по урокам, на которых остаётся ход решения.</p></div><div className="nb-device" role="status"><PlugZap size={21}/><span><b>Neo Smart Pen не подключена</b><small>Пиши мышью, пальцем или стилусом</small></span></div></header>
    <div className="nb-layout">
      <article className="nb-sheet"><header className="nb-sheet-head"><div><p className="studio-kicker">{lesson.subject} / лист {String(subjectIndex+1).padStart(2,'0')}</p><h2>{lesson.topic}</h2></div><div className="nb-pager" aria-label="Листы предмета">{subjectIndex>0?<a className="ui-icon" aria-label="Предыдущий лист" href={href(subjectLessons[subjectIndex-1].id)}><ChevronLeft size={19}/></a>:<button className="ui-icon" aria-label="Предыдущий лист" disabled><ChevronLeft size={19}/></button>}<span>{subjectIndex+1} / {subjectLessons.length}</span>{subjectIndex<subjectLessons.length-1?<a className="ui-icon" aria-label="Следующий лист" href={href(subjectLessons[subjectIndex+1].id)}><ChevronRight size={19}/></a>:<button className="ui-icon" aria-label="Следующий лист" disabled><ChevronRight size={19}/></button>}</div></header>
        <div className="nb-writing"><div className="nb-ruler" aria-hidden="true"><i/>01<i/>02<i/>03<i/>04<i/></div><Paper key={lesson.id} strokes={strokes} append={write}/>{!strokes.length&&<p className="nb-hint"><PenLine size={17}/> Начни писать в любом месте листа</p>}</div>
        <footer className="nb-sheet-foot"><span className={storageFailed?'is-alert':''} data-testid="pen-sync" role="status"><CloudIcon size={16}/> {syncText}</span><span>{strokes.length} {strokes.length%100>=11&&strokes.length%100<=14?'штрихов':strokes.length%10===1?'штрих':strokes.length%10>=2&&strokes.length%10<=4?'штриха':'штрихов'}</span></footer>{error&&<p className="nb-error" role="alert">{error}</p>}
      </article>
      <aside className="nb-rail" aria-label="Инструменты тетради"><section className="nb-binding"><p className="studio-kicker"><Link2 size={16}/> Контекст записи</p><label className="ui-field">Предмет<select aria-label="Предмет" value={lesson.subject} onChange={event=>{location.hash=href(catalog.find(item=>item.subject===event.target.value).id)}}>{[...new Set(catalog.map(item=>item.subject))].map(subject=><option key={subject}>{subject}</option>)}</select></label><label className="ui-field">Урок<select aria-label="Урок" value={lesson.id} onChange={event=>{location.hash=href(event.target.value)}}>{subjectLessons.map(item=><option key={item.id} value={item.id}>{label(item)} · {item.topic}</option>)}</select></label><label className="ui-field">Задание<select aria-label="Задание" value={sheet.task} onChange={changeTask}><option value="">Без задания</option>{linkedTasks.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}</select></label><p className="nb-note">Пометка хранится в браузере и не отправляет лист как ответ.</p></section>
      <section className="nb-history"><button className="nb-history-toggle" type="button" aria-expanded={showHistory} onClick={()=>setShowHistory(!showHistory)}>Предыдущие записи <ArrowDownLeft size={17}/></button><div className={showHistory?'nb-history-list open':'nb-history-list'}>{savedPages.length?savedPages.map(item=><a href={href(item.id)} key={item.id} aria-current={item.id===lesson.id?'page':undefined}><span><small>{label(item)} · {item.subject}</small><b>{item.topic}</b></span><ChevronRight size={16}/></a>):<p className="nb-note">Записей пока нет.</p>}</div></section>
      <section className="nb-network"><span className={`studio-state ${connection==='online'?'live':'offline'}`}><i/>{connection==='online'?'Симулятор: связь есть':connection==='connecting'?'Подключение…':'Симулятор: связи нет'}</span>{connection==='offline'?<button className="ui-btn primary" onClick={()=>{setError('');setConnection('connecting')}}><RotateCw size={16}/> Восстановить связь</button>:<button className="ui-btn ghost" disabled={connection==='connecting'} onClick={()=>setConnection('offline')}>Проверить обрыв связи</button>}<p className="nb-note">Проверка очереди без устройства и без обращения к серверу.</p></section></aside>
    </div>
  </section>;
}
const currentKey='og-v11:notebook-origin';
function sessionStorageSafe(){try{return sessionStorage.getItem(currentKey)}catch{return null}}
export function rememberNotebookOrigin(id){try{sessionStorage.setItem(currentKey,id)}catch{/* A direct notebook link defaults to l1. */}}
