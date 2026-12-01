import { randomUUID } from "node:crypto";
import postgres from "postgres";
import bcrypt from "bcryptjs";

const BASE = "http://localhost:3002";
const sql = postgres(process.env.DATABASE_URL, { prepare: false });

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail)?.slice(0, 200) ?? ""}`);
}

async function post(path, body, cookie) {
  const headers = { "content-type": "application/json" };
  if (cookie) headers.cookie = cookie;
  const response = await fetch(BASE + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body ?? {}),
  });
  return {
    status: response.status,
    body: await response.json().catch(() => null),
    setCookies: response.headers.getSetCookie(),
  };
}

function sessionCookie(setCookies) {
  const raw = setCookies.find((value) => value.startsWith("better-auth.session_token="));
  if (!raw) return null;
  return raw.split(";")[0];
}

async function cleanup(email) {
  await sql`delete from account where "userId" in (select id from "user" where email = ${email})`;
  await sql`delete from "user" where email = ${email}`;
  await sql`delete from users where email = ${email}`;
}

async function main() {
  const registerEmail = "flow-test-register@example.dev";

  await cleanup(registerEmail);

  const registered = await post("/api/v1/auth/register", {
    email: registerEmail,
    password: "TestPass1!",
    name: "Flow Test",
  });
  record(
    "register-success",
    registered.status === 200 && registered.body?.data?.user?.email === registerEmail,
    registered.body?.data?.user
  );

  const [legacyRow] = await sql`select id, email, role, "isActive" from users where email = ${registerEmail}`;
  record(
    "register-legacy-user-synced",
    legacyRow?.id === registered.body?.data?.user?.id && legacyRow?.role === "USER" && legacyRow?.isActive === true,
    legacyRow
  );

  const registerCookie = sessionCookie(registered.setCookies);
  record("register-session-cookie", Boolean(registerCookie), Boolean(registerCookie));

  const sessionsResponse = await fetch(`${BASE}/api/v1/auth/sessions`, {
    headers: { cookie: registerCookie },
  });
  const sessionsBody = await sessionsResponse.json();
  record(
    "sessions-contains-current",
    Array.isArray(sessionsBody?.data) && sessionsBody.data.length >= 1
      && sessionsBody.data.some((row) => row.isCurrent === true),
    sessionsBody?.data
  );

  const loggedOut = await post("/api/v1/auth/logout", {}, registerCookie);
  record("logout-success", loggedOut.status === 201 && loggedOut.body?.success === true, loggedOut.status);

  const refreshed = await post("/api/v1/auth/refresh", {}, registerCookie);
  record(
    "refresh-after-logout-rejected",
    refreshed.status === 401 && refreshed.body?.error?.code === "UNAUTHORIZED",
    refreshed.body?.error
  );

  const reLogin = await post("/api/v1/auth/login", {
    email: registerEmail,
    password: "TestPass1!",
  });
  record("re-login-success", reLogin.status === 200, reLogin.body?.error ?? reLogin.status);

  const bridgeEmail = "flow-test-bridge@example.dev";
  await cleanup(bridgeEmail);
  const legacyId = randomUUID();
  const bcryptHash = await bcrypt.hash("BridgePass1!", 10);
  await sql`
    insert into users (id, email, password, name, role, "isActive", "createdAt", "updatedAt")
    values (${legacyId}, ${bridgeEmail}, ${bcryptHash}, 'Bridge User', 'USER', true, now(), now())
  `;

  const bridgeLogin = await post("/api/v1/auth/login", {
    email: bridgeEmail,
    password: "BridgePass1!",
  });
  record("legacy-bcrypt-login-success", bridgeLogin.status === 200, bridgeLogin.body?.error ?? bridgeLogin.status);

  const [accountRow] = await sql`select password from account where "accountId" = ${legacyId} and "providerId" = 'credential'`;
  record(
    "password-upgraded-to-scrypt",
    accountRow?.password?.startsWith("scrypt$") === true,
    accountRow?.password?.slice(0, 12)
  );

  const scryptReLogin = await post("/api/v1/auth/login", {
    email: bridgeEmail,
    password: "BridgePass1!",
  });
  record("scrypt-second-login-success", scryptReLogin.status === 200, scryptReLogin.body?.error ?? scryptReLogin.status);

  await cleanup(registerEmail);
  await cleanup(bridgeEmail);

  await sql.end();

  const failed = results.filter((item) => !item.ok);
  console.log(`\nSUMMARY ${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error("SCRIPT_ERROR", error);
  process.exit(1);
});
