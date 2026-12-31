import { execFile, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { devNull } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';

const usage = `usage: just verify [--candidate REV] [--host HOST] [--port PORT]
                   [--output-dir DIR] [--public-build-info-url URL] [--reuse-deps]
候选提交默认取 HEAD。默认访问 \${VERIFY_HOST:-127.0.0.1}:\${VERIFY_PORT:-4176}。
证据写入 \${VERIFY_OUTPUT_DIR:-test-results/preview-verify} 下的独立运行目录。
--reuse-deps 跳过 npm ci，使用工作区现有的依赖。
可用 VERIFY_CHROMIUM_EXECUTABLE 指定已有的 Chromium 可执行文件。`;

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const curl = promisify(execFile);

function commit(revision) {
  if (/^[0-9a-f]{40}$/i.test(revision)) return revision.toLowerCase();
  const result = git('rev-parse', '--verify', '--end-of-options', `${revision}^{commit}`);
  if (result.status === 0) return result.stdout.trim();
  throw new Error(`无法解析 Git 提交 ${revision}`);
}

function settings(options) {
  const host = options.host ?? process.env.VERIFY_HOST ?? '127.0.0.1';
  const port = options.port ?? process.env.VERIFY_PORT ?? '4176';
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error(`无效的预览端口 ${port}`);
  }
  if (!host || /[/@?#\\\s]/.test(host)) throw new Error(`无效的预览主机 ${host}`);
  const authority = isIP(host) === 6 ? `[${host}]` : host;
  const baseUrl = new URL(`http://${authority}:${port}/`);
  const output = resolve(options['output-dir'] ?? process.env.VERIFY_OUTPUT_DIR ?? 'test-results/preview-verify');
  if (git('check-ignore', '--quiet', '--', `${output}/`).status !== 0) {
    throw new Error(`输出目录必须位于本工作区内且被 Git 忽略：${output}`);
  }
  const publicInput = options['public-build-info-url'];
  const publicUrl = publicInput === undefined ? null : new URL(publicInput);
  if (publicUrl && (!['http:', 'https:'].includes(publicUrl.protocol) || publicUrl.username || publicUrl.password)) {
    throw new Error('公开构建信息 URL 必须使用无认证信息的 HTTP 或 HTTPS');
  }
  return { baseUrl, output, publicUrl, candidate: commit(options.candidate ?? 'HEAD') };
}

function result(exitCode, details = {}) {
  return { status: exitCode === 0 ? 'pass' : 'fail', exitCode, ...details };
}

function build(logPath, reuseDeps) {
  const log = openSync(logPath, 'w');
  function run(...args) {
    writeFileSync(log, `$ npm ${args.join(' ')}\n`);
    const command = spawnSync('npm', args, { stdio: ['ignore', log, log] });
    const exitCode = command.status ?? (command.error?.code === 'ENOENT' ? 127 : 1);
    writeFileSync(log, `\n退出码 ${exitCode}\n`);
    return result(exitCode, {
      ...(command.error && { error: command.error.message }),
      ...(command.signal && { signal: command.signal }),
    });
  }
  try {
    const npmCi = reuseDeps
      ? { status: 'skipped', exitCode: null, reason: '使用工作区现有依赖' }
      : run('ci');
    const npmCheck = reuseDeps || npmCi.exitCode === 0
      ? run('run', 'check')
      : { status: 'skipped', exitCode: null, reason: 'npm ci 失败' };
    return result(npmCheck.exitCode ?? npmCi.exitCode, { npmCi, npmCheck, logPath });
  } finally {
    closeSync(log);
  }
}

async function probe(url, candidate) {
  const details = { url: url.href, httpStatus: null, curlExitCode: 0 };
  if (candidate !== undefined) Object.assign(details, { candidate, appCommit: null });
  try {
    const { stdout } = await curl('curl', [
      '-q', '--silent', '--show-error', '--globoff', '--connect-timeout', '6', '--max-time', '12',
      '--header', 'Cache-Control: no-cache', '--write-out', '\n%{http_code}',
      ...(candidate === undefined ? ['--output', devNull] : []),
      '--', url.href,
    ]);
    const statusStart = stdout.lastIndexOf('\n');
    details.httpStatus = Number(stdout.slice(statusStart + 1)) || null;
    if (details.httpStatus !== 200) throw new Error(`要求 HTTP 200，实际为 ${details.httpStatus}`);
    if (candidate !== undefined) {
      const payload = JSON.parse(stdout.slice(0, statusStart));
      details.appCommit = typeof payload?.appCommit === 'string' ? payload.appCommit : null;
      details.worktreeDirty = payload.worktreeDirty;
      details.sourceFingerprint = payload.sourceFingerprint ?? null;
      if (!/^[0-9a-f]{40}$/i.test(details.appCommit ?? '')) {
        throw new Error('build-info.json 缺少有效的 appCommit');
      }
      if (details.appCommit.toLowerCase() !== candidate) {
        throw new Error(`候选提交 ${candidate}，在线 appCommit ${details.appCommit}`);
      }
      if (details.worktreeDirty !== false) throw new Error('在线工作区包含未提交改动或缺少清洁状态');
      if (!/^[a-f0-9]{64}$/i.test(details.sourceFingerprint ?? '')) throw new Error('在线构建缺少有效的源码指纹');
    }
    return result(0, details);
  } catch (error) {
    details.curlExitCode = Number.isInteger(error.code) ? error.code : error.code === 'ENOENT' ? 127 : 0;
    return result(details.curlExitCode || 1, { ...details, error: error.stderr?.trim() || error.message });
  }
}

async function probePublic(url, candidate) {
  if (!url) return { status: 'skipped', exitCode: null };
  let attempts = 1;
  let check = await probe(url, candidate);
  while (attempts < 3 && [7, 28, 56].includes(check.curlExitCode)) {
    attempts += 1;
    check = await probe(url, candidate);
  }
  return { ...check, attempts };
}

async function captureMf(page, path) {
  await page.locator('#atlasMfDiagram svg').waitFor();
  await page.locator('#atlasMfCoefficientRows tr[data-key]').first().waitFor();
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const clip = await page.locator('#atlasHyperfineMfModule, #atlasMfPanel, #atlasMfCoefficients')
    .evaluateAll(elements => {
      if (elements.length !== 3) throw new Error('mF 模块标题、图或系数表缺失');
      const boxes = elements.map(element => element.getBoundingClientRect());
      const left = Math.floor(Math.min(...boxes.map(box => box.left)) + scrollX);
      const top = Math.floor(Math.min(...boxes.map(box => box.top)) + scrollY);
      const right = Math.ceil(Math.max(...boxes.map(box => box.right)) + scrollX);
      const bottom = Math.ceil(Math.max(...boxes.map(box => box.bottom)) + scrollY);
      return { x: left, y: top, width: right - left, height: bottom - top };
    });
  await page.screenshot({ path, clip, fullPage: true, animations: 'disabled' });
}

async function screenshots(baseUrl, directory) {
  const targets = [
    { name: 'home', fragment: '', capture: (page, path) => page.screenshot({ path, animations: 'disabled' }) },
    {
      name: 'atlas', fragment: '#secLevel',
      capture: async (page, path) => {
        await page.locator('#levelDiagram .transition-line').first().waitFor();
        await page.locator('#atlasViewport').screenshot({ path, animations: 'disabled' });
      },
    },
    { name: 'mf', fragment: '#atlasHyperfineMfModule', capture: captureMf },
  ];
  const evidence = {};
  let browser;
  let launchError;
  try {
    const { chromium } = await import('@playwright/test');
    const executablePath = process.env.VERIFY_CHROMIUM_EXECUTABLE || undefined;
    browser = await chromium.launch({ executablePath, timeout: 15_000 });
  } catch (error) {
    launchError = error.code === 'ERR_MODULE_NOT_FOUND'
      ? `仓库的 Playwright 不可用，请查看 npm ci 日志。${error.message}`
      : `无法启动 Chromium，请检查已有浏览器及其运行库，或设置 VERIFY_CHROMIUM_EXECUTABLE。${error.message}`;
  }

  try {
    for (const { name, fragment, capture } of targets) {
      const url = new URL(fragment, baseUrl).href;
      const path = join(directory, `${name}.png`);
      let page;
      try {
        if (!browser) throw new Error(launchError);
        page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
        page.setDefaultTimeout(15_000);
        const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
        if (response?.status() !== 200) throw new Error(`浏览器加载失败，HTTP ${response?.status() ?? '未知'}`);
        await page.locator('html[data-app-ready="true"]').waitFor({ state: 'attached' });
        await capture(page, path);
        evidence[name] = result(0, { url, path });
      } catch (error) {
        evidence[name] = result(1, { url, path: null, error: error.message });
      } finally {
        await page?.close();
      }
    }
  } finally {
    await browser?.close();
  }
  return evidence;
}

function summary(report, jsonPath) {
  const describe = item => item.status === 'pass' ? '通过' : '失败';
  const failure = item => item.error ? `，${item.error.split('\n')[0]}` : '';
  const version = (label, item) => item.status === 'skipped'
    ? `- ${label} · 未指定公开构建信息 URL`
    : `- ${label} · ${describe(item)}，appCommit ${item.appCommit ?? '未读取'}（${item.url}）${failure(item)}`;
  const http = (label, item) => `- ${label} · ${describe(item)}，HTTP ${item.httpStatus ?? '未收到响应'}（${item.url}）${failure(item)}`;
  const screenshot = (label, item) => `- ${label} · ${item.path ?? `失败${failure(item)}`}`;
  const { build, reachability, versions, screenshots } = report;
  return [
    `¹⁷¹Yb 数据库预览验收${describe(report)}（退出码 ${report.exitCode}，${report.finishedAt}）`,
    '',
    `- 候选提交 \`${report.candidate}\`，工作区 HEAD \`${report.workspaceHead}\``,
    `- 构建与测试 · ${describe(build)}，npm ci ${build.npmCi.exitCode ?? build.npmCi.reason}，npm run check ${build.npmCheck.exitCode ?? '未运行'}（${build.logPath}）`,
    http('首页', reachability.home),
    http('原子图谱 #secLevel', reachability.atlas),
    version('本地版本', versions.local),
    version('公开版本', versions.public),
    screenshot('首页截图', screenshots.home),
    screenshot('原子图谱截图', screenshots.atlas),
    screenshot('mF 通道模块截图', screenshots.mf),
    `- JSON 汇总 · ${jsonPath}`,
  ].join('\n') + '\n';
}

async function main() {
  const { values: options } = parseArgs({
    options: {
      candidate: { type: 'string' },
      host: { type: 'string' },
      port: { type: 'string' },
      'output-dir': { type: 'string' },
      'public-build-info-url': { type: 'string' },
      'reuse-deps': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (options.help) {
    console.log(usage);
    return 0;
  }

  const { baseUrl, output, publicUrl, candidate } = settings(options);
  const startedAt = new Date().toISOString();
  const workspaceHead = commit('HEAD');
  mkdirSync(output, { recursive: true });
  const directory = mkdtempSync(join(output, `${startedAt.replaceAll(':', '-')}-`));
  const buildResult = build(join(directory, 'npm-check.log'), options['reuse-deps']);
  const [home, atlas, local, publicVersion] = await Promise.all([
    probe(baseUrl),
    probe(new URL('#secLevel', baseUrl)),
    probe(new URL('build-info.json', baseUrl), candidate),
    probePublic(publicUrl, candidate),
  ]);
  const images = await screenshots(baseUrl, directory);
  const checks = [buildResult, home, atlas, local, publicVersion, ...Object.values(images)];
  const exitCode = checks.some(check => check.status === 'fail') ? 1 : 0;
  const report = {
    schemaVersion: 1,
    ...result(exitCode),
    startedAt,
    finishedAt: new Date().toISOString(),
    candidate,
    workspaceHead,
    build: buildResult,
    reachability: { home, atlas },
    versions: { local, public: publicVersion },
    screenshots: images,
  };
  const jsonPath = join(directory, 'summary.json');
  const text = summary(report, jsonPath);
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(join(directory, 'summary.txt'), text);
  process.stdout.write(text);
  return exitCode;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
