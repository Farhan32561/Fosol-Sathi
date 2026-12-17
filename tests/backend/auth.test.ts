const { call, login } = await import("./" + "setup.ts");
import test from "node:test";
import assert from "node:assert/strict";
test("opaque session, seed and revocation", async () => {
  await call("auth/session", "", undefined, 401);
  await call("auth/login", "", "{", 400);
  await call("auth/login", "", { phone: "01700000001", pin: "0000" }, 401);
  const cookie = await login();
  assert.match(cookie, /HttpOnly.*SameSite=Lax/);
  assert.equal((await call("auth/session", cookie)).data.userId, "f-demo");
  await call("auth/logout", cookie, undefined, 200, "POST");
  await call("auth/session", cookie, undefined, 401);
  const user = {
    name: "Test",
    phone: "01900000000",
    pin: "4321",
    role: "farmer",
  };
  await call("auth/register", "", user, 201);
  await call("auth/register", "", user, 409);
});
