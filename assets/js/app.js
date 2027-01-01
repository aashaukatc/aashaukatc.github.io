/* aftabshaukat.me: theme, navigation, venture filters, dossiers and the inquiry composer. No dependencies. */
(() => {
  "use strict";
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  const themeBtn = $("[data-theme-toggle]");
  const labelTheme = () => themeBtn?.setAttribute("aria-label", root.dataset.theme === "light" ? "Use dark theme" : "Use light theme");
  labelTheme();
  themeBtn?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch { /* storage unavailable */ }
    labelTheme();
  });

  const menu = $("[data-menu]");
  const nav = $("#nav");
  const setMenu = (open) => { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", String(open)); };
  menu?.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav?.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav?.classList.contains("open")) { setMenu(false); menu.focus(); }
  });

  // Filters: the address keeps the choice, so a filtered view can be shared.
  const filters = $$("[data-filter]");
  const items = $$("[data-tier]");
  const apply = (tier) => {
    filters.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === tier)));
    items.forEach((el) => { el.hidden = tier !== "all" && el.dataset.tier !== tier; });
    const grid = $(".bento");
    if (grid) grid.dataset.n = items.filter((el) => !el.hidden).length;
    const live = $("[data-count]");
    if (live) live.textContent = `${items.filter((el) => !el.hidden).length} shown`;
  };
  filters.forEach((b) => b.addEventListener("click", () => {
    apply(b.dataset.filter);
    const url = new URL(location.href);
    b.dataset.filter === "all" ? url.searchParams.delete("tier") : url.searchParams.set("tier", b.dataset.filter);
    history.replaceState(null, "", url);
  }));
  const asked = new URLSearchParams(location.search).get("tier");
  if (filters.some((b) => b.dataset.filter === asked)) apply(asked);

  // Native <dialog> supplies the focus trap, Escape handling and focus return.
  const dialog = $("dialog.dossier");
  if (dialog) {
    $$("[data-dossier]").forEach((b) => b.addEventListener("click", () => {
      const tpl = document.getElementById(b.dataset.dossier);
      $("[data-d-pill]", dialog).replaceChildren($(".pill", b.closest(".v")).cloneNode(true));
      $(".d-body", dialog).replaceChildren(tpl.content.cloneNode(true));
      dialog.showModal();
      dialog.scrollTop = 0;
    }));
    $("[data-close]", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }

  $("[data-print]")?.addEventListener("click", () => window.print());

  // Brief builder: the visitor picks a track, sees the finished brief, then chooses how to send it.
  const form = $("[data-inquiry]");
  if (form) {
    const INBOX = "info@rootrcm.com";
    const status = $("[data-status]");
    const lane = () => form.elements.lane.value;
    const value = (n) => form.elements[n].value.trim();
    const groups = $$("[data-lane]", form);
    const wanted = new URLSearchParams(location.search).get("for");
    const track = { enterprise: "audit", partner: "venture" }[wanted] || wanted;
    const pick = $$("input[name=lane]", form).find((r) => r.value === track);
    if (pick) pick.checked = true;
    const compose = () => {
      const topic = $("input[name=lane]:checked", form).dataset.topic;
      const facts = $$("[data-label]", groups.find((g) => g.dataset.lane === lane()))
        .filter((f) => f.value.trim()).map((f) => `${f.dataset.label}: ${f.value.trim()}`);
      return {
        topic,
        subject: `[aftabshaukat.me] ${topic}: ${value("organization") || value("name") || "New brief"}`,
        text: [`Attention: Muhammad Aftab Shaukat`, `Track: ${topic}`, ...facts, "",
          `From: ${value("name") || "(your name)"}${value("organization") ? `, ${value("organization")}` : ""}`,
          `Email: ${value("email") || "(your email)"}`, "", value("message") || "(what is happening and what should change)"].join("\n"),
      };
    };
    const refresh = () => {
      groups.forEach((g) => { g.hidden = g.dataset.lane !== lane(); });
      $("[data-preview]").textContent = compose().text;
    };
    refresh();
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    const copy = async () => {
      const m = compose();
      try { await navigator.clipboard.writeText(`${m.subject}\n\n${m.text}`); return true; } catch { return false; }
    };
    const send = async () => {
      if (!form.reportValidity()) return;
      const m = compose();
      const endpoint = window.PORTFOLIO_CONTACT_ENDPOINT; // optional, see docs/contact-backend.md
      if (endpoint) {
        status.textContent = "Sending…";
        try {
          const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: value("name"), email: value("email"), service: m.topic, message: m.text }) });
          if (!r.ok) throw new Error(String(r.status));
          form.reset(); refresh();
          status.textContent = "Brief sent.";
        } catch { status.textContent = `Sending failed. Copy the brief and email it to ${INBOX}.`; }
        return;
      }
      location.href = `mailto:${INBOX}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.text)}`;
      status.textContent = `Your email app should open with the brief filled in. Press Send there. If nothing opened, copy the brief and email it to ${INBOX}.`;
    };
    form.addEventListener("submit", (e) => { e.preventDefault(); send(); });
    $("[data-send]").addEventListener("click", send);
    $("[data-copy-inquiry]").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      status.textContent = await copy() ? `Brief copied. Paste it into an email to ${INBOX} or a LinkedIn message.` : "Your browser blocked copying. Select the brief above and copy it.";
    });
    $("[data-linkedin]").addEventListener("click", (e) => {
      if (!form.reportValidity()) return;
      const url = e.currentTarget.dataset.linkedin;
      const copied = copy();
      window.open(url, "_blank", "noopener");
      copied.then((ok) => { status.textContent = ok ? "Brief copied. Paste it into a LinkedIn message." : "Copy the brief above and paste it into a LinkedIn message."; });
    });
  }
})();
