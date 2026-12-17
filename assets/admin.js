/* Кабинет администратора «Центральной ветеринарной клиники».
   Демо: заявки, статусы и расписание живут в localStorage этого браузера.
   Сайт и кабинет читают один ключ, если открыты с одного адреса. */
(() => {
  "use strict";

  const AB = window.CVKBooking;
  if (!AB) return;

  const ACCESS_CODE = "2026";
  const AUTH_KEY = "cvk_admin_auth_v1";

  const $ = (id) => document.getElementById(id);
  const qs = (selector, root = document) => root.querySelector(selector);
  const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];

  const escapeHtml = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[character]));

  const params = new URLSearchParams(location.search);

  function todayISO() {
    return AB.localISO(AB.startOfToday());
  }

  function formatStamp(ts) {
    if (!ts) return "";
    const date = new Date(ts);
    return (
      date.getDate() +
      " " +
      AB.MONTHS_SHORT[date.getMonth()] +
      ", " +
      AB.pad2(date.getHours()) +
      ":" +
      AB.pad2(date.getMinutes())
    );
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  const ADMIN_STATUS = {
    new: { label: "Новая", cls: "new" },
    confirmed: { label: "Подтверждена", cls: "confirmed" },
    proposed: { label: "Предложен перенос", cls: "proposed" },
    moved: { label: "Перенесена", cls: "moved" },
    done: { label: "Приём состоялся", cls: "done" },
    declined: { label: "Отклонена", cls: "declined" }
  };

  function statusInfo(record) {
    if (record.status === "declined") {
      if (record.reason === "reschedule") {
        return { label: "Клиент выбирает время", cls: "reschedule" };
      }
      if (record.reason === "client_cancelled") {
        return { label: "Отменена клиентом", cls: "declined" };
      }
      if (record.reason === "admin_cancelled") {
        return { label: "Отменена администратором", cls: "declined" };
      }
    }
    return ADMIN_STATUS[record.status] || ADMIN_STATUS.new;
  }

  function pushText(record) {
    const label = AB.statusLabel(record);
    return "Клиент увидит в «Моих записях»: «" + label + "».";
  }

  function branchLabel(record) {
    const branch = AB.branchById(record.branchId);
    return branch ? branch.fullAddress : record.branchAddress || record.branchName || "";
  }

  function whenText(record) {
    const date = record.dateLong || (record.dateISO ? AB.fmtLong(AB.parseISO(record.dateISO)) : record.date || "");
    return date + (record.time ? ", " + record.time : "");
  }

  function requestMatches(record, query) {
    if (!query) return true;
    const haystack = [
      record.id,
      record.pet,
      record.species,
      record.owner,
      record.phone,
      record.service,
      record.price,
      record.doctor,
      record.doctorRole,
      record.specialty,
      record.branchName,
      record.branchAddress
    ]
      .join(" ")
      .toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  const state = {
    tab: params.get("tab") === "schedule" ? "schedule" : "requests",
    filter: "new",
    query: "",
    branch: "",
    scheduleBranch: AB.BRANCHES[0].id,
    scheduleDay: todayISO(),
    requests: [],
    sheet: null
  };

  /* ─────────── вход ─────────── */

  function isAuthed() {
    try {
      return sessionStorage.getItem(AUTH_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function setAuthed(on) {
    try {
      if (on) sessionStorage.setItem(AUTH_KEY, "1");
      else sessionStorage.removeItem(AUTH_KEY);
    } catch (error) {
      /* ignore */
    }
  }

  function showGate() {
    $("app").hidden = true;
    $("gate").hidden = false;
    $("gate-code").value = "";
    $("gate-err").hidden = true;
    window.setTimeout(() => $("gate-code").focus(), 30);
  }

  function showApp() {
    $("gate").hidden = true;
    $("app").hidden = false;
    $("bar-date").textContent = AB.fmtLong(AB.startOfToday());
    render();
  }

  $("gate-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const code = $("gate-code").value.replace(/\s/g, "");
    if (!code) {
      $("gate-err").textContent = "Введите код доступа. Он выдаётся администратору лично.";
      $("gate-err").hidden = false;
      return;
    }
    if (code !== ACCESS_CODE) {
      $("gate-err").textContent = "Код не подошёл. Проверьте раскладку и попробуйте ещё раз.";
      $("gate-err").hidden = false;
      return;
    }
    setAuthed(true);
    showApp();
  });

  $("btn-logout").addEventListener("click", () => {
    setAuthed(false);
    showGate();
    toast("Вы вышли из кабинета");
  });

  $("help-logout").addEventListener("click", () => {
    setAuthed(false);
    state.tab = "requests";
    showGate();
    toast("Вы вышли из кабинета");
  });

  /* ─────────── тост ─────────── */

  let toastTimer = 0;

  function toast(text) {
    const box = $("toast");
    box.textContent = text;
    box.hidden = false;
    box.style.animation = "none";
    void box.offsetWidth;
    box.style.animation = "";
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      box.hidden = true;
    }, 3400);
  }

  /* ─────────── данные ─────────── */

  function refresh() {
    state.requests = AB.readRequests();
    return state.requests;
  }

  function todayRequests() {
    const today = todayISO();
    return state.requests.filter((record) => AB.activeHolds(record) && record.dateISO === today);
  }

  function branchRequests() {
    return state.requests.filter((record) => !state.branch || record.branchId === state.branch);
  }

  function counts() {
    const list = branchRequests();
    const today = todayISO();
    return {
      new: list.filter((record) => record.status === "new").length,
      today: list.filter((record) => AB.activeHolds(record) && record.dateISO === today).length,
      active: list.filter((record) => AB.activeHolds(record)).length,
      all: list.length
    };
  }

  function visibleRequests() {
    const search = state.query.trim().toLowerCase();
    let list = state.requests.filter((record) => !state.branch || record.branchId === state.branch);
    list = list.filter((record) => requestMatches(record, search));

    if (state.filter === "new") list = list.filter((record) => record.status === "new");
    if (state.filter === "today") list = list.filter((record) => AB.activeHolds(record) && record.dateISO === todayISO());
    if (state.filter === "proposed") list = list.filter((record) => record.status === "proposed");

    const priority = { new: 0, proposed: 1, confirmed: 2, moved: 3, done: 4, declined: 5 };
    return list.slice().sort((a, b) => {
      const diff = (priority[a.status] == null ? 9 : priority[a.status]) - (priority[b.status] == null ? 9 : priority[b.status]);
      if (diff !== 0) return diff;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
  }

  function ensureFilterHasResults() {
    refresh();
    if (state.filter === "all" || state.query.trim()) return;
    if (visibleRequests().length) return;
    if (state.requests.length) state.filter = "all";
  }

  /* ─────────── рендер ─────────── */

  function renderTabs() {
    qsa(".tabs__b").forEach((button) => {
      const active = button.dataset.tab === state.tab;
      button.classList.toggle("is-on", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    qsa("[data-view]").forEach((view) => {
      view.hidden = view.dataset.view !== state.tab;
    });
  }

  function renderStats() {
    const c = counts();
    $("stats").innerHTML =
      '<div class="stat stat--warn"><b>' + c.new + '</b><span>ждут решения</span></div>' +
      '<div class="stat"><b>' + c.today + '</b><span>приёмов на сегодня</span></div>' +
      '<div class="stat"><b>' + c.active + '</b><span>заявок в работе</span></div>';
  }

  function renderChips() {
    const c = counts();
    const items = [
      { id: "new", label: "Новые", n: c.new },
      { id: "proposed", label: "Предложен перенос", n: state.requests.filter((r) => r.status === "proposed" && (!state.branch || r.branchId === state.branch)).length },
      { id: "today", label: "Сегодня", n: c.today },
      { id: "all", label: "Все", n: c.all }
    ];

    $("chips").innerHTML = items
      .map(
        (item) =>
          '<button class="chip' + (state.filter === item.id ? " is-on" : "") + '" type="button" data-filter="' + item.id + '">' +
          item.label +
          ' <span class="chip__n">' + item.n + "</span></button>"
      )
      .join("");

    const badge = $("badge-new");
    badge.textContent = c.new;
    badge.hidden = c.new === 0;
  }

  function historyHtml(record) {
    if (!Array.isArray(record.history) || !record.history.length) return "";
    return (
      '<details class="req__history">' +
      "<summary>История · " + record.history.length + "</summary>" +
      "<ol>" +
      record.history
        .map(
          (entry) =>
            "<li>" +
            escapeHtml(formatStamp(entry.at)) +
            " — " +
            escapeHtml(entry.note || entry.action || "") +
            "</li>"
        )
        .join("") +
      "</ol>" +
      "</details>"
    );
  }

  function actionsHtml(record) {
    const id = escapeHtml(record.id);
    const primary = [];
    const secondary = [];

    if (record.status === "new") {
      primary.push('<button class="btn btn--primary btn--small" type="button" data-act="confirm" data-id="' + id + '">Подтвердить</button>');
      primary.push('<button class="btn btn--ghost btn--small" type="button" data-act="move" data-id="' + id + '">Предложить время</button>');
      secondary.push('<button class="link-btn" type="button" data-act="reschedule" data-id="' + id + '">Попросить выбрать время</button>');
      secondary.push('<button class="link-btn" type="button" data-act="decline" data-id="' + id + '">Отклонить</button>');
    } else if (record.status === "confirmed" || record.status === "moved") {
      primary.push('<button class="btn btn--ghost btn--small" type="button" data-act="move" data-id="' + id + '">Предложить время</button>');
      primary.push('<button class="btn btn--ghost btn--small" type="button" data-act="done" data-id="' + id + '">Приём состоялся</button>');
      secondary.push('<button class="link-btn" type="button" data-act="reschedule" data-id="' + id + '">Попросить выбрать время</button>');
      secondary.push('<button class="link-btn" type="button" data-act="cancel" data-id="' + id + '">Отменить</button>');
    } else if (record.status === "proposed") {
      secondary.push('<button class="link-btn" type="button" data-act="unpropose" data-id="' + id + '">Снять предложение</button>');
    }

    if (!primary.length && !secondary.length) return "";
    return '<div class="req__actions">' + primary.join("") + secondary.join("") + "</div>";
  }

  function requestHtml(record) {
    const info = statusInfo(record);
    const branch = AB.branchById(record.branchId);
    const proposal =
      record.status === "proposed" && record.proposal
        ? '<div class="req__proposal">Предложено: <strong>' +
          escapeHtml(AB.fmtLong(AB.parseISO(record.proposal.dateISO)) + ", " + record.proposal.time) +
          "</strong><br>Клиент подтверждает перенос сам. До ответа действует прежнее время: " +
          escapeHtml(whenText(record)) +
          ".</div>"
        : "";

    const owner = record.owner ? escapeHtml(record.owner) + " · " : "";
    const phoneHref = "tel:" + String(record.phone || "").replace(/[^\d+]/g, "");
    const doctorSpecialties = (record.doctorSpecialties || []).join(", ");
    const chosenSpecialty =
      record.specialty && record.specialty !== "Все специализации" ? record.specialty : "";
    const specialty =
      (doctorSpecialties
        ? '<div><dt>Специализация</dt><dd>' + escapeHtml(doctorSpecialties) + "</dd></div>"
        : "") +
      (chosenSpecialty
        ? '<div><dt>Выбрано</dt><dd>' + escapeHtml(chosenSpecialty) + "</dd></div>"
        : "");

    const comment = record.comment
      ? '<p class="req__comment"><strong>Комментарий:</strong> ' + escapeHtml(record.comment) + "</p>"
      : "";

    return (
      '<article class="req req--' + info.cls + '">' +
      '<div class="req__head">' +
      '<div class="req__status-line"><span class="status status--' + info.cls + '">' + escapeHtml(info.label) + '</span><span class="req__num">' + escapeHtml(record.id) + "</span></div>" +
      '<p class="req__num">Обновлено: ' + escapeHtml(formatStamp(record.updatedAt || record.createdAt)) + "</p>" +
      "</div>" +
      '<p class="req__when">' + escapeHtml(whenText(record)) + "</p>" +
      '<h3 class="req__title">' + escapeHtml(record.service) + (record.price ? " · " + escapeHtml(record.price) : "") + "</h3>" +
      '<p class="req__sub">' + escapeHtml(record.doctor + (record.doctorRole ? " · " + record.doctorRole : "")) + "</p>" +
      '<dl class="req__details">' +
      "<div><dt>Филиал</dt><dd>" + escapeHtml(branchLabel(record)) + "</dd></div>" +
      "<div><dt>Питомец</dt><dd>" + escapeHtml(record.pet + (record.species ? " · " + record.species : "")) + "</dd></div>" +
      "<div><dt>Клиент</dt><dd>" + owner + '<a href="' + escapeHtml(phoneHref) + '">' + escapeHtml(record.phone) + "</a></dd></div>" +
      specialty +
      "</dl>" +
      comment +
      proposal +
      actionsHtml(record) +
      '<p class="req__push">' + escapeHtml(pushText(record)) + "</p>" +
      historyHtml(record) +
      "</article>"
    );
  }

  function renderList() {
    refresh();
    const list = visibleRequests();
    if (!list.length) {
      const any = state.requests.length;
      $("list").innerHTML =
        '<div class="empty">' +
        "<p>" +
        (any ? "По этому фильтру заявок нет." : "Заявок пока нет.") +
        "</p>" +
        (any
          ? "<p>Попробуйте другой фильтр или выберите «Все».</p>"
          : '<p>Откройте сайт, выберите филиал, услугу, врача и время — заявка появится здесь.</p><p><a class="link-btn" href="index.html#booking">Открыть сайт и записаться</a></p>') +
        "</div>";
      return;
    }
    $("list").innerHTML = list.map(requestHtml).join("");
  }

  /* ─────────── расписание ─────────── */

  function renderSchedule() {
    refresh();
    const branch = AB.branchById(state.scheduleBranch) || AB.BRANCHES[0];
    const date = AB.parseISO(state.scheduleDay);
    const doctors = AB.DOCTORS.filter((doctor) => AB.doctorWorksAt(doctor, branch.id));
    const requests = state.requests.filter(AB.activeHolds);

    $("schedule-branch").value = branch.id;

    const days = Array.from({ length: 7 }, (_, offset) => AB.addDays(AB.startOfToday(), offset));
    $("days").innerHTML = days
      .map((day) => {
        const iso = AB.localISO(day);
        const selected = iso === state.scheduleDay;
        return (
          '<button class="day' + (selected ? " is-selected" : "") + '" type="button" data-schedule-day="' + iso + '">' +
          '<span class="day__w">' + (offsetFor(day) === 0 ? "сегодня" : offsetFor(day) === 1 ? "завтра" : AB.WEEKDAYS[day.getDay()]) + "</span>" +
          '<span class="day__d">' + day.getDate() + "</span>" +
          '<span class="day__m">' + escapeHtml(AB.MONTHS_SHORT[day.getMonth()]) + "</span>" +
          "</button>"
        );
      })
      .join("");

    const freeAll = new Set();
    doctors.forEach((doctor) => {
      AB.freeSlots(branch.id, doctor.id, date, null).forEach((time) => freeAll.add(doctor.id + "|" + time));
    });

    $("schedule").innerHTML = doctors
      .map((doctor) => {
        const works = AB.doctorWorksOn(doctor, branch.id, date);
        const held = new Map();
        requests.forEach((record) => {
          AB.heldSlots(record).forEach((slot) => {
            if (slot.doctorId === doctor.id && slot.dateISO === state.scheduleDay) {
              held.set(slot.time, record.id);
            }
          });
        });

        let body;
        let stateLabel;

        if (!works) {
          stateLabel = "не принимает";
          body = '<p class="doc-card__off">В этот день врач не ведёт приём в выбранном филиале.</p>';
        } else {
          const freeCount = Array.from(freeAll).filter((key) => key.indexOf(doctor.id + "|") === 0).length;
          stateLabel = "свободно " + freeCount + " " + plural(freeCount, "окно", "окна", "окон");
          body =
            '<div class="doc-card__slots">' +
            AB.BASE_SLOTS.map((time) => {
              const key = doctor.id + "|" + time;
              if (freeAll.has(key)) {
                return '<span class="slot">' + time + "</span>";
              }
              if (AB.slotPassed(date, time)) {
                return '<span class="slot slot--past" title="Время прошло">' + time + "</span>";
              }
              if (held.has(time)) {
                return '<span class="slot slot--busy" title="Занято заявкой ' + escapeHtml(held.get(time)) + '">' + time + "</span>";
              }
              return '<span class="slot slot--busy" title="Занято (демо-расписание)">' + time + "</span>";
            }).join("") +
            "</div>";
        }

        return (
          '<article class="doc-card">' +
          '<div class="doc-card__head">' +
          '<div><h3 class="doc-card__name">' + escapeHtml(doctor.name) + '</h3><p class="doc-card__role">' + escapeHtml(doctor.role) + " · " + escapeHtml(doctor.note) + "</p></div>" +
          '<em class="doc-card__state' + (works ? "" : " doc-card__state--off") + '">' + escapeHtml(stateLabel) + "</em>" +
          "</div>" +
          body +
          "</article>"
        );
      })
      .join("");
  }

  function offsetFor(date) {
    const today = AB.startOfToday();
    const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.round((current - today) / 86400000);
  }

  function render() {
    refresh();
    renderTabs();
    const c = counts();
    const badge = $("badge-new");
    badge.textContent = c.new;
    badge.hidden = c.new === 0;

    if (state.tab === "requests") {
      renderStats();
      renderChips();
      renderList();
    } else if (state.tab === "schedule") {
      renderSchedule();
    }
  }

  /* ─────────── предложить время ─────────── */

  function freeSlotsForSheet(record, date) {
    const dateISO = AB.localISO(date);
    return AB.freeSlots(record.branchId, record.doctorId, date, record.id).filter(
      (time) => !(dateISO === record.dateISO && time === record.time)
    );
  }

  function sheetDays(record) {
    return Array.from({ length: 14 }, (_, offset) => {
      const date = AB.dayDate(offset);
      const works = AB.doctorWorksOn(AB.doctorById(record.doctorId), record.branchId, date);
      const slots = works ? freeSlotsForSheet(record, date) : [];
      return { offset, date, works, slots };
    });
  }

  function openSheet(id) {
    const record = refresh().find((item) => item.id === id);
    if (!record || !AB.activeHolds(record)) return;

    const days = sheetDays(record);
    const first = days.find((day) => day.slots.length > 0);
    state.sheet = { id: id, day: first ? first.offset : null, time: "" };

    const dialog = $("sheet");
    renderSheet();
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeSheet() {
    const dialog = $("sheet");
    if (typeof dialog.close === "function") {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
    state.sheet = null;
  }

  function renderSheet() {
    if (!state.sheet) return;
    const record = refresh().find((item) => item.id === state.sheet.id);
    if (!record || !AB.activeHolds(record)) {
      closeSheet();
      return;
    }

    const days = sheetDays(record);
    const availableDays = days.filter((day) => day.slots.length > 0);

    if (state.sheet.day === null && availableDays.length) {
      state.sheet.day = availableDays[0].offset;
    }

    const selectedDay = days.find((day) => day.offset === state.sheet.day);
    if (selectedDay && selectedDay.slots.indexOf(state.sheet.time) === -1) {
      state.sheet.time = "";
    }

    const dayButtons = days
      .map((day) => {
        const chosen = day.offset === state.sheet.day;
        const enabled = day.slots.length > 0;
        const weekday = day.offset === 0 ? "сегодня" : day.offset === 1 ? "завтра" : AB.WEEKDAYS[day.date.getDay()];
        return (
          '<button class="day' + (chosen ? " is-selected" : "") + '" type="button" data-sheet-day="' + day.offset + '"' +
          (enabled ? "" : " disabled") +
          ' aria-pressed="' + chosen + '">' +
          '<span class="day__w">' + escapeHtml(weekday) + "</span>" +
          '<span class="day__d">' + day.date.getDate() + "</span>" +
          '<span class="day__m">' + escapeHtml(AB.MONTHS_SHORT[day.date.getMonth()]) + "</span>" +
          "</button>"
        );
      })
      .join("");

    const slots = selectedDay ? selectedDay.slots : [];
    const slotsHtml = slots.length
      ? '<div class="sheet__slots">' +
        slots
          .map(
            (time) =>
              '<button class="slot' + (time === state.sheet.time ? " is-selected" : "") + '" type="button" data-sheet-time="' + time + '" aria-pressed="' + (time === state.sheet.time) + '">' + time + "</button>"
          )
          .join("") +
        "</div>"
      : '<p class="sheet__empty">На этот день свободных окон нет. Выберите другой день.</p>';

    $("sheet-body").innerHTML =
      '<p class="sheet__meta"><strong>' +
      escapeHtml(record.service) +
      "</strong> · " +
      escapeHtml(record.doctor) +
      "<br>" +
      escapeHtml(branchLabel(record)) +
      " · клиент: " +
      escapeHtml(record.pet + (record.species ? " (" + record.species + ")" : "")) +
      "<br>Сейчас: " +
      escapeHtml(whenText(record)) +
      "</p>" +
      '<p class="sheet__label">Выберите день</p>' +
      '<div class="days" role="group" aria-label="День для переноса">' +
      dayButtons +
      "</div>" +
      '<p class="sheet__label">Свободные окна</p>' +
      slotsHtml +
      '<p class="sheet__meta" style="margin-top:16px">После отправки клиент увидит предложение в «Моих записях» и сможет подтвердить его. До подтверждения время в заявке не меняется.</p>';

    const save = $("sheet-save");
    save.disabled = !state.sheet.time;
    save.textContent = "Предложить время";
  }

  function saveProposal() {
    if (!state.sheet || !state.sheet.time) return;
    const record = refresh().find((item) => item.id === state.sheet.id);
    if (!record) {
      closeSheet();
      return;
    }

    const date = AB.dayDate(state.sheet.day);
    const dateISO = AB.localISO(date);
    const time = state.sheet.time;

    if (AB.slotPassed(date, time)) {
      toast("Это время уже прошло. Выберите другое окно.");
      renderSheet();
      return;
    }

    const occupied = AB.slotHeldBy(record.doctorId, dateISO, time, record.id);
    if (occupied) {
      toast("Окно уже заняли. Выберите другое.");
      renderSheet();
      return;
    }

    const newLabel = AB.fmtDay(date) + ", " + time;
    const oldLabel = whenText(record);
    AB.updateRequest(
      record.id,
      {
        status: "proposed",
        prevStatus: record.status,
        proposal: {
          dateISO: dateISO,
          date: AB.fmtDay(date),
          time: time,
          at: Date.now()
        }
      },
      "admin_proposed",
      "Предложено перенос: было " + oldLabel + " → " + newLabel
    );

    closeSheet();
    ensureFilterHasResults();
    render();
    toast("Предложение отправлено. Клиент увидит его в «Моих записях».");
  }

  /* ─────────── действия с заявкой ─────────── */

  function confirmRequest(id) {
    const record = refresh().find((item) => item.id === id);
    if (!record) return;
    AB.updateRequest(
      id,
      { status: "confirmed", prevStatus: null, proposal: null },
      "admin_confirmed",
      "Подтверждено администратором"
    );
    ensureFilterHasResults();
    render();
    toast("Запись подтверждена. Клиент увидит статус «Подтверждена».");
  }

  function markDone(id) {
    AB.updateRequest(
      id,
      { status: "done", proposal: null, prevStatus: null },
      "admin_done",
      "Приём состоялся"
    );
    ensureFilterHasResults();
    render();
    toast("Отмечено: приём состоялся.");
  }

  function unpropose(id) {
    const record = refresh().find((item) => item.id === id);
    if (!record || record.status !== "proposed") return;
    const previous = record.prevStatus && record.prevStatus !== "proposed" ? record.prevStatus : "new";
    AB.updateRequest(
      id,
      { status: previous, proposal: null, prevStatus: null },
      "admin_unproposed",
      "Предложение переноса снято"
    );
    ensureFilterHasResults();
    render();
    toast("Предложение снято. Действует прежнее время.");
  }

  function requestReschedule(id) {
    const record = refresh().find((item) => item.id === id);
    if (!record) return;
    AB.updateRequest(
      id,
      { status: "declined", reason: "reschedule", proposal: null, prevStatus: null },
      "admin_requested_reschedule",
      "Администратор попросил клиента выбрать новое время"
    );
    ensureFilterHasResults();
    render();
    toast("Клиент увидит просьбу выбрать новое время. Прежнее окно освобождено.");
  }

  function declineRequest(id) {
    AB.updateRequest(
      id,
      { status: "declined", reason: "declined", proposal: null, prevStatus: null },
      "admin_declined",
      "Заявка отклонена администратором"
    );
    ensureFilterHasResults();
    render();
    toast("Заявка отклонена.");
  }

  function cancelRequest(id) {
    AB.updateRequest(
      id,
      { status: "declined", reason: "admin_cancelled", proposal: null, prevStatus: null },
      "admin_cancelled",
      "Запись отменена администратором"
    );
    ensureFilterHasResults();
    render();
    toast("Запись отменена.");
  }

  /* ─────────── события ─────────── */

  $("chips").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    state.filter = button.dataset.filter;
    render();
  });

  $("branch-filter").addEventListener("change", (event) => {
    state.branch = event.target.value;
    render();
  });

  $("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderList();
  });

  $("list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-act]");
    if (!button) return;
    const id = button.dataset.id;
    const act = button.dataset.act;
    if (act === "confirm") confirmRequest(id);
    if (act === "move") openSheet(id);
    if (act === "done") markDone(id);
    if (act === "unpropose") unpropose(id);
    if (act === "reschedule") requestReschedule(id);
    if (act === "decline") declineRequest(id);
    if (act === "cancel") cancelRequest(id);
  });

  qsa(".tabs__b").forEach((button) => {
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      render();
    });
  });

  $("schedule-branch").addEventListener("change", (event) => {
    state.scheduleBranch = event.target.value;
    renderSchedule();
  });

  $("days").addEventListener("click", (event) => {
    const button = event.target.closest("[data-schedule-day]");
    if (!button) return;
    state.scheduleDay = button.dataset.scheduleDay;
    renderSchedule();
  });

  $("sheet").addEventListener("click", (event) => {
    const close = event.target.closest("[data-sheet-close]");
    if (close) closeSheet();
    if (event.target === $("sheet")) closeSheet();

    const dayButton = event.target.closest("[data-sheet-day]");
    if (dayButton) {
      state.sheet.day = Number(dayButton.dataset.sheetDay);
      state.sheet.time = "";
      renderSheet();
      return;
    }

    const slotButton = event.target.closest("[data-sheet-time]");
    if (slotButton) {
      state.sheet.time = slotButton.dataset.sheetTime;
      renderSheet();
    }
  });

  $("sheet-save").addEventListener("click", saveProposal);

  $("sheet").addEventListener("close", () => {
    state.sheet = null;
  });

  let clearArmed = false;
  let clearTimer = 0;

  $("clear-demo").addEventListener("click", () => {
    const button = $("clear-demo");
    if (!clearArmed) {
      clearArmed = true;
      button.textContent = "Нажмите ещё раз, чтобы очистить";
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        clearArmed = false;
        button.textContent = "Очистить тестовые заявки";
      }, 4500);
      return;
    }

    clearArmed = false;
    window.clearTimeout(clearTimer);
    button.textContent = "Очистить тестовые заявки";

    try {
      localStorage.removeItem(AB.STORE_KEY);
      localStorage.removeItem(AB.MINE_KEY);
    } catch (error) {
      /* ignore */
    }
    state.filter = "new";
    state.branch = "";
    $("branch-filter").value = "";
    render();
    toast("Тестовые заявки удалены.");
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== AB.STORE_KEY) return;
    render();
  });

  /* ─────────── старт ─────────── */

  $("branch-filter").innerHTML =
    '<option value="">Все филиалы</option>' +
    AB.BRANCHES.map((branch) => '<option value="' + branch.id + '">' + escapeHtml(branch.name) + "</option>").join("");

  $("schedule-branch").innerHTML = AB.BRANCHES.map(
    (branch) => '<option value="' + branch.id + '">' + escapeHtml(branch.name) + "</option>"
  ).join("");

  if (params.get("code") === ACCESS_CODE) setAuthed(true);

  if (isAuthed()) showApp();
  else showGate();
})();
