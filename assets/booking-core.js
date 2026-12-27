/* «Центральная ветеринарная клиника» — общие данные и механика онлайн-записи.
   Файл подключается и на сайте, и в кабинете администратора: так услуги,
   специализации, врачи, окна и статусы не расходятся между двумя частями.

   Важно: врачи, их специализации, дни приёма и занятость окон — ДЕМО-данные.
   Факты клиники (адрес, телефоны, часы, услуги) — из открытых источников,
   проверены 27.12.2026.
   Перед боевым запуском заменить демо-врачей и окна на подтверждённые. */
(function (global) {
  "use strict";

  const BRANCHES = [
    {
      id: "sovetskaya",
      name: "Советская, 77в",
      fullAddress: "Советская улица, 77в",
      addressLabel: "Советская улица, 77в",
      addressExtra: "Железнодорожный район · цокольный этаж · вход со двора",
      postcode: "630132",
      latitude: 55.038811,
      longitude: 82.91236,
      hours: "Пн–пт 09:00–21:00 · сб–вс 09:00–20:00",
      hoursShort: "09:00–21:00",
      /* Демо-окна: будни до 21:00, выходные до 20:00 — по табличке у двери и Zoon. */
      onlineHours: { open: 9, closeWeekday: 21, closeWeekend: 20 },
      phone: "+7 (913) 002-03-43",
      phoneHref: "tel:+79130020343",
      phoneCity: "+7 (383) 286-03-43",
      phoneCityHref: "tel:+73832860343",
      email: "cvkvet@mail.ru",
      twogis: "https://2gis.ru/novosibirsk/firm/70000001036775839",
      map: "assets/img/karta-osm.webp",
      mapAlt: "Карта: Новосибирск, Советская улица, 77в",
      equipment: ["ultrasound", "xray"],
      services: [
        "Приём врача",
        "УЗИ",
        "Рентген",
        "Анализы",
        "Вакцинация",
        "Чипирование",
        "Хирургия",
        "Стоматология",
        "Уход за животными"
      ],
      note: "Заявку можно оставить в любое время, даже когда клиника уже закрыта. Приём ведётся в часы работы. Экстренного круглосуточного приёма нет: если питомцу плохо, позвоните.",
      summary: "Советская, 77в: приём, диагностика, профилактика и лечение. Вход со двора, цокольный этаж."
    }
  ];

  /* Полный список направлений из задачи. Активность вычисляется по врачам:
     если для направления нет врача в выбранном филиале (или он не ведёт
     выбранную услугу), кнопка гаснет и не даёт выбрать. */
  const SPECIALTIES = [
    { id: "surgeon", label: "Хирург" },
    { id: "orthopedist", label: "Хирург-ортопед" },
    { id: "dermatologist", label: "Дерматолог" },
    { id: "therapist", label: "Терапевт" },
    { id: "visual", label: "Визуальная диагностика", equipment: "ultrasound" },
    { id: "ultrasound", label: "УЗИ", equipment: "ultrasound" },
    { id: "xray", label: "Рентген", equipment: "xray" },
    { id: "ophthalmologist", label: "Офтальмолог" },
    { id: "dentist", label: "Стоматолог" },
    { id: "cardiologist", label: "Кардиолог" },
    { id: "oncologist", label: "Онколог" },
    { id: "ratologist", label: "Ратолог (родентолог)", profile: true },
    { id: "ornithologist", label: "Орнитолог", profile: true },
    { id: "herpetologist", label: "Герпетолог", profile: true },
    { id: "exotic", label: "Специалист по экзотическим животным", profile: true }
  ];

  /* Профильные направления для питомцев, отличных от кошки и собаки.
     Профиль определяется по введённому виду; если вид не распознан,
     владелец выбирает направление сам, а затем конкретного врача. */
  const SPECIALIST_PROFILES = [
    {
      id: "ratologist",
      label: "Ратолог (родентолог)",
      shortLabel: "Ратолог",
      scope: "Грызуны и зайцеобразные: крысы, хомяки, морские свинки, шиншиллы, кролики, дегу."
    },
    {
      id: "ornithologist",
      label: "Орнитолог",
      shortLabel: "Орнитолог",
      scope: "Птицы: попугаи, канарейки, дикие птицы."
    },
    {
      id: "herpetologist",
      label: "Герпетолог",
      shortLabel: "Герпетолог",
      scope: "Рептилии и амфибии: черепахи, ящерицы, змеи, лягушки."
    },
    {
      id: "exotic",
      label: "Специалист по экзотическим животным",
      shortLabel: "Экзотические животные",
      scope: "Хорьки, ежи, еноты, сахарные поссумы."
    }
  ];

  /* Дни — по Date.getDay(): 0 вс, 1 пн … 6 сб.
     Врачи, их дни и распределение по филиалам — демо-расписание. */
  /* Врачи, их специализации, дни приёма и распределение — ДЕМО-профили.
     Это не данные клиники: публично подтверждён только состав услуг.
     Перед боевым запуском заменить на реальных врачей и их график. */
  const DOCTORS = [
    {
      id: "morozova",
      name: "Анна Морозова",
      role: "врач-терапевт, УЗИ-диагност",
      specialties: ["therapist", "ultrasound", "visual", "xray"],
      branches: { sovetskaya: [1, 2, 3, 4, 5, 6] },
      demo: true,
      note: "Демо-профиль: терапия, УЗИ, визуальная диагностика и рентген"
    },
    {
      id: "vetrov",
      name: "Алексей Ветров",
      role: "ветеринарный хирург",
      specialties: ["surgeon"],
      branches: { sovetskaya: [1, 3, 5, 6] },
      demo: true,
      note: "Демо-профиль: хирургия"
    },
    {
      id: "sokolova",
      name: "Мария Соколова",
      role: "ветеринарный стоматолог",
      specialties: ["dentist"],
      branches: { sovetskaya: [2, 4, 6] },
      demo: true,
      note: "Демо-профиль: стоматология"
    },
    {
      id: "lebedeva",
      name: "Ольга Лебедева",
      role: "врач-терапевт",
      specialties: ["therapist"],
      branches: { sovetskaya: [1, 2, 3, 4, 5] },
      demo: true,
      note: "Демо-профиль: терапия и профилактика"
    },
    {
      id: "voronina",
      name: "Мария Воронина",
      role: "ветеринарный врач-ратолог (родентолог)",
      specialties: ["ratologist"],
      profile: "ratologist",
      branches: { sovetskaya: [2, 4, 6] },
      demo: true,
      note: "Демо-профиль: грызуны и зайцеобразные"
    },
    {
      id: "kovalev",
      name: "Даниил Ковалёв",
      role: "ветеринарный врач-орнитолог",
      specialties: ["ornithologist"],
      profile: "ornithologist",
      branches: { sovetskaya: [1, 3, 5] },
      demo: true,
      note: "Демо-профиль: птицы"
    },
    {
      id: "savelyeva",
      name: "Елена Савельева",
      role: "ветеринарный врач-герпетолог",
      specialties: ["herpetologist"],
      profile: "herpetologist",
      branches: { sovetskaya: [2, 4, 5, 6] },
      demo: true,
      note: "Демо-профиль: рептилии и амфибии"
    },
    {
      id: "cherkasov",
      name: "Роман Черкасов",
      role: "врач — специалист по экзотическим животным",
      specialties: ["exotic"],
      profile: "exotic",
      branches: { sovetskaya: [1, 2, 3, 4, 5, 6] },
      demo: true,
      note: "Демо-профиль: хорьки, ежи, еноты, сахарные поссумы"
    }
  ];

  /* Цены — из карточек 2ГИС. Где цены нет, честно пишем «по запросу». */
  /* Услуги — из карточек и сайта клиники, цены не публикуются: «по запросу».
     online: false — услуга не показывается в мастере и остаётся телефонным сценарием. */
  const SERVICES = [
    {
      id: "primary",
      name: "Приём врача",
      price: "по запросу",
      specialties: ["therapist", "surgeon", "dentist", "ratologist", "ornithologist", "herpetologist", "exotic"],
      note: "Осмотр, разговор о самочувствии, план обследования и лечения"
    },
    {
      id: "ultrasound",
      name: "УЗИ",
      price: "по запросу",
      specialties: ["ultrasound", "visual"],
      note: "Ультразвуковое исследование по назначению врача"
    },
    {
      id: "xray",
      name: "Рентген",
      price: "по запросу",
      specialties: ["xray"],
      note: "Рентгеновское исследование по назначению врача"
    },
    {
      id: "lab",
      name: "Анализы",
      price: "по запросу",
      specialties: ["therapist"],
      note: "Лабораторная диагностика по назначению врача"
    },
    {
      id: "vaccination",
      name: "Вакцинация",
      price: "по запросу",
      specialties: ["therapist"],
      note: "Прививки кошкам и собакам; график и препарат обсудите с врачом"
    },
    {
      id: "surgery",
      name: "Хирургия",
      price: "по запросу",
      specialties: ["surgeon"],
      note: "Плановые операции; объём и подготовку определяет врач после осмотра"
    },
    {
      id: "dentistry",
      name: "Стоматология",
      price: "по запросу",
      specialties: ["dentist"],
      note: "Осмотр зубов и санация ротовой полости; план лечения — после осмотра"
    },
    {
      id: "chip",
      name: "Чипирование",
      price: "по запросу",
      specialties: ["therapist"],
      note: "Установка микрочипа; условия регистрации уточните при записи"
    },
    {
      id: "care",
      name: "Уход за животными",
      price: "по запросу",
      specialties: ["therapist"],
      note: "Гигиенические процедуры; перечень и стоимость уточняйте по телефону",
      online: false
    }
  ];

  const STORE_KEY = "cvk_requests_v1";
  const MINE_KEY = "cvk_my_bookings_v1";
  const PROFILE_KEY = "cvk_profile_v1";

  const ACTIVE_STATUSES = ["new", "confirmed", "proposed", "moved"];

  const STATUS_LABELS = {
    new: "Ждёт подтверждения",
    confirmed: "Подтверждена",
    proposed: "Нужно ваше решение",
    moved: "Перенесена",
    done: "Приём состоялся",
    declined: "Отклонена"
  };

  const WEEKDAYS = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
  const WEEKDAYS_LONG = [
    "воскресенье",
    "понедельник",
    "вторник",
    "среда",
    "четверг",
    "пятница",
    "суббота"
  ];
  const MONTHS = [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря"
  ];
  const MONTHS_SHORT = [
    "янв",
    "фев",
    "мар",
    "апр",
    "мая",
    "июн",
    "июл",
    "авг",
    "сен",
    "окт",
    "ноя",
    "дек"
  ];

  const pad2 = (n) => String(n).padStart(2, "0");

  function localISO(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function parseISO(value) {
    const parts = String(value).split("-").map(Number);
    return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  }

  function startOfToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(date, n) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  }

  function dayDate(offset) {
    return addDays(startOfToday(), offset);
  }

  function fmtDay(date) {
    return WEEKDAYS[date.getDay()] + ", " + date.getDate() + " " + MONTHS[date.getMonth()];
  }

  function fmtLong(date) {
    return WEEKDAYS_LONG[date.getDay()] + ", " + date.getDate() + " " + MONTHS[date.getMonth()];
  }

  function fmtShort(date) {
    return WEEKDAYS[date.getDay()] + " " + date.getDate() + " " + MONTHS_SHORT[date.getMonth()];
  }

  function fmtShortISO(value) {
    return fmtShort(parseISO(value));
  }

  function timeToMinutes(time) {
    const parts = String(time).split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  }

  function branchById(id) {
    return BRANCHES.find((branch) => branch.id === id) || null;
  }

  function doctorById(id) {
    return DOCTORS.find((doctor) => doctor.id === id) || null;
  }

  function serviceById(id) {
    return SERVICES.find((service) => service.id === id) || null;
  }

  function specialtyById(id) {
    return SPECIALTIES.find((specialty) => specialty.id === id) || null;
  }

  function profileById(id) {
    return SPECIALIST_PROFILES.find((profile) => profile.id === id) || null;
  }

  /* Вид питомца → профильное направление. Проверяем самые частые названия
     и формы слов; если название редкое или не распознано — вернём null,
     чтобы интерфейс попросил владельца выбрать направление вручную. */
  function profileForSpecies(value) {
    const text = String(value || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^a-zа-я]+/g, " ")
      .trim();
    if (!text) return null;

    if (/(попуга|канаре|корелл|волнист|птиц|голуб|вороб|сорок|ворон|сов[аыуе]|филин|сыч|амадин|неразлуч|жако|павлин|фазан|гус[ьияей]|утк|куриц|петух|индюк|перепел|зяблик|щегол|чиж|грач|галк)/.test(text)) {
      return profileById("ornithologist");
    }
    if (/(черепах|ящер|зме[йя]|питон|удав|полоз|геккон|агам|варан|игуан|хамелеон|лягуш|жаб[аыуе]|тритон|аксолотл|саламандр|амфиби|рептил|крокодил|кайман)/.test(text)) {
      return profileById("herpetologist");
    }
    if (/(крыс|хомя|свинк|шиншил|кролик|крольч|дегу|нутри|сурок|сурк|бурундук|песчанк|мыш[иьв]|мышон|морск.*свин)/.test(text)) {
      return profileById("ratologist");
    }
    if (/(хор[е]?к|хорь|хорьк|еж(?!евик)|ежик|енот|поссум|скунс|сурикат|белк|летуч|мышовк|сон[яе]|норк|ласк|выдр|лисиц|лис[аыуе]|фенек|дикобраз|капибар|мини.*пиг|декоративн.*порос)/.test(text)) {
      return profileById("exotic");
    }
    return null;
  }

  function doctorName(doctor) {
    return doctor ? doctor.name : "";
  }

  function doctorTitle(doctor) {
    if (!doctor) return "";
    return doctor.name + " · " + doctor.role;
  }

  function doctorInitials(doctor) {
    if (!doctor) return "";
    return doctor.name
      .split(" ")
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("");
  }

  function doctorWorksAt(doctor, branchId) {
    return Boolean(doctor && doctor.branches && doctor.branches[branchId]);
  }

  function doctorWorksOn(doctor, branchId, date) {
    if (!doctorWorksAt(doctor, branchId)) return false;
    return doctor.branches[branchId].indexOf(date.getDay()) !== -1;
  }

  function serviceSupportsDoctor(service, doctor) {
    if (!service || !doctor) return false;
    return service.specialties.some((id) => doctor.specialties.indexOf(id) !== -1);
  }

  function doctorsFor(branchId, serviceId) {
    const service = serviceById(serviceId);
    if (!service) return [];
    return DOCTORS.filter(
      (doctor) => doctorWorksAt(doctor, branchId) && serviceSupportsDoctor(service, doctor)
    );
  }

  function specialtiesFor(branchId, serviceId) {
    const service = serviceById(serviceId);
    if (!service) return [];
    const active = new Set();
    doctorsFor(branchId, serviceId).forEach((doctor) => {
      doctor.specialties.forEach((id) => {
        if (service.specialties.indexOf(id) !== -1) active.add(id);
      });
    });
    return SPECIALTIES.filter((specialty) => active.has(specialty.id));
  }

  function serviceAvailable(branchId, serviceId) {
    return doctorsFor(branchId, serviceId).length > 0;
  }

  /* Направление доступно, только если в филиале есть врач этой
     специализации и нужное оборудование (если оно отмечено). */
  function specialtyAvailable(branchId, specialtyId) {
    const branch = branchById(branchId);
    const specialty = specialtyById(specialtyId);
    if (!branch || !specialty) return false;
    if (specialty.equipment && (branch.equipment || []).indexOf(specialty.equipment) === -1) {
      return false;
    }
    return DOCTORS.some(
      (doctor) =>
        doctorWorksAt(doctor, branchId) && doctor.specialties.indexOf(specialtyId) !== -1
    );
  }

  function baseSlots() {
    const slots = [];
    for (let minutes = 9 * 60; minutes <= 20 * 60 + 30; minutes += 30) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      slots.push(pad2(hours) + ":" + pad2(mins));
    }
    return slots;
  }

  const BASE_SLOTS = baseSlots();

  /* Стабильная «чужая» занятость: демонстрация расписания.
     Реальная занятость — заявки из хранилища. */
  function demoBusy(doctorId, branchId, dateISO, time) {
    const text = doctorId + "|" + branchId + "|" + dateISO + "|" + time;
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) % 1009;
    }
    return hash % 100 < 24;
  }

  function slotPassed(date, time) {
    const [hours, minutes] = String(time).split(":").map(Number);
    const slot = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      hours || 0,
      minutes || 0
    );
    return slot.getTime() < Date.now() + 60 * 60 * 1000;
  }

  function readRequests() {
    try {
      const raw = global.localStorage.getItem(STORE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function writeRequests(list) {
    try {
      global.localStorage.setItem(STORE_KEY, JSON.stringify(list));
      return true;
    } catch (error) {
      return false;
    }
  }

  function activeHolds(record) {
    return ACTIVE_STATUSES.indexOf(record.status) !== -1;
  }

  /* Заявка держит своё окно, а в статусе proposed — ещё и предложенное,
     чтобы его нельзя было занять до ответа клиента. */
  function heldSlots(record) {
    const slots = [];
    if (!activeHolds(record)) return slots;
    if (record.dateISO && record.time) {
      slots.push({ doctorId: record.doctorId, dateISO: record.dateISO, time: record.time });
    }
    if (record.status === "proposed" && record.proposal) {
      slots.push({
        doctorId: record.doctorId,
        dateISO: record.proposal.dateISO,
        time: record.proposal.time
      });
    }
    return slots;
  }

  function slotHeldBy(doctorId, dateISO, time, exceptId) {
    return readRequests().find(
      (record) =>
        record.id !== exceptId &&
        heldSlots(record).some(
          (slot) => slot.doctorId === doctorId && slot.dateISO === dateISO && slot.time === time
        )
    );
  }

  function onlineCloseHour(branch, date) {
    if (!branch || !branch.onlineHours) return 21;
    const day = date.getDay();
    return day === 0 || day === 6 ? branch.onlineHours.closeWeekend : branch.onlineHours.closeWeekday;
  }

  function freeSlots(branchId, doctorId, date, exceptId) {
    const dateISO = localISO(date);
    const requests = readRequests();
    const branch = branchById(branchId);
    const closeHour = onlineCloseHour(branch, date);
    return BASE_SLOTS.filter(
      (time) =>
        timeToMinutes(time) + 30 <= closeHour * 60 &&
        !slotPassed(date, time) &&
        !demoBusy(doctorId, branchId, dateISO, time) &&
        !requests.some(
          (record) =>
            record.id !== exceptId &&
            heldSlots(record).some(
              (slot) =>
                slot.doctorId === doctorId &&
                slot.dateISO === dateISO &&
                slot.time === time
            )
        )
    );
  }

  function myIds() {
    try {
      const raw = global.localStorage.getItem(MINE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function rememberMine(id) {
    try {
      const ids = myIds();
      if (ids.indexOf(id) === -1) ids.unshift(id);
      global.localStorage.setItem(MINE_KEY, JSON.stringify(ids.slice(0, 50)));
    } catch (error) {
      /* приватный режим — не сохраняем */
    }
  }

  function forgetMine(id) {
    try {
      global.localStorage.setItem(
        MINE_KEY,
        JSON.stringify(myIds().filter((value) => value !== id))
      );
    } catch (error) {
      /* ignore */
    }
  }

  function myRecords() {
    const ids = myIds();
    return readRequests().filter((record) => ids.indexOf(record.id) !== -1);
  }

  function makeId() {
    const now = new Date();
    const stamp =
      String(now.getFullYear()).slice(-2) +
      pad2(now.getMonth() + 1) +
      pad2(now.getDate());
    let tail = "";
    for (let i = 0; i < 4; i += 1) tail += Math.floor(Math.random() * 10);
    return "AN-" + stamp + "-" + tail;
  }

  function makeHistory(action, note) {
    return { at: Date.now(), action: action, note: note || "" };
  }

  function addRequest(record) {
    const list = readRequests();
    list.unshift(record);
    const ok = writeRequests(list.slice(0, 300));
    if (ok) rememberMine(record.id);
    return ok;
  }

  function updateRequest(id, patch, action, note) {
    const list = readRequests();
    const record = list.find((item) => item.id === id);
    if (!record) return null;
    Object.assign(record, patch);
    record.updatedAt = Date.now();
    if (action || note) {
      record.history = Array.isArray(record.history) ? record.history : [];
      record.history.push(makeHistory(action || "update", note || ""));
    }
    writeRequests(list);
    return record;
  }

  function removeRequest(id) {
    writeRequests(readRequests().filter((record) => record.id !== id));
    forgetMine(id);
  }

  function statusLabel(record) {
    if (record && record.status === "declined" && record.reason === "reschedule") {
      return "Нужно выбрать новое время";
    }
    if (record && record.status === "declined" && record.reason === "client_cancelled") {
      return "Отменена клиентом";
    }
    if (record && record.status === "declined" && record.reason === "admin_cancelled") {
      return "Отменена администратором";
    }
    return (record && STATUS_LABELS[record.status]) || STATUS_LABELS.new;
  }

  function loadProfile() {
    try {
      return JSON.parse(global.localStorage.getItem(PROFILE_KEY) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function saveProfile(profile) {
    try {
      global.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile || {}));
    } catch (error) {
      /* ignore */
    }
  }

  global.CVKBooking = {
    BRANCHES: BRANCHES,
    SPECIALTIES: SPECIALTIES,
    SPECIALIST_PROFILES: SPECIALIST_PROFILES,
    DOCTORS: DOCTORS,
    SERVICES: SERVICES,
    STORE_KEY: STORE_KEY,
    MINE_KEY: MINE_KEY,
    PROFILE_KEY: PROFILE_KEY,
    STATUS_LABELS: STATUS_LABELS,
    WEEKDAYS: WEEKDAYS,
    WEEKDAYS_LONG: WEEKDAYS_LONG,
    MONTHS: MONTHS,
    MONTHS_SHORT: MONTHS_SHORT,
    BASE_SLOTS: BASE_SLOTS,
    pad2: pad2,
    localISO: localISO,
    parseISO: parseISO,
    startOfToday: startOfToday,
    addDays: addDays,
    dayDate: dayDate,
    fmtDay: fmtDay,
    fmtLong: fmtLong,
    fmtShort: fmtShort,
    fmtShortISO: fmtShortISO,
    timeToMinutes: timeToMinutes,
    branchById: branchById,
    doctorById: doctorById,
    serviceById: serviceById,
    specialtyById: specialtyById,
    profileById: profileById,
    profileForSpecies: profileForSpecies,
    doctorName: doctorName,
    doctorTitle: doctorTitle,
    doctorInitials: doctorInitials,
    doctorWorksAt: doctorWorksAt,
    doctorWorksOn: doctorWorksOn,
    serviceSupportsDoctor: serviceSupportsDoctor,
    doctorsFor: doctorsFor,
    specialtiesFor: specialtiesFor,
    serviceAvailable: serviceAvailable,
    specialtyAvailable: specialtyAvailable,
    demoBusy: demoBusy,
    slotPassed: slotPassed,
    readRequests: readRequests,
    writeRequests: writeRequests,
    activeHolds: activeHolds,
    heldSlots: heldSlots,
    slotHeldBy: slotHeldBy,
    freeSlots: freeSlots,
    myIds: myIds,
    rememberMine: rememberMine,
    forgetMine: forgetMine,
    myRecords: myRecords,
    makeId: makeId,
    makeHistory: makeHistory,
    addRequest: addRequest,
    updateRequest: updateRequest,
    removeRequest: removeRequest,
    statusLabel: statusLabel,
    loadProfile: loadProfile,
    saveProfile: saveProfile
  };
})(window);
