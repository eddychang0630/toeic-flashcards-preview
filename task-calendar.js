const taskCalendar = (() => {
  const storageKey = 'eddy-toeic-task-calendar-v1';
  const monthFormat = new Intl.DateTimeFormat('zh-TW', {timeZone: 'UTC', year: 'numeric', month: 'long'});
  const dayFormat = new Intl.DateTimeFormat('zh-TW', {timeZone: 'UTC', dateStyle: 'full'});
  const resultLabels = {complete: '已完成', missed: '未完成', future: '未來日期', untracked: '尚未開始記錄'};
  const completed = new Set();
  let today;
  let trackingStart;
  let visibleMonth;

  const element = name => document.getElementById('calendar-' + name);
  const dateKey = date => date.toISOString().slice(0, 10);

  function validDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && dateKey(parsed) === date;
  }

  function rememberTrackingStart(date) {
    if (!trackingStart || date < trackingStart) trackingStart = date;
  }

  function rememberCompletion(date) {
    completed.add(date);
    rememberTrackingStart(date);
  }

  function mergeStored() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (validDate(stored?.trackingStart)) rememberTrackingStart(stored.trackingStart);
      if (Array.isArray(stored?.completed)) {
        for (const date of stored.completed) {
          if (validDate(date)) rememberCompletion(date);
        }
      }
    } catch {
      // Keep the calendar working in this session if storage is restricted or damaged.
    }
  }

  function persist() {
    mergeStored();
    try {
      localStorage.setItem(storageKey, JSON.stringify({trackingStart, completed: [...completed].sort()}));
    } catch {
      // Completed days remain available in memory.
    }
  }

  function isComplete(date) {
    return completed.has(date);
  }

  function resultFor(date) {
    if (date > today) return 'future';
    if (isComplete(date)) return 'complete';
    return date < trackingStart ? 'untracked' : 'missed';
  }

  function dayCell(day) {
    const date = dateKey(day);
    const result = resultFor(date);
    const cell = document.createElement('li');
    cell.className = 'calendar-day';
    cell.dataset.day = date;
    cell.dataset.result = result;
    if (date === today) cell.setAttribute('aria-current', 'date');

    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = dayFormat.format(day) + '，' + resultLabels[result];
    const number = document.createElement('span');
    number.className = 'calendar-day-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = day.getUTCDate();
    cell.append(label, number);

    if (result === 'complete' || result === 'missed') {
      const mark = document.createElement('span');
      mark.className = 'calendar-day-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = result === 'complete' ? '✓' : '×';
      cell.append(mark);
    }
    return cell;
  }

  function firstDayOfVisibleMonth() {
    return new Date(visibleMonth + '-01T00:00:00Z');
  }

  function render() {
    if (!visibleMonth) return;
    const day = firstDayOfVisibleMonth();
    element('month').textContent = monthFormat.format(day);
    const cells = [];
    for (let index = 0; index < day.getUTCDay(); index++) {
      const blank = document.createElement('li');
      blank.setAttribute('aria-hidden', 'true');
      cells.push(blank);
    }
    while (dateKey(day).startsWith(visibleMonth)) {
      cells.push(dayCell(day));
      day.setUTCDate(day.getUTCDate() + 1);
    }
    element('days').replaceChildren(...cells);

    const summary = element('today');
    if (summary) summary.textContent = isComplete(today) ? '今天的任務已完成' : '今天的任務尚未完成';
  }

  function moveMonth(offset) {
    const month = firstDayOfVisibleMonth();
    month.setUTCMonth(month.getUTCMonth() + offset);
    visibleMonth = dateKey(month).slice(0, 7);
    render();
  }

  function initialize(currentDay, savedQuiz) {
    if (today || !validDate(currentDay)) return;
    today = currentDay;
    visibleMonth = today.slice(0, 7);
    rememberTrackingStart(today);
    if (validDate(savedQuiz?.date) && savedQuiz.date <= today &&
        Array.isArray(savedQuiz.words) && savedQuiz.words.length === 10 &&
        savedQuiz.words.every(word => typeof word === 'string' && word.trim()) && new Set(savedQuiz.words).size === 10 &&
        Array.isArray(savedQuiz.answers) && savedQuiz.answers.length === 10 &&
        savedQuiz.answers.every(answer => typeof answer === 'boolean')) {
      rememberCompletion(savedQuiz.date);
    }
    persist();
    element('prev').addEventListener('click', () => moveMonth(-1));
    element('next').addEventListener('click', () => moveMonth(1));
    window.addEventListener('storage', event => {
      if (event.key !== storageKey) return;
      mergeStored();
      render();
      window.dispatchEvent(new Event('toeic-calendar-change'));
    });
    render();
  }

  function setToday(date) {
    if (!today || date === today || !validDate(date)) return;
    if (visibleMonth === today.slice(0, 7)) visibleMonth = date.slice(0, 7);
    today = date;
    if (today < trackingStart) {
      rememberTrackingStart(today);
      persist();
    }
    render();
  }

  function markComplete(date) {
    if (!today || !validDate(date) || date > today || isComplete(date)) return;
    rememberCompletion(date);
    persist();
    render();
  }

  return {initialize, setToday, markComplete, isComplete, render};
})();
