const chat = document.getElementById("chat");
const form = document.getElementById("chat-form");
const input = document.getElementById("question-input");
const sendBtn = document.getElementById("send-btn");
const statsEl = document.getElementById("stats");

let isLoading = false;

function removeWelcome() {
  const welcome = chat.querySelector(".welcome");
  if (welcome) welcome.remove();
}

function appendMessage(role, text, meta = {}) {
  removeWelcome();

  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;

  const label = document.createElement("div");
  label.className = "message-label";
  label.textContent = role === "user" ? "Вы" : "Ассистент";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = text;

  wrapper.appendChild(label);
  wrapper.appendChild(bubble);

  if (meta.from_cache !== undefined || meta.model) {
    const metaEl = document.createElement("div");
    metaEl.className = "message-meta";

    if (meta.from_cache) {
      const cache = document.createElement("span");
      cache.className = "cache-badge";
      cache.textContent = "💾 Из кеша";
      metaEl.appendChild(cache);
    } else if (meta.model) {
      const model = document.createElement("span");
      model.textContent = `🌐 ${meta.model}`;
      metaEl.appendChild(model);
    }

    wrapper.appendChild(metaEl);
  }

  if (meta.context_preview?.length) {
    const ctx = document.createElement("div");
    ctx.className = "context-preview";
    ctx.innerHTML = "<strong>Использованный контекст</strong>" +
      meta.context_preview.map((item, i) => `${i + 1}. ${escapeHtml(item)}`).join("<br>");
    wrapper.appendChild(ctx);
  }

  chat.appendChild(wrapper);
  chat.scrollTop = chat.scrollHeight;
  return wrapper;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function showTyping() {
  removeWelcome();
  const wrapper = document.createElement("div");
  wrapper.className = "message bot typing";
  wrapper.id = "typing-indicator";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.innerHTML = "<span></span><span></span><span></span>";
  wrapper.appendChild(bubble);

  chat.appendChild(wrapper);
  chat.scrollTop = chat.scrollHeight;
}

function hideTyping() {
  document.getElementById("typing-indicator")?.remove();
}

function showError(message) {
  removeWelcome();
  const el = document.createElement("div");
  el.className = "error";
  el.textContent = message;
  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
}

async function loadStats() {
  try {
    const res = await fetch("/api/stats");
    if (!res.ok) return;
    const data = await res.json();
    const docs = data.vector_store?.count ?? "—";
    const cache = data.cache?.total_entries ?? "—";
    statsEl.innerHTML = `
      <span class="stat-item">Документов: ${docs}</span>
      <span class="stat-item">Кеш: ${cache}</span>
    `;
  } catch {
    // stats optional on load failure
  }
}

async function sendQuestion(question) {
  if (isLoading || !question.trim()) return;

  isLoading = true;
  sendBtn.disabled = true;
  appendMessage("user", question.trim());
  input.value = "";
  input.style.height = "auto";
  showTyping();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: question.trim() }),
    });

    hideTyping();

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showError(err.detail || "Не удалось получить ответ");
      return;
    }

    const data = await res.json();
    appendMessage("bot", data.answer, {
      from_cache: data.from_cache,
      model: data.model,
      context_preview: data.from_cache ? [] : data.context_preview,
    });
    loadStats();
  } catch {
    hideTyping();
    showError("Ошибка сети. Проверьте, что сервер запущен.");
  } finally {
    isLoading = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  sendQuestion(input.value);
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
});

document.querySelectorAll(".suggestion").forEach((btn) => {
  btn.addEventListener("click", () => sendQuestion(btn.textContent));
});

loadStats();
