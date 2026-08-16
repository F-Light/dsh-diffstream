// dsh-diffstream Host half: provides the git diff RPC used by the browser
// half's per-turn change summary. The browser half computes argument-level
// diffs on its own; this Host half supplies real git hunks when the working
// directory is a git repository, and silently reports `isGit: false`
// otherwise so the client falls back to argument diffs.
function apply(ctx) {
  const shell = ctx.get('shell');
  if (shell === undefined) return;

  // Parse unified diff text into structured hunks.
  function parseGitDiff(text) {
    const files = [];
    let cur = null;
    for (const rawLine of String(text ?? '').split('\n')) {
      if (rawLine.startsWith('diff --git ')) {
        const m = rawLine.match(/diff --git a\/(.*) b\/(.*)$/);
        const path = m ? m[2] : rawLine.slice(11);
        cur = { path, status: 'mod', hunks: [], adds: 0, dels: 0 };
        files.push(cur);
        continue;
      }
      if (cur === null) continue;
      if (rawLine.startsWith('+++') || rawLine.startsWith('---') || rawLine.startsWith('index ')) continue;
      if (rawLine.startsWith('@@')) {
        cur.hunks.push({ header: rawLine, lines: [] });
        continue;
      }
      const hunk = cur.hunks[cur.hunks.length - 1];
      if (!hunk) continue;
      if (rawLine.startsWith('+')) { cur.adds++; hunk.lines.push({ type: 'add', text: rawLine.slice(1) }); }
      else if (rawLine.startsWith('-')) { cur.dels++; hunk.lines.push({ type: 'del', text: rawLine.slice(1) }); }
      else if (rawLine.startsWith(' ')) { hunk.lines.push({ type: 'ctx', text: rawLine.slice(1) }); }
      else if (rawLine.startsWith('\\')) { /* no newline marker */ }
    }
    return files;
  }

  // Parse `git status --porcelain` into new/deleted file lists.
  function parsePorcelain(text) {
    const files = [];
    for (const line of String(text ?? '').split('\n')) {
      if (!line.trim()) continue;
      const xy = line.slice(0, 2);
      const path = line.slice(3).replace(/^"|"$/g, '');
      if (xy.startsWith('??')) files.push({ path, status: 'new' });
      else if (xy.includes('D')) files.push({ path, status: 'del' });
    }
    return files;
  }

  harness.handle('diffstream/git-status', async (args) => {
    const cwd = args && typeof args.cwd === 'string' && args.cwd ? args.cwd : undefined;
    try {
      const statusSpec = shell.resolve({ command: 'git status --porcelain', workdir: cwd, timeoutMs: 5000, stdoutMaxBytes: 2 * 1024 * 1024 });
      const status = await shell.run(statusSpec);
      if (status.exitCode !== 0) return { isGit: false, files: [] };
      const diffSpec = shell.resolve({ command: 'git diff --no-color --unified=3', workdir: cwd, timeoutMs: 5000, stdoutMaxBytes: 4 * 1024 * 1024 });
      const diff = await shell.run(diffSpec);
      const files = parseGitDiff(diff.stdout.text);
      const statusFiles = parsePorcelain(status.stdout.text);
      const byPath = new Map(files.map((f) => [f.path, f]));
      for (const sf of statusFiles) {
        const existing = byPath.get(sf.path);
        if (!existing) {
          const rec = { path: sf.path, status: sf.status, hunks: [], adds: 0, dels: 0 };
          byPath.set(sf.path, rec);
          files.push(rec);
        } else if (sf.status === 'del') {
          existing.status = 'del';
        }
      }
      return { isGit: true, files };
    } catch (e) {
      return { isGit: false, files: [] };
    }
  });
}

export { apply };
