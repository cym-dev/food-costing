const byId = id => document.getElementById(id);
const set = (id, value) => byId(id).textContent = value ?? "—";
const plan = byId("plan");
const products = byId("products");
const items = byId("items");
const baseline = byId("baseline");
const draftKey = "foodCostingBusinessDraft";
const currency = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const pesos = value => value == null ? "—" : currency.format(value / 100);
const cents = value => Math.round(Number(value) * 100);
const amount = input => input.value === "" ? null : cents(input.value);
const display = value => value == null ? "" : value / 100;
const inputIn = (row, name) => row.querySelector(`[name="${name}"]`);
let active = "";
let dirty = false;
let plans = [];
let recipes = {};
let draft;

function warning(message) {
  set("storageWarning", message);
  byId("storageWarning").hidden = false;
}

try {
  plans = savedPlans();
} catch {
  warning("Saved plans could not be read. Check your browser storage.");
}
try {
  const stored = JSON.parse(localStorage.getItem("foodCostingRecipes") || "{}");
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) throw new Error();
  recipes = stored;
} catch {
  warning("Recipes are unavailable. You can enter costs manually.");
}
try {
  draft = JSON.parse(localStorage.getItem(draftKey));
} catch {
  warning("Your draft could not be loaded. Check your browser storage.");
}

function recipeCost(name) {
  if (!name || !Object.hasOwn(recipes, name)) return null;
  const recipe = recipes[name];
  if (!Number.isSafeInteger(recipe?.servings) || recipe.servings < 1 ||
      !/^\d+(\.\d{1,2})?$/.test(recipe.totalCost) || !Number.isSafeInteger(cents(recipe.totalCost))) return null;
  return { batch: cents(recipe.totalCost), portions: recipe.servings };
}

const recipeNames = Object.keys(recipes).sort();
const available = recipeNames.filter(recipeCost);
function fromRecipe(name) {
  return { name, recipe: name, ...recipeCost(name), price: cents(recipes[name].sellingPrice) || null };
}

function expand(row, open) {
  row.querySelector(".productBody").hidden = !open;
  row.querySelector(".toggle").setAttribute("aria-expanded", open);
}

function addProduct(product = {}) {
  const row = byId("productRow").content.firstElementChild.cloneNode(true);
  const select = inputIn(row, "recipe");
  const name = inputIn(row, "productName");
  const cost = inputIn(row, "cost");
  const price = inputIn(row, "price");
  const snapshot = row.querySelector(".snapshot");
  for (const key of recipeNames) {
    const option = new Option(key, key);
    if (!recipeCost(key)) {
      option.disabled = true;
      option.textContent += " (check recipe cost)";
    }
    select.add(option);
  }

  // A saved plan keeps its batch cost even when the source recipe changes.
  function useCost(source) {
    row.source = source;
    cost.readOnly = Boolean(source);
    cost.value = source ? (source.batch / source.portions / 100).toFixed(2) : "";
    const latest = recipeCost(select.value);
    snapshot.hidden = !source || (latest?.batch === source.batch && latest.portions === source.portions);
    snapshot.querySelector("span").textContent = latest
      ? "Recipe changed. Using the saved plan cost."
      : "Recipe unavailable. Using the saved plan cost.";
    snapshot.querySelector("button").hidden = !latest;
  }

  if (product.recipe) {
    if (!Object.hasOwn(recipes, product.recipe)) select.add(new Option(product.recipe, product.recipe));
    select.value = product.recipe;
    useCost({ batch: product.batch, portions: product.portions });
  } else {
    cost.value = display(product.batch);
  }
  name.value = product.name || "";
  price.value = display(product.price);
  inputIn(row, "daily").value = product.daily ?? "";
  inputIn(row, "extra").value = display(product.extra);
  inputIn(row, "fee").value = display(product.fee);
  select.oninput = () => {
    const recipe = recipes[select.value];
    name.value = select.value;
    price.value = recipe?.sellingPrice || "";
    useCost(recipeCost(select.value));
  };
  snapshot.querySelector("button").onclick = () => {
    useCost(recipeCost(select.value));
    edited();
  };
  row.querySelector(".toggle").onclick = () => expand(row, row.querySelector(".productBody").hidden);
  row.querySelector(".delete").onclick = () => {
    if ((name.value || cost.value || price.value) && !confirm(`Remove ${name.value || "this product"} from the plan?`)) return;
    row.remove();
    if (products.childElementCount === 1) expand(products.firstElementChild, true);
    edited();
    byId("addProduct").focus();
  };
  products.append(row);
  return row;
}

function addExpense(item = {}) {
  const row = byId("expenseRow").content.firstElementChild.cloneNode(true);
  row.querySelector("input").value = item.name || "";
  inputIn(row, "fixed").value = display(item.amount);
  row.querySelector("select").value = item.frequency || "month";
  row.querySelector("button").onclick = () => {
    row.remove();
    edited();
    byId("addExpense").focus();
  };
  items.append(row);
  return row;
}

function readPlan() {
  const days = plan.elements.days.valueAsNumber;
  const menu = Array.from(products.children, (row, i) => {
    const name = inputIn(row, "productName").value.trim();
    const extra = amount(inputIn(row, "extra"));
    const fee = amount(inputIn(row, "fee"));
    row.querySelector(".toggle span").textContent = name || `Product ${i + 1}`;
    row.querySelector(".delete").setAttribute("aria-label", "Remove " + (name || `product ${i + 1}`));
    row.querySelector(".extras summary").textContent = "Packaging & selling fees" +
      (extra || fee ? " (included)" : "");
    return {
      name, recipe: inputIn(row, "recipe").value,
      batch: row.source ? row.source.batch : amount(inputIn(row, "cost")),
      portions: row.source?.portions ?? 1, price: amount(inputIn(row, "price")),
      daily: inputIn(row, "daily").valueAsNumber, extra, fee
    };
  });
  const sold = menu.reduce((sum, p) => sum + p.daily, 0) * days;
  const entries = Array.from(items.children, row => {
    const name = row.querySelector("input").value.trim();
    const input = inputIn(row, "fixed");
    input.required = Boolean(name);
    const frequency = row.querySelector("select").value;
    const value = amount(input);
    const total = frequency === "serving" ? value * sold : monthlyBill(value, frequency, days);
    row.querySelector("small").textContent = !input.validity.valid ? "Enter a valid amount"
      : Number.isFinite(total) && input.value ? pesos(total) + " / month" : "";
    return { name, frequency, amount: value };
  });
  return { days, goal: amount(plan.elements.goal), products: menu, items: entries };
}

function forCalculation(data) {
  return {
    days: data.days, goal: data.goal ?? 0,
    products: data.products.map((p, i) => ({
      ...p, name: p.name || `Product ${i + 1}`, extra: p.extra ?? 0, fee: p.fee ?? 0
    })),
    items: data.items.filter(i => i.amount !== null)
  };
}

function compare(result) {
  const other = plans.find(p => p.name === baseline.value);
  byId("differences").hidden = !other || !result;
  if (!other || !result) return;
  const before = project(other);
  for (const [id, key] of [["salesDiff", "sales"], ["expenseDiff", "totalExpenses"], ["netDiff", "net"]]) {
    const diff = Math.round(result[key] - before[key]);
    set(id, (diff > 0 ? "+" : "") + pesos(diff));
    byId(id).classList.toggle("negative", diff < 0 && key === "net");
  }
}

function render(data) {
  const multiple = data.products.length > 1;
  set("productCount", multiple ? data.products.length + " products" : "");
  set("goalLabel", data.goal ? "Servings / day for goal" : "Daily break-even");
  set("priceLabel", data.goal ? "Price for goal" : "Break-even price");
  byId("priceRow").hidden = multiple;
  const invalid = plan.querySelector("input:invalid");
  byId("breakdown").hidden = Boolean(invalid);
  const result = invalid ? null : project(forCalculation(data));
  compare(result);
  for (const [i, row] of Array.from(products.children).entries()) {
    const line = result?.lines[i];
    const note = row.querySelector(".unitNote");
    note.classList.toggle("negative", line?.left <= 0);
    note.textContent = !line ? row.source ? "Using saved recipe costs. Changing the price here won’t edit your recipe."
      : "Include ingredients and labor in your cost."
      : line.left < 0 ? `Loses ${pesos(-line.left)} per serving before shared bills.`
      : line.left === 0 ? "Sales only cover this product’s variable costs."
      : `${pesos(line.left)} left per serving for bills and profit.`;
    row.querySelector(".toggle small").textContent = line
      ? `${data.products[i].daily} / day · ${pesos(line.contribution)} / month before bills`
      : row.querySelector("input:invalid") ? "Complete product details" : "Edit details";
    row.querySelector(".toggle small").classList.toggle("negative", line?.left <= 0);
  }
  for (const id of ["net", "sales", "expenses", "perServing", "bills", "totalExpenses", "fees", "left", "minimum"]) {
    set(id, pesos(result?.[id]));
  }
  set("mobileNet", pesos(result?.net));
  set("mobileEven", result ? result.even == null ? "—" : result.even + " / mo" : null);
  set("even", result?.even);
  set("target", result?.target);
  byId("net").classList.toggle("loss", result?.net < 0);
  if (invalid) {
    const label = invalid.labels[0].textContent.trim();
    set("message", invalid.validity.valueMissing ? "Enter " + label.toLowerCase() + " to finish your estimate."
      : label + " — " + invalid.validationMessage);
    set("advice", "Complete your product costs, prices and sales to see your targets.");
    return;
  }

  const { sold, sales, net, left, minimum } = result;
  set("sold", sold.toLocaleString("en-PH"));
  set("margin", sales ? (net / sales * 100).toFixed(1) + "%" : null);
  byId("costShare").style.width = (sales ? Math.min(100, result.totalExpenses / sales * 100) : 100) + "%";
  set("message", net < 0 ? "Estimated monthly loss" : data.goal
    ? net >= data.goal ? "Monthly profit goal reached" : pesos(data.goal - net) + " short of your goal"
    : net === 0 ? "Sales equal costs." : "After variable and fixed costs");

  let advice;
  if (multiple && !sold) advice = "Enter daily sales for at least one product to estimate your sales mix.";
  else if (left <= 0) {
    set("even", "Unreachable");
    set("mobileEven", "Unreachable");
    advice = "Sales leave nothing for bills or profit. Raise prices or reduce costs and fees.";
  } else if (multiple) advice = "Targets assume you keep selling products in the same proportions. Check each product’s contribution before changing the mix.";
  else if (!sold) advice = "Enter positive daily sales to calculate a price.";
  else advice = `At ${sold} servings a month, charge at least ${pesos(minimum)} each to ${data.goal ? "reach your goal" : "cover costs"}.`;
  set("advice", advice);
}

function refresh(data = readPlan()) {
  render(data);
  byId("dashboardLink").hidden = !active || dirty;
  byId("dashboardLink").href = "dashboard.html?plan=" + encodeURIComponent(active);
  const title = active || "New plan";
  try {
    localStorage.setItem(draftKey, JSON.stringify({ active, dirty, data }));
    set("draftStatus", dirty ? title + " · Draft saved in this browser" : active ? title + " · Saved" : "Drafts save in this browser.");
  } catch {
    set("draftStatus", title + " · Draft not saved. Check browser storage.");
  }
}

function edited() {
  dirty = true;
  refresh();
}

function updateComparison(selected) {
  baseline.replaceChildren(new Option("Choose a saved plan", ""));
  for (const p of plans) baseline.add(new Option(p.name, p.name));
  baseline.value = selected || "";
  byId("comparison").hidden = !plans.length;
}

function load(data, name = "", isDraft = false) {
  active = name;
  dirty = isDraft;
  products.replaceChildren();
  items.replaceChildren();
  for (const product of data.products) {
    const row = addProduct(product);
    if (data.products.length > 1 && !row.querySelector("input:invalid") && row.querySelector(".snapshot").hidden) expand(row, false);
  }
  for (const item of data.items) addExpense(item);
  if (!items.childElementCount) addExpense();
  plan.elements.days.value = data.days ?? "";
  plan.elements.goal.value = display(data.goal);
  updateComparison(active);
  refresh();
}

function canReplace() {
  return !dirty || confirm("Discard the current draft? Your saved plans will stay unchanged.");
}

function writePlans(next) {
  if (!validPlans(next)) {
    alert("Check the amounts and quantities. This plan could not be saved.");
    return false;
  }
  try {
    localStorage.setItem(plansKey, JSON.stringify(next));
    plans = next;
    return true;
  } catch {
    alert("Unable to save plans. Check browser storage and try again.");
    return false;
  }
}

function showLibrary() {
  const list = byId("planList");
  list.replaceChildren();
  if (!plans.length) list.textContent = "No plans yet. Use Save plan to keep your first estimate.";
  for (const p of plans) {
    const row = document.createElement("div");
    const open = document.createElement("button");
    open.textContent = p.name;
    const detail = document.createElement("small");
    detail.textContent = `${p.products.length} product${p.products.length === 1 ? "" : "s"} · ${pesos(project(p).net)} profit / month`;
    open.append(detail);
    open.onclick = () => {
      if (!canReplace()) return;
      byId("libraryDialog").close();
      load(p, p.name);
      window.scrollTo(0, 0);
    };
    const remove = document.createElement("button");
    remove.className = "delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete " + p.name);
    remove.onclick = () => {
      if (!confirm(`Delete saved plan “${p.name}”?`)) return;
      const latest = readLibrary();
      if (!latest || !writePlans(latest.filter(other => other.name !== p.name))) return;
      if (active === p.name) {
        active = "";
        dirty = true;
      }
      updateComparison(active);
      refresh();
      showLibrary();
    };
    row.append(open, remove);
    list.append(row);
  }
}

function readLibrary() {
  try {
    return savedPlans();
  } catch {
    alert("Could not read saved plans. No saved plans have been changed.");
    return null;
  }
}

byId("openLibrary").onclick = () => {
  const latest = readLibrary();
  if (!latest) return;
  plans = latest;
  showLibrary();
  byId("libraryDialog").showModal();
};

byId("newPlan").onclick = () => {
  if (canReplace()) load({ days: 26, products: [{}], items: [] });
};

byId("addProduct").onclick = () => {
  for (const row of products.children) {
    if (!row.querySelector("input:invalid")) expand(row, false);
  }
  const row = addProduct();
  edited();
  row.querySelector("select").focus();
};

const picker = byId("picker");
const choices = byId("choices");
const search = byId("filter");
byId("pickRecipes").hidden = available.length < 2;
byId("pickRecipes").onclick = () => {
  choices.replaceChildren();
  search.value = "";
  for (const name of available) {
    const label = document.createElement("label");
    const title = document.createElement("span");
    title.textContent = name;
    const price = document.createElement("small");
    const product = fromRecipe(name);
    price.textContent = product.price ? pesos(product.price) + " per serving" : "Set price after adding";
    title.append(price);
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = "1";
    input.placeholder = "Qty / day";
    input.dataset.recipe = name;
    input.setAttribute("aria-label", name + " servings per day");
    label.append(title, input);
    choices.append(label);
  }
  byId("pickerForm").oninput();
  picker.showModal();
};
byId("pickerForm").oninput = () => {
  const query = search.value.trim().toLowerCase();
  let count = 0;
  for (const input of choices.querySelectorAll("input")) {
    input.parentElement.hidden = input.validity.valid && !input.dataset.recipe.toLowerCase().includes(query);
    if (input.value) count++;
  }
  byId("noMatch").hidden = Boolean(choices.querySelector("label:not([hidden])"));
  set("addSelected", count ? `Add ${count} product${count > 1 ? "s" : ""}` : "Add recipes");
  byId("addSelected").disabled = !count;
};
byId("pickerForm").onsubmit = event => {
  event.preventDefault();
  const selected = Array.from(choices.querySelectorAll("input")).filter(input => input.value);
  if (!selected.length) return;
  if (products.childElementCount === 1 && !products.querySelector("select").value &&
      !Array.from(products.querySelectorAll("input")).some(input => input.value)) products.replaceChildren();
  for (const input of selected) addProduct({ ...fromRecipe(input.dataset.recipe), daily: input.valueAsNumber });
  for (const row of products.children) expand(row, products.childElementCount === 1 || Boolean(row.querySelector("input:invalid")));
  picker.close();
  edited();
  products.querySelector("input:invalid")?.focus();
};

byId("addExpense").onclick = () => {
  const row = addExpense();
  edited();
  row.querySelector("input").focus();
};

plan.oninput = edited;
plan.onsubmit = event => event.preventDefault();
baseline.onchange = () => render(readPlan());

const planName = byId("planName");
planName.oninput = () => {
  const name = planName.value.trim();
  set("confirmSave", active && name === active ? "Save changes" : active ? "Save copy" : "Save plan");
};

byId("savePlan").onclick = () => {
  const invalid = plan.querySelector("input:invalid");
  if (invalid) {
    const row = invalid.closest(".product");
    if (row) expand(row, true);
    const details = invalid.closest("details");
    if (details) details.open = true;
    invalid.reportValidity();
    return;
  }
  planName.value = active;
  planName.oninput();
  byId("saveDialog").showModal();
  planName.select();
};

byId("saveForm").onsubmit = event => {
  event.preventDefault();
  const name = planName.value.trim();
  const latest = readLibrary();
  if (!latest) return;
  const previous = latest.find(p => p.name === name);
  const original = plans.find(p => p.name === name);
  if (previous && (name !== active || JSON.stringify(original) !== JSON.stringify(previous)) &&
      !confirm(`Replace the saved plan “${name}”?`)) return;
  const saved = { name, ...forCalculation(readPlan()) };
  if (!writePlans([saved, ...latest.filter(p => p.name !== name)])) return;
  byId("saveDialog").close();
  updateComparison(active || name);
  active = name;
  dirty = false;
  refresh();
};

const params = new URLSearchParams(location.search);
const requested = plans.find(p => p.name === params.get("plan"));
const requestedRecipe = params.get("recipe");
if (params.has("recipe") || params.has("plan")) history.replaceState(null, "", location.pathname);
if (draft?.data?.products?.length && Array.isArray(draft.data.items)) {
  load(draft.data, draft.active, draft.dirty);
} else {
  load({ days: 26, products: [{}], items: [] });
}
if (requested && canReplace()) load(requested, requested.name);
if (requestedRecipe) {
  const source = recipeCost(requestedRecipe);
  if (!source) {
    warning("This recipe has no usable cost. Check the recipe or enter its cost manually.");
  } else if ((!active && !dirty) || confirm(`Add “${requestedRecipe}” to this plan? Your saved plans will stay unchanged.`)) {
    const product = fromRecipe(requestedRecipe);
    if (dirty || active) {
      const row = addProduct(product);
      edited();
      inputIn(row, "daily").focus();
    } else {
      load({ days: 26, products: [product], items: [] }, "", true);
    }
  }
}
