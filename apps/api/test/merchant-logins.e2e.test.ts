import { nextPhone, PASSWORD, resetDatabase, startApp, userWithRoles, type TestContext } from "./helpers";

/** Super admin › merchant lists: each merchant's logins, setting one up (new or existing account) and removing it. */
describe("merchant logins (super admin)", () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await startApp();
  });
  beforeEach(() => resetDatabase(ctx));
  afterAll(() => ctx.app.close());

  let seq = 0;
  const merchant = (type: "ECOMMERCE" | "BANKING_FINANCIAL" = "BANKING_FINANCIAL") =>
    ctx.prisma.merchant.create({
      data: {
        code: `FM-L${++seq}`,
        type,
        name: `Login Bank ${seq}`,
        status: "ACTIVE",
        contactName: "Old contact",
        contactPhone: "+8801711111111",
        pickupAddress: "Road 1",
        pickupArea: "Gulshan",
        pickupDistrict: "Dhaka North",
      },
    });
  const admin = () => userWithRoles(ctx, [{ role: "SUPER_ADMIN" }], "Admin");
  const listed = async (token: string, id: string) => {
    const res = await ctx.api("GET", "/merchants?limit=100", { token });
    expect(res.status).toBe(200);
    return (res.body.items as { id: string; logins: unknown[] }[]).find(m => m.id === id)!;
  };

  it("lists each merchant's logins", async () => {
    const a = await merchant();
    const b = await merchant();
    await userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: a.id }], "Bank Owner");
    const sa = await admin();
    const rowA = await listed(sa.token, a.id);
    expect(rowA.logins).toHaveLength(1);
    expect(rowA.logins[0]).toMatchObject({ name: "Bank Owner", role: "MERCHANT_OWNER", lastLoginAt: expect.any(String) });
    expect((rowA.logins[0] as { userRoleId: string }).userRoleId).toEqual(expect.any(String));
    expect((await listed(sa.token, b.id)).logins).toEqual([]);
  });

  it("sets up a login with a new mobile", async () => {
    const m = await merchant();
    const sa = await admin();
    const phone = nextPhone();
    const res = await ctx.api("POST", `/merchants/${m.id}/logins`, { token: sa.token, body: { name: "New Owner", phone: `0${phone.slice(4)}`, email: "new.owner@bank.test", password: "NewOwner2026x" } });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body).toMatchObject({ accountCreated: true, login: { name: "New Owner", phone, role: "MERCHANT_OWNER" } });

    const login = await ctx.api("POST", "/auth/login", { body: { identifier: phone, password: "NewOwner2026x" } });
    expect(login.status).toBe(200);
    const fresh = await ctx.prisma.merchant.findUniqueOrThrow({ where: { id: m.id } });
    expect(fresh).toMatchObject({ contactName: "New Owner", contactPhone: phone, contactEmail: "new.owner@bank.test" });
    expect(await ctx.prisma.outboxMessage.count()).toBe(0);
    expect(await ctx.prisma.auditLog.count({ where: { action: "merchant.login_add", entityId: m.id } })).toBe(1);
    expect((await listed(sa.token, m.id)).logins).toHaveLength(1);
  });

  it("adds an existing account to another merchant without changing its password", async () => {
    const a = await merchant();
    const b = await merchant();
    const owner = await userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: a.id }], "Group Owner");
    const sa = await admin();
    const res = await ctx.api("POST", `/merchants/${b.id}/logins`, { token: sa.token, body: { name: "Someone else", phone: owner.phone, password: "Different2026x", syncContact: false } });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body).toMatchObject({ accountCreated: false, login: { name: "Group Owner", phone: owner.phone } });

    const roles = await ctx.prisma.userRole.findMany({ where: { userId: owner.user.id }, select: { merchantId: true, role: true } });
    expect(roles.map(r => r.merchantId).sort()).toEqual([a.id, b.id].sort());
    // Contact untouched (syncContact false); the old token is ended so the new merchant loads at the next sign-in.
    expect((await ctx.prisma.merchant.findUniqueOrThrow({ where: { id: b.id } })).contactName).toBe("Old contact");
    expect((await ctx.api("GET", `/merchants/me?merchantId=${a.id}`, { token: owner.token })).status).toBe(401);
    expect((await ctx.api("POST", "/auth/login", { body: { identifier: owner.phone, password: "Different2026x" } })).status).toBe(401);
    expect((await ctx.api("POST", "/auth/login", { body: { identifier: owner.phone, password: PASSWORD } })).status).toBe(200);
  });

  it("keeps the merchant's contact email when the login has none", async () => {
    const a = await merchant();
    const b = await merchant();
    await ctx.prisma.merchant.updateMany({ where: { id: { in: [a.id, b.id] } }, data: { contactEmail: "ops@bank.test" } });
    const sa = await admin();
    // A new mobile without an email, contact synced (the default).
    const phone = nextPhone();
    const fresh = await ctx.api("POST", `/merchants/${a.id}/logins`, { token: sa.token, body: { name: "No Mail", phone, password: "NoMail2026xx" } });
    expect(fresh.status, JSON.stringify(fresh.body)).toBe(201);
    expect(await ctx.prisma.merchant.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ contactName: "No Mail", contactPhone: phone, contactEmail: "ops@bank.test" });
    // An existing account without an email.
    const owner = await userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: a.id }], "Mailless Owner");
    await ctx.prisma.user.update({ where: { id: owner.user.id }, data: { email: null } });
    const existing = await ctx.api("POST", `/merchants/${b.id}/logins`, { token: sa.token, body: { name: "Mailless Owner", phone: owner.phone } });
    expect(existing.status, JSON.stringify(existing.body)).toBe(201);
    expect(await ctx.prisma.merchant.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ contactName: "Mailless Owner", contactPhone: owner.phone, contactEmail: "ops@bank.test" });
  });

  it("refuses a second login for the same person, a taken email and a new account without a password", async () => {
    const a = await merchant();
    const owner = await userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: a.id }], "Owner A");
    await ctx.prisma.user.update({ where: { id: owner.user.id }, data: { email: "owner.a@bank.test" } });
    const sa = await admin();

    const again = await ctx.api("POST", `/merchants/${a.id}/logins`, { token: sa.token, body: { name: "Owner A", phone: owner.phone } });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("ALREADY_A_MEMBER");

    const email = await ctx.api("POST", `/merchants/${a.id}/logins`, { token: sa.token, body: { name: "Other", phone: nextPhone(), email: "OWNER.A@bank.test", password: "Another2026x" } });
    expect(email.status).toBe(409);
    expect(email.body.error.code).toBe("EMAIL_IN_USE");

    const nopw = await ctx.api("POST", `/merchants/${a.id}/logins`, { token: sa.token, body: { name: "Other", phone: nextPhone() } });
    expect(nopw.status).toBe(422);
    expect(nopw.body.error.code).toBe("PASSWORD_REQUIRED");
  });

  it("removes a login and ends that person's sessions", async () => {
    const a = await merchant();
    const b = await merchant();
    const owner = await userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: a.id }], "Owner A");
    const sa = await admin();
    const grant = (await ctx.prisma.userRole.findFirstOrThrow({ where: { userId: owner.user.id, merchantId: a.id } })).id;

    const wrong = await ctx.api("DELETE", `/merchants/${b.id}/logins/${grant}`, { token: sa.token });
    expect(wrong.status).toBe(404);

    const res = await ctx.api("DELETE", `/merchants/${a.id}/logins/${grant}`, { token: sa.token });
    expect(res.status).toBe(204);
    expect(await ctx.prisma.userRole.count({ where: { id: grant } })).toBe(0);
    expect((await ctx.api("GET", "/merchants/me", { token: owner.token })).status).toBe(401);
    expect(await ctx.prisma.auditLog.count({ where: { action: "merchant.login_remove", entityId: a.id } })).toBe(1);
    expect((await listed(sa.token, a.id)).logins).toEqual([]);
  });

  it("needs merchant:manage", async () => {
    const a = await merchant();
    const ops = await userWithRoles(ctx, [{ role: "OPS_MANAGER" }], "Ops");
    const add = await ctx.api("POST", `/merchants/${a.id}/logins`, { token: ops.token, body: { name: "X Person", phone: nextPhone(), password: "Another2026x" } });
    expect(add.status).toBe(403);
    const del = await ctx.api("DELETE", `/merchants/${a.id}/logins/00000000-0000-7000-8000-000000000000`, { token: ops.token });
    expect(del.status).toBe(403);
  });
});
