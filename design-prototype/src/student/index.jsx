import React,{useState} from 'react';
import {Bell,BookOpen,CalendarDays,ChartNoAxesColumn,ChevronRight,Grid2X2,House,Layers3,LibraryBig,UserRound} from 'lucide-react';
import {Dialog,useStored} from '../shared.jsx';
import Home,{startingGoals} from './Home.jsx';
import {Diary,Schedule,studentHref as href} from './Academic.jsx';
import {Homework,Lesson,Materials,Notifications,Profile,Task} from './Workspace.jsx';
import {initialSubmissions,iso,refDay} from './data.js';
import './style.css';

const dock=[['home','Главная',House],['schedule','Расписание',CalendarDays],['diary','Дневник',BookOpen],['homework','Задания',Layers3],['progress','Прогресс',ChartNoAxesColumn],['more','Ещё',Grid2X2]];
const extra=[['materials','Учебные материалы',LibraryBig],['notifications','Уведомления',Bell],['profile','Профиль',UserRound]];
export default function Student({page,id,notify}){
 const [more,setMore]=useState(false);
 const [goals,setGoals]=useStored('student-goals',startingGoals);
 const [entries,setEntries]=useStored('student-submissions',initialSubmissions);
 const [read,setRead]=useStored('student-notices',['n3','n4']);
 const [prefs,setPrefs]=useStored('student-preferences',{compact:false});
 const [pick,setPick]=useState(iso(refDay));
 const [diaryMode,setDiaryMode]=useState('marks');
 const active=page==='diary'&&diaryMode==='progress'?'progress':page==='task'?'homework':page==='lesson'?'schedule':extra.some(([key])=>key===page)?'more':page;
 const screens={home:<Home goals={goals} setGoals={setGoals} submissions={entries} read={read} onPick={date=>setPick(iso(date))} setDiaryMode={setDiaryMode}/>,schedule:<Schedule pick={pick} setPick={setPick}/>,diary:<Diary mode={diaryMode} setMode={setDiaryMode}/>,homework:<Homework entries={entries}/>,task:<Task key={id} id={id} entries={entries} setEntries={setEntries} notify={notify}/>,lesson:<Lesson key={id} id={id} notify={notify}/>,materials:<Materials id={id}/>,notifications:<Notifications read={read} setRead={setRead} notify={notify}/>,profile:<Profile prefs={prefs} setPrefs={setPrefs} notify={notify}/>};
 return <>{screens[page]}<nav className={`st-dock ${prefs.compact?'st-dock-compact':''}`} aria-label="Разделы ученика">{dock.map(([key,label,Icon])=>key==='more'?<button className={active===key?'on':''} aria-label={label} aria-haspopup="dialog" key={key} onClick={()=>setMore(true)}><Icon size={22}/><span>{label}</span></button>:<a key={key} aria-label={label} aria-current={active===key?'page':undefined} href={href(key==='progress'?'diary':key)} className={active===key?'on':''} onClick={()=>{if(key==='diary'||key==='progress')setDiaryMode(key==='progress'?'progress':'marks')}}><Icon size={22}/><span>{label}</span></a>)}</nav>{more&&<Dialog title="Другие разделы" onClose={()=>setMore(false)}><div className="st-more-list">{extra.map(([key,label,Icon])=><a key={key} className="st-linked" href={href(key)} onClick={()=>setMore(false)}><Icon size={22}/><span><b>{label}</b></span><ChevronRight size={17}/></a>)}</div></Dialog>}</>;
}
