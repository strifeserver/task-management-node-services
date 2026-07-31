const axios = require('axios');
const logger = require('../utils/logger');

const LARAVEL_API_URL = process.env.LARAVEL_API_URL || 'http://laravel-api:8000';
const SERVICE_KEY = process.env.JWT_SECRET;

/**
 * Make an authenticated HTTP request to the Laravel API (with user Bearer token).
 */
async function callLaravelApi(method, path, data = {}, token = null, params = {}) {
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await axios({
            method: method.toLowerCase(),
            url: `${LARAVEL_API_URL}/api${path}`,
            data: ['post', 'put', 'patch'].includes(method.toLowerCase()) ? data : undefined,
            params: ['get', 'delete'].includes(method.toLowerCase()) ? { ...data, ...params } : params,
            headers,
            timeout: 10000
        });
        return response.data;
    } catch (error) {
        const errData = error.response ? error.response.data : { message: error.message };
        logger.error(`callLaravelApi failed [${method.toUpperCase()} ${path}]:`, errData);
        throw error;
    }
}

/**
 * Make a service-to-service request to Laravel's internal routes.
 * Uses X-Service-Key header — no user JWT required.
 */
async function callInternalApi(method, path, params = {}) {
    const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Service-Key': SERVICE_KEY
    };

    try {
        const response = await axios({
            method: method.toLowerCase(),
            url: `${LARAVEL_API_URL}/api/internal${path}`,
            params: ['get', 'delete'].includes(method.toLowerCase()) ? params : undefined,
            data: ['post', 'put', 'patch'].includes(method.toLowerCase()) ? params : undefined,
            headers,
            timeout: 10000
        });
        return response.data;
    } catch (error) {
        const errData = error.response ? error.response.data : { message: error.message };
        logger.error(`callInternalApi failed [${method.toUpperCase()} /internal${path}]:`, errData);
        throw error;
    }
}

function handleError(res, error, defaultMessage = 'Internal server error') {
    const statusCode = error.response ? error.response.status : 500;
    const message = error.response?.data?.message || defaultMessage;
    logger.error(`Handler error: ${message}`, error.message || '');
    return res.status(statusCode).json({ status: 'error', message });
}

module.exports = { callLaravelApi, callInternalApi, handleError };

