'use strict';
const https = require('https');

const TOKEN = process.env.BOT_TOKEN || '9056147957:AAG2sMK-C4pA5HqaP6VNxqKcDOKQMsxkhAw';
const CHAT_ID = process.env.CHAT_ID || '1118709674';
const API = 'https://api.telegram.org/bot' + TOKEN;

let ctx = null;
let offset = 0;
let polling = false;

function apiRaw(method, params = {}) {
    return new Promise((resolve) => {
        const body = JSON.stringify(params);
        const req = https.request(API + '/' + method, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        }, res => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => {
                try { resolve(JSON.parse(data)); } catch { resolve({ ok: false }); }
            });
        });
        req.on('error', () => resolve({ ok: false }));
        req.end(body);
    });
}

function send(text) {
    if (!TOKEN || !CHAT_ID) return;
    apiRaw('sendMessage', { chat_id: CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true })
        .catch(() => {});
}

function enabled() { return !!(TOKEN && CHAT_ID); }

function findDevice(arg) {
    if (!arg || !ctx) return null;
    const q =
