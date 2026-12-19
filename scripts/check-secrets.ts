// Pre-push check: scans every file git tracks for API keys and other secrets.
// Run with `bun run check:secrets`. Exits 1 when it finds something, and never
// prints the secret itself.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { findSecrets, isSecretFile, shouldSkip } from "./secret-scan";

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
})
  .split("\0")
  .filter(Boolean);

const problems: string[] = [];
for (const file of files) {
  if (isSecretFile(file)) {
    problems.push(`${file}: this kind of file holds private keys and must not be in the repository`);
    continue;
  }
  if (shouldSkip(file)) continue;
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if (text.includes("\u0000")) continue;
  for (const finding of findSecrets(text)) problems.push(`${file}:${finding.line}: ${finding.rule}`);
}

if (problems.length > 0) {
  console.error(`Secrets check failed: ${problems.length} possible secret(s) found.\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    "\nRemove the value from the code and keep it in the project's secrets instead." +
      "\nIf a line only looks like a secret, add the comment `secrets-check: allow` to it.",
  );
  process.exit(1);
}
console.log(`Secrets check passed: ${files.length} files scanned, nothing found.`);
