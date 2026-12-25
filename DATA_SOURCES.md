# Географические данные

## Город

© [Участники OpenStreetMap](https://www.openstreetmap.org/copyright). Геоданные в `public/c/` и `public/index.json` распространяются на условиях [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). При публикации сохраните атрибуцию и предоставьте производную базу на тех же условиях.

Использована [выгрузка Владимирской области от OpenStreetMap France](https://download.openstreetmap.fr/extracts/russia/central_federal_district/vladimir_oblast-latest.osm.pbf). Метка репликации в заголовке PBF — 2026-12-25 00:15:21 UTC. SHA-256 исходного файла — `f00ee7e97b171b5e0fb01c00f3b3324b3eaf34859ac9b3c0e6ca5ed01a723a60`.

Запуск из корня — `node scripts/osm.mjs`. Нужны Node, curl и uv. Скрипт загружает PBF в `.osm/vladimir.osm.pbf`, а uv запускает Python 3.12 с osmium 4.4.0 и Shapely 2.2.0. Сохраните PBF для повторного расчёта той же версии. После удаления локального PBF скрипт скачает свежий срез. Опция `--center` **заменяет рабочий индекс** тестовым квадратом 2048 × 2048 м. После проверки запустите полную сборку данных без опции. Приложение обращается только к локальным файлам.

Граница — [городской округ Владимир, отношение 389677](https://www.openstreetmap.org/relation/389677), расчётная площадь 329,18 км². Для непрерывности у края добавлена полоса 128 м. Пустые участки без выбранных объектов OSM не получают файлов. Дороги разбиты по сегментам длиной до 80 м и отнесены к ячейкам по середине сегмента. Из ширины, указанной в OSM, числа полос и типовой ширины для класса дороги берётся первое доступное значение. Водные и зелёные полигоны пересекаются с границами ячеек. Площади и парковки образуют общий класс покрытия. Одиночные деревья, светофоры и направления одностороннего движения взяты из тегов. Информация о переездах, развязках и правилах движения неполная.

Система координат использует локальную линейную аппроксимацию. X направлен на восток, Z на юг. Начало находится в точке 56,13° с. ш., 40,398° в. д. Метр модели соответствует метру на местности в пределах погрешности проекции. Долгота переводится множителем 111600 × cos(56,13°), широта множителем −111340. Координаты в ячейках округлены до сантиметров. Точность съёмки OSM может быть существенно ниже. Карта использует упрощённые осевые линии.

В срезе 23 015 контуров зданий, в том числе 7 697 с этажностью и 2 032 с тегом формы крыши. В 59 случаях использована непосредственно высота из тега height. Прочие 22 956 отмечены `estimated: true`. Для них расчёт использует этажность × 3,1 м + 0,8 м, затем медиану для аналогичного типа в девяти соседних ячейках с учётом текущей, затем типовую оценку. Разбивка на части зданий не импортируется как отдельные строения. Форма сложных памятников архитектуры приближённая. Поле id содержит тип объекта (w — линия, r — отношение) и номер OSM.

### Контрольные точки

| Контур OSM | X, м | Z, м |
|---|---:|---:|
| [Золотые ворота](https://www.openstreetmap.org/relation/5612148) | −54,29 | 348,60 |
| [Успенский собор](https://www.openstreetmap.org/relation/5606302) | 699,82 | 288,32 |
| [Дмитриевский собор](https://www.openstreetmap.org/way/129295802) | 804,54 | 87,35 |

Между центроидами Золотых ворот и Дмитриевского собора по горизонтали в модели 897,69 м. По исходным координатам центроидов с локальными радиусами кривизны эллипсоида WGS84 на средней широте получено 897,56 м. Разность около 13 см характеризует только этот отрезок и не оценивает качество исходной карты.

## Рельеф

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), [схема Terrarium и источники](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md), [условия атрибуции](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Глобальные данные SRTM и GMTED2010 предоставлены Геологической службой США (USGS), ETOPO1 — NOAA. Европейский слой EU-DEM создан на основе данных Copernicus при финансировании Европейского союза. Точный исходный слой конкретного пикселя из кодировки RGB определить нельзя. Для отдельных слоёв действуют условия исходных поставщиков, включая общественное достояние для федеральных данных USGS.

Скрипт scripts/dem.mjs читает 64 тайла масштаба 12 с X 2504–2511 и Y 1269–1276 из https://s3.amazonaws.com/elevation-tiles-prod/terrarium/. Высота в метрах равна 256 R + G + B/256 − 32768. Матрица 2048 × 2048 в public/dem.bin хранит дециметры Int16 little-endian. Географические координаты переводятся в Web Mercator с учётом центра пикселя. Билинейная выборка даёт отметки на сетке 8 м. Между вершинами используется линейная интерполяция на тех же треугольниках, что в графике и физике. Исходный растр в области загрузки содержит высоты от 79 до 220 м.

## Архитектурные ориентиры

Проём [Золотых ворот](https://vladimirculture.ru/places/955/zolotye-vorota) высотой около 14 м и пропорции [Дмитриевского собора](https://arheologija.ru/vladimir-dmitrievskiy-sobor/) использованы для упрощённого моделирования. Высоты отдельных частей, положение куполов и башен уточнены по OSM и интерпретированы в src/landmarks.ts. Колонны, окна, улицы и озеленение не проходили натурную сверку. Дополнительные деревья расставляются детерминированно внутри контуров парков и лесов.

## Материалы и инженерные сооружения

Фототекстуры [Poly Haven](https://polyhaven.com/license) по лицензии CC0 — [кирпич](https://polyhaven.com/a/brick_wall_02), [штукатурка](https://polyhaven.com/a/grey_plaster), [бетон](https://polyhaven.com/a/concrete_wall_004), [асфальт](https://polyhaven.com/a/asphalt_02), [трава](https://polyhaven.com/a/grass_path_3). Команда node scripts/textures.mjs загружает карты цвета 1K.

В локальном срезе OSM указаны материалы 145 зданий, цвета 337 фасадов и 394 крыш, даты 229 зданий. Остальные отделочные материалы, окна, входы и балконы подобраны приблизительно. Извлечены 172 участка мостов и 1 143 участка лестниц. Количество ступеней задано на 386 участках. Высоты пролётов выведены из цифрового рельефа и длины моста, конструкции опор и перил условны.

## Мосты и путепроводы

[Владимирская областная научная библиотека](https://elusive.lib33.ru/article/2946) описывает железобетонную арочную конструкцию моста через Клязьму. Длина оси OSM около 518 м охватывает также подходы и путепровод. Геометрия арок, опор, фонарей и ограждений приближённая. Стрелецкий мост на Октябрьском проспекте и мост рядом с улицей Мира получили единый профиль с тротуарами. В месте пересечения с Лыбедской магистралью растр DEM сглаживает овраг. В модели нижняя дорога опущена до 6,65 м относительно растра для проезда под путепроводом. Точные отметки инженерной съёмки недоступны.

## Street and vegetation details

OpenStreetMap contributors (ODbL) provide shop and amenity points. Signs use category labels and estimated facade positions. Poly Haven [CC0](https://polyhaven.com/license) provides [grass](https://polyhaven.com/a/grass_medium_01), [leaf cards](https://polyhaven.com/a/jacaranda_tree), [bark](https://polyhaven.com/a/bark_brown_01) and [paving](https://polyhaven.com/a/brick_pavement_03). scripts/textures.mjs downloads the 1K JPG diffuse and applicable alpha maps at build time.

## Address-specific frontages

The following sources informed original geometric approximations and drawn lettering. Photos are not bundled. Locations are attached to OpenStreetMap building identifiers.

- w157874831 — [Kontinent, Gorkogo 50](https://vladimir.sk-continent.ru/ofis-prodazh-vladimir/) and [company gallery](https://vladimir.sk-continent.ru/kompaniya/)
- w107694586 — [Magnit, Severnaya 12](https://ndn33.ru/estate/salecommercial/5360)
- r6545504 — [Pyaterochka, Lakina 139D](https://ndn33.ru/estate/rentcommercial/91873)
- r9386255 — [Pyaterochka, Nizhnyaya Dubrova 48](https://vgv33.ru/vladimir/streets/nizhnyaya-dubrova/048.htm) and [Novopark area photos](https://stroimgroup.ru/zhk-novo-park/)

[Poly Haven CC0](https://polyhaven.com/license) 1K OpenGL normals and ARM maps for [asphalt](https://polyhaven.com/a/asphalt_02), [pavers](https://polyhaven.com/a/brick_pavement_03), [brick](https://polyhaven.com/a/brick_wall_02) and [concrete](https://polyhaven.com/a/concrete_wall_004). [Overcast Soil Pure Sky](https://polyhaven.com/a/overcast_soil_puresky) supplies HDR image-based lighting. [Central street photos](https://wikiway.com/russia/vladimir/) are visual references only. Street massing is approximate.

[Office opening report](https://kontinent-realty.ru/kompanija/novosti/otkrytie-novogo-ofisa-kontinent-rielti-g-vladimir.html) confirms panoramic glazing. Desks and floor plan have low confidence. Additional brand labels use OSM node name/brand within polygons. Local snapshot has 15 matched chains. These have not been independently photo-verified.

See [reconstruction register](reconstruction.json) for address-specific provenance. OSM trolley_wire=yes/forward supplies 628 clipped road portions in this local snapshot, including 47 on Bolshaya Moskovskaya. [Dusk view at the Golden Gate](https://artem-kashkanov.ru/about-photo/mobile/smartphone-photo) informed illumination and overhead wiring. No photograph is redistributed. Cable and pole geometry is an approximation.

## Street traffic

[Bolshaya Moskovskaya bus photograph](https://fotobus.msk.ru/photo/3476924/) informed the red paint, dark windows and street setting. Original compact bus geometry, fictional plates, animated bodies and clothing are generated locally. No photos, vehicle models or route schedules are redistributed. Stop and corridor positions use OSM bus_stop and trolley_wire records. The simulation uses a local road graph rather than scheduled public transport data.

Street meshes derive from OpenStreetMap contributors (ODbL), including road widths or estimates, road class, names, sidewalks, crossings, water and buildings. The local export produced about 625.7 km of model edges. This is not a survey. The central paving reference is [Zebra TV](https://zebra-tv.ru/novosti/jizn/chto-meshaet-vernut-derevya-na-tsentralnuyu-ulitsu-goroda-vladimira/). No press photos are distributed. [Poly Haven CC0](https://polyhaven.com/license) assets include [asphalt_02](https://polyhaven.com/a/asphalt_02), [concrete_pavement_02](https://polyhaven.com/a/concrete_pavement_02), [concrete_wall_004](https://polyhaven.com/a/concrete_wall_004), [brick_wall_02](https://polyhaven.com/a/brick_wall_02), [grey_plaster](https://polyhaven.com/a/grey_plaster). The build downloads JPEG maps. Their appearance approximates local surfaces.
