document.addEventListener('DOMContentLoaded', () => {
    const API_BASE_URL = '/api';
    let refreshInterval = null;

    const state = {
        currentUser: null,
        displayedAlertIds: new Set(),
        allAdminAlerts: [],
        employeeList: [],
    };

    const ui = {
        loginContainer: document.getElementById('login-container'),
        dashboardContainer: document.getElementById('dashboard-container'),
        loginForm: document.getElementById('login-form'),
        usernameInput: document.getElementById('username'),
        passwordInput: document.getElementById('password'),
        loginError: document.getElementById('login-error'),
        userDisplayName: document.getElementById('user-display-name'),
        logoutBtn: document.getElementById('logout-btn'),
        leftPanel: document.getElementById('left-panel-container'),
        rightPanel: document.getElementById('right-panel-container'),
        toastElement: document.getElementById('new-alert-toast'),
        toastBody: document.getElementById('toast-body-content'),
        detailsModal: new bootstrap.Modal(document.getElementById('details-modal')),
        modalTitle: document.getElementById('details-modal-title'),
        modalBody: document.getElementById('details-modal-body'),
    };

    const api = {
        login: (username, password) => post('login', { username, password }),
        getEmployees: () => get('employees'),
        getAdminAlerts: () => get('admin/alerts'),
        getUserAlerts: (userId) => get(`user/${userId}/alerts`),
        getAnalytics: () => get('analytics'),
        createAlert: (data) => post('admin/alerts', data),
        markAsRead: (userId, alertId) => post(`user/${userId}/alerts/${alertId}/read`),
        snoozeAlert: (userId, alertId) => post(`user/${userId}/alerts/${alertId}/snooze`),
        triggerReminders: () => post('reminders/trigger'),
    };

    const render = {
        adminDashboard: async () => {
            const adminAlertsList = document.getElementById('admin-alerts-list');
            state.allAdminAlerts = await api.getAdminAlerts();
            adminAlertsList.innerHTML = state.allAdminAlerts.length ? state.allAdminAlerts.map(getAlertAdminViewHTML).join('') : '<p class="text-white-50">No alerts in the system.</p>';
        },
        employeeDashboard: async () => {
            const userAlertsList = document.getElementById('user-alerts-list');
            if (!userAlertsList) return;
            const alerts = await api.getUserAlerts(state.currentUser.id);
            const newAlerts = alerts.filter(alert => !state.displayedAlertIds.has(alert.id));
            if (newAlerts.length > 0 && document.hasFocus()) {
                const toast = new bootstrap.Toast(ui.toastElement);
                ui.toastBody.textContent = `You have ${newAlerts.length} new alert(s).`;
                toast.show();
            }
            userAlertsList.innerHTML = alerts.length ? alerts.map(alert => getAlertEmployeeViewHTML(alert, newAlerts)).join('') : '<p class="text-white-50">You have no active alerts.</p>';
            state.displayedAlertIds = new Set(alerts.map(a => a.id));
            const analyticsView = document.getElementById('analytics-view');
            const analytics = await api.getAnalytics();
            analyticsView.innerHTML = getAnalyticsHTML(analytics);
        },
    };

    const getAdminCreateAlertsHTML = (employees) => {
        const employeeOptions = employees.map(emp => `<option value="${emp.id}">${emp.name}</option>`).join('');
        return `
            <div class="card shadow-sm"><div class="card-body"><h4><i class="bi bi-shield-plus me-2"></i>Admin Panel: Create Alert</h4>
            <form id="create-alert-form" class="mt-3">
                <div class="mb-3"><label for="alert-title" class="form-label">Title</label><input type="text" id="alert-title" class="form-control" required></div>
                <div class="mb-3"><label for="alert-message" class="form-label">Message</label><textarea id="alert-message" rows="3" class="form-control" required></textarea></div>
                <div class="mb-3"><label for="alert-severity" class="form-label">Severity</label><select id="alert-severity" class="form-select"><option>Info</option><option>Warning</option><option>Critical</option></select></div>
                <div class="mb-3"><label for="alert-visibility" class="form-label">Visibility</label><select id="alert-visibility" class="form-select"><option value="ORGANIZATION">Organization</option><option value="TEAM">Team</option><option value="USER">Specific User</option></select></div>
                <div class="mb-3 d-none" id="visibility-team-container"><label for="team-select" class="form-label">Select Team</label><select id="team-select" class="form-select"><option value="team-eng">Engineering</option><option value="team-mktg">Marketing</option></select></div>
                <div class="mb-3 d-none" id="visibility-user-container"><label for="user-select" class="form-label">Select User</label><select id="user-select" class="form-select">${employeeOptions}</select></div>
                <button type="submit" class="btn btn-primary"><i class="bi bi-plus-circle me-2"></i>Create Alert</button>
            </form><hr><button id="trigger-reminders-btn" class="btn btn-success"><i class="bi bi-arrow-clockwise me-2"></i>Trigger Reminders</button></div></div>`;
    };
    
    const getAlertAdminViewHTML = (alert) => { const status = new Date(alert.expiry) > new Date() ? `<span class="badge text-bg-success">Active</span>` : `<span class="badge text-bg-secondary">Expired</span>`; return `<div class="list-group-item list-group-item-action bg-transparent text-light border-secondary mb-2 rounded-3"><div class="d-flex w-100 justify-content-between"><h6 class="mb-1">${alert.title}</h6><small>${status}</small></div><p class="mb-1 small text-white-50">${alert.message}</p><div class="d-flex justify-content-between align-items-center mt-2"><small class="text-white-50">Severity: ${alert.severity} | Snoozed: ${alert.snoozeCount || 0}</small><button class="btn btn-sm btn-outline-info" onclick="app.viewDetails('${alert.id}')"><i class="bi bi-eye me-1"></i>View</button></div></div>`; };
    const getAlertEmployeeViewHTML = (alert, newAlerts) => { const isNew = newAlerts.some(na => na.id === alert.id); const glowClass = isNew ? 'new-alert-glow' : ''; return `<div class="alert ${alert.severity} ${glowClass}"><h5 class="alert-heading"><i class="bi bi-exclamation-triangle-fill me-2"></i>${alert.title}</h5><p>${alert.message}</p><hr> <div class="alert-actions"> ${alert.userStatus !== 'READ' ? `<button class="btn btn-sm btn-light" onclick="app.markAsRead('${alert.id}')"><i class="bi bi-check-lg me-1"></i>Mark as Read</button>` : ''} <button class="btn btn-sm btn-outline-secondary" onclick="app.snoozeAlert('${alert.id}')"><i class="bi bi-clock-history me-1"></i>Snooze</button> </div></div>`; };
    const getAnalyticsHTML = (m) => ` <div class="row text-center g-3"> <div class="col-6"><div class="p-3 bg-dark rounded-3"><h6>Total Alerts</h6><p class="fs-4 fw-bold mb-0">${m.totalAlertsCreated||0}</p></div></div> <div class="col-6"><div class="p-3 bg-dark rounded-3"><h6>Delivered</h6><p class="fs-4 fw-bold mb-0">${m.alertsDelivered||0}</p></div></div> <div class="col-6"><div class="p-3 bg-dark rounded-3"><h6>Read</h6><p class="fs-4 fw-bold mb-0">${m.alertsRead||0}</p></div></div> <div class="col-6"><div class="p-3 bg-dark rounded-3"><h6>Snoozed</h6><p class="fs-4 fw-bold mb-0">${m.snoozedToday||0}</p></div></div> </div>`;
    
    const handlers = {
        login: async (e) => { e.preventDefault(); ui.loginError.textContent = ''; try { const user = await api.login(ui.usernameInput.value, ui.passwordInput.value); state.currentUser = user; state.displayedAlertIds.clear(); app.initDashboard(); } catch (error) { ui.loginError.textContent = 'Invalid credentials.'; } },
        logout: () => { clearInterval(refreshInterval); state.currentUser = null; state.displayedAlertIds.clear(); ui.loginContainer.classList.remove('d-none'); ui.dashboardContainer.classList.add('d-none'); ui.usernameInput.value = ''; },
        createAlert: async (e) => {
            e.preventDefault();
            const F = e.target.elements;
            const visibilityType = F['alert-visibility'].value;
            let ids = [];
            if (visibilityType === 'TEAM') ids = [document.getElementById('team-select').value];
            else if (visibilityType === 'USER') ids = [document.getElementById('user-select').value];
            
            await api.createAlert({ title: F['alert-title'].value, message: F['alert-message'].value, severity: F['alert-severity'].value, deliveryType: 'In-App', visibility: { type: visibilityType, ids }, start: new Date().toISOString(), expiry: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), });
            e.target.reset();
            document.getElementById('visibility-team-container').classList.add('d-none');
            document.getElementById('visibility-user-container').classList.add('d-none');
            alert('Alert created successfully!');
            render.adminDashboard();
        },
        triggerReminders: async () => { const res = await api.triggerReminders(); alert(res.message); },
        visibilityChange: (e) => {
            const teamContainer = document.getElementById('visibility-team-container');
            const userContainer = document.getElementById('visibility-user-container');
            const selection = e.target.value;
            teamContainer.classList.toggle('d-none', selection !== 'TEAM');
            userContainer.classList.toggle('d-none', selection !== 'USER');
        },
    };
    
    const app = {
        initDashboard: async () => {
            ui.loginContainer.classList.add('d-none');
            ui.dashboardContainer.classList.remove('d-none');
            ui.userDisplayName.textContent = state.currentUser.name;
            if (state.currentUser.role === 'admin') {
                if (refreshInterval) clearInterval(refreshInterval);
                state.employeeList = await api.getEmployees();
                ui.leftPanel.innerHTML = getAdminCreateAlertsHTML(state.employeeList);
                ui.rightPanel.innerHTML = `<div class="card shadow-sm"><div class="card-body"><h4><i class="bi bi-card-list me-2"></i>All System Alerts</h4><div id="admin-alerts-list" class="mt-3 list-group"></div></div></div>`;
                document.getElementById('create-alert-form').addEventListener('submit', handlers.createAlert);
                document.getElementById('trigger-reminders-btn').addEventListener('click', handlers.triggerReminders);
                document.getElementById('alert-visibility').addEventListener('change', handlers.visibilityChange);
                render.adminDashboard();
            } else { 
                ui.leftPanel.innerHTML = `<div class="card shadow-sm"><div class="card-body"><h4><i class="bi bi-bell me-2"></i>Your Active Alerts</h4><div id="user-alerts-list" class="mt-3"></div></div></div>`;
                ui.rightPanel.innerHTML = `<div class="card shadow-sm"><div class="card-body"><h4><i class="bi bi-bar-chart-line me-2"></i>System Analytics</h4><div id="analytics-view" class="mt-3"></div></div></div>`;
                render.employeeDashboard(); 
                if (refreshInterval) clearInterval(refreshInterval);
                refreshInterval = setInterval(() => { console.log(`Automatic alert check for ${state.currentUser.name}...`); render.employeeDashboard(); }, 3000);
            }
        },
        viewDetails: (alertId) => {
            const alert = state.allAdminAlerts.find(a => a.id === alertId);
            if (!alert) return;
            ui.modalTitle.textContent = alert.title;
            ui.modalBody.innerHTML = `<p><strong>Message:</strong><br>${alert.message}</p><hr><p><strong>Severity:</strong> <span class="badge text-bg-${alert.severity.toLowerCase()}">${alert.severity}</span></p><p><strong>Visibility:</strong> ${alert.visibility.type}</p>${alert.visibility.ids && alert.visibility.ids.length > 0 ? `<p><strong>Target IDs:</strong> <code>${alert.visibility.ids.join(', ')}</code></p>` : ''}<p><strong>Expires:</strong> ${new Date(alert.expiry).toLocaleString()}</p>`;
            ui.detailsModal.show();
        },
        markAsRead: async (alertId) => { await api.markAsRead(state.currentUser.id, alertId); render.employeeDashboard(); },
        snoozeAlert: async (alertId) => { await api.snoozeAlert(state.currentUser.id, alertId); render.employeeDashboard(); },
    };

    window.app = app;
    ui.loginForm.addEventListener('submit', handlers.login);
    ui.logoutBtn.addEventListener('click', handlers.logout);

    async function get(endpoint) { const response = await fetch(`${API_BASE_URL}/${endpoint}`); if (!response.ok) throw new Error('Network error'); return response.json(); }
    async function post(endpoint, body) { const response = await fetch(`${API_BASE_URL}/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), }); if (!response.ok) throw new Error('Network error'); return response.json(); }
});