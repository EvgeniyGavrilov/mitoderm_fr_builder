import { L } from "@i18n/localized";
import type { Dictionary } from "@i18n/dictionary";

export const specialistsDictionary = {
  "spec.kicker": L("Find a Specialist", "Найти специалиста", "מצאו מומחה"),
  "spec.title": L(
    "Certified Mitoderm professionals",
    "Сертифицированные специалисты Mitoderm",
    "מומחי Mitoderm מוסמכים",
  ),
  "spec.intro": L(
    "Every specialist below is trained and accredited to deliver authentic Mitoderm protocols. Find a trusted clinic near you and book your consultation.",
    "Каждый специалист ниже обучен и аккредитован для проведения подлинных протоколов Mitoderm. Найдите проверенную клинику рядом и запишитесь на консультацию.",
    "כל מומחה כאן מוכשר ומוסמך להעניק פרוטוקולים מקוריים של Mitoderm. מצאו מרפאה מהימנה בקרבתכם וקבעו ייעוץ.",
  ),
  "spec.search": L(
    "Search by name, clinic or city…",
    "Поиск по имени, клинике или городу…",
    "חיפוש לפי שם, מרפאה או עיר…",
  ),
  "spec.filter.region": L("Region", "Регион", "אזור"),
  "spec.filter.profession": L("Profession", "Профессия", "מקצוע"),
  "spec.filter.all": L("All", "Все", "הכל"),
  "spec.sort.label": L("Sort", "Сортировка", "מיון"),
  "spec.sort.featured": L("Certified first", "Сначала сертифицированные", "מוסמכים תחילה"),
  "spec.sort.name": L("Name A–Z", "Имя А–Я", "שם א׳–ת׳"),
  "spec.sort.city": L("City", "Город", "עיר"),
  "spec.count.one": L("specialist", "специалист", "מומחה"),
  "spec.count.many": L("specialists", "специалистов", "מומחים"),
  "spec.reset": L("Clear filters", "Сбросить фильтры", "נקה סינון"),
  "spec.certified": L("Certified", "Сертифицирован", "מוסמך"),
  "spec.profile": L("View profile", "Профиль", "לצפייה בפרופיל"),
  "spec.none": L(
    "No specialists found. Try another city or country.",
    "Специалисты не найдены. Попробуйте другой город или страну.",
    "לא נמצאו מומחים. נסו עיר או מדינה אחרת.",
  ),
  "spec.join.title": L("Are you a cosmetologist?", "Вы косметолог?", "אתם קוסמטיקאים?"),
  "spec.join.body": L(
    "Join our network of certified professionals and be listed in the official Mitoderm directory.",
    "Вступайте в нашу сеть сертифицированных специалистов и попадите в официальный каталог Mitoderm.",
    "הצטרפו לרשת המומחים המוסמכים שלנו והופיעו במדריך הרשמי של Mitoderm.",
  ),
  "spec.join.cta": L("Apply to join", "Подать заявку", "הגשת בקשה"),
} satisfies Dictionary;

export type SpecialistsKey = keyof typeof specialistsDictionary;
