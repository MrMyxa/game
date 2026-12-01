// Инициализация данных
let balance = parseInt(localStorage.getItem('balance')) || 0;
let tasks = JSON.parse(localStorage.getItem('tasks')) || [
    { id: 1, name: 'Почитать 30 минут', reward: 10, emoji: '📚' },
    { id: 2, name: 'Сделать зарядку', reward: 15, emoji: '🏃' },
    { id: 3, name: 'Выучить 10 новых слов', reward: 20, emoji: '📝' }
];
let rewards = JSON.parse(localStorage.getItem('rewards')) || [
    { id: 1, name: 'Посмотреть фильм', cost: 50, emoji: '🎬' },
    { id: 2, name: 'Поиграть в игры 1 час', cost: 30, emoji: '🎮' },
    { id: 3, name: 'Купить что-то вкусное', cost: 40, emoji: '🍰' }
];
let completedTasksCount = parseInt(localStorage.getItem('completedTasks')) || 0;
let purchasedRewardsCount = parseInt(localStorage.getItem('purchasedRewards')) || 0;

// Элементы DOM
const balanceEl = document.getElementById('balance');
const tasksListEl = document.getElementById('tasks-list');
const rewardsListEl = document.getElementById('rewards-list');
const completedTasksEl = document.getElementById('completed-tasks');
const purchasedRewardsEl = document.getElementById('purchased-rewards');
const notificationEl = document.getElementById('notification');

// Переключение вкладок
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const tabName = btn.dataset.tab;
        
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(`${tabName}-tab`).classList.add('active');
    });
});

// Обновление баланса
function updateBalance() {
    balanceEl.textContent = balance;
    localStorage.setItem('balance', balance);
}

// Обновление статистики
function updateStats() {
    completedTasksEl.textContent = completedTasksCount;
    purchasedRewardsEl.textContent = purchasedRewardsCount;
    localStorage.setItem('completedTasks', completedTasksCount);
    localStorage.setItem('purchasedRewards', purchasedRewardsCount);
}

// Показ уведомления
function showNotification(message, type = 'success') {
    notificationEl.textContent = message;
    notificationEl.className = `notification ${type} show`;
    
    setTimeout(() => {
        notificationEl.classList.remove('show');
    }, 3000);
}

// Рендер заданий
function renderTasks() {
    if (tasks.length === 0) {
        tasksListEl.innerHTML = '<div class="empty-state">Нет заданий. Добавьте первое задание!</div>';
        return;
    }
    
    tasksListEl.innerHTML = tasks.map(task => `
        <div class="task-item ${task.isGoogleTask ? 'google-task' : ''}">
            <div class="task-info">
                <div class="task-emoji">${task.emoji}</div>
                <div class="task-details">
                    <div class="task-name">${task.name}</div>
                    ${task.isGoogleTask ? '<div class="task-source">Из Google Tasks</div>' : ''}
                    <div class="task-reward">+${task.reward} 🪙</div>
                </div>
            </div>
            <div>
                <button class="btn btn-complete" onclick="completeTask(${task.id})">Выполнено</button>
                <button class="btn btn-delete" onclick="deleteTask(${task.id})">×</button>
            </div>
        </div>
    `).join('');
}

// Рендер наград
function renderRewards() {
    if (rewards.length === 0) {
        rewardsListEl.innerHTML = '<div class="empty-state">Нет наград. Добавьте первую награду!</div>';
        return;
    }
    
    rewardsListEl.innerHTML = rewards.map(reward => `
        <div class="reward-item">
            <div class="reward-info">
                <div class="reward-emoji">${reward.emoji}</div>
                <div class="reward-details">
                    <div class="reward-name">${reward.name}</div>
                    <div class="reward-cost">${reward.cost} 🪙</div>
                </div>
            </div>
            <div>
                <button class="btn btn-buy" onclick="buyReward(${reward.id})" ${balance < reward.cost ? 'disabled' : ''}>
                    Купить
                </button>
                <button class="btn btn-delete" onclick="deleteReward(${reward.id})">×</button>
            </div>
        </div>
    `).join('');
}

// Выполнение задания
async function completeTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    
    balance += task.reward;
    completedTasksCount++;
    
