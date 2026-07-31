const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

const JWT_SECRET = process.env.JWT_SECRET;

module.exports = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ status: 'error', message: 'No token provided. Authorization denied.' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        // JWT payload from Laravel includes { sub, id, email, role, iat, exp }
        req.user = {
            id: decoded.sub || decoded.id,
            email: decoded.email,
            role: decoded.role
        };
        next();
    } catch (error) {
        logger.warn('Invalid token:', error.message);
        return res.status(401).json({ status: 'error', message: 'Token is invalid or expired.' });
    }
};
