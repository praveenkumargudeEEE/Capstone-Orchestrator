/**
 * app.js — Thiranex Capstone SPA
 * Central routing controller + feature modules
 * Uses: History API hash-based routing, localStorage, Fetch API, Geolocation API
 */

"use strict";

/* ============================================================
   MODULE 1 — ROUTER (Hash-based SPA routing)
   ============================================================ */

const Router = (() => {
  const panels = {};
  const tabs   = {};

  /** Register routes on init */
  function init() {
    document.querySelectorAll(".view-panel").forEach(el => {
      panels[el.id] = el;
    });
    document.querySelectorAll(".nav-tab").forEach(el => {
      const hash = el.getAttribute("href");
      tabs[hash]  = el;
    });

    // Intercept nav-tab and data-route clicks (no hard reload)
    document.addEventListener("click", e => {
      const routeEl = e.target.closest("[data-route]");
      if (routeEl) {
        e.preventDefault();
        const hash = "#" + routeEl.dataset.route;
        window.location.hash = hash;
      }
    });

    window.addEventListener("hashchange", () => navigate(window.location.hash));
    navigate(window.location.hash || "#home");
  }

  function navigate(hash) {
    const target = hash || "#home";
    const route  = target.replace("#", "");

    // Deactivate all panels / tabs
    Object.values(panels).forEach(p => {
      p.classList.remove("active");
      p.setAttribute("aria-hidden", "true");
    });
    Object.values(tabs).forEach(t => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });

    // Activate target
    const panel = panels["panel-" + route];
    const tab   = tabs[target];

    if (panel) {
      panel.classList.add("active");
      panel.removeAttribute("aria-hidden");
      // Re-trigger animation
      panel.style.animation = "none";
      requestAnimationFrame(() => { panel.style.animation = ""; });
    }
    if (tab) {
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
    }

    // Lazy init modules
    if (route === "todo"    && !TodoApp.initialised)    TodoApp.init();
    if (route === "weather" && !Weather.initialised)    Weather.init();
    if (route === "home"    && !Portfolio.initialised)  Portfolio.init();

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return { init, navigate };
})();


/* ============================================================
   MODULE 2 — PORTFOLIO
   ============================================================ */

const Portfolio = (() => {
  let initialised = false;

  function init() {
    if (initialised) return;
    initialised = true;

    initSkillBars();
    initContactForm();
  }

  /** Animate skill bars into view using IntersectionObserver */
  function initSkillBars() {
    const fills = document.querySelectorAll(".skill-fill");
    if (!fills.length) return;

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("animated");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });

    fills.forEach(fill => observer.observe(fill));
  }

  /** Contact form — client-side validation + simulated send */
  function initContactForm() {
    const form     = document.getElementById("contactForm");
    const feedback = document.getElementById("formFeedback");
    if (!form) return;

    form.addEventListener("submit", async e => {
      e.preventDefault();
      feedback.textContent = "";
      feedback.className   = "form-feedback";

      const name  = form.querySelector("#cf-name").value.trim();
      const email = form.querySelector("#cf-email").value.trim();
      const msg   = form.querySelector("#cf-msg").value.trim();

      if (!name || !email || !msg) {
        feedback.textContent = "Please fill in all fields.";
        feedback.className   = "form-feedback error";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        feedback.textContent = "Please enter a valid email address.";
        feedback.className   = "form-feedback error";
        return;
      }

      const btn = form.querySelector("button[type='submit']");
      btn.disabled    = true;
      btn.textContent = "Sending…";

      // Simulate async send
      await delay(1200);

      feedback.textContent = "✓ Message received! I'll be in touch soon.";
      feedback.className   = "form-feedback success";
      form.reset();
      btn.disabled    = false;
      btn.textContent = "Send Message";
      toast("Message sent successfully!", "success");
    });
  }

  return { init, get initialised() { return initialised; } };
})();


/* ============================================================
   MODULE 3 — TO-DO APPLICATION
   State-driven · localStorage-persistent · Zero server
   ============================================================ */

const TodoApp = (() => {
  const STORAGE_KEY = "thiranex_todos";
  let initialised   = false;
  let todos         = [];
  let filter        = "all";

  /* ---- DOM refs (resolved lazily) ---- */
  let form, input, list, empty, footer, countEl, completedEl, clearBtn;

  function init() {
    if (initialised) return;
    initialised = true;

    form        = document.getElementById("todoForm");
    input       = document.getElementById("todoInput");
    list        = document.getElementById("todoList");
    empty       = document.getElementById("todoEmpty");
    footer      = document.getElementById("todoFooter");
    countEl     = document.getElementById("todoCount");
    completedEl = document.getElementById("completedCount");
    clearBtn    = document.getElementById("clearCompleted");

    todos = loadTodos();

    form.addEventListener("submit", e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      addTodo(text);
      input.value = "";
      input.focus();
    });

    document.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        filter = btn.dataset.filter;
        document.querySelectorAll(".filter-btn").forEach(b => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");
        render();
      });
    });

    clearBtn.addEventListener("click", clearCompleted);

    render();
  }

  /* ---- State helpers ---- */
  function loadTodos() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch { return []; }
  }

  function saveTodos() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); } catch { /* quota exceeded */ }
  }

  function addTodo(text) {
    todos.unshift({
      id:        crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36),
      text,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    saveTodos();
    render();
    toast("Task added", "info");
  }

  function toggleTodo(id) {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    todo.completed = !todo.completed;
    saveTodos();
    render();
  }

  function deleteTodo(id) {
    const item = list.querySelector(`[data-id="${id}"]`);
    if (item) {
      item.classList.add("deleting");
      item.addEventListener("animationend", () => {
        todos = todos.filter(t => t.id !== id);
        saveTodos();
        render();
      }, { once: true });
    } else {
      todos = todos.filter(t => t.id !== id);
      saveTodos();
      render();
    }
  }

  function clearCompleted() {
    const had = todos.filter(t => t.completed).length;
    todos = todos.filter(t => !t.completed);
    saveTodos();
    render();
    if (had) toast(`Cleared ${had} completed task${had !== 1 ? "s" : ""}`, "info");
  }

  /* ---- Render ---- */
  function render() {
    const visible = todos.filter(t => {
      if (filter === "active")    return !t.completed;
      if (filter === "completed") return  t.completed;
      return true;
    });

    // Count stats
    const remaining  = todos.filter(t => !t.completed).length;
    const completed  = todos.filter(t =>  t.completed).length;
    countEl.textContent     = `${remaining} task${remaining !== 1 ? "s" : ""} remaining`;
    completedEl.textContent = `${completed} completed`;

    // Empty state
    const showEmpty = visible.length === 0;
    empty.setAttribute("aria-hidden", showEmpty ? "false" : "true");
    empty.style.display = showEmpty ? "flex" : "none";

    // Rebuild list (only what's needed via key diffing lite)
    // Remove items not in visible set
    const existingIds = new Set([...list.querySelectorAll("[data-id]")].map(el => el.dataset.id));
    const visibleIds  = new Set(visible.map(t => t.id));

    existingIds.forEach(id => {
      if (!visibleIds.has(id)) {
        const el = list.querySelector(`[data-id="${id}"]`);
        if (el) el.remove();
      }
    });

    // Insert / update in order
    visible.forEach((todo, idx) => {
      let item = list.querySelector(`[data-id="${todo.id}"]`);
      if (!item) {
        item = createTodoElement(todo);
        list.appendChild(item);
      } else {
        // Sync state
        const checkBtn  = item.querySelector(".todo-check");
        const textEl    = item.querySelector(".todo-text");
        checkBtn.classList.toggle("checked", todo.completed);
        checkBtn.setAttribute("aria-pressed", todo.completed ? "true" : "false");
        checkBtn.setAttribute("aria-label",   todo.completed ? "Mark incomplete" : "Mark complete");
        textEl.classList.toggle("done", todo.completed);
        checkBtn.textContent = todo.completed ? "✓" : "";
      }

      // Re-order DOM to match visible order
      const existing = list.children[idx];
      if (existing !== item) list.insertBefore(item, existing || null);
    });
  }

  function createTodoElement(todo) {
    const li = document.createElement("li");
    li.className = "todo-item";
    li.dataset.id = todo.id;

    const date = new Date(todo.createdAt);
    const dateStr = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

    li.innerHTML = `
      <button
        class="todo-check${todo.completed ? " checked" : ""}"
        aria-pressed="${todo.completed}"
        aria-label="${todo.completed ? "Mark incomplete" : "Mark complete"}"
      >${todo.completed ? "✓" : ""}</button>
      <span class="todo-text${todo.completed ? " done" : ""}">${escapeHtml(todo.text)}</span>
      <span class="todo-date" aria-label="Added ${dateStr}">${dateStr}</span>
      <button class="todo-delete" aria-label="Delete task: ${escapeHtml(todo.text)}" title="Delete">✕</button>
    `;

    li.querySelector(".todo-check").addEventListener("click", () => toggleTodo(todo.id));
    li.querySelector(".todo-delete").addEventListener("click", () => deleteTodo(todo.id));

    return li;
  }

  return { init, get initialised() { return initialised; } };
})();


/* ============================================================
   MODULE 4 — WEATHER TELEMETRY DASHBOARD
   Async · Geolocation · Open-Meteo REST API (no key required)
   ============================================================ */

const Weather = (() => {
  let initialised = false;

  /* Open-Meteo API endpoints — free, no API key, HTTPS */
  const GEO_URL     = "https://geocoding-api.open-meteo.com/v1/search";
  const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

  /* WMO weather codes → emoji + description */
  const WMO_CODES = {
    0:  { icon: "☀️",  desc: "Clear sky" },
    1:  { icon: "🌤️", desc: "Mainly clear" },
    2:  { icon: "⛅", desc: "Partly cloudy" },
    3:  { icon: "☁️",  desc: "Overcast" },
    45: { icon: "🌫️", desc: "Foggy" },
    48: { icon: "🌫️", desc: "Icy fog" },
    51: { icon: "🌦️", desc: "Light drizzle" },
    53: { icon: "🌦️", desc: "Moderate drizzle" },
    55: { icon: "🌧️", desc: "Dense drizzle" },
    61: { icon: "🌧️", desc: "Slight rain" },
    63: { icon: "🌧️", desc: "Moderate rain" },
    65: { icon: "🌧️", desc: "Heavy rain" },
    71: { icon: "🌨️", desc: "Slight snow" },
    73: { icon: "🌨️", desc: "Moderate snow" },
    75: { icon: "❄️",  desc: "Heavy snow" },
    77: { icon: "🌨️", desc: "Snow grains" },
    80: { icon: "🌦️", desc: "Light showers" },
    81: { icon: "🌧️", desc: "Moderate showers" },
    82: { icon: "⛈️",  desc: "Violent showers" },
    85: { icon: "🌨️", desc: "Snow showers" },
    86: { icon: "❄️",  desc: "Heavy snow showers" },
    95: { icon: "⛈️",  desc: "Thunderstorm" },
    96: { icon: "⛈️",  desc: "Thunderstorm w/ hail" },
    99: { icon: "⛈️",  desc: "Thunderstorm w/ heavy hail" },
  };

  /* DOM refs */
  let searchForm, searchInput, geoBtn, errorEl, loaderEl, dashboardEl, placeholderEl;

  function init() {
    if (initialised) return;
    initialised = true;

    searchForm   = document.getElementById("weatherForm");
    searchInput  = document.getElementById("weatherInput");
    geoBtn       = document.getElementById("geoBtn");
    errorEl      = document.getElementById("weatherError");
    loaderEl     = document.getElementById("weatherLoader");
    dashboardEl  = document.getElementById("weatherDashboard");
    placeholderEl= document.getElementById("weatherPlaceholder");

    searchForm.addEventListener("submit", e => {
      e.preventDefault();
      const city = searchInput.value.trim();
      if (city) fetchByCity(city);
    });

    geoBtn.addEventListener("click", fetchByGeolocation);
  }

  /* ---- Fetch by city name ---- */
  async function fetchByCity(city) {
    showLoader();
    try {
      const geoRes = await fetch(
        `${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
      );
      if (!geoRes.ok) throw new Error("Geocoding service unavailable.");
      const geoData = await geoRes.json();

      if (!geoData.results || geoData.results.length === 0) {
        throw new Error(`No results found for "${city}". Try a different city name.`);
      }

      const { latitude, longitude, name, admin1, country } = geoData.results[0];
      await fetchWeather(latitude, longitude, name, admin1, country);
    } catch (err) {
      showError(err.message || "Failed to fetch weather data. Please try again.");
    }
  }

  /* ---- Fetch by browser geolocation ---- */
  function fetchByGeolocation() {
    if (!navigator.geolocation) {
      showError("Geolocation is not supported by your browser.");
      return;
    }
    showLoader();
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          const { latitude, longitude } = pos.coords;
          // Reverse geocode via Open-Meteo elevation + city name
          await fetchWeather(latitude, longitude, "Your Location", "", "");
        } catch (err) {
          showError(err.message);
        }
      },
      err => {
        const msgs = {
          1: "Location access denied. Please allow location access or search by city.",
          2: "Your location could not be determined.",
          3: "Location request timed out. Please try again.",
        };
        showError(msgs[err.code] || "Geolocation error.");
      },
      { timeout: 10_000, maximumAge: 300_000 }
    );
  }

  /* ---- Main weather fetch ---- */
  async function fetchWeather(lat, lon, city, region, country) {
    const params = new URLSearchParams({
      latitude:  lat,
      longitude: lon,
      current: [
        "temperature_2m",
        "apparent_temperature",
        "relative_humidity_2m",
        "wind_speed_10m",
        "visibility",
        "uv_index",
        "weather_code",
      ].join(","),
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
      ].join(","),
      forecast_days: 7,
      timezone: "auto",
    });

    const res = await fetch(`${WEATHER_URL}?${params}`);
    if (!res.ok) throw new Error("Weather service unavailable. Please try again.");
    const data = await res.json();

    renderWeather(data, city, region, country);
  }

  /* ---- Render ---- */
  function renderWeather(data, city, region, country) {
    const c = data.current;
    const d = data.daily;

    const code    = c.weather_code;
    const wmo     = WMO_CODES[code] || WMO_CODES[0];
    const locParts = [region, country].filter(Boolean);

    // Current
    document.getElementById("wCity").textContent    = city;
    document.getElementById("wRegion").textContent  = locParts.join(", ") || "—";
    document.getElementById("wIcon").textContent    = wmo.icon;
    document.getElementById("wTemp").textContent    = `${Math.round(c.temperature_2m)}°C`;
    document.getElementById("wFeels").textContent   = `Feels like ${Math.round(c.apparent_temperature)}°C`;
    document.getElementById("wDesc").textContent    = wmo.desc;
    document.getElementById("wHumidity").textContent= `${c.relative_humidity_2m}%`;
    document.getElementById("wWind").textContent    = `${Math.round(c.wind_speed_10m)} km/h`;
    document.getElementById("wVisibility").textContent = c.visibility != null
      ? `${(c.visibility / 1000).toFixed(1)} km` : "—";
    document.getElementById("wUV").textContent      = c.uv_index ?? "—";

    // Forecast
    const grid    = document.getElementById("forecastGrid");
    grid.innerHTML = "";
    const today   = new Date().toDateString();

    d.time.forEach((dateStr, i) => {
      const date    = new Date(dateStr + "T12:00:00");
      const dayCode = d.weather_code[i];
      const dayWmo  = WMO_CODES[dayCode] || WMO_CODES[0];
      const isToday = date.toDateString() === today;
      const dayName = isToday ? "Today" : date.toLocaleDateString(undefined, { weekday: "short" });

      const card = document.createElement("div");
      card.className = `forecast-card${isToday ? " today" : ""}`;
      card.setAttribute("aria-label",
        `${dayName}: ${dayWmo.desc}, High ${Math.round(d.temperature_2m_max[i])}°, Low ${Math.round(d.temperature_2m_min[i])}°`
      );
      card.innerHTML = `
        <span class="forecast-day">${dayName}</span>
        <span class="forecast-icon" aria-hidden="true">${dayWmo.icon}</span>
        <span class="forecast-high">${Math.round(d.temperature_2m_max[i])}°</span>
        <span class="forecast-low">${Math.round(d.temperature_2m_min[i])}°</span>
      `;
      grid.appendChild(card);
    });

    document.getElementById("wUpdated").textContent =
      `Updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;

    showDashboard();
    toast(`Weather loaded for ${city}`, "success");
  }

  /* ---- UI state helpers ---- */
  function showLoader() {
    errorEl.hidden      = true;
    placeholderEl.style.display = "none";
    dashboardEl.hidden  = true;
    loaderEl.hidden     = false;
  }
  function showError(msg) {
    loaderEl.hidden     = true;
    dashboardEl.hidden  = true;
    placeholderEl.style.display = "none";
    errorEl.hidden      = false;
    errorEl.textContent = `⚠ ${msg}`;
  }
  function showDashboard() {
    loaderEl.hidden     = true;
    errorEl.hidden      = true;
    placeholderEl.style.display = "none";
    dashboardEl.hidden  = false;
  }

  return { init, get initialised() { return initialised; } };
})();


/* ============================================================
   MODULE 5 — THEME TOGGLE (Dark / Light)
   ============================================================ */

const ThemeManager = (() => {
  const STORAGE_KEY = "thiranex_theme";

  function init() {
    const saved  = localStorage.getItem(STORAGE_KEY);
    const system = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    apply(saved || system);

    document.getElementById("themeToggle")?.addEventListener("click", toggle);
  }

  function apply(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const btn  = document.getElementById("themeToggle");
    const icon = btn?.querySelector(".theme-icon");
    if (icon) icon.textContent = theme === "dark" ? "☽" : "☀";
    if (btn)  btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* quota */ }
  }

  function toggle() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    apply(current === "dark" ? "light" : "dark");
  }

  return { init };
})();


/* ============================================================
   SHARED UTILITIES
   ============================================================ */

/** Show a transient toast notification */
function toast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const el = document.createElement("div");
  el.className    = `toast ${type}`;
  el.setAttribute("role", "status");
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  el.innerHTML = `<span aria-hidden="true">${icons[type] || ""}</span>${escapeHtml(message)}`;
  container.appendChild(el);

  setTimeout(() => {
    el.classList.add("leaving");
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }, 3000);
}

/** Escape HTML to prevent XSS in dynamic content */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Promise-based delay */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}


/* ============================================================
   BOOT — called once DOM is ready
   ============================================================ */

function boot() {
  ThemeManager.init();
  Router.init();
  // Portfolio is the default view — init eagerly
  Portfolio.init();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
