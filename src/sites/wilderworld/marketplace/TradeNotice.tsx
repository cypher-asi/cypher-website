'use client';

import {useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {Check, Info, LoaderCircle, TriangleAlert, X} from 'lucide-react';
import styles from './TradeNotice.module.css';

export type TradeNoticeContent = {kind:'pending'|'success'|'error'|'unconfirmed';title:string;message:string};

/** Long enough to read. Only a success closes by itself: a problem stays until it is dismissed. */
const SUCCESS_VISIBLE_MS = 12_000;
const icons = {pending:LoaderCircle,success:Check,error:TriangleAlert,unconfirmed:Info} as const;

/** The result of a trade, shown over the page so it is seen wherever the player has scrolled. */
export default function TradeNotice({notice,onDismiss}:{notice:TradeNoticeContent|null;onDismiss:()=>void}) {
  const dismiss=useRef(onDismiss);
  useEffect(()=>{dismiss.current=onDismiss;},[onDismiss]);
  useEffect(()=>{
    if(notice?.kind!=='success')return;
    const timer=setTimeout(()=>dismiss.current(),SUCCESS_VISIBLE_MS);
    return()=>clearTimeout(timer);
  },[notice]);
  if(!notice)return null;
  const {kind,title,message}=notice;
  const Icon=icons[kind];
  return createPortal(<div className={styles.notice} data-kind={kind} role={kind==='pending'||kind==='success'?'status':'alert'}>
    <Icon className={styles.icon} size={20} aria-hidden/>
    <div><strong>{title}</strong><p>{message}</p></div>
    {kind!=='pending'&&<button type="button" aria-label="Dismiss message" onClick={onDismiss}><X size={16} aria-hidden/></button>}
  </div>,document.body);
}
