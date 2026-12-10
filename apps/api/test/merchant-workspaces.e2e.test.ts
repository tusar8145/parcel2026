import { parcelBody, resetDatabase, startApp, userWithRoles, type TestContext } from "./helpers";

/** Merchant panel › "All merchants": a person's workspaces and the merchantId=all scope (their active merchants only). */
describe("merchant workspaces and All merchants", () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await startApp();
  });
  beforeEach(() => resetDatabase(ctx));
  afterAll(() => ctx.app.close());

  let seq = 0;
  const merchant = (name: string, type: "ECOMMERCE" | "BANKING_FINANCIAL" = "ECOMMERCE") =>
    ctx.prisma.merchant.create({
      data: {
        code: `EC-W${++seq}`,
        type,
        name,
        status: "ACTIVE",
        contactName: "Owner",
        contactPhone: "+8801711111111",
        pickupAddress: "House 12, Road 5, Banani",
        pickupArea: "Banani Block C",
        pickupDistrict: "Dhaka North",
      },
    });
  const order = () =>
    parcelBody({
      sender: { name: "Shop", phone: "01711111111" },
      pickup: { category: "Office", street: "House 12, Road 5, Banani", area: "Banani Block C", zone: "Banani", district: "Dhaka North" },
      type: "ECOMMERCE",
      saveAddresses: false,
    });
  const book = async (token: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const res = await ctx.api("POST", "/parcels", { token, body: order() });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
    }
  };
  const tomorrow = () => new Date(Date.now() + 6 * 3_600_000 + 86_400_000).toISOString().slice(0, 10);

  /** A (2 parcels) and B (1) active, C (2) suspended: the group's; D (1) someone else's. */
  async function group() {
    const [a, b, c, d] = [await merchant("Alpha Store"), await merchant("Beta Store"), await merchant("Gamma Store"), await merchant("Delta Store")];
    const [oa, ob, oc, od] = await Promise.all([a, b, c, d].map(m => userWithRoles(ctx, [{ role: "MERCHANT_OWNER", merchantId: m.id }], `Owner ${m.name}`)));
    await book(oa.token, 2);
    await book(ob.token, 1);
    await book(oc.token, 2);
    await book(od.token, 1);
    await ctx.prisma.merchant.update({ where: { id: c.id }, data: { status: "SUSPENDED" } });
    const person = await userWithRoles(
      ctx,
      [
        { role: "MERCHANT_OWNER", merchantId: a.id },
        { role: "MERCHANT_STAFF", merchantId: b.id },
        { role: "MERCHANT_OWNER", merchantId: c.id },
      ],
      "Group Manager",
    );
    return { a, b, c, d, oa, ob, person };
  }

  it("lists my workspaces with my role and their status", async () => {
    const { a, b, c, person } = await group();
    const res = await ctx.api("GET", "/merchants/me/workspaces", { token: person.token });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.items).toEqual([
      expect.objectContaining({ id: a.id, code: a.code, name: "Alpha Store", type: "ECOMMERCE", status: "ACTIVE", role: "MERCHANT_OWNER" }),
      expect.objectContaining({ id: b.id, name: "Beta Store", status: "ACTIVE", role: "MERCHANT_STAFF" }),
      expect.objectContaining({ id: c.id, name: "Gamma Store", status: "SUSPENDED", role: "MERCHANT_OWNER" }),
    ]);
  });

  it("all counts and lists only my active merchants of the type, without money", async () => {
    const { a, b, person } = await group();
    const stats = await ctx.api("GET", "/merchants/me/stats?merchantId=all&merchantType=ECOMMERCE", { token: person.token });
    expect(stats.status, JSON.stringify(stats.body)).toBe(200);
    expect(stats.body.parcels.total).toBe(3);
    expect(stats.body.merchantId).toBeNull();
    expect(stats.body.merchantIds.sort()).toEqual([a.id, b.id].sort());
    expect(stats.body.money).toBeNull();
    expect(stats.body.range.money).toBeNull();
    expect(stats.body.today.created).toBe(3);

    const list = await ctx.api("GET", "/parcels?merchantId=all&merchantType=ECOMMERCE&limit=50", { token: person.token });
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    expect(list.body.items).toHaveLength(3);
    expect(new Set(list.body.items.map((p: { merchant: { code: string } }) => p.merchant.code))).toEqual(new Set([a.code, b.code]));

    // One merchant of the group still works, with money for its owner.
    const one = await ctx.api("GET", `/merchants/me/stats?merchantId=${a.id}`, { token: person.token });
    expect(one.status).toBe(200);
    expect(one.body.parcels.total).toBe(2);
    expect(one.body.money).not.toBeNull();

    const returns = await ctx.api("GET", "/returns?stage=all&merchantId=all&merchantType=ECOMMERCE", { token: person.token });
    expect(returns.status, JSON.stringify(returns.body)).toBe(200);

    const docs = await ctx.api("GET", "/parcels?merchantId=all&merchantType=BANKING_FINANCIAL", { token: person.token });
    expect(docs.status).toBe(403);
  });

  it("all adds up order counts but no order values or charges across merchants", async () => {
    const { a, person } = await group();
    const stats = await ctx.api("GET", "/merchants/me/stats?merchantId=all&merchantType=ECOMMERCE", { token: person.token });
    expect(stats.status, JSON.stringify(stats.body)).toBe(200);
    const { range } = stats.body;
    expect(range.created).toBe(3);
    for (const figures of [range, range.previous, stats.body.thisMonth, stats.body.lastMonth]) {
      expect(figures).toMatchObject({ codValue: null, declaredValue: null, deliveryCharges: null });
    }
    expect(stats.body.thisMonth.created).toBe(3);

    // One merchant keeps its values.
    const one = await ctx.api("GET", `/merchants/me/stats?merchantId=${a.id}`, { token: person.token });
    expect(one.body.range.deliveryCharges).toBeGreaterThan(0);
    expect(one.body.thisMonth.codValue).toEqual(expect.any(Number));
  });

  it("refuses all without memberships", async () => {
    await group();
    const ops = await userWithRoles(ctx, [{ role: "OPS_MANAGER" }], "Ops");
    expect((await ctx.api("GET", "/parcels?merchantId=all", { token: ops.token })).status).toBe(403);
    expect((await ctx.api("GET", "/merchants/me/stats?merchantId=all", { token: ops.token })).status).toBe(403);
    expect((await ctx.api("GET", "/returns?merchantId=all", { token: ops.token })).status).toBe(403);
  });

  it("lists pickup requests and exports orders across my merchants", async () => {
    const { a, b, oa, ob, person } = await group();
    for (const o of [oa, ob]) {
      const res = await ctx.api("POST", "/merchants/me/pickup-requests", { token: o.token, body: { date: tomorrow(), windowStart: "14:00", windowEnd: "16:00", expectedParcels: 3 } });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
    }
    const pickups = await ctx.api("GET", `/merchants/me/pickup-requests?merchantId=all&merchantType=ECOMMERCE&from=${tomorrow()}`, { token: person.token });
    expect(pickups.status, JSON.stringify(pickups.body)).toBe(200);
    expect(pickups.body.items.map((r: { merchant: { code: string } }) => r.merchant.code).sort()).toEqual([a.code, b.code].sort());

    const file = await ctx.api("GET", "/merchants/me/parcels/export?merchantId=all&merchantType=ECOMMERCE", { token: person.token });
    expect(file.status).toBe(200);
    const audit = await ctx.prisma.auditLog.findFirstOrThrow({ where: { action: "merchant.parcel_export" } });
    expect(audit.data).toMatchObject({ merchantId: "all", rows: 3 });
  });
});
