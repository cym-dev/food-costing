const assert = require("node:assert/strict");
const test = require("node:test");
const { project } = require("./business.js");

const meal = {
  name: "Meal", batch: 20000, portions: 4, price: 10000, extra: 500, fee: 1000, daily: 20
};
const rent = { name: "Rent", frequency: "month", amount: 1000000 };
const plan = { days: 26, goal: 1000000, products: [meal], items: [rent] };

test("one product keeps its costs, profit and minimum viable price", () => {
  assert.deepEqual(project(plan), {
    sold: 520, sales: 5200000, expenses: 2600000, perServing: 260000,
    bills: 1000000, totalExpenses: 4380000, fees: 520000,
    net: 820000, left: 3500, even: 286, target: 22, minimum: 10385,
    lines: [{ name: "Meal", sold: 520, sales: 5200000, left: 3500, contribution: 1820000 }]
  });
  const atPrice = price => project({ ...plan, products: [{ ...meal, price }] });
  assert.ok(atPrice(10385).net >= plan.goal);
  assert.ok(atPrice(10384).net < plan.goal);
  assert.equal(atPrice(5000).even, null);
  assert.equal(project({ ...plan, products: [{ ...meal, fee: 10000 }] }).minimum, null);
});

test("a batch split into thirds retains its full cost", () => {
  const thirds = { ...meal, portions: 3, daily: 3, extra: 0 };
  assert.equal(project({ ...plan, days: 1, products: [thirds] }).expenses, meal.batch);
});

test("itemized costs follow open days and volume, even at zero sales", () => {
  const product = { ...meal, extra: 0 };
  const itemized = {
    ...plan, products: [product], items: [
      { ...rent, amount: 500000 },
      { name: "Gas", frequency: "day", amount: 10000 },
      { name: "Cleaning", frequency: "week", amount: 30000 },
      { name: "Permit", frequency: "year", amount: 120000 },
      { name: "Repairs", frequency: "once", amount: 100000 },
      { name: "Packaging", frequency: "serving", amount: 500 }
    ]
  };
  assert.deepEqual(project(itemized), project(plan));
  assert.equal(project({ ...itemized, days: 20 }).bills, 940000);
  const idle = project({ ...itemized, products: [{ ...product, daily: 0 }] });
  assert.equal(idle.totalExpenses, 1000000);
  assert.equal(idle.net, -1000000);
  assert.equal(idle.minimum, null);
  assert.equal(idle.even, 286);
  assert.equal(idle.target, 22);
});

const drink = {
  name: "Juice", batch: 5400, portions: 2, price: 3000, extra: 100, fee: 2000, daily: 10
};
const menu = {
  ...plan, products: [meal, drink], items: [
    { ...rent, amount: 1000001 },
    { name: "Delivery", frequency: "serving", amount: 200 }
  ]
};

test("mixed sales weight each product's margin and charge shared bills once", () => {
  // Two meals earn ₱66 and one drink loses ₱6, leaving ₱20 per serving on average.
  assert.deepEqual(project(menu), {
    sold: 780, sales: 5980000, expenses: 3302000, perServing: 442000,
    bills: 1000001, totalExpenses: 5420001, fees: 676000,
    net: 559999, left: 2000, even: 501, target: 39, minimum: null,
    lines: [
      { name: "Meal", sold: 520, sales: 5200000, left: 3300, contribution: 1716000 },
      { name: "Juice", sold: 260, sales: 780000, left: -600, contribution: -156000 }
    ]
  });
});

test("a menu without a sales mix or positive contribution has no sales target", () => {
  const idle = project({ ...menu, products: menu.products.map(p => ({ ...p, daily: 0 })) });
  assert.equal(idle.net, -1000001);
  assert.equal(idle.perServing, 0);
  assert.equal(idle.even, null);
  assert.equal(idle.target, null);
  const losing = project({ ...menu, products: [{ ...meal, daily: 1 }, drink] });
  assert.ok(losing.left < 0);
  assert.equal(losing.even, null);
  assert.equal(losing.target, null);
});
