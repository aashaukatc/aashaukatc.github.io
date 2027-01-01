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

  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const was = b.textContent;
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).innerText.trim()); b.textContent = "Copied"; }
    catch { b.textContent = "Select the text and copy it"; }
    setTimeout(() => { b.textContent = was; }, 2200);
  }));
  $("[data-print]")?.addEventListener("click", () => window.print());

  const form = $("[data-inquiry]");
  if (form) {
    const status = $("[data-status]");
    const lane = () => form.elements.lane.value;
    const syncLane = () => $$("[data-lane]").forEach((el) => { el.hidden = el.dataset.lane !== lane(); });
    const wanted = new URLSearchParams(location.search).get("for");
    const pick = $$("input[name=lane]", form).find((r) => r.value === wanted);
    if (pick) pick.checked = true;
    syncLane();
    form.addEventListener("change", syncLane);
    const compose = () => {
      const v = (n) => form.elements[n].value.trim();
      const topic = $("input[name=lane]:checked", form).dataset.topic;
      return {
        topic,
        subject: `[aftabshaukat.me] ${topic}: ${v("organization") || v("name")}`,
        text: `Attention: Muhammad Aftab Shaukat\n\nTopic: ${topic}\nName: ${v("name")}\nEmail: ${v("email")}\nOrganization: ${v("organization") || "Not given"}\n\n${v("message")}`,
      };
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = compose();
      const endpoint = window.PORTFOLIO_CONTACT_ENDPOINT; // optional, see docs/contact-backend.md
      if (endpoint) {
        status.textContent = "Sending…";
        try {
          const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: form.elements.name.value, email: form.elements.email.value, service: m.topic, message: `Organization: ${form.elements.organization.value.trim() || "Not given"}\n\n${form.elements.message.value}` }) });
          if (!r.ok) throw new Error(String(r.status));
          form.reset(); syncLane();
          status.textContent = "Inquiry sent.";
          return;
        } catch { status.textContent = "Sending failed. Use Copy inquiry, then paste it into an email to info@rootrcm.com."; return; }
      }
      location.href = `mailto:info@rootrcm.com?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.text)}`;
      status.textContent = "Your email app should open with the inquiry filled in. Press Send there. If nothing opened, use Copy inquiry and email info@rootrcm.com.";
    });
    $("[data-copy-inquiry]").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      const m = compose();
      try { await navigator.clipboard.writeText(`${m.subject}\n\n${m.text}`); status.textContent = "Inquiry copied. Paste it into an email to info@rootrcm.com."; }
      catch { status.textContent = "Your browser blocked copying. Use Open email draft."; }
    });
  }

  const rv = $$(".rv");
  if (rv.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    rv.forEach((el) => io.observe(el));
  } else rv.forEach((el) => el.classList.add("in"));
})();
