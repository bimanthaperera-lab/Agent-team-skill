"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const { evaluateCommand } = require(path.join(REPO_ROOT, "core", "hooks", "git-guard.js"));

describe("git-guard evaluateCommand — destructive & bypass cases (deny)", () => {
  const deniedCommands = [
    // Destructive reset & clean
    "git reset --hard",
    "git reset --hard HEAD~1",
    "git clean -f",
    "git clean -fd",
    "git clean --force",
    // Checkout & restore (including quoted dot bypasses & --force)
    "git checkout -- .",
    "git checkout .",
    'git checkout -- "."',
    'git checkout -- "./"',
    "git checkout -f",
    "git checkout --force main",
    "git restore .",
    'git restore "."',
    'git restore --staged "./"',
    // Force push, hook bypass, refspec force push & protected branch deletion
    "git push --force",
    "git push -f origin feat",
    "git push --force-with-lease origin feat",
    "git push -uf origin feat",
    "git push --no-verify origin feat",
    "git push origin +main",
    "git push origin +HEAD:feat",
    "git push origin :main",
    "git push --delete origin main",
    // Commit history rewrite & hook bypass
    "git commit --amend",
    'git commit --no-verify -m "x"',
    'git commit -n -m "x"',
    'git commit -nm "x"',
    'git commit -anm "x"',
    // Branch force-delete, rebase & stash drop/clear
    "git branch -D old-branch",
    "git branch -df old-branch",
    "git branch --delete --force old-branch",
    "git rebase main",
    "git stash drop",
    "git stash clear",
    // Blind staging & .env secrets
    "git add .",
    "git add ./",
    'git add "."',
    'git add "./"',
    "git add -- .",
    "git add -A",
    "git add --all",
    "git add .env",
    'git add ".env"',
    "git add .env.local",
    "git add apps/web/.env.production",
    "git add .env*",
    // Global flags, prefixes, wrappers, quoted flags & command substitutions
    "git -C repo reset --hard",
    'git "-C" repo reset --hard',
    "git -ckey=val reset --hard",
    'git reset "--hard"',
    'git push "-f" origin feat',
    'git add "-A"',
    'git commit "--no-verify" -m "x"',
    'git commit "--amend"',
    'git branch "-D" old-branch',
    'git clean "-fd"',
    'git commit -S --no-verify -m "x"',
    "git commit -S --amend",
    "git checkout -t -f origin/main",
    "git checkout -t .",
    "git push origin main +feat",
    "git push origin main :master",
    "env FOO=1 git reset --hard",
    "env -u BAR git reset --hard",
    "timeout 10 git reset --hard",
    'bash -c "git reset --hard"',
    'cmd /c "git add ."',
    'cmd /c "echo ok & git add ."',
    'powershell -NoProfile -Command "git reset --hard"',
    "powershell -c git reset --hard",
    "pwsh -NoProfile -c git push -f",
    "& git reset --hard",
    "(git reset --hard)",
    "(echo ok && git reset --hard)",
    "(git reset --hard && echo ok)",
    "echo ok & git reset --hard",
    "echo $(git reset --hard)",
    "echo `git clean -fd`",
    'git status && git add "."',
    "echo ok; git push -f",
  ];

  for (const cmd of deniedCommands) {
    it(`denies: ${cmd}`, () => {
      const res = evaluateCommand(cmd);
      assert.equal(res.decision, "deny", `Expected deny for: ${cmd}, got ${JSON.stringify(res)}`);
      assert.ok(res.reason && res.reason.length > 0, "Expected non-empty reason");
    });
  }
});

describe("git-guard evaluateCommand — direct push to protected branch (force_ask)", () => {
  const forceAskCommands = [
    "git push origin main",
    "git push -u origin master",
    "git push origin HEAD:main",
    "git push origin feat:refs/heads/main",
    "git push --repo=origin main",
  ];

  for (const cmd of forceAskCommands) {
    it(`requires force_ask: ${cmd}`, () => {
      const res = evaluateCommand(cmd);
      assert.equal(res.decision, "force_ask", `Expected force_ask for: ${cmd}, got ${JSON.stringify(res)}`);
      assert.ok(res.reason && res.reason.length > 0, "Expected non-empty reason");
    });
  }
});

describe("git-guard evaluateCommand — safe commands (allow, zero false positives)", () => {
  const safeOpts = { resolveBranch: () => "feat/safe-branch" };
  const allowedCommands = [
    "git status",
    "git diff",
    "git log -n 5",
    "git branch -d merged-feature",
    "git push",
    "git push -u origin feature-branch",
    "git push origin feature-main",
    "git checkout src/app.ts",
    "git checkout -b feat/new-branch",
    "git restore src/app.ts",
    "git add src/app.ts .env.example .env.sample .env.template .gitignore",
    'git commit -m "docs: mention git reset --hard, --no-verify, -n, ; and |"',
    'git commit -m "--no-verify"',
    "git commit -mfixname",
    "git status 2>&1",
    'bash -c "git status" _ "git reset --hard"',
    'powershell -NoProfile -Command git commit -m "docs: ; git reset --hard"',
    'powershell -NoProfile -c git commit -m "docs: ; git reset --hard"',
    'cmd /c echo "a; git reset --hard"',
    "npm test",
    "node scripts/verify.js",
  ];

  for (const cmd of allowedCommands) {
    it(`allows: ${cmd}`, () => {
      const res = evaluateCommand(cmd, safeOpts);
      assert.equal(res.decision, "allow", `Expected allow for: ${cmd}, got ${JSON.stringify(res)}`);
    });
  }
});

describe("end-to-end hook CLI contracts", () => {
  const agyHook = path.join(REPO_ROOT, ".agents", "hooks", "pre-tool-use.js");
  const coreGuard = path.join(REPO_ROOT, "core", "hooks", "git-guard.js");

  it("Antigravity hook emits strict protojson and exit 0 for allow/deny/force_ask/malformed", () => {
    const cases = [
      { input: JSON.stringify({ toolCall: { args: { CommandLine: "git status" } } }), expected: "allow" },
      { input: JSON.stringify({ toolCall: { args: { CommandLine: 'git add "."' } } }), expected: "deny" },
      { input: JSON.stringify({ toolCall: { args: { CommandLine: "git push origin main" } } }), expected: "force_ask" },
      { input: "{not-valid-json", expected: "allow" },
    ];

    for (const tc of cases) {
      const proc = spawnSync(process.execPath, [agyHook], { input: tc.input, encoding: "utf8" });
      assert.equal(proc.status, 0, `Antigravity hook must exit 0; stderr=${proc.stderr}`);
      const parsed = JSON.parse(proc.stdout.trim());
      assert.equal(parsed.decision, tc.expected);
      if (tc.expected !== "allow") {
        assert.ok(typeof parsed.reason === "string" && parsed.reason.length > 0);
      }
    }
  });

  it("Claude Code CLI mode exits 0 on allow and 2 with stderr on deny/force_ask", () => {
    const ok = spawnSync(process.execPath, [coreGuard, "--claude"], {
      input: JSON.stringify({ tool_input: { command: "git status" } }),
      encoding: "utf8",
    });
    assert.equal(ok.status, 0);

    for (const blockedCmd of ["git reset --hard", "git push origin main"]) {
      const res = spawnSync(process.execPath, [coreGuard, "--claude"], {
        input: JSON.stringify({ tool_input: { command: blockedCmd } }),
        encoding: "utf8",
      });
      assert.equal(res.status, 2, `Expected exit 2 for ${blockedCmd}`);
      assert.match(res.stderr, /Blocked/i);
    }
  });
});
