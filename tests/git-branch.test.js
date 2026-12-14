"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const { tokenizeArgs, parseGitCommand } = require(path.join(REPO_ROOT, "core", "hooks", "shell-parser.js"));
const { resolveCurrentBranch } = require(path.join(REPO_ROOT, "core", "hooks", "git-branch.js"));
const { evaluateCommand } = require(path.join(REPO_ROOT, "core", "hooks", "git-guard.js"));

function makeFakeRepo(rootDir, headContent) {
  const gitDir = path.join(rootDir, ".git");
  fs.mkdirSync(gitDir, { recursive: true });
  fs.writeFileSync(path.join(gitDir, "HEAD"), headContent, "utf8");
  return rootDir;
}

describe("shell-parser parseGitCommand — repoDirs and gitDir extraction", () => {
  it("extracts -C <dir>, -C<dir>, and chained -C in order", () => {
    const parsed = parseGitCommand(tokenizeArgs("git -C repoA -CrepoB -C sub/c push"));
    assert.equal(parsed.subcmd, "push");
    assert.deepEqual(parsed.repoDirs, ["repoA", "repoB", "sub/c"]);
    assert.equal(parsed.gitDir, null);
  });

  it("extracts --git-dir <dir> and --git-dir=<dir> with last one winning", () => {
    const p1 = parseGitCommand(tokenizeArgs("git --git-dir /tmp/a/.git push"));
    assert.equal(p1.gitDir, "/tmp/a/.git");
    assert.deepEqual(p1.repoDirs, []);

    const p2 = parseGitCommand(tokenizeArgs("git --git-dir /tmp/a/.git --git-dir=/tmp/b/.git push"));
    assert.equal(p2.gitDir, "/tmp/b/.git");
  });

  it("returns empty repoDirs and null gitDir when omitted", () => {
    const parsed = parseGitCommand(tokenizeArgs("git push origin main"));
    assert.equal(parsed.subcmd, "push");
    assert.deepEqual(parsed.repoDirs, []);
    assert.equal(parsed.gitDir, null);
  });
});

describe("git-branch resolveCurrentBranch — pure fs resolution", () => {
  let tmpRoot;
  let mainRepo;
  let nestedSubdir;
  let featRepo;
  let detachedRepo;
  let nonGitDir;
  let worktreeRel;
  let worktreeAbs;
  let bareGitDir;

  before(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "git-branch-test-"));
    mainRepo = makeFakeRepo(path.join(tmpRoot, "main-repo"), "ref: refs/heads/main\n");
    nestedSubdir = path.join(mainRepo, "packages", "app", "src");
    fs.mkdirSync(nestedSubdir, { recursive: true });

    featRepo = makeFakeRepo(path.join(tmpRoot, "feat-repo"), "ref: refs/heads/feat/branch-guard\n");
    detachedRepo = makeFakeRepo(
      path.join(tmpRoot, "detached-repo"),
      "0123456789abcdef0123456789abcdef01234567\n"
    );
    nonGitDir = path.join(tmpRoot, "plain-dir");
    fs.mkdirSync(nonGitDir, { recursive: true });

    const wtStore = path.join(mainRepo, ".git", "worktrees", "wt-master");
    fs.mkdirSync(wtStore, { recursive: true });
    fs.writeFileSync(path.join(wtStore, "HEAD"), "ref: refs/heads/master\n", "utf8");

    worktreeRel = path.join(tmpRoot, "wt-rel");
    fs.mkdirSync(worktreeRel, { recursive: true });
    fs.writeFileSync(
      path.join(worktreeRel, ".git"),
      "gitdir: ../main-repo/.git/worktrees/wt-master\n",
      "utf8"
    );

    worktreeAbs = path.join(tmpRoot, "wt-abs");
    fs.mkdirSync(worktreeAbs, { recursive: true });
    fs.writeFileSync(path.join(worktreeAbs, ".git"), `gitdir: ${wtStore}\r\n`, "utf8");

    bareGitDir = path.join(tmpRoot, "bare.git");
    fs.mkdirSync(bareGitDir, { recursive: true });
    fs.writeFileSync(path.join(bareGitDir, "HEAD"), "ref: refs/heads/main\n", "utf8");
  });

  after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("resolves main from .git/HEAD and walks up from nested subdirs", () => {
    assert.equal(resolveCurrentBranch({ cwd: mainRepo }), "main");
    assert.equal(resolveCurrentBranch({ cwd: nestedSubdir }), "main");
  });

  it("resolves feature branch names with slashes", () => {
    assert.equal(resolveCurrentBranch({ cwd: featRepo }), "feat/branch-guard");
  });

  it("returns null for detached HEAD and non-git directories", () => {
    assert.equal(resolveCurrentBranch({ cwd: detachedRepo }), null);
    assert.equal(resolveCurrentBranch({ cwd: nonGitDir }), null);
  });

  it("resolves worktree .git files with relative and absolute gitdir targets", () => {
    assert.equal(resolveCurrentBranch({ cwd: worktreeRel }), "master");
    assert.equal(resolveCurrentBranch({ cwd: worktreeAbs }), "master");
  });

  it("applies chained repoDirs sequentially and respects gitDir", () => {
    const chainRoot = path.join(tmpRoot, "chain");
    const targetRepo = makeFakeRepo(path.join(chainRoot, "level1", "level2"), "ref: refs/heads/main\n");
    assert.ok(fs.existsSync(targetRepo));
    assert.equal(
      resolveCurrentBranch({ cwd: chainRoot, repoDirs: ["level1", "level2"] }),
      "main"
    );
    assert.equal(
      resolveCurrentBranch({ cwd: nonGitDir, gitDir: "../bare.git" }),
      "main"
    );
    assert.equal(
      resolveCurrentBranch({ cwd: nonGitDir, gitDir: bareGitDir }),
      "main"
    );
  });
});

describe("git-guard evaluateCommand — branch-aware push policy", () => {
  const onMain = { resolveBranch: () => "main" };
  const onMaster = { resolveBranch: () => "master" };
  const onFeature = { resolveBranch: () => "feat/safe" };
  const onDetached = { resolveBranch: () => null };

  it("requires force_ask for bare git push, remote-only push, and HEAD push on protected branches", () => {
    const cmds = [
      "git push",
      "git push origin",
      "git push -u origin",
      "git push --repo=origin",
      "git push origin HEAD",
      "git push origin HEAD:HEAD",
      "git push --repo=origin HEAD",
    ];
    for (const cmd of cmds) {
      const resMain = evaluateCommand(cmd, onMain);
      assert.equal(resMain.decision, "force_ask", `Expected force_ask on main for: ${cmd}`);
      assert.match(resMain.reason, /protected branch 'main'/);

      const resMaster = evaluateCommand(cmd, onMaster);
      assert.equal(resMaster.decision, "force_ask", `Expected force_ask on master for: ${cmd}`);
      assert.match(resMaster.reason, /protected branch 'master'/);
    }
  });

  it("allows bare/remote/HEAD push on feature branch or detached HEAD, and explicit non-protected refspec on main", () => {
    for (const cmd of ["git push", "git push origin", "git push origin HEAD", "git push --repo=origin"]) {
      assert.equal(evaluateCommand(cmd, onFeature).decision, "allow", `Expected allow on feat: ${cmd}`);
      assert.equal(evaluateCommand(cmd, onDetached).decision, "allow", `Expected allow on detached: ${cmd}`);
    }
    assert.equal(evaluateCommand("git push origin feat/safe", onMain).decision, "allow");
    assert.equal(evaluateCommand("git push origin HEAD:feat/safe", onMain).decision, "allow");
  });

  it("handles remote URL positionals (HTTPS and SCP SSH) as branch-aware push without misparsing as refspecs", () => {
    const urlPushCmds = [
      "git push https://github.com/org/repo.git",
      "git push git@github.com:org/repo.git",
      "git push ssh://git@github.com/org/repo.git",
      "git push git@github.com:main",
    ];
    for (const cmd of urlPushCmds) {
      const resMain = evaluateCommand(cmd, onMain);
      assert.equal(resMain.decision, "force_ask", `Expected force_ask on main for: ${cmd}`);
      assert.match(resMain.reason, /protected branch 'main'/);

      const resMaster = evaluateCommand(cmd, onMaster);
      assert.equal(resMaster.decision, "force_ask", `Expected force_ask on master for: ${cmd}`);
      assert.match(resMaster.reason, /protected branch 'master'/);

      assert.equal(evaluateCommand(cmd, onFeature).decision, "allow", `Expected allow on feat for: ${cmd}`);
    }
  });

  it("requires force_ask unconditionally for --all and --mirror even on feature branches", () => {
    for (const cmd of ["git push --all", "git push --all origin", "git push --mirror", "git push --mirror origin"]) {
      const res = evaluateCommand(cmd, onFeature);
      assert.equal(res.decision, "force_ask", `Expected force_ask for: ${cmd}`);
      assert.match(res.reason, /--all|--mirror/);
    }
  });

  it("ensures deny always beats force_ask (e.g. --all --force, --mirror -f, --all --no-verify, --all :main)", () => {
    const denied = [
      "git push --all --force",
      "git push --mirror -f",
      "git push --all --no-verify",
      "git push --all origin :main",
      "git push --all origin +feat",
      "git push --force",
      "git push -f origin",
    ];
    for (const cmd of denied) {
      const res = evaluateCommand(cmd, onMain);
      assert.equal(res.decision, "deny", `Expected deny for: ${cmd}, got ${JSON.stringify(res)}`);
    }
  });

  it("preserves numeric depth 2nd argument backward compatibility", () => {
    assert.equal(evaluateCommand("git push origin main", 0).decision, "force_ask");
    assert.equal(evaluateCommand("git reset --hard", 6).decision, "allow");
  });
});

describe("git-guard end-to-end — temp repos with -C, --git-dir, wrappers, and CLI payload.cwd", () => {
  const agyHook = path.join(REPO_ROOT, ".agents", "hooks", "pre-tool-use.js");
  const coreGuard = path.join(REPO_ROOT, "core", "hooks", "git-guard.js");
  let tmpRoot;
  let mainRepo;
  let featRepo;
  let bareMain;

  before(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "git-guard-e2e-"));
    mainRepo = makeFakeRepo(path.join(tmpRoot, "nested", "main-repo"), "ref: refs/heads/main\n");
    featRepo = makeFakeRepo(path.join(tmpRoot, "feat-repo"), "ref: refs/heads/feat/ok\n");
    bareMain = path.join(tmpRoot, "bare-main.git");
    fs.mkdirSync(bareMain, { recursive: true });
    fs.writeFileSync(path.join(bareMain, "HEAD"), "ref: refs/heads/main\n", "utf8");
  });

  after(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("detects protected branch via chained -C, attached -C, --git-dir, and shell wrapper", () => {
    assert.equal(evaluateCommand("git -C nested -C main-repo push", { cwd: tmpRoot }).decision, "force_ask");
    assert.equal(evaluateCommand(`git -C"${mainRepo}" push`, { cwd: featRepo }).decision, "force_ask");
    assert.equal(evaluateCommand(`git --git-dir "${bareMain}" push`, { cwd: featRepo }).decision, "force_ask");
    assert.equal(evaluateCommand(`git --git-dir="${bareMain}" push`, { cwd: featRepo }).decision, "force_ask");
    assert.equal(evaluateCommand('bash -c "git push"', { cwd: mainRepo }).decision, "force_ask");
    assert.equal(evaluateCommand("git -C feat-repo push", { cwd: tmpRoot }).decision, "allow");
  });

  it("Antigravity hook uses payload.cwd and payload.workspacePaths for branch-aware git push", () => {
    const mainCwdProc = spawnSync(process.execPath, [agyHook], {
      input: JSON.stringify({ cwd: mainRepo, toolCall: { args: { CommandLine: "git push" } } }),
      encoding: "utf8",
    });
    assert.equal(mainCwdProc.status, 0);
    assert.equal(JSON.parse(mainCwdProc.stdout.trim()).decision, "force_ask");

    const wsProc = spawnSync(process.execPath, [agyHook], {
      input: JSON.stringify({ workspacePaths: [mainRepo], toolCall: { args: { CommandLine: "git push origin" } } }),
      encoding: "utf8",
    });
    assert.equal(wsProc.status, 0);
    assert.equal(JSON.parse(wsProc.stdout.trim()).decision, "force_ask");

    const featProc = spawnSync(process.execPath, [agyHook], {
      input: JSON.stringify({ cwd: featRepo, toolCall: { args: { CommandLine: "git push" } } }),
      encoding: "utf8",
    });
    assert.equal(featProc.status, 0);
    assert.equal(JSON.parse(featProc.stdout.trim()).decision, "allow");
  });

  it("Claude CLI mode uses payload.cwd for branch-aware git push", () => {
    const mainProc = spawnSync(process.execPath, [coreGuard, "--claude"], {
      input: JSON.stringify({ cwd: mainRepo, tool_input: { command: "git push" } }),
      encoding: "utf8",
    });
    assert.equal(mainProc.status, 2);
    assert.match(mainProc.stderr, /protected branch 'main'/);

    const featProc = spawnSync(process.execPath, [coreGuard, "--claude"], {
      input: JSON.stringify({ cwd: featRepo, tool_input: { command: "git push" } }),
      encoding: "utf8",
    });
    assert.equal(featProc.status, 0);
  });
});
