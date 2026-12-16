"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const BLAST_GUARD = path.join(REPO_ROOT, "core", "hooks", "blast-radius.js");
const AGY_GUARD = path.join(REPO_ROOT, ".agents", "hooks", "file-guard.js");
const CLAUDE_GUARD = path.join(REPO_ROOT, ".claude", "hooks", "file-guard.js");

const {
  DEFAULT_MAX_SILENT_FILES,
  evaluateBlastRadius,
  isExemptFromBlastRadius,
} = require(BLAST_GUARD);

function withTempDirs(fn) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "blast-radius-test-"));
  const repoDir = path.join(base, "repo");
  const ledgerDir = path.join(base, "ledgers");
  fs.mkdirSync(repoDir, { recursive: true });
  fs.mkdirSync(ledgerDir, { recursive: true });
  try {
    return fn({ repoDir, ledgerDir });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

function initFakeGitHead(repoDir, commitHash) {
  const refsDir = path.join(repoDir, ".git", "refs", "heads");
  fs.mkdirSync(refsDir, { recursive: true });
  fs.writeFileSync(path.join(repoDir, ".git", "HEAD"), "ref: refs/heads/main\n", "utf8");
  fs.writeFileSync(path.join(refsDir, "main"), `${commitHash}\n`, "utf8");
}

describe("blast-radius — exemptions", () => {
  it("exempts PROJECT_PLAN.md, MEMORY.md, and Antigravity brain artifacts", () => {
    assert.equal(isExemptFromBlastRadius("docs/PROJECT_PLAN.md"), true);
    assert.equal(isExemptFromBlastRadius(".agents/MEMORY.md"), true);
    assert.equal(isExemptFromBlastRadius("C:\\Users\\dev\\.gemini\\antigravity\\brain\\abc\\plan.md"), true);
    assert.equal(isExemptFromBlastRadius("src/app.ts"), false);
  });
});

describe("blast-radius — distinct file counting & gating", () => {
  it("allows up to 3 distinct files and re-edits, then gates 4th+ distinct files with force_ask", () => {
    withTempDirs(({ repoDir, ledgerDir }) => {
      assert.equal(DEFAULT_MAX_SILENT_FILES, 3);
      const opts = { cwd: repoDir, ledgerDir, now: 1_000_000 };

      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "a.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "b.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "c.ts"), opts).decision, "allow");

      // Re-editing already tracked files stays allowed
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "a.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "b.ts"), opts).decision, "allow");

      // 4th and 5th distinct files are gated (cannot silently modify 4..15 files)
      const fourth = evaluateBlastRadius(path.join(repoDir, "src", "d.ts"), opts);
      assert.equal(fourth.decision, "force_ask");
      assert.match(fourth.reason, /Blast-radius guardrail/);
      assert.match(fourth.reason, /#4/);

      const fifth = evaluateBlastRadius(path.join(repoDir, "src", "e.ts"), opts);
      assert.equal(fifth.decision, "force_ask");
      assert.match(fifth.reason, /#4/);
    });
  });

  it("does not count exempt files against the 3-file budget", () => {
    withTempDirs(({ repoDir, ledgerDir }) => {
      const opts = { cwd: repoDir, ledgerDir, now: 2_000_000 };

      assert.equal(evaluateBlastRadius(path.join(repoDir, "docs", "PROJECT_PLAN.md"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, ".agents", "MEMORY.md"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "1.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "2.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "3.ts"), opts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "src", "4.ts"), opts).decision, "force_ask");
    });
  });

  it("auto-resets when the sliding window expires or Git HEAD advances after a commit", () => {
    withTempDirs(({ repoDir, ledgerDir }) => {
      initFakeGitHead(repoDir, "1111111111111111111111111111111111111111");
      const baseOpts = { cwd: repoDir, ledgerDir, windowMs: 60_000, now: 10_000 };

      for (const name of ["f1.js", "f2.js", "f3.js"]) {
        assert.equal(evaluateBlastRadius(path.join(repoDir, name), baseOpts).decision, "allow");
      }
      assert.equal(evaluateBlastRadius(path.join(repoDir, "f4.js"), baseOpts).decision, "force_ask");

      // Simulating a verified Sprint commit resets HEAD fingerprint immediately
      initFakeGitHead(repoDir, "2222222222222222222222222222222222222222");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "f4.js"), baseOpts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "f5.js"), baseOpts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "f6.js"), baseOpts).decision, "allow");
      assert.equal(evaluateBlastRadius(path.join(repoDir, "f7.js"), baseOpts).decision, "force_ask");

      // Expiring the sliding window also resets cleanly
      assert.equal(
        evaluateBlastRadius(path.join(repoDir, "f7.js"), { ...baseOpts, now: 10_000 + 60_001 }).decision,
        "allow"
      );
    });
  });
});

describe("blast-radius — CLI end-to-end (Antigravity & Claude Code)", () => {
  it("gates the 4th distinct file via Antigravity protojson and blocks via Claude exit 2", () => {
    withTempDirs(({ repoDir, ledgerDir }) => {
      const env = { ...process.env, AGENT_TEAM_BLAST_LEDGER_DIR: ledgerDir };

      for (const name of ["a.js", "b.js", "c.js"]) {
        const p = path.join(repoDir, name);
        const agy = spawnSync(process.execPath, [AGY_GUARD], {
          cwd: repoDir,
          env,
          input: JSON.stringify({ toolCall: { name: "write_file", args: { Path: p, Content: "const x = 1;\n" } } }),
          encoding: "utf8",
        });
        assert.equal(agy.status, 0);
        assert.equal(JSON.parse(agy.stdout.trim()).decision, "allow");
      }

      const fourthPath = path.join(repoDir, "d.js");
      const agyFourth = spawnSync(process.execPath, [AGY_GUARD], {
        cwd: repoDir,
        env,
        input: JSON.stringify({ toolCall: { name: "write_file", args: { Path: fourthPath, Content: "const x = 1;\n" } } }),
        encoding: "utf8",
      });
      assert.equal(agyFourth.status, 0);
      const parsed = JSON.parse(agyFourth.stdout.trim());
      assert.equal(parsed.decision, "force_ask");
      assert.match(parsed.reason, /Blast-radius guardrail/);

      const claudeFourth = spawnSync(process.execPath, [CLAUDE_GUARD, "--claude"], {
        cwd: repoDir,
        env,
        input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: fourthPath, content: "const x = 1;\n" } }),
        encoding: "utf8",
      });
      assert.equal(claudeFourth.status, 2);
      assert.match(claudeFourth.stderr, /Blast-radius guardrail/);
    });
  });
});
