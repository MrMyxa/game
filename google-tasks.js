// Google Tasks API интеграция
const SCOPES = 'https://www.googleapis.com/auth/tasks';
const DISCOVERY_DOC = 'https://tasks.googleapis.com/$discovery/rest?version=v1';

let tokenClient;
let gapiInited = false;
let gisInited = false;
let accessToken = null;
let currentTaskListId = null;
let googleTasksCache = [];

// Инициализация GAPI
function gapiLoaded() {
    gapi.load('client', initializeGapiClient);
}

async function initializeGapiClient() {
    const clientId = localStorage.getItem('googleClientId');
    if (!clientId) {
        console.log('Client ID не установлен');
        return;
    }
    
    try {
        await gapi.client.init({
            discoveryDocs: [DISCOVERY_DOC],
        });
        gapiInited = true;
        maybeEnableButtons();
    } catch (err) {
        console.error('Ошибка инициализации GAPI:', err);
        showNotification('Ошибка подключения к Google API', 'error');
    }
}

// Инициализация GIS
function gisLoaded() {
    const clientId = localStorage.getItem('googleClientId');
    if (!clientId) {
        console.log('Client ID не установлен');
        return;
    }
    
    try {
        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: SCOPES,
            callback: handleTokenResponse,
        });
        gisInited = true;
        maybeEnableButtons();
    } catch (err) {
        console.error('Ошибка инициализации GIS:', err);
        showNotification('Ошибка настройки Google авторизации', 'error');
    }
}

function maybeEnableButtons() {
    if (gapiInited && gisInited) {
        document.getElementById('google-auth-section').style.display = 'block';
        document.getElementById('google-signin-btn').style.display = 'block';
        renderGoogleSignInButton();
    }
}

// Рендер кнопки входа Google
function renderGoogleSignInButton() {
    const container = document.getElementById('google-signin-btn');
    container.innerHTML = '';
    
    google.accounts.id.renderButton(container, {
        theme: 'filled_blue',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        width: 300
    });
    
    // Добавляем обработчик клика для запроса токена
    setTimeout(() => {
        const btn = container.querySelector('[role="button"]');
        if (btn) {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (tokenClient) {
                    tokenClient.requestAccessToken({ prompt: 'consent' });
                }
            });
        }
    }, 100);
}

// Обработка токена
function handleTokenResponse(resp) {
    if (resp.error) {
        showNotification('Ошибка авторизации: ' + resp.error, 'error');
        return;
    }
    
    accessToken = resp.access_token;
    gapi.client.setToken({ access_token: accessToken });
    
    // Получаем информацию о пользователе
    loadUserInfo();
    
    // Показываем секции
    document.getElementById('google-signin-btn').style.display = 'none';
    document.getElementById('google-user-info').style.display = 'flex';
    document.getElementById('google-tasks-section').style.display = 'block';
    
    // Загружаем списки задач
    loadTaskLists();
    
    showNotification('Успешно подключено к Google! 🎉');
}

// Загрузка информации о пользователе
async function loadUserInfo() {
    try {
        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });
        const data = await response.json();
        
        document.getElementById('user-photo').src = data.picture;
        document.getElementById('user-name').textContent = data.name;
        document.getElementById('user-email').textContent = data.email;
        
        // Сохраняем данные
        localStorage.setItem('googleUserInfo', JSON.stringify(data));
    } catch (err) {
        console.error('Ошибка загрузки информации о пользователе:', err);
    }
}

// Загрузка списков задач
async function loadTaskLists() {
    try {
        const response = await gapi.client.tasklists.list();
        const taskLists = response.result.items || [];
        
        renderTaskLists(taskLists);
    } catch (err) {
        console.error('Ошибка загрузки списков задач:', err);
        showNotification('Ошибка загрузки списков задач', 'error');
    }
}

// Рендер списков задач
function renderTaskLists(taskLists) {
    const container = document.getElementById('task-lists-container');
    
    if (taskLists.length === 0) {
        container.innerHTML = '<div class="empty-state">У вас нет списков задач в Google Tasks</div>';
        return;
    }
    
    container.innerHTML = taskLists.map(list => `
        <div class="task-list-item" data-list-id="${list.id}" onclick="selectTaskList('${list.id}', '${list.title.replace(/'/g, "\\'")}')">
            <span class="list-name">📋 ${list.title}</span>
            <span class="list-count">Выбрать</span>
        </div>
    `).join('');
}

// Выбор списка задач
async function selectTaskList(listId, listTitle) {
    currentTaskListId = listId;
    
    // Подсветка активного списка
    document.querySelectorAll('.task-list-item').forEach(item => {
        item.classList.toggle('active', item.dataset.listId === listId);
    });
    
    document.getElementById('current-list-name').textContent = `📋 ${listTitle}`;
    document.getElementById('google-tasks-list-section').style.display = 'block';
    
    await loadGoogleTasks(listId);
}

// Загрузка задач из Google
async function loadGoogleTasks(listId) {
    try {
        const response = await gapi.client.tasks.tasks.list({
            tasklist: listId,
            showCompleted: false,
            showHidden: false
        });
        
        googleTasksCache = response.result.items || [];
        renderGoogleTasks();
    } catch (err) {
        console.error('Ошибка загрузки задач:', err);
        showNotification('Ошибка загрузки задач из Google', 'error');
    }
}

// Рендер задач Google
function renderGoogleTasks() {
    const container = document.getElementById('google-tasks-list');
    
    if (googleTasksCache.length === 0) {
        container.innerHTML = '<div class="empty-state">Нет задач в этом списке</div>';
        return;
    }
    
    container.innerHTML = googleTasksCache.map(task => `
        <div class="task-item google-task">
            <div class="task-info">
                <div class="task-emoji">🔷</div>
                <div class="task-details">
                    <div class="task-name">${task.title}</div>
                    <div class="task-source">Из Google Tasks</div>
                </div>
            </div>
            <div>
                <button class="btn btn-google" onclick="importGoogleTask('${task.id}')">
                    Импортировать
                </button>
                <button class="btn btn-complete" onclick="completeGoogleTask('${task.id}')">
                    ✓
                </button>
            </div>
        </div>
    `).join('');
}

// Импорт задачи из Google в приложение
function importGoogleTask(taskId) {
    const task = googleTasksCache.find(t => t.id === taskId);
    if (!task) return;
    
    // Проверяем, не импортирована ли уже
    const existingTask = tasks.find(t => t.googleTaskId === taskId);
    if (existingTask) {
        showNotification('Эта задача уже импортирована!', 'error');
        return;
    }
    
    const emojis = ['🔷', '💼', '📌', '⭐', '🎯'];
    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    
    const newTask = {
        id: Date.now(),
        name: task.title,
        reward: 15,
        emoji: randomEmoji,
        googleTaskId: taskId,
        googleTaskListId: currentTaskListId,
        isGoogleTask: true
    };
    
    tasks.push(newTask);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
    
    showNotification(`Задача "${task.title}" импортирована! 📥`);
}

// Выполнение задачи в Google Tasks
async function completeGoogleTask(taskId) {
    try {
        // Получаем задачу
        const response = await gapi.client.tasks.get({
            tasklist: currentTaskListId,
            task: taskId
        });
        
        const task = response.result;
        task.status = 'completed';
        
        // Обновляем задачу в Google
        await gapi.client.tasks.tasks.update({
            tasklist: currentTaskListId,
            task: taskId,
            resource: task
        });
        
        // Также отмечаем в приложении если импортирована
        const localTask = tasks.find(t => t.googleTaskId === taskId);
        if (localTask) {
            await completeTask(localTask.id);
        }
        
        showNotification('Задача выполнена в Google Tasks! ✅');
        
        // Перезагружаем задачи
        await loadGoogleTasks(currentTaskListId);
    } catch (err) {
        console.error('Ошибка выполнения задачи:', err);
        showNotification('Ошибка выполнения задачи', 'error');
    }
}

// Добавление задачи в Google Tasks
document.getElementById('add-google-task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!currentTaskListId) {
        showNotification('Сначала выберите список задач', 'error');
        return;
    }
    
    const title = document.getElementById('google-task-title').value.trim();
    if (!title) return;
    
    try {
        await gapi.client.tasks.tasks.insert({
            tasklist: currentTaskListId,
            resource: { title: title }
        });
        
        document.getElementById('google-task-title').value = '';
        showNotification('Задача добавлена в Google Tasks! 📝');
        
        await loadGoogleTasks(currentTaskListId);
    } catch (err) {
        console.error('Ошибка добавления задачи:', err);
        showNotification('Ошибка добавления задачи', 'error');
    }
});

// Выход из Google
document.getElementById('google-signout-btn').addEventListener('click', () => {
    if (accessToken) {
        google.accounts.oauth2.revoke(accessToken, () => {});
    }
    accessToken = null;
    gapi.client.setToken('');
    
    document.getElementById('google-signin-btn').style.display = 'block';
    document.getElementById('google-user-info').style.display = 'none';
    document.getElementById('google-tasks-section').style.display = 'none';
    document.getElementById('google-tasks-list-section').style.display = 'none';
    
    localStorage.removeItem('googleUserInfo');
    
    showNotification('Вы вышли из Google');
});

// Форма Client ID
document.getElementById('client-id-form').addEventListener('submit', (e) => {
    e.preventDefault();
    
    const clientId = document.getElementById('client-id-input').value.trim();
    if (!clientId) return;
    
    localStorage.setItem('googleClientId', clientId);
    document.getElementById('client-id-input').value = '';
    
    showCurrentClientId();
    showNotification('Client ID сохранён! Перезагружаем страницу...');
    
    // Перезагружаем страницу для инициализации
    setTimeout(() => location.reload(), 1500);
});

// Показать текущий Client ID
function showCurrentClientId() {
    const clientId = localStorage.getItem('googleClientId');
    const container = document.getElementById('current-client-id');
    
    if (clientId) {
        container.innerHTML = `✅ Client ID установлен: <code>${clientId.substring(0, 20)}...</code>
            <button class="btn btn-delete" onclick="clearClientId()" style="margin-left: 10px; padding: 4px 10px; font-size: 0.85em;">Очистить</button>`;
    } else {
        container.innerHTML = '';
    }
}

// Очистка Client ID
function clearClientId() {
    if (!confirm('Очистить Client ID? Интеграция с Google будет отключена.')) return;
    
    localStorage.removeItem('googleClientId');
    localStorage.removeItem('googleUserInfo');
    showCurrentClientId();
    showNotification('Client ID удалён');
    setTimeout(() => location.reload(), 1000);
}

// Восстановление сессии при загрузке
function restoreGoogleSession() {
    const userInfo = localStorage.getItem('googleUserInfo');
    if (userInfo && gapiInited && gisInited) {
        try {
            const data = JSON.parse(userInfo);
            document.getElementById('user-photo').src = data.picture;
            document.getElementById('user-name').textContent = data.name;
            document.getElementById('user-email').textContent = data.email;
            
            document.getElementById('google-signin-btn').style.display = 'none';
            document.getElementById('google-user-info').style.display = 'flex';
            document.getElementById('google-tasks-section').style.display = 'block';
            
            // Пытаемся восстановить токен без запроса согласия
            if (tokenClient) {
                tokenClient.requestAccessToken({ prompt: '' });
            }
        } catch (err) {
            console.error('Ошибка восстановления сессии:', err);
        }
    }
}

// Глобальные функции для onclick
window.gapiLoaded = gapiLoaded;
window.gisLoaded = gisLoaded;
window.selectTaskList = selectTaskList;
window.importGoogleTask = importGoogleTask;
window.completeGoogleTask = completeGoogleTask;
window.clearClientId = clearClientId;

// Инициализация при загрузке страницы
window.addEventListener('load', () => {
    showCurrentClientId();
    
    const clientId = localStorage.getItem('googleClientId');
    if (clientId) {
        document.getElementById('google-auth-section').style.display = 'block';
        
        // Проверяем, загружены ли уже скрипты
        const checkInterval = setInterval(() => {
            if (typeof gapi !== 'undefined' && !gapiInited) {
                gapiLoaded();
            }
            if (typeof google !== 'undefined' && google.accounts && !gisInited) {
                gisLoaded();
            }
            if (gapiInited && gisInited) {
                clearInterval(checkInterval);
                restoreGoogleSession();
            }
        }, 200);
        
        // Таймаут на случай если скрипты не загрузятся
        setTimeout(() => clearInterval(checkInterval), 15000);
    }
});