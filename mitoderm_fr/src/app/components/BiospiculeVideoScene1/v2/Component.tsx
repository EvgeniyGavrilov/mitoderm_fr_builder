import { useState, type FormEvent } from 'react';
import { Menu, X } from 'lucide-react';
import birthdayIcon from './assets/benefit-birthday.svg';
import drawIcon from './assets/benefit-draw.svg';
import zoomIcon from './assets/benefit-zoom.svg';
import preenIcon from './assets/benefit-preen.svg';
import { ComponentLayout } from '@app/component-layout/ComponentLayout';
import { EditableText } from '@app/versioning/EditableText';
import { EditableInput } from '@app/versioning/EditableInput';
import { useLang, type Lang } from '@i18n/i18n';
import './Component.css';
import cardLogo from './assets/mitocard-logo.webp';

const key = (name: string) => `MitoCard.${name}`;
const benefits = [{ name: 'birthday', icon: birthdayIcon }, { name: 'draw', icon: drawIcon }, { name: 'zoom', icon: zoomIcon }, { name: 'preen', icon: preenIcon }];
const fields = [
  { name: 'firstName', autoComplete: 'given-name', maxLength: 100 },
  { name: 'lastName', autoComplete: 'family-name', maxLength: 100 },
  { name: 'phone', type: 'tel', autoComplete: 'tel', maxLength: 40 },
  { name: 'email', type: 'email', autoComplete: 'email', maxLength: 254 },
  { name: 'birth', type: 'date' },
  { name: 'clinic', autoComplete: 'organization', maxLength: 200 },
  { name: 'social', type: 'url', optional: true, maxLength: 2048 },
  { name: 'address', autoComplete: 'street-address', maxLength: 500 },
];
type SubmissionState = 'idle' | 'submitting' | 'success' | 'error';

async function submitApplication(event: FormEvent<HTMLFormElement>, setStatus: (status: SubmissionState) => void) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? '');
  setStatus('submitting');
  try {
    const response = await fetch('/ui-builder/mitocard/application', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: text('firstName'), lastName: text('lastName'), phone: text('phone'), email: text('email'),
        birth: text('birth'), clinic: text('clinic'), social: text('social'), address: text('address'),
        consent: data.has('consent'), marketing: data.has('marketing'), companyWebsite: text('companyWebsite'),
      }),
    });
    if (!response.ok) throw new Error('delivery failed');
    const result = await response.json();
    if (result?.ok !== true) throw new Error('unexpected delivery response');
    form.reset();
    setStatus('success');
  } catch {
    setStatus('error');
  }
}

export function Component({ id }: { id?: string }) {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(3000);
  const [status, setStatus] = useState<SubmissionState>('idle');
  const points = Math.floor(amount / 100);
  const anchor = (name: string) => `${id || 'mitocard'}-${name}`;
  const languages = <div className="mitocard-b6__languages" aria-label="Language">{(['ru', 'he', 'en'] as Lang[]).map(code => <button key={code} type="button" onClick={() => setLang(code)} aria-pressed={lang === code}>{code.toUpperCase()}</button>)}</div>;
  const nav = <><EditableText as="a" href={`#${anchor('benefits')}`} onClick={() => setOpen(false)} translationKey={key('privileges')} /><EditableText as="a" href={`#${anchor('calculator')}`} onClick={() => setOpen(false)} translationKey={key('calculator')} /><EditableText as="a" href={`#${anchor('registration')}`} onClick={() => setOpen(false)} translationKey={key('registration')} /></>;
  return <ComponentLayout><section id={id} className="mitocard-b6">
    <header className="mitocard-b6__header">{languages}<a href="/" className="mitocard-b6__logo">MITODERM</a><button className="mitocard-b6__menu-button" type="button" aria-label={t(key(open ? 'close' : 'menu'))} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></header>
    {open && <nav className="mitocard-b6__mobile-nav">{nav}{languages}<EditableText as="a" className="mitocard-b6__button" href={`#${anchor('registration')}`} onClick={() => setOpen(false)} translationKey={key('join')} /></nav>}
    <div className="mitocard-b6__hero"><EditableText as="p" className="mitocard-b6__eyebrow" translationKey={key('hello')} /><h1>MitoCard</h1><EditableText as="h2" translationKey={key('subtitle')} /><EditableText as="p" className="mitocard-b6__hero-copy" translationKey={key('intro')} /><div className="mitocard-b6__card-wrap"><div className="mitocard-b6__seal"><EditableText as="span" translationKey={key('noFees')} /><small>◇<br />31.12.2027</small></div><div className="mitocard-b6__card" dir="ltr"><div className="mitocard-b6__card-face"><div className="mitocard-b6__card-top"><img className="mitocard-b6__card-logo" src={cardLogo} alt="MITODERM" /><span className="mitocard-b6__contactless" aria-hidden="true" /></div><div className="mitocard-b6__card-title"><strong>MitoCard</strong><span className="mitocard-b6__card-rule" aria-hidden="true" /><EditableText as="small" translationKey={key('cardTagline')} /></div></div></div></div><EditableText as="a" className="mitocard-b6__button" href={`#${anchor('registration')}`} translationKey={key('join')} /><EditableText as="p" className="mitocard-b6__hero-note" translationKey={key('free')} /></div>
    <div className="mitocard-b6__light" id={anchor('benefits')}><EditableText as="p" className="mitocard-b6__eyebrow" translationKey={key('privileges')} /><EditableText as="h2" className="mitocard-b6__heading" translationKey={key('benefits')} /><div className="mitocard-b6__cashback"><div className="mitocard-b6__cashback-intro"><div className="mitocard-b6__cashback-rate"><div className="mitocard-b6__percent">5%</div><EditableText as="p" className="mitocard-b6__eyebrow" translationKey={key('cashback')} /></div><div className="mitocard-b6__cashback-description"><EditableText as="h3" translationKey={key('cashbackTitle')} /><EditableText as="p" translationKey={key('cashbackText')} /></div></div><div className="mitocard-b6__calculator" id={anchor('calculator')}><div className="mitocard-b6__calculator-controls"><div className="mitocard-b6__calculator-heading"><div><EditableText as="h3" translationKey={key('calculate')} /><EditableText as="p" translationKey={key('choose')} /></div><label htmlFor={anchor('amount')}><EditableText as="span" translationKey={key('amount')} /><strong>{amount.toLocaleString(lang)} ₪</strong></label></div><div className="mitocard-b6__presets">{[1000, 3000, 5000, 10000].map(value => <button type="button" key={value} onClick={() => setAmount(value)} aria-pressed={amount === value}>{value.toLocaleString(lang)} ₪</button>)}</div><input id={anchor('amount')} type="range" min="500" max="20000" step="100" value={amount} onChange={e => setAmount(Number(e.target.value))} /><div className="mitocard-b6__range-labels" aria-hidden="true"><span>500 ₪</span><span>20 000 ₪</span></div></div><div className="mitocard-b6__result"><EditableText as="span" className="mitocard-b6__result-label" translationKey={key('receive')} /><div className="mitocard-b6__result-points"><strong>{points}</strong> <EditableText as="span" translationKey={key('points')} /></div><div className="mitocard-b6__result-value">(= <b>{points * 5} ₪</b> <EditableText as="span" translationKey={key('nextPurchase')} />)</div></div></div></div><div className="mitocard-b6__benefits">{benefits.map(({name, icon}) => <div key={name}><span className="mitocard-b6__benefit-icon"><img src={icon} alt="" /></span><EditableText as="p" translationKey={key(name)} /></div>)}</div></div>
    <div className="mitocard-b6__registration" id={anchor('registration')}>
      <EditableText as="p" className="mitocard-b6__eyebrow" translationKey={key('registration')} />
      <EditableText as="h2" className="mitocard-b6__heading" translationKey={key('registrationTitle')} />
      <EditableText as="p" translationKey={key('registrationIntro')} />
      <div className="mitocard-b6__form">
        <div className="mitocard-b6__form-heading"><EditableText as="h3" translationKey={key('form')} /><EditableText as="p" translationKey={key('required')} /></div>
        <form onSubmit={event => void submitApplication(event, setStatus)} aria-busy={status === 'submitting'}>
          <div className="mitocard-b6__fields">{fields.map(field => <label className={`mitocard-b6__field mitocard-b6__field--${field.name}`} key={field.name}>
            <span className="mitocard-b6__field-label"><EditableText as="span" translationKey={key(field.name)} />{!field.optional && <b aria-hidden="true"> *</b>}</span>
            <span className="mitocard-b6__field-control"><EditableInput name={field.name} type={field.type || 'text'} autoComplete={field.autoComplete} maxLength={field.maxLength} required={!field.optional} placeholderKey={field.name === 'birth' ? undefined : key(`${field.name}Placeholder`)} aria-describedby={field.name === 'birth' ? anchor('birth-hint') : undefined} /></span>
            {field.name === 'birth' && <EditableText as="small" id={anchor('birth-hint')} className="mitocard-b6__field-hint" translationKey={key('birthHint')} />}
          </label>)}</div>
          <label className="mitocard-b6__trap" aria-hidden="true">Website<input name="companyWebsite" type="text" tabIndex={-1} autoComplete="off" /></label>
          <div className="mitocard-b6__consents">
            <label className="mitocard-b6__check"><input name="consent" type="checkbox" required /><EditableText as="span" translationKey={key('consent')} /><b aria-hidden="true">*</b></label>
            <label className="mitocard-b6__check"><input name="marketing" type="checkbox" /><EditableText as="span" translationKey={key('marketing')} /></label>
          </div>
          <button className="mitocard-b6__button" type="submit" disabled={status === 'submitting'}><EditableText as="span" translationKey={key(status === 'submitting' ? 'submitting' : 'submit')} /><span aria-hidden="true">→</span></button>
          {status !== 'idle' && <EditableText as="p" className="mitocard-b6__form-status" data-state={status} role="status" translationKey={key(status)} />}
        </form>
      </div>
    </div>
    <footer className="mitocard-b6__footer"><div className="mitocard-b6__footer-inner"><div className="mitocard-b6__diamond" aria-hidden="true"><span /></div><EditableText as="p" className="mitocard-b6__footer-disclaimer" translationKey={key('disclaimer')} /><nav className="mitocard-b6__footer-nav"><EditableText as="button" type="button" disabled translationKey={key('clubTerms')} /><span aria-hidden="true" /><EditableText as="button" type="button" disabled translationKey={key('cardStatus')} /></nav><div className="mitocard-b6__footer-rule" aria-hidden="true" /><div className="mitocard-b6__footer-brand" dir="ltr"><span>MITODERM</span><span aria-hidden="true">•</span><span>MitoCard</span></div><EditableText as="p" className="mitocard-b6__footer-copyright" translationKey={key('copyright')} /></div></footer>
  </section></ComponentLayout>;
}
