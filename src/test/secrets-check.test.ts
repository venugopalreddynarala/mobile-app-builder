import { describe, expect, it } from "vitest";
import { findSecrets, isSecretFile } from "../../scripts/secret-scan";

// Fake values are joined at runtime so this file does not trip the check itself.
const join = (...parts: string[]) => parts.join("");
const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (role: string) => join(b64({ alg: "HS256", typ: "JWT" }), ".", b64({ iss: "supabase", role }), ".", "c2lnbmF0dXJlc2lnbmF0dXJl");

describe("secrets check", () => {
  it.each([
    ["backend secret key", join("const k = '", "sb_", "secret_", "Ab3dEf6hIj9kLm2nOp5q", "'")],
    ["service-role token", join("KEY=", jwt("service_role"))],
    ["Razorpay key", join("key_id: '", "rzp_", "live_", "Ab3dEf6hIj9kLm", "'")],
    ["Stripe key", join("sk_", "live_", "Ab3dEf6hIj9kLm2nOp5qRs8t")],
    ["AWS key", join("AKIA", "IOSFODNN7EXAMPLQ")],
    ["GitHub token", join("ghp_", "Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3d")],
    ["private key", join("-----BEGIN ", "PRIVATE KEY-----")],
    ["database password", join("postgres://", "admin:", "s3cr3tPassw0rd", "@db.example.com:5432/app")],
    ["hard-coded password", join("const adminPassword = '", "Xk7pQ2mZ9vL4tR8w", "';")],
  ])("flags a %s", (_name, line) => {
    expect(findSecrets(line)).toHaveLength(1);
  });

  it.each([
    ["publishable key", join("SUPABASE_PUBLISHABLE_KEY=", "sb_", "publishable_", "Ab3dEf6hIj9kLm2nOp5q")],
    ["anon token", join("KEY=", jwt("anon"))],
    ["key read from the environment", "const apiKey = process.env.RAZORPAY_KEY_SECRET;"],
    ["placeholder", 'const password = "your-password-goes-here";'],
    ["prefix check in code", 'value.startsWith("sb_secret_")'],
    ["ordinary sentence", 'const passwordHint = "At least eight characters long";'],
  ])("allows a %s", (_name, line) => {
    expect(findSecrets(line)).toEqual([]);
  });

  it("reports the line and the kind, never the value", () => {
    const value = join("sb_", "secret_", "Ab3dEf6hIj9kLm2nOp5q");
    const found = findSecrets(`first line\nconst k = "${value}"`);
    expect(found).toEqual([{ line: 2, rule: "Backend secret key" }]);
    expect(JSON.stringify(found)).not.toContain(value);
  });

  it("lets a marked line through", () => {
    expect(findSecrets(join("AKIA", "IOSFODNN7EXAMPLQ", " // secrets-check: allow"))).toEqual([]);
  });

  it("refuses key files but allows the public settings file", () => {
    expect(isSecretFile(".env.local")).toBe(true);
    expect(isSecretFile("expo/certs/upload.keystore")).toBe(true);
    expect(isSecretFile(".env")).toBe(false);
    expect(isSecretFile(".env.example")).toBe(false);
  });
});
