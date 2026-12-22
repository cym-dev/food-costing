// Money is in centavos, fees in hundredths of one percent.
function monthlyBill(amount, frequency, days) {
  if (frequency === "day") return amount * days;
  if (frequency === "week") return Math.round(amount * 52 / 12);
  if (frequency === "year") return Math.round(amount / 12);
  return amount;
}

// Avoid adding a serving or centavo for floating-point noise at a whole target.
function roundTarget(value) {
  return Math.ceil(value - Number.EPSILON * Math.abs(value) * 4);
}

function project({ products, days, goal, items }) {
  let bills = 0, sharedExtra = 0;
  for (const { amount, frequency } of items) {
    if (frequency === "serving") sharedExtra += amount;
    else bills += monthlyBill(amount, frequency, days);
  }

  let sold = 0, sales = 0, expenses = 0, perServing = 0, fees = 0;
  const lines = products.map(({ name, batch, portions, daily, price, extra, fee }) => {
    const units = daily * days;
    const revenue = price * units;
    const extras = extra + sharedExtra;
    const left = (price * (10000 - fee) - extras * 10000) / 10000 - batch / portions;
    sold += units;
    sales += revenue;
    expenses += batch * units / portions;
    perServing += extras * units;
    fees += revenue * fee / 10000;
    return { name, sold: units, sales: revenue, left, contribution: left * units };
  });

  const totalExpenses = expenses + perServing + fees + bills;
  const net = sales - totalExpenses;
  const single = products.length === 1;
  // Use the planned sales mix. One product still has a known margin at zero volume.
  const left = single ? lines[0].left : sold ? (net + bills) / sold : null;
  const even = left > 0 ? roundTarget(bills / left) : null;
  const target = left > 0 ? roundTarget((bills + goal) / (left * days)) : null;
  const minimum = single && sold && products[0].fee < 10000
    ? roundTarget((expenses + perServing + bills + goal) * 10000 / (sold * (10000 - products[0].fee)))
    : null;
  return { sold, sales, expenses, perServing, fees, bills, totalExpenses, net, left, even, target, minimum, lines };
}

const plansKey = "foodCostingBusinessPlans";
function validPlans(plans) {
  const valid = n => Number.isSafeInteger(n) && n >= 0;
  return Array.isArray(plans) && plans.every(plan =>
    plan &&
    typeof plan.name === "string" && plan.name.trim() && valid(plan.goal) &&
    valid(plan.days) && plan.days >= 1 && plan.days <= 31 &&
    Array.isArray(plan.products) && plan.products.length && plan.products.every(p =>
      p && typeof p.name === "string" && valid(p.batch) && valid(p.portions) && p.portions > 0 &&
      valid(p.price) && p.price > 0 && valid(p.daily) && valid(p.extra) && valid(p.fee) && p.fee <= 10000) &&
    Array.isArray(plan.items) && plan.items.every(i => i && typeof i.name === "string" && valid(i.amount) &&
      ["month", "day", "week", "year", "serving", "once"].includes(i.frequency))
  );
}

function savedPlans() {
  const plans = JSON.parse(localStorage.getItem(plansKey) ?? "[]");
  if (!validPlans(plans)) throw new Error("Invalid plan data");
  return plans;
}

if (typeof module !== "undefined") module.exports = { project, savedPlans };
