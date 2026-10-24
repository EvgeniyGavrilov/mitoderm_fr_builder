import { Component, type ReactNode } from "react";

/** Несовместимые props кандидата не должны закрывать редактор и всё приложение. */
export class ComponentPreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div role="alert" className="min-h-40 p-6">Не удалось показать компонент. Проверьте совместимость параметров блока или выберите другой компонент.</div>
      : this.props.children;
  }
}
