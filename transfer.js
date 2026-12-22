// Saved recipes are keyed by name, while plans embed both names and snapshot costs.
const transfer = (() => {
  const format = "food-costing-pro";
  const recipeKey = "foodCostingRecipes";
  const units = new Set(["kg", "g", "lb", "oz", "cup", "tbsp", "tsp", "ml", "l", "piece", "dozen"]);
  const validNumber = n => Number.isFinite(n) && n >= 0;

  function validate(recipes, plans) {
    if (!recipes || typeof recipes !== "object" || Array.isArray(recipes) ||
        !Object.entries(recipes).every(([name, r]) =>
          name.trim() && typeof r?.name === "string" && r.name.trim() === name &&
          Number.isSafeInteger(r.servings) && r.servings > 0 &&
          validNumber(r.laborCost) && validNumber(r.sellingPrice) &&
          /^\d+(\.\d{1,2})?$/.test(r.totalCost) && Number.isSafeInteger(Math.round(r.totalCost * 100)) &&
          Array.isArray(r.ingredients) && r.ingredients.every(i =>
            typeof i?.name === "string" && units.has(i.unit) && validNumber(i.cost) &&
            validNumber(i.quantity) && i.quantity > 0))) {
      throw new Error("Invalid recipe data. Check the file or export a new backup.");
    }
    if (!validPlans(plans) || new Set(plans.map(p => p.name)).size !== plans.length ||
        !plans.every(p => p.products.every(item => item.recipe == null || typeof item.recipe === "string"))) {
      throw new Error("Invalid business plans. Export a new backup and try again.");
    }
  }

  function backup() {
    const recipes = JSON.parse(localStorage.getItem(recipeKey) ?? "{}");
    const plans = savedPlans();
    validate(recipes, plans);
    return { format, version: 1, created: new Date().toISOString(), recipes, plans };
  }

  function parse(data) {
    let recipes, plans, type;
    if (data?.format === format) {
      if (data.version !== 1) throw new Error("Unsupported backup version. Open the latest app and try again.");
      ({ recipes, plans } = data);
      type = "Device backup";
    } else if (typeof data?.timestamp === "string" && data.recipes) {
      recipes = data.recipes;
      plans = data.plan == null ? [] : [data.plan];
      type = "Dashboard report";
    } else {
      recipes = data;
      plans = [];
      type = "Recipes only";
    }
    validate(recipes, plans);
    if (!Object.keys(recipes).length && !plans.length) throw new Error("This file has no saved recipes or plans.");
    return { recipes, plans, type };
  }

  // Find an unused name, or skip a matching copy from an earlier import.
  function addCopy(map, entry, key) {
    for (let i = 1; ; i++) {
      const name = i === 1 ? key : `${key} (${i})`;
      const copy = i === 1 ? entry : { ...entry, name };
      if (!map.has(name)) {
        map.set(name, copy);
        return { name, added: true };
      }
      if (JSON.stringify(map.get(name)) === JSON.stringify(copy)) return { name, added: false };
    }
  }

  function merge(local, incoming) {
    const recipes = new Map(Object.entries(local.recipes));
    const plans = new Map(local.plans.map(p => [p.name, p]));
    const names = new Map();
    let renamed = 0;
    for (const [key, recipe] of Object.entries(incoming.recipes)) {
      const { name, added } = addCopy(recipes, recipe, key);
      names.set(key, name);
      if (added && name !== key) renamed++;
    }
    for (const plan of incoming.plans) {
      const products = plan.products.map(p => names.has(p.recipe) ? { ...p, recipe: names.get(p.recipe) } : p);
      const { name, added } = addCopy(plans, { ...plan, products }, plan.name);
      if (added && name !== plan.name) renamed++;
    }
    return {
      recipes: Object.fromEntries(recipes),
      plans: [...plans.values()],
      newRecipes: recipes.size - Object.keys(local.recipes).length,
      newPlans: plans.size - local.plans.length,
      renamed
    };
  }

  function restore(local, result) {
    const current = backup();
    if (JSON.stringify(current.recipes) !== JSON.stringify(local.recipes) ||
        JSON.stringify(current.plans) !== JSON.stringify(local.plans)) {
      throw new Error("Your saved data changed. Choose the file again to refresh the preview.");
    }
    const previous = localStorage.getItem(recipeKey);
    if (result.newRecipes) localStorage.setItem(recipeKey, JSON.stringify(result.recipes));
    try {
      if (result.newPlans) localStorage.setItem(plansKey, JSON.stringify(result.plans));
    } catch (error) {
      if (result.newRecipes) {
        if (previous === null) localStorage.removeItem(recipeKey);
        else localStorage.setItem(recipeKey, previous);
      }
      throw error;
    }
  }

  return { backup, parse, merge, restore };
})();
