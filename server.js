const express = require('express');
const cors = require('cors');
const path = require('path');
const apiRoutes = require('./backend/api/routes');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use('/api', apiRoutes);
app.use(express.static(path.join(__dirname, 'frontend')));

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Frontend available at http://localhost:${PORT}/`);
});