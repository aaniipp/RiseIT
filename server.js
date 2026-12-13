const http = require('http');
const fs = require('fs');
const path = require('path');

// Load settings from .env when it exists (built into Node 20.12+)
try {
    process.loadEnvFile(path.join(__dirname, '.env'));
} catch (e) {
    if (e.code !== 'ENOENT') console.warn('Could not read .env:', e.message);
}

const { sendSubmissionEmails, describeStatus: describeEmailStatus } = require('./mailer');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
};

// Form submissions are appended, one JSON object per line, to
// data/submissions/<form>.jsonl. This folder is never served over HTTP.
const DATA_DIR = path.join(__dirname, 'data');
const SUBMISSIONS_DIR = path.join(DATA_DIR, 'submissions');
const FORM_TYPES = new Set([
    'mentee-application',
    'associate-application',
    'mentor-application',
    'partnership-inquiry',
    'risetalk-registration',
    'contact-message'
]);
const MAX_BODY_BYTES = 100 * 1024;

// Files and folders in the project root that must never be served
const PRIVATE_TOP_LEVEL = new Set([
    'data', 'node_modules', 'server.js', 'mailer.js', 'package.json', 'package-lock.json'
]);

// Each submission can send emails, so limit how often one visitor can submit.
const SUBMIT_WINDOW_MS = Number(process.env.SUBMISSION_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const SUBMIT_MAX = Number(process.env.SUBMISSION_RATE_LIMIT_MAX) || 5;
const submitLog = new Map(); // ip -> timestamps of recent submissions

function isRateLimited(ip) {
    const now = Date.now();
    const recent = (submitLog.get(ip) || []).filter(t => now - t < SUBMIT_WINDOW_MS);
    if (recent.length >= SUBMIT_MAX) {
        submitLog.set(ip, recent);
        return true;
    }
    recent.push(now);
    submitLog.set(ip, recent);
    return false;
}

// Forget visitors with no recent submissions
setInterval(() => {
    const now = Date.now();
    for (const [ip, times] of submitLog) {
        if (times.every(t => now - t >= SUBMIT_WINDOW_MS)) submitLog.delete(ip);
    }
}, SUBMIT_WINDOW_MS).unref();

function sendJson(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
}

function handleSubmission(req, res, formType) {
    if (!FORM_TYPES.has(formType)) {
        sendJson(res, 404, { ok: false, error: 'Unknown form.' });
        return;
    }

    let size = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', chunk => {
        if (aborted) return;
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
            aborted = true;
            sendJson(res, 413, { ok: false, error: 'Submission is too large.' });
            req.destroy();
            return;
        }
        chunks.push(chunk);
    });

    req.on('end', () => {
        if (aborted) return;

        let data;
        try {
            data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch (e) {
            sendJson(res, 400, { ok: false, error: 'Invalid JSON.' });
            return;
        }

        const isFlatObject = data && typeof data === 'object' && !Array.isArray(data) &&
            Object.values(data).every(v => typeof v === 'string');
        const hasContent = isFlatObject && Object.values(data).some(v => v.trim() !== '');
        if (!hasContent) {
            sendJson(res, 400, { ok: false, error: 'Please fill in the form.' });
            return;
        }

        if (isRateLimited(req.socket.remoteAddress || 'unknown')) {
            sendJson(res, 429, { ok: false, error: 'Too many submissions. Please try again later.' });
            return;
        }

        const receivedAt = new Date().toISOString();
        const record = JSON.stringify({ receivedAt, data }) + '\n';
        fs.mkdir(SUBMISSIONS_DIR, { recursive: true }, mkdirErr => {
            if (mkdirErr) {
                console.error('Could not create submissions folder:', mkdirErr);
                sendJson(res, 500, { ok: false, error: 'Could not save your submission.' });
                return;
            }
            fs.appendFile(path.join(SUBMISSIONS_DIR, `${formType}.jsonl`), record, appendErr => {
                if (appendErr) {
                    console.error('Could not save submission:', appendErr);
                    sendJson(res, 500, { ok: false, error: 'Could not save your submission.' });
                    return;
                }
                console.log(`📝 New ${formType} submission saved.`);
                sendJson(res, 201, { ok: true });

                // Emails go out after the visitor already has their answer,
                // so a slow or failing mail server never blocks the form.
                sendSubmissionEmails(formType, data, receivedAt);
            });
        });
    });
}

const server = http.createServer((req, res) => {
    let cleanUrl;
    try {
        cleanUrl = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    } catch (e) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('400 Bad Request');
        return;
    }

    const apiMatch = cleanUrl.match(/^\/api\/([a-z-]+)\/?$/);
    if (apiMatch) {
        if (req.method !== 'POST') {
            res.writeHead(405, { 'Allow': 'POST', 'Content-Type': 'text/plain' });
            res.end('405 Method Not Allowed');
            return;
        }
        handleSubmission(req, res, apiMatch[1]);
        return;
    }

    let relativePath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    let filePath = path.join(PUBLIC_DIR, relativePath);

    // Never serve saved submissions, server code, dependencies or dotfiles (.env, .git, ...)
    const parts = path.relative(PUBLIC_DIR, filePath).split(path.sep);
    const isPrivate = PRIVATE_TOP_LEVEL.has(parts[0].toLowerCase()) ||
        parts.some(part => part.startsWith('.'));

    // Security check: ensure path is within PUBLIC_DIR
    if (!filePath.startsWith(PUBLIC_DIR) || isPrivate) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            // SPA fallback: try index.html if file doesn't exist
            const fallbackPath = path.join(PUBLIC_DIR, 'index.html');
            fs.readFile(fallbackPath, (fallbackErr, data) => {
                if (fallbackErr) {
                    res.writeHead(404, { 'Content-Type': 'text/plain' });
                    res.end('404 Not Found');
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(data);
            });
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, { 'Content-Type': contentType });
        fs.createReadStream(filePath).pipe(res);
    });
});

server.listen(PORT, () => {
    console.log(`\n==============================================`);
    console.log(`🚀 RiseIT Local Server is running!`);
    console.log(`🌐 Local URL: http://localhost:${PORT}`);
    console.log(`✉️  Email: ${describeEmailStatus()}`);
    console.log(`Press Ctrl+C to stop the server`);
    console.log(`==============================================\n`);
});
