'use strict';
const crypto = require('crypto');

function sanitizeName(name) {
    return String(name || 'file')
        .replace(/[^\w.\-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 128) || 'file';
}

function uploadFilename(originalname) {
    const safe = sanitizeName(originalname);
    const rand = crypto.randomBytes(4).toString('hex');
    return `${Date.now()}-${rand}-${safe}`;
}

function maskToken(token) {
    if (!token) return '';
    return token.slice(0, 4) + '…' + token.slice(-4);
}

module.exports = { sanitizeName, uploadFilename, maskToken };
