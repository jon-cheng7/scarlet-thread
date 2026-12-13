// The dev server's extras: /dev, the editor for my own entries, and the save endpoint
// behind it. Neither exists in the public build

import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { promisify } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { defineConfig, type Plugin } from 'vite';

const run = promisify(execFile);

/** the files the editor may write, by name */
const files: Record<string, string> = { events: 'data/mine/events.json' };

/** what a save says back: whether it went in, and the build's report */
type Saved = { ok: boolean; log: string };

const body = async (req: IncomingMessage): Promise<string> => {
    let text = '';
    for await (const chunk of req) text += String(chunk);
    return text;
};

/** whether a request comes from this computer, not another device on the network */
const local = (req: IncomingMessage): boolean =>
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
        req.socket.remoteAddress ?? '',
    );

const send = (res: ServerResponse, status: number, data: unknown): void => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(data));
};

/** write a file and rebuild the data. If the build finds problems, the file goes back as it was */
const save = async (path: string, entries: unknown[]): Promise<Saved> => {
    const before = await readFile(path, 'utf8').catch(() => '[]\n');
    const options = { ...(await resolveConfig(path)), filepath: path };
    await writeFile(path, await format(JSON.stringify(entries), options));
    try {
        const { stdout } = await run(process.execPath, [
            'scripts/build-data.ts',
        ]);
        return { ok: true, log: stdout };
    } catch (e) {
        await writeFile(path, before);
        const { stderr, stdout } = e as { stderr?: string; stdout?: string };
        return { ok: false, log: stderr || stdout || String(e) };
    }
};

const editor = (): Plugin => {
    // one save at a time, so two builds never race
    let queue = Promise.resolve();
    return {
        name: 'st-editor',
        apply: 'serve',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const url = req.url ?? '';
                const page = /^\/dev\/?(\?.*)?$/.exec(url);
                if (page) {
                    req.url = `/dev.html${page[1] ?? ''}`;
                    return next();
                }
                const name = /^\/dev\/api\/(\w+)$/.exec(url)?.[1];
                const path = name && files[name];
                if (!path) return next();
                if (req.method === 'GET') {
                    readFile(path, 'utf8').then(
                        (text) => {
                            res.setHeader('Content-Type', 'application/json');
                            res.end(text);
                        },
                        () => send(res, 200, []),
                    );
                    return;
                }
                // a phone on the network may look, but only this computer saves
                if (req.method === 'PUT' && !local(req))
                    return send(res, 403, {
                        ok: false,
                        log: 'saves only from this computer',
                    });
                if (req.method !== 'PUT')
                    return send(res, 405, {
                        ok: false,
                        log: 'GET or PUT only',
                    });
                queue = queue.then(async () => {
                    try {
                        const entries: unknown = JSON.parse(await body(req));
                        if (!Array.isArray(entries))
                            send(res, 400, { ok: false, log: 'not a list' });
                        else send(res, 200, await save(path, entries));
                    } catch (e) {
                        send(res, 400, { ok: false, log: String(e) });
                    }
                });
            });
        },
    };
};

export default defineConfig({
    plugins: [editor()],
    // a save rewrites these; the editor reloads what it needs itself
    server: { watch: { ignored: ['**/data/**', '**/public/data/**'] } },
});
