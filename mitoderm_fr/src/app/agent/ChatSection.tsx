import {createContext,useContext,useId,useMemo,useRef,useState,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";

type SectionState = {active: string | null; toggle: (key:string)=>void};
const SectionsContext=createContext<SectionState|null>(null);

/** Состояние принадлежит конкретному чату, не глобальному списку разделов. */
export function ChatSections({children,initialSection="Аккаунт OpenAI"}:{children:ReactNode;initialSection?:string}) {
 const [active,setActive]=useState<string|null>(initialSection);
 const value=useMemo(()=>({active,toggle:(key:string)=>setActive(previous=>previous===key?null:key)}),[active]);
 return <SectionsContext.Provider value={value}>{children}</SectionsContext.Provider>;
}

/** Заголовок — сосед прокручиваемого содержимого, поэтому не исчезает при его прокрутке. */
export function ChatSection({title,children,defaultOpen=false,className="",collapsedHeader,sectionKey,lazy=false}:{title:string;children:ReactNode;defaultOpen?:boolean;className?:string;collapsedHeader?:ReactNode;sectionKey?:string;lazy?:boolean}){
 const group=useContext(SectionsContext);
 const [localExpanded,setExpanded]=useState(defaultOpen);
 const key=sectionKey??title;
 const expanded=group ? group.active===key : localExpanded;
 const rendered=useRef(expanded);
 if(expanded) rendered.current=true;
 const id=useId();
 return <section className={`agent-section ${className}`} aria-label={title} data-expanded={expanded}>
  <button type="button" className="agent-section-toggle" aria-label={title} aria-expanded={expanded} aria-controls={id} onClick={()=>group?group.toggle(key):setExpanded(value=>!value)}>
   <span className="agent-section-title"><span>{title}{!expanded && collapsedHeader ? ":" : ""}</span>{!expanded && collapsedHeader}</span><ChevronDown size={16} className={expanded?"agent-section-chevron agent-section-chevron--open":"agent-section-chevron"} aria-hidden="true"/>
  </button>
  <div id={id} className="agent-section-body" hidden={!expanded}>{(!lazy || rendered.current) && children}</div>
 </section>;
}
