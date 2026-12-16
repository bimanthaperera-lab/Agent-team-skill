"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const SYNC_SCRIPT = path.join(REPO_ROOT, "scripts", "sync.js");

const {
  MANAGED_CLAUDE_HOOK_SCRIPTS,
  mergeAntigravityHooksConfig,
  mergeClaudeSettings,
  mergeJsonFile,
} = require(path.join(REPO_ROOT, "scripts", "lib", "json-merge.js"));

const { runSync, parseArgs, generateGlobalCoreRule } = require(SYNC_SCRIPT);

const SAMPLE_CLAUDE_TEMPLATE = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, ".claude", "settings.json"), "utf8")
);
const SAMPLE_AGY_HOOKS = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, ".agents", "hooks.json"), "utf8")
);
const SILENT_LOGGER = { log: () => {}, warn: () => {} };

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function assertLfOnly(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  assert.equal(text.includes("\r"), false, `Expected LF-only in ${filePath}`);
  if (text.length > 0) assert.equal(text.endsWith("\n"), true, `Expected trailing LF in ${filePath}`);
}

describe("json-merge — mergeAntigravityHooksConfig", () => {
  it("preserves unrelated keys and deep-clones upserted source keys", () => {
    const dest = { "custom-hook": { PreToolUse: [{ matcher: "foo" }] } };
    const merged = mergeAntigravityHooksConfig(SAMPLE_AGY_HOOKS, dest);

    assert.deepEqual(merged["custom-hook"], dest["custom-hook"]);
    assert.deepEqual(
      merged["agent-team-git-and-secrets-guard"],
      SAMPLE_AGY_HOOKS["agent-team-git-and-secrets-guard"]
    );
    assert.notEqual(
      merged["agent-team-git-and-secrets-guard"],
      SAMPLE_AGY_HOOKS["agent-team-git-and-secrets-guard"]
    );
    assert.equal(dest["agent-team-git-and-secrets-guard"], undefined);
  });
});

describe("json-merge — mergeClaudeSettings", () => {
  it("exports MANAGED_CLAUDE_HOOK_SCRIPTS contract", () => {
    assert.deepEqual(MANAGED_CLAUDE_HOOK_SCRIPTS, ["pre-tool-use.sh", "file-guard.sh", "stop.sh"]);
  });

  it("merges project mode hooks while preserving unrelated keys and user hooks", () => {
    const dest = {
      model: "claude-sonnet",
      permissions: { allow: ["Read"] },
      hooks: {
        Notification: [{ hooks: [{ type: "command", command: "echo notify" }] }],
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "bash .claude/hooks/user-check.sh" }] }],
        Stop: [{ hooks: [{ type: "command", command: "bash .claude/hooks/user-stop.sh" }] }],
      },
    };

    const merged = mergeClaudeSettings(SAMPLE_CLAUDE_TEMPLATE, dest, { globalMode: false });

    assert.equal(merged.model, "claude-sonnet");
    assert.deepEqual(merged.permissions, { allow: ["Read"] });
    assert.equal(merged.hooks.Notification.length, 1);
    assert.deepEqual(merged.hooks.PreToolUse.map((e) => e.hooks[0].command), [
      "bash .claude/hooks/user-check.sh",
      "bash .claude/hooks/pre-tool-use.sh",
      "bash .claude/hooks/file-guard.sh",
    ]);
    assert.deepEqual(merged.hooks.Stop.map((e) => e.hooks[0].command), [
      "bash .claude/hooks/user-stop.sh",
      "bash .claude/hooks/stop.sh",
    ]);
  });

  it("rewrites managed commands with quoted $HOME in globalMode and is idempotent", () => {
    const existing = {
      theme: "dark",
      hooks: {
        PreToolUse: [
          { matcher: "Bash", hooks: [{ type: "command", command: "bash .claude/hooks/pre-tool-use.sh" }] },
          { matcher: "Bash", hooks: [{ type: "command", command: "bash ~/my-custom-hook.sh" }] },
        ],
        Stop: [{ hooks: [{ type: "command", command: "bash .claude/hooks/stop.sh" }] }],
      },
    };

    const first = mergeClaudeSettings(SAMPLE_CLAUDE_TEMPLATE, existing, { globalMode: true });
    const second = mergeClaudeSettings(SAMPLE_CLAUDE_TEMPLATE, first, { globalMode: true });

    assert.deepEqual(second, first);
    assert.equal(second.theme, "dark");
    assert.deepEqual(second.hooks.PreToolUse.map((e) => e.hooks[0].command), [
      'bash "$HOME/.claude/hooks/pre-tool-use.sh"',
      "bash ~/my-custom-hook.sh",
      'bash "$HOME/.claude/hooks/file-guard.sh"',
    ]);
    assert.deepEqual(second.hooks.Stop.map((e) => e.hooks[0].command), [
      'bash "$HOME/.claude/hooks/stop.sh"',
    ]);
  });
});

describe("json-merge — mergeJsonFile", () => {
  it("creates missing file with parent dirs and LF-only 2-space JSON, then merges cleanly", () => {
    withTempDir("sync-json-merge-", (tmpDir) => {
      const target = path.join(tmpDir, "nested", "settings.json");

      assert.equal(mergeJsonFile(target, (d) => ({ ...d, a: 1 })).status, "created");
      assertLfOnly(target);
      assert.deepEqual(JSON.parse(fs.readFileSync(target, "utf8")), { a: 1 });

      assert.equal(mergeJsonFile(target, (d) => ({ ...d, b: 2 })).status, "merged");
      assertLfOnly(target);
      assert.deepEqual(JSON.parse(fs.readFileSync(target, "utf8")), { a: 1, b: 2 });
    });
  });

  it("safely skips malformed JSON and non-object roots without modifying files", () => {
    withTempDir("sync-json-bad-", (tmpDir) => {
      const warnings = [];
      const logger = { warn: (msg) => warnings.push(msg) };

      for (const [name, raw] of [
        ["malformed.json", "{ invalid json"],
        ["array.json", "[1, 2, 3]\n"],
        ["null.json", "null\n"],
        ["primitive.json", '"hello"\n'],
      ]) {
        const filePath = path.join(tmpDir, name);
        writeFile(filePath, raw);
        const res = mergeJsonFile(filePath, (d) => ({ ...d, ok: true }), { logger });
        assert.equal(res.status, "skipped", `Expected skipped for ${name}`);
        assert.ok(typeof res.reason === "string" && res.reason.length > 0);
        assert.equal(fs.readFileSync(filePath, "utf8"), raw);
      }
      assert.equal(warnings.length, 4);
    });
  });
});

describe("sync — parseArgs & generateGlobalCoreRule", () => {
  it("parses repo, global, project (space and =), and help flags", () => {
    assert.deepEqual(parseArgs([]), { mode: "repo", targetDir: null, help: false });
    assert.deepEqual(parseArgs(["--global"]), { mode: "global", targetDir: null, help: false });
    assert.deepEqual(parseArgs(["--project", "/tmp/proj"]), { mode: "project", targetDir: "/tmp/proj", help: false });
    assert.deepEqual(parseArgs(["--project=/tmp/proj2"]), { mode: "project", targetDir: "/tmp/proj2", help: false });
    assert.equal(parseArgs(["-h"]).help, true);
    assert.equal(parseArgs(["--help"]).help, true);
  });

  it("rejects invalid CLI argument combinations", () => {
    assert.throws(() => parseArgs(["--project"]));
    assert.throws(() => parseArgs(["--project="]));
    assert.throws(() => parseArgs(["--unknown"]));
    assert.throws(() => parseArgs(["--global", "--project", "/tmp/x"]));
  });

  it("generates LF-only global core rule with always_on frontmatter", () => {
    const out = generateGlobalCoreRule("# Shared Core Rules\r\n\r\n- Rule 1\r\n");
    assert.equal(out.includes("\r"), false);
    assert.ok(out.startsWith("---\ntrigger: always_on\n"));
    assert.ok(out.includes("# Shared Core Rules\n\n- Rule 1\n"));
    assert.equal(out.endsWith("\n"), true);
  });
});

describe("sync — runSync integration (repo, project, global)", () => {
  it("repo mode syncs skills, bundled agents/playbooks, core hooks, and preserves custom agents", () => {
    withTempDir("sync-repo-", (tmpDir) => {
      const customAgent = path.join(tmpDir, ".claude", "agents", "my-custom.md");
      writeFile(customAgent, "# Custom Agent\n");

      const res = runSync({ mode: "repo", targetDir: tmpDir, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });
      assert.equal(res.mode, "repo");
      assert.equal(res.warnings.length, 0);
      assert.ok(res.synced.length > 0);
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "SKILL.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "references", "skill-matrix.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "references", "parallel-review.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "agents", "builder.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "playbooks", "README.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "skills", "agent-team", "playbooks", "new-project.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "skills", "agent-team", "references", "skill-matrix.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "skills", "agent-team", "playbooks", "new-project.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "skills", "agent-team", "agents", "reviewer.md")));
      assert.equal(fs.readFileSync(customAgent, "utf8"), "# Custom Agent\n");
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "hooks", "git-guard.js")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "hooks", "file-guard.js")));
      assertLfOnly(path.join(tmpDir, ".claude", "agents", "builder.md"));
      assertLfOnly(path.join(tmpDir, ".claude", "hooks", "file-guard.js"));
    });
  });

  it("project mode merges JSON configs safely, preserves custom agents, and keeps existing AGENTS/CLAUDE.md", () => {
    withTempDir("sync-project-", (tmpDir) => {
      writeFile(path.join(tmpDir, "AGENTS.md"), "# Existing Project AGENTS\n");
      const customAgent = path.join(tmpDir, ".claude", "agents", "local-bot.md");
      writeFile(customAgent, "# Local Bot\n");

      const claudeSettingsPath = path.join(tmpDir, ".claude", "settings.json");
      writeFile(
        claudeSettingsPath,
        JSON.stringify({
          customFlag: true,
          hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "bash ./my-hook.sh" }] }] },
        }) + "\n"
      );

      runSync({ mode: "project", targetDir: tmpDir, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });
      const second = runSync({ mode: "project", targetDir: tmpDir, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });

      assert.equal(second.mode, "project");
      assert.equal(second.warnings.length, 0);
      assert.equal(fs.readFileSync(path.join(tmpDir, "AGENTS.md"), "utf8"), "# Existing Project AGENTS\n");
      assert.ok(fs.existsSync(path.join(tmpDir, "CLAUDE.md")));
      assertLfOnly(path.join(tmpDir, "CLAUDE.md"));
      assert.equal(fs.readFileSync(customAgent, "utf8"), "# Local Bot\n");
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "rules", "git-safety.md")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".agents", "hooks", "pre-tool-use.js")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "hooks", "pre-tool-use.sh")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "hooks", "file-guard.sh")));
      assert.ok(fs.existsSync(path.join(tmpDir, ".claude", "hooks", "stop.sh")));
      assertLfOnly(path.join(tmpDir, ".claude", "hooks", "pre-tool-use.sh"));

      const mergedClaude = JSON.parse(fs.readFileSync(claudeSettingsPath, "utf8"));
      assert.equal(mergedClaude.customFlag, true);
      assert.deepEqual(mergedClaude.hooks.PreToolUse.map((e) => e.hooks[0].command), [
        "bash ./my-hook.sh",
        "bash .claude/hooks/pre-tool-use.sh",
        "bash .claude/hooks/file-guard.sh",
      ]);
      assertLfOnly(claudeSettingsPath);

      const agyHooksPath = path.join(tmpDir, ".agents", "hooks.json");
      assert.ok(JSON.parse(fs.readFileSync(agyHooksPath, "utf8"))["agent-team-git-and-secrets-guard"]);
      assertLfOnly(agyHooksPath);
    });
  });

  it("global mode achieves Antigravity & Claude Code hook/settings parity with quoted $HOME paths", () => {
    withTempDir("sync-global-", (fakeHome) => {
      const customAgent = path.join(fakeHome, ".claude", "agents", "personal.md");
      writeFile(customAgent, "# Personal Agent\n");

      const agyHooksPath = path.join(fakeHome, ".gemini", "config", "hooks.json");
      writeFile(agyHooksPath, JSON.stringify({ "user-agy-hook": { enabled: true } }) + "\n");

      const claudeSettingsPath = path.join(fakeHome, ".claude", "settings.json");
      writeFile(
        claudeSettingsPath,
        JSON.stringify({
          userSetting: 42,
          hooks: { Stop: [{ hooks: [{ type: "command", command: "echo user-stop" }] }] },
        }) + "\n"
      );

      runSync({ mode: "global", homeDir: fakeHome, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });
      const second = runSync({ mode: "global", homeDir: fakeHome, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });

      assert.equal(second.mode, "global");
      assert.equal(second.warnings.length, 0);

      const coreRulePath = path.join(fakeHome, ".gemini", "config", "rules", "agent-team-core.md");
      assert.ok(fs.readFileSync(coreRulePath, "utf8").startsWith("---\ntrigger: always_on\n"));
      assertLfOnly(coreRulePath);
      assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "rules", "git-safety.md")));
      assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "hooks", "pre-tool-use.js")));
      assert.ok(fs.existsSync(path.join(fakeHome, ".gemini", "config", "hooks", "file-guard.js")));
      const mergedAgy = JSON.parse(fs.readFileSync(agyHooksPath, "utf8"));
      assert.deepEqual(mergedAgy["user-agy-hook"], { enabled: true });
      assert.ok(mergedAgy["agent-team-git-and-secrets-guard"]);

      assert.equal(fs.readFileSync(customAgent, "utf8"), "# Personal Agent\n");
      for (const hookFile of ["pre-tool-use.sh", "file-guard.sh", "stop.sh", "git-guard.js", "file-guard.js"]) {
        const p = path.join(fakeHome, ".claude", "hooks", hookFile);
        assert.ok(fs.existsSync(p), `Missing global Claude hook: ${hookFile}`);
        assertLfOnly(p);
      }

      const mergedClaude = JSON.parse(fs.readFileSync(claudeSettingsPath, "utf8"));
      assert.equal(mergedClaude.userSetting, 42);
      assert.deepEqual(mergedClaude.hooks.PreToolUse.map((e) => e.hooks[0].command), [
        'bash "$HOME/.claude/hooks/pre-tool-use.sh"',
        'bash "$HOME/.claude/hooks/file-guard.sh"',
      ]);
      assert.deepEqual(mergedClaude.hooks.Stop.map((e) => e.hooks[0].command), [
        "echo user-stop",
        'bash "$HOME/.claude/hooks/stop.sh"',
      ]);
      assertLfOnly(claudeSettingsPath);
    });
  });

  it("repo mode preserves non-executable file mode on synced core hook JS files (no POSIX CI drift)", () => {
    withTempDir("sync-repo-mode-", (tmpDir) => {
      const targetHook = path.join(tmpDir, ".agents", "hooks", "git-guard.js");
      writeFile(targetHook, "// placeholder\n");
      if (process.platform !== "win32") fs.chmodSync(targetHook, 0o644);
      runSync({ mode: "repo", targetDir: tmpDir, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });
      assertLfOnly(targetHook);
      if (process.platform !== "win32") {
        assert.equal(fs.statSync(targetHook).mode & 0o111, 0);
      }
    });
  });

  it("CLI --help exits 0 and invalid flags exit non-zero", () => {
    const help = spawnSync(process.execPath, [SYNC_SCRIPT, "--help"], { encoding: "utf8" });
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--global/);
    assert.match(help.stdout, /--project/);

    const bad = spawnSync(process.execPath, [SYNC_SCRIPT, "--bogus-flag"], { encoding: "utf8" });
    assert.notEqual(bad.status, 0);
    assert.match(bad.stderr, /Unknown option/);
  });
});
