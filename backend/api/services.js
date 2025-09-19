const { v4: uuidv4 } = require('uuid');
const db = require('./data');

const isToday = (date) => {
    if (!date) return false;
    const today = new Date();
    const checkDate = new Date(date);
    return checkDate.getDate() === today.getDate() && checkDate.getMonth() === today.getMonth() && checkDate.getFullYear() === today.getFullYear();
};

class InAppStrategy {
    send(user, alert) {
        const delivery = { id: uuidv4(), alertId: alert.id, userId: user.id, channel: 'IN_APP', sentAt: new Date(), status: 'DELIVERED' };
        db.notificationDeliveries.push(delivery);
        console.log(`SUCCESS: IN-APP notification sent to ${user.name} for alert: "${alert.title}"`);
        return delivery;
    }
}

class NotificationService {
    constructor(strategy) { this._strategy = strategy; }
    send(user, alert) { return this._strategy.send(user, alert); }
}

const notificationService = new NotificationService(new InAppStrategy());

class AlertService {
    _getTargetUsers(alert) {
        switch (alert.visibility.type) {
            case 'ORGANIZATION': return db.users.filter(u => u.role === 'employee');
            case 'TEAM': return db.users.filter(u => alert.visibility.ids.includes(u.teamId));
            case 'USER': return db.users.filter(u => alert.visibility.ids.includes(u.id));
            default: return [];
        }
    }
    createAlert(data) {
        const newAlert = { id: uuidv4(), ...data, start: new Date(data.start), expiry: new Date(data.expiry), remindersEnabled: data.remindersEnabled !== false, createdAt: new Date() };
        db.alerts.push(newAlert);
        this._getTargetUsers(newAlert).forEach(user => notificationService.send(user, newAlert));
        return newAlert;
    }
    getAdminAlerts(filters) {
        let alerts = [...db.alerts];
        return alerts.map(alert => ({ ...alert, snoozeCount: db.userAlertPreferences.filter(p => p.alertId === alert.id && p.status === 'SNOOZED' && isToday(p.snoozedUntil)).length })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    triggerReminders() {
        const now = new Date();
        const activeAlerts = db.alerts.filter(a => a.remindersEnabled && new Date(a.start) <= now && new Date(a.expiry) > now);
        let count = 0;
        activeAlerts.forEach(alert => {
            this._getTargetUsers(alert).forEach(user => {
                const pref = db.userAlertPreferences.find(p => p.userId === user.id && p.alertId === alert.id);
                if (!pref || (pref.status !== 'READ' && !(pref.status === 'SNOOZED' && isToday(pref.snoozedUntil)))) {
                    notificationService.send(user, alert);
                    count++;
                }
            });
        });
        return { message: `${count} reminders sent.` };
    }
}

class UserService {
    login({ username, password }) {
        if (!username || !password) throw new Error('Username and password are required.');
        const user = db.users.find(u => u.name.toLowerCase() === username.toLowerCase());
        if (!user || user.password !== password) throw new Error('Invalid credentials');
        return { id: user.id, name: user.name, role: user.role };
    }
    
    getEmployeeList() {
        return db.users
            .filter(user => user.role === 'employee')
            .map(user => ({ id: user.id, name: user.name }));
    }

    _getOrCreatePreference(userId, alertId) {
        let pref = db.userAlertPreferences.find(p => p.userId === userId && p.alertId === alertId);
        if (!pref) {
            pref = { id: uuidv4(), userId, alertId, status: 'UNREAD', snoozedUntil: null };
            db.userAlertPreferences.push(pref);
        }
        return pref;
    }
    getUserAlerts(userId) {
        const user = db.users.find(u => u.id === userId);
        if (!user) throw new Error('User not found');
        const now = new Date();
        return db.alerts.filter(alert => {
            const pref = db.userAlertPreferences.find(p => p.userId === userId && p.alertId === alert.id);
            const isSnoozed = pref?.status === 'SNOOZED' && isToday(pref.snoozedUntil);
            let isVisible = false;
            if (alert.visibility.type === 'ORGANIZATION') isVisible = true;
            else if (alert.visibility.type === 'TEAM') isVisible = alert.visibility.ids.includes(user.teamId);
            else if (alert.visibility.type === 'USER') isVisible = alert.visibility.ids.includes(user.id);
            return new Date(alert.start) <= now && new Date(alert.expiry) > now && isVisible && !isSnoozed;
        }).map(alert => ({ ...alert, userStatus: this._getOrCreatePreference(userId, alert.id).status })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    markRead(userId, alertId) {
        const p = this._getOrCreatePreference(userId, alertId);
        p.status = 'READ';
        p.snoozedUntil = null;
        return p;
    }
    snooze(userId, alertId) {
        const p = this._getOrCreatePreference(userId, alertId);
        p.status = 'SNOOZED';
        p.snoozedUntil = new Date();
        return p;
    }
}

class AnalyticsService {
    getDashboardMetrics() {
        return {
            totalAlertsCreated: db.alerts.length,
            alertsDelivered: db.notificationDeliveries.length,
            alertsRead: db.userAlertPreferences.filter(p => p.status === 'READ').length,
            snoozedToday: db.userAlertPreferences.filter(p => p.status === 'SNOOZED' && isToday(p.snoozedUntil)).length,
            severityBreakdown: db.alerts.reduce((acc, alert) => ({ ...acc, [alert.severity]: (acc[alert.severity] || 0) + 1 }), {}),
        };
    }
}

module.exports = {
    alertService: new AlertService(),
    userService: new UserService(),
    analyticsService: new AnalyticsService(),
};