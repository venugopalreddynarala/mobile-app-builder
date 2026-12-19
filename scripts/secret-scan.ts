// Finds API keys and other secrets in text. Used by scripts/check-secrets.ts
// (the pre-push check) and covered by src/test/secrets-check.test.ts.
// A finding never carries the secret itself, only where it is and what kind.

export type Finding = { line: number; rule: string };

type Rule = { name: string; pattern: RegExp; accept?: (match: string) => boolean };

function entropy(value: string): number {
  const counts = new Map<string, number>();
  for (const ch of value) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  let bits = 0;
  for (const n of counts.values()) {
    const p = n / value.length;
    bits -= p * Math.log2(p);
  }
  return bits;
}

/** A backend JWT is a secret only when it carries the service role; the anon one is public. */
function isServiceRoleJwt(token: string): boolean {
  const payload = token.split(".")[1];
  if (!payload) return false;
  try {
    const json = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    return /"role"\s*:\s*"service_role"/.test(json);
  } catch {
    return false;
  }
}

const PLACEHOLDER = /^(x+|\*+|\.+|your[-_ ]?.*|change[-_ ]?me.*|example.*|placeholder.*|todo.*|<.*>|\$\{.*\}|process\.env.*)$/i;

const RULES: Rule[] = [
  { name: "Private key block", pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----/g },
  { name: "Backend secret key", pattern: /\bsb_secret_[A-Za-z0-9_-]{16,}/g },
  { name: "Backend service-role token", pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, accept: isServiceRoleJwt },
  { name: "Razorpay key", pattern: /\brzp_(?:live|test)_[A-Za-z0-9]{10,}/g },
  { name: "Stripe key", pattern: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/g },
  { name: "Stripe webhook secret", pattern: /\bwhsec_[A-Za-z0-9]{24,}/g },
  { name: "AWS access key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: "GitHub token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/g },
  { name: "Slack token", pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/g },
  { name: "AI provider key", pattern: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/g },
  { name: "SendGrid key", pattern: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g },
  { name: "Twilio key", pattern: /\bSK[0-9a-f]{32}\b/g },
  { name: "Database address with password", pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@/]+:([^\s@/]{6,})@/g, accept: (m) => !/:(?:password|\$\{|<|\[)/i.test(m) },
  {
    name: "Hard-coded password, token or key",
    pattern: /\b[A-Za-z0-9_]*(?:secret|passwd|password|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)[A-Za-z0-9_]*["']?\s*[:=]\s*["'`]([^"'`\s]{16,})["'`]/gi,
    accept: (m) => {
      const value = /["'`]([^"'`\s]{16,})["'`]$/.exec(m)?.[1] ?? "";
      if (PLACEHOLDER.test(value) || /^sb_publishable_/.test(value)) return false;
      return /[0-9]/.test(value) && /[A-Za-z]/.test(value) && entropy(value) >= 3.5;
    },
  },
];

/** Put `secrets-check: allow` on a line to accept a value that only looks like a secret. */
const ALLOW = /secrets-check:\s*allow/;

export function findSecrets(text: string): Finding[] {
  const findings: Finding[] = [];
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (line.length > 20000 || ALLOW.test(line)) return;
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.pattern.exec(line))) {
        if (!rule.accept || rule.accept(match[0])) {
          findings.push({ line: index + 1, rule: rule.name });
          break;
        }
      }
    }
  });
  return findings;
}

/** File names that should never be in the repository at all. */
export function isSecretFile(path: string): boolean {
  const name = path.split("/").pop() ?? path;
  if (/^\.env\.(?!example$|sample$|template$)/.test(name)) return true; // .env.local, .env.production…
  return /\.(pem|p12|pfx|keystore|jks|p8|mobileprovision)$/i.test(name) || /^(id_rsa|id_ed25519|google-services\.json|service-account.*\.json)$/i.test(name);
}

export function shouldSkip(path: string): boolean {
  return (
    /(^|\/)(node_modules|dist|\.output|\.git)\//.test(path) ||
    /(^|\/)(bun\.lock|bun\.lockb|package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(path) ||
    /\.(png|jpe?g|gif|webp|avif|ico|svg|pdf|woff2?|ttf|otf|mp3|mp4|mov|zip|gz|tsbuildinfo)$/i.test(path)
  );
}
