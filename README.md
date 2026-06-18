# RAG Ассистент

Проект реализует RAG-систему (Retrieval-Augmented Generation) с двумя режимами LLM, консольным интерфейсом, веб-чатом и оценкой качества через RAGAS.

## Возможности

- Поиск релевантных фрагментов в ChromaDB
- Генерация ответов на основе контекста
- Кеширование ответов в SQLite
- Консольный ассистент (OpenAI или GigaChat)
- Веб-интерфейс чата (FastAPI)
- Оценка качества RAG через RAGAS

## Структура проекта

```
5-8-final/
├── assistant_api/          # RAG через OpenAI API
│   ├── app.py              # Консольное приложение
│   ├── rag_pipeline.py     # Основной pipeline
│   ├── vector_store.py     # ChromaDB + embeddings
│   ├── cache.py            # SQLite-кеш
│   ├── evaluate_ragas.py   # Оценка метрик RAGAS
│   └── data/docs.txt       # База знаний
├── assistant_giga/         # RAG через GigaChat (Сбер)
│   ├── app.py
│   ├── gigachat_client.py
│   ├── rag_pipeline.py
│   ├── vector_store.py
│   ├── cache.py
│   └── data/docs.txt
├── web/                    # Веб-интерфейс
│   ├── server.py           # FastAPI backend
│   └── static/             # HTML, CSS, JS
├── .env                    # Переменные окружения (не коммитить!)
├── requirements.txt
└── venv_py311/             # Виртуальное окружение (создаётся локально)
```

## Требования

- Python **3.11** (рекомендуется)
- API-ключ OpenAI — для `assistant_api` и веб-интерфейса
- Ключ GigaChat — для `assistant_giga` (опционально)

## Установка

### 1. Python 3.11

```powershell
winget install Python.Python.3.11
```

### 2. Виртуальное окружение

```powershell
cd "C:\Users\Вячеслав\OneDrive\Desktop\5-8-final"
py -3.11 -m venv venv_py311
.\venv_py311\Scripts\activate
pip install -r requirements.txt
```

> Если RAGAS не импортируется (`langchain_community.chat_models.vertexai`), выполните:
> ```powershell
> pip install "langchain-community==0.3.31"
> ```

### 3. Переменные окружения

Создайте файл `.env` в корне проекта:

```env
OPENAI_API_KEY=sk-your-openai-key

GIGACHAT_RQUID=e14dd506-6898-463f-900a-70c471a3caec
GIGACHAT_AUTH_KEY=your-base64-auth-key
```

| Переменная | Описание |
|------------|----------|
| `OPENAI_API_KEY` | Ключ OpenAI API |
| `GIGACHAT_AUTH_KEY` | Authorization Key из [developers.sber.ru](https://developers.sber.ru/) |
| `GIGACHAT_RQUID` | UUID v4 — генерируется самостоятельно (не секрет) |

Сгенерировать UUID для GigaChat:

```powershell
[guid]::NewGuid().ToString()
```

## Запуск

### Консольный ассистент (OpenAI)

```powershell
chcp 65001
$env:PYTHONIOENCODING="utf-8"
cd assistant_api
..\venv_py311\Scripts\python.exe app.py
```

Команды в чате: `stats`, `clear`, `exit` / `quit`.

### Консольный ассистент (GigaChat)

```powershell
chcp 65001
$env:PYTHONIOENCODING="utf-8"
cd assistant_giga
..\venv_py311\Scripts\python.exe app.py
```

### Веб-интерфейс

```powershell
cd web
..\venv_py311\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port 8000
```

Откройте в браузере: **http://127.0.0.1:8000**

#### API

| Метод | URL | Описание |
|-------|-----|----------|
| GET | `/` | Веб-интерфейс чата |
| POST | `/api/chat` | `{"question": "ваш вопрос"}` |
| GET | `/api/stats` | Статистика (документы, кеш) |

### Оценка качества (RAGAS)

```powershell
cd assistant_api
..\venv_py311\Scripts\python.exe evaluate_ragas.py
```

Метрики:

- **Faithfulness** — соответствие ответа контексту
- **Context Precision** — качество извлечённого контекста
- **Answer Relevancy** — релевантность ответа вопросу

## Как работает RAG

```
Вопрос пользователя
       │
       ▼
  Проверка кеша ──► (найден) ──► Ответ
       │
   (не найден)
       │
       ▼
  Поиск в ChromaDB (top-k документов)
       │
       ▼
  Формирование промпта с контекстом
       │
       ▼
  Генерация ответа (OpenAI / GigaChat)
       │
       ▼
  Сохранение в кеш ──► Ответ
```

## База знаний

Документы хранятся в `assistant_api/data/docs.txt` и `assistant_giga/data/docs.txt`.  
При первом запуске текст разбивается на чанки и загружается в ChromaDB.

Чтобы обновить базу знаний:

1. Отредактируйте `data/docs.txt`
2. Удалите папку `chroma_db` в соответствующей директории ассистента
3. Перезапустите приложение

## Устранение неполадок

| Проблема | Решение |
|----------|---------|
| `ModuleNotFoundError: datasets` | Используйте `venv_py311\Scripts\python.exe`, не системный Python |
| RAGAS: `vertexai` import error | `pip install "langchain-community==0.3.31"` |
| GigaChat 401 Unauthorized | Перевыпустите `GIGACHAT_AUTH_KEY` в личном кабинете Сбера |
| Кракозябры в консоли | `chcp 65001` и `$env:PYTHONIOENCODING="utf-8"` |
| Answer Relevancy = `nan` | В `evaluate_ragas.py` уже настроены LangChain-embeddings |

## Стек

- **OpenAI API** / **GigaChat API** — генерация ответов
- **ChromaDB** — векторное хранилище
- **SQLite** — кеш ответов
- **FastAPI + Uvicorn** — веб-сервер
- **RAGAS** — метрики качества RAG
