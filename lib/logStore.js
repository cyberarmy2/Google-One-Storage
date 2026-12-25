'use strict';
const fs = require('fs');
const path = require('path');

const LOG_STORE_CAP = 2000;
const LOG_CACHE_SIZE = 500;
const LOG_RETENTION_MS = 24 * 60 * 60 * 1000;
const LOG_PURGE_INTERVAL_MS = 60 * 60 * 1000;
const LOG_FILE = path.join(__dirname, '..', 'logs.jsonl');

class LogStore {
    constructor() {
        this._m = new Map();
        this._loadFromDisk();
    }

    get(uuid) {
        if (!uuid) return [];
        if (!this._m.has(uuid)) this._m.set(uuid, []);
        return this._m.get(uuid);
    }

    push(uuid, entry) {
        if (!uuid) return;
        const arr = this.get(uuid);
        arr.push(entry);
        if (arr.length > LOG_STORE_CAP) arr.splice(0, arr.length - LOG_STORE_CAP);
        this._appendDisk(uuid, entry);
    }

    set(uuid, entries) {
        this._m.set(uuid, entries.slice(-LOG_STORE_CAP));
    }

    delete(uuid) {
        const had = this._m.delete(uuid);
        if (had) this._purgeDisk(uuid);
        return had;
    }

    has(uuid) { return this._m.has(uuid); }

    purgeOld() {
        const cutoff = Date.now() - LOG_RETENTION_MS;
        for (const [uuid, arr] of this._m.entries()) {
            const kept = arr.filter(e => (e.ts || 0) >= cutoff);
            if (kept.length) this._m.set(uuid, kept);
            else this._m.delete(uuid);
        }
        this._compactDisk(cutoff);
    }

    _appendDisk(uuid, entry) {
        try {
            fs.appendFileSync(LOG_FILE, JSON.stringify({ uuid, ...entry }) + '\n');
        } catch (e) {
            console.warn('log append failed:', e.message);
        }
    }

    _loadFromDisk() {
        if (!fs.existsSync(LOG_FILE)) return;
        let lines = [];
        try {
            lines = fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean);
        } catch { return; }
        for (const line of lines) {
            try {
                const { uuid, ...entry } = JSON.parse(line);
                if (!uuid) continue;
                const arr = this.get(uuid);
                arr.push(entry);
                if (arr.length > LOG_STORE_CAP) arr.splice(0, arr.length - LOG_STORE_CAP);
            } catch {}
        }
    }

    _purgeDisk(uuid) {
        const all = this._readAllDisk();
        this._writeAllDisk(all.filter(e => e.uuid !== uuid));
    }

    _compactDisk(cutoff) {
        const all = this._readAllDisk();
        this._writeAllDisk(all.filter(e => (e.ts || 0) >= cutoff));
    }

    _readAllDisk() {
        if (!fs.existsSync(LOG_FILE)) return [];
        return fs.readFileSync(LOG_FILE, 'utf8')
            .split('\n').filter(Boolean)
            .map(l => { try { return JSON.parse(l); } catch { return null; } })
            .filter(Boolean);
    }

    _writeAllDisk(entries) {
        const tmp = LOG_FILE + '.tmp';
        try {
            fs.writeFileSync(tmp, entries.map(e => JSON.stringify(e)).join('\n') + (entries.length ? '\n' : ''));
            fs.renameSync(tmp, LOG_FILE);
        } catch (e) {
            console.warn('log rewrite failed:', e.message);
        }
    }
}

function normalizeLogEntry(e) {
    if (typeof e === 'string') return { message: e, ts: Date.now(), file_url: null };
    return {
        message: e.message || '',
        file_url: e.file_url || null,
        ts: e.ts || e.timestamp || Date.now(),
    };
}

module.exports = {
    LogStore,
    normalizeLogEntry,
    LOG_STORE_CAP,
    LOG_CACHE_SIZE,
    LOG_PURGE_INTERVAL_MS,
    LOG_FILE,
};
