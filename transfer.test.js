const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const recipe = { name: "Rice", servings: 2, laborCost: 0, sellingPrice: 20, totalCost: "10.00",
  ingredients: [{ name: "Rice", unit: "kg", quantity: 0.2, cost: 50 }] };
const plan = { name: "Lunch", days: 26, goal: 0, items: [{ name: "Rent", frequency: "month", amount: 50000 }],
  products: [{ name: "Rice", recipe: "Rice", price: 2000, batch: 1000, portions: 2, daily: 10, fee: 0, extra: 0 }] };

function device(recipes = {}, plans = []) {
  const store = {
    foodCostingRecipes: JSON.stringify(recipes),
    foodCostingBusinessPlans: JSON.stringify(plans),
    foodCostingBusinessDraft: "untouched"
  };
  const localStorage = {
    getItem: key => store[key] ?? null,
    setItem: (key, value) => { store[key] = value; }
  };
  const scripts = ["business.js", "transfer.js"].map(file => readFileSync(file, "utf8")).join("\n");
  const api = runInNewContext(scripts + "\ntransfer", { localStorage });
  return { ...api, store, localStorage };
}

test("move a backup to another browser and repeat without duplicating records", () => {
  const from = device({ Rice: recipe }, [plan]);
  const to = device();
  const file = to.parse(JSON.parse(JSON.stringify(from.backup())));
  const local = to.backup();
  to.restore(local, to.merge(local, file));
  assert.equal(to.store.foodCostingRecipes, from.store.foodCostingRecipes);
  assert.equal(to.store.foodCostingBusinessPlans, from.store.foodCostingBusinessPlans);
  assert.equal(to.store.foodCostingBusinessDraft, "untouched");
  const again = to.merge(to.backup(), file);
  assert.equal(again.newRecipes + again.newPlans, 0);
});

test("conflicts preserve originals and link the imported plan to the renamed recipe", () => {
  const to = device({ Rice: { ...recipe, sellingPrice: 19 } }, [plan]);
  const local = to.backup();
  const file = to.parse({ timestamp: "2026-01-01", recipes: { Rice: recipe }, plan });
  const result = to.merge(local, file);
  assert.equal(result.renamed, 2);
  assert.equal(result.recipes.Rice.sellingPrice, 19);
  assert.equal(result.plans[1].products[0].recipe, "Rice (2)");
  assert.equal(to.merge(result, file).newPlans, 0);
});

test("recognizes recipe-only files and rejects unsafe or unrecognized data", () => {
  const to = device();
  assert.equal(to.parse({ Rice: recipe }).type, "Recipes only");
  assert.throws(() => to.parse({ Rice: { ...recipe, servings: 0 } }));
  assert.throws(() => to.parse({ ...to.backup(), plans: [{ ...plan, days: -1 }] }));
  assert.throws(() => to.parse({ ...to.backup(), version: 9 }));
  assert.throws(() => to.parse([]));
});

test("failed writes roll back recipes and stale previews cannot overwrite new data", () => {
  const to = device();
  const local = to.backup();
  const result = to.merge(local, device({ Rice: recipe }, [plan]).backup());
  const write = to.localStorage.setItem;
  to.localStorage.setItem = (key, value) => {
    if (key === "foodCostingBusinessPlans") throw new Error("quota");
    write(key, value);
  };
  assert.throws(() => to.restore(local, result), /quota/);
  assert.equal(to.store.foodCostingRecipes, "{}");
  to.store.foodCostingRecipes = JSON.stringify({ Rice: recipe });
  assert.throws(() => to.restore(local, result), /changed/);
});
