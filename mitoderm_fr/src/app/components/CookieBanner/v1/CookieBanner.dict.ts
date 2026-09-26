import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const cookieBannerDictionary = {
  "cookie.title": L("Cookies & analytics", "Cookies и аналитика", "קובצי Cookie ואנליטיקה"),
  "cookie.body": L(
    "We use strictly necessary cookies to run the site, and analytics only if you accept. You can change your mind at any time.",
    "Строго необходимые cookies нужны для работы сайта, аналитика — только с вашего согласия. Решение можно изменить в любой момент.",
    "אנו משתמשים בקובצי Cookie הכרחיים להפעלת האתר, ובאנליטיקה רק אם תאשרו. תוכלו לשנות את הבחירה בכל עת.",
  ),
  "cookie.accept": L("Accept", "Принять", "אישור"),
  "cookie.decline": L("Decline", "Отклонить", "דחייה"),
  "cookie.read": L("Read the privacy notice", "Уведомление о конфиденциальности", "קראו את הודעת הפרטיות"),
} satisfies Dictionary;

export type CookieBannerKey = keyof typeof cookieBannerDictionary;
