import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const cTADictionary = {
  "cta.kicker": L("Become a Partner", "Стать партнёром", "להיות שותף"),
  "cta.title": L("Bring Mitoderm to your clinic", "Mitoderm — в вашу клинику", "הביאו את Mitoderm למרפאה שלכם"),
  "cta.desc": L(
    "Join the professionals redefining skin longevity. Request access to the full catalog, pricing and training.",
    "Присоединяйтесь к профессионалам, меняющим представление о долголетии кожи. Запросите доступ к полному каталогу, ценам и обучению.",
    "הצטרפו למקצוענים שמגדירים מחדש את אריכות הימים של העור. בקשו גישה לקטלוג המלא, למחירים ולהדרכות.",
  ),
  "cta.placeholder": L("Your professional email", "Ваш рабочий e-mail", "האימייל המקצועי שלכם"),
  "cta.button": L("Request Access", "Запросить доступ", "בקשת גישה"),
  "cta.sending": L("Sending…", "Отправка…", "שולח…"),
  "cta.thanks": L(
    "Thank you — our team will be in touch shortly.",
    "Спасибо — наша команда скоро свяжется с вами.",
    "תודה — הצוות שלנו ייצור איתכם קשר בקרוב.",
  ),
} satisfies Dictionary;

export type CTAKey = keyof typeof cTADictionary;
