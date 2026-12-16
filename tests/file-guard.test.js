"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const CORE_GUARD = path.join(REPO_ROOT, "core", "hooks", "file-guard.js");
const AGY_GUARD = path.join(REPO_ROOT, ".agents", "hooks", "file-guard.js");
const CLAUDE_GUARD = path.join(REPO_ROOT, ".claude", "hooks", "file-guard.js");

const {
  evaluateFileEdit,
  extractFileEditInput,
  countLines,
  isCodeFileEligibleForLineLimit,
} = require(CORE_GUARD);

function makeLines(n, prefix = "const x = 1;") {
  if (n <= 0) return "";
  return Array.from({ length: n }, (_, i) => `${prefix} // ${i + 1}`).join("\n") + "\n";
}

describe("file-guard countLines", () => {
  it("counts empty, single-line, multi-line LF and CRLF accurately", () => {
    assert.equal(countLines(""), 0);
    assert.equal(countLines(null), 0);
    assert.equal(countLines("a"), 1);
    assert.equal(countLines("a\n"), 1);
    assert.equal(countLines("\n"), 1);
    assert.equal(countLines("a\nb"), 2);
    assert.equal(countLines("a\nb\n"), 2);
    assert.equal(countLines("a\r\nb\r\nc\r\n"), 3);
    assert.equal(countLines(makeLines(400)), 400);
    assert.equal(countLines(makeLines(401)), 401);
  });
});

describe("file-guard isCodeFileEligibleForLineLimit", () => {
  it("includes eligible source code extensions", () => {
    const eligible = [
      "src/app.js", "lib/mod.cjs", "lib/mod.mjs", "src/index.ts", "ui/Card.tsx", "ui/Card.jsx",
      "api/main.py", "cmd/server.go", "src/lib.rs", "src/Main.java", "src/Program.cs",
      "app/models/user.rb", "src/index.php", "Sources/App.swift", "src/Main.kt",
      "src/App.vue", "src/App.svelte", "styles/main.css", "styles/theme.scss",
    ];
    for (const file of eligible) {
      assert.equal(isCodeFileEligibleForLineLimit(file), true, `Expected eligible: ${file}`);
    }
  });

  it("excludes non-code docs, data, SQL, lockfiles, and excluded directories", () => {
    const excluded = [
      "README.md", "data/config.json", ".github/workflows/ci.yml", "docker-compose.yaml",
      "notes.txt", "db/schema.sql", "package-lock.json", "pnpm-lock.yaml", "yarn.lock",
      "Cargo.lock", "Gemfile.lock", "db/migrations/001_init.js", "migrations/002_seed.ts",
      "src/generated/client.ts", "dist/bundle.js", "build/app.js", ".next/server/app.js",
      "tests/fixtures/huge.js", "tests/__fixtures__/huge.ts", "C:\\repo\\src\\__fixtures__\\big.js",
    ];
    for (const file of excluded) {
      assert.equal(isCodeFileEligibleForLineLimit(file), false, `Expected excluded: ${file}`);
    }
  });
});

describe("file-guard evaluateFileEdit — sensitive .env files", () => {
  it("denies writes and edits to sensitive .env files", () => {
    const blocked = [".env", ".env.local", "apps/api/.env.production", "C:\\workspace\\service\\.env", ".ENV.SECRET"];
    for (const filePath of blocked) {
      const res = evaluateFileEdit({ filePath, mode: "write", content: "SECRET=123\n" });
      assert.equal(res.decision, "deny", `Expected deny for ${filePath}`);
      assert.match(res.reason, /\.env\.example/);
    }
  });

  it("allows safe .env template files", () => {
    for (const filePath of [".env.example", ".env.sample", ".env.template", "apps/api/.env.example"]) {
      const res = evaluateFileEdit({ filePath, mode: "write", content: "API_KEY=changeme\n" });
      assert.equal(res.decision, "allow", `Expected allow for ${filePath}`);
    }
  });
});

describe("file-guard evaluateFileEdit — 400-line source guardrail (Option A)", () => {
  it("allows new JS file with <= 400 lines and flags > 400 lines with force_ask", () => {
    const ok = evaluateFileEdit(
      { filePath: "src/module.js", mode: "write", content: makeLines(400) },
      { readExistingFile: () => null }
    );
    assert.equal(ok.decision, "allow");

    const over = evaluateFileEdit(
      { filePath: "src/module.js", mode: "write", content: makeLines(401) },
      { readExistingFile: () => null }
    );
    assert.equal(over.decision, "force_ask");
    assert.match(over.reason, /§3/);
    assert.match(over.reason, /400/);
  });

  it("respects custom overLimitDecision and maxLines options", () => {
    const denied = evaluateFileEdit(
      { filePath: "src/module.ts", mode: "write", content: makeLines(51) },
      { maxLines: 50, overLimitDecision: "deny", readExistingFile: () => null }
    );
    assert.equal(denied.decision, "deny");
  });

  it("flags growing a legacy >400-line file on write, but allows shrinking or same-size write", () => {
    const existing450 = makeLines(450);

    const grow = evaluateFileEdit(
      { filePath: "src/legacy.js", mode: "write", content: makeLines(451) },
      { readExistingFile: () => existing450 }
    );
    assert.equal(grow.decision, "force_ask");

    const same = evaluateFileEdit(
      { filePath: "src/legacy.js", mode: "write", content: makeLines(450) },
      { readExistingFile: () => existing450 }
    );
    assert.equal(same.decision, "allow");

    const shrink = evaluateFileEdit(
      { filePath: "src/legacy.js", mode: "write", content: makeLines(420) },
      { readExistingFile: () => existing450 }
    );
    assert.equal(shrink.decision, "allow");
  });

  it("evaluates edit mode projections for normal and legacy >400-line files", () => {
    const existing395 = makeLines(395);
    const pushOver = evaluateFileEdit(
      {
        filePath: "src/service.js",
        mode: "edit",
        edits: [{ oldText: "const x = 1; // 1", newText: makeLines(10).trimEnd() }],
      },
      { readExistingFile: () => existing395 }
    );
    assert.equal(pushOver.decision, "force_ask");

    const existing450 = makeLines(450);
    const growLegacy = evaluateFileEdit(
      {
        filePath: "src/legacy.js",
        mode: "edit",
        edits: [{ oldText: "const x = 1; // 1", newText: "const a = 1;\nconst b = 2;" }],
      },
      { readExistingFile: () => existing450 }
    );
    assert.equal(growLegacy.decision, "force_ask");

    const shrinkLegacy = evaluateFileEdit(
      {
        filePath: "src/legacy.js",
        mode: "edit",
        edits: [{ oldText: "const x = 1; // 1\nconst x = 1; // 2", newText: "const merged = 1;" }],
      },
      { readExistingFile: () => existing450 }
    );
    assert.equal(shrinkLegacy.decision, "allow");

    const sameSizeWithDollarPattern = evaluateFileEdit(
      {
        filePath: "src/legacy.js",
        mode: "edit",
        edits: [{ oldText: "const x = 1; // 1", newText: "const x = '$& $$';" }],
      },
      { readExistingFile: () => existing450 }
    );
    assert.equal(sameSizeWithDollarPattern.decision, "allow");
  });

  it("enforces 400-line guardrail on Antigravity write_file with Append: true", () => {
    const newOverInput = extractFileEditInput(
      { toolCall: { name: "write_file", args: { Path: "src/new-big.js", Content: makeLines(401), Append: true } } },
      false
    );
    assert.equal(newOverInput.mode, "append");
    assert.equal(evaluateFileEdit(newOverInput, { readExistingFile: () => null }).decision, "force_ask");

    const newOkInput = extractFileEditInput(
      { toolCall: { name: "write_file", args: { Path: "src/new-ok.js", Content: makeLines(400), Append: true } } },
      false
    );
    assert.equal(evaluateFileEdit(newOkInput, { readExistingFile: () => null }).decision, "allow");

    const growExistingInput = extractFileEditInput(
      { toolCall: { name: "write_file", args: { Path: "src/grow.js", Content: makeLines(10), Append: true } } },
      false
    );
    assert.equal(evaluateFileEdit(growExistingInput, { readExistingFile: () => makeLines(395) }).decision, "force_ask");

    const legacyGrowInput = extractFileEditInput(
      { toolCall: { name: "write_file", args: { Path: "src/legacy.js", Content: "const z = 2;\n", Append: true } } },
      false
    );
    assert.equal(evaluateFileEdit(legacyGrowInput, { readExistingFile: () => makeLines(450) }).decision, "force_ask");
  });

  it("fails open in edit mode when existing file is unreadable or missing", () => {
    const res = evaluateFileEdit(
      { filePath: "src/missing.js", mode: "edit", edits: [{ oldText: "a", newText: makeLines(500) }] },
      { readExistingFile: () => null }
    );
    assert.equal(res.decision, "allow");
  });

  it("allows >400-line non-code, migration, and fixture files", () => {
    const huge = makeLines(600, "line");
    for (const filePath of [
      "docs/guide.md",
      "data/big.json",
      "db/migrations/001_init.js",
      "tests/__fixtures__/sample.js",
      "dist/output.js",
    ]) {
      const res = evaluateFileEdit(
        { filePath, mode: "write", content: huge },
        { readExistingFile: () => null }
      );
      assert.equal(res.decision, "allow", `Expected allow for ${filePath}`);
    }
  });
});

describe("file-guard extractFileEditInput", () => {
  it("extracts Antigravity write and edit payloads", () => {
    const w = extractFileEditInput(
      { toolCall: { name: "write_file", args: { Path: "src/a.js", Content: "hi\n" } } },
      false
    );
    assert.deepEqual(w, { filePath: "src/a.js", mode: "write", content: "hi\n" });

    const multi = extractFileEditInput(
      {
        toolCall: {
          name: "edit_file",
          args: { Path: "src/a.js", Edits: [{ Target: "a", Replacement: "b\nc" }] },
        },
      },
      false
    );
    assert.deepEqual(multi, {
      filePath: "src/a.js",
      mode: "edit",
      edits: [{ oldText: "a", newText: "b\nc" }],
    });

    const chunks = extractFileEditInput(
      {
        toolCall: {
          name: "multi_replace_file_content",
          args: {
            TargetFile: "src/b.ts",
            ReplacementChunks: [{ TargetContent: "x", ReplacementContent: "y" }],
          },
        },
      },
      false
    );
    assert.deepEqual(chunks, {
      filePath: "src/b.ts",
      mode: "edit",
      edits: [{ oldText: "x", newText: "y" }],
    });
  });

  it("extracts Claude Write, Edit, and MultiEdit payloads", () => {
    const w = extractFileEditInput(
      { tool_name: "Write", tool_input: { file_path: "src/a.js", content: "hello\n" } },
      true
    );
    assert.deepEqual(w, { filePath: "src/a.js", mode: "write", content: "hello\n" });

    const e = extractFileEditInput(
      { tool_name: "Edit", tool_input: { file_path: "src/a.js", old_string: "a", new_string: "b" } },
      true
    );
    assert.deepEqual(e, {
      filePath: "src/a.js",
      mode: "edit",
      edits: [{ oldText: "a", newText: "b" }],
    });

    const me = extractFileEditInput(
      {
        tool_name: "MultiEdit",
        tool_input: {
          file_path: "src/a.js",
          edits: [{ old_string: "1", new_string: "2" }],
        },
      },
      true
    );
    assert.deepEqual(me, {
      filePath: "src/a.js",
      mode: "edit",
      edits: [{ oldText: "1", newText: "2" }],
    });
  });
});

describe("file-guard CLI contracts (Antigravity & Claude)", () => {
  it("Antigravity CLI emits strict protojson and always exits 0", () => {
    const cases = [
      {
        input: JSON.stringify({ toolCall: { name: "write_file", args: { Path: ".env.example", Content: "K=V\n" } } }),
        expected: "allow",
      },
      {
        input: JSON.stringify({ toolCall: { name: "write_file", args: { Path: ".env.local", Content: "K=V\n" } } }),
        expected: "deny",
      },
      {
        input: JSON.stringify({ toolCall: { name: "write_file", args: { Path: "src/big.js", Content: makeLines(405) } } }),
        expected: "force_ask",
      },
      { input: "", expected: "allow" },
      { input: "{malformed", expected: "allow" },
    ];

    for (const tc of cases) {
      const proc = spawnSync(process.execPath, [AGY_GUARD], { input: tc.input, encoding: "utf8" });
      assert.equal(proc.status, 0, `Antigravity hook must exit 0; stderr=${proc.stderr}`);
      const parsed = JSON.parse(proc.stdout.trim());
      assert.equal(parsed.decision, tc.expected);
      if (tc.expected !== "allow") {
        assert.ok(typeof parsed.reason === "string" && parsed.reason.length > 0);
      }
    }
  });

  it("Claude CLI exits 0 on allow and 2 with stderr on deny/force_ask (including real temp file edits)", () => {
    const ok = spawnSync(process.execPath, [CLAUDE_GUARD, "--claude"], {
      input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: ".env.example", content: "A=1\n" } }),
      encoding: "utf8",
    });
    assert.equal(ok.status, 0);

    const envDeny = spawnSync(process.execPath, [CLAUDE_GUARD, "--claude"], {
      input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: ".env", content: "SECRET=1\n" } }),
      encoding: "utf8",
    });
    assert.equal(envDeny.status, 2);
    assert.match(envDeny.stderr, /Blocked by file-guard guardrail:/);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "file-guard-test-"));
    try {
      const legacyFile = path.join(tmpDir, "legacy.js");
      fs.writeFileSync(legacyFile, makeLines(450), "utf8");

      const grow = spawnSync(process.execPath, [CLAUDE_GUARD, "--claude"], {
        input: JSON.stringify({
          tool_name: "Edit",
          tool_input: { file_path: legacyFile, old_string: "const x = 1; // 1", new_string: "a\nb\nc" },
        }),
        encoding: "utf8",
      });
      assert.equal(grow.status, 2);
      assert.match(grow.stderr, /Blocked by file-guard guardrail:/);

      const shrink = spawnSync(process.execPath, [CLAUDE_GUARD, "--claude"], {
        input: JSON.stringify({
          tool_name: "Edit",
          tool_input: { file_path: legacyFile, old_string: "const x = 1; // 1\nconst x = 1; // 2", new_string: "const y = 1;" },
        }),
        encoding: "utf8",
      });
      assert.equal(shrink.status, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
