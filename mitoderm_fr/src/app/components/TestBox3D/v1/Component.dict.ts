import type { Dictionary } from '@i18n/dictionary';
import { L } from '@i18n/localized';
export const dictionary = {
  'TestBox3D.loading': L('Loading the V-TECH 3D kit…', 'Загрузка 3D-набора V-TECH…', 'טוען את ערכת V-TECH בתלת־ממד…'),
  'TestBox3D.unavailable': L('V-TECH kit: sleeve, product tray and insert. 3D requires WebGL.', 'Набор V-TECH: пенал, лоток с продуктами и листок. Для 3D необходим WebGL.', 'ערכת V-TECH: שרוול, מגש מוצרים ודף מידע. תצוגת תלת־ממד דורשת WebGL.'),
} satisfies Dictionary;
