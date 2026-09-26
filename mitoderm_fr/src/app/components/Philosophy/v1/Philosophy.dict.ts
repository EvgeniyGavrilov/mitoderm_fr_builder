import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const philosophyDictionary = {
  "philo.kicker": L("The Mitoderm Philosophy", "Философия Mitoderm", "הפילוסופיה של Mitoderm"),
  "philo.quote": L(
    "We believe beautiful skin is not applied — it is regenerated. Every formula and device is engineered to work with your biology, not against it.",
    "Мы убеждены: красивая кожа не наносится — она регенерируется. Каждая формула и каждое устройство созданы работать вместе с вашей биологией, а не против неё.",
    "אנו מאמינים שעור יפה אינו נמרח — הוא מתחדש. כל פורמולה וכל מכשיר תוכננו לעבוד יחד עם הביולוגיה שלכם, לא נגדה.",
  ),
  "philo.stat.products": L("Signature Products", "Знаковых продукта", "מוצרי דגל"),
  "philo.stat.grade": L("Professional Grade", "Профессиональный уровень", "דרגה מקצועית"),
  "philo.stat.ecosystem": L("Unified Ecosystem", "Единая экосистема", "אקוסיסטם אחד"),
} satisfies Dictionary;

export type PhilosophyKey = keyof typeof philosophyDictionary;
