# Ограничения

- Покрытие определяется границей городского округа и наличием объектов открытой карты. Отсутствующие объекты не восстанавливались. За пределами выгрузки остаётся только рельеф, а на краях DEM высота ограничена последним отсчётом.
- В 22 956 из 23 015 контуров нет прямой высоты. Фасады, окна, формы крыш, архитектурные детали, дорожная разметка, ширина части дорог и плотность деревьев условны. Инспектор I пересекает вертикальную проекцию наружных стен, поэтому может показывать здание за деревом или в проёме. Для памятников показывает приблизительную высоту до верха купола без креста.
- Шаг исходного растрового рельефа около 21 м. Он не передаёт бордюры и может включать растительность и постройки. Вода следует растру. Пролёты и уклон лестниц расчётные. На ровных участках растра ступени могут оказаться почти на одном уровне. Тоннели исключены. Опоры не имеют физического объёма. Возможны пересечения покрытий и локальные просветы, особенно у развязок. Фундамент опускается ниже самой низкой вершины контура. Проверки каждого фасада на местности не проводились.
- Физика использует круг и полигональные стены с приближёнными верхними границами. Декор, деревья, транспорт и люди не служат твёрдыми препятствиями. На некоторых сложных крышах возможны зазоры или пересечения. Высота полёта ограничена примерно 195 м над поверхностью. Поиск улицы выбирает точку на оси дороги.
- Маршруты агентов локальные. При выходе за радиус симуляции агенты исчезают. Светофорные циклы, размещение фонарей и поведение участников движения условны. Возможны взаимные пересечения, остановки, повороты без учёта запретов. Динамика солнца иллюстративна.
- Требуются клавиатура и мышь. Тесты охватывают выбранные районы и короткие маршруты. Длительные игровые сеансы, все 5 595 ячеек в графическом режиме, другие браузеры и драйверы не проверялись.

Отражения рассчитываются вблизи моста через Клязьму с приближённой плоскостью воды. Арки и опоры моделируются визуально. Боковые точки обзора открываются в режиме полёта.

Shop fronts, interiors, sign positions and lighting are illustrative. Grass and leaf cards are decorative samples, with no species survey or exact plant placement. Detail changes at chunk boundaries. Cyclists can raise the front wheel visually without a separate balance simulation.
The four custom storefronts approximate entrance orientation, dimensions, materials and signage from public references. The three supermarket doors stay closed. The central corridor in Kontinent is accessible on foot. The reception layout is illustrative. Most windows simulate depth. Opening hours and tenant names may change.
Solar model uses representative seasonal offsets with an equinox baseline and fixed UTC+3. PBR maps currently cover four major surfaces. HDR sky provides environment light while visible clouds are procedural.

OSM brand tags can be outdated. Additional chain labels select an approximate facade and some share a building. Road wear and drains are decorative.

Precipitation is a camera-local particle effect with no roof occlusion outside the office. Snow cover is a shader blend. Trees keep their leaves. Taxis and vans use approximate silhouettes. Sounds are synthetic, stereo-panned and distance attenuated for nearby vehicles. Birdsong, detailed braking, full acoustic geometry and realistic acoustic samples remain pending. WebGL2 only.

Wire joints and poles are approximate. There is no electrical network simulation. Distant crowns face the camera. The four graphics profiles are differentiated by render scale and shadow resolution.

The bus represents a simulated local trip near a mapped stop, with no passenger boarding, timetable, guaranteed repeat frequency or ride mode. Direction and lane selection are approximate. Signal timings and yielding are heuristic and collisions can still occur. Up to 18 nearby pedestrians use skinned geometry, with cheaper articulated shapes beyond 18 m. Vehicle plates are synthetic and may repeat.

Walk widths are estimates (1.68–5.65 m). Stone tops are typically 15 cm above main roads. Heights and textures vary from reality. Only nearby tiles show individual stones. Bridges retain separate geometry. Some footpath joins, entrances, acute corners and grade-separated roads may have steps or overlap. Crossing slopes require mapped points. High resolution maps take time to load on slow connections.
