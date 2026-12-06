import React, {useEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';

const prefix='og-design-v1:';
export function useStored(key, initial) {
  const [value,setValue] = useState(() => {
    try {const stored=localStorage.getItem(prefix+key); if (stored !== null) return JSON.parse(stored)} catch {/* Private browsing/storage block: use memory. */}
    return typeof initial === 'function' ? initial() : initial;
  });
  useEffect(() => {try {localStorage.setItem(prefix+key,JSON.stringify(value))} catch {/* Demo still works in memory. */}},[key,value]);
  return [value,setValue];
}

export function Dialog({title,children,onClose}) {
  const node=useRef(null);
  const titleId=React.useId();
  useEffect(() => {
    const modal=node.current;
    if (!modal.open) modal.showModal();
    const focused=modal.querySelector('[autofocus], input:not([type=hidden]), textarea, select');
    focused?.focus();
    return () => {if (modal.open) modal.close()};
  },[]);
  return <dialog ref={node} className="ui-dialog" aria-labelledby={titleId} onCancel={event => {event.preventDefault();onClose()}} onClick={event => {if (event.target===node.current) onClose()}}><div className="ui-dialog-inner"><header><h2 id={titleId}>{title}</h2><button className="ui-icon" type="button" onClick={onClose} aria-label="Закрыть окно"><X size={20}/></button></header>{children}</div></dialog>;
}
