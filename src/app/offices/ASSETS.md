# Материалы зимнего офиса

## Источники проекта

Два исходных портрета `small.webp` и `large.webp` используются целиком с исходным альфа-каналом. Для задних планов комнат используются `lobby.webp` и `boardroom.webp`. Из `street.webp` взяты боковые виды улицы. Из референса `facade.jpg` взяты детали входа и фирменной вывески. Сама архитектура, мебель на переднем плане, деревья с гирляндами, ёлка, снежные шапки и летящий снег построены в сцене.

## Дополнительные материалы

Визуализация представляет вымышленное отделение в Москве. Все дополнительные материалы распространяются по [лицензии CC0](https://creativecommons.org/publicdomain/zero/1.0/). Файлы находятся в `public/offices/`. Внешние запросы при запуске не нужны.

| Файлы | Первоисточник | Автор |
| --- | --- | --- |
| `moscow.webp` | [Twisting building facade, Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3ATwisting_building_facade_%28Unsplash%29.jpg) | Pavel Fertikh |
| `walnut-*.webp` | [Walnut Veneer, Poly Haven](https://polyhaven.com/a/walnut_veneer) | Jenelle van Heerden |
| `marble-*.webp` | [Marble 01, Poly Haven](https://polyhaven.com/a/marble_01) | Rob Tuytel |
| `asphalt-*.webp` | [Asphalt Snow, Poly Haven](https://polyhaven.com/a/asphalt_snow) | eye-candy.xyz |
| `powder-*.webp` | [Snow 03, Poly Haven](https://polyhaven.com/a/snow_03) | Rob Tuytel |

Для каждой поверхности карта `-color` содержит цвет. Карта `-surface` хранит компоненты X и Y нормали OpenGL в красном и зелёном каналах. Синий канал задаёт шероховатость. У асфальта она меняется в шейдере в зависимости от влажности. Карты для интерьеров имеют разрешение 1024 × 1024, для уличных материалов — 768 × 768.

## Запасной режим

Кадры `*-still.webp` и `*-phone.webp` получены из той же трёхмерной сцены. Записи `flight.mp4` и `flight-phone.mp4` содержат только пролёт камеры. Снег рисуется отдельно поверх видео и сохраняет направление падения при обратном движении.
