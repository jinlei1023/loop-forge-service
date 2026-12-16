/* 墨起山海 · 场景状态机与微交互
   无构建步骤、无外部依赖；无 JS 时页面仍完整可读。 */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var scenes = Array.prototype.slice.call(document.querySelectorAll('[data-scene]'));
  var stage = document.querySelector('[data-stage]');
  var prevBtn = document.querySelector('[data-control="prev"]');
  var toggleBtn = document.querySelector('[data-toggle]');
  var nextBtn = document.querySelector('[data-control="next"]');
  var statusEl = document.querySelector('[data-status]');
  var particleLayer = document.querySelector('[data-particles]');
  var dots = Array.prototype.slice.call(document.querySelectorAll('[data-dots] span'));
  var overlays = Array.prototype.slice.call(document.querySelectorAll('.ink-overlay'));
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  if (!scenes.length || !stage || !prevBtn || !toggleBtn || !nextBtn) {
    return;
  }

  var AUTOPLAY_MS = 5000;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(pointer: fine)');
  var state = {
    index: 0,
    userPaused: false,
    reducePaused: reduceQuery.matches,
    timer: null,
    overlay: 0,
    raf: null
  };

  function isPaused() {
    return state.userPaused || state.reducePaused;
  }

  function announce(message) {
    if (statusEl) {
      statusEl.textContent = message;
    }
  }

  function activeLabel() {
    var label = scenes[state.index].getAttribute('aria-label');
    return label || '当前场景';
  }

  function updateToggle() {
    var paused = isPaused();
    var icon = toggleBtn.querySelector('[data-toggle-icon]');
    var label = toggleBtn.querySelector('[data-toggle-label]');
    toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', paused ? '继续自动播放' : '暂停自动播放');
    if (icon) {
      icon.classList.toggle('is-paused', paused);
    }
    if (label) {
      label.textContent = paused ? '继续' : '暂停';
    }
  }

  function applyScene(next, options) {
    var animate = !!(options && options.animate);
    if (next < 0) {
      next = scenes.length - 1;
    } else if (next >= scenes.length) {
      next = 0;
    }
    if (next === state.index) {
      return;
    }

    /* 墨迹遮罩：只在允许动效且确实是转场时播放。
       两个遮罩交替使用，避免重启动画时的强制同步布局。 */
    if (animate && !reduceQuery.matches && overlays.length) {
      var overlay = overlays[state.overlay % overlays.length];
      state.overlay += 1;
      overlay.classList.remove('is-playing');
      void overlay.offsetWidth;
      overlay.classList.add('is-playing');
    }

    scenes.forEach(function (scene, index) {
      var isActive = index === next;
      scene.classList.toggle('is-active', isActive);
      scene.setAttribute('aria-hidden', isActive ? 'false' : 'true');
    });
    dots.forEach(function (dot, index) {
      dot.classList.toggle('is-active', index === next);
    });
    state.index = next;
  }

  function clearTimer() {
    if (state.timer !== null) {
      window.clearTimeout(state.timer);
      state.timer = null;
    }
  }

  function schedule() {
    clearTimer();
    if (isPaused() || document.hidden) {
      return;
    }
    state.timer = window.setTimeout(function () {
      state.timer = null;
      applyScene(state.index + 1, { animate: true });
      schedule();
    }, AUTOPLAY_MS);
  }

  function go(delta) {
    applyScene(state.index + delta, { animate: true });
    announce('已切换到' + activeLabel());
    schedule();
  }

  function togglePlayback() {
    var resume = isPaused();
    state.userPaused = !resume;
    if (resume) {
      state.reducePaused = false;
    }
    updateToggle();
    announce(isPaused() ? '已暂停自动播放' : '已继续自动播放');
    schedule();
  }

  function buildParticles() {
    if (!particleLayer) {
      return;
    }
    particleLayer.textContent = '';
    if (reduceQuery.matches) {
      return;
    }
    var count = window.innerWidth < 768 ? 10 : 24;
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < count; i += 1) {
      var particle = document.createElement('span');
      var size = 3 + Math.random() * 5;
      particle.className = 'particle';
      particle.style.left = (Math.random() * 100).toFixed(2) + '%';
      particle.style.width = size.toFixed(1) + 'px';
      particle.style.height = size.toFixed(1) + 'px';
      particle.style.animationDuration = (9 + Math.random() * 10).toFixed(1) + 's';
      particle.style.animationDelay = (-Math.random() * 18).toFixed(1) + 's';
      fragment.appendChild(particle);
    }
    particleLayer.appendChild(fragment);
  }

  function onPointerMove(event) {
    if (reduceQuery.matches || !finePointer.matches || state.raf !== null) {
      return;
    }
    var x = (event.clientX / window.innerWidth - 0.5) * 2;
    var y = (event.clientY / window.innerHeight - 0.5) * 2;
    state.raf = window.requestAnimationFrame(function () {
      stage.style.setProperty('--px', x.toFixed(3));
      stage.style.setProperty('--py', y.toFixed(3));
      state.raf = null;
    });
  }

  function onReduceChange(event) {
    state.reducePaused = event.matches;
    if (event.matches) {
      stage.style.setProperty('--px', '0');
      stage.style.setProperty('--py', '0');
      overlays.forEach(function (overlay) {
        overlay.classList.remove('is-playing');
      });
    }
    updateToggle();
    buildParticles();
    schedule();
  }

  function setupReveals() {
    if (!('IntersectionObserver' in window)) {
      reveals.forEach(function (element) {
        element.classList.add('is-visible');
      });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    reveals.forEach(function (element) {
      observer.observe(element);
    });
  }

  function init() {
    scenes.forEach(function (scene, index) {
      scene.setAttribute('aria-hidden', index === 0 ? 'false' : 'true');
    });
    updateToggle();
    buildParticles();
    setupReveals();

    prevBtn.addEventListener('click', function () {
      go(-1);
    });
    nextBtn.addEventListener('click', function () {
      go(1);
    });
    toggleBtn.addEventListener('click', togglePlayback);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearTimer();
      } else {
        schedule();
      }
    });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    if (reduceQuery.addEventListener) {
      reduceQuery.addEventListener('change', onReduceChange);
    } else if (reduceQuery.addListener) {
      reduceQuery.addListener(onReduceChange);
    }

    var wasMobile = window.innerWidth < 768;
    window.addEventListener('resize', function () {
      var isMobile = window.innerWidth < 768;
      if (isMobile !== wasMobile) {
        wasMobile = isMobile;
        buildParticles();
      }
    });

    schedule();
  }

  init();
}());
