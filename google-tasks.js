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
    console.log('gapiLoaded вызван');
    if (typeof gapi === 'undefined') {
        console.error('gapi не определён');
        return;
    }
    gapi.load('client', initializeGapiClient);
}

async function initializeGapiClient() {
    console.log('initializeGapiClient вызван');
    const clientId = localStorage.getItem('googleClientId');
    if (!clientId) {
        console.log('Client ID не установлен');
        return;
    }
    
    try {
        console.log('Инициализация gapi.client...');
        await gapi.client.init({
            discoveryDocs: [DISCOVERY_DOC],
        });
        console.log('gapi.client инициализирован успешно');
        gapiInited = true;
        maybeEnableButtons();
    } catch (err) {
