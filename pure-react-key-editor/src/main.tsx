import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { KeyEditor, type KeyEditorHandle, type Suggestion } from './components';
import './style.css';

const initialSuggestions: Suggestion[] = [
  { id: 'companyName', label: 'Company Name' }, { id: 'agentName', label: 'Agent Name' },
  { id: 'firstName', label: 'First Name' }, { id: 'lastName', label: 'Last Name' },
];
function App() {
  const [value, setValue] = useState('Hi, my name is [agentName]!');
  const [disabled, setDisabled] = useState(false);
  const [blurCount, setBlurCount] = useState(0);
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const editorRef = useRef<KeyEditorHandle>(null);
  return <main>
    <header><span className="eyebrow">REACT + TYPESCRIPT</span><h1>Words, with a little context.</h1>
      <p>Write your opening sentence. Add a key wherever the cursor is.</p></header>
    <section className="card">
      <KeyEditor ref={editorRef} value={value} onChange={setValue} suggestions={suggestions} disabled={disabled}
        onBlur={() => setBlurCount(count => count + 1)} />
      <div className="result"><span className="eyebrow">PLAIN TEXT VALUE</span><pre data-testid="result">{value}</pre></div>
      <div className="actions">
        <button onClick={() => setValue('')}>Clear</button>
        <button onClick={() => setValue('Hi, my name is [agentName]!')}>Reset</button>
        <button onClick={() => setDisabled(flag => !flag)}>{disabled ? 'Enable editor' : 'Disable editor'}</button>
      </div>
    </section>
    <details><summary>Integration controls</summary><div className="actions">
      <button onClick={() => setValue('External\n[companyName] [unknown]')}>Load external value</button>
      <button onClick={() => setSuggestions(items => items.map(item => item.id === 'agentName' ? { ...item, label: 'Renamed Agent' } : item))}>Rename label</button>
      <button onClick={() => setSuggestions(items => items.filter(item => item.id !== 'agentName'))}>Remove agent key</button>
      <button onClick={() => editorRef.current?.insertKey('firstName')}>Insert via ref</button>
      <span data-testid="blur-count">Blur: {blurCount}</span>
    </div></details>
    <footer>Keys stay whole. Your text stays yours.<span>Shift + Enter · New line &nbsp; / &nbsp; Ctrl + Z · Undo</span></footer>
  </main>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
