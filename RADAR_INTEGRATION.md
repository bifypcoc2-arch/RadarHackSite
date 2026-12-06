# ✅ CS2 Radar Integration Complete!

## Что было сделано

1. ✅ **Скопированы компоненты** из `radarhack demo study/webapp` в `site/RadarHackSite`
2. ✅ **Интегрирован полноценный CS2 Radar viewer** вместо демо-компонента
3. ✅ **Исправлены все импорты** и конвертированы файлы в TypeScript
4. ✅ **Проект успешно собран** - Next.js build прошёл без ошибок
5. ✅ **Сервер запущен** в фоновом режиме

## Структура проекта

```
site/RadarHackSite/
├── app/radar/[username]/[sessionId]/page.tsx  ← Обновлена страница радара
├── components/
│   ├── CS2RadarViewer.tsx                     ← Новый главный компонент
│   └── radar/                                 ← Все компоненты из webapp
│       ├── playercard.jsx
│       ├── radar.jsx
│       ├── latency.jsx
│       ├── bomb.jsx
│       ├── grenade.jsx
│       └── ... (все остальные)
├── lib/radar/
│   └── utilities.ts                           ← Утилиты (конвертированы в TS)
└── public/
    ├── data/                                  ← Карты CS2
    ├── assets/                                ← Иконки и изображения
    └── lang/                                  ← Языковые файлы
```

## Как это работает

### WebSocket подключение
Viewer подключается к WebSocket на `ws://ваш-домен/foresight` и получает данные в реальном времени:
- Позиции игроков
- Состояние бомбы
- Гранаты
- Выброшенное оружие

### Путь данных
```
CS2 Game → Usermode (ForesightLauncher) → WebSocket Server → RadarHackSite → Viewer
```

## Деплой на http://104.197.232.195/

### Вариант 1: Деплой через Git (Рекомендуется)
```bash
cd "C:/Users/Bohdan/Documents/my projects/1/project cs 2/site/RadarHackSite"

# Закоммитить изменения
git add .
git commit -m "Add CS2 Radar viewer"
git push

# На сервере:
ssh username@104.197.232.195
cd /path/to/RadarHackSite
git pull
npm install
npm run build
pm2 restart radarhack-site  # или другой процесс-менеджер
```

### Вариант 2: Прямой деплой файлов
```bash
# Из локальной машины
cd "C:/Users/Bohdan/Documents/my projects/1/project cs 2/site/RadarHackSite"

# Загрузить на сервер
scp -r .next username@104.197.232.195:/path/to/RadarHackSite/
scp -r public username@104.197.232.195:/path/to/RadarHackSite/
scp -r components username@104.197.232.195:/path/to/RadarHackSite/
scp -r lib username@104.197.232.195:/path/to/RadarHackSite/

# На сервере перезапустить
ssh username@104.197.232.195
pm2 restart radarhack-site
```

### Вариант 3: Docker (если используется)
```bash
cd "C:/Users/Bohdan/Documents/my projects/1/project cs 2/site/RadarHackSite"
docker build -t radarhack-site .
docker save radarhack-site | ssh username@104.197.232.195 'docker load'
ssh username@104.197.232.195 'docker-compose up -d'
```

## Проверка работоспособности

### Локально
1. Сервер запущен на порту 3000 (по умолчанию)
2. Откройте: http://localhost:3000/radar/testuser/ABC12345
3. WebSocket должен подключиться к `ws://localhost:3000/foresight`

### На продакшене
1. URL: http://104.197.232.195/radar/username/sessionId
2. WebSocket: `ws://104.197.232.195/foresight`

## Необходимые переменные окружения (.env)

```bash
# Database
DATABASE_URL="postgresql://..."

# WebSocket
WS_PORT=22006                    # Порт для WebSocket сервера
WS_HOST=0.0.0.0                  # Хост для WebSocket
RADAR_INGEST_SECRET="ваш-секрет" # Секрет для producer подключений

# Next.js
NEXT_PUBLIC_WS_URL="ws://104.197.232.195:22006/foresight"
```

## Troubleshooting

### Проблема: WebSocket не подключается
**Решение:** Проверьте, что WebSocket сервер запущен:
```bash
curl http://104.197.232.195:22006/health
# Должен вернуть: {"status":"ok","rooms":0,"producers":0,"viewers":0}
```

### Проблема: Карты не загружаются
**Решение:** Убедитесь, что папка `public/data` скопирована:
```bash
ssh username@104.197.232.195
ls -la /path/to/RadarHackSite/public/data/
# Должны быть папки: de_dust2, de_mirage, de_inferno, и т.д.
```

### Проблема: Стили не применяются
**Решение:** Проверьте, что CSS файлы скопированы:
```bash
ls -la components/radar/App.css
```

## Следующие шаги

1. **Деплой на сервер** - используйте один из вариантов выше
2. **Настройка WebSocket** - убедитесь, что WS сервер доступен извне
3. **Тестирование** - запустите игру и ForesightLauncher
4. **Мониторинг** - проверяйте логи сервера

## Полезные команды

```bash
# Локальная разработка
npm run dev              # Запуск dev сервера
npm run build            # Сборка production
npm start                # Запуск production сервера

# Проверка сборки
npm run lint             # Проверка кода

# Логи на сервере
pm2 logs radarhack-site  # Логи Next.js
pm2 logs ws-server       # Логи WebSocket сервера
```

## Контакты и поддержка

- Локальный тест: http://localhost:3000/radar/test/ABC12345
- Production: http://104.197.232.195/radar/username/sessionid
- WebSocket Health: http://104.197.232.195:22006/health

---

**Статус:** ✅ Готово к деплою!
**Последнее обновление:** 2026-08-13
