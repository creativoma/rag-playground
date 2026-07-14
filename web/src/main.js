import { marked } from "marked";

const formEl = document.getElementById("ask-form");
const inputEl = document.getElementById("question");

const columns = [
  { select: document.getElementById("model-a"), messages: document.getElementById("messages-a") },
  { select: document.getElementById("model-b"), messages: document.getElementById("messages-b") },
];

marked.setOptions({ breaks: true });

function addMessage(container, role, content) {
  const el = document.createElement("div");
  el.className = `message ${role}`;
  el.textContent = content;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
}

function addLoadingMessage(container) {
  const el = document.createElement("div");
  el.className = "message assistant loading";
  el.innerHTML = `<span class="dot"></span><span class="dot"></span><span class="dot"></span>`;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
}

function renderAnswer(container, el, markdown) {
  el.classList.remove("loading");
  el.innerHTML = marked.parse(markdown);
  container.scrollTop = container.scrollHeight;
}

function addStats(container, stats) {
  if (!stats) return;
  const el = document.createElement("div");
  el.className = "stats";

  const parts = [];
  if (stats.elapsedMs != null) parts.push(`${(stats.elapsedMs / 1000).toFixed(1)}s`);
  if (stats.completionTokens != null) parts.push(`${stats.completionTokens} tokens out`);
  if (stats.promptTokens != null) parts.push(`${stats.promptTokens} tokens in`);
  if (stats.tokensPerSecond != null) parts.push(`${stats.tokensPerSecond} tok/s`);

  el.textContent = parts.join(" · ");
  container.appendChild(el);
}

function addChunks(container, chunks) {
  if (!chunks?.length) return;
  const el = document.createElement("div");
  el.className = "chunks";

  const label = document.createElement("span");
  label.className = "chunks-label";
  label.textContent = "Sources";
  el.appendChild(label);

  for (const c of chunks) {
    const chip = document.createElement("span");
    chip.className = "chunk-chip";
    chip.textContent = c.chunkIndex !== null ? `${c.file} #${c.chunkIndex}` : c.file;
    el.appendChild(chip);
  }

  container.appendChild(el);
}

async function loadModels() {
  try {
    const res = await fetch("/api/models");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Failed to load models");

    const models = data.models ?? [];
    for (const { select } of columns) {
      select.innerHTML = "";
      for (const name of models) {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        select.appendChild(opt);
      }
    }

    if (models.length > 1) {
      columns[0].select.value = models[0];
      columns[1].select.value = models[1];
    }
  } catch (err) {
    for (const { select } of columns) {
      select.innerHTML = `<option value="">Failed to load models</option>`;
    }
    console.error(err);
  }
}

async function askColumn(column, question) {
  const pending = addLoadingMessage(column.messages);
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, model: column.select.value }),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error ?? "Request failed");

    renderAnswer(column.messages, pending, data.answer);
    addStats(column.messages, data.stats);
    addChunks(column.messages, data.chunks);
  } catch (err) {
    pending.classList.remove("loading");
    pending.textContent = `Error: ${err.message}`;
    pending.classList.add("error");
  }
}

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = inputEl.value.trim();
  if (!question) return;

  for (const column of columns) {
    addMessage(column.messages, "user", question);
  }
  inputEl.value = "";
  inputEl.disabled = true;

  try {
    await Promise.all(columns.map((column) => askColumn(column, question)));
  } finally {
    inputEl.disabled = false;
    inputEl.focus();
  }
});

loadModels();
