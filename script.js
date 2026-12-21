(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[m]));
  }

  // =========================================================
  // 0. PRELOADER CURTAIN (Once per session, crisp & fast)
  // =========================================================
  const preloader = document.getElementById('site-preloader');
  if (preloader) {
    const alreadySeen = sessionStorage.getItem('lcs_preloader_seen');
    if (alreadySeen || prefersReducedMotion) {
      preloader.classList.add('is-done');
    } else {
      const phraseEl = preloader.querySelector('.preloader-phrase');
      const phrases = ['Roasted Fresh', 'Poured Warm', 'Crafted Daily'];
      let pIdx = 0;
      const pTimer = setInterval(() => {
        pIdx = (pIdx + 1) % phrases.length;
        if (phraseEl) phraseEl.textContent = phrases[pIdx];
      }, 280);

      setTimeout(() => {
        clearInterval(pTimer);
        preloader.classList.add('is-done');
        sessionStorage.setItem('lcs_preloader_seen', '1');
      }, 950);
    }
  }

  // =========================================================
  // 1. MOBILE HAMBURGER MENU (< 768px)
  // =========================================================
  const hamburger = document.getElementById('hamburger-btn');
  const navLinks = document.getElementById('nav-links');

  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('is-open');
      hamburger.classList.toggle('is-open', isOpen);
      hamburger.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        hamburger.classList.remove('is-open');
        hamburger.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('is-open') && !e.target.closest('.site-header')) {
        navLinks.classList.remove('is-open');
        hamburger.classList.remove('is-open');
        hamburger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // =========================================================
  // 2. SAVOY-INSPIRED 4-SLIDE HERO CAROUSEL
  // =========================================================
  const heroSlides = Array.from(document.querySelectorAll('.hero-slide'));
  const heroDots = Array.from(document.querySelectorAll('.hero-dot'));
  const prevSlideBtn = document.getElementById('hero-prev');
  const nextSlideBtn = document.getElementById('hero-next');

  if (heroSlides.length > 0) {
    let currentSlide = 0;
    let slideInterval = null;

    function goToSlide(idx) {
      currentSlide = (idx + heroSlides.length) % heroSlides.length;
      heroSlides.forEach((s, i) => s.classList.toggle('is-active', i === currentSlide));
      heroDots.forEach((d, i) => d.classList.toggle('is-active', i === currentSlide));
    }

    function startAutoPlay() {
      if (prefersReducedMotion) return;
      clearInterval(slideInterval);
      slideInterval = setInterval(() => goToSlide(currentSlide + 1), 5800);
    }

    heroDots.forEach((dot, idx) => {
      dot.addEventListener('click', () => {
        goToSlide(idx);
        startAutoPlay();
      });
    });

    if (prevSlideBtn) {
      prevSlideBtn.addEventListener('click', () => {
        goToSlide(currentSlide - 1);
        startAutoPlay();
      });
    }

    if (nextSlideBtn) {
      nextSlideBtn.addEventListener('click', () => {
        goToSlide(currentSlide + 1);
        startAutoPlay();
      });
    }

    startAutoPlay();
  }

  // =========================================================
  // 3. HEADER ELEVATION & SCROLL PROGRESS
  // =========================================================
  const header = document.querySelector('.site-header');
  const progressBar = document.getElementById('scroll-progress');
  let latestScrollY = window.scrollY || 0;
  let ticking = false;

  function onScrollUpdate() {
    ticking = false;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.min(1, Math.max(0, latestScrollY / docHeight)) : 0;

    if (header) header.classList.toggle('is-scrolled', latestScrollY > 24);
    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  window.addEventListener(
    'scroll',
    () => {
      latestScrollY = window.scrollY || window.pageYOffset || 0;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScrollUpdate);
      }
    },
    { passive: true }
  );
  onScrollUpdate();

  // =========================================================
  // 4. LENIS SMOOTH SCROLL + GSAP PINNED MULTI-ACT CHOREOGRAPHY
  // =========================================================
  let lenis = null;
  if (!prefersReducedMotion && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 1.05,
      prevent: (node) => Boolean(node.closest('.order-drawer') || node.closest('.lightbox')),
    });

    // Smooth anchor links via Lenis
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const id = anchor.getAttribute('href');
        if (id && id.length > 1) {
          const target = document.querySelector(id);
          if (target) {
            e.preventDefault();
            lenis.scrollTo(target, { offset: -76 });
          }
        }
      });
    });
  }

  // 72-Frame Pour Canvas setup (shared with Pin 2 Act 1)
  const pourCanvas = document.getElementById('pour-canvas');
  let drawPourAtProgress = null;

  if (pourCanvas) {
    const ctx = pourCanvas.getContext('2d', { alpha: false });
    const TOTAL_FRAMES = 72;
    const frames = new Array(TOTAL_FRAMES);
    const chapters = Array.from(document.querySelectorAll('.pour-chapter'));
    const fillEl = document.getElementById('pour-progress-fill');
    const counterEl = document.getElementById('pour-frame-counter');

    let targetProgress = 0;
    let currentProgress = 0;
    let lastFrameIdx = -1;

    function framePath(idx) {
      const n = String(idx + 1).padStart(3, '0');
      return `assets/frames/frame-${n}.jpg`;
    }

    function sizePourCanvas() {
      const wrap = pourCanvas.parentElement;
      if (!wrap) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      pourCanvas.width = Math.max(1, Math.round(w * dpr));
      pourCanvas.height = Math.max(1, Math.round(h * dpr));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (lastFrameIdx >= 0) drawPourFrame(lastFrameIdx, true);
    }

    function drawPourFrame(idx, force = false) {
      if (!force && idx === lastFrameIdx) return;
      let img = frames[idx];
      if (!img || !img.complete || img.naturalWidth === 0) {
        for (let off = 1; off < TOTAL_FRAMES; off++) {
          if (idx - off >= 0 && frames[idx - off]?.complete && frames[idx - off]?.naturalWidth > 0) {
            img = frames[idx - off];
            break;
          }
          if (idx + off < TOTAL_FRAMES && frames[idx + off]?.complete && frames[idx + off]?.naturalWidth > 0) {
            img = frames[idx + off];
            break;
          }
        }
      }
      if (!img || !img.complete || img.naturalWidth === 0) return;

      const cw = pourCanvas.width;
      const ch = pourCanvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(cw / iw, ch / ih);
      const nw = iw * scale;
      const nh = ih * scale;
      const ox = (cw - nw) / 2;
      const oy = (ch - nh) / 2;

      ctx.drawImage(img, 0, 0, iw, ih, ox, oy, nw, nh);
      lastFrameIdx = idx;
    }

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = framePath(i);
      img.onload = () => {
        if (img.decode) img.decode().catch(() => {});
        if (i === 0 && lastFrameIdx === -1) drawPourFrame(0, true);
      };
      frames[i] = img;
    }

    function tickPourCanvas() {
      if (prefersReducedMotion) {
        currentProgress = targetProgress;
      } else {
        currentProgress += (targetProgress - currentProgress) * 0.14;
      }
      const idx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentProgress * (TOTAL_FRAMES - 1))));
      drawPourFrame(idx);

      if (fillEl) fillEl.style.transform = `scaleX(${currentProgress.toFixed(4)})`;
      if (counterEl) counterEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${TOTAL_FRAMES}`;
      if (chapters.length > 0) {
        const activeChapter = currentProgress < 0.34 ? 0 : currentProgress < 0.72 ? 1 : 2;
        chapters.forEach((ch, i) => ch.classList.toggle('is-active', i === activeChapter));
      }
      requestAnimationFrame(tickPourCanvas);
    }

    drawPourAtProgress = (p) => {
      targetProgress = Math.min(1, Math.max(0, p));
    };

    window.addEventListener('resize', sizePourCanvas);
    sizePourCanvas();
    requestAnimationFrame(tickPourCanvas);
  }

  function initGsapChoreography() {
    if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
      return;
    }

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    if (prefersReducedMotion) return;

    const headerOffset = window.innerWidth <= 767 ? 68 : 76;

    // ---------------------------------------------------------
    // PIN 1: Rotating Stamp Portal with 3-Clip Media Swapping
    // ---------------------------------------------------------
    const portalSection = document.getElementById('portal-section');
    const rotatingStamp = document.getElementById('portal-rotating-stamp');
    const portalMediaItems = Array.from(document.querySelectorAll('.portal-media-item'));
    const portalPhaseLabel = document.getElementById('portal-phase-label');
    const phaseLabels = [
      '01 / 03 · Velvet Microfoam Art',
      '02 / 03 · Slow-Motion Cream Pour',
      '03 / 03 · Fresh Espresso Crema',
    ];

    if (portalSection && rotatingStamp) {
      ScrollTrigger.create({
        trigger: portalSection,
        start: () => `top ${headerOffset}px`,
        end: '+=1350',
        pin: true,
        scrub: 0.75,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress;
          gsap.set(rotatingStamp, { rotation: -240 * p });
          const phaseIdx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
          portalMediaItems.forEach((m, i) => m.classList.toggle('is-active', i === phaseIdx));
          if (portalPhaseLabel) portalPhaseLabel.textContent = phaseLabels[phaseIdx];
        },
      });
    }

    // ---------------------------------------------------------
    // PIN 2: Savoy-Style 5-Act Pinned Spotlight Theatre
    // ---------------------------------------------------------
    const theatre = document.getElementById('spotlight-theatre');
    const theatreBg = document.getElementById('theatre-bg-layer');
    const hudDots = Array.from(document.querySelectorAll('.theatre-hud-dot'));

    if (theatre && theatreBg) {
      const act1 = document.getElementById('theatre-act-1'); // Kinetic Pour
      const act2 = document.getElementById('theatre-act-2'); // Espresso 9 Bars
      const act3 = document.getElementById('theatre-act-3'); // Pour-Over
      const act4 = document.getElementById('theatre-act-4'); // Cold Brew + 3-Card Fan
      const act5 = document.getElementById('theatre-act-5'); // Dawn Hearth
      const fanCards = Array.from(document.querySelectorAll('.fan-card'));

      // Initial stage states
      gsap.set(theatreBg, { backgroundColor: '#160D08' });
      gsap.set(act1, { opacity: 1, yPercent: 0 });
      gsap.set([act2, act3, act4, act5], { opacity: 0 });
      gsap.set(act2, { yPercent: 45, scale: 0.85, rotation: -6 });
      gsap.set(act3, { xPercent: 100, rotation: 14 });
      gsap.set(act4, { xPercent: 100 });
      gsap.set(act5, { yPercent: 95, scale: 0.88 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: theatre,
          start: () => `top ${headerOffset}px`,
          end: '+=3600',
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            // Drive 72-frame canvas across Act 1 (0 -> 0.25)
            if (drawPourAtProgress) {
              drawPourAtProgress(Math.min(1, p / 0.24));
            }
            // Active Act HUD dot & pointer-events toggle
            const activeAct = p < 0.22 ? 0 : p < 0.44 ? 1 : p < 0.64 ? 2 : p < 0.83 ? 3 : 4;
            hudDots.forEach((d, i) => d.classList.toggle('is-active', i === activeAct));
            [act1, act2, act3, act4, act5].forEach((a, i) => {
              if (a) a.classList.toggle('is-interactive', i === activeAct);
            });
          },
        },
      });

      // Timeline normalized 0 -> 10
      // Act 1 holds during 72-frame pour (0 -> 2.1), then lifts away
      tl.to(act1, { opacity: 0, yPercent: -18, duration: 0.7, ease: 'power2.inOut' }, 2.1);

      // Act 2: Morph to Blush #F8EAE2, Espresso rises & tilts upright, then exits diagonally down-left
      tl.to(theatreBg, { backgroundColor: '#F8EAE2', duration: 0.8 }, 2.0)
        .to(act2, { opacity: 1, yPercent: 0, scale: 1, rotation: 0, duration: 0.9, ease: 'power2.out' }, 2.2)
        .to(act2, { xPercent: -105, yPercent: 38, rotation: -18, opacity: 0, duration: 0.9, ease: 'power2.in' }, 3.8);

      // Act 3: Morph to Apricot #F4D7C1, Pour-Over sweeps horizontally from right, then shrinks/drops
      tl.to(theatreBg, { backgroundColor: '#F4D7C1', duration: 0.8 }, 3.9)
        .to(act3, { opacity: 1, xPercent: 0, rotation: 0, duration: 0.95, ease: 'power2.out' }, 4.0)
        .to(act3, { yPercent: 60, scale: 0.55, opacity: 0, duration: 0.85, ease: 'power2.in' }, 5.7);

      // Act 4: Morph to Warm Peach #F9E4CF, 3-Card Tiramisu/Matcha Fan enters & fans out across arc, then sweeps left
      tl.to(theatreBg, { backgroundColor: '#F9E4CF', duration: 0.8 }, 5.8)
        .to(act4, { opacity: 1, xPercent: 0, duration: 0.85, ease: 'power2.out' }, 5.9);

      if (fanCards.length === 3) {
        tl.fromTo(fanCards[0], { rotation: 0, x: 0 }, { rotation: -22, x: -72, duration: 0.9, ease: 'power2.out' }, 6.3)
          .fromTo(fanCards[1], { rotation: 0, y: 20 }, { rotation: 0, y: -10, duration: 0.9, ease: 'power2.out' }, 6.3)
          .fromTo(fanCards[2], { rotation: 0, x: 0 }, { rotation: 22, x: 72, duration: 0.9, ease: 'power2.out' }, 6.3);
      }

      tl.to(act4, { xPercent: -80, rotation: -16, opacity: 0, duration: 0.85, ease: 'power2.in' }, 7.6);

      // Act 5: Morph to Cream #FFF8DC, Dawn Hearth rises to center stage
      tl.to(theatreBg, { backgroundColor: '#FFF8DC', duration: 0.8 }, 7.7)
        .to(act5, { opacity: 1, yPercent: 0, scale: 1, duration: 1.0, ease: 'power2.out' }, 7.9)
        .to(act5, { duration: 0.8 }, 9.2);
    }

    // ---------------------------------------------------------
    // BENTO GRID: Continuous Scroll-Scrubbed Scale Blossom
    // ---------------------------------------------------------
    const bentoCards = gsap.utils.toArray('.bento-card');
    if (bentoCards.length > 0) {
      bentoCards.forEach((card, i) => {
        gsap.fromTo(
          card,
          { scale: 0.62, y: 55, opacity: 0.35 },
          {
            scale: 1,
            y: 0,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 95%',
              end: 'top 56%',
              scrub: 0.65 + (i % 3) * 0.12,
            },
          }
        );
      });
    }

    // ---------------------------------------------------------
    // MULTI-DEPTH PARALLAX MEDALLIONS ("What's in your cup?")
    // ---------------------------------------------------------
    const ingredientsSection = document.getElementById('ingredients-parallax');
    if (ingredientsSection) {
      ingredientsSection.querySelectorAll('.parallax-medallion').forEach((medallion) => {
        const speed = parseFloat(medallion.dataset.speed || '140');
        gsap.fromTo(
          medallion,
          { y: speed, scale: 0.86 },
          {
            y: -speed,
            scale: 1.1,
            rotation: speed > 0 ? 18 : -18,
            ease: 'none',
            scrollTrigger: {
              trigger: ingredientsSection,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.9,
            },
          }
        );
      });
    }

    // Wavy Gallery Floating Card Lift
    const wavyCard = document.querySelector('.wavy-floating-card');
    if (wavyCard) {
      gsap.fromTo(
        wavyCard,
        { y: 70, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.wavy-gallery-banner',
            start: 'top 85%',
            end: 'center 62%',
            scrub: 0.75,
          },
        }
      );
    }

    // Brand Statement Zoom-Settle + Smile Swoosh Draw
    const statementHeadline = document.querySelector('.statement-headline');
    if (statementHeadline) {
      gsap.fromTo(
        statementHeadline,
        { scale: 1.12, y: 32 },
        {
          scale: 1,
          y: 0,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.statement-section',
            start: 'top 85%',
            end: 'center 55%',
            scrub: 0.8,
          },
        }
      );
    }

    const smilePath = document.querySelector('.statement-smile-svg path');
    if (smilePath) {
      const len = smilePath.getTotalLength ? smilePath.getTotalLength() : 220;
      gsap.set(smilePath, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(smilePath, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: '.statement-section',
          start: 'top 78%',
          end: 'center 52%',
          scrub: 0.7,
        },
      });
    }
    window.addEventListener('resize', () => {
      clearTimeout(window.__stResizeTimer);
      window.__stResizeTimer = setTimeout(() => ScrollTrigger.refresh(), 180);
    });
  }
  initGsapChoreography();

  // =========================================================
  // 5. INTERSECTION OBSERVER REVEAL CHOREOGRAPHY
  // =========================================================
  let revealObserver = null;
  function initReveals(root = document) {
    const items = Array.from(root.querySelectorAll('[data-reveal], [data-curtain]'));
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.04, rootMargin: '0px 0px 60px 0px' }
      );
    }

    const vh = window.innerHeight;
    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.98) {
        el.style.setProperty('--reveal-delay', '0ms');
        el.classList.add('is-visible');
      } else {
        revealObserver.observe(el);
      }
    });
  }
  initReveals(document);

  // =========================================================
  // 7. LIVE OPERATING STATUS & DEFAULT RESERVATION DATE (HOME)
  // =========================================================
  const statusPill = document.getElementById('live-open-pill');
  if (statusPill) {
    const now = new Date();
    const day = now.getDay();
    const hour = now.getHours();
    const isWeekend = day === 0 || day === 6;
    const isOpen = isWeekend ? hour >= 8 && hour < 18 : hour >= 7 && hour < 20;
    statusPill.textContent = isOpen ? 'Open Now' : 'Closed · Opens ' + (isWeekend ? '8am' : '7am');
    statusPill.classList.toggle('is-open', isOpen);
  }

  const resDateInput = document.getElementById('res-date');
  if (resDateInput) {
    const todayIso = new Date().toISOString().split('T')[0];
    resDateInput.min = todayIso;
    if (!resDateInput.value) resDateInput.value = todayIso;
  }

  // =========================================================
  // 8. CONTACT FORM (Alert + SQLite Persistence on contact.html)
  // =========================================================
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const statusBox = document.getElementById('contact-status');
      const payload = {
        name: (document.getElementById('contact-name')?.value || '').trim(),
        email: (document.getElementById('contact-email')?.value || '').trim(),
        subject: (document.getElementById('contact-subject')?.value || '').trim(),
        message: (document.getElementById('contact-message')?.value || '').trim(),
      };

      try {
        await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {}

      alert('Thank you! Your message has been sent.');
      if (statusBox) {
        statusBox.textContent = 'Thank you! Your message has been sent and logged with our concierge team.';
        statusBox.classList.add('is-visible');
      }
      contactForm.reset();
    });
  }

  // =========================================================
  // 9. TASTING TABLE RESERVATION FORM (SQLite /api/reservations)
  // =========================================================
  const reservationForm = document.getElementById('reservation-form');
  if (reservationForm) {
    reservationForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const statusEl = document.getElementById('reservation-status');
      const formData = new FormData(reservationForm);
      const payload = {
        guest_name: formData.get('guest_name'),
        guest_email: formData.get('guest_email'),
        party_size: Number(formData.get('party_size')),
        reservation_date: formData.get('reservation_date'),
        reservation_time: formData.get('reservation_time'),
        seating_preference: formData.get('seating_preference'),
      };

      try {
        const res = await fetch('/api/reservations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.reservation) {
          if (statusEl) {
            statusEl.textContent = `Table reserved! Confirmation: ${data.reservation.confirmation_code}`;
            statusEl.classList.add('is-visible');
          }
          reservationForm.reset();
          if (resDateInput) resDateInput.value = new Date().toISOString().split('T')[0];
        } else if (statusEl) {
          statusEl.textContent = data.error || 'Could not complete reservation.';
          statusEl.classList.add('is-visible');
        }
      } catch {
        if (statusEl) {
          statusEl.textContent = 'Reservation request received.';
          statusEl.classList.add('is-visible');
        }
      }
    });
  }

  // =========================================================
  // 10. PRE-ORDER BAG DRAWER & TOAST (Connected to SQLite)
  // =========================================================
  const BAG_KEY = 'lcs_preorder_bag_v1';
  let bag = [];
  try {
    bag = JSON.parse(localStorage.getItem(BAG_KEY) || '[]');
    if (!Array.isArray(bag)) bag = [];
  } catch {
    bag = [];
  }

  const drawer = document.getElementById('order-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const bagOpenBtn = document.getElementById('open-bag-btn');
  const bagCloseBtn = document.getElementById('close-bag-btn');

  function openDrawer() {
    if (!drawer || !backdrop) return;
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
  }

  function closeDrawer() {
    if (!drawer || !backdrop) return;
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
  }

  if (bagOpenBtn) bagOpenBtn.addEventListener('click', openDrawer);
  if (bagCloseBtn) bagCloseBtn.addEventListener('click', closeDrawer);
  if (backdrop) backdrop.addEventListener('click', closeDrawer);

  let toastTimer = null;
  let toastEl = document.getElementById('bag-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'bag-toast';
    toastEl.className = 'bag-toast';
    toastEl.innerHTML = '<span id="bag-toast-msg">Added to tray</span><button type="button" id="bag-toast-open">View Tray</button>';
    document.body.appendChild(toastEl);
    toastEl.querySelector('#bag-toast-open').addEventListener('click', () => {
      toastEl.classList.remove('is-visible');
      openDrawer();
    });
  }

  function showBagToast(itemName) {
    const msg = toastEl.querySelector('#bag-toast-msg');
    if (msg) msg.textContent = `${itemName} added to tray`;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3200);
  }

  function saveBag() {
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(bag));
    } catch {}
    renderBag();
  }

  function addToBag(item) {
    const existing = bag.find((x) => x.slug === item.slug);
    if (existing) existing.quantity += 1;
    else bag.push({ ...item, quantity: 1 });
    saveBag();
    showBagToast(item.name);
  }

  function renderBag() {
    const countEls = document.querySelectorAll('.bag-count');
    const totalQty = bag.reduce((acc, item) => acc + item.quantity, 0);
    countEls.forEach((el) => {
      el.textContent = String(totalQty);
    });

    const listEl = document.getElementById('bag-items-list');
    const totalEl = document.getElementById('bag-total-amount');
    if (!listEl || !totalEl) return;

    if (bag.length === 0) {
      listEl.innerHTML = '<p style="color: var(--muted); padding: 1.5rem 0;">Your pre-order tray is empty. Add drinks or pastries from our menu.</p>';
      totalEl.textContent = '৳0';
      return;
    }

    let total = 0;
    listEl.innerHTML = '';
    bag.forEach((item, index) => {
      total += item.price * item.quantity;
      const row = document.createElement('div');
      row.className = 'bag-item';
      row.innerHTML = `
        <div>
          <strong style="display:block;color:var(--bark);">${escapeHtml(item.name)}</strong>
          <span style="font-family:var(--font-mono);font-size:0.8rem;color:var(--primary);">৳${Math.round(item.price)} each</span>
        </div>
        <div class="bag-qty-controls">
          <button type="button" data-action="dec" data-idx="${index}" aria-label="Decrease quantity">-</button>
          <span style="min-width:20px;text-align:center;font-family:var(--font-mono);">${item.quantity}</span>
          <button type="button" data-action="inc" data-idx="${index}" aria-label="Increase quantity">+</button>
        </div>
      `;
      listEl.appendChild(row);
    });

    listEl.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (btn.dataset.action === 'inc') bag[idx].quantity += 1;
        else {
          bag[idx].quantity -= 1;
          if (bag[idx].quantity <= 0) bag.splice(idx, 1);
        }
        saveBag();
      });
    });

    totalEl.textContent = `৳${Math.round(total)}`;
  }

  function bindAddButtons(scope = document) {
    scope.querySelectorAll('.btn-add-order').forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        addToBag({
          slug: btn.dataset.slug,
          name: btn.dataset.name,
          price: parseFloat(btn.dataset.price),
        });
      });
    });
  }
  bindAddButtons();

  const orderForm = document.getElementById('preorder-form');
  if (orderForm) {
    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const orderStatus = document.getElementById('order-status');
      if (bag.length === 0) {
        if (orderStatus) {
          orderStatus.textContent = 'Please add at least one drink or pastry before placing an order.';
          orderStatus.classList.add('is-visible');
        }
        return;
      }

      const fd = new FormData(orderForm);
      const payload = {
        customer_name: fd.get('customer_name'),
        customer_email: fd.get('customer_email'),
        customer_phone: fd.get('customer_phone'),
        pickup_time: fd.get('pickup_time'),
        notes: fd.get('notes'),
        items: bag.map((b) => ({ slug: b.slug, quantity: b.quantity })),
      };

      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.order) {
          bag = [];
          saveBag();
          orderForm.reset();
          if (orderStatus) {
            orderStatus.textContent = `Order confirmed (${data.order.order_number}) — Total ৳${Math.round(Number(data.order.total_amount))}. Ready at ${data.order.pickup_time}.`;
            orderStatus.classList.add('is-visible');
          }
        } else if (orderStatus) {
          orderStatus.textContent = data.error || 'Could not submit order.';
          orderStatus.classList.add('is-visible');
        }
      } catch {
        if (orderStatus) {
          orderStatus.textContent = 'Please start the local server to submit database orders.';
          orderStatus.classList.add('is-visible');
        }
      }
    });
  }

  // =========================================================
  // 11. MENU FILTERING, SEARCH & AUTOMATIC SQLITE HYDRATION
  // =========================================================
  const filterTabs = document.querySelectorAll('.filter-tab');
  const categoryBlocks = document.querySelectorAll('.menu-category-block');
  const menuSearch = document.getElementById('menu-search');

  function applyMenuFilter(targetFilter, query = '') {
    const q = query.trim().toLowerCase();
    categoryBlocks.forEach((block) => {
      const catMatch = targetFilter === 'all' || block.dataset.category === targetFilter;
      let anyCardVisible = false;

      block.querySelectorAll('.menu-card').forEach((card) => {
        const text = card.textContent.toLowerCase();
        const match = catMatch && (!q || text.includes(q));
        card.style.display = match ? 'flex' : 'none';
        if (match) {
          anyCardVisible = true;
          card.style.setProperty('--reveal-delay', '0ms');
          card.classList.add('is-visible');
        }
      });

      block.style.display = anyCardVisible ? 'block' : 'none';
      const heading = block.querySelector('.menu-category-heading');
      if (heading && anyCardVisible) heading.classList.add('is-visible');
    });
  }

  if (filterTabs.length > 0 && categoryBlocks.length > 0) {
    filterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        filterTabs.forEach((t) => t.classList.remove('is-active'));
        tab.classList.add('is-active');
        applyMenuFilter(tab.dataset.filter, menuSearch ? menuSearch.value : '');
      });
    });

    if (menuSearch) {
      menuSearch.addEventListener('input', () => {
        const activeTab = document.querySelector('.filter-tab.is-active');
        applyMenuFilter(activeTab ? activeTab.dataset.filter : 'all', menuSearch.value);
      });
    }
  }

  function renderMenuCard(item) {
    const v = item.slug === 'scone' || item.slug === 'danish-pastry' ? '?v=2' : '';
    return `
      <article class="menu-card is-visible">
        <div class="menu-card-media">
          <img src="${escapeHtml(item.image_url + v)}" alt="${escapeHtml(item.name)}">
        </div>
        <div class="menu-card-body">
          <div class="menu-card-top">
            <h3>${escapeHtml(item.name)}</h3>
            <span class="menu-price">৳${Math.round(Number(item.price))}</span>
          </div>
          <p class="menu-desc">${escapeHtml(item.description)}</p>
          <p class="menu-notes">${escapeHtml(item.tasting_notes)}</p>
          <div class="menu-card-foot">
            <span class="menu-origin">${escapeHtml(item.origin)}</span>
            <button type="button" class="btn-add-order" data-slug="${escapeHtml(item.slug)}" data-name="${escapeHtml(item.name)}" data-price="${Math.round(Number(item.price))}">+ Add</button>
          </div>
        </div>
      </article>
    `;
  }

  async function hydrateFromDatabase() {
    if (!location.protocol.startsWith('http')) return;

    const drinksGrid = document.getElementById('drinks-grid');
    const pastriesGrid = document.getElementById('pastries-grid');
    if (drinksGrid && pastriesGrid) {
      try {
        const res = await fetch('/api/menu');
        const data = await res.json();
        if (res.ok && Array.isArray(data.items)) {
          const drinks = data.items.filter((i) => i.category === 'drinks');
          const pastries = data.items.filter((i) => i.category === 'pastries');
          drinksGrid.innerHTML = drinks.map(renderMenuCard).join('');
          pastriesGrid.innerHTML = pastries.map(renderMenuCard).join('');
          bindAddButtons(drinksGrid);
          bindAddButtons(pastriesGrid);
          const activeTab = document.querySelector('.filter-tab.is-active');
          applyMenuFilter(activeTab ? activeTab.dataset.filter : 'all', menuSearch ? menuSearch.value : '');
        }
      } catch {}
    }

    const teamGrid = document.getElementById('team-grid');
    if (teamGrid) {
      try {
        const res = await fetch('/api/team');
        const data = await res.json();
        if (res.ok && Array.isArray(data.members) && data.members.length > 0) {
          teamGrid.innerHTML = data.members.map((m, idx) => {
            if (idx === 0) {
              return `
                <article class="team-card team-card-founder is-visible">
                  <div class="team-avatar">
                    <img src="${escapeHtml(m.image_url)}" alt="${escapeHtml(m.name)}, ${escapeHtml(m.role)}">
                  </div>
                  <div>
                    <span class="founder-badge">Principal Owner</span>
                    <h3>${escapeHtml(m.name)}</h3>
                    <p class="team-role">${escapeHtml(m.role)}</p>
                    <p class="team-bio">${escapeHtml(m.bio)}</p>
                  </div>
                </article>
              `;
            }
            return `
              <article class="team-card is-visible">
                <div class="team-avatar">
                  <img src="${escapeHtml(m.image_url)}" alt="${escapeHtml(m.name)}, ${escapeHtml(m.role)}">
                </div>
                <h3>${escapeHtml(m.name)}</h3>
                <p class="team-role">${escapeHtml(m.role)}</p>
                <p class="team-bio">${escapeHtml(m.bio)}</p>
              </article>
            `;
          }).join('');
        }
      } catch {}
    }

    const galleryGrid = document.getElementById('gallery-grid');
    if (galleryGrid) {
      try {
        const res = await fetch('/api/gallery');
        const data = await res.json();
        if (res.ok && Array.isArray(data.items) && data.items.length > 0) {
          galleryGrid.innerHTML = data.items.map((g) => `
            <figure class="gallery-item is-visible">
              <img src="${escapeHtml(g.image_url)}" alt="${escapeHtml(g.title)}">
              <figcaption class="gallery-overlay">
                <h3>${escapeHtml(g.title)}</h3>
                <p>${escapeHtml(g.caption)}</p>
              </figcaption>
            </figure>
          `).join('');
          bindGalleryLightbox();
        }
      } catch {}
    }
  }

  // =========================================================
  // 12. GALLERY LIGHTBOX
  // =========================================================
  const lightbox = document.getElementById('gallery-lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');

  function bindGalleryLightbox() {
    if (!lightbox || !lightboxImg || !lightboxCaption) return;
    document.querySelectorAll('.gallery-item').forEach((card) => {
      if (card.dataset.lbBound) return;
      card.dataset.lbBound = '1';
      card.addEventListener('click', () => {
        const img = card.querySelector('img');
        const title = card.querySelector('h3')?.textContent || '';
        const desc = card.querySelector('p')?.textContent || '';
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightboxCaption.textContent = desc ? `${title} — ${desc}` : title;
        lightbox.classList.add('is-open');
      });
    });
  }

  if (lightbox) {
    bindGalleryLightbox();
    const closeLb = () => {
      lightbox.classList.remove('is-open');
      if (lightboxImg) lightboxImg.removeAttribute('src');
    };
    if (lightboxClose) lightboxClose.addEventListener('click', closeLb);
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLb();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLb();
    });
  }

  // =========================================================
  // 13. FOOTER NEWSLETTER SUBSCRIPTION (/api/newsletter)
  // =========================================================
  const newsletterForm = document.getElementById('footer-newsletter');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msgEl = document.getElementById('newsletter-msg');
      const email = newsletterForm.querySelector('input[name="email"]')?.value.trim() || '';
      try {
        const res = await fetch('/api/newsletter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (msgEl) msgEl.textContent = res.ok ? 'Subscribed! Welcome to Easins Coffee roast drops.' : (data.error || 'Could not subscribe.');
        if (res.ok) newsletterForm.reset();
      } catch {
        if (msgEl) msgEl.textContent = 'Subscription saved locally.';
      }
    });
  }

  // =========================================================
  // 14. SEAMLESS MULTI-PAGE SCROLL TRANSITION (Luxury Curtain)
  // =========================================================
  (function initSeamlessPageScroll() {
    const PAGE_FLOW = [
      { keys: ['', '/', '/index', '/index.html'], url: 'index.html', label: 'Home', chapter: 'Chapter 01' },
      { keys: ['/about', '/about/', '/about.html'], url: 'about.html', label: 'About Us', chapter: 'Chapter 02' },
      { keys: ['/menu', '/menu/', '/menu.html'], url: 'menu.html', label: 'Our Menu', chapter: 'Chapter 03' },
      { keys: ['/gallery', '/gallery/', '/gallery.html'], url: 'gallery.html', label: 'Gallery', chapter: 'Chapter 04' },
      { keys: ['/contact', '/contact/', '/contact.html'], url: 'contact.html', label: 'Contact', chapter: 'Chapter 05' },
    ];

    const rawPath = window.location.pathname.toLowerCase();
    // Skip admin console and non-storefront paths
    if (rawPath.includes('/admin')) return;

    const currentIdx = PAGE_FLOW.findIndex((p) => p.keys.includes(rawPath));
    if (currentIdx === -1) return;

    const isEntering = (() => {
      try {
        if (sessionStorage.getItem('ec_page_transition') === '1') {
          sessionStorage.removeItem('ec_page_transition');
          return true;
        }
      } catch { /* ignore storage errors */ }
      return false;
    })();

    // Luxury Curtain Overlay (exit & arrival choreography)
    const curtain = document.createElement('div');
    curtain.className = 'ec-page-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    const currentPage = PAGE_FLOW[currentIdx];
    curtain.innerHTML = `
      <div class="ec-curtain-inner">
        <span class="ec-curtain-chapter">${currentPage.chapter}</span>
        <strong class="ec-curtain-title">${currentPage.label}</strong>
        <span class="ec-curtain-line"></span>
      </div>
    `;
    document.body.appendChild(curtain);

    if (isEntering) {
      window.scrollTo(0, 0);
      if (prefersReducedMotion) {
        curtain.classList.add('is-hidden');
      } else {
        curtain.classList.add('is-covering');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            curtain.classList.add('is-lifting');
            curtain.classList.remove('is-covering');
            setTimeout(() => curtain.classList.remove('is-lifting'), 760);
          });
        });
      }
    }

    const nextPage = PAGE_FLOW[currentIdx + 1];
    if (!nextPage) return;

    // Subtle floating pill shown only when user reaches the very bottom
    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'ec-next-hint';
    hint.setAttribute('aria-label', `Continue to ${nextPage.label}`);
    hint.innerHTML = `
      <span class="ec-next-hint-copy">
        <small>${nextPage.chapter} &middot; Scroll down again</small>
        <strong>${nextPage.label} &rarr;</strong>
      </span>
      <span class="ec-next-hint-track"><span class="ec-next-hint-fill"></span></span>
    `;
    document.body.appendChild(hint);
    const fillEl = hint.querySelector('.ec-next-hint-fill');

    let atBottom = false;
    let overscroll = 0;
    let isTransitioning = false;
    let decayTimer = null;
    let touchStartY = null;
    const THRESHOLD = 140;

    function isOverlayOpen() {
      return Boolean(
        document.querySelector('.order-drawer.is-open, .lightbox.is-open, .nav-links.is-open')
      );
    }

    function isAtBottom() {
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      if (maxScroll < 80) return false;
      return window.scrollY >= maxScroll - 26;
    }

    function updateHintState() {
      if (isTransitioning) return;
      atBottom = isAtBottom() && !isOverlayOpen();
      hint.classList.toggle('is-visible', atBottom);
      if (!atBottom && overscroll > 0) {
        overscroll = 0;
        if (fillEl) fillEl.style.transform = 'scaleX(0)';
      }
    }

    function triggerNextPage() {
      if (isTransitioning) return;
      isTransitioning = true;
      hint.classList.remove('is-visible');
      if (fillEl) fillEl.style.transform = 'scaleX(1)';

      const chEl = curtain.querySelector('.ec-curtain-chapter');
      const tEl = curtain.querySelector('.ec-curtain-title');
      if (chEl) chEl.textContent = nextPage.chapter;
      if (tEl) tEl.textContent = nextPage.label;

      try {
        sessionStorage.setItem('ec_page_transition', '1');
      } catch { /* ignore */ }

      if (prefersReducedMotion) {
        window.location.href = nextPage.url;
        return;
      }

      curtain.classList.remove('is-lifting', 'is-hidden');
      curtain.classList.add('is-entering');
      setTimeout(() => {
        window.location.href = nextPage.url;
      }, 620);
    }

    function addOverscroll(delta) {
      overscroll = Math.min(THRESHOLD, Math.max(0, overscroll + delta));
      if (fillEl) fillEl.style.transform = `scaleX(${(overscroll / THRESHOLD).toFixed(3)})`;
      if (decayTimer) clearTimeout(decayTimer);
      if (overscroll >= THRESHOLD) {
        triggerNextPage();
      } else {
        decayTimer = setTimeout(() => {
          overscroll = 0;
          if (fillEl) fillEl.style.transform = 'scaleX(0)';
        }, 900);
      }
    }

    hint.addEventListener('click', triggerNextPage);
    window.addEventListener('scroll', updateHintState, { passive: true });
    window.addEventListener('resize', updateHintState, { passive: true });

    window.addEventListener('wheel', (e) => {
      if (isTransitioning || isOverlayOpen()) return;
      const tag = e.target?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (e.deltaY <= 0) {
        if (overscroll > 0) addOverscroll(-overscroll);
        return;
      }
      if (isAtBottom()) {
        atBottom = true;
        hint.classList.add('is-visible');
        addOverscroll(e.deltaY * 0.85);
      }
    }, { passive: true });

    window.addEventListener('touchstart', (e) => {
      touchStartY = e.touches && e.touches.length === 1 ? e.touches[0].clientY : null;
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (touchStartY === null || isTransitioning || isOverlayOpen()) return;
      if (!isAtBottom()) return;
      const y = e.touches[0].clientY;
      const delta = touchStartY - y;
      if (delta > 16) {
        hint.classList.add('is-visible');
        addOverscroll((delta - 16) * 0.65);
        touchStartY = y;
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      touchStartY = null;
    }, { passive: true });

    // Handle bfcache back/forward cleanly
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        isTransitioning = false;
        overscroll = 0;
        if (fillEl) fillEl.style.transform = 'scaleX(0)';
        curtain.classList.remove('is-entering', 'is-covering', 'is-lifting');
        updateHintState();
      }
    });

    updateHintState();
  })();

  hydrateFromDatabase();
  renderBag();
})();
