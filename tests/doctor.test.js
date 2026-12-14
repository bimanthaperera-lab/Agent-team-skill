"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const DOCTOR_SCRIPT = path.join(REPO_ROOT, "scripts", "doctor.js");
const SYNC_SCRIPT = path.join(REPO_ROOT, "scripts", "sync.js");

const { runSync } = require(SYNC_SCRIPT);
const {
  runDoctor,
  COMPANION_SKILLS,
  LEGACY_ALWAYS_ON_RULES,
} = require(DOCTOR_SCRIPT);

const SILENT_LOGGER = { log: () => {}, warn: () => {} };

function withTempHome(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function getSkillName(entry) {
  return typeof entry === "string" ? entry : entry.name;
}

function installCompanionStubs(homeDir, { splitAcrossRuntimes = false } = {}) {
  COMPANION_SKILLS.forEach((entry, idx) => {
    const name = getSkillName(entry);
    const base = splitAcrossRuntimes && idx % 2 === 1
      ? path.join(homeDir, ".claude", "skills", name, "SKILL.md")
      : path.join(homeDir, ".gemini", "config", "skills", name, "SKILL.md");
    writeFile(base, `---\nname: ${name}\n---\n`);
  });
}

function setupHealthyHome(homeDir, { withCompanions = true, splitCompanions = false } = {}) {
  runSync({ mode: "global", homeDir, repoRoot: REPO_ROOT, logger: SILENT_LOGGER });
  if (withCompanions) {
    installCompanionStubs(homeDir, { splitAcrossRuntimes: splitCompanions });
  }
}

function findCheck(report, id) {
  const found = report.checks.find((c) => c.id === id);
  assert.ok(found, `Expected check "${id}" in report`);
  return found;
}

describe("doctor — exported constants", () => {
  it("exports all 11 recommended companion skills and 5 legacy always-on rule filenames", () => {
    const skillNames = COMPANION_SKILLS.map(getSkillName);
    assert.deepEqual(skillNames, [
      "security-and-hardening",
      "api-and-interface-design",
      "accessibility-engineering",
      "performance-optimization",
      "code-simplification",
      "brainstorming",
      "writing-plans",
      "test-driven-development",
      "systematic-debugging",
      "requesting-code-review",
      "verification-before-completion",
    ]);

    assert.deepEqual(LEGACY_ALWAYS_ON_RULES, [
      "automatic-skill-routing.md",
      "engineering-discipline.md",
      "minimal-code-changes.md",
      "security-and-secrets.md",
      "strict-code-audit.md",
    ]);
  });
});

describe("doctor — healthy global installation", () => {
  it("reports zero failures and zero warnings for freshly synced home with companion skills", () => {
    withTempHome("doctor-healthy-", (homeDir) => {
      setupHealthyHome(homeDir, { withCompanions: true, splitCompanions: true });
      writeFile(path.join(homeDir, ".claude", "agents", "custom-user-agent.md"), "# Custom\n");

      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      assert.equal(report.summary.fail, 0, JSON.stringify(report.checks, null, 2));
      assert.equal(report.summary.warn, 0, JSON.stringify(report.checks, null, 2));
      assert.equal(report.summary.pass, report.checks.length);
      assert.equal(findCheck(report, "node-version").status, "pass");
      assert.equal(findCheck(report, "agy-skill-parity").status, "pass");
      assert.equal(findCheck(report, "agy-hooks-parity").status, "pass");
      assert.equal(findCheck(report, "agy-hooks-config").status, "pass");
      assert.equal(findCheck(report, "agy-rules-parity").status, "pass");
      assert.equal(findCheck(report, "claude-skill-parity").status, "pass");
      assert.equal(findCheck(report, "claude-agents-parity").status, "pass");
      assert.equal(findCheck(report, "claude-hooks-parity").status, "pass");
      assert.equal(findCheck(report, "claude-settings-config").status, "pass");
      assert.equal(findCheck(report, "legacy-always-on-rules").status, "pass");
      assert.equal(findCheck(report, "companion-skills").status, "pass");
    });
  });

  it("warns (does not fail) when companion skills are missing", () => {
    withTempHome("doctor-no-companions-", (homeDir) => {
      setupHealthyHome(homeDir, { withCompanions: false });

      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      const check = findCheck(report, "companion-skills");
      assert.equal(check.status, "warn");
      assert.match(check.message, /security-and-hardening/);
      assert.match(check.message, /test-driven-development/);
      assert.ok(check.fixHint && check.fixHint.includes("npx skills add"));
      assert.equal(report.summary.fail, 0);
      assert.equal(report.summary.warn, 1);

      const cli = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--home", homeDir], { encoding: "utf8" });
      assert.equal(cli.status, 0);
      assert.match(cli.stdout, /\[WARN\]/);
    });
  });
});

describe("doctor — runtime version check", () => {
  it("fails on Node < 18 and passes on Node >= 18", () => {
    withTempHome("doctor-node-", (homeDir) => {
      setupHealthyHome(homeDir);

      const oldReport = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "16.20.0" });
      const oldCheck = findCheck(oldReport, "node-version");
      assert.equal(oldCheck.status, "fail");
      assert.ok(oldCheck.fixHint);
      assert.equal(oldReport.summary.fail, 1);

      const minReport = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "v18.0.0" });
      assert.equal(findCheck(minReport, "node-version").status, "pass");
    });
  });
});

describe("doctor — parity drift and missing files", () => {
  it("fails when Antigravity or Claude synced skill, agent, hook, or rule files drift or go missing", () => {
    withTempHome("doctor-drift-", (homeDir) => {
      setupHealthyHome(homeDir);

      writeFile(path.join(homeDir, ".gemini", "config", "skills", "agent-team", "SKILL.md"), "# Drifted\n");
      fs.rmSync(path.join(homeDir, ".gemini", "config", "hooks", "pre-tool-use.js"));
      writeFile(path.join(homeDir, ".gemini", "config", "rules", "agent-team-core.md"), "# Old Rule\n");
      writeFile(path.join(homeDir, ".claude", "skills", "agent-team", "references", "guardrails.md"), "# Drifted\n");
      fs.rmSync(path.join(homeDir, ".claude", "agents", "builder.md"));
      writeFile(path.join(homeDir, ".claude", "hooks", "stop.sh"), "#!/usr/bin/env bash\necho drifted\n");

      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      for (const id of [
        "agy-skill-parity",
        "agy-hooks-parity",
        "agy-rules-parity",
        "claude-skill-parity",
        "claude-agents-parity",
        "claude-hooks-parity",
      ]) {
        const check = findCheck(report, id);
        assert.equal(check.status, "fail", `Expected ${id} to fail`);
        assert.match(check.fixHint || "", /node scripts\/sync\.js --global/);
      }
      assert.equal(report.summary.fail, 6);

      const cli = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--home", homeDir], { encoding: "utf8" });
      assert.equal(cli.status, 1);
      assert.match(cli.stdout, /\[FAIL\]/);
    });
  });
});

describe("doctor — malformed and incomplete JSON configs", () => {
  it("fails on malformed hooks.json and settings.json", () => {
    withTempHome("doctor-bad-json-", (homeDir) => {
      setupHealthyHome(homeDir);
      writeFile(path.join(homeDir, ".gemini", "config", "hooks.json"), "{ invalid json");
      writeFile(path.join(homeDir, ".claude", "settings.json"), "[not-an-object]\n");

      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      assert.equal(findCheck(report, "agy-hooks-config").status, "fail");
      assert.equal(findCheck(report, "claude-settings-config").status, "fail");
      assert.equal(report.summary.fail, 2);
    });
  });

  it("fails when required managed hook scripts are missing from hooks.json or settings.json", () => {
    withTempHome("doctor-incomplete-json-", (homeDir) => {
      setupHealthyHome(homeDir);
      writeFile(
        path.join(homeDir, ".gemini", "config", "hooks.json"),
        JSON.stringify({
          "agent-team-git-and-secrets-guard": {
            PreToolUse: [
              { matcher: "run_command", hooks: [{ type: "command", command: "node ./hooks/pre-tool-use.js" }] },
            ],
          },
        }) + "\n"
      );
      writeFile(
        path.join(homeDir, ".claude", "settings.json"),
        JSON.stringify({
          hooks: {
            PreToolUse: [
              { matcher: "Bash", hooks: [{ type: "command", command: 'bash "$HOME/.claude/hooks/pre-tool-use.sh"' }] },
            ],
            Stop: [],
          },
        }) + "\n"
      );

      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      assert.equal(findCheck(report, "agy-hooks-config").status, "fail");
      assert.equal(findCheck(report, "claude-settings-config").status, "fail");
    });
  });
});

describe("doctor — legacy always-on rules & false-positive guard", () => {
  it("warns on legacy rule filenames and on git-safety.md with trigger: always_on", () => {
    withTempHome("doctor-legacy-", (homeDir) => {
      setupHealthyHome(homeDir);
      const rulesDir = path.join(homeDir, ".gemini", "config", "rules");
      writeFile(path.join(rulesDir, "automatic-skill-routing.md"), "---\ntrigger: always_on\n---\n");

      const r1 = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      const c1 = findCheck(r1, "legacy-always-on-rules");
      assert.equal(c1.status, "warn");
      assert.match(c1.message, /automatic-skill-routing\.md/);
      assert.doesNotMatch(c1.message, /git-safety\.md/);

      fs.rmSync(path.join(rulesDir, "automatic-skill-routing.md"));
      writeFile(path.join(rulesDir, "git-safety.md"), "---\ntrigger: always_on\ndescription: old\n---\n");

      const r2 = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      const c2 = findCheck(r2, "legacy-always-on-rules");
      assert.equal(c2.status, "warn");
      assert.match(c2.message, /git-safety\.md/);
    });
  });

  it("does NOT falsely warn on synced trigger: model_decision git-safety.md", () => {
    withTempHome("doctor-git-safety-ok-", (homeDir) => {
      setupHealthyHome(homeDir);
      const report = runDoctor({ repoRoot: REPO_ROOT, homeDir, nodeVersion: "20.11.0" });
      assert.equal(findCheck(report, "legacy-always-on-rules").status, "pass");
    });
  });
});

describe("doctor — CLI flags and JSON output", () => {
  it("supports --json, --home, --help, and exits with accurate status codes", () => {
    withTempHome("doctor-cli-", (homeDir) => {
      setupHealthyHome(homeDir);

      const okRes = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--json", "--home", homeDir], { encoding: "utf8" });
      assert.equal(okRes.status, 0);
      const parsedOk = JSON.parse(okRes.stdout);
      assert.ok(Array.isArray(parsedOk.checks));
      assert.equal(parsedOk.summary.fail, 0);
      assert.equal(parsedOk.summary.warn, 0);

      fs.rmSync(path.join(homeDir, ".claude", "settings.json"));
      const failRes = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--json", `--home=${homeDir}`], { encoding: "utf8" });
      assert.equal(failRes.status, 1);
      const parsedFail = JSON.parse(failRes.stdout);
      assert.ok(parsedFail.summary.fail >= 1);

      const helpRes = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--help"], { encoding: "utf8" });
      assert.equal(helpRes.status, 0);
      assert.match(helpRes.stdout, /--json/);

      const badRes = spawnSync(process.execPath, [DOCTOR_SCRIPT, "--bogus"], { encoding: "utf8" });
      assert.equal(badRes.status, 1);
      assert.match(badRes.stderr, /Unknown option/);
    });
  });
});
