const { v4: uuidv4 } = require('uuid');

const preloadedAlerts = [
    {
        id: uuidv4(),
        title: "Upcoming Q3 Planning Session",
        message: "All engineering members are required to attend the Q3 planning session next Monday at 10:00 AM.",
        severity: "Info",
        deliveryType: "In-App",
        visibility: { type: "TEAM", ids: ["team-eng"] },
        start: new Date(),
        expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        remindersEnabled: true,
        createdAt: new Date()
    }
];

const db = {
    users: [
      { id: 'admin-1', name: 'admin', teamId: null, role: 'admin', password: '987654321' }, 
      { id: 'user-1', name: 'Alice', teamId: 'team-eng', role: 'employee', password: '987654321' },
      { id: 'user-2', name: 'Bob', teamId: 'team-eng', role: 'employee', password: '987654321' },
      { id: 'user-3', name: 'Charlie', teamId: 'team-mktg', role: 'employee', password: '987654321' },
      { id: 'user-4', name: 'David', teamId: null, role: 'employee', password: '987654321' },
    ],
    teams: [
      { id: 'team-eng', name: 'Engineering' },
      { id: 'team-mktg', name: 'Marketing' },
    ],
    alerts: [...preloadedAlerts],
    notificationDeliveries: [],
    userAlertPreferences: [],
};

module.exports = db;