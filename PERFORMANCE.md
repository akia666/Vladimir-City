# Проверка производительности

Сборка Vite, 1920 × 1080 физических пикселей, Chrome 159.0.8154.113 в режиме headless, Windows, WebGL 2 через ANGLE D3D11. Ryzen 5 7500F, 31,59 ГиБ доступной системной памяти, GeForce RTX 4060 с 8188 МиБ. Средний профиль, сглаживание, карта теней 2048². Данные и сервер локальные.

| Сценарий | Секунды | Кадры | Средний FPS | P99, мс | Ячейки | Вызовы | Треугольники | RAM, МиБ | VRAM, МиБ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Золотые ворота](validation/gate.jpg), 540 м | 5 | 825 | 165,0 | 6,2 | 25 | 58 | 278 704 | 648 | 204 |
| [Суздальский проспект](validation/district.jpg), 540 м | 5 | 825 | 165,0 | 6,2 | 25 | 60 | 240 773 | 692 | 210 |
| [Полёт](validation/moving.jpg), 540 м | 9 | 1485 | 165,0 | 6,2 | 26 | 51 | 288 982 | 749 | 227 |
| [Соборная площадь](validation/far.jpg), 900 м | 4,01 | 661 | 165,0 | 6,2 | 65 | 86 | 625 869 | 844 | 241 |

Полёт начат над Соборной площадью с удержанием Shift+D, пройдено около 403 м. Остальные камеры неподвижны, городская симуляция работает. Счётчик использует интервалы requestAnimationFrame после прогрева. Худший интервал 6,3 мс. Это частота обратных вызовов браузера, без измерения времени вывода на монитор. Предел 165 Гц не позволяет определить запас производительности. Короткие замеры выше 60 FPS не гарантируют такую частоту при каждом переходе или длительной игре.

Вызовы и треугольники взяты из renderer.info.render в конце интервала. Память измерена сразу после каждого прохода для процессов тестового Chrome из CDP. RAM представляет сумму WorkingSet64, которая может повторно учитывать общие страницы. VRAM представляет сумму DedicatedUsage счётчиков Windows GPU Process Memory. Замеры включают расходы браузера и не показывают пиковое потребление. Проходы последовательные, кэш не сбрасывался. [Полный журнал](validation/metrics.json).

Выбран размер ячейки 256 м, сетка 32 × 32 квадрата. В проверке 64 центральных ячеек генерация подробной геометрии заняла около 0,61–0,64 с в Node, упрощённой около 0,54 с. Тяжёлые операции перенесены в Web Worker. В работе до восьми заданий, в кэше до 240 записей. Детализация повышается в пределах 205 м от края ячейки. Дальность 540 м выбрана по умолчанию для прогулок, при 900 м панорама охватывает больше города с ростом числа ячеек до 65 в замере. Разные размеры ячеек по всему городу не сравнивались.

First lighting pass, local production preview using Playwright disk routing, Chrome, 1920x1080 High, Ryzen 5 7500F and RTX 4060. Three 3-second stationary rAF samples at 13.00, 18.35 and 23.00 decimal hours each returned 165 FPS, 6.2 ms p99, 27 textures and 48 geometries. This is a short browser frame cadence sample, not a sustained GPU benchmark.

Weather pass. scripts/weather.mjs at 1920×1080 with Chrome and RTX 4060 returned snapshots of 165 FPS for storm High, snow Ultra, fog Low and clear Medium. 50–51 geometries and 26–28 textures. Low uses 75 percent render scale. The test checks transitions and does not establish a sustained minimum.

Distant foliage comparison on Ryzen 5 7500F and RTX 4060, Chrome 1080p Medium with full render scale. The nine-second streaming flight ended at 1,456,947 triangles, down from 1,689,401. The 900 m view ended at 2,173,880 triangles compared to 3,249,704. The latter sampled 65 cells, 84 geometries, 28 textures, 418 MiB dedicated GPU memory across Chrome processes, 165 rAF FPS. Check scripts/check.mjs for the route. No lower-end hardware was tested.

Transit update. Chrome 159 on Ryzen 5 7500F and RTX 4060, High 1920×1080 at the stop. In a local run scripts/traffic.mjs reported 46 FPS during initial loading and 165 FPS after departure with 65 people and 30 vehicles, 143 draw calls. Rainy night sample returned 165 FPS and 149 calls. These HUD snapshots are separate from sustained benchmarks. The simulation caps skeletal rigs at 18, droplets at 2400 and local buses at one.

Raised pavement update. Local Chrome 159 on Ryzen 5 7500F and RTX 4060, High 1920×1080 with files served from dist via Playwright. Three-second stationary requestAnimationFrame samples in the centre after loading measured 165 FPS at noon, 165 at dusk and 153 at night. Zero reported tile errors. The test does not measure download times or low-end performance. Near-camera pavement detail brings the street views to approximately 1.75–2.18 million triangles.
