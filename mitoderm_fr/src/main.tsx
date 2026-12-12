
  import { createRoot } from "react-dom/client";
  import App from "@app/App.tsx";
  import "@styles/index.css";
  import { loadLocalTranslations, reviewMode } from '@i18n/review/store';

  if (reviewMode) document.addEventListener('submit', event => {
    if (event.target instanceof Element && event.target.closest('[data-editor-tools]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  loadLocalTranslations().catch(error => console.error('Translation overrides:', error)).finally(() => {
    createRoot(document.getElementById("root")!).render(<App />);
  });
