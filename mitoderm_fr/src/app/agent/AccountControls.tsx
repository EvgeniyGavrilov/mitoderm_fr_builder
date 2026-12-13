import { UserRound as SectionIcon } from "lucide-react";
import {ChatSection} from "./ChatSection";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Plus, Check } from "lucide-react";

// Только публичные данные: access/refresh tokens не передаются браузеру.
export type CodexAccount = { type: string; email?: string; planType?: string };
export type SavedCodexAccount = {id: string; account: CodexAccount};
export type CodexLogin = { loginId: string; authUrl: string; userCode?: string };

// Не позволяем превратить ссылку входа в исполняемый URL.
function loginURL(value?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && ["auth.openai.com", "chatgpt.com"].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}

export function AccountControls({ account, login, disabled, run, accounts, activeAccountId, pendingLogin, addingAccount }: {
  accounts?: SavedCodexAccount[];
  activeAccountId?: string;
  pendingLogin?: CodexLogin | null;
  addingAccount?: boolean;
  account?: CodexAccount | null;
  login?: CodexLogin | null;
  disabled: boolean;
  run: (action: string, body?: unknown) => Promise<boolean>;
}) {
  const available = accounts ?? (account ? [{id:"default",account}] : []);
  const activeID = activeAccountId ?? "default";
  const active = available.find(item=>item.id===activeID);
  const [selectedID,setSelectedID] = useState(activeID);
  const selected = available.find(item=>item.id===selectedID) ?? active ?? available[0];
  const currentLogin = pendingLogin ?? login;
  const url = loginURL(currentLogin?.authUrl);
  const popup = useRef<Window | null>(null);
  const navigated = useRef<string | null>(null);
  const [fallback, setFallback] = useState(false);

  function closePopup() {
    try { popup.current?.close(); } catch { /* Окно может уже быть закрыто. */ }
    popup.current = null;
    navigated.current = null;
  }

  useEffect(() => () => closePopup(), []);
  useEffect(() => {
    if (account && !addingAccount) closePopup();
  }, [account?.email, account?.type]);
  useEffect(()=>{if (!addingAccount && !currentLogin && available.length>0) closePopup();},[addingAccount,currentLogin?.loginId,available.length]);

  useEffect(() => {
    if (!currentLogin) { setFallback(false); return; }
    if (!url) { closePopup(); return; }
    // После перезагрузки страницы нет ссылки на прежнее окно — сразу даём запасную ссылку.
    if (!popup.current || popup.current.closed) { setFallback(true); return; }
    try {
      if (navigated.current !== currentLogin.loginId) {
        popup.current.location.replace(url);
        navigated.current = currentLogin.loginId;
      }
    } catch {
      closePopup();
      setFallback(true);
      return;
    }
    const timer = window.setTimeout(() => setFallback(true), 5000);
    return () => window.clearTimeout(timer);
  }, [currentLogin?.loginId, url]);

  async function startLogin(add = false) {
    closePopup();
    setFallback(false);
    // Открываем синхронно по клику, до сетевого запроса: иначе браузер блокирует popup.
    try {
      popup.current = window.open("about:blank", "_blank", "popup,width=520,height=720");
      if (popup.current) {
        popup.current.opener = null;
        popup.current.document.title = "Вход в OpenAI";
        popup.current.document.body.textContent = "Подготавливаем вход в OpenAI…";
      }
    } catch { closePopup(); }
    if (!await run(add ? "accounts/add" : "login")) closePopup();
  }

  async function logout() {
    if (await run("logout")) closePopup();
  }
  return <ChatSection icon={SectionIcon} order={2} title="Аккаунт OpenAI" defaultOpen className="agent-account-section"
    collapsedHeader={active ? <AccountAvatar entry={active} label={`Активный аккаунт: ${active.account.email || active.account.type}`}/> : undefined}>
    <div className="agent-connect agent-accounts">
      {available.length>0 && <div className="agent-account-grid" role="group" aria-label="Добавленные аккаунты OpenAI">
        {available.map(entry=><button type="button" className="agent-account-tile" key={entry.id}
          aria-label={`Аккаунт: ${entry.account.email || entry.account.type}`} aria-pressed={selected?.id===entry.id}
          data-active={entry.id===activeID || undefined} onClick={()=>setSelectedID(entry.id)}>
          <AccountAvatar entry={entry}/>{entry.id===activeID && <Check size={12} className="agent-account-active-mark" aria-hidden="true"/>}
        </button>)}
        <button type="button" className="agent-account-tile agent-account-add" aria-label="Добавить аккаунт OpenAI" disabled={disabled || addingAccount || !!currentLogin} onClick={()=>void startLogin(true)}><Plus size={22}/></button>
      </div>}
      {selected && <div className="agent-account-card" aria-label="Данные аккаунта">
        <p>OpenAI: <strong>{selected.account.email || selected.account.type}</strong></p>
        <dl><div><dt>Тип</dt><dd>{selected.account.type}</dd></div>{selected.account.planType && <div><dt>Тариф</dt><dd>{selected.account.planType}</dd></div>}</dl>
        <label className="agent-account-choice"><input type="checkbox" checked={selected.id===activeID} disabled={disabled || addingAccount || !!currentLogin}
          onChange={event=>{if(event.target.checked && selected.id!==activeID)void run("accounts/activate",{accountId:selected.id});}}/>Активный аккаунт</label>
        {selected.id===activeID && <button type="button" disabled={disabled || addingAccount || !!currentLogin} onClick={()=>void logout()}>Выйти из OpenAI</button>}
      </div>}
      {currentLogin ? <>
        {!url ? <p role="alert">Некорректный адрес входа</p> : <>
          <p role="status">{fallback ? "Если окно входа не открылось, воспользуйтесь ссылкой ниже." : "Завершите вход в окне OpenAI. Аккаунт появится здесь автоматически."}</p>
          {currentLogin.userCode && <p>Код входа: <strong>{currentLogin.userCode}</strong></p>}
          {fallback && <a className="agent-login-link" href={url} target="_blank" rel="noopener noreferrer">Открыть вход в OpenAI <ExternalLink size={16} aria-hidden="true"/></a>}
        </>}
        <button type="button" disabled={disabled} onClick={()=>void (addingAccount ? run("accounts/cancel") : logout())}>Отменить вход</button>
      </> : !account && <button type="button" disabled={disabled || addingAccount} onClick={()=>void startLogin()}>Войти в OpenAI</button>}
    </div>
  </ChatSection>;
}

function AccountAvatar({entry,label}:{entry:SavedCodexAccount;label?:string}) {
 const name=entry.account.email || entry.account.type;
 let hue=0;for(const char of entry.id)hue=(hue*31+char.charCodeAt(0))%360;
 return <span className="agent-account-avatar" role="img" aria-label={label ?? name} title={name}
   style={{background:`hsl(${hue} 28% 25%)`,color:`hsl(${hue} 65% 85%)`}}>{name.slice(0,2).toUpperCase()}</span>;
}
