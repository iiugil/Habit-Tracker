const supabaseUrl = 'https://dqbcrktzqhzjudksskoa.supabase.co';
const supabaseKey = 'sb_publishable_vfQKSzAOMOYBbq4acVNT7g_oSeVcVF5';
const sb = window.supabase.createClient(supabaseUrl, supabaseKey);

const questList = document.getElementById('questList');
const questForm = document.getElementById('questForm');
const newQuest = document.getElementById('newQuest');
const questTimeStart = document.getElementById('questTimeStart');
const questDuration = document.getElementById('questDuration');
const pet = document.getElementById('pet');
const petImage = document.getElementById('petImage');
const petMood = document.getElementById('petMood');
const xp = document.getElementById('xp');
const level = document.getElementById('level');
const nextXp = document.getElementById('nextXp');
const xpBar = document.getElementById('xpBar');
const streak = document.getElementById('streak');
const bestStreak = document.getElementById('bestStreak');
const playerName = document.getElementById('playerName');

let currentUser = null;
let petState = 'idle';
let petExperience = 0;
let totalXp = 0;
let currentLevel = 1;
let currentStreak = 0;
let bestStreakValue = 0;
let lastCompletedDate = '';
let quests = [];

function getTodayDate() {
  return new Date().toLocaleDateString('ru-RU');
}

function getRank(level) {
  if (level < 2) return 'Новичок';
  if (level < 5) return 'Ученик';
  if (level < 10) return 'Студент';
  if (level < 15) return 'Магистр';
  if (level < 20) return 'Профи';
  return 'Легенда';
}

function showRankModal(rankName) {
  document.getElementById('rankMessage').textContent = `Ура! Ты достиг нового звания: ${rankName}!`;
  document.getElementById('rankModal').style.display = 'flex';
}

function closeModal() {
  document.getElementById('rankModal').style.display = 'none';
}

function showApp() {
  document.getElementById('authPage').style.display = 'none';
  document.getElementById('app').style.display = 'block';
}

function showAuth() {
  document.getElementById('authPage').style.display = 'block';
  document.getElementById('app').style.display = 'none';
}

function burstConfetti() {
  const colors = ['#ff4fd8', '#7c5cff', '#9ee7ff', '#ffd166', '#55efc4', '#ff6b8a'];
  for (let i = 0; i < 32; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[Math.floor(Math.random() * colors.length)];
    c.style.animationDuration = (1.2 + Math.random() * 1.2) + 's';
    c.style.transform = `translateY(0) rotate(${Math.random() * 360}deg)`;
    c.style.width = (6 + Math.random() * 8) + 'px';
    c.style.height = (8 + Math.random() * 12) + 'px';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2500);
  }
}

function checkLevelUp() {
  let leveled = false;
  const oldRank = getRank(currentLevel);

  while (totalXp >= currentLevel * 100) {
    totalXp -= currentLevel * 100;
    currentLevel += 1;
    leveled = true;
  }

  if (leveled) {
    const newRank = getRank(currentLevel);
    petState = 'happy';
    burstConfetti();
    if (newRank !== oldRank) showRankModal(newRank);
  }
}

function renderHeroStats() {
  const xpNeeded = currentLevel * 100;
  xp.textContent = totalXp;
  level.textContent = currentLevel;
  nextXp.textContent = xpNeeded;
  xpBar.max = xpNeeded;
  xpBar.value = totalXp;
  streak.textContent = currentStreak + ' дней';
  bestStreak.textContent = bestStreakValue;
  document.getElementById('rankName').textContent = getRank(currentLevel);
  if (playerName && currentUser) playerName.textContent = currentUser.email.split('@')[0];
}

function renderPet() {
  pet.classList.remove('happy', 'sad', 'pet-idle');
  if (petState === 'happy') {
    pet.classList.add('happy');
    petImage.src = 'assets/cat-happy.png';
    petMood.textContent = 'Ура! Ты выполнил квест, и я в восторге!';
  } else if (petState === 'sad') {
    pet.classList.add('sad');
    petImage.src = 'assets/cat-sad.png';
    petMood.textContent = 'Мне грустно... Привычка пропущена или удалена.';
  } else {
    pet.classList.add('pet-idle');
    petImage.src = 'assets/cat-idle.png';
    petMood.textContent = 'Я жду, когда ты добавишь новую привычку...';
  }
}

function getTimeUntilDeadline(timeStart, duration) {
  const now = new Date();
  const [hours, minutes] = timeStart.split(':').map(Number);
  const deadline = new Date(now);
  deadline.setHours(hours);
  deadline.setMinutes(minutes + duration);
  deadline.setSeconds(0);
  if (deadline < now) return -1;
  return Math.floor((deadline - now) / 1000);
}

function formatTime(seconds) {
  if (seconds < 0) return 'Истекло!';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = m.toString().padStart(2, '0');
  const ss = s.toString().padStart(2, '0');
  return h === 0 ? `${mm}:${ss}` : `${h}:${mm}:${ss}`;
}

async function saveStats() {
  if (!currentUser) return;
  await sb.from('hero_stats').upsert({
    user_id: currentUser.id,
    xp: totalXp,
    level: currentLevel,
    streak: currentStreak,
    best_streak: bestStreakValue,
    last_completed_date: lastCompletedDate
  }, { onConflict: 'user_id' });
}

async function loadData() {
  const { data: userData, error: userError } = await sb.auth.getUser();
  if (userError || !userData?.user) {
    currentUser = null;
    showAuth();
    return;
  }

  currentUser = userData.user;
  showApp();

  const today = getTodayDate();
  let isNewDay = false;

  const { data: statsData } = await sb
    .from('hero_stats')
    .select('*')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (statsData) {
    totalXp = statsData.xp ?? 0;
    currentLevel = statsData.level ?? 1;
    currentStreak = statsData.streak ?? 0;
    bestStreakValue = statsData.best_streak ?? 0;
    const savedDate = statsData.last_completed_date ?? '';
    if (savedDate !== '' && savedDate !== today) {
      isNewDay = true;
      if (savedDate !== lastCompletedDate) {
        currentStreak = 0;
      }
    }
    lastCompletedDate = statsData.last_completed_date ?? '';
    petExperience = totalXp;
  } else {
    totalXp = 0;
    currentLevel = 1;
    currentStreak = 0;
    bestStreakValue = 0;
    lastCompletedDate = '';
    petExperience = 0;
    await saveStats();
  }

  const { data: questsData } = await sb
    .from('quests')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('id', { ascending: true });

  quests = questsData || [];

  if (isNewDay && quests.length > 0) {
    for (let i = 0; i < quests.length; i++) {
      quests[i].done = false;
      quests[i].missed = false;
      await syncQuest(i);
    }
  }

  renderHeroStats();
  renderPet();
  renderQuests();
}

async function register() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();

  if (!username || !password) {
    alert('Введите логин и пароль');
    return;
  }

  const email = `${username}@habit.tracker`;
  const { error } = await sb.auth.signUp({ email, password });

  if (error) alert('Ошибка регистрации: ' + error.message);
  else alert('Аккаунт создан! Теперь нажмите Войти.');
}

async function login() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value.trim();
  const email = `${username}@habit.tracker`;

  const { error } = await sb.auth.signInWithPassword({ email, password });

  if (error) {
    alert('Неверный логин или пароль');
    return;
  }

  await loadData();
}

async function logout() {
  await sb.auth.signOut();
  currentUser = null;
  quests = [];
  showAuth();
}

function renderQuests() {
  questList.innerHTML = '';

  quests.forEach((quest, index) => {
    const item = document.createElement('div');
    item.className = 'quest';

    let timeDisplay = '';
    if (quest.timeStart && quest.duration && !quest.done && !quest.missed) {
      const secondsUntilDeadline = getTimeUntilDeadline(quest.timeStart, quest.duration);
      timeDisplay = secondsUntilDeadline < 0
        ? `<span class="timer timer-missed">Истекло!</span>`
        : `<span class="timer" id="timer-${index}">${formatTime(secondsUntilDeadline)}</span>`;
    }

    const statusText = quest.missed ? `<span class="status-missed">❌ Пропущено</span>` : '';

    item.innerHTML = `
      <div class="quest-left">
        <input type="checkbox" ${quest.done ? 'checked' : ''} data-index="${index}" ${quest.missed ? 'disabled' : ''}>
        <span>${quest.text}</span>
      </div>
      <span class="xp">+${quest.xp} XP</span>
      ${quest.timeStart ? `<span class="quest-time">⏰ ${quest.timeStart}</span>` : ''}
      ${quest.duration ? `<span class="quest-duration">(${quest.duration} мин)</span>` : ''}
      ${timeDisplay}
      ${statusText}
      <button class="delete-btn" data-delete="${index}">Удалить</button>
    `;
    questList.appendChild(item);
  });

  questList.querySelectorAll('input[type="checkbox"]').forEach(ch => {
    ch.addEventListener('change', async (e) => {
      const index = Number(e.target.dataset.index);
      quests[index].done = e.target.checked;

      if (e.target.checked) {
        const today = getTodayDate();

        if (lastCompletedDate !== today) {
          currentStreak += 1;
          bestStreakValue = Math.max(bestStreakValue, currentStreak);
        }

        lastCompletedDate = today;
        petState = 'happy';
        petExperience += quests[index].xp;
        totalXp += quests[index].xp;
        quests[index].missed = false;
        burstConfetti();
      } else {
        petState = 'idle';
        petExperience = Math.max(0, petExperience - quests[index].xp);
        totalXp = Math.max(0, totalXp - quests[index].xp);
      }

      checkLevelUp();
      await saveStats();
      await syncQuest(index);
      renderHeroStats();
      renderPet();
      renderQuests();
    });
  });

  questList.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const index = Number(e.target.dataset.delete);
      const deletedQuest = quests[index];

      if (deletedQuest?.done) {
        totalXp = Math.max(0, totalXp - deletedQuest.xp);
        petExperience = Math.max(0, petExperience - deletedQuest.xp);
      }

      quests.splice(index, 1);
      petState = 'sad';

      if (deletedQuest?.id) {
        await sb.from('quests').delete().eq('id', deletedQuest.id);
      }

      await saveStats();
      renderHeroStats();
      renderPet();
      renderQuests();
    });
  });
}

async function syncQuest(index) {
  const q = quests[index];
  if (!q?.id) return;
  await sb.from('quests').update({
    text: q.text,
    xp: q.xp,
    timeStart: q.timeStart,
    duration: q.duration,
    done: q.done,
    missed: q.missed
  }).eq('id', q.id);
}

async function checkQuestTimers() {
  const now = new Date();

  for (let i = 0; i < quests.length; i++) {
    const quest = quests[i];
    if (!quest.timeStart || quest.done || quest.missed) continue;

    const [hours, minutes] = quest.timeStart.split(':').map(Number);
    const deadline = new Date(now);
    deadline.setHours(hours);
    deadline.setMinutes(minutes + quest.duration);
    deadline.setSeconds(0);

    const startTime = new Date(now);
    startTime.setHours(hours);
    startTime.setMinutes(minutes);
    startTime.setSeconds(0);

    if (now >= deadline && now > startTime) {
      quest.missed = true;
      quest.done = false;
      petState = 'sad';
      currentStreak = 0;
      petMood.textContent = `Ты не выполнил квест "${quest.text}" за указанное время! Мне грустно...`;
      await syncQuest(i);
      await saveStats();
      renderHeroStats();
      renderPet();
      renderQuests();
    }
  }
}

function updateTimerDisplays() {
  quests.forEach((quest, index) => {
    const timerElement = document.getElementById(`timer-${index}`);
    if (!timerElement || quest.done || quest.missed) return;
    const secondsUntilDeadline = getTimeUntilDeadline(quest.timeStart, quest.duration);
    if (secondsUntilDeadline < 0) {
      timerElement.textContent = 'Истекло!';
      timerElement.classList.add('timer-missed');
    } else {
      timerElement.textContent = formatTime(secondsUntilDeadline);
    }
  });
}

questForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return alert('Сначала войди в аккаунт');

  const text = newQuest.value.trim();
  const timeStart = questTimeStart.value;
  const duration = Number(questDuration.value) || 0;

  if (!text) return alert('Введите название квеста');
  if (timeStart && duration < 1) return alert('Если указываешь время, введите минуты на выполнение (минимум 1)');

  const quest = {
    user_id: currentUser.id,
    text,
    xp: 25,
    timeStart: timeStart || null,
    duration: duration || 0,
    done: false,
    missed: false
  };

  const { data, error } = await sb.from('quests').insert(quest).select().single();
  if (error) return alert('Ошибка добавления квеста: ' + error.message);

  quests.push(data);
  newQuest.value = '';
  questTimeStart.value = '';
  questDuration.value = '';
  renderHeroStats();
  renderPet();
  renderQuests();
});

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('loginBtn').addEventListener('click', login);
  document.getElementById('registerBtn').addEventListener('click', register);
  document.querySelector('.logout-btn')?.addEventListener('click', logout);
  document.querySelector('#rankModal button')?.addEventListener('click', closeModal);
});

window.addEventListener('load', async () => {
  showAuth();
  await loadData();
  setInterval(async () => {
    if (!currentUser) return;
    await checkQuestTimers();
    updateTimerDisplays();
  }, 1000);
});

const themeToggleBtn = document.getElementById('themeToggle');

if (localStorage.getItem('theme') === 'dark') {
  document.body.classList.add('dark-theme');
}

themeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark-theme');

  if (document.body.classList.contains('dark-theme')) {
    localStorage.setItem('theme', 'dark');
  } else {
    localStorage.setItem('theme', 'light');
  }
});