import React,{useEffect,useReducer,useState} from 'react';
import {ArrowDownRight,ArrowLeft,ArrowRight,BookOpen,Check,ChevronLeft,ChevronRight,ClipboardList,Clock3,DoorOpen,FileText,FlaskConical,Focus,ListChecks,NotebookPen,Pause,Play,Presentation,Radio,Square,Users,VideoOff,WifiOff} from 'lucide-react';
import {Dialog,useStored} from '../shared.jsx';
import {phases,reduceRoom,scenario,exampleTeacher,alternateTeacher} from './model.js';
import {Paper,ReadonlySheet,rememberNotebookOrigin} from './Notebook.jsx';

function sessionRead(key,fallback){try{return JSON.parse(sessionStorage.getItem(key))??fallback}catch{return fallback}}
function sessionWrite(key,value){try{sessionStorage.setItem(key,JSON.stringify(value))}catch{/* Room remains usable without storage. */}}

const graphSlides=[
 {name:'График функции',formula:'y = (x − 1)² − 2',note:'Найдём вершину и ось симметрии.',legend:'Ось симметрии x = 1'},
 {name:'Перенос параболы',formula:'(0; 0) → (1; −2)',note:'Сдвиг на единицу вправо и на две вниз.',legend:'Сравнение с y = x²'},
 {name:'Проверим себя',formula:'f(x) = 0',note:'Где график пересекает ось X?',legend:'Нули: 1 ± √2'},
];
const fx=x=>170+x*36;
const fy=y=>116-y*28;
const curve=(offset,baseline)=>Array.from({length:69},(_,i)=>{const x=(i-34)/16+offset;return `${i?'L':'M'}${fx(x)},${fy((x-offset)**2+baseline)}`}).join(' ');
function Plot({frame}){
 return <svg viewBox="0 0 360 224" role="img" aria-label="Парабола с вершиной (1; минус 2) на координатной плоскости" className="cr-plot"><g stroke="#eee3ff" opacity=".17" strokeWidth="1">{[-4,-3,-2,-1,0,1,2,3,4,5].map(x=><path key={x} d={`M${fx(x)},4 V216`}/>)}{[-3,-2,-1,0,1,2,3,4].map(y=><path key={y} d={`M14,${fy(y)} H348`}/>)}</g><g stroke="#b9add0" opacity=".65"><path d={`M14,${fy(0)} H348 l-6,-3 m6,3 -6,3 M${fx(0)},215 V7 l-3,6 m3,-6 3,6`} fill="none"/><path d={`M${fx(1)},18 V208`} stroke="#ddc2ff" strokeDasharray="4 5"/></g>{frame===1&&<path d={curve(0,0)} stroke="#a098e1" strokeWidth="2" strokeDasharray="5 5" fill="none"/>}<path d={curve(1,-2)} stroke="#dcc1ff" strokeWidth="3" strokeLinecap="round" fill="none"/><circle cx={fx(1)} cy={fy(-2)} r="5" fill="#fbe3ad"/><g fill="#f1e8fb" fontSize="12" fontFamily="Manrope Variable, sans-serif"><text x="344" y="109">x</text><text x="178" y="18">y</text><text x={fx(1)+10} y={fy(-2)+18}>V (1, −2)</text></g>{frame===2&&[-Math.SQRT2+1,Math.SQRT2+1].map(x=><circle key={x} cx={fx(x)} cy={fy(0)} r="5" fill="#fbe3ad"/>)}</svg>;
}
const studentTabs=[['plan','План',ClipboardList],['materials','Материалы',BookOpen],['tasks','Задания',ListChecks],['people','Класс',Users]];
const teacherTabs=[['plan','План',ClipboardList],['materials','Материалы',BookOpen],['people','Класс',Users],['pen','Листы',NotebookPen],['tasks','Задания',ListChecks]];
const phaseDetails={before:'Подготовьтесь к началу. План и материалы уже доступны.',live:'Рабочая область открыта. Следите за шагами на доске.',paused:'Рабочий шаг сохранён. Материалы и заметки доступны.',ended:'Доска доступна для повторения; новые шаги урока не публикуются.'};
function StateBadge({state,cancelled}){
  return <span data-testid="room-state" className={`studio-state ${!state.online?'offline':state.phase}`} role="status"><i/>{cancelled?'Урок отменён':!state.online?'Связь потеряна':phases[state.phase]}</span>;
}
export function Room({kind,lesson,outline,materials=[],tasks=[],people=[],renderJournal,renderAssignments,date,assignmentsCount=0}){
 const teaching=kind==='teacher';
 const cancelled=lesson.state==='cancelled';
 const sessionKey=`og-v11:room:${kind}:${lesson.id}`;
 const [state,dispatch]=useReducer(reduceRoom,cancelled,isCancelled=>sessionRead(sessionKey,{}).state??scenario(isCancelled));
 const [tab,setTab]=useState(()=>sessionRead(sessionKey,{}).tab??'plan');
 const [joined,setJoined]=useState(()=>sessionRead(sessionKey,{}).joined??false);
 const [marker,setMarker]=useState(false);
 const [annotations,setAnnotations]=useStored(`v11-board:${lesson.id}`,{});
 useEffect(()=>{sessionWrite(sessionKey,{state,tab,joined})},[sessionKey,state,tab,joined]);
 const [checked,setChecked]=useStored(`v11-room-work:${kind}:${lesson.id}`,false);
 const [dialog,setDialog]=useState(null);
 const [stageWide,setStageWide]=useState(false);
 const block=cancelled||!state.online;
 const isGraph=['t1','l1','next-l1'].includes(lesson.id);
 const frames=isGraph?graphSlides:outline.map((name,index)=>({name,formula:name,note:index===0?lesson.description||'Начните с главного вопроса урока.':'Используйте материалы, чтобы разобрать этот шаг.'}));
 const frame=frames[state.frame]??frames[0];
 const tabs=teaching?teacherTabs:studentTabs;
 const title=lesson.title??lesson.topic;
 const teacherName=teaching?'Мария Волкова':lesson.teacher;
 const outlineRef=useRefId();
 const visibleMaterials=state.hasMaterials?materials:[];
 const roomCheck=type=>dispatch({type});
 const move=index=>dispatch({type:'frame',index,limit:frames.length});
 const showPreview=dialog==='preview';
 const canMove=!block && ['live','paused','ended'].includes(state.phase);
 const canAnnotate=teaching&&!block&&state.phase==='live';
 const marks=teaching?(annotations[state.frame]??[]):[];
 function addMark(points){setAnnotations(old=>({...old,[state.frame]:[...(old[state.frame]??[]),points].slice(-30)}))}
 function undoMark(){setAnnotations(old=>({...old,[state.frame]:(old[state.frame]??[]).slice(0,-1)}))}
 const statusNote=cancelled?'Урок снят с расписания. Действия проведения закрыты.':!state.online?'Связь со сценарием прервана. Открытый шаг и выбранная панель сохранены.':phaseDetails[state.phase];
 useEffect(()=>{
   function escape(event){if(event.key==='Escape')setStageWide(false)}
   if(stageWide)addEventListener('keydown',escape);
   return ()=>removeEventListener('keydown',escape);
 },[stageWide]);
 return <section className={`studio-wrap classroom ${teaching?'cr-teacher':'cr-student'}`}>
  <div className="studio-crumb"><a className="studio-back" href={`#/${kind}/schedule`}><ArrowLeft size={17}/> {teaching?'Моё расписание':'Расписание'}</a><span>Виртуальная аудитория / {lesson.group||'9А'}</span></div>
  <header className="studio-heading"><div><p className="studio-kicker"><Presentation size={17}/> {teaching?'Ведение занятия':'Занятие'} · {lesson.subject}</p><h1>{title}</h1><p className="cr-time"><Clock3 size={15}/> {date} · {lesson.start??lesson.time}–{lesson.end}{teaching?' МСК':''}</p></div><StateBadge state={state} cancelled={cancelled}/></header>
  <div className="cr-workspace">
   <div className={`cr-stage-shell ${stageWide?'expanded':''}`}>
    <article className="cr-stage" data-testid="lesson-board" aria-label="Учебная доска">
     <header className="cr-stage-top"><span><Presentation size={18}/> Учебная доска</span><div className="cr-step-controls">{canAnnotate&&<><button type="button" className="cr-dark-button cr-marker" aria-pressed={marker} aria-label="Маркер доски" title="Локальные пометки на доске" onClick={()=>setMarker(!marker)}><NotebookPen size={17}/></button>{marker&&<button type="button" className="cr-dark-button cr-marker" aria-label="Отменить пометку" disabled={!marks.length} title="Отменить последнюю локальную пометку" onClick={undoMark}>↶</button>}</>}<button type="button" className="cr-dark-button" aria-pressed={stageWide} aria-label={stageWide?'Восстановить вид доски':'Развернуть доску'} onClick={()=>setStageWide(!stageWide)}><Focus size={17}/></button></div></header>
     <div className="cr-lesson-content"><div className="cr-board-copy"><p className="studio-kicker">Шаг {String(state.frame+1).padStart(2,'0')} / {String(frames.length).padStart(2,'0')}</p><h2>{frame.name}</h2>{isGraph&&<strong className="cr-formula">{frame.formula}</strong>}<p>{frame.note}</p></div>{isGraph?<figure><Plot frame={state.frame}/><figcaption><i/>{frame.legend}</figcaption></figure>:<div className="cr-outline-art" aria-hidden="true"><BookOpen size={114} strokeWidth={.9}/><span>0{state.frame+1}</span></div>}{teaching&&(marks.length>0||(marker&&canAnnotate))&&<Paper key={state.frame} strokes={marks.map((line,index)=>[index,line])} append={marker&&canAnnotate?addMark:undefined} surfaceClass="cr-board-ink" canvasId="teacher-board-marker" label="Локальные пометки на доске"/>}</div>
     <footer className="cr-stage-foot"><span>{state.phase==='before'?'Обзор до начала':state.phase==='ended'?'Просмотр после урока':'Материалы занятия'}</span><div className="cr-step-controls"><button className="cr-dark-button" type="button" aria-label="Предыдущий шаг" disabled={!canMove||state.frame===0} onClick={()=>move(state.frame-1)}><ChevronLeft size={19}/></button><span>{state.frame+1} / {frames.length}</span><button className="cr-dark-button" type="button" aria-label="Следующий шаг" disabled={!canMove||state.frame===frames.length-1} onClick={()=>move(state.frame+1)}><ChevronRight size={19}/></button></div></footer>
    </article>
    <div className={`cr-status-line ${!state.online?'warning':''}`} aria-live="polite">{!state.online?<WifiOff size={17}/>:<Radio size={16}/>}<p>{statusNote}</p>{!state.online&&<button type="button" className="ui-btn" data-testid="room-reconnect" onClick={()=>roomCheck('network')}>Восстановить связь</button>}</div>
    <div className="cr-transport">
      <div className="cr-instructor"><span className="cr-avatar">{teacherName.split(' ').map(part=>part[0]).slice(0,2).join('')}</span><span><b>{teacherName}</b><small>Преподаватель <span aria-hidden="true">·</span> <VideoOff size={13}/> видеосвязь недоступна</small></span></div>
      <div className="cr-control-actions">{teaching?<>
       {state.phase==='before'&&<button type="button" className="ui-btn primary" disabled={block} onClick={()=>roomCheck('start')}><Play size={16}/> Начать</button>}
       {state.phase==='live'&&<button type="button" className="ui-btn" disabled={block} onClick={()=>roomCheck('pause')}><Pause size={16}/> Пауза</button>}
       {state.phase==='paused'&&<button type="button" className="ui-btn primary" disabled={block} onClick={()=>roomCheck('resume')}><Play size={16}/> Продолжить</button>}
       {['live','paused'].includes(state.phase)&&<button type="button" className="ui-btn" disabled={block} onClick={()=>setDialog('end')}><Square size={15}/> Завершить</button>}
       {state.phase==='ended'&&<a className="ui-btn" href="#/teacher/journal"><ClipboardList size={16}/> В журнал</a>}
      </>:<>
       {state.phase==='before'&&<button type="button" className="ui-btn primary" disabled={block} onClick={()=>{roomCheck('start');setJoined(true)}}><DoorOpen size={17}/> Войти на урок</button>}
       {['live','paused'].includes(state.phase)&&<button type="button" className="ui-btn" disabled={block} onClick={()=>joined?setDialog('leave'):setJoined(true)}><DoorOpen size={17}/> {joined?'Выйти из занятия':'Присоединиться'}</button>}
       {state.phase==='ended'&&<a className="ui-btn" href="#/student/schedule"><ArrowLeft size={16}/> К расписанию</a>}
       <a className="ui-btn cr-pen-link" href={`#/student/notebook/${lesson.id}`} onClick={()=>rememberNotebookOrigin(lesson.id)}><NotebookPen size={17}/> Открыть тетрадь</a>
      </>}</div>
    </div>
   </div>
   <aside className="cr-rail" aria-label="Рабочая панель урока">
    <div className="cr-rail-head"><p className="studio-kicker">{teaching?'Рабочая панель':'Инструменты ученика'}</p><b>{teaching?'Пульт преподавателя':'Место ученика'}</b></div>
    <div className="cr-tools" aria-label="Инструменты урока">{tabs.map(([key,label,Icon])=><button type="button" key={key} aria-pressed={tab===key} aria-controls={outlineRef} onClick={()=>setTab(key)}><Icon size={16}/><span>{label}</span></button>)}</div>
    <div className="cr-panel" id={outlineRef}>
     {tab==='plan'&&<><h2>План занятия</h2><ol className="cr-outline">{outline.map((step,index)=><li key={step}><button type="button" className={index===state.frame?'current':''} aria-current={index===state.frame?'step':undefined} disabled={!canMove} onClick={()=>move(index)}><span>{String(index+1).padStart(2,'0')}</span><b>{step}</b>{index===state.frame&&<ArrowDownRight size={16}/>}</button></li>)}</ol>{!teaching&&<p className="cr-join-note">{joined?<><Check size={15}/> Вы в рабочей сессии</>:'Открой тетрадь, чтобы записать решение.'}</p>}</>}
     {tab==='materials'&&<><h2>Материалы урока</h2>{visibleMaterials.length?<div className="cr-file-list">{visibleMaterials.map(item=><button key={item.title} onClick={()=>setDialog({material:item})}><FileText size={19}/><span><b>{item.title}</b><small>{item.kind??'Конспект'}</small></span><ChevronRight size={16}/></button>)}</div>:<div className="cr-empty" role="status"><FileText size={23}/><b>Материалы не приложены</b><p>План и учебная доска доступны отдельно.</p></div>}</>}
     {tab==='people'&&<><h2>{teaching?'Ученики класса':'Состав занятия'}</h2><p className="cr-panel-note">{teaching?'Список класса, не список подключений.':'Подключения и чат не поддерживаются.'}</p><ul className="cr-people">{(teaching?people:[teacherName,'Алексей Воронов']).map((name,index)=><li key={name}><span className="cr-person-avatar">{name.split(' ').map(part=>part[0]).join('')}</span><span><b>{name}</b><small>{teaching?'Ученик':index===0?'Преподаватель':'Вы · 9А'}</small></span></li>)}</ul>{teaching&&<button className="ui-btn primary" type="button" disabled={block} onClick={()=>setDialog('journal')}><ClipboardList size={17}/> Посещаемость и оценки</button>}</>}
     {tab==='tasks'&&<><h2>Задания {teaching?'к уроку':'урока'}</h2>{teaching?<><p className="cr-panel-note">Выдано: {assignmentsCount}. Откройте список, чтобы просмотреть условия или создать задание.</p><button className="ui-btn primary" type="button" disabled={block} onClick={()=>setDialog('assignments')}><ListChecks size={17}/> Управление заданиями</button></>:tasks.length?<><div className="cr-file-list">{tasks.map(item=><a href={`#/student/task/${item.id}`} key={item.id}><FileText size={19}/><span><b>{item.title}</b><small>{item.due}</small></span><ArrowRight size={16}/></a>)}</div><label className="cr-self-check"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/> Условие прочитано</label></>:<div className="cr-empty"><ListChecks size={23}/><b>Заданий к уроку нет</b></div>}</>}
     {teaching&&tab==='pen'&&<TeacherInk lesson={lesson} people={people}/>}
    </div>
   </aside>
  </div>
  <div className="cr-preview"><button type="button" className="preview-trigger" onClick={()=>setDialog('preview')}><FlaskConical size={15}/> Сценарий предпросмотра</button></div>
  {showPreview&&<Dialog title="Сценарий предпросмотра" onClose={()=>setDialog(null)}><form className="cr-demo-form" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);dispatch({type:'setup',cancelled,value:{phase:cancelled?'ended':data.get('phase'),online:data.has('online'),hasMaterials:data.has('materials')}});setJoined(data.get('phase')==='live'||data.get('phase')==='paused');setDialog(null)}}><p>Меняет состояние только этой локальной комнаты.</p><label className="ui-field">Стадия<select name="phase" defaultValue={state.phase} disabled={cancelled}>{Object.entries(phases).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="cr-self-check"><input name="online" type="checkbox" defaultChecked={state.online}/> Есть соединение</label><label className="cr-self-check"><input name="materials" type="checkbox" defaultChecked={state.hasMaterials}/> Материалы приложены</label><button className="ui-btn primary" type="submit">Применить сценарий</button></form></Dialog>}
  {dialog==='end'&&<Dialog title="Завершить занятие?" onClose={()=>setDialog(null)}><p>Доска останется доступна для просмотра. Сохранённые записи журнала не изменятся.</p><div className="cr-dialog-actions"><button className="ui-btn" onClick={()=>setDialog(null)}>Продолжить урок</button><button className="ui-btn primary" onClick={()=>{roomCheck('end');setDialog(null)}}>Завершить занятие</button></div></Dialog>}
  {dialog==='leave'&&<Dialog title="Выйти из занятия?" onClose={()=>setDialog(null)}><p>Записи в тетради останутся в браузере. Можно вернуться в эту рабочую сессию.</p><div className="cr-dialog-actions"><button className="ui-btn" onClick={()=>setDialog(null)}>Остаться</button><button className="ui-btn primary" onClick={()=>{setJoined(false);setDialog(null)}}>Выйти</button></div></Dialog>}
  {dialog?.material&&<Dialog title={dialog.material.title} onClose={()=>setDialog(null)}><p className="cr-material-body">{dialog.material.body}</p>{teaching&&canMove&&<button className="ui-btn primary" onClick={()=>{move(dialog.material.frame??0);setDialog(null)}}><Presentation size={16}/> Показать на доске</button>}</Dialog>}
  {dialog==='journal'&&<Dialog title="Записи урока" onClose={()=>setDialog(null)}><div className="cr-wide-form">{renderJournal?.()}</div></Dialog>}
  {dialog==='assignments'&&<div className="cr-assign-portal"><Dialog title="Задания урока" onClose={()=>setDialog(null)}><div className="cr-wide-form">{renderAssignments?.()}</div></Dialog></div>}
 </section>;
}
const useRefId=()=>React.useId();
function TeacherInk({lesson,people}){
 const [person,setPerson]=useState(people[0]??'');
 const [open,setOpen]=useState(false);
 const hasSheet=lesson.id==='t1' && people.indexOf(person)>=0 && people.indexOf(person)<2;
 const strokes=people.indexOf(person)===0?exampleTeacher:alternateTeacher;
 return <><h2>Тетради учеников</h2><label className="ui-field">Ученик<select aria-label="Ученик" value={person} onChange={event=>{setPerson(event.target.value);setOpen(false)}}>{people.map(name=><option key={name}>{name}</option>)}</select></label>{hasSheet?<><button className="ui-btn" type="button" onClick={()=>setOpen(!open)} aria-expanded={open}><NotebookPen size={17}/> {open?'Свернуть лист':'Открыть сохранённый лист'}</button>{open&&<div className="cr-readonly-sheet"><ReadonlySheet strokes={strokes}/></div>}<p className="cr-panel-note">Снимок записи, только просмотр. Не означает, что ученик сейчас подключён.</p></>:<div className="cr-empty"><NotebookPen size={22}/><b>У ученика нет листа к этому уроку</b></div>}</>;
}
