const DAILY_SIZE = 10;
const STORAGE_KEY = 'eddy-toeic-trial-v1';
const WORD_PROGRESS_PREFIX = 'eddy-toeic-word-progress-v1:';
const STATUS_LABELS = {known: '已學會', review: '需複習'};
const quizTime = new Intl.DateTimeFormat('zh-TW', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const get = id => document.getElementById(id);
const tabs = document.querySelectorAll('[data-page]');
const cardsByWord = new Map(CARDS.map(card => [card[0], card]));
const sortedCards = [...CARDS].sort((left, right) => left[0].localeCompare(right[0], 'en'));
const wordProgress = new Map();

let dailyDate;
let deck = [];
let answers = [];
let revealed = false;
let activePage = 'daily';
let activeAudio = null;
let libraryFilter = 'all';

function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-');
}

function dateWithWeekday(key) {
  const [year, month, day] = key.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return key.replaceAll('-', '/') + '(' + WEEKDAYS[weekday] + ')';
}

function selectDailyCards(date) {
  let seed = Number(date.replaceAll('-', ''));
  const cards = [...CARDS];
  for (let end = cards.length - 1; end > 0; end--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const target = Math.floor((seed / 4294967296) * (end + 1));
    [cards[target], cards[end]] = [cards[end], cards[target]];
  }
  return cards.slice(0, DAILY_SIZE);
}

function readStoredQuiz() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function readProgress() {
  const saved = readStoredQuiz();
  if (saved?.date === dailyDate && Array.isArray(saved.words) && Array.isArray(saved.answers)) {
    const sameDeck = deck.every((card, index) => card[0] === saved.words[index]);
    if (sameDeck && saved.answers.length <= deck.length && saved.answers.every(answer => typeof answer === 'boolean')) {
      return saved.answers;
    }
  }
  return [];
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      date: dailyDate, words: deck.map(card => card[0]), answers
    }));
  } catch {
    // Storage availability does not affect answering the cards.
  }
}

function parseWordProgress(value) {
  try {
    const result = JSON.parse(value);
    return Object.hasOwn(STATUS_LABELS, result?.status) ? result : null;
  } catch {
    return null;
  }
}

function restoreWordProgress() {
  try {
    for (const word of cardsByWord.keys()) {
      const result = parseWordProgress(localStorage.getItem(WORD_PROGRESS_PREFIX + word));
      if (result) wordProgress.set(word, result);
    }
  } catch {
    // Progress can still be marked during this session.
  }
  const saved = readStoredQuiz();
  if (!Array.isArray(saved?.words) || !Array.isArray(saved.answers) || !/^\d{4}-\d{2}-\d{2}$/.test(saved.date)) return;
  saved.answers.forEach((remembered, index) => {
    const word = saved.words[index];
    const existing = wordProgress.get(word);
    if (typeof remembered !== 'boolean' || !cardsByWord.has(word) || existing?.lastQuizDay) return;
    markWord(word, existing?.status ?? (remembered ? 'known' : 'review'), {lastQuizDay: saved.date});
  });
}

function renderWordProgress(row, word) {
  const result = wordProgress.get(word);
  for (const button of row.querySelectorAll('[data-word-status]')) {
    button.setAttribute('aria-pressed', String(result?.status === button.dataset.wordStatus));
  }
  const lastQuiz = row.querySelector('[data-last-quiz-word]');
  const moment = result?.lastQuizAt ? new Date(result.lastQuizAt) : null;
  const displayTime = moment && !Number.isNaN(moment.getTime());
  lastQuiz.hidden = !result?.lastQuizDay;
  if (lastQuiz.hidden) {
    lastQuiz.removeAttribute('datetime');
    lastQuiz.textContent = '';
  } else {
    lastQuiz.dateTime = displayTime ? result.lastQuizAt : result.lastQuizDay;
    const dateLabel = dateWithWeekday(displayTime ? dayKey(moment) : result.lastQuizDay);
    lastQuiz.textContent = '上次抽考 ' + dateLabel + (displayTime ? ' ' + quizTime.format(moment) : '');
  }
}

function updateWordRow(word) {
  const entry = get('word-list').querySelector('[data-word="' + CSS.escape(word) + '"]');
  const row = entry?.closest('li');
  if (libraryFilter === 'review' && Boolean(row) !== (wordProgress.get(word)?.status === 'review')) {
    const hadFocus = row?.contains(document.activeElement);
    renderLibrary();
    if (hadFocus) get('library-filter-review').focus({preventScroll: true});
  } else if (row) {
    renderWordProgress(row, word);
  }
}

function markWord(word, status, quiz = {}) {
  const result = {...wordProgress.get(word), ...quiz, status};
  wordProgress.set(word, result);
  try {
    localStorage.setItem(WORD_PROGRESS_PREFIX + word, JSON.stringify(result));
  } catch {
    // The marker still works during this session.
  }
  updateWordRow(word);
}

function syncDay() {
  const date = new Date();
  const key = dayKey(date);
  if (key === dailyDate) return false;
  dailyDate = key;
  deck = selectDailyCards(key);
  answers = readProgress();
  const dateLabel = dateWithWeekday(key);
  get('today-label').textContent = dateLabel;
  get('calendar-date-label').textContent = dateLabel;
  taskCalendar.setToday(key);
  return true;
}

function updateQuizReminder() {
  const reminder = get('today-reminder');
  reminder.hidden = taskCalendar.isComplete(dailyDate);
  get('reminder-action').hidden = activePage === 'daily';
  const text = answers.length
    ? '今天還有 ' + (deck.length - answers.length) + ' 題待完成'
    : '今天還沒完成每日抽考';
  const message = get('reminder-message');
  if (!reminder.hidden && message.textContent !== text) message.textContent = text;
}

function makeCard(card) {
  const [word, ipa, pos, meaning, example, translation, synonym,
    synonymZh, antonym, antonymZh, , forms, wordAudio, exampleAudio, , definition] = card;
  const content = get('card-content').content.cloneNode(true);
  const fields = {
    word, ipa, pos, meaning, definition, example, translation, synonym, antonym,
    'synonym-zh': synonymZh, 'antonym-zh': antonymZh, 'pos-tip': POS_TIPS.get(word)
  };
  for (const [field, value] of Object.entries(fields)) {
    const element = content.querySelector('[data-field="' + field + '"]');
    element.textContent = value;
    if (field.endsWith('-zh') && value === '—') element.hidden = true;
  }
  const picture = CARD_PICTURES.get(word);
  if (picture) {
    const image = document.createElement('img');
    image.className = 'memory-picture';
    image.classList.toggle('picture-icon', picture.kind === 'icon');
    image.src = picture.src;
    image.alt = picture.alt;
    image.decoding = 'async';
    if (picture.position) image.style.objectPosition = picture.position;
    content.querySelector('.definition-block').after(image);
  }
  renderWordForms(content.querySelector('[data-field="forms"]'), word, forms);
  content.querySelector('[data-audio="word"]').dataset.path = wordAudio;
  content.querySelector('[data-audio="example"]').dataset.path = exampleAudio;
  return content;
}

function renderWordForms(list, word, compact) {
  const forms = Object.hasOwn(WORD_FORM_EXAMPLES, word) ? WORD_FORM_EXAMPLES[word] : [];
  if (!forms.length) {
    for (const label of (compact || '—').split(' | ')) {
      const item = document.createElement('li');
      item.textContent = label;
      list.append(item);
    }
    return;
  }
  for (const {form, pos, meaning, example, translation, audio} of forms) {
    const row = get('word-form-content').content.cloneNode(true);
    row.querySelector('.word-form-word').textContent = form;
    row.querySelector('.word-form-pos').textContent = pos;
    row.querySelector('.word-form-meaning').textContent = meaning;
    row.querySelector('.word-form-en').textContent = example;
    row.querySelector('.word-form-zh').textContent = translation;
    const play = row.querySelector('[data-audio=form]');
    play.dataset.path = audio;
    play.setAttribute('aria-label', '播放 ' + form + ' 和英文例句');
    list.append(row);
  }
}

function renderPosGuide() {
  const sections = get('pos-rule-groups');
  for (const {name, pos, position, endings} of POS_GUIDE) {
    const rule = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = name + ' ' + pos;
    const sentence = document.createElement('p');
    sentence.textContent = position;
    const examples = document.createElement('dl');
    for (const [suffix, words] of endings) {
      const term = document.createElement('dt');
      term.lang = 'en';
      term.textContent = suffix;
      const definition = document.createElement('dd');
      definition.lang = 'en';
      definition.textContent = words;
      examples.append(term, definition);
    }
    rule.append(summary, sentence, examples);
    sections.append(rule);
  }
  for (const text of POS_EXCEPTIONS) {
    const item = document.createElement('li');
    item.textContent = text;
    get('pos-exceptions').append(item);
  }
}

function showDailyCard(moveFocus = false) {
  stopAudio();
  updateQuizReminder();
  if (moveFocus) window.scrollTo(0, 0);
  revealed = false;
  get('judgment').hidden = true;
  const complete = answers.length === deck.length;
  get('completion').hidden = !complete;
  get('daily-card').replaceChildren();
  get('progress-bar').max = deck.length;
  get('progress-bar').value = answers.length;
  get('progress-text').textContent = complete
    ? '完成 ' + deck.length + ' / ' + deck.length
    : '第 ' + (answers.length + 1) + ' / ' + deck.length + ' 題';
  if (complete) {
    showResults(moveFocus);
    return;
  }

  const card = deck[answers.length];
  const wrapper = document.createElement('div');
  wrapper.className = 'flip-wrapper';
  const inner = document.createElement('div');
  inner.className = 'flip-inner';
  const front = document.createElement('button');
  front.type = 'button';
  front.className = 'flip-front';
  front.setAttribute('aria-label', card[0] + '，翻看答案');
  const word = document.createElement('span');
  word.className = 'front-word';
  word.lang = 'en';
  word.textContent = card[0];
  const hint = document.createElement('span');
  hint.className = 'flip-hint';
  hint.textContent = '點卡片翻看答案';
  front.append(word, hint);

  const back = document.createElement('div');
  back.className = 'flip-back';
  back.inert = true;
  back.setAttribute('aria-hidden', 'true');
  back.append(makeCard(card));
  front.addEventListener('click', () => {
    if (revealed) return;
    revealed = true;
    inner.classList.add('flipped');
    front.inert = true;
    front.setAttribute('aria-hidden', 'true');
    back.inert = false;
    back.removeAttribute('aria-hidden');
    get('judgment').hidden = false;
    back.querySelector('h3').focus({preventScroll: true});
  });
  inner.append(front, back);
  wrapper.append(inner);
  get('daily-card').append(wrapper);
  if (moveFocus) front.focus({preventScroll: true});
}

function showResults(moveFocus) {
  const remembered = answers.filter(Boolean).length;
  get('remembered-score').textContent = remembered;
  get('review-score').textContent = answers.length - remembered;
  const list = get('review-words');
  list.replaceChildren();
  answers.forEach((answer, index) => {
    if (answer) return;
    const item = document.createElement('li');
    item.lang = 'en';
    item.textContent = deck[index][0];
    list.append(item);
  });
  get('review-summary').hidden = list.children.length === 0;
  if (moveFocus) get('completion-title').focus({preventScroll: true});
}

function answer(remembered) {
  if (syncDay()) {
    showDailyCard();
    return;
  }
  if (!revealed || answers.length >= deck.length) return;
  const word = deck[answers.length][0];
  const now = new Date();
  markWord(word, remembered ? 'known' : 'review', {lastQuizDay: dayKey(now), lastQuizAt: now.toISOString()});
  answers.push(remembered);
  saveProgress();
  if (answers.length === DAILY_SIZE) taskCalendar.markComplete(dailyDate);
  get('daily-feedback').textContent = '已作答 ' + answers.length + ' 題';
  showDailyCard(true);
}

function renderLibrary() {
  const query = get('word-search').value.trim().toLocaleLowerCase();
  const list = get('word-list');
  list.replaceChildren();
  const visibleCards = libraryFilter === 'review'
    ? sortedCards.filter(card => wordProgress.get(card[0])?.status === 'review')
    : sortedCards;
  const matches = visibleCards.filter(card =>
    [card[0], card[3]].some(field => field.toLocaleLowerCase().includes(query))
  );
  for (const [word, , pos, meaning] of matches) {
    const item = document.createElement('li');
    item.className = 'word-list-item';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'word-entry';
    button.dataset.word = word;
    const english = document.createElement('span');
    english.lang = 'en';
    english.className = 'list-word';
    english.textContent = word;
    const chinese = document.createElement('span');
    chinese.className = 'list-meaning';
    chinese.textContent = pos + ' ' + meaning;
    button.append(english, chinese);
    const progressRow = document.createElement('div');
    progressRow.className = 'word-progress-row';
    const controls = document.createElement('div');
    controls.className = 'word-status-actions';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', word + ' 的熟悉度');
    for (const [status, label] of Object.entries(STATUS_LABELS)) {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'word-status-button';
      marker.dataset.statusWord = word;
      marker.dataset.wordStatus = status;
      marker.textContent = label;
      controls.append(marker);
    }
    const lastQuiz = document.createElement('time');
    lastQuiz.className = 'last-quiz';
    lastQuiz.dataset.lastQuizWord = word;
    progressRow.append(controls, lastQuiz);
    item.append(button, progressRow);
    renderWordProgress(item, word);
    list.append(item);
  }
  const emptyMessage = get('no-matches');
  emptyMessage.hidden = matches.length !== 0;
  emptyMessage.textContent = libraryFilter === 'review' && !query
    ? '目前沒有需複習的單字。' : '找不到符合的單字。';
  get('library-count').textContent = query
    ? matches.length + ' / ' + visibleCards.length + ' 字'
    : (libraryFilter === 'review' ? '需複習 ' : '共 ') + visibleCards.length + ' 字';
}

function stopAudio() {
  if (activeAudio) {
    const {clip, button} = activeAudio;
    activeAudio = null;
    clip.pause();
    button.classList.remove('playing');
    button.setAttribute('aria-pressed', 'false');
    button.textContent = '▶';
  }
  get('audio-status').hidden = true;
}

function playAudio(button) {
  if (activeAudio?.button === button) {
    stopAudio();
    return;
  }
  stopAudio();
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    // The browser's default playback mode remains usable.
  }
  const clip = new Audio(button.dataset.path);
  activeAudio = {clip, button};
  const failed = () => {
    if (activeAudio?.clip !== clip) return;
    stopAudio();
    const status = get('audio-status');
    status.textContent = '語音暫時無法播放，請再點一次。';
    status.hidden = false;
  };
  clip.addEventListener('ended', () => {
    if (activeAudio?.clip === clip) stopAudio();
  }, {once: true});
  clip.addEventListener('error', failed, {once: true});
  button.classList.add('playing');
  button.setAttribute('aria-pressed', 'true');
  button.textContent = '■';
  clip.play().catch(failed);
}

function showPage(page) {
  if (page === activePage) return;
  stopAudio();
  activePage = page;
  if (syncDay()) showDailyCard();
  for (const tab of tabs) {
    const selected = tab.dataset.page === page;
    get(tab.dataset.page).hidden = !selected;
    tab.setAttribute('aria-pressed', String(selected));
  }
  if (page === 'task-calendar') taskCalendar.render();
  updateQuizReminder();
  window.scrollTo(0, 0);
}

for (const tab of tabs) {
  tab.addEventListener('click', () => showPage(tab.dataset.page));
}
get('reminder-action').addEventListener('click', () => showPage('daily'));
get('pos-guide-open').addEventListener('click', () => {
  stopAudio();
  get('pos-guide').showModal();
});
get('refresh-app').addEventListener('click', () => {
  const url = new URL(window.location.href);
  url.searchParams.set('_refresh', String(Date.now()));
  window.location.replace(url);
});
get('remember').addEventListener('click', () => answer(true));
get('review').addEventListener('click', () => answer(false));
get('restart').addEventListener('click', () => {
  syncDay();
  answers = [];
  saveProgress();
  showDailyCard(true);
  window.scrollTo(0, 0);
});
get('word-search').addEventListener('input', renderLibrary);
const filterButtons = document.querySelectorAll('[data-library-filter]');
for (const button of filterButtons) {
  button.addEventListener('click', () => {
    libraryFilter = button.dataset.libraryFilter;
    for (const choice of filterButtons) choice.setAttribute('aria-pressed', String(choice === button));
    renderLibrary();
  });
}
get('word-list').addEventListener('click', event => {
  const marker = event.target.closest('[data-word-status]');
  if (marker) {
    markWord(marker.dataset.statusWord, marker.dataset.wordStatus);
    return;
  }
  const button = event.target.closest('[data-word]');
  if (!button) return;
  get('library-detail').replaceChildren(makeCard(cardsByWord.get(button.dataset.word)));
  get('library-list').hidden = true;
  get('library-card').hidden = false;
  get('library-detail').querySelector('h3').focus({preventScroll: true});
  window.scrollTo(0, 0);
});
get('back-to-list').addEventListener('click', () => {
  stopAudio();
  get('library-card').hidden = true;
  get('library-list').hidden = false;
  get('word-search').focus();
});
document.addEventListener('click', event => {
  const button = event.target.closest('[data-audio]');
  if (button) playAudio(button);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (syncDay()) showDailyCard();
  else updateQuizReminder();
});
window.addEventListener('toeic-calendar-change', updateQuizReminder);
window.addEventListener('storage', event => {
  if (!event.key?.startsWith(WORD_PROGRESS_PREFIX)) return;
  const word = event.key.slice(WORD_PROGRESS_PREFIX.length);
  if (!cardsByWord.has(word)) return;
  const result = parseWordProgress(event.newValue);
  if (result) wordProgress.set(word, result);
  else wordProgress.delete(word);
  updateWordRow(word);
});
restoreWordProgress();
taskCalendar.initialize(dayKey(), readStoredQuiz());
syncDay();
showDailyCard();
renderLibrary();
renderPosGuide();
