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
    
    // Если это задача из Google Tasks - отмечаем выполненной там тоже
    if (task.isGoogleTask && task.googleTaskId && task.googleTaskListId) {
        try {
            if (typeof gapi !== 'undefined' && gapi.client && gapi.client.tasks) {
                const response = await gapi.client.tasks.get({
                    tasklist: task.googleTaskListId,
                    task: task.googleTaskId
                });
                
                const googleTask = response.result;
                googleTask.status = 'completed';
                
                await gapi.client.tasks.tasks.update({
                    tasklist: task.googleTaskListId,
                    task: task.googleTaskId,
                    resource: googleTask
                });
            }
        } catch (err) {
            console.log('Не удалось обновить задачу в Google (возможно не авторизованы):', err);
        }
    }
    
    // Удаляем задачу из списка после выполнения
    tasks = tasks.filter(t => t.id !== taskId);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    
    updateBalance();
    updateStats();
    renderTasks();
    showNotification(`+${task.reward} монет! Задание выполнено! 🎉`);
}

// Покупка награды
function buyReward(rewardId) {
    const reward = rewards.find(r => r.id === rewardId);
    if (!reward || balance < reward.cost) {
        showNotification('Недостаточно монет! 😢', 'error');
        return;
    }
    
    balance -= reward.cost;
    purchasedRewardsCount++;
    
    updateBalance();
    updateStats();
    renderRewards();
    showNotification(`Вы купили: ${reward.emoji} ${reward.name}! 🎁`);
}

// Удаление задания
function deleteTask(taskId) {
    if (!confirm('Удалить это задание?')) return;
    
    tasks = tasks.filter(t => t.id !== taskId);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
}

// Удаление награды
function deleteReward(rewardId) {
    if (!confirm('Удалить эту награду?')) return;
    
    rewards = rewards.filter(r => r.id !== rewardId);
    localStorage.setItem('rewards', JSON.stringify(rewards));
    renderRewards();
}

// Добавление задания
document.getElementById('add-task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = document.getElementById('task-name').value.trim();
    const reward = parseInt(document.getElementById('task-reward').value);
    
    if (!name || !reward) return;
    
    const emojis = ['📚', '💪', '🎯', '✨', '🌟', '🔥', '💡', '🎨'];
    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    
    const newTask = {
        id: Date.now(),
        name,
        reward,
        emoji: randomEmoji
    };
    
    tasks.push(newTask);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
    
    e.target.reset();
    showNotification('Задание добавлено! 📋');
});

// Добавление награды
document.getElementById('add-reward-form').addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = document.getElementById('reward-name').value.trim();
    const emoji = document.getElementById('reward-emoji').value.trim();
    const cost = parseInt(document.getElementById('reward-cost').value);
    
    if (!name || !emoji || !cost) return;
    
    const newReward = {
        id: Date.now(),
        name,
        emoji,
        cost
    };
    
    rewards.push(newReward);
    localStorage.setItem('rewards', JSON.stringify(rewards));
    renderRewards();
    
    e.target.reset();
    showNotification('Награда добавлена! 🎁');
});

// Делаем функции доступными глобально (для onclick)
window.completeTask = completeTask;
window.buyReward = buyReward;
window.deleteTask = deleteTask;
window.deleteReward = deleteReward;
window.showNotification = showNotification;

// Инициализация
updateBalance();
updateStats();
renderTasks();
renderRewards();