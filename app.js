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
function showNotification(message, type) {
    type = type || 'success';
    notificationEl.textContent = message;
    notificationEl.className = 'notification ' + type + ' show';
    
    setTimeout(function() {
        notificationEl.classList.remove('show');
    }, 3000);
}

// Рендер заданий
function renderTasks() {
    if (tasks.length === 0) {
        tasksListEl.innerHTML = '<div class="empty-state">Нет заданий. Добавьте первое задание!</div>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < tasks.length; i++) {
        var task = tasks[i];
        var googleClass = task.isGoogleTask ? 'google-task' : '';
        var sourceHtml = task.isGoogleTask ? '<div class="task-source">Из Google Tasks</div>' : '';
        
        html += '<div class="task-item ' + googleClass + '">' +
            '<div class="task-info">' +
                '<div class="task-emoji">' + task.emoji + '</div>' +
                '<div class="task-details">' +
                    '<div class="task-name">' + task.name + '</div>' +
                    sourceHtml +
                    '<div class="task-reward">+' + task.reward + ' 🪙</div>' +
                '</div>' +
            '</div>' +
            '<div>' +
                '<button class="btn btn-complete" onclick="completeTask(' + task.id + ')">Выполнено</button>' +
                '<button class="btn btn-delete" onclick="deleteTask(' + task.id + ')">×</button>' +
            '</div>' +
        '</div>';
    }
    tasksListEl.innerHTML = html;
}

// Рендер наград
function renderRewards() {
    if (rewards.length === 0) {
        rewardsListEl.innerHTML = '<div class="empty-state">Нет наград. Добавьте первую награду!</div>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < rewards.length; i++) {
        var reward = rewards[i];
        var disabled = balance < reward.cost ? 'disabled' : '';
        
        html += '<div class="reward-item">' +
            '<div class="reward-info">' +
                '<div class="reward-emoji">' + reward.emoji + '</div>' +
                '<div class="reward-details">' +
                    '<div class="reward-name">' + reward.name + '</div>' +
                    '<div class="reward-cost">' + reward.cost + ' 🪙</div>' +
                '</div>' +
            '</div>' +
            '<div>' +
                '<button class="btn btn-buy" onclick="buyReward(' + reward.id + ')" ' + disabled + '>Купить</button>' +
                '<button class="btn btn-delete" onclick="deleteReward(' + reward.id + ')">×</button>' +
            '</div>' +
        '</div>';
    }
    rewardsListEl.innerHTML = html;
}

// Выполнение задания
function completeTask(taskId) {
    var task = null;
    for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].id === taskId) {
            task = tasks[i];
            break;
        }
    }
    if (!task) return;
    
    balance += task.reward;
    completedTasksCount++;
    
    // Если это задача из Google Tasks - синхронизируем
    if (task.isGoogleTask && task.googleTaskId && task.googleTaskListId && window.completeGoogleTaskSync) {
        try {
            window.completeGoogleTaskSync(task.googleTaskListId, task.googleTaskId);
        } catch (err) {
            console.log('Не удалось синхронизировать с Google:', err);
        }
    }
    
    tasks = tasks.filter(function(t) { return t.id !== taskId; });
    localStorage.setItem('tasks', JSON.stringify(tasks));
    
    updateBalance();
    updateStats();
    renderTasks();
    renderRewards();
    showNotification('+' + task.reward + ' монет! Задание выполнено! 🎉');
}

// Покупка награды
function buyReward(rewardId) {
    var reward = null;
    for (var i = 0; i < rewards.length; i++) {
        if (rewards[i].id === rewardId) {
            reward = rewards[i];
            break;
        }
    }
    if (!reward || balance < reward.cost) {
        showNotification('Недостаточно монет! 😢', 'error');
        return;
    }
    
    balance -= reward.cost;
    purchasedRewardsCount++;
    
    updateBalance();
    updateStats();
    renderRewards();
    showNotification('Вы купили: ' + reward.emoji + ' ' + reward.name + '! 🎁');
}

// Удаление задания
function deleteTask(taskId) {
    if (!confirm('Удалить это задание?')) return;
    
    tasks = tasks.filter(function(t) { return t.id !== taskId; });
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
}

// Удаление награды
function deleteReward(rewardId) {
    if (!confirm('Удалить эту награду?')) return;
    
    rewards = rewards.filter(function(r) { return r.id !== rewardId; });
    localStorage.setItem('rewards', JSON.stringify(rewards));
    renderRewards();
}

// Делаем функции доступными глобально
window.completeTask = completeTask;
window.buyReward = buyReward;
window.deleteTask = deleteTask;
window.deleteReward = deleteReward;
window.showNotification = showNotification;
window.renderTasks = renderTasks;
window.renderRewards = renderRewards;

// Переключение вкладок
document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
        var tabName = btn.dataset.tab;
        
        document.querySelectorAll('.tab-btn').forEach(function(b) {
            b.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(function(c) {
            c.classList.remove('active');
        });
        
        btn.classList.add('active');
        document.getElementById(tabName + '-tab').classList.add('active');
    });
});

// Добавление задания
document.getElementById('add-task-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    var name = document.getElementById('task-name').value.trim();
    var reward = parseInt(document.getElementById('task-reward').value);
    
    if (!name || !reward) return;
    
    var emojis = ['📚', '💪', '🎯', '✨', '🌟', '🔥', '💡', '🎨'];
    var randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    
    tasks.push({
        id: Date.now(),
        name: name,
        reward: reward,
        emoji: randomEmoji
    });
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
    
    e.target.reset();
    showNotification('Задание добавлено! 📋');
});

// Добавление награды
document.getElementById('add-reward-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    var name = document.getElementById('reward-name').value.trim();
    var emoji = document.getElementById('reward-emoji').value.trim();
    var cost = parseInt(document.getElementById('reward-cost').value);
    
    if (!name || !emoji || !cost) return;
    
    rewards.push({
        id: Date.now(),
        name: name,
        emoji: emoji,
        cost: cost
    });
    localStorage.setItem('rewards', JSON.stringify(rewards));
    renderRewards();
    
    e.target.reset();
    showNotification('Награда добавлена! 🎁');
});

// Инициализация
updateBalance();
updateStats();
renderTasks();
renderRewards();
