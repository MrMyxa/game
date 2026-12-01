// Google Tasks API интеграция
var SCOPES = 'https://www.googleapis.com/auth/tasks';
var DISCOVERY_DOC = 'https://tasks.googleapis.com/$discovery/rest?version=v1';

var tokenClient;
var gapiInited = false;
var gisInited = false;
var accessToken = null;
var currentTaskListId = null;
var googleTasksCache = [];

// Загрузка скриптов Google
function loadGoogleScripts() {
    var clientId = localStorage.getItem('googleClientId');
    if (!clientId) return;
    
    // Загружаем gapi
    var gapiScript = document.createElement('script');
    gapiScript.src = 'https://apis.google.com/js/api.js';
    gapiScript.onload = function() {
        gapi.load('client', initGapiClient);
    };
    document.head.appendChild(gapiScript);
    
    // Загружаем GIS
    var gisScript = document.createElement('script');
    gisScript.src = 'https://accounts.google.com/gsi/client';
    gisScript.onload = function() {
        initGisClient();
    };
    document.head.appendChild(gisScript);
}

// Инициализация GAPI
function initGapiClient() {
    var clientId = localStorage.getItem('googleClientId');
    if (!clientId) return;
    
    gapi.client.init({
        discoveryDocs: [DISCOVERY_DOC]
    }).then(function() {
        gapiInited = true;
        checkReady();
    }).catch(function(err) {
        console.error('Ошибка GAPI:', err);
    });
}

// Инициализация GIS
function initGisClient() {
    var clientId = localStorage.getItem('googleClientId');
    if (!clientId) return;
    
    try {
        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: SCOPES,
            callback: handleTokenResponse
        });
        gisInited = true;
        checkReady();
    } catch (err) {
        console.error('Ошибка GIS:', err);
    }
}

// Проверка готовности обоих API
function checkReady() {
    if (gapiInited && gisInited) {
        showGoogleAuthSection();
    }
}

// Показ секции авторизации
function showGoogleAuthSection() {
    var section = document.getElementById('google-auth-section');
    var btnContainer = document.getElementById('google-signin-btn');
    
    section.style.display = 'block';
    btnContainer.innerHTML = '<button class="btn btn-google" id="google-login-btn" style="padding: 15px 30px; font-size: 1.1em;">🔵 Войти через Google</button>';
    
    document.getElementById('google-login-btn').addEventListener('click', function() {
        if (tokenClient) {
            tokenClient.requestAccessToken({ prompt: 'consent' });
        }
    });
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
    fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { 'Authorization': 'Bearer ' + accessToken }
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
        document.getElementById('user-photo').src = data.picture;
        document.getElementById('user-name').textContent = data.name;
        document.getElementById('user-email').textContent = data.email;
        localStorage.setItem('googleUserInfo', JSON.stringify(data));
    });
    
    // Показываем интерфейс
    document.getElementById('google-signin-btn').style.display = 'none';
    document.getElementById('google-user-info').style.display = 'flex';
    document.getElementById('google-tasks-section').style.display = 'block';
    
    // Загружаем списки задач
    loadTaskLists();
    
    showNotification('Успешно подключено к Google! 🎉');
}

// Загрузка списков задач
function loadTaskLists() {
    gapi.client.tasklists.list().then(function(response) {
        var taskLists = response.result.items || [];
        renderTaskLists(taskLists);
    }).catch(function(err) {
        console.error('Ошибка загрузки списков:', err);
        showNotification('Ошибка загрузки списков задач', 'error');
    });
}

// Рендер списков задач
function renderTaskLists(taskLists) {
    var container = document.getElementById('task-lists-container');
    
    if (taskLists.length === 0) {
        container.innerHTML = '<div class="empty-state">У вас нет списков задач в Google Tasks</div>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < taskLists.length; i++) {
        var list = taskLists[i];
        var safeTitle = list.title.replace(/'/g, "\\'").replace(/"/g, '&quot;');
        html += '<div class="task-list-item" data-list-id="' + list.id + '" onclick="selectTaskList(\'' + list.id + '\', \'' + safeTitle + '\')">' +
            '<span class="list-name">📋 ' + list.title + '</span>' +
            '<span class="list-count">Выбрать</span>' +
        '</div>';
    }
    container.innerHTML = html;
}

// Выбор списка задач
function selectTaskList(listId, listTitle) {
    currentTaskListId = listId;
    
    document.querySelectorAll('.task-list-item').forEach(function(item) {
        if (item.dataset.listId === listId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    document.getElementById('current-list-name').textContent = '📋 ' + listTitle;
    document.getElementById('google-tasks-list-section').style.display = 'block';
    
    loadGoogleTasks(listId);
}

// Загрузка задач из Google
function loadGoogleTasks(listId) {
    gapi.client.tasks.tasks.list({
        tasklist: listId,
        showCompleted: false,
        showHidden: false
    }).then(function(response) {
        googleTasksCache = response.result.items || [];
        renderGoogleTasks();
    }).catch(function(err) {
        console.error('Ошибка загрузки задач:', err);
        showNotification('Ошибка загрузки задач', 'error');
    });
}

// Рендер задач Google
function renderGoogleTasks() {
    var container = document.getElementById('google-tasks-list');
    
    if (googleTasksCache.length === 0) {
        container.innerHTML = '<div class="empty-state">Нет задач в этом списке</div>';
        return;
    }
    
    var html = '';
    for (var i = 0; i < googleTasksCache.length; i++) {
        var task = googleTasksCache[i];
        var safeTitle = task.title.replace(/'/g, "\\'").replace(/"/g, '&quot;');
        html += '<div class="task-item google-task">' +
            '<div class="task-info">' +
                '<div class="task-emoji">🔷</div>' +
                '<div class="task-details">' +
                    '<div class="task-name">' + task.title + '</div>' +
                    '<div class="task-source">Из Google Tasks</div>' +
                '</div>' +
            '</div>' +
            '<div>' +
                '<button class="btn btn-google" onclick="importGoogleTask(\'' + task.id + '\')">Импортировать</button>' +
                '<button class="btn btn-complete" onclick="completeGoogleTask(\'' + task.id + '\')">✓</button>' +
            '</div>' +
        '</div>';
    }
    container.innerHTML = html;
}

// Импорт задачи из Google
function importGoogleTask(taskId) {
    var task = null;
    for (var i = 0; i < googleTasksCache.length; i++) {
        if (googleTasksCache[i].id === taskId) {
            task = googleTasksCache[i];
            break;
        }
    }
    if (!task) return;
    
    // Проверяем, не импортирована ли уже
    for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].googleTaskId === taskId) {
            showNotification('Эта задача уже импортирована!', 'error');
            return;
        }
    }
    
    var emojis = ['🔷', '💼', '📌', '⭐', '🎯'];
    var randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
    
    tasks.push({
        id: Date.now(),
        name: task.title,
        reward: 15,
        emoji: randomEmoji,
        googleTaskId: taskId,
        googleTaskListId: currentTaskListId,
        isGoogleTask: true
    });
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
    
    showNotification('Задача "' + task.title + '" импортирована! 📥');
}

// Выполнение задачи в Google Tasks
function completeGoogleTask(taskId) {
    gapi.client.tasks.get({
        tasklist: currentTaskListId,
        task: taskId
    }).then(function(response) {
        var task = response.result;
        task.status = 'completed';
        
        return gapi.client.tasks.tasks.update({
            tasklist: currentTaskListId,
            task: taskId,
            resource: task
        });
    }).then(function() {
        // Ищем локальную задачу и выполняем её
        for (var i = 0; i < tasks.length; i++) {
            if (tasks[i].googleTaskId === taskId) {
                completeTask(tasks[i].id);
                break;
            }
        }
        
        showNotification('Задача выполнена в Google Tasks! ✅');
        loadGoogleTasks(currentTaskListId);
    }).catch(function(err) {
        console.error('Ошибка выполнения задачи:', err);
        showNotification('Ошибка выполнения задачи', 'error');
    });
}

// Синхронная версия для вызова из app.js
window.completeGoogleTaskSync = function(listId, taskId) {
    if (!gapiInited || !accessToken) return;
    
    gapi.client.tasks.get({
        tasklist: listId,
        task: taskId
    }).then(function(response) {
        var task = response.result;
        task.status = 'completed';
        
        return gapi.client.tasks.tasks.update({
            tasklist: listId,
            task: taskId,
            resource: task
        });
    }).catch(function(err) {
        console.log('Синхронизация с Google не удалась:', err);
    });
};

// Добавление задачи в Google Tasks
document.getElementById('add-google-task-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    if (!currentTaskListId) {
        showNotification('Сначала выберите список задач', 'error');
        return;
    }
    
    var title = document.getElementById('google-task-title').value.trim();
    if (!title) return;
    
    gapi.client.tasks.tasks.insert({
        tasklist: currentTaskListId,
        resource: { title: title }
    }).then(function() {
        document.getElementById('google-task-title').value = '';
        showNotification('Задача добавлена в Google Tasks! 📝');
        loadGoogleTasks(currentTaskListId);
    }).catch(function(err) {
        console.error('Ошибка добавления задачи:', err);
        showNotification('Ошибка добавления задачи', 'error');
    });
});

// Выход из Google
document.getElementById('google-signout-btn').addEventListener('click', function() {
    if (accessToken) {
        google.accounts.oauth2.revoke(accessToken, function() {});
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
document.getElementById('client-id-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    var clientId = document.getElementById('client-id-input').value.trim();
    if (!clientId) return;
    
    localStorage.setItem('googleClientId', clientId);
    document.getElementById('client-id-input').value = '';
    
    showCurrentClientId();
    showNotification('Client ID сохранён! Перезагружаем страницу...');
    
    setTimeout(function() { location.reload(); }, 1500);
});

// Показать текущий Client ID
function showCurrentClientId() {
    var clientId = localStorage.getItem('googleClientId');
    var container = document.getElementById('current-client-id');
    
    if (clientId) {
        container.innerHTML = '✅ Client ID установлен: <code>' + clientId.substring(0, 20) + '...</code> ' +
            '<button class="btn btn-delete" onclick="clearClientId()" style="margin-left: 10px; padding: 4px 10px; font-size: 0.85em;">Очистить</button>';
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
    setTimeout(function() { location.reload(); }, 1000);
}

// Глобальные функции
window.selectTaskList = selectTaskList;
window.importGoogleTask = importGoogleTask;
window.completeGoogleTask = completeGoogleTask;
window.clearClientId = clearClientId;

// Инициализация при загрузке
window.addEventListener('load', function() {
    showCurrentClientId();
    
    var clientId = localStorage.getItem('googleClientId');
    if (clientId) {
        loadGoogleScripts();
        
        // Восстановление сессии
        var userInfo = localStorage.getItem('googleUserInfo');
        if (userInfo) {
            var checkInterval = setInterval(function() {
                if (gapiInited && gisInited) {
                    clearInterval(checkInterval);
                    try {
                        var data = JSON.parse(userInfo);
                        document.getElementById('user-photo').src = data.picture;
                        document.getElementById('user-name').textContent = data.name;
                        document.getElementById('user-email').textContent = data.email;
                        
                        document.getElementById('google-signin-btn').style.display = 'none';
                        document.getElementById('google-user-info').style.display = 'flex';
                        document.getElementById('google-tasks-section').style.display = 'block';
                        
                        if (tokenClient) {
                            tokenClient.requestAccessToken({ prompt: '' });
                        }
                    } catch (err) {
                        console.error('Ошибка восстановления сессии:', err);
                    }
                }
            }, 200);
            
            setTimeout(function() { clearInterval(checkInterval); }, 10000);
        }
    }
});
