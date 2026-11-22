/* =========================================================================
   SI 2026 — splash.js
   Welcome screen sekali per sesi. Dirender dengan React + Framer Motion
   (AnimatePresence + motion layoutId="logo") supaya logo benar-benar
   berpindah sebagai shared element dari tengah ke navbar, bukan dua elemen
   yang di-fade.

   Timeline (total ~3.2s):
     0–250ms    Frame 0: bg-base polos + vignette sinematik
     250–1100   Frame 1: logo translateZ -120→0, scale .85→1, blur 10→0, fade 0→1 (spring 110/15)
     1100–1500  Frame 1.5: ring accent-cyan digambar (stroke-dashoffset 400ms ease) lalu fade out
     1500–2300  Frame 2: logo layoutId ke navbar + tagline word-by-word (40ms/word, ~500ms)
     2300–3200  Frame 3: bg blur fade in, tagline fade out 200ms, splash crossfade 450ms
   ========================================================================= */
(function () {
  "use strict";

  var SI = window.SI || {};
  var d = document;
  var root = d.documentElement;
  var host = d.getElementById("splash-root");
  function T(key, vars) { return SI.t ? SI.t(key, vars) : key; }
  if (!host) return;

  /* Sudah tampil sesi ini, atau reduced motion: head script sudah menandai. */
  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (root.classList.contains("splash-off") || reduce) {
    if (host.parentNode) host.remove();
    return;
  }

  /* Sekali per sesi; disimpan di awal supaya reload di tengah intro tidak mengulang. */
  try { sessionStorage.setItem("si:splash-seen", "1"); } catch (e) {}

  var React = window.React;
  var ReactDOM = window.ReactDOM;
  var Motion = window.Motion;

  function fallback() {
    root.classList.remove("splash-pending");
    root.classList.add("splash-off");
    if (host.parentNode) host.remove();
    try { d.dispatchEvent(new Event("si:splash-done")); } catch (e) {}
  }

  if (!React || !ReactDOM || !Motion || !Motion.motion) {
    fallback();
    return;
  }

  var h = React.createElement;
  var motion = Motion.motion;
  var AnimatePresence = Motion.AnimatePresence;
  var useMotionValue = Motion.useMotionValue;
  var useSpring = Motion.useSpring;
  var useTransform = Motion.useTransform;

  /* ------------------------------------------------------------- timeline */
  var T = {
    logoIn: 250,
    ring: 1100,
    dock: 1500,
    taglineOut: 2300,
    crossfade: 2500,
    end: 3200,
    skip: 500,
  };

  var SPRING_IN = { type: "spring", stiffness: 110, damping: 15 };
  var SPRING_LAYOUT = { type: "spring", stiffness: 120, damping: 18 };
  var EASE_OUT = [0.16, 1, 0.3, 1];

  var revealed = false;
  var destroyed = false;
  var reactRoot = null;

  function revealHome() {
    if (revealed) return;
    revealed = true;
    root.classList.remove("splash-pending");
    root.classList.add("splash-logo-hidden");
    root.classList.add("splash-off");
    /* Mark navbar baru muncul setelah overlay benar-benar transparan. */
    window.setTimeout(function () { root.classList.remove("splash-logo-hidden"); }, 450);
    try { d.dispatchEvent(new Event("si:splash-done")); } catch (e) {}
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    revealHome();
    root.classList.remove("splash-logo-hidden");
    try { if (reactRoot) reactRoot.unmount(); } catch (e) {}
    reactRoot = null;
    if (host.parentNode) host.remove();
  }

  function skipNow() {
    revealHome();
    host.style.display = "none";
    window.setTimeout(destroy, 0);
  }

  function measure(el) {
    var r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  /* Tagline dipecah per kata untuk animasi word-by-word. */
  var TAGLINE = "Satu angkatan, satu ruang untuk bertumbuh.";
  var WORDS = TAGLINE.split(" ");

  function Splash(props) {
    var phaseState = React.useState(0);
    var phase = phaseState[0];
    var setPhase = phaseState[1];

    var boxState = React.useState({ left: 0, top: 0, width: 168, height: 168 });
    var box = boxState[0];
    var setBox = boxState[1];

    var readyState = React.useState(false);
    var boxReady = readyState[0];
    var setBoxReady = readyState[1];

    var centerState = React.useState({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    var center = centerState[0];
    var setCenter = centerState[1];

    var skipState = React.useState(false);
    var skipReady = skipState[0];
    var setSkipReady = skipState[1];

    var slotRef = React.useRef(null);
    var onEndRef = React.useRef(props.onEnd);
    var onRevealRef = React.useRef(props.onReveal);
    onEndRef.current = props.onEnd;
    onRevealRef.current = props.onReveal;

    /* ---------------------------------------------------------- timeline */
    React.useEffect(function () {
      var timers = [];
      function at(ms, fn) { timers.push(window.setTimeout(fn, ms)); }

      at(T.logoIn, function () { setPhase(1); });
      at(T.ring, function () { setPhase(2); });
      at(T.dock, function () { setPhase(3); });
      at(T.taglineOut, function () { setPhase(4); });
      at(T.crossfade, function () { setPhase(5); });
      at(T.end, function () {
        setPhase(6);
        onEndRef.current();
      });
      at(T.skip, function () { setSkipReady(true); });

      return function () {
        timers.forEach(function (id) { window.clearTimeout(id); });
      };
    }, []);

    /* Frame 5: mulai crossfade + lepas kunci Home supaya hero lanjut. */
    React.useEffect(function () {
      if (phase === 5) onRevealRef.current();
    }, [phase]);

    /* Ukur slot tengah lalu posisi logo navbar; perubahan box dianimasikan
       oleh Framer Motion lewat layout + layoutId. */
    React.useLayoutEffect(function () {
      var brand = d.querySelector(".brand__mark");
      if (phase < 1) return;
      if (phase < 3 && slotRef.current) {
        var sr = measure(slotRef.current);
        setBox(sr);
        setCenter({ x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 });
        setBoxReady(true);
      } else if (phase < 6 && brand) {
        setBox(measure(brand));
      }
    }, [phase]);

    React.useEffect(function () {
      function onResize() {
        var brand = d.querySelector(".brand__mark");
        if (phase >= 1 && phase < 3 && slotRef.current) {
          var sr = measure(slotRef.current);
          setBox(sr);
          setCenter({ x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 });
        } else if (phase >= 3 && phase < 6 && brand) {
          setBox(measure(brand));
        }
      }
      window.addEventListener("resize", onResize);
      return function () { window.removeEventListener("resize", onResize); };
    }, [phase]);

    /* ------------------------------------------- parallax background 8px */
    var rawX = useMotionValue(0);
    var rawY = useMotionValue(0);
    var mx = useSpring(rawX, { stiffness: 120, damping: 24, mass: 0.6 });
    var my = useSpring(rawY, { stiffness: 120, damping: 24, mass: 0.6 });
    var gx = useTransform(mx, function (v) { return -v * 0.6; });
    var gy = useTransform(my, function (v) { return -v * 0.6; });

    React.useEffect(function () {
      function onMove(e) {
        var x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 16;
        var y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 16;
        rawX.set(Math.max(-8, Math.min(8, x)));
        rawY.set(Math.max(-8, Math.min(8, y)));
      }
      window.addEventListener("pointermove", onMove, { passive: true });
      return function () { window.removeEventListener("pointermove", onMove); };
    }, []);

    /* ------------------------------------------------------------- logo */
    var logo = boxReady && phase >= 1 && phase < 6
      ? h(motion.div, {
          layoutId: "logo",
          layout: true,
          className: "splash__logo-box",
          style: {
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          },
          transition: { layout: SPRING_LAYOUT },
        },
          h(motion.img, {
            src: "assets/logo-kelas.png",
            alt: "",
            width: 168,
            height: 168,
            decoding: "async",
            draggable: false,
            initial: { opacity: 0, scale: 0.85, z: -120, filter: "blur(10px)" },
            animate: {
              opacity: phase >= 5 ? 0 : 1,
              scale: 1,
              z: 0,
              filter: "blur(0px)",
            },
            transition: SPRING_IN,
          })
        )
      : null;

    /* Ring accent-cyan: digambar 400ms ease lalu fade out pelan. */
    var ring = phase >= 2 && phase < 6
      ? h(motion.svg, {
          "aria-hidden": "true",
          className: "splash__ring",
          viewBox: "0 0 100 100",
          style: {
            left: box.left + box.width / 2,
            top: box.top + box.height / 2,
          },
          initial: { opacity: 0 },
          animate: {
            opacity: phase >= 3 ? 0 : 1,
          },
          transition: {
            opacity: phase >= 3
              ? { duration: 0.2, ease: "easeOut" }
              : { duration: 0.3, ease: "easeOut" },
          },
        },
          h(motion.path, {
            d: "M 50 2 A 48 48 0 1 1 49.99 2",
            fill: "none",
            stroke: "var(--accent-cyan)",
            strokeWidth: 0.8,
            strokeLinecap: "round",
            initial: { pathLength: 1, opacity: 0 },
            animate: {
              pathLength: phase >= 3 ? 0 : 1,
              opacity: phase >= 3 ? 0 : 1,
            },
            transition: {
              pathLength: { duration: 0.4, ease: "easeOut" },
              opacity: { duration: 0.2, ease: "easeOut" },
            },
          })
        )
      : null;

    /* Tagline word-by-word: tiap kata delay 40ms, total ~500ms. */
    var tagline = phase >= 3 && phase < 6
      ? h(motion.p, {
          className: "splash__tagline",
          initial: { opacity: 0 },
          animate: { opacity: phase >= 4 ? 0 : 1 },
          transition: phase >= 4
            ? { opacity: { duration: 0.2, ease: "easeOut" } }
            : { opacity: { duration: 0.01 } },
        },
          WORDS.map(function (word, i) {
            return h(motion.span, {
              key: i,
              className: "splash__word",
              initial: { opacity: 0, y: 8 },
              animate: phase >= 4
                ? { opacity: 1, y: 0 }
                : { opacity: 1, y: 0 },
              transition: {
                opacity: { delay: i * 0.04, duration: 0.25, ease: "easeOut" },
                y: { delay: i * 0.04, duration: 0.3, ease: EASE_OUT },
              },
            }, word + (i < WORDS.length - 1 ? " " : ""));
          })
        )
      : null;

    /* Partikel ambient: 6-8 titik kecil, drift naik pelan. */
    var particles = phase >= 1 && phase < 6
      ? Array.from({ length: 7 }, function (_, i) {
          var size = 2 + (i % 3);
          var left = 15 + ((i * 13) % 70);
          var top = 60 + ((i * 7) % 30);
          var delay = i * 0.3;
          var duration = 6 + (i % 4);
          return h(motion.span, {
            key: i,
            className: "splash__particle",
            "aria-hidden": "true",
            style: {
              left: left + "%",
              top: top + "%",
              width: size,
              height: size,
            },
            initial: { opacity: 0, y: 0 },
            animate: {
              opacity: phase >= 5 ? 0 : 0.2,
              y: phase >= 5 ? -20 : -30,
            },
            transition: {
              opacity: { delay, duration: 1.2, ease: "easeOut" },
              y: { delay, duration: duration, repeat: Infinity, ease: "linear", repeatType: "reverse" },
            },
          });
        })
      : null;

    return h(AnimatePresence, null,
      phase < 6
        ? h(motion.div, {
            key: "splash",
            className: "splash",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": T("Intro SI 2026"),
            initial: { opacity: 1 },
            animate: { opacity: phase >= 5 ? 0 : 1 },
            exit: { opacity: 0, transition: { duration: 0 } },
            transition: phase >= 5 ? { duration: 0.45, ease: "easeOut" } : { duration: 0 },
            style: { pointerEvents: phase >= 5 ? "none" : "auto" },
          },
            /* Vignette sinematik: radial-gradient gelap di tepi. */
            h("div", { className: "splash__vignette", "aria-hidden": "true" }),

            /* Background blobs (sama dengan hero Home untuk kontinuitas). */
            h("div", { className: "splash__bg", "aria-hidden": "true" },
              h(motion.span, {
                className: "splash__blob splash__blob--cyan",
                style: { x: mx, y: my },
                initial: { opacity: 0 },
                animate: { opacity: phase >= 5 ? 0.6 : phase >= 4 ? 0.6 : 0 },
                transition: { duration: 0.8, ease: "easeOut" },
              }),
              h(motion.span, {
                className: "splash__blob splash__blob--gold",
                style: { x: gx, y: gy },
                initial: { opacity: 0 },
                animate: { opacity: phase >= 5 ? 0.6 : phase >= 4 ? 0.6 : 0 },
                transition: { duration: 0.8, ease: "easeOut" },
              })
            ),

            /* Partikel ambient. */
            h("div", { className: "splash__particles", "aria-hidden": "true" }, particles),

            /* Stage: slot tengah + tagline. */
            h("div", { className: "splash__stage" },
              h("div", { className: "splash__slot", ref: slotRef, "aria-hidden": "true" }),
              tagline
            ),

            /* Logo shared-layout. */
            logo,

            /* Ring di sekitar logo. */
            ring,

            /* Tombol skip. */
            h(motion.button, {
              className: "splash__skip",
              type: "button",
              onClick: props.onSkip,
              initial: { opacity: 0, y: 8 },
              animate: { opacity: skipReady ? 1 : 0, y: skipReady ? 0 : 8 },
              transition: { duration: 0.3, ease: "easeOut" },
              style: { pointerEvents: skipReady ? "auto" : "none" },
              tabIndex: skipReady ? 0 : -1,
              "aria-hidden": skipReady ? undefined : "true",
            }, T("Lewati intro"))
          )
        : null
    );
  }

  try {
    reactRoot = ReactDOM.createRoot(host);
    reactRoot.render(h(Splash, {
      onReveal: revealHome,
      onSkip: skipNow,
      onEnd: destroy,
    }));
  } catch (err) {
    fallback();
  }
})();
