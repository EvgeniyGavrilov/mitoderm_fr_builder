import {createContext,useContext,useEffect,useId,useMemo,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {ChevronDown,PanelsTopLeft,Pin,PinOff,X,type LucideIcon} from "lucide-react";

type SectionState = {
 active: string | null; pinned: ReadonlySet<string>; navigation: HTMLElement | null;
 setNavigation: (node: HTMLElement | null) => void;
 toggle: (key: string) => void; pin: (key: string) => void; close: (key: string) => void;
};
const SectionsContext=createContext<SectionState|null>(null);

/** One transient panel plus pinned panels; state belongs to this chat instance. */
export function ChatSections({children,initialSection="Аккаунт OpenAI",activateChat=0}:{children:ReactNode;initialSection?:string;activateChat?:number}) {
 const [active,setActive]=useState<string|null>(initialSection);
 useEffect(()=>{if(activateChat) setActive("Чат");},[activateChat]);
 const [pinned,setPinned]=useState<ReadonlySet<string>>(()=>new Set());
 const [navigation,setNavigation]=useState<HTMLElement|null>(null);
 const value=useMemo(()=>({active,pinned,navigation,setNavigation,
  toggle:(key:string)=>setActive(previous=>previous===key?null:key),
  pin:(key:string)=>{setActive(key);setPinned(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});},
  close:(key:string)=>{setActive(previous=>previous===key?null:previous);setPinned(previous=>{const next=new Set(previous);next.delete(key);return next;});},
 }),[active,pinned,navigation]);
 return <SectionsContext.Provider value={value}>{children}</SectionsContext.Provider>;
}

export function ChatSectionNavigation() {
 const group=useContext(SectionsContext);
 return <nav ref={group?.setNavigation} className="agent-section-navigation" aria-label="Вкладки чата" />;
}

type Props = {title:string;children:ReactNode;defaultOpen?:boolean;className?:string;collapsedHeader?:ReactNode;sectionKey?:string;lazy?:boolean;icon?:LucideIcon;order?:number;headerContent?:ReactNode};
export function ChatSection({title,children,defaultOpen=false,className="",collapsedHeader,sectionKey,lazy=false,icon:Icon=PanelsTopLeft,order=0,headerContent}:Props){
 const group=useContext(SectionsContext);
 const [localExpanded,setExpanded]=useState(defaultOpen);
 const key=sectionKey??title;
 const pinned=group?.pinned.has(key)??false;
 const expanded=group ? group.active===key || pinned : localExpanded;
 const rendered=useRef(expanded);
 if(expanded) rendered.current=true;
 const id=useId(), toggleRef=useRef<HTMLButtonElement>(null), panelRef=useRef<HTMLElement>(null);
 const active=group?.active===key;
 useEffect(()=>{
  if(active) panelRef.current?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'auto'});
 },[active]);
 const toggle=<button ref={toggleRef} type="button" className={group?"agent-section-icon":"agent-section-toggle"} style={group?{order}:undefined} title={title} aria-label={title} aria-expanded={expanded} aria-controls={id} onClick={()=>group?group.toggle(key):setExpanded(value=>!value)}>
  {group ? <><Icon size={20} aria-hidden="true" />{pinned && <Pin size={10} className="agent-section-pin-mark" aria-hidden="true" />}</> : <><span className="agent-section-title"><span>{title}{!expanded && collapsedHeader ? ":" : ""}</span>{!expanded && collapsedHeader}</span><ChevronDown size={16} className={expanded?"agent-section-chevron agent-section-chevron--open":"agent-section-chevron"} aria-hidden="true"/></>}
 </button>;
 if(!group) return <section className={`agent-section ${className}`} aria-label={title} data-expanded={expanded}>
  {toggle}<div id={id} className="agent-section-body" hidden={!expanded}>{(!lazy || rendered.current) && children}</div>
 </section>;
 return <>
  {group.navigation && createPortal(toggle,group.navigation)}
  <section ref={panelRef} id={id} className={`agent-section agent-section-panel ${className}`} style={{order}} aria-label={title} data-expanded={expanded} data-pinned={pinned} hidden={!expanded}>
   <header className="agent-section-panel-header"><strong><Icon size={18} aria-hidden="true" />{title}</strong>{headerContent}<div className="agent-section-panel-actions">
    <button type="button" aria-label={`${title}: ${pinned?'открепить':'закрепить'}`} title={pinned?'Открепить':'Закрепить'} aria-pressed={pinned} onClick={()=>group.pin(key)}>{pinned?<PinOff size={16} />:<Pin size={16} />}</button>
    <button type="button" aria-label={`${title}: закрыть`} title="Закрыть панель" onClick={()=>{group.close(key);toggleRef.current?.focus();}}><X size={16} /></button>
   </div></header>
   <div className="agent-section-body">{(!lazy || rendered.current) && children}</div>
  </section>
 </>;
}
