import { ComponentLayout } from '@app/component-layout/ComponentLayout';
// Пустая секция: AI добавит содержимое и переводы по заданию пользователя.
export function Component({ id }: { id?: string }) {
  return <ComponentLayout><section id={id} className="h-screen" /></ComponentLayout>;
}
import "./Component.css";
