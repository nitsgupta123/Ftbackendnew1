/**
 * Security smoke test for the Fastify API.
 *
 * Checks that every admin route requires a valid JWT, that login is rate
 * limited, that the audit header cannot be forged, that SSRF / path traversal /
 * SVG upload are blocked, and that the permission matrix is enforced server-side.
 *
 * Run: npm run test:security
 * Env: API_URL (default http://localhost:4000), ADMIN_EMAIL, ADMIN_PASSWORD,
 *      LIMITED_EMAIL, LIMITED_PASSWORD (optional read-only account).
 */

import { config } from "dotenv";

config({ path: ".env.local" });
config();

const API_BASE = process.env.API_URL ?? "http://localhost:4000";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const LIMITED_EMAIL = (process.env.LIMITED_EMAIL ?? "").trim().toLowerCase();
const LIMITED_PASSWORD = process.env.LIMITED_PASSWORD ?? "";

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
    return;
  }
  failed += 1;
  failures.push(`${name}${detail ? ` :: ${detail}` : ""}`);
  console.log(`FAIL  ${name}${detail ? ` :: ${detail}` : ""}`);
}

async function call(method, path, { token, body, headers = {} } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, text };
}

async function login(email, password) {
  const result = await call("POST", "/api/auth/login", {
    body: { email, password },
  });
  if (result.status !== 200) return { token: null, status: result.status };
  const data = JSON.parse(result.text);
  return { token: data.token, role: data.user?.role, status: 200 };
}

const PROTECTED_GET = [
  "/api/packages",
  "/api/packages/stats",
  "/api/packages/all",
  "/api/users",
  "/api/settings",
  "/api/blogs",
  "/api/blog-categories",
  "/api/pages",
  "/api/enquiries",
  "/api/dashboard",
  "/api/suppliers",
  "/api/promotions",
  "/api/pricing-rules",
  "/api/permissions",
  "/api/permissions/me",
  "/api/package-types",
  "/api/package-themes",
  "/api/package-templates",
  "/api/categories",
  "/api/legacy-assets/remote?url=https://fayyaztravels.com/logo.png",
];

async function publicChecks() {
  console.log(`\n== Unauthenticated access (${API_BASE}) ==`);

  const health = await call("GET", "/health");
  check("health responds 200", health.status === 200, `status ${health.status}`);
  check(
    "health does not leak the database name",
    !/fayyaz_new|DB_NAME|database/i.test(health.text),
    health.text.slice(0, 120)
  );
  check(
    "security headers are present",
    health.headers.get("x-content-type-options") === "nosniff" &&
      health.headers.get("x-frame-options") === "DENY",
    JSON.stringify({
      nosniff: health.headers.get("x-content-type-options"),
      frame: health.headers.get("x-frame-options"),
    })
  );

  for (const path of PROTECTED_GET) {
    const result = await call("GET", path);
    check(`GET ${path} requires auth`, result.status === 401, `status ${result.status}`);
  }

  const upload = await call("POST", "/api/media/upload", {
    headers: { "Content-Type": "multipart/form-data; boundary=x" },
  });
  check("POST /api/media/upload requires auth", upload.status === 401, `status ${upload.status}`);

  const createPackage = await call("POST", "/api/packages", { body: { current_step: 1 } });
  check("POST /api/packages requires auth", createPackage.status === 401, `status ${createPackage.status}`);

  const deleteUser = await call("DELETE", "/api/users/1");
  check("DELETE /api/users/1 requires auth", deleteUser.status === 401, `status ${deleteUser.status}`);

  const forged = await call("POST", "/api/packages", {
    body: { current_step: 1 },
    headers: { "x-audit-user": "Forged Super Admin" },
  });
  check("forged x-audit-user header is rejected", forged.status === 401, `status ${forged.status}`);
}


async function rateLimitChecks() {
  console.log("\n== Login rate limiting ==");
  const email = `security-probe-${Date.now()}@example.com`;
  let sawTooMany = false;
  let lastStatus = 0;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const result = await call("POST", "/api/auth/login", {
      body: { email, password: "WrongPassword123!" },
    });
    lastStatus = result.status;
    if (result.status === 429) {
      sawTooMany = true;
      break;
    }
  }
  check("repeated failed logins are rate limited (429)", sawTooMany, `last status ${lastStatus}`);
}

async function authenticatedChecks() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log("\n== Authenticated checks skipped (set ADMIN_EMAIL / ADMIN_PASSWORD) ==");
    return;
  }

  console.log("\n== Authenticated checks ==");
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!admin.token) {
    check("admin login", false, `status ${admin.status}`);
    return;
  }
  check("admin login", true);

  const ssrf = await call("GET", "/api/legacy-assets/remote?url=http://127.0.0.1:4000/health", {
    token: admin.token,
  });
  check("SSRF to loopback is blocked", ssrf.status === 404, `status ${ssrf.status}`);

  const metadata = await call(
    "GET",
    "/api/legacy-assets/remote?url=http://169.254.169.254/latest/meta-data/",
    { token: admin.token }
  );
  check("SSRF to metadata IP is blocked", metadata.status === 404, `status ${metadata.status}`);

  const traversal = await call("GET", "/api/legacy-assets/..%2F..%2F.env.local", {
    token: admin.token,
  });
  check(
    "legacy asset path traversal is blocked",
    traversal.status === 400 || traversal.status === 404,
    `status ${traversal.status}`
  );

  const svg = new FormData();
  svg.append(
    "file",
    new Blob(["<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"], {
      type: "image/svg+xml",
    }),
    "payload.svg"
  );
  const svgResponse = await fetch(`${API_BASE}/api/media/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${admin.token}` },
    body: svg,
  });
  check("SVG upload is rejected", svgResponse.status === 400, `status ${svgResponse.status}`);

  if (admin.role && admin.role !== "super_admin" && admin.role !== "owner") {
    const users = await call("GET", "/api/users", { token: admin.token });
    check("user management requires Super Admin", users.status === 403, `status ${users.status}`);
  }

  if (!LIMITED_EMAIL || !LIMITED_PASSWORD) {
    console.log("Skipping read-only permission checks (set LIMITED_EMAIL / LIMITED_PASSWORD).");
    return;
  }

  const limited = await login(LIMITED_EMAIL, LIMITED_PASSWORD);
  if (!limited.token) {
    check("limited user login", false, `status ${limited.status}`);
    return;
  }

  const forbiddenWrite = await call("PUT", "/api/settings", {
    token: limited.token,
    body: {
      site_name: "hacked",
      company_name: "hacked",
      support_email: "hacked@example.com",
      support_phone: "000",
      office_address: "",
      timezone: "UTC",
      homepage_title: "hacked",
      homepage_description: "",
      maintenance_mode: false,
      quote_cc_emails: "",
      quote_bcc_emails: "",
    },
  });
  check(
    "read-only user cannot update settings",
    forbiddenWrite.status === 403,
    `status ${forbiddenWrite.status}`
  );

  const forbiddenCreate = await call("POST", "/api/packages", {
    token: limited.token,
    body: { current_step: 1 },
  });
  check(
    "read-only user cannot create packages",
    forbiddenCreate.status === 403,
    `status ${forbiddenCreate.status}`
  );

  const forbiddenDelete = await call("DELETE", "/api/packages/1", { token: limited.token });
  check(
    "read-only user cannot delete packages",
    forbiddenDelete.status === 403,
    `status ${forbiddenDelete.status}`
  );

  const forbiddenPermissions = await call("GET", "/api/permissions/users/1", {
    token: limited.token,
  });
  check(
    "read-only user cannot read other users' permissions",
    forbiddenPermissions.status === 403,
    `status ${forbiddenPermissions.status}`
  );
}

async function main() {
  await publicChecks();
  await rateLimitChecks();
  await authenticatedChecks();

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log("\nFailures:");
    for (const failure of failures) console.log(` - ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
