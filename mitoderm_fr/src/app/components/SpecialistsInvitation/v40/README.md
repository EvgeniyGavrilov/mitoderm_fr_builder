# Исправление источника фона в v40

Park3Med удалена из импортов материала: зимний парк из примера не относится
к нашей сцене и оставался виден даже при refractionRatio=1.
Вместо CubeTexture используется HalfFloat WebGLRenderTarget с реальным кадром
сцены, снятым той же камерой при скрытых буквах. Шейдер выбирает его по
координатам gl_FragCoord / drawingBufferSize без сдвига UV или увеличения.
Таким образом, нулевое искажение показывает тот же фон в тех же пикселях.

captureBackground вызывается перед основным render на существующем RAF.
При resize используется физический размер drawing buffer; текстура не создаётся
заново. try/finally восстанавливает видимость букв, render target, viewport и scissor
даже при ошибке. dispose освобождает target. Это один дополнительный проход сцены
на кадр; внешний фон или дополнительные Light не используются.

Цвет фона уже освещён сценой, поэтому прожектор применяется только к свечению
граней. HDR-кадр обрабатывается общим tone mapping однократно при финальном выводе.
Контуры, включение через секунду и слабые тени сохранены. Начальное стекло при
нулевом искажении может сливаться с фоном до включения контуров.

Проверены захват реальной сцены, восстановление состояния renderer при ошибке,
освобождение target и прежние контракты. Изолированная сцена проверена в Chrome
1440×900. Полная React-секция и мобильный экран в браузере не проверены.

# v40: почти минимальное искажение

refractionRatio=0.9998 вместо 0.985: отношение почти равно единице и направление
луча практически сохраняется. Амплитуда изгиба лицевых нормалей снижена ещё
в 10 раз, с 0.25 до 0.025. Формы, размеры, фаски, карты окружения, единственный
прожектор, слабые тени и подсветка контуров остаются прежними.

Тест проверяет малое угловое отклонение проходящего луча на лицевых поверхностях
(менее 0.0002 радиана), дополнительно к остальным контрактам букв.
Браузерная проверка текущей настройки не выполнена. v39 и index/default не меняются.

# v39: единственный прожектор и более слабое преломление

Буквы сохраняют MeshBasicMaterial и карту Park3Med, но результат преломления
и подсветки граней теперь умножается в шейдере на освещённость от фактического
SpotLight конверта. welcome.setSceneLight получает его мировые положение,
направление, цвет, яркость, конус, penumbra, decay и дальность. Учитываются
расстояние и край конуса; при intensity=0 весь текст гаснет. Отдельных Light
в буквах нет. Параметры синхронизируются при инициализации и каждом setLight.
Это локальная адаптация Basic-шейдера для зависимости карты окружения от одного
источника; собственная карта остаётся фотографическим изображением из примера.

refractionRatio повышен до 0.985 (ближе к 1 — меньше искажение), амплитуда
изгиба нормалей снижена с 0.88 до 0.25. Сетка, размер, контуры букв и слабые тени
сохранены. Левое меню регулирует цвет/яркость/рассеивание граней, но их итоговая
видимость также зависит от единственного прожектора. Включение после 1s сохранено.

115 тестов версии проверяют слабое преломление и передачу реального света,
включая выключение. Изолированная надпись проверена снимком Chrome 1440×900;
полная React-секция и мобильная анимация не проверены. Сборка успешна.
v38 и index/default этой задачей не изменяются.

# v38: подход материала из webgl_effects_stereo

Основа материала теперь совпадает с официальным примером: MeshBasicMaterial,
color=white, CubeRefractionMapping и refractionRatio=0.95, стандартные MultiplyOperation
и reflectivity=1. Используются шесть оригинальных локальных JPEG Park3Med;
источник и автор указаны в assets/Park3Med/SOURCE.md. Для стоящих низко букв
панорама повёрнута по X на -0.3, чтобы в преломлении был виден горизонт с деталями.
Материал использует цвет панорамы и не зависит от общего прожектора сцены,
как в самом примере. toneMapped=false сохраняет видимость карты без общего ACES.

Удалены Phong, альфа-смешивание и захват тёмной сцены CubeCamera.
Геометрия сохраняет контуры Rubik, высоту, ширину и размещение на полу.
TessellateModifier уплотняет сетку, glassNormals.ts плавно меняет нормали лицевых
поверхностей по расстоянию до внешних/внутренних контуров: аналог кривизны сфер
для плоских букв, без изменения силуэта. Это позволяет карте преломляться
по всей площади глифа. O сохраняет настоящее отверстие.

Подсветка контуров (включая внутренний O) добавляется локально в Basic-шейдер
после выборки envMap. Геометрическая проволока исключена из рендера, её прежняя
карта свечения сохранена. Задержка 1s и плавное включение за 0.6s, настройки
слева и слабая alpha-dither тень сохранены. Пятен света под буквами нет.

Все текстуры и материалы освобождаются при dispose. Загрузка карты вызывает
перерисовку, в том числе при reduced motion; поздняя загрузка после dispose
не будит сцену. Добавление Park3Med увеличивает локальные ресурсы примерно на 1MB.
Тесты проверяют точный базовый материал, источники шести граней, нормали,
контуры, включение и очистку. Исходное стекло и свечение проверены в изолированной
сцене Chrome 1440×900. Полная React-секция и мобильная геометрия не проверены.

# v37: WELCOME на полу непосредственно под конвертом

Надпись центрирована по X конверта, стоит на STAGE_FLOOR_Y=-2.65 и размещена
слегка впереди него (Z=0.35). Ширина ограничена 4.5×1.08=4.86 единицы:
примерно на 8% шире самого конверта, с уменьшением на узких экранах.
Прежние 16px и крупная ширина 9.5 отменены. Формы букв, стекло, нити и меню сохранены.

Стекло пишет глубину и castShadow=true: буквы отбрасывают реальные силуэтные
тени от прожектора на пол и receiveShadow-частицы. Прозрачный InstancedMesh
золота пола рисуется раньше букв (renderOrder=-1), поскольку сортировка центра
всего mesh не отражает глубину каждой из 11520 частиц. Нити сохраняют собственный
порядок отрисовки и depth test. Прозрачность стекла не убрана.

Тесты проверяют ширину, опору на пол, передний план, shadow/depth-флаги и порядок
частиц. Браузерная проверка текущего размещения и теней не выполнена.
Другие версии и index/default не изменяются.

# v36: отдельные меню общего и внутреннего света

В правом верхнем углу — прежний LightControls для прожектора сцены с сохранением,
позиционированием, Diffuse/Focused и Spectrum. В левом — TextLightControls для
нитей и подсветки стеклянного текста. Меню текста раскрыто по умолчанию,
его можно свернуть обычным summary. Обе панели доступны только авторизованному
редактору; на узком экране располагаются одна под другой с ограничением высоты.

textLightSettings.ts: intensity=0..2, glow=0..2, diffusion=0.008..0.12, color=HEX.
Это отдельное состояние React и метод EnvelopeScene.setTextLight (опциональный
для совместимости). Оно не попадает в setLight или запрос сохранения прожектора.
Настройки текста живут до remount/перезагрузки; интерфейс явно сообщает об этом.
Сброс слева восстанавливает только DEFAULT_TEXT_LIGHT, справа — сохранённый свет.

welcomeGlass.setTextLight обновляет цвет и яркость нитей, цвет и силу emissive
каждой буквы и ширину локальной засветки. При intensity=0 нити скрыты и emissive=0.
filament.ts хранит расстояния до проволоки и пересчитывает только данные glow-текстуры
при смене diffusion; геометрии и GPU-текстуры не пересоздаются. Дополнительные
источники света не добавляются, преломление и внешние тени сохранены.

Проверки: отдельные контуры меню и авторизация, EN/RU/HE, независимые вызовы
реальной React-секции, отключение свечения и изменение diffusion без пересоздания.
Браузерная проверка двух панелей и визуального свечения не выполнена.
v35, index/default и назначение версии не изменяются этой задачей.

# v35: редактор коррекции света слева

LightControls остаётся доступным только при авторизации и включённом режиме
редактирования. Панель размещена в левом верхнем углу секции через локальный
класс mito-envelope--v35, включая RTL. Ширина ограничена экраном, высота — viewport,
длинное содержимое прокручивается. Положение и направление свёрнуты отдельно.

Новые пресеты: рассеянный свет (beam=65, softness=1), направленный (25/0.15).
Спектр: приблизительные RGB-пресеты 2700/4500/6500/9000 K; это подбор оттенка,
не физическая спектральная симуляция. Произвольный color picker сохранён.
Интенсивность, ширина луча, мягкость, направление, расстояние, сброс и сохранение
используют прежний LightSettings и backend-контракт, без новых полей или storage.

Мягкость теперь меняет penumbra и радиус PCF-фильтра тени (0.5–6).
В сцене выбран PCFShadowMap, поскольку PCFSoftShadowMap игнорирует shadow.radius.
Количество источников, геометрия и нити букв не меняются.
Новые подписи EN/RU/HE в локальном словаре. Тесты проверяют пресеты, оттенки,
переводы, применение к тени и сохранение цвета через существующий запрос.
Браузерная проверка панели и эффекта рассеивания не выполнена.

# v34: мягкие золотые нити внутри плоских букв

filament.ts строит тонкую проволоку по смещённому внутрь внешнему контуру
каждого настоящего глифа Rubik. Кандидаты проверяются на попадание в контур
и исключение отверстий. Узкие острые участки разделяют нить на короткие секции,
чтобы она не пересекала пустоты. Нити расположены между передней и задней
гранями, сохраняют масштаб и координаты соответствующей буквы.

Нить: MeshBasicMaterial золотого оттенка, toneMapped=true, opacity=0.9,
радиус 0.0023 в координатах шрифта. Локальная DataTexture хранит мягкую засветку
стекла около нити; отдельный материал каждой буквы использует emissiveMap,
золотой emissive и intensity=0.45. Реальные PointLight не добавляются: засветка
принадлежит стеклу и не освещает пол/конверт. Захват преломления исключает
буквы вместе с нитями. Все геометрии, материалы и текстуры освобождаются.

Высоты и формы плоских букв, преломление, тени и общий прожектор сохранены.
Тесты проверяют нахождение нити внутри глифа и между гранями, золотой оттенок,
наличие карты локальной засветки и прежние контракты букв. Изолированная надпись
проверена снимком Chrome 1440×900; полная React-секция и мобильное отображение
в браузере не проверены. Ни v33, ни index/default этой задачей не изменяются.

# v33: плоская стеклянная надпись WELCOME

welcomeGlass.ts строит семь букв из настоящих контуров локального Rubik SemiBold
через FontLoader.generateShapes и ExtrudeGeometry. Каждая буква имеет видимую
высоту 1.75, базовую линию Y=0 и исходные пропорции ширины. Глубина=0.045,
тонкая фаска=0.006/0.012. Трубки и самостоятельно нарисованные формы удалены.

Приём преломления взят из официального examples/webgl_effects_stereo.html:
CubeRefractionMapping и refractionRatio=0.95. MeshPhongMaterial вместо исходного
MeshBasicMaterial сохраняет реакцию на единственный SpotLight и receiveShadow.
opacity=0.72, reflectivity=0.8, MixOperation; emissive и собственных источников нет.
Кубическая карта снимает реальную сцену (128px), надпись исключена из захвата.
Захват обновляется при resize/изменении света/восстановлении WebGL и до 4 раз/сек
во время открытия, включая финальную позу. Это дополнительные шесть рендеров
при обновлении карты; фоновый постоянный захват не выполняется.

Положение остаётся за конвертом, Z=-1.2 и выравнивание оснований по полу (Y=-2.65). Текст принимает реальные тени;
движение источника естественно меняет их положение. Масштаб подстраивается под
проекцию камеры. dispose освобождает геометрии, материал и cube render target.
Контракт сцены/React секции и единственный регулируемый свет сохранены.

Тесты проверяют высоту и пропорции букв, отверстие O, малую глубину, материал,
пять ширин экрана, исключение из захвата с восстановлением видимости при ошибке
и геометрическое попадание в тень конверта. Изолированная сцена с конвертом,
полом и сохранённым светом проверена снимком Chrome 1440×900. Полная React-секция,
мобильная сцена и интерактивная анимация в браузере не проверены.

# v32: слегка приоткрытый конверт

В начальной позе клапан отклонён на 12° (π/15). По нажатию прежняя плавная
анимация продолжает открытие с этого угла до π без скачка. Карточка, камера,
частицы и конечная поза не изменены. Тест проверяет начальный угол,
непрерывность и монотонное открытие до прежнего конечного положения.

# Неповторяющиеся пролёты частиц

particleFlight.ts отдельно задаёт полёт частицы: sample(seconds) возвращает
положение в цикле и параметры траектории. При каждом проходе пола выбираются
новые X, длительность, вращение, амплитуда и частота покачивания и бликов.
Начальные высоты, глубины, размеры и задержки появления независимы; начальный
seed случаен для новой сцены и не меняется при resize. Глубина частицы сохраняется,
включая замедление дальнего плана до 4 раз. Переход цикла скрыт существующим
уменьшением у пола и верхнего края. Результат зависит от времени, а не FPS;
тесты используют явный seed и проверяют также большие шаги времени и перемотку.

# Скорость падения зависит от глубины

Длительность пролёта умножается на 1 + 3 × (4.5 − Z) / 10.5:
на переднем плане сохраняется прежняя скорость, на самом дальнем плане цикл
до четырёх раз длиннее. Индивидуальные различия скорости и блики сохранены.
Тест сравнивает среднее вертикальное смещение дальних и ближних частиц.

# Коррекция золотого цвета надписи

Яркая HDR-карта отражений удалена. Надпись освещается существующими источниками
сцены: тёплый золотой оттенок материала, metalness 0.85, roughness 0.22.
Clearcoat снижен до 0.25, чтобы белый блик покрытия не перекрывал золотой цвет.
Умеренное самосвечение 0.12 сохраняет читаемость вне блика, как в прежней версии.

# v30: отражения полированного золота на конверте

Надпись MITODERM на конверте использует metalness=1, roughness=0.12 и clearcoat.
Локальная процедурная HDR-карта с контрастными световыми полосами проходит PMREM
и назначается только материалу надписи. Отражения зависят от направления взгляда
и поворота конверта; самосвечение снижено до 0.025. Существующие источники света
также продолжают действовать на физический материал. Фон и остальные материалы
сцены не получают новую environment map. Форма и её градиент не изменены.
При создании освобождаются исходная HDR-карта и PMREMGenerator, а при dispose —
render target отражений вместе с остальными ресурсами сцены.

# Равномерное распределение и индивидуальное проявление

Частицы снова заполняют всю ширину и высоту объёма, сохраняя глубину сцены.
Каждая частица начинает проявляться со своей задержкой между первой и третьей
секундой и плавно набирает непрозрачность за 2 секунды. Все видимы к пятой секунде;
единого появления пачкой нет. Индивидуальная прозрачность передаётся через
InstancedBufferAttribute в физический материал; свет и металлические блики сохранены.
Depth test включён, depthWrite отключён для корректного перекрытия полупрозрачных
частиц с конвертом. При reduced motion позиции неподвижны, проявление продолжается.

# Плавное проявление в верхней середине

После секундной задержки частицы плавно проявляются за 2 секунды (smoothstep).
Начальное распределение занимает верхнюю часть объёма, а горизонтальный диапазон
сужен к центру; далее частицы продолжают падать до пола по прежнему циклу.
Во время проявления transparent=true и depthWrite=false, после него используется
непрозрачный материал. Даже при reduced motion RAF работает на время проявления,
но позиции и переливы остаются неподвижными. Начиная с третьей секунды fade завершён.

# v29: падающее золото появляется через секунду

Падающие частицы сразу распределены по всему объёму секции; первая эмиссия
сверху больше не задерживается. Первую секунду mesh скрыт и opacity=0, после
секунды opacity=1 и используется непрозрачный материал. Частицы продолжают
медленно падать с прежними отражениями и глубиной.
update(motionSeconds, elapsedSeconds?) разделяет движение и время появления:
при reduced motion статичные частицы тоже появляются через секунду.
Однократный таймер будит остановленный RAF и очищается при dispose.
Пол и его статичные частицы сохраняют существующее поведение.

# Более плотное золото с переливами

На полу 11520 хлопьев: в четыре раза больше первоначальных 2880, сетка 80×144.
Позиции и повороты статичны. update(seconds, spotlight) меняет только цветовые
instance buffers: часть хлопьев ловит плавные блики с разными фазами, остальные
сохраняют исходный оттенок. Интенсивность бликов зависит от конуса, полутени,
дальности и яркости реального прожектора; вне конуса мерцания нет.
Emissive отключён: освещение и тени обрабатывает физический материал.
Используется существующее время сцены: скрытая вкладка и reduced motion
останавливают переливы вместе с падающими частицами. Размеры и opacity сохранены.

# v28: статичное золото на полу

floorGold.ts создаёт 2880 неподвижных хлопьев одним InstancedMesh на всей плоскости
пола 28×52. Распределение равномерное со случайным смещением внутри ячеек 40×72;
размер, поворот и оттенок каждого хлопья случайны. Материал соответствует падающему
золоту: metalness 0.88, clearcoat 1, opacity 0.45. Частицы лежат на 0.003 единицы
над поверхностью, получают тени и реагируют на существующий свет.
Позиции генерируются только при создании сцены, без обновления в RAF или resize.
createFloorGold(floor, random?) возвращает mesh и dispose(); освобождает instance
buffers, геометрию и материал до общей очистки сцены. Падающие частицы сохранены.

# Небольшое отдаление камеры

Камера снова анимируется: максимальный отход — 1.2 единицы вместо прежних 5.4.
Кривая плавно следует подъёму и возвращается в исходную позицию при посадке.
Позиция камеры обновляется до расчёта высоты карточки, сохраняя зазор 6 CSS-пикселей
над основанием клапана в текущей проекции. Тесты проверяют ограничение движения,
плавность, возврат камеры и зазор при максимальном отдалении.

# Текущая высота подъёма

Камера неподвижна. Нижний край карточки на пике подъёма находится ровно
на 6 CSS-пикселей выше основания клапана (ось Y=1.4). getCardExtractionHeight
переводит экранный зазор в координаты сцены через текущую проекцию камеры.
Высота пересчитывается при изменении viewport; подъём заканчивается к началу
приближения (55% времени). Клапан остаётся в обычном открытом положении.
Тесты проверяют экранный зазор на пяти ширинах и двух высотах viewport.

# v27: камера ближе, подъём ниже

Подготовленная версия основана на v25. Подъём уменьшен с 4.45 до 4.32 единицы,
максимальное отдаление камеры — с 6.6 до 5.4 (примерно на 18%).
Переходы фаз перекрываются: приближение начинается на 55% времени,
подъём заканчивается на 58%, снижение начинается на 70% (середина приближения),
вынос вперёд заканчивается на 85%. Промежуточных остановок нет, посадка
растянута на последние 30% времени для более мягкого завершения. Нижний край карточки по-прежнему проходит выше
полностью открытого клапана без дополнительного загиба. Финальное совмещение
с формой и пропорции карточки сохранены.

# v25: постоянные пропорции карточки

cardAlignment.ts сохраняет соотношение сторон измеренной DOM-формы на всех фазах,
включая закрытый конверт. Высота задаёт единый масштаб, ширина вычисляется из неё
и пропорций формы; при посадке обе оси меняются пропорционально. Сброс ширины
к фиксированному значению в RAF удалён. Траектория и небольшой размер внутри
конверта сохранены; финальные четыре угла совпадают с DOM-формой.
Тесты проверяют 101 фазу для пяти ширин экрана и трёх высот локализованной формы.

## Форма видна во время выхода карточки

cardFace.ts рисует текущую локализованную DOM-форму в CanvasTexture на лицевой
стороне 3D-карточки (+Z). Тексты, шрифты, размеры, градиент логотипа и линии полей
берутся из измеренной формы. Текстура обновляется при изменении текста, resize
и загрузке шрифтов; MutationObserver и текстура освобождаются при dispose.
Лицевая сторона использует MeshBasicMaterial для сохранения цветов формы;
боковые стороны и оборот сохраняют материал бумаги и тени.
Форма видна с момента появления карточки из-за конверта. DOM-поля остаются
disabled и скрыты от accessibility tree до onSettled; после него работают ввод
и прежний перевод фокуса. Без WebGL сохраняется существующее раскрытие DOM-формы.

## Конверт поворачивается к курсору

pointerTilt.ts добавляет сглаженный поворот закрытого конверта по координатам мыши
внутри секции: yaw до 0.14 rad, pitch до 0.09 rad. update(deltaSeconds, enabled)
использует существующий RAF сцены и независимое от частоты кадров затухание.
При уходе указателя, pointercancel, потере фокуса окна и открытии цель сбрасывается.
Панель света, касания и reduced motion не включают поворот. dispose() снимает
обработчики. Карточка наследует ориентацию конверта через существующий applyEnvelopePose;
камера, частицы и DOM-форма не поворачиваются. Публичный API секции не меняется.

## Объёмное падающее золото

420 мелких вращающихся хлопьев в одном InstancedMesh. goldParticles.ts предоставляет
update(seconds), resize(), mesh и dispose(); цикл пролёта занимает 32–58 секунд.
При запуске объём пустой: первая эмиссия каждого хлопья отложена, частицы
постепенно входят сверху. После первого пролёта поток повторяется непрерывно.
Частицы находятся в мировом пространстве Z=-6…4.5 перед конвертом и позади него.
Depth test/write сохраняют перекрытия геометрией и перспективу при движении камеры.
resize() обновляет границы объёма по проекции камеры, обычный update не привязывает
частицы к камере. Нижняя граница не проходит сквозь пол; у границ хлопья плавно
уменьшаются, скрывая момент повторного появления сверху.
Металлический материал с clearcoat отражает существующие источники света;
плавные золотистые блики дополняют отражения. DOM-форма остаётся поверх декора.
Сцена использует свой RAF: скрытая вкладка и потеря WebGL-контекста останавливают
цикл, reduced motion оставляет частицы неподвижными. При dispose освобождаются
instance buffers, геометрия, материал и обработчик настройки движения.
Без WebGL сохраняется прежний доступный DOM-конверт без эффекта частиц.

## Предыдущая геометрия: карточка внутри плоского конверта

Бумажные детали в закрытом положении лежат в одной плоскости Z=0.
Общий контур корпуса: X=-2.25…2.25, Y=-1.4…1.4. Задник и подкладка
не выступают над верхними углами. Ось клапана зафиксирована в (0,1.4,0).
Разнесения деталей по глубине, торцевых вставок и превышения задника нет.

Порядок наложения непрозрачных поверхностей: задник → чёрная подкладка → левая
стенка → правая стенка → нижняя стенка → клапан. Для копланарных поверхностей
используются renderOrder и polygonOffsetUnits, depthTest/depthWrite включены.
Они меняют порядок растеризации, а не координаты геометрии, поэтому перспектива
не раздвигает края. Стороны клапана имеют FrontSide/BackSide.

Все детали наследуют перемещение envelope. Клапан только вращается вокруг
общей верхней линии. Карточка начинается за плоскостью бумаги (Z=-0.02),
выходит выше всего открытого клапана, затем перемещается вперёд и опускается.
Её передняя поверхность совмещается с измеренным border box формы.
Форма проявляется opacity 0→1 после onSettled, без перемещения.

Свет, тени, пол до края секции, адаптивность, reduced motion и очистка ресурсов
сохранены. Контракт: createEnvelopeScene(host, stage, formCard),
open(reduced,onSettled), dispose(). Поля локальные, без отправки данных.

Тесты проверяют реальные габариты/плоскость всех деталей, неподвижность концов
сгиба при анимации, порядок копланарных слоёв, заполнение верхнего края чёрной
подкладкой, путь карточки и совмещение с формой. Визуальная проверка в браузере
выполняется отдельно. index.ts/default и назначения версий не меняются.


В v9 меняется только перекрытие карточки. Пока она внутри конверта, она рисуется
после подкладки (renderOrder=1.5) и перед всеми передними стенками. На этом этапе
её depthTest/depthWrite выключены, чтобы копланарный задник не скрывал карточку.
Передние стенки рисуются позже и закрывают нижнюю часть карточки. После полного
выхода (progress>=0.60) включаются обычные depthTest/depthWrite и renderOrder=6.
Путь движения, размеры, свет, геометрия конверта и проявление формы сохранены.
`cardOcclusion.test.ts` проверяет положение слоя между подкладкой и стенками
и восстановление физического перекрытия после извлечения.

Открытый клапан рисуется между подкладкой и карточкой (renderOrder=1.25),
без записи глубины, чтобы не перекрывать карточку и передние стенки. До конца
открытия клапан остаётся верхним слоем. Карточка по-прежнему под передним карманом.

v10: opaque body panels and lining now receive the opening flap's shadow from
the existing spotlight. The flap casts shadows but does not receive its own,
avoiding seam artifacts. Transparent logo planes neither cast nor receive shadows.
Geometry, animation, and card compositing are unchanged. Lighting tests trace
rays from the key light through the opening flap onto the front pocket panels.
Visual shadow quality still requires a browser check.

v11: MITODERM uses a locally bundled Rubik SemiBold font (SIL OFL license in assets).
The canvas wordmark is repainted after document.fonts.load resolves; disposal
prevents a late font response from updating released textures or restarting RAF.
The envelope wordmark uses a metallic MeshPhysicalMaterial with a gold highlight
texture, low roughness, clearcoat and a subtle emissive layer for legibility.
The DOM card and WebGL fallback wordmarks use Rubik with a gold gradient.
Styles are scoped to mito-envelope--v11; earlier versions are unchanged.

v12: inset gold foil borders follow the body rectangle and both sides of the
rotating triangular flap. Color 0xc49b42 matches the Rubik wordmark's gold tone;
metalness, low roughness and clearcoat produce highlights from the scene lights.
A warm point light sweeps across the foil only during flap opening. It switches
off once opened, including the reduced-motion final state. Border geometry stays
inside the existing silhouette on Z=0 and inherits the body/hinge transforms.
Card compositing also keeps the opened flap trim behind the card. Resources are
released by the existing scene traversal. Tests cover outline attachment, the
open border interior, highlight motion and its final disabled state.

v13: gold foil is an open V along only the two sloped flap edges, inset by 0.014.
The body rectangle and horizontal fold have no gold border. FrontSide culling
restricts the foil to the exterior of the flap; its black interior stays bare.
The moving highlight and attachment to the rotating hinge are unchanged.
Ray tests cover both sloped strips and verify the bare fold and invisible reverse.

The fixed left, right and bottom panels also have exterior gold strips on their
two sloped edges. Each strip is attached to its own panel and sits between that
panel and the next paper layer in renderOrder and polygonOffsetUnits. This keeps
underlying gold seams hidden beneath overlapping paper. Outer rectangular bases
remain unbordered; the flap's exterior-only V and moving highlight are preserved.

All four foil V outlines now use parallel edge offsets of exactly 0.014 rather
than centroid-scaled triangles. Their geometry therefore has constant normal
width from base to tip. Vertex colors fade the gold from 8% linear brightness
at each base to its full tone at the tip. Uniform emissive fill is disabled so
it cannot wash out the dark base; metallic clearcoat and moving highlights remain.
Tests raycast both sides of each edge at 10/50/90% of its length to verify width,
and check that base vertices are darker than the tip.

v14: both upper flap faces and its foil now receive the card's shadow, like the
other opaque paper panels. The former flap-name exclusion is removed. Existing
shadow bias, light settings, geometry and compositing remain unchanged. Transparent
logo quads remain excluded. A regression test traces a key-light ray through the
extracted card onto the opened flap and checks shadow reception on both faces.

v15: the rear lining and inner upper flap share a periodic dark diamond-grid
texture with subdued gold lines. interiorPattern.ts creates a 128px DataTexture
with RepeatWrapping and mipmaps. The UV contract uses one physical grid spacing
(0.28) and a shared phase at the fold; the flap's Y is reversed so the fully
opened interior forms one continuous pattern. Exterior paper UVs are untouched.
The pattern factory can later return an image texture without changing the
geometry or animation. No external images or network requests are needed now.
The shared texture is disposed through the existing scene texture collection.
Tests verify repetition, opaque pixels and continuous, evenly scaled fold UVs.

v16: the shadow-casting spotlight is centred at X=0 and raised to Y=10, Z=7.
The previous Y=5.5 was below the card's highest animated corner, making its floor
projection unbounded near that height; X=-1.8 also shifted the footprint right.
Intensity is distance-compensated to preserve the earlier envelope-centre light
level. Pattern, geometry, card trajectory and shadow softness are unchanged.
The regression test samples 101 poses and all card corners, checking overhead
clearance, finite floor intersections, bounded lateral extent and left/right
balance. Existing tests still cover card-to-flap and flap-to-body shadows.

v17: the user explicitly requested an editor-only scene-light panel. LightControls
uses the existing useTextEditingEnabled + useEditorAuthenticated checks, and the
established version-tools-row interaction exemption so controls remain usable
inside a selected component. No selection handlers, toolbar registry or storage
are added. The collapsible panel is absolutely positioned and does not resize the
artwork. Labels use the v17 dictionary (EN/RU/HE); sliders have explicit label IDs.

Controls: azimuth, elevation, source distance, target XYZ, intensity, color, beam
angle and penumbra; reset restores the previous scene lighting. Changes are local
to this mounted preview and reset on reload/remount. Public visitors see no panel.
Without WebGL the panel explains unavailability and disables its controls.

Scene API adds setLight(LightSettings), which updates the existing spotlight and
requests a render without resetting the animation. lightSettings.ts owns the
small settings contract, defaults and finite bounded conversion to spotlight
position/target/color/intensity/angle. Shadow range grows with source distance.
Existing default illumination remains unchanged. Tests cover authentication/mode
visibility, controls/reset/translations, WebGL unavailability, default scene
configuration and conversion/clamping. Browser interaction still needs visual QA.

<!-- docs-nav:start -->
[Родительский раздел](../GUIDELINE.md)

<!-- docs-nav:end -->
