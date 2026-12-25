# VLADIMIR 1:1

[Играть в браузере](https://akia666.github.io/Vladimir-City/) · [Большая Московская вечером](https://akia666.github.io/Vladimir-City/?place=evening) · [Мост через Клязьму](https://akia666.github.io/Vladimir-City/?place=klyazma) · [Мост у Белого дома](https://akia666.github.io/Vladimir-City/?place=white)

Трёхмерная прогулка по Владимиру. Масштаб задан в метрах. Улицы и контуры зданий взяты из OpenStreetMap. Большинство высот оценочные, фасады и детали улиц создаются по правилам. Для просмотра нужен браузер с WebGL 2.

## Управление

Щёлкните по сцене для обзора мышью. WASD отвечает за движение, B включает велосипед, W + R приподнимает переднее колесо. F включает полёт, M открывает карту, Esc возвращает курсор.

## Локальная сборка

Потребуются Node.js 24, uv и curl. Первая сборка загружает исходные данные и материалы. Из корня проекта выполните

```sh
npm ci
node scripts/textures.mjs
npm run osm
npm run dem
npm run build
npm run preview -- --host 127.0.0.1 --port 5198
```

Команда npm run validate проверяет геометрию и движение. Для проверки в Chrome выполните node scripts/centre.mjs и node scripts/bridges.mjs при запущенном сервере предпросмотра.

[Данные и лицензии](DATA_SOURCES.md) · [Ограничения](KNOWN_ISSUES.md) · [Публикация](.github/workflows)

## Прогулки

[Войти в офис с улицы Горького](https://akia666.github.io/Vladimir-City/?place=kontinent) · [Ливень в центре](https://akia666.github.io/Vladimir-City/?place=centre&weather=storm) · [Снег](https://akia666.github.io/Vladimir-City/?place=centre&weather=snow&season=winter)

H скрывает интерфейс. Настройки погоды, сезона и громкости открываются через Esc. Чтобы войти в офис, двигайтесь прямо по ступеням.

[Золотые ворота ночью](https://akia666.github.io/Vladimir-City/?hour=22) · [Степень точности зданий](reconstruction.json) · [План доработок](REALISM_ROADMAP.md)

## Городской транспорт

[Остановка на Большой Московской](https://akia666.github.io/Vladimir-City/?place=stop) · [Ночной автобус в дождь](https://akia666.github.io/Vladimir-City/?place=stop&hour=21&weather=rain)

Автобус следует по модели дорожной сети. Двери закрываются перед отправлением. Посадка и поездки пока недоступны. Проверка в Chrome выполняется командой node scripts/traffic.mjs.

## Тротуары и бордюры

Для пересборки данных выполните node scripts/textures.mjs и npm run osm перед сборкой. На LOW используются карты 1К, на MEDIUM для основных уличных материалов 2К. HIGH и ULTRA загружают цвет асфальта и тротуарной плитки в 4К, карты нормалей и шероховатости в 2К. Откройте ?place=centre для просмотра. Ширина тротуаров и профиль бордюра оценочные.
