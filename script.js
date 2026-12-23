// 새로고침하면 이전 위치나 #앵커가 아니라 맨 위에서 시작한다.
history.scrollRestoration = "manual";
if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
  history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: "instant" });
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* 1. Theme Toggle (View Transitions when supported) */
const root = document.documentElement;
const themeBtn = document.getElementById("theme-toggle");

const applyTheme = (theme) => {
  root.setAttribute("data-theme", theme);
  localStorage.setItem("demo-theme", theme);
  if (themeBtn) {
    themeBtn.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
  }
};

const savedTheme = localStorage.getItem("demo-theme");
if (savedTheme === "dark" || savedTheme === "light") {
  applyTheme(savedTheme);
}

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    if (prefersReducedMotion() || !document.startViewTransition) {
      applyTheme(next);
      return;
    }
    document.startViewTransition(() => applyTheme(next));
  });
}

/* 2. Header Scroll State, Progress Bar & Responsive Navbar */
const header = document.getElementById("site-header");
const headerInner = header?.querySelector(".header-inner");
const navMenu = document.getElementById("site-menu");

const updateScroll = () => {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  root.style.setProperty("--scroll-progress", String(progress));
  if (header) {
    header.dataset.scrolled = String(window.scrollY > 8);
  }
};

window.addEventListener("scroll", updateScroll, { passive: true });
updateScroll();

let lastHeaderWidth = 0;
const syncNavLayout = () => {
  if (!header || !headerInner || !navMenu) return;
  const currentWidth = headerInner.clientWidth;
  const wasWide = header.classList.contains("is-wide");

  if (!wasWide && currentWidth <= lastHeaderWidth) return;
  lastHeaderWidth = currentWidth;

  const wasOpen = !wasWide && navMenu.matches(":popover-open");
  header.classList.add("is-measuring");
  header.classList.add("is-wide");
  navMenu.removeAttribute("popover");

  const fits = headerInner.scrollWidth <= headerInner.clientWidth;
  if (!fits) {
    header.classList.remove("is-wide");
    navMenu.setAttribute("popover", "auto");
    if (wasOpen && typeof navMenu.showPopover === "function") {
      try {
        navMenu.showPopover();
      } catch {
        // Ignore if popover cannot reopen immediately
      }
    }
  }

  requestAnimationFrame(() => header.classList.remove("is-measuring"));
};

if (header && headerInner && navMenu) {
  const navObserver = new ResizeObserver(syncNavLayout);
  navObserver.observe(header);
  navObserver.observe(navMenu);
  syncNavLayout();

  navMenu.addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (link && !header.classList.contains("is-wide") && typeof navMenu.hidePopover === "function") {
      navMenu.hidePopover();
    }
  });
}

/* 3. Scrollspy */
const navLinks = [...document.querySelectorAll(".nav-link")];
const sectionObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = `#${entry.target.id}`;
      for (const link of navLinks) {
        if (link.getAttribute("href") === id) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      }
    }
  },
  { rootMargin: "-35% 0px -55% 0px" }
);

document.querySelectorAll("main > section[id]").forEach((sec) => {
  sectionObserver.observe(sec);
});

/* 4. Pointer Origin Ripple for Buttons & Theme Control */
const setPointerOrigin = (e) => {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--x", `${e.clientX - r.left}px`);
  el.style.setProperty("--y", `${e.clientY - r.top}px`);
};

document.querySelectorAll(".hover-btn, .control-btn").forEach((el) => {
  el.addEventListener("pointerenter", setPointerOrigin);
  el.addEventListener("pointerleave", setPointerOrigin);
});

/* 5. Hero Spotlight Glow */
const spotlight = document.getElementById("spotlight");
const heroGlow = spotlight?.parentElement;

if (spotlight && heroGlow) {
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      const r = heroGlow.getBoundingClientRect();
      spotlight.style.setProperty("--mx", `${e.clientX - r.left}px`);
      spotlight.style.setProperty("--my", `${e.clientY - r.top}px`);
      spotlight.dataset.active = "true";
    },
    { passive: true }
  );
}

/* 6. Hero Name Character Highlight on Text Selection */
const heroName = document.getElementById("hero-name");
if (heroName) {
  const charElements = [];
  heroName.querySelectorAll(".name-chars").forEach((group) => {
    const text = group.dataset.text || group.textContent || "";
    group.textContent = "";
    for (const ch of text) {
      const span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;
      group.appendChild(span);
      charElements.push(span);
    }
  });

  let order = [];
  let timers = [];
  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    const active = Boolean(sel && !sel.isCollapsed);
    const backward =
      active &&
      sel.anchorNode &&
      sel.focusNode &&
      Boolean(sel.anchorNode.compareDocumentPosition(sel.focusNode) & Node.DOCUMENT_POSITION_PRECEDING);

    const list = backward ? [...charElements].reverse() : charElements;
    for (const el of list) {
      const selected = active && sel.containsNode(el, true);
      if (selected && !order.includes(el)) {
        order.push(el);
        el.dataset.lit = "";
      } else if (!selected && order.includes(el)) {
        order = order.filter((item) => item !== el);
        delete el.dataset.lit;
      }
    }

    clearTimers();
    if (!order.length) return;
    timers.push(
      window.setTimeout(() => {
        order.forEach((el, idx) => {
          timers.push(window.setTimeout(() => delete el.dataset.lit, idx * 70));
        });
      }, 2000)
    );
  });
}

/* 7. Scroll Reveal */
const revealEls = [...document.querySelectorAll(".reveal")];
if (!prefersReducedMotion() && "IntersectionObserver" in window) {
  revealEls.forEach((el) => el.classList.add("is-ready"));
  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.shown = "true";
        obs.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px" }
  );
  revealEls.forEach((el) => revealObserver.observe(el));
}

/* 8. Copy Email Button */
const copyBtn = document.getElementById("copy-email-btn");
const copyText = document.getElementById("copy-email-text");
const copyTextClone = document.getElementById("copy-email-text-clone");
const copyStatus = document.getElementById("copy-status");

if (copyBtn && copyText && copyTextClone && copyStatus) {
  let resetTimer;
  const defaultLabel = "Copy ja2x0n09@gmail.com";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("ja2x0n09@gmail.com");
      copyText.textContent = "Copied!";
      copyTextClone.textContent = "Copied!";
      copyStatus.textContent = "Email address copied to clipboard.";
    } catch {
      copyText.textContent = "ja2x0n09@gmail.com";
      copyTextClone.textContent = "ja2x0n09@gmail.com";
      copyStatus.textContent = "Email address is ja2x0n09@gmail.com.";
    }
    clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      copyText.textContent = defaultLabel;
      copyTextClone.textContent = defaultLabel;
    }, 2200);
  });
}
