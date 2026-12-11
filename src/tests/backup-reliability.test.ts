import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const workspaces: string[] = [];

function runBackup(failures: number, options: { noFolder?: boolean; failEncryption?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "mmp-backup-test-"));
  workspaces.push(root);
  const scripts = join(root, "project", "scripts");
  const linked = join(root, "project", "supabase", ".temp");
  const bin = join(root, "bin");
  const backups = join(root, "backups");
  const notifications = join(root, "notifications");
  for (const dir of [scripts, linked, bin]) mkdirSync(dir, { recursive: true });
  if (!options.noFolder) mkdirSync(backups);
  copyFileSync(resolve("scripts/backup_supabase_to_onedrive.sh"), join(scripts, "backup.sh"));
  writeFileSync(join(scripts, "backup_crypto.swift"), "test fixture");
  writeFileSync(join(root, "project", "supabase", "config.toml"), "fixture");
  writeFileSync(join(linked, "project-ref"), "fixture");
  writeFileSync(join(linked, "pooler-url"), "fixture");
  const command = (name: string, body: string) => writeFileSync(join(bin, name), `#!/bin/bash\nset -eu\n${body}\n`, { mode: 0o755 });
  command("docker", "exit 0");
  command("sleep", "exit 0");
  command("osascript", 'printf "notification\\n" >> "$TEST_NOTIFICATIONS"');
  command("swift", 'if [[ "${2:-}" == init-key ]]; then exit 0; fi\nif [[ "${2:-}" == encrypt && "${TEST_FAIL_ENCRYPTION:-0}" == 1 ]]; then exit 1; fi\ncp "$3" "$4"');
  command("supabase", `
if [[ "\${1:-}" == --version ]]; then echo test; exit 0; fi
output="\${@: -1}"
if [[ "$output" == */data.sql ]]; then
  count=0
  [[ ! -f "$TEST_COUNT" ]] || count=$(cat "$TEST_COUNT")
  count=$((count + 1))
  echo "$count" > "$TEST_COUNT"
  if (( count <= TEST_FAILURES )); then echo partial > "$output"; exit 1; fi
fi
echo complete > "$output"`);
  const result = spawnSync("/bin/bash", [join(scripts, "backup.sh")], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: root, MMP_BACKUP_DIR: backups,
      TEST_COUNT: join(root, "count"), TEST_FAILURES: String(failures), TEST_NOTIFICATIONS: notifications,
      TEST_FAIL_ENCRYPTION: options.failEncryption ? "1" : "0" },
  });
  return { root, result, notifications, backups, count: join(root, "count") };
}

afterEach(() => { for (const dir of workspaces.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("backup retry and failure notification", () => {
  it("retries failed exports, removes partial output, and completes without an alert", () => {
    const { result, count, notifications, backups } = runBackup(2);
    expect(result.status).toBe(0);
    expect(readFileSync(count, "utf8").trim()).toBe("3");
    expect(result.stdout).toContain("Verified encrypted backup saved");
    expect(result.stdout).toContain("retrying in 30 seconds");
    expect(result.stdout).toContain("retrying in 60 seconds");
    expect(() => readFileSync(notifications)).toThrow();
    const archive = readdirSync(backups).find((name) => name.endsWith(".tar.gz.enc"));
    expect(archive).toBeDefined();
    const data = spawnSync("tar", ["-xOzf", join(backups, archive!), "data.sql"], { encoding: "utf8" });
    expect(data.stdout.trim()).toBe("complete");
  });

  it("alerts after all export attempts fail and does not save an archive", () => {
    const { result, count, notifications, backups } = runBackup(3);
    expect(result.status).not.toBe(0);
    expect(readFileSync(count, "utf8").trim()).toBe("3");
    expect(readFileSync(notifications, "utf8")).toBe("notification\n");
    expect(result.stdout).toContain("failed after 3 attempts");
    expect(readdirSync(backups)).toEqual([]);
  });

  it.each([{ noFolder: true }, { failEncryption: true }])("alerts on failures outside database exports: %o", (options) => {
    const { result, notifications } = runBackup(0, options);
    expect(result.status).not.toBe(0);
    expect(readFileSync(notifications, "utf8")).toBe("notification\n");
  });
});
