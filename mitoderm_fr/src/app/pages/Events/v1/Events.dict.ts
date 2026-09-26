import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const eventsDictionary = {
  "events.kicker": L("Events", "События", "אירועים"),
  "events.title": L(
    "Where science meets practice",
    "Там, где наука встречается с практикой",
    "במקום שבו המדע פוגש את הפרקטיקה",
  ),
  "events.intro": L(
    "Join Mitoderm masterclasses, certifications and summits around the world. Learn directly from our experts and connect with a global community of professionals.",
    "Посещайте мастер-классы, сертификации и саммиты Mitoderm по всему миру. Учитесь напрямую у наших экспертов и общайтесь с мировым сообществом профессионалов.",
    "הצטרפו למאסטרקלאסים, הסמכות וכנסים של Mitoderm ברחבי העולם. למדו ישירות מהמומחים שלנו והתחברו לקהילה גלובלית של מקצוענים.",
  ),
  "events.upcoming": L("Upcoming Events", "Ближайшие события", "אירועים קרובים"),
  "events.past": L("Past Events", "Прошедшие события", "אירועים שהיו"),
  "events.status.open": L("Registration Open", "Регистрация открыта", "ההרשמה פתוחה"),
  "events.status.soldout": L("Sold Out", "Мест нет", "אזל"),
  "events.reserve": L("Reserve a Seat", "Забронировать место", "שריון מקום"),
  "events.waitlist": L("Join Waitlist", "В лист ожидания", "לרשימת המתנה"),
  "events.registered": L("You're registered — see you there!", "Вы зарегистрированы — до встречи!", "נרשמתם — נתראה שם!"),
} satisfies Dictionary;

export type EventsKey = keyof typeof eventsDictionary;
