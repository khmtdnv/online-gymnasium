import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ChevronRight, CircleAlert, X } from 'lucide-react';
import { initials, lessonState, stateLabel } from './data.js';

export const route = (page, id) => `#/teacher/${page}${id ? `/${id}` : ''}`;

export function Action({ href, variant, className = '', children, ...rest }) {
  const classes = ['t-action', variant && `is-${variant}`, className].filter(Boolean).join(' ');
  return href ? <a href={href} className={classes} {...rest}>{children}</a> : <button type="button" className={classes} {...rest}>{children}</button>;
}

export function Badge({ tone, children }) {
  return <span className={`t-badge${tone ? ` is-${tone}` : ''}`}>{children}</span>;
}

export function Status({ kind }) {
  return <Badge tone={kind === 'published' ? 'positive' : kind === 'revision' ? 'caution' : 'active'}><i />{stateLabel(kind)}</Badge>;
}

export function LessonStatus({ state }) {
  return <Badge tone={state === 'cancelled' ? 'caution' : state === 'done' ? 'positive' : state === 'current' ? 'active' : undefined}><i />{lessonState(state)}</Badge>;
}

export function Avatar({ name, className = '' }) {
  return <span aria-hidden="true" className={`t-avatar ${className}`}>{initials(name)}</span>;
}

export function PageHeader({ title, children, actions, back }) {
  return <header className="t-page-head">
    <div>{back ? <a className="t-back" href={back.href}><ArrowLeft size={16} />{back.label}</a> : null}<h1>{title}</h1>{children ? <div className="t-page-sub">{children}</div> : null}</div>
    {actions ? <div className="t-page-actions">{actions}</div> : null}
  </header>;
}

export function Project({ children }) {
  return <aside className="t-project"><CircleAlert size={18} /><div><strong>проект / контракт не подтверждён</strong><p>{children}</p></div></aside>;
}

export function Empty({ title, children }) {
  return <div className="t-empty"><strong>{title}</strong>{children ? <p>{children}</p> : null}</div>;
}

export function SectionTabs({ label, items, page }) {
  return <nav className="t-context-tabs" aria-label={label}>{items.map(({ text, to, current }) => <a href={to} key={to} aria-current={current || (page && to === route(page)) ? 'page' : undefined}>{text}</a>)}</nav>;
}

export function LinkRow({ href, children, className = '' }) {
  return <a className={`t-link-row ${className}`} href={href}>{children}<ChevronRight size={17} className="t-link-arrow" aria-hidden="true" /></a>;
}

export function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={`t-modal ${className}`} aria-labelledby="teacher-modal-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
    <header><h2 id="teacher-modal-title">{title}</h2><Action className="t-icon" aria-label="Закрыть" onClick={onClose}><X size={20} /></Action></header>
    {children}
  </dialog>;
}
