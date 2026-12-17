/* Центральная ветеринарная клиника — демо-сайт.
   Без библиотек, без отправки данных, без аналитики. */
(function () {
  'use strict';

  var data = window.CLINIC;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var prefersReduced = function () { return !!(reduceMotion && reduceMotion.matches); };

  var fine = {
    reveal: function () {
      document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    }
  };

  try {
    if (data) {
      initOpenStatus(data);
      initVisitBuilder(data);
    }
    initStage();
    initReveal();
    initWordmark();
    initGalleryDrag();
  } catch (err) {
    fine.reveal();
    if (window.console && console.error) console.error('app.js:', err);
  }

  /* ---------- Живой статус: открыто / закрыто по Новосибирску ---------- */

  function initOpenStatus(clinic) {
    var box = document.querySelector('[data-open-status]');
    var textEl = document.getElementById('openStatusText');
    if (!box || !textEl) return;

    var toMinutes = function (t) {
      var parts = String(t).split(':');
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    };
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var minutesToTime = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
    var weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    var schedule = clinic.opening.schedule;
    var tz = clinic.opening.timeZone || 'Asia/Novosibirsk';

    function nowInNovosibirsk() {
      try {
        var fmt = new Intl.DateTimeFormat('en-GB', {
          timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        });
        var parts = fmt.formatToParts(new Date());
        var pick = function (type) {
          var found = parts.filter(function (p) { return p.type === type; })[0];
          return found ? found.value : '';
        };
        var day = weekdayMap[pick('weekday')];
        var minutes = parseInt(pick('hour'), 10) * 60 + parseInt(pick('minute'), 10);
        if (isNaN(day) || isNaN(minutes)) return null;
        return { day: day, minutes: minutes };
      } catch (e) {
        return null;
      }
    }

    function scheduleFor(day) {
      return schedule.filter(function (s) { return s.days.indexOf(day) !== -1; })[0] || null;
    }

    function update() {
      var now = nowInNovosibirsk();
      if (!now) {
        box.setAttribute('data-state', 'unknown');
        textEl.textContent = clinic.opening.label + ' · по предварительной записи';
        return;
      }
      var today = scheduleFor(now.day);
      if (today) {
        var openM = toMinutes(today.open);
        var closeM = toMinutes(today.close);
        if (now.minutes >= openM && now.minutes < closeM) {
          box.setAttribute('data-state', 'open');
          textEl.textContent = 'Открыто до ' + today.close + ' · ' + clinic.opening.short;
          box.title = 'Сейчас в Новосибирске ' + minutesToTime(now.minutes) + ' · ' + today.label;
          return;
        }
        if (now.minutes < openM) {
          box.setAttribute('data-state', 'closed');
          textEl.textContent = 'Закрыто · откроемся сегодня в ' + today.open;
          box.title = 'Сейчас в Новосибирске ' + minutesToTime(now.minutes) + ' · ' + today.label;
          return;
        }
      }
      var nextDay = (now.day + 1) % 7;
      var next = scheduleFor(nextDay);
      var steps = 1;
      while (!next && steps < 7) {
        nextDay = (nextDay + 1) % 7;
        next = scheduleFor(nextDay);
        steps += 1;
      }
      if (next) {
        box.setAttribute('data-state', 'closed');
        textEl.textContent = 'Закрыто · откроемся ' + (steps === 1 ? 'завтра' : 'в ближайший рабочий день') + ' в ' + next.open;
        box.title = 'Сейчас в Новосибирске ' + minutesToTime(now.minutes) + ' · ' + clinic.opening.label;
      }
    }

    update();
    window.setInterval(update, 60000);
  }

  /* ---------- Сцена: фото меняется вслед за разделом ---------- */

  function initStage() {
    var slides = Array.prototype.slice.call(document.querySelectorAll('[data-stage-slide]'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('[data-stage]'));
    var caption = document.getElementById('stageCaption');
    if (!slides.length || !sections.length) return;
    var activeKey = null;
    var activeCaption = null;
    var ticking = false;

    function setStage(key, text) {
      if (key && key !== activeKey) {
        activeKey = key;
        slides.forEach(function (slide) {
          var match = slide.getAttribute('data-stage-slide') === key;
          slide.classList.toggle('is-active', match);
        });
      }
      if (caption && text && text !== activeCaption) {
        activeCaption = text;
        caption.textContent = text;
      }
    }

    function update() {
      ticking = false;
      var line = window.innerHeight * 0.38;
      var chosen = sections[0];
      for (var i = 0; i < sections.length; i += 1) {
        var rect = sections[i].getBoundingClientRect();
        if (rect.top <= line) chosen = sections[i];
        else break;
      }
      setStage(chosen.getAttribute('data-stage'), chosen.getAttribute('data-caption'));
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
  }

  /* ---------- Появление секций ---------- */

  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Крупное название реагирует на скролл (до 6%) ---------- */

  function initWordmark() {
    var title = document.querySelector('.hero__title');
    if (!title) return;
    var ticking = false;

    function update() {
      ticking = false;
      if (prefersReduced()) {
        title.style.removeProperty('--wm-scale');
        return;
      }
      var start = window.scrollY || window.pageYOffset || 0;
      var range = Math.max(320, window.innerHeight * 0.85);
      var p = Math.max(0, Math.min(1, start / range));
      var scale = 1 - p * 0.06;
      title.style.setProperty('--wm-scale', scale.toFixed(4));
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    if (reduceMotion && reduceMotion.addEventListener) reduceMotion.addEventListener('change', update);
  }

  /* ---------- «Собрать визит»: памятка, не запись ---------- */

  function initVisitBuilder(clinic) {
    var builder = document.querySelector('[data-builder]');
    if (!builder || !clinic.visit) return;
    var petInputs = Array.prototype.slice.call(builder.querySelectorAll('input[name="petType"]'));
    var reasonInputs = Array.prototype.slice.call(builder.querySelectorAll('input[name="visitReason"]'));
    var elPet = document.getElementById('receiptPet');
    var elReason = document.getElementById('receiptReason');
    var elTake = document.getElementById('receiptTake');
    var elAsk = document.getElementById('receiptAsk');
    var elScript = document.getElementById('receiptScript');
    var copyBtn = document.getElementById('copyVisit');
    var feedback = document.getElementById('copyFeedback');
    var otherNote = builder.querySelector('[data-other-note]');
    var currentCopy = '';
    var feedbackTimer = null;

    function checkedValue(inputs) {
      for (var i = 0; i < inputs.length; i += 1) if (inputs[i].checked) return inputs[i].value;
      return inputs[0] ? inputs[0].value : '';
    }

    function say(text) {
      if (!feedback) return;
      feedback.textContent = text;
      if (feedbackTimer) window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(function () { feedback.textContent = ''; }, 5000);
    }

    function render() {
      var pet = clinic.visit.pets.filter(function (p) { return p.id === checkedValue(petInputs); })[0] || clinic.visit.pets[0];
      var reason = clinic.visit.reasons.filter(function (r) { return r.id === checkedValue(reasonInputs); })[0] || clinic.visit.reasons[0];
      var petLabel = pet.receiptLabel || pet.label;
      var ask = reason.ask + (pet.askNote ? ' ' + pet.askNote : '');
      var script = reason.script.replace('{pet}', pet.accusative);
      var take = reason.take.concat([pet.transport]);

      elPet.textContent = petLabel;
      elReason.textContent = reason.label;
      elAsk.textContent = ask;
      elScript.textContent = script;
      if (otherNote) otherNote.hidden = pet.id !== 'other';
      elTake.textContent = '';
      take.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        elTake.appendChild(li);
      });
      if (feedback) feedback.textContent = '';

      currentCopy = [
        'Памятка к звонку',
        clinic.name + ', ' + clinic.address + ', ' + clinic.floor,
        'Вид питомца: ' + petLabel,
        'Повод: ' + reason.label,
        '',
        'Что взять:',
        take.map(function (t) { return '— ' + t; }).join('\n'),
        '',
        'Что уточнить по телефону:',
        ask,
        '',
        'Текст для звонка:',
        script,
        '',
        'Телефоны: ' + clinic.phones.map(function (p) { return p.label; }).join(', '),
        'Это не запись: время приёма подтверждает администратор по телефону.'
      ].join('\n');
    }

    function legacyCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }

    function copy() {
      if (!currentCopy) return;
      var done = function () { say('Памятка скопирована'); };
      var fail = function () {
        if (legacyCopy(currentCopy)) done();
        else say('Не удалось скопировать. Выделите текст памятки вручную.');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentCopy).then(done).catch(function () {
          if (legacyCopy(currentCopy)) done(); else fail();
        });
      } else {
        fail();
      }
    }

    petInputs.concat(reasonInputs).forEach(function (input) { input.addEventListener('change', render); });
    if (copyBtn) copyBtn.addEventListener('click', copy);
    render();
  }

  /* ---------- Галерея: перетаскивание мышью и стрелки с клавиатуры ---------- */

  function initGalleryDrag() {
    var track = document.querySelector('.gallery__track');
    if (!track) return;
    var down = false;
    var moved = false;
    var startX = 0;
    var startScroll = 0;
    var pointerId = null;

    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      e.preventDefault();
      down = true;
      moved = false;
      startX = e.clientX;
      startScroll = track.scrollLeft;
      pointerId = e.pointerId;
      track.classList.add('is-dragging');
      try { track.setPointerCapture(pointerId); } catch (err) {}
    });
    track.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 3) moved = true;
      track.scrollLeft = startScroll - dx;
      if (moved) e.preventDefault();
    });
    function stop() {
      if (!down) return;
      down = false;
      track.classList.remove('is-dragging');
      if (pointerId !== null) {
        try { track.releasePointerCapture(pointerId); } catch (err) {}
        pointerId = null;
      }
    }
    track.addEventListener('pointerup', stop);
    track.addEventListener('pointercancel', stop);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });

    track.addEventListener('keydown', function (e) {
      var key = e.key;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
      e.preventDefault();
      var step = Math.max(240, track.clientWidth * 0.72);
      var behavior = prefersReduced() ? 'auto' : 'smooth';
      if (key === 'ArrowRight') track.scrollBy({ left: step, behavior: behavior });
      else if (key === 'ArrowLeft') track.scrollBy({ left: -step, behavior: behavior });
      else if (key === 'Home') track.scrollTo({ left: 0, behavior: behavior });
      else if (key === 'End') track.scrollTo({ left: track.scrollWidth, behavior: behavior });
    });
  }
}());
