const byId = id => document.getElementById(id);
const currency = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const pesos = centavos => currency.format(centavos / 100);
const set = (id, value) => byId(id).textContent = value;
const selector = byId("planSelect");
const simulator = byId("simulatorRecipe");
const dailySales = byId("dailySales");
const season = byId("seasonalFactor");

let plans = [];
let recipes;
let plan;
let forecast;
let salesPrice;
let days;

try {
  plans = savedPlans();
} catch {
  set("planNotice", "Saved plans could not be read. Check browser storage and reload the page.");
}
try {
  recipes = JSON.parse(localStorage.getItem("foodCostingRecipes") || "{}");
  if (!recipes || typeof recipes !== "object" || Array.isArray(recipes)) throw new Error("Invalid recipes");
} catch {
  recipes = null;
}

const menu = Object.entries(recipes || {})
  .filter(([, r]) => r && Number.isInteger(r.servings) && r.servings > 0 &&
    r.totalCost != null && Number.isFinite(Number(r.totalCost)) && r.totalCost >= 0)
  .map(([name, r]) => {
    const cost = Number(r.totalCost) * 100 / r.servings;
    const price = Number.isFinite(Number(r.sellingPrice)) ? Math.round(Number(r.sellingPrice) * 100) : 0;
    const margin = price > 0 ? 100 - cost / price * 100 : null;
    return { name, cost, price, margin };
  });
const priced = menu.filter(item => item.margin !== null);
const avgPrice = priced.reduce((sum, item) => sum + item.price, 0) / priced.length;

function listRow(tag, name, value, description, loss) {
  const row = document.createElement(tag);
  const title = document.createElement("b");
  title.textContent = name;
  const amount = document.createElement("strong");
  amount.textContent = value;
  const detail = document.createElement("span");
  detail.textContent = description;
  if (loss) row.className = detail.className = "loss";
  row.append(title, amount, detail);
  return row;
}

function showPlan() {
  plan = plans[selector.selectedIndex];
  forecast = plan && project(plan);
  byId("emptyPlan").hidden = Boolean(plan);
  byId("planReport").hidden = !plan;
  byId("share").hidden = !plan;
  set("shareStatus", "");
  if (plan) {
    const { net, totalExpenses, sales, sold, even, lines } = forecast;
    set("planName", plan.name);
    set("monthlyProfit", pesos(net));
    byId("monthlyProfit").classList.toggle("loss", net < 0);
    set("monthlySales", pesos(sales));
    set("monthlyExpenses", pesos(totalExpenses));
    set("monthlyServings", sold.toLocaleString("en-PH"));
    set("breakEven", even === null ? (sold ? "Unreachable" : "—") : even.toLocaleString("en-PH"));
    byId("editPlan").href = "business.html?plan=" + encodeURIComponent(plan.name);
    const meter = byId("goalMeter");
    meter.hidden = !plan.goal;
    meter.value = plan.goal ? Math.max(0, Math.min(1, net / plan.goal)) : 0;
    set("goalText", !plan.goal ? "No monthly profit goal set" :
      net >= plan.goal ? `Projected to reach your ${pesos(plan.goal)} goal`
      : `${pesos(plan.goal - net)} short of your ${pesos(plan.goal)} goal`);

    const list = byId("contributions");
    list.replaceChildren();
    const largest = lines.reduce((max, item) => Math.max(max, Math.abs(item.contribution)), 0);
    for (const item of [...lines].sort((a, b) => b.contribution - a.contribution)) {
      const loss = item.left < 0;
      const detail = `${item.sold.toLocaleString("en-PH")} servings · ${pesos(Math.abs(item.left))} ${loss ? "loss " : ""}per serving`;
      const row = listRow("li", item.name || "Unnamed product", pesos(item.contribution || 0), detail, loss);
      const bar = document.createElement("i");
      bar.style.width = largest ? Math.abs(item.contribution) / largest * 100 + "%" : "0";
      row.append(bar);
      list.append(row);
    }
  }

  const usePlan = forecast?.sold > 0;
  byId("scenarioProfit").hidden = !usePlan;
  salesPrice = usePlan ? forecast.sales / forecast.sold : avgPrice;
  days = plan?.days ?? 30;
  dailySales.value = plan ? forecast.sold / days : "";
  season.value = "1";
  byId("tools").hidden = !menu.length && !usePlan;
  set("forecastNote", Number.isFinite(salesPrice)
    ? `Based on ${usePlan ? "the selected plan’s sales mix" : "the average of priced recipes"} at ${pesos(salesPrice)} per serving and ${days} open days a month. The saved plan stays unchanged.`
    : "Set a selling price on a recipe or add sales to a plan to forecast revenue.");
  calculateForecasts();
}

function calculateForecasts() {
  const volume = dailySales.valueAsNumber * Number(season.value);
  const daily = volume * salesPrice;
  const monthly = daily * days;
  if (forecast?.sold > 0) {
    const net = volume * days * forecast.left - forecast.bills;
    set("scenarioNet", dailySales.validity.valid && Number.isFinite(net) ? pesos(net) : "—");
    byId("scenarioNet").classList.toggle("loss", net < 0);
  }
  const amounts = { dailyRevenue: daily, weeklyRevenue: monthly * 12 / 52, monthlyRevenue: monthly, annualRevenue: monthly * 12 };
  for (const [id, amount] of Object.entries(amounts)) {
    set(id, dailySales.validity.valid && Number.isFinite(amount) ? pesos(amount) : "—");
  }
}

function showRecipes() {
  set("totalRecipes", menu.length);
  byId("recipeStats").hidden = !priced.length;
  byId("pricing").hidden = !menu.length;
  byId("newRecipe").hidden = Boolean(menu.length);
  if (!recipes) {
    set("recipeNote", "Recipes could not be read. Check browser storage and reload the page.");
  } else if (!menu.length) {
    set("recipeNote", "Save a recipe to check its margin and test selling prices.");
  }
  if (priced.length) {
    const avg = priced.reduce((sum, item) => sum + item.margin, 0) / priced.length;
    set("avgProfitMargin", avg.toFixed(1) + "%");
    set("avgFoodCost", (100 - avg).toFixed(1) + "%");
  }
  for (const item of menu) simulator.add(new Option(item.name, item.name));
  const ranked = [...menu].sort((a, b) => (b.margin ?? -Infinity) - (a.margin ?? -Infinity));
  for (const { name, cost, price, margin } of ranked) {
    const detail = `${pesos(cost)} cost per serving · ${margin === null ? "Set a price" : pesos(price) + " selling price"}`;
    const row = listRow("a", name, margin === null ? "No price" : margin.toFixed(1) + "%", detail, margin < 0);
    row.href = "index.html?recipe=" + encodeURIComponent(name);
    byId("recipeList").append(row);
  }
  if (menu.length) updatePricing();
}

function updatePricing() {
  const item = menu[simulator.selectedIndex];
  const target = byId("targetMargin").valueAsNumber;
  const suggested = roundTarget(item.cost * 100 / (100 - target));
  set("targetMarginValue", target + "%");
  set("currentPrice", item.price > 0 ? pesos(item.price) : "—");
  set("recommendedPrice", pesos(suggested));
  const input = byId("competitorPrice");
  const difference = suggested - Math.round(input.valueAsNumber * 100);
  set("competitiveInsights", !input.validity.valid ? "Enter a positive competitor price."
    : !input.value ? "" : difference === 0 ? "Your target price matches the competitor."
    : `Your target price is ${pesos(Math.abs(difference))} ${difference > 0 ? "higher" : "lower"} than the competitor.`);
}

byId("export").onclick = () => {
  const data = { timestamp: new Date().toISOString(), recipes, plan, analytics: forecast };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  link.download = "food-costing-dashboard.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

byId("share").onclick = async () => {
  const text = [plan.name, "Monthly forecast", pesos(forecast.sales) + " sales",
    pesos(forecast.totalExpenses) + " expenses", pesos(forecast.net) + " profit before tax"].join("\n");
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      set("shareStatus", "Summary copied.");
    }
  } catch (error) {
    if (error.name !== "AbortError") set("shareStatus", "Sharing is unavailable. Use Print report to save a copy.");
  }
};

for (const item of plans) selector.add(new Option(item.name, item.name));
const requested = new URLSearchParams(location.search).get("plan");
if (plans.some(item => item.name === requested)) selector.value = requested;
selector.onchange = showPlan;
byId("pricing").oninput = updatePricing;
dailySales.oninput = season.onchange = calculateForecasts;
showRecipes();
showPlan();
