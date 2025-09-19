const express = require('express');
const { alertService, userService, analyticsService } = require('./services');
const router = express.Router();

const handleRequest = (serviceCall) => async (req, res) => {
    try {
        const result = await serviceCall(req.params, req.body, req.query);
        res.status(200).json(result);
    } catch (error) {
        if (error.message === 'Invalid credentials') return res.status(401).json({ error: error.message });
        res.status(error.message.includes('not found') ? 404 : 400).json({ error: error.message });
    }
};

router.post('/login', handleRequest((params, body) => userService.login(body)));
router.get('/employees', handleRequest(() => userService.getEmployeeList()));
router.post('/admin/alerts', handleRequest((params, body) => alertService.createAlert(body)));
router.get('/admin/alerts', handleRequest((params, body, query) => alertService.getAdminAlerts(query)));
router.get('/user/:userId/alerts', handleRequest(params => userService.getUserAlerts(params.userId)));
router.post('/user/:userId/alerts/:alertId/read', handleRequest(params => userService.markRead(params.userId, params.alertId)));
router.post('/user/:userId/alerts/:alertId/snooze', handleRequest(params => userService.snooze(params.userId, params.alertId)));
router.get('/analytics', handleRequest(() => analyticsService.getDashboardMetrics()));
router.post('/reminders/trigger', handleRequest(() => alertService.triggerReminders()));

module.exports = router;