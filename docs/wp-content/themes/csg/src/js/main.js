window.onload = () => {
  insertExpansions();
  setupExpClicks();
  openAncestorAndCurrentPages();
  setupParallax();
  setupSubNavigation(); // Add sub-navigation functionality
};

function toggleClass(element, className) {
  element.classList.toggle(className);
}

function addClassIfNotPresent(element, className) {
  if (element && !element.classList.contains(className)) {
      element.classList.add(className);
  }
}

function insertExpansions() {
  document.querySelectorAll('.page_item_has_children').forEach(parent => {
      const span = document.createElement('span');
      span.classList.add('exp');
      parent.insertBefore(span, parent.firstChild);
  });
}

function setupExpClicks() {
  document.querySelectorAll('.exp').forEach(expElement => {
      expElement.addEventListener('click', function() {
          toggleClass(this, 'open');
          toggleClass(this.parentNode, 'open');

          const subMenu = this.nextElementSibling.nextElementSibling;
          if (subMenu && (subMenu.classList.contains('sub-menu') || subMenu.classList.contains('children'))) {
              toggleClass(subMenu, 'open');
          }
      });
  });
}

function openItemAndSubMenu(element) {
  if (!element) return;
  addClassIfNotPresent(element, 'open');
  const subMenu = element.querySelector('.sub-menu, .children');
  if (subMenu) {
    addClassIfNotPresent(subMenu, 'open');
  }
}
function openAncestorAndCurrentPages() {
  const selectors = ['.current_page_item', '.current-menu-item', '.current-menu-ancestor', '.current_page_ancestor'];
  const elementsToOpen = [];

  selectors.forEach(selector => {
    document.querySelectorAll(selector).forEach(item => {
      if (!elementsToOpen.includes(item)) {
        elementsToOpen.push(item);
      }
    });
  });

  elementsToOpen.forEach(currentItem => {
    openItemAndSubMenu(currentItem);

    let ancestor = currentItem.parentElement;
    while (ancestor) {
      if (ancestor.classList.contains('menu-item') || ancestor.classList.contains('page_item')) {
        addClassIfNotPresent(ancestor, 'open');
      }
      ancestor = ancestor.parentElement;
    }
  });
}

//GLightbox
document.addEventListener("DOMContentLoaded", function () {
  const lightbox = GLightbox({
    selector: 'a[href$=".jpg"]:not(.noPop), a[href$=".jpeg"]:not(.noPop), a[href$=".png"]:not(.noPop), a[href$=".gif"]:not(.noPop), a[href$=".svg"]:not(.noPop), .iframePop',
    openEffect: 'zoom',
    closeEffect: 'fade',
    autoplayVideos: false,
    plyr: { autoplay: false, muted: false }
  });

  if(document.querySelectorAll('.showOnScroll').length > 0){
    gsap.utils.toArray('.showOnScroll').forEach(element => {
      gsap.to(element, {
        opacity: 1,
        y: 0,
        ease: 'power1.out',
        scrollTrigger: {
          trigger: element,
          start: 'top 90%', // start animation when the top of the element hits the 80% viewport height
          toggleActions: 'play none none none' // defines what happens when the scrollTrigger is triggered and reversed
        }
      });
    });
  }
});

//Tables
if (document.querySelector("table") != null) {
  const tables = document.querySelectorAll('table');
  tables.forEach(table => {
    const theadExists = table.querySelector('thead');
    const tableWrapper = document.createElement('div');
    tableWrapper.classList.add('table-wrapper', 'overflow-auto');
    table.parentNode.insertBefore(tableWrapper, table);
    tableWrapper.appendChild(table);
  });
}

//Parallax
function setupParallax() {
  const parallaxWrappers = document.querySelectorAll('.parallax-wrapper');

  parallaxWrappers.forEach(wrapper => {
    const circles = wrapper.querySelectorAll('.circle');
    let animationFrameID;

    function updateParallax() {
      const scrollY = window.scrollY || window.pageYOffset;

      circles.forEach(circle => {
        const translateY = scrollY * 0.3;
        gsap.to(circle, { y: translateY, duration: 0.6, ease: "power1.out" });
      });

      animationFrameID = requestAnimationFrame(updateParallax);
    }

    window.addEventListener('scroll', () => {
      if (!animationFrameID) {
        updateParallax();
      }
    });

    updateParallax();
  });
}

/*Header and menu js*/

if (typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

document.addEventListener("DOMContentLoaded", () => {
  const header       = document.querySelector(".site-header");
  const menuBtn      = document.getElementById("menu-button");
  const menuPanel    = document.getElementById("navigation");
  const pageWrapper  = document.querySelector(".main-content");
  const headerSearch = document.querySelector(".header_search");
  const logoLink     = document.querySelector(".site-logo a");

  if (!header || !menuPanel || !pageWrapper) return;

  let isOpen = false;
  let overlay = document.querySelector(".menu-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "menu-overlay fixed inset-0 z-30 opacity-0 pointer-events-none";
    overlay.style.background = "rgba(0,0,0,0.6)";
    overlay.style.transition = "opacity 300ms ease";
    document.body.appendChild(overlay);
  }

  const REM_SCROLL_THRESHOLD = 5.43069;
  const getThreshold = () => {
    const remInPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const baseThreshold = REM_SCROLL_THRESHOLD * remInPx;
    return document.body.classList.contains("admin-bar")
      ? baseThreshold + 32
      : baseThreshold;
  };

  let isScrolled = false;
  let ticking = false;
  let lastY = 0;
  const HYSTERESIS = 40;

  const getY = () =>
    (document.scrollingElement && document.scrollingElement.scrollTop) ||
    window.pageYOffset || 0;

  const applyScrolledState = (scrolled) => {
    if (scrolled === isScrolled) return;
    isScrolled = scrolled;
    if (isScrolled) {
      document.body.classList.add("scrolled");
      document.body.classList.remove("scrolled-up");
    } else {
      document.body.classList.remove("scrolled");
      document.body.classList.add("scrolled-up");
    }
  };

  const updateScrolledState = () => {
    ticking = false;
    const y = lastY;
    const threshold = getThreshold();

    if (!isScrolled && y >= threshold + HYSTERESIS) {
      applyScrolledState(true);
    } else if (isScrolled && y <= threshold - HYSTERESIS) {
      applyScrolledState(false);
    }
  };

  const onScroll = () => {
    lastY = getY();
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateScrolledState);
    }
  };

  lastY = getY();
  applyScrolledState(lastY >= getThreshold() + HYSTERESIS); 

  window.addEventListener("scroll", onScroll, { passive: true });

  const onViewportChange = () => {
    lastY = getY();
    updateScrolledState();
    if (window.ScrollTrigger && typeof ScrollTrigger.refresh === "function") {
      ScrollTrigger.refresh();
    }
  };
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("orientationchange", onViewportChange);

  // ---- Menu open/close helpers ----
  const enter = () => {
    menuPanel.classList.remove("translate-x-full");
    menuPanel.setAttribute("aria-hidden", "false");
    overlay.style.pointerEvents = "auto";
    overlay.style.opacity = "1";
  };

  const leave = () => {
    menuPanel.classList.add("translate-x-full");
    menuPanel.setAttribute("aria-hidden", "true");
    overlay.style.opacity = "0";
    setTimeout(() => { overlay.style.pointerEvents = "none"; }, 300);
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  };

  const openMenu = () => {
    if (isOpen) return;
    isOpen = true;
    document.body.classList.add("menu-open");
    menuBtn?.setAttribute("aria-expanded", "true");
    menuBtn?.classList.add("scale-125");
    menuBtn?.querySelector(".icon-open")?.classList.add("hidden");
    menuBtn?.querySelector(".icon-close")?.classList.remove("hidden");
    enter();
  };

  const closeMenu = () => {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove("menu-open");
    menuBtn?.setAttribute("aria-expanded", "false");
    menuBtn?.classList.remove("scale-125");
    menuBtn?.querySelector(".icon-open")?.classList.remove("hidden");
    menuBtn?.querySelector(".icon-close")?.classList.add("hidden");
    leave();
  };

  const toggleMenu = () => (isOpen ? closeMenu() : openMenu());

  // ---- Menu events ----
  menuBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    toggleMenu();
  });

  overlay.addEventListener("click", closeMenu);

  if (logoLink) {
    logoLink.addEventListener("click", (event) => {
      const isHome =
        location.pathname === "/" || logoLink.getAttribute("href") === "/";
      if (isHome) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        closeMenu();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });

  document.addEventListener("click", (e) => {
    if (!isOpen) return;
    const clickInsidePanel = menuPanel.contains(e.target);
    const clickOnBtn = e.target === menuBtn || menuBtn?.contains(e.target);
    const clickOnOverlay = e.target === overlay;
    const clickOnSearch = e.target.closest?.(".header_search");
    if (!clickInsidePanel && !clickOnBtn && !clickOnOverlay && !clickOnSearch) {
      closeMenu();
    }
  });
});

//menu subitems
function insertExpansions() {
  document.querySelectorAll('.page_item_has_children, .menu-item-has-children').forEach(parent => {
      const span = document.createElement('span');
      span.classList.add('exp');
      parent.insertBefore(span, parent.firstChild);
  });
}

function setupExpClicks() {
  document.querySelectorAll('.exp').forEach(expElement => {
      expElement.addEventListener('click', function() {
          toggleClass(this, 'open');
          toggleClass(this.parentNode, 'open');

          const subMenu = this.parentNode.querySelector('.sub-menu, .children');
          if (subMenu) {
              toggleClass(subMenu, 'open');
          }
      });
  });
}

// internal domain patterns
document.addEventListener('DOMContentLoaded', () => {

  const internalDomainPatterns = [
    /csg\.test$/,
    /coffeestaingroup\.amandusdevelopment\.se$/,
    /coffeestain\.com$/,                      
    /coffeestain\.test$/

  ];

  function isExternal(url) {
      const anchor = document.createElement('a');
      anchor.href = url;
      return !internalDomainPatterns.some(pattern => pattern.test(anchor.hostname));
  }

  document.querySelectorAll('a').forEach(a => {
      if (isExternal(a.href)) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.classList.add('external-link');
      }
  });
});

//Button hover
document.addEventListener('DOMContentLoaded', () => {
  const buttons = document.querySelectorAll('.btn');

  const onEnter = e => e.currentTarget.classList.add('is-hovered');
  const onLeave = e => {
    const el = e.currentTarget;
    el.classList.remove('is-hovered', 'is-pressed');
  };
  const onDown  = e => e.currentTarget.classList.add('is-pressed');
  const onUp    = e => e.currentTarget.classList.remove('is-pressed');

  buttons.forEach(btn => {
    btn.addEventListener('pointerenter', onEnter);
    btn.addEventListener('pointerleave', onLeave);
    btn.addEventListener('pointerdown',  onDown);
    btn.addEventListener('pointerup',    onUp);
    btn.addEventListener('blur',         onLeave, true);
  });
});

/**
 * Sub-navigation row functionality for pre-rendered HTML.
 * This script manages the visibility of rows by toggling '.active' and '.hidden' classes
 * based on user hover intent, and correctly returns to a default state.
 */
function setupSubNavigation() {
  const subNav = document.querySelector('.sub-navigation');
  const navMenu = document.querySelector('.sub-navigation-menu'); 
  
  if (!subNav || !navMenu) return;

  const defaultRow3 = navMenu.getAttribute('data-default-row');
  const defaultRow4 = navMenu.getAttribute('data-default-row-4');
  let interactionTimeout = null;
  let hoverIntentTimeout = null; // For delaying hover activation

  // --- Helper Functions ---

  function showRow(rowId, level) {
    // Hide all other rows at the same level first
    const otherRows = subNav.querySelectorAll(`div.nav-row[data-level="${level}"]`);
    otherRows.forEach(r => {
      r.classList.remove('active');
      r.classList.add('hidden');
    });
    
    // Show the specific target row
    const targetRow = subNav.querySelector(`[data-row-id="${rowId}"]`);
    if (targetRow) {
      targetRow.classList.remove('hidden');
      targetRow.classList.add('active');
    }
  }

  function hideRowsAtLevel(level) {
    const rows = subNav.querySelectorAll(`div.nav-row[data-level="${level}"]`);
    rows.forEach(r => {
      r.classList.remove('active');
      r.classList.add('hidden');
    });
  }
  
  function clearAllHoverStates() {
      subNav.querySelectorAll('.nav-item.hovered').forEach(item => item.classList.remove('hovered'));
  }
  
  function setHoverState(item) {
      const level = item.dataset.level;
      // Clear hover states on the same level before applying a new one
      subNav.querySelectorAll(`.nav-item[data-level="${level}"]`).forEach(i => i.classList.remove('hovered'));
      item.classList.add('hovered');
  }

  function returnToDefaultState() {
    clearAllHoverStates();

    // Step 1: Hide all sub-rows to reset the state.
    hideRowsAtLevel(3);
    hideRowsAtLevel(4);

    // Step 2: Show the default rows based on the initial page load context.
    // This is the single source of truth for which rows should be visible by default.
    if (defaultRow3) {
      const row = subNav.querySelector(`[data-row-id="${defaultRow3}"]`);
      if (row) {
        row.classList.remove('hidden');
        row.classList.add('active');
      }
    }
    if (defaultRow4) {
      const row = subNav.querySelector(`[data-row-id="${defaultRow4}"]`);
      if (row) {
        row.classList.remove('hidden');
        row.classList.add('active');
      }
    }

    // Step 3: Apply the '.hovered' class and ensure visibility for the current page's entire parental trail.
    const currentPageItem = subNav.querySelector('.nav-item.current_page');
    if (currentPageItem) {
      let currentTrailItem = currentPageItem;
      // Loop upwards from the current page item.
      while (currentTrailItem) {
        // Apply the hover state to the item in the trail.
        currentTrailItem.classList.add('hovered');
        
        const parentRow = currentTrailItem.closest('.nav-row');

        // THE FIX: If the item is in a sub-row, ensure that row is visible.
        if (parentRow && parentRow.dataset.level > 2) { 
            parentRow.classList.remove('hidden');
            parentRow.classList.add('active');
        }

        // Move up to the parent item for the next iteration.
        if (parentRow && parentRow.dataset.parent) {
          const parentItemId = parentRow.dataset.parent;
          currentTrailItem = subNav.querySelector(`.nav-item[data-page-id="${parentItemId}"]`);
        } else {
          // Reached the top level (level 2) or the DOM structure is broken. Stop looping.
          currentTrailItem = null;
        }
      }
    }
  }
  
  function startInteractionTimer(delay = 400) {
      clearTimeout(interactionTimeout);
      interactionTimeout = setTimeout(returnToDefaultState, delay);
  }

  // --- Event Listener Setup ---

  function setupItemListeners(level) {
    const items = subNav.querySelectorAll(`.nav-item[data-level="${level}"]`);
    
    items.forEach(item => {
      item.addEventListener('mouseenter', () => {
        // Clear any pending hover intent to avoid race conditions
        clearTimeout(hoverIntentTimeout);
        
        // Set a timer to confirm the user's intent to hover
        hoverIntentTimeout = setTimeout(() => {
          clearTimeout(interactionTimeout); // User is interacting, so stop the main "leave" timer
          setHoverState(item);

          const rowToShow = item.getAttribute('data-shows-row');
          
          if (level === 2) {
            hideRowsAtLevel(4); // Always reset level 4 when hovering on level 2
            if (rowToShow) {
              showRow(rowToShow, 3);
            } else {
              hideRowsAtLevel(3);
            }
          }
          
          if (level === 3) {
            if (rowToShow) {
              showRow(rowToShow, 4);
            } else {
              hideRowsAtLevel(4);
            }
          }
        }, 150); // 150ms delay to confirm intent
      });

      item.addEventListener('mouseleave', () => {
        // If the mouse leaves before the intent timer is up, cancel the hover action
        clearTimeout(hoverIntentTimeout);
      });
    });
  }

  setupItemListeners(2);
  setupItemListeners(3);

  subNav.addEventListener('mouseenter', () => {
    clearTimeout(interactionTimeout);
  });

  subNav.addEventListener('mouseleave', () => {
    startInteractionTimer(500); // User has left the entire navigation area
  });

  // Initialize the navigation to its default state on page load
  returnToDefaultState();
}

document.addEventListener('DOMContentLoaded', setupSubNavigation);

//wave animation sync
(function() {
  try {
    const STORAGE_KEY = "waves-global-start";
    const durMs = 45000;
    let start = parseInt(localStorage.getItem(STORAGE_KEY), 10);
    if (!Number.isFinite(start)) {
      start = Date.now();
      localStorage.setItem(STORAGE_KEY, String(start));
    }

    const elapsed = Date.now() - start;
    const baseMs = 2000;
    const offset = (elapsed + baseMs) % durMs;
    const delay = -offset;
    document.documentElement.style.setProperty("--wave-delay", delay + "ms");
  } catch (e) {
  }
})();


//btn animation
document.querySelectorAll(".btn.splash").forEach((btn) => {
  btn.onmouseenter = () => gsap.to(btn, { "--splash-o": 1, "--splash-s": 1, "--splash-r": `${gsap.utils.random(-6, 6)}deg`, duration: 0.2, overwrite: true });
  btn.onmouseleave = () => gsap.to(btn, { "--splash-o": 0, "--splash-s": 0.6, duration: 0.2, overwrite: true });
});

//coffee stain

const elements = document.querySelectorAll(".coffee-trail");

elements.forEach((el) => {
  let last = 0;
  const throttleMs = 60;
  const maxStamps = 40;

  el.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last < throttleMs) return;
    last = now;

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const stamp = document.createElement("div");
    stamp.className = "coffee-stamp";
    el.appendChild(stamp);
    const size = gsap.utils.random(34, 78);
    const rot = gsap.utils.random(-35, 35);

    gsap.set(stamp, {
      left: x,
      top: y,
      width: size,
      height: size,
      rotation: rot,
      scale: gsap.utils.random(0.85, 1.15),
      opacity: gsap.utils.random(0.35, 0.75),
      filter: `blur(${gsap.utils.random(0, 0.4)}px)`,
    });

    gsap.to(stamp, {
      opacity: 0,
      duration: gsap.utils.random(1.8, 3.2),
      ease: "none",
      onComplete: () => stamp.remove(),
    });

    const stamps = el.querySelectorAll(".coffee-stamp");
    if (stamps.length > maxStamps) stamps[0].remove();
  });

  el.addEventListener("pointerenter", () => (last = 0));
});

//scroll stains

// if (document.body.classList.contains("investors")) {
//   document.querySelector(".content")?.classList.add("coffee-scroll-stains");
// }

// (() => {
//   const MQ = "(min-width:1280px)";
//   const SEL = ".coffee-scroll-stains";

//   const attach = (el) => {
//     const section = el.closest("section, .section") || el;

//     const left  = document.createElement("div");
//     const right = document.createElement("div");

//     left.className  = "coffee-scroll-stamp is-left";
//     right.className = "coffee-scroll-stamp is-right";

//     document.body.append(left, right);

//     const BL = -10, BR = 18, ROT = 0.5, IDLE = 0.25, ACTIVE = 0.55;

//     gsap.set(left,  { y: 120, rotation: BL, autoAlpha: IDLE, force3D: true });
//     gsap.set(right, { y: 120, rotation: BR, autoAlpha: IDLE, force3D: true });

//     const lRot = gsap.quickTo(left,  "rotation", { duration: 0.25, ease: "none" });
//     const rRot = gsap.quickTo(right, "rotation", { duration: 0.25, ease: "none" });

//     const show = () => gsap.to([left, right], { autoAlpha: ACTIVE, duration: 0.2, overwrite: true });
//     const idle = () => gsap.to([left, right], { autoAlpha: IDLE, duration: 0.2, overwrite: true });

//     const tl = gsap.timeline({
//       scrollTrigger: {
//         trigger: section,
//         start: "top bottom",
//         end: "bottom top",
//         scrub: 2,
//         invalidateOnRefresh: true,
//         onEnter: show,
//         onEnterBack: show,
//         onLeave: idle,
//         onLeaveBack: idle,
//         onUpdate: (s) => {
//           const t = s.progress * ROT * s.direction;
//           lRot(BL + t);
//           rRot(BR - t);
//         }
//       }
//     })
//     .to(left,  { y: -20, ease: "none" }, 0)
//     .to(right, { y: -40, ease: "none" }, 0);

//     requestAnimationFrame(() => (tl.scrollTrigger.isActive ? show() : idle()));

//     return () => {
//       tl.scrollTrigger.kill();
//       tl.kill();
//       left.remove();
//       right.remove();
//     };
//   };

//   const run = () => {
//     if (!window.gsap || !window.ScrollTrigger) return;
//     gsap.registerPlugin(ScrollTrigger);

//     let cleanups = [];

//     ScrollTrigger.matchMedia({
//       [MQ]: () => {
//         cleanups = [...document.querySelectorAll(SEL)].map(attach);
//         ScrollTrigger.refresh();
//         return () => cleanups.forEach((c) => c());
//       },
//       "(max-width:1279px)": () => {
//         cleanups.forEach((c) => c());
//         cleanups = [];
//       }
//     });
//   };

//   document.readyState === "loading"
//     ? document.addEventListener("DOMContentLoaded", run)
//     : run();
// })();

//logo options
// (() => {
//   const logo = document.querySelector(".header-logo");
//   if (!logo || !window.gsap) return;

//   gsap.set(logo, { transformOrigin: "left top", force3D: true });

//   const kill = () => {
//     if (logo.__tl) logo.__tl.kill();
//     gsap.killTweensOf(logo);
//   };

//   const jellyTo = (scale) => {
//     kill();
//     const gap = 0.06;
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { scaleX: scale * 0.55, scaleY: scale * 1.45, duration: 0.10, ease: "power4.out" })
//       .to({},   { duration: gap })
//       .to(logo, { scaleX: scale * 1.40, scaleY: scale * 0.60, duration: 0.11, ease: "power4.out" })
//       .to({},   { duration: gap })
//       .to(logo, { scaleX: scale * 0.75, scaleY: scale * 1.25, duration: 0.12, ease: "power3.out" })
//       .to({},   { duration: gap })
//       .to(logo, { scaleX: scale * 1.18, scaleY: scale * 0.88, duration: 0.12, ease: "power3.out" })
//       .to({},   { duration: gap })
//       .to(logo, { scaleX: scale,        scaleY: scale,        duration: 0.22, ease: "elastic.out(1, 0.32)" });
//   };

//   const snapShake = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { scale, duration: 0.08, ease: "power4.out" })
//       .to(logo, { x: -4, duration: 0.035, ease: "none" })
//       .to(logo, { x: 4,  duration: 0.035, ease: "none" })
//       .to(logo, { x: -3, duration: 0.035, ease: "none" })
//       .to(logo, { x: 0,  duration: 0.02,  ease: "none" });
//   };

//   const stomp = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { y: 12, scaleX: scale * 1.18, scaleY: scale * 0.82, duration: 0.12, ease: "power4.in" })
//       .to(logo, { y: 0,  scaleX: scale,        scaleY: scale,        duration: 0.08, ease: "steps(1)" });
//   };

//   const whipSlide = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { x: 18, skewX: -18, scale: scale * 0.96, duration: 0.09, ease: "power4.in" })
//       .to(logo, { x: -6, skewX: 10,  duration: 0.07, ease: "power4.out" })
//       .to(logo, { x: 0,  skewX: 0,   scale, duration: 0.12, ease: "steps(1)" });
//   };

//   const swishSnap = (scale) => {
//     if (logo.__tl) logo.__tl.kill();
//     gsap.killTweensOf(logo);

//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { x: 34, skewX: -22, rotation: -6, scaleX: scale * 1.18, scaleY: scale * 0.82, duration: 0.09, ease: "power4.in" })
//       .to(logo, { x: -10, skewX: 14, rotation: 4,  scaleX: scale * 0.92, scaleY: scale * 1.08, duration: 0.06, ease: "power4.out" })
//       .to(logo, { x: 0,  skewX: 0,  rotation: 0,  scaleX: scale,        scaleY: scale,        duration: 0.06, ease: "steps(1)" });
//   };

//   const wobbleRotate = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { rotation: -10, scale: scale * 0.94, duration: 0.08, ease: "power3.out" })
//       .to(logo, { rotation: 8,  duration: 0.10, ease: "power3.out" })
//       .to(logo, { rotation: -5, duration: 0.10, ease: "power2.out" })
//       .to(logo, { rotation: 0,  scale, duration: 0.12, ease: "steps(1)" });
//   };

//   const popTwist = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { scale: scale * 1.12, rotation: -6, duration: 0.08, ease: "power4.out" })
//       .to(logo, { scale: scale * 0.88, rotation: 4,  duration: 0.10, ease: "power4.out" })
//       .to(logo, { scale,               rotation: 0,  duration: 0.10, ease: "steps(1)" });
//   };

//   const rubberBand = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { scaleX: scale * 1.35, scaleY: scale * 0.75, duration: 0.10, ease: "power4.out" })
//       .to(logo, { scaleX: scale * 0.80, scaleY: scale * 1.20, duration: 0.12, ease: "power3.out" })
//       .to(logo, { scaleX: scale,        scaleY: scale,        duration: 0.16, ease: "steps(1)" });
//   };

//   const tickTock = (scale) => {
//     kill();
//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { rotation: -12, duration: 0.06, ease: "none" })
//       .to(logo, { rotation: 12,  duration: 0.06, ease: "none" })
//       .to(logo, { rotation: -8,  duration: 0.06, ease: "none" })
//       .to(logo, { rotation: 0,   scale,   duration: 0.08, ease: "steps(1)" });
//   };

//   const whipClamp = (scale) => {
//     if (logo.__tl) logo.__tl.kill();
//     gsap.killTweensOf(logo);

//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })
//       .to(logo, { x: 44, y: 6,  skewX: -28, scaleX: scale * 1.25, scaleY: scale * 0.75, duration: 0.10, ease: "power4.in" })
//       .to(logo, { x: -14,y: -2, skewX: 18,  scaleX: scale * 0.90, scaleY: scale * 1.10, duration: 0.07, ease: "power4.out" })
//       .to(logo, { x: 0,  y: 0,  skewX: 0,   scaleX: scale,        scaleY: scale,        duration: 0.05, ease: "steps(1)" });
//   };

//   const impactSnap = (scale) => {
//     if (logo.__tl) logo.__tl.kill();
//     gsap.killTweensOf(logo);

//     logo.__tl = gsap.timeline({ defaults: { overwrite: "auto" } })

//       .to(logo, {
//         scaleX: scale * 1.65,
//         scaleY: scale * 0.45,
//         y: 14,
//         duration: 0.08,
//         ease: "power4.in"
//       })

//       .to(logo, { x: -12, duration: 0.025, ease: "none" })
//       .to(logo, { x: 12,  duration: 0.025, ease: "none" })
//       .to(logo, { x: -8,  duration: 0.025, ease: "none" })
//       .to(logo, { x: 8,   duration: 0.025, ease: "none" })
//       .to(logo, { x: -4,  duration: 0.025, ease: "none" })

//       .to(logo, {
//         x: 0,
//         y: 0,
//         scaleX: scale,
//         scaleY: scale,
//         duration: 0.05,
//         ease: "steps(1)"
//       });
//   };

//   const EFFECTS = {
//     jellyTo,
//     snapShake,
//     stomp,
//     whipSlide,
//     wobbleRotate,
//     popTwist,
//     rubberBand,
//     tickTock,
//     swishSnap,
//     whipClamp,
//     impactSnap,
//   };

//   const EFFECT = ""; // jellyTo | snapShake | stomp | whipSlide | wobbleRotate | popTwist | rubberBand | tickTock | swishSnap | whipClamp | impactSnap

//   let last = "";
//   const apply = () => {
//     const b = document.body.classList;
//     const state = b.contains("scrolled") ? "down" : b.contains("scrolled-up") ? "up" : "";
//     if (!state || state === last) return;
//     last = state;

//     (EFFECTS[EFFECT] || jellyTo)(state === "down" ? 0.90 : 1);
//   };

//   new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] });
//   apply();
// })();
