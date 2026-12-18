'use client';
import { useEffect,useState } from 'react';
const empty={loaded:false,filmReady:false,wideReady:false,tallReady:false,editorialsReady:false};
export function useQueuedMedia(base:string){
  const [state,setState]=useState({base,...empty});
  useEffect(()=>{
    let active=true;const abort=new AbortController();
    const refresh=()=>fetch(base+'/status.json',{cache:'no-store',signal:abort.signal}).then(r=>r.ok?r.json():null).then(s=>{if(active&&s)setState({base,loaded:true,filmReady:s.filmReady===true,wideReady:s.wideReady===true||s.filmReady===true,tallReady:s.tallReady===true||s.filmReady===true,editorialsReady:s.editorialsReady===true});}).catch(()=>{});
    void refresh();const timer=setInterval(refresh,30000);
    return()=>{active=false;abort.abort();clearInterval(timer);};
  },[base]);
  return state.base===base?state:empty;
}

export function usePortraitFilm(){
  const [portrait,setPortrait]=useState(false);
  useEffect(()=>{
    const query=window.matchMedia?.('(max-aspect-ratio: 4/5)');
    if(!query)return;
    const update=()=>setPortrait(query.matches);
    update();query.addEventListener?.('change',update);
    return()=>query.removeEventListener?.('change',update);
  },[]);
  return portrait;
}
