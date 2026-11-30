(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Entrée du hero */
  const hero = $("main > section:first-of-type");
  if (hero) {
    const left = $(".lg\\:col-span-8", hero);
    if (left)
      Array.from(left.children).forEach((el, i) => {
        el.classList.add("hero-in");
        el.style.setProperty("--delay", 150 + i * 130 + "ms");
      });
    const card = $(".lg\\:col-span-4 > div", hero);
    if (card) {
      card.classList.add("hero-in");
      card.style.setProperty("--delay", "700ms");
      setTimeout(() => card.classList.add("floaty"), 1800);
    }
    const mainCta = $('a[href="#diagnostic"]', hero);
    if (mainCta) mainCta.classList.add("cta-halo", "shine");
  }
  const headerCta = $('header a[href="#diagnostic"]');
  if (headerCta) headerCta.classList.add("shine");
  const formBtn = $('#contactForm button[type="submit"]');
  if (formBtn) formBtn.classList.add("shine");

  /*  Apparition au défilement  */
  const targets = [];
  const add = (sel, opts = {}) => {
    $$(sel).forEach((el, i) => {
      el.classList.add("reveal");
      if (opts.type) el.classList.add(opts.type);
      el.style.setProperty(
        "--delay",
        (opts.stagger ? (i % (opts.cols || 4)) * 110 : 0) + "ms",
      );
      targets.push(el);
    });
  };

  add("#qui-sommes-nous .lg\\:col-span-5", { type: "reveal-left" });
  add("#qui-sommes-nous .lg\\:col-span-7", { type: "reveal-right" });
  add("#qui-sommes-nous .lg\\:col-span-7 .grid > div", {
    stagger: true,
    cols: 3,
    type: "reveal-zoom",
  });
  add("#nos-domaines-qhse .text-center");
  add("#nos-domaines-qhse .grid > div", { stagger: true, cols: 4 });
  add("#services .flex.flex-col.md\\:flex-row");
  add("#services .grid > div", { stagger: true, cols: 3 });
  add("#methodologie .text-center");
  add("#methodologie .grid > div", {
    stagger: true,
    cols: 5,
    type: "reveal-zoom",
  });
  add("#secteurs .text-center");
  add("#secteurs .grid > div", { stagger: true, cols: 7, type: "reveal-zoom" });
  add(
    "section.bg-slate-50.border-t:not(#methodologie) .lg\\:col-span-6:first-child",
    { type: "reveal-left" },
  );
  add(
    "section.bg-slate-50.border-t:not(#methodologie) .lg\\:col-span-6:last-child",
    { type: "reveal-right" },
  );
  add("#diagnostic .lg\\:col-span-5", { type: "reveal-left" });
  add("#diagnostic .lg\\:col-span-7", { type: "reveal-right" });
  add("footer .grid > div", { stagger: true, cols: 4 });

  // Métriques flottantes
  add("section.relative.z-20 > div > div", { stagger: true, cols: 4 });

  // Barres de l'impact : démarrent à 0
  const bars = $$("section.bg-slate-50 .bg-slate-100.rounded-full > div");
  bars.forEach((b) => {
    b.dataset.w = b.style.width;
    if (!reduce) {
      b.style.width = "0";
      b.style.transition = "width 1.4s cubic-bezier(.22,1,.36,1) .2s";
    }
  });

  /*  Compteurs animés */
  const counters = $$("section.relative.z-20 .font-display")
    .map((el) => {
      const m = el.textContent.trim().match(/^(\D*)(\d+)(\D*)$/);
      return m ? { el, pre: m[1], end: +m[2], suf: m[3] } : null;
    })
    .filter(Boolean);

  const runCounter = ({ el, pre, end, suf }) => {
    if (reduce || end === 0) return;
    const dur = 1800,
      t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(end * eased) + suf;
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = pre + "0" + suf;
    requestAnimationFrame(tick);
  };

  /*  Observer  */
  if (reduce || !("IntersectionObserver" in window)) {
    targets.forEach((t) => t.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const el = e.target;
          el.classList.add("is-visible");
          io.unobserve(el);
          // Rend la main à Tailwind (hover, etc.) une fois l'animation finie
          setTimeout(() => {
            el.classList.remove(
              "reveal",
              "reveal-left",
              "reveal-right",
              "reveal-zoom",
              "is-visible",
            );
            el.style.removeProperty("--delay");
          }, 1800);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" },
    );
    targets.forEach((t) => io.observe(t));

    const io2 = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io2.unobserve(e.target);
          if (e.target.dataset.counter !== undefined)
            runCounter(counters[+e.target.dataset.counter]);
          if (e.target.dataset.w) e.target.style.width = e.target.dataset.w;
        });
      },
      { threshold: 0.5 },
    );
    counters.forEach((c, i) => {
      c.el.dataset.counter = i;
      io2.observe(c.el);
    });
    bars.forEach((b) => io2.observe(b));
  }

  /*  Barre de progression + retour en haut + menu  */
  const progress = document.createElement("div");
  progress.id = "scroll-progress";
  document.body.appendChild(progress);

  const topBtn = document.createElement("button");
  topBtn.id = "back-to-top";
  topBtn.setAttribute("aria-label", "Retour en haut");
  topBtn.innerHTML =
    '<span class="material-symbols-outlined">arrow_upward</span>';
  topBtn.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "smooth" }),
  );
  document.body.appendChild(topBtn);

  const header = $("header");
  const navEl = $("header nav");
  const navLinks = $$("header nav a:not(.nav-cta)");
  const sections = navLinks
    .map((a) => a.getAttribute("href"))
    .filter((h) => h && h.length > 1)
    .map((h) => $(h))
    .filter(Boolean);

  let lastActive = null;
  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
    topBtn.classList.toggle("is-shown", y > 600);
    if (header) header.classList.toggle("is-scrolled", y > 10);

    let current = null;
    sections.forEach((s) => {
      if (s.getBoundingClientRect().top <= 140) current = s.id;
    });
    const dg = $("#diagnostic");
    if (dg && dg.getBoundingClientRect().top <= 140) current = "diagnostic";
    if (!current) current = "__top";
    const target = current === "__top" ? "#" : "#" + current;
    $$("#mobile-menu a.m-link").forEach((a) =>
      a.classList.toggle("is-current", a.getAttribute("href") === target),
    );
    let activeLink = null;
    navLinks.forEach((a) => {
      const on =
        a.getAttribute("href") === (current === "__top" ? "#" : "#" + current);
      a.classList.toggle("is-active", on);
      if (on) activeLink = a;
    });
    if (
      activeLink &&
      activeLink !== lastActive &&
      navEl &&
      navEl.scrollWidth > navEl.clientWidth
    ) {
      navEl.scrollTo({
        left:
          activeLink.offsetLeft -
          (navEl.clientWidth - activeLink.offsetWidth) / 2,
        behavior: "smooth",
      });
    }
    lastActive = activeLink;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /*  Formulaire : message de confirmation  */
  const form = $("#contactForm");
  const successMsg = $("#formSuccess");
  if (form && successMsg) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      successMsg.classList.remove("hidden");
      form.reset();
      setTimeout(() => successMsg.classList.add("hidden"), 6000);
    });
  }

  /*  Menu mobile (hamburger animé + sous-menus pour chaque section)  */
  const actions = $("header .flex.items-center.gap-4");
  if (header && actions) {
    // Identifiants sur les blocs de la page pour pouvoir y accéder depuis le menu
    const tag = (sel, prefix) =>
      $$(sel).forEach((el, i) => {
        if (!el.id) el.id = prefix + (i + 1);
      });
    tag("#services .grid > div", "service-");
    tag("#nos-domaines-qhse .grid > div", "pilier-");
    tag("#methodologie .grid > div", "etape-");
    tag("#secteurs .grid > div", "secteur-");
    const principes = $("#qui-sommes-nous .lg\\:col-span-7 .pt-4");
    if (principes && !principes.id) principes.id = "principes";
    const pourquoi = $("section.bg-slate-50.border-t:not(#methodologie)");
    if (pourquoi && !pourquoi.id) pourquoi.id = "pourquoi-nous";

    // Structure du menu : [lien principal, icône, [ [icône, libellé, cible], ... ]]
    const MENU = [
      { href: "#", label: "Accueil", icon: "home" },
      {
        href: "#qui-sommes-nous",
        label: "Qui sommes-nous",
        icon: "groups",
        subs: [
          ["badge", "Notre cabinet", "#qui-sommes-nous"],
          ["verified_user", "Nos 6 principes", "#principes"],
          ["psychology", "Pourquoi nous choisir", "#pourquoi-nous"],
        ],
      },
      {
        href: "#nos-domaines-qhse",
        label: "Domaines QHSE",
        icon: "verified_user",
        subs: [
          ["verified", "Qualité", "#pilier-1"],
          ["clean_hands", "Hygiène", "#pilier-2"],
          ["shield", "SST & Sécurité", "#pilier-3"],
          ["eco", "Environnement", "#pilier-4"],
        ],
      },
      {
        href: "#services",
        label: "Services",
        icon: "design_services",
        subs: [
          ["fact_check", "Audit QHSE & Diagnostics", "#service-1"],
          ["support_agent", "Conseil & Accompagnement SMI", "#service-2"],
          ["school", "Formations Certifiantes", "#service-3"],
          ["warning", "Analyse & Maîtrise des Risques", "#service-4"],
          ["folder_copy", "Gestion Documentaire QHSE", "#service-5"],
          ["gavel", "Veille Réglementaire & Juridique", "#service-6"],
        ],
      },
      {
        href: "#methodologie",
        label: "Méthodologie",
        icon: "timeline",
        subs: [
          ["troubleshoot", "Diagnostic approfondi", "#etape-1"],
          ["edit_calendar", "Plan stratégique", "#etape-2"],
          ["settings_suggest", "Déploiement terrain", "#etape-3"],
          ["monitoring", "Suivi & audits blancs", "#etape-4"],
          ["published_with_changes", "Amélioration continue", "#etape-5"],
        ],
      },
      {
        href: "#secteurs",
        label: "Secteurs",
        icon: "domain",
        subs: [
          ["nutrition", "Agroalimentaire", "#secteur-1"],
          ["precision_manufacturing", "Industrie & Usines", "#secteur-2"],
          ["construction", "BTP & Chantiers", "#secteur-3"],
          ["local_hospital", "Santé & Cliniques", "#secteur-4"],
          ["hotel", "Hôtellerie", "#secteur-5"],
          ["local_shipping", "Transport & Fret", "#secteur-6"],
          ["account_balance", "ONG & État", "#secteur-7"],
        ],
      },
      { href: "#diagnostic", label: "Contact", icon: "contact_support" },
    ];

    const toggle = document.createElement("button");
    toggle.id = "mobile-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", "Ouvrir le menu");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "mobile-menu");
    toggle.innerHTML = '<span class="burger"><i></i><i></i><i></i></span>';
    actions.appendChild(toggle);

    const chevron =
      '<span class="material-symbols-outlined chev">chevron_right</span>';
    const ico = (name) =>
      '<span class="m-ico"><span class="material-symbols-outlined">' +
      name +
      "</span></span>";
    let idx = 0;

    const row = (m) => {
      const i = idx++;
      if (!m.subs) {
        return (
          '<a class="m-link m-item" style="--i:' +
          i +
          '" href="' +
          m.href +
          '">' +
          ico(m.icon) +
          '<span class="m-label">' +
          m.label +
          "</span>" +
          chevron +
          "</a>"
        );
      }
      return (
        '<div class="m-group m-item' +
        (m.open ? " is-open" : "") +
        '" data-default="' +
        (m.open ? "1" : "0") +
        '" style="--i:' +
        i +
        '">' +
        '<div class="m-group-head">' +
        '<a class="m-link" href="' +
        m.href +
        '">' +
        ico(m.icon) +
        '<span class="m-label">' +
        m.label +
        "</span></a>" +
        '<button type="button" class="m-expand" aria-expanded="' +
        (m.open ? "true" : "false") +
        '" aria-label="Afficher : ' +
        m.label +
        '"><span class="material-symbols-outlined">expand_more</span></button>' +
        "</div>" +
        '<div class="m-sub"><div class="m-sub-inner">' +
        m.subs
          .map(
            (sv) =>
              '<a class="m-sublink" href="' +
              sv[2] +
              '"><span class="material-symbols-outlined">' +
              sv[0] +
              "</span><span>" +
              sv[1] +
              "</span></a>",
          )
          .join("") +
        "</div></div>" +
        "</div>"
      );
    };

    const menu = document.createElement("div");
    menu.id = "mobile-menu";
    menu.innerHTML =
      MENU.map(row).join("") +
      '<div class="m-actions m-item" style="--i:' +
      idx++ +
      '">' +
      '<a class="m-btn primary" href="#diagnostic"><span class="material-symbols-outlined" style="font-size:20px">assignment_turned_in</span>Demander un diagnostic</a>' +
      '<a class="m-btn call" href="tel:+237696559029"><span class="material-symbols-outlined" style="font-size:20px">call</span>Appeler</a>' +
      '<a class="m-btn wa" href="https://wa.me/237696559029" target="_blank" rel="noopener noreferrer"><span class="material-symbols-outlined" style="font-size:20px">chat</span>WhatsApp</a>' +
      "</div>";
    document.body.appendChild(menu); // hors de l'en-tête (le flou de l'en-tête casse le positionnement fixe)

    // Accordéon : une seule section dépliée à la fois
    const groups = $$(".m-group", menu);
    const setGroup = (g, open) => {
      g.classList.toggle("is-open", open);
      $(".m-expand", g).setAttribute("aria-expanded", String(open));
    };
    groups.forEach((g) => {
      $(".m-expand", g).addEventListener("click", () => {
        const willOpen = !g.classList.contains("is-open");
        groups.forEach((o) => setGroup(o, o === g ? willOpen : false));
      });
    });

    const syncHeaderHeight = () =>
      document.documentElement.style.setProperty(
        "--header-h",
        header.offsetHeight + "px",
      );
    syncHeaderHeight();
    window.addEventListener("resize", syncHeaderHeight);
    const setOpen = (open) => {
      if (open) syncHeaderHeight();
      menu.classList.toggle("is-open", open);
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        open ? "Fermer le menu" : "Ouvrir le menu",
      );
      if (!open)
        setTimeout(
          () => groups.forEach((g) => setGroup(g, g.dataset.default === "1")),
          300,
        );
    };
    toggle.addEventListener("click", () =>
      setOpen(!menu.classList.contains("is-open")),
    );
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 1024) setOpen(false);
    });
  }

  /*  Compléments mobile  */
  // Chargement différé des images hors hero (économie de données)
  $$("img").forEach((img) => {
    if (hero && hero.contains(img)) return;
    img.loading = "lazy";
    img.decoding = "async";
  });

  // Verrouille le défilement quand le menu est ouvert + fermeture au clic extérieur
  const mm = $("#mobile-menu");
  if (mm) {
    new MutationObserver(() =>
      document.body.classList.toggle(
        "menu-open",
        mm.classList.contains("is-open"),
      ),
    ).observe(mm, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("click", (e) => {
      if (
        mm.classList.contains("is-open") &&
        !e.target.closest("#mobile-menu, #mobile-toggle")
      ) {
        const t = $("#mobile-toggle");
        if (t) t.click();
      }
    });
  }

  // Barre d'action fixe (Appeler / WhatsApp / Diagnostic), visible sur mobile uniquement via le CSS
  const bar = document.createElement("div");
  bar.id = "mobile-bar";
  bar.innerHTML =
    '<a class="b-call" href="tel:+237696559029" aria-label="Appeler"><span class="material-symbols-outlined">call</span>Appeler</a>' +
    '<a class="b-wa" href="https://wa.me/237696559029" target="_blank" rel="noopener noreferrer"><span class="material-symbols-outlined">chat</span>WhatsApp</a>' +
    '<a class="b-diag" href="#diagnostic"><span class="material-symbols-outlined">assignment_turned_in</span>Diagnostic</a>';
  document.body.appendChild(bar);

  // Masque la barre quand le formulaire est à l'écran (inutile à ce moment-là)
  const formSection = $("#diagnostic");
  if (formSection && "IntersectionObserver" in window) {
    new IntersectionObserver(
      (es) =>
        es.forEach((e) => bar.classList.toggle("is-hidden", e.isIntersecting)),
      { threshold: 0.25 },
    ).observe(formSection);
  }
})();
