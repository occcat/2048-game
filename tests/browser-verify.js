const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 4173;
const ROOT = path.resolve(__dirname, '..');
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8'
};

function startServer() {
    let resolveResult;
    const resultPromise = new Promise((resolve) => { resolveResult = resolve; });

    const server = http.createServer((req, res) => {
        if (req.url === '/verify-result' && req.method === 'POST') {
            let body = '';
            req.on('data', (chunk) => { body += chunk.toString(); });
            req.on('end', () => {
                resolveResult(body);
                res.writeHead(200, { 'Content-Type': 'text/plain' });
                res.end('ok');
            });
            return;
        }

        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const filePath = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
        if (!filePath.startsWith(ROOT)) {
            res.writeHead(403);
            res.end();
            return;
        }
        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404);
                res.end('not found');
                return;
            }
            res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'text/plain' });
            res.end(data);
        });
    });

    return new Promise((resolve) => {
        server.listen(PORT, '127.0.0.1', () => resolve({ server, resultPromise }));
    });
}

async function main() {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), '2048-chrome-'));
    const { server, resultPromise } = await startServer();
    const chrome = process.env.CHROME_PATH || 'google-chrome';
    const child = spawn(chrome, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        `--user-data-dir=${userDataDir}`,
        `http://127.0.0.1:${PORT}/tests/browser-harness.html`
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('browser verify timed out\n' + stderr.slice(-1500))), 20000);
    });

    try {
        const report = await Promise.race([resultPromise, timeout]);
        console.log(report);
        if (!report.includes('BROWSER_VERIFY_OK')) {
            process.exitCode = 1;
        }
    } finally {
        child.kill('SIGKILL');
        server.close();
        try {
            fs.rmSync(userDataDir, { recursive: true, force: true });
        } catch (err) {
            // Chrome 可能尚未完全退出，忽略临时目录清理失败
        }
    }
}

main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
});
