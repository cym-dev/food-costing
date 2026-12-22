// Food Costing Calculator JavaScript
class FoodCostingCalculator {
  constructor() {
    this.currentRecipe = null;
    this.dirty = false;
    this.loadSavedRecipes();
    this.addIngredient(); // Add first ingredient row
    this.bindEvents();
  }

  bindEvents() {
    document.getElementById("editor").addEventListener("input", () => this.calculateCosts());

    // Keyboard shortcuts
    document.addEventListener("keydown", e => {
      if (e.ctrlKey && e.key === "s") {
        e.preventDefault();
        this.saveRecipe();
      }
      if (e.ctrlKey && e.key === "n") {
        e.preventDefault();
        this.newRecipe();
      }
    });
  }

  // Ingredient Management
  addIngredient(ingredient) {
    const table = document.getElementById("ingredientsTable");
    const row = table.insertRow();
    row.innerHTML = `
            <td>
                <input aria-label="Ingredient name" class="ingredient-name" placeholder="Ingredient name" list="ingredientsList">
            </td>
            <td data-label="Quantity">
                <input aria-label="Quantity" type="number" inputmode="decimal" class="ingredient-quantity" step="any" min="0" placeholder="0">
            </td>
            <td data-label="Unit">
                <select aria-label="Unit" class="ingredient-unit">
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="lb">lb</option>
                    <option value="oz">oz</option>
                    <option value="cup">cup</option>
                    <option value="tbsp">tbsp</option>
                    <option value="tsp">tsp</option>
                    <option value="ml">ml</option>
                    <option value="l">l</option>
                    <option value="piece">piece</option>
                    <option value="dozen">dozen</option>
                </select>
            </td>
            <td data-label="Unit cost (₱)">
                <input aria-label="Unit cost in pesos" type="number" inputmode="decimal" class="ingredient-cost" step="any" min="0" placeholder="0.00">
            </td>
            <td class="ingredient-total">₱0.00</td>
            <td>
                <button class="delete" aria-label="Remove ingredient" onclick="calculator.removeIngredient(this)">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
                </button>
            </td>
        `;
    const name = row.querySelector(".ingredient-name");
    if (ingredient) {
      name.value = ingredient.name;
      row.querySelector(".ingredient-quantity").value = ingredient.quantity;
      row.querySelector(".ingredient-unit").value = ingredient.unit;
      row.querySelector(".ingredient-cost").value = ingredient.cost;
    }
    return name;
  }

  removeIngredient(button) {
    button.closest("tr").remove();
    this.calculateCosts();
  }

  changeServings(delta) {
    const servings = document.getElementById("servings");
    servings.stepUp(delta);
    this.calculateCosts();
  }

  calculateCosts(edited = true) {
    let ingredients = 0;
    for (const row of document.querySelectorAll("#ingredientsTable tr")) {
      const quantity = row.querySelector(".ingredient-quantity");
      const cost = row.querySelector(".ingredient-cost");
      const name = row.querySelector(".ingredient-name");
      const started = Boolean(name.value.trim() || quantity.value || cost.value);
      name.setCustomValidity(started && !name.value.trim() ? "Enter an ingredient name." : "");
      quantity.setCustomValidity(started && !(quantity.valueAsNumber > 0) ? "Enter a quantity above zero." : "");
      cost.required = started;
      const unit = row.querySelector(".ingredient-unit").value;
      const total = Number(quantity.value) * Number(cost.value);
      row.querySelector(".ingredient-total").textContent = `₱${total.toFixed(2)}`;
      cost.parentElement.dataset.label = `₱ per ${unit}`;
      cost.setAttribute("aria-label", `Cost in pesos per ${unit}`);
      ingredients += total;
    }
    const labor = Number(document.getElementById("laborCost").value);
    const total = ingredients + labor;
    const servings = document.getElementById("servings");
    const portion = servings.validity.valid ? total / servings.valueAsNumber : null;
    this.updateCostDisplay("subtotal", ingredients);
    this.updateCostDisplay("ingredientCost", ingredients);
    this.updateCostDisplay("laborTotal", labor);
    this.updateCostDisplay("totalCost", total);
    this.updateCostDisplay("mobileCost", total);
    this.updateCostDisplay("costPerServing", portion);
    this.updateCostDisplay("mobileServing", portion);

    const price = Number(document.getElementById("sellingPrice").value);
    const showMargin = price > 0 && portion !== null;
    document.getElementById("split").hidden = !showMargin;
    const hint = document.getElementById("priceHint");
    hint.hidden = showMargin;
    hint.textContent = portion === null ? "Enter a whole number of servings above zero."
      : "Enter a selling price to see your margin.";
    this.updateCostDisplay("profit", showMargin ? price - portion : null);
    document.getElementById("profit").classList.toggle("loss", showMargin && price < portion);
    if (showMargin) {
      const share = portion / price * 100;
      document.getElementById("costShare").style.width = Math.min(100, share) + "%";
      document.getElementById("foodCostPercentage").textContent = share.toFixed(1) + "%";
      document.getElementById("profitMargin").textContent = (100 - share).toFixed(1) + "%";
    }
    if (edited) {
      this.dirty = true;
      document.querySelector(".notice")?.remove();
    }
    this.autoSave();
  }

  updateCostDisplay(elementId, value) {
    const element = document.getElementById(elementId);
    element.textContent = value === null ? "—" : `₱${value.toFixed(2)}`;
  }

  // Recipe Management
  canReplaceDraft() {
    return !this.dirty || confirm("Discard your draft? Changes since your last save will be lost.");
  }

  newRecipe() {
    if (!this.canReplaceDraft()) return;
    this.clearForm();
    document.getElementById("recipeName").focus();
  }

  saveRecipe() {
    const recipeName = document.getElementById("recipeName").value.trim();

    if (!recipeName) {
      document.getElementById("recipeName").focus();
      this.showMessage("Please enter a recipe name", "danger");
      return;
    }

    for (const input of document.querySelectorAll("#editor input")) {
      if (!input.reportValidity()) return;
    }
    const recipes = this.getSavedRecipes();
    if (Object.hasOwn(recipes, recipeName) && this.currentRecipe !== recipeName &&
        !confirm(`Replace the saved recipe “${recipeName}”?`)) return;

    const recipe = this.getRecipeData();
    recipe.name = recipeName;
    try {
      localStorage.setItem("foodCostingRecipes", JSON.stringify({ ...recipes, [recipeName]: recipe }));
    } catch {
      this.showMessage("Could not save. Check your browser storage.", "danger");
      return;
    }
    this.currentRecipe = recipeName;
    this.dirty = false;
    this.autoSave();
    document.getElementById("search").value = "";
    this.loadSavedRecipes();
    this.showMessage(`Recipe "${recipeName}" saved successfully!`, "success");
  }

  selectRecipe(recipeName) {
    const recipes = this.getSavedRecipes();
    const recipe = recipes[recipeName];

    if (recipe && this.canReplaceDraft()) {
      this.currentRecipe = recipeName;
      this.dirty = false;
      this.loadRecipeData(recipe);

      window.scrollTo(0, 0);
      this.showMessage(
        `Recipe "${recipeName}" loaded successfully!`,
        "success"
      );
    }
  }

  deleteRecipe(recipeName) {
    if (
      confirm(`Delete recipe "${recipeName}"? This action cannot be undone.`)
    ) {
      const recipes = this.getSavedRecipes();
      delete recipes[recipeName];
      if (this.currentRecipe === recipeName) {
        this.currentRecipe = null;
        this.dirty = true;
        this.autoSave();
      }
      localStorage.setItem("foodCostingRecipes", JSON.stringify(recipes));
      this.loadSavedRecipes();
      this.showMessage(`Recipe "${recipeName}" deleted`, "info");
    }
  }

  getRecipeData(draft = false) {
    const read = input => draft ? input.value : Number(input.value);
    const ingredients = [];
    for (const row of document.querySelectorAll("#ingredientsTable tr")) {
      const name = row.querySelector(".ingredient-name").value;
      const quantity = read(row.querySelector(".ingredient-quantity"));
      const unit = row.querySelector(".ingredient-unit").value;
      const cost = read(row.querySelector(".ingredient-cost"));
      if (draft || name.trim()) ingredients.push({ name, quantity, unit, cost });
    }
    return {
      name: document.getElementById("recipeName").value,
      servings: read(document.getElementById("servings")),
      sellingPrice: read(document.getElementById("sellingPrice")),
      laborCost: read(document.getElementById("laborCost")),
      ingredients,
      totalCost: document.getElementById("totalCost").textContent.slice(1),
      lastModified: new Date().toISOString(),
    };
  }

  loadRecipeData(recipe) {
    document.getElementById("recipeName").value = recipe.name;
    document.getElementById("servings").value = recipe.servings;
    document.getElementById("sellingPrice").value = recipe.sellingPrice;
    document.getElementById("laborCost").value = recipe.laborCost;

    // Clear existing ingredients
    document.getElementById("ingredientsTable").innerHTML = "";

    // Load ingredients
    if (!recipe.ingredients.length) this.addIngredient();
    recipe.ingredients.forEach(ingredient => this.addIngredient(ingredient));
    this.calculateCosts(false);
  }

  clearForm() {
    this.currentRecipe = null;
    this.dirty = false;
    this.loadRecipeData({ name: "", servings: 1, sellingPrice: "", laborCost: "", ingredients: [] });
  }

  // LocalStorage Management
  getSavedRecipes() {
    return JSON.parse(localStorage.getItem("foodCostingRecipes") || "{}");
  }

  loadSavedRecipes() {
    const recipes = this.getSavedRecipes();
    const container = document.getElementById("savedRecipes");

    const search = document.getElementById("search");
    const query = search.value.trim().toLowerCase();
    search.hidden = Object.keys(recipes).length < 2;
    if (search.hidden) search.value = "";
    container.replaceChildren();
    if (!Object.keys(recipes).length) {
      container.textContent = "Save a recipe to see it here.";
    }
    for (const name of Object.keys(recipes)) {
      if (!search.hidden && !name.toLowerCase().includes(query)) continue;
      const item = document.createElement("div");
      const open = document.createElement("button");
      open.textContent = name;
      const detail = document.createElement("small");
      const recipe = recipes[name];
      detail.textContent = `${recipe.servings} ${recipe.servings === 1 ? "serving" : "servings"} · ₱${recipe.totalCost} total`;
      open.append(detail);
      open.onclick = () => this.selectRecipe(name);
      const remove = document.createElement("button");
      remove.textContent = "×";
      remove.className = "delete";
      remove.setAttribute("aria-label", `Delete ${name}`);
      remove.onclick = () => this.deleteRecipe(name);
      item.append(open, remove);
      container.append(item);
    }
    if (!container.hasChildNodes()) container.textContent = "No matching recipes.";
  }

  autoSave() {
    const state = this.getRecipeData(true);
    state.currentRecipe = this.currentRecipe;
    state.dirty = this.dirty;
    const updating = this.currentRecipe && state.name.trim() === this.currentRecipe;
    document.getElementById("saveLabel").textContent = updating ? "Save changes"
      : this.currentRecipe ? "Save copy" : "Save recipe";
    const plan = document.getElementById("planRecipe");
    plan.hidden = !updating || this.dirty;
    if (!plan.hidden) plan.href = "business.html?recipe=" + encodeURIComponent(this.currentRecipe);
    const status = document.getElementById("status");
    try {
      localStorage.setItem("foodCostingCurrentState", JSON.stringify(state));
      status.textContent = this.dirty ? "Draft saved" : updating ? "Saved" : "New draft";
    } catch {
      status.textContent = "Draft not saved";
    }
  }

  loadAutoSave() {
    const state = JSON.parse(localStorage.getItem("foodCostingCurrentState"));
    if (!state) return;
    this.currentRecipe = state.currentRecipe || null;
    this.dirty = state.dirty ?? Boolean(state.name || state.ingredients.length || state.laborCost || state.sellingPrice);
    this.loadRecipeData(state);
  }

  // Utility Functions
  exportData() {
    const recipes = this.getSavedRecipes();
    const dataStr = JSON.stringify(recipes, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(dataBlob);
    link.download = "food_costing_recipes.json";
    link.click();

    this.showMessage("Recipes exported successfully!", "success");
  }

  importData() {
    // Create a file input element
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json";
    fileInput.style.display = "none";

    fileInput.addEventListener("change", event => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = e => {
        try {
          const importedData = JSON.parse(e.target.result);

          // Validate the imported data structure
          if (typeof importedData !== "object" || importedData === null) {
            throw new Error("Invalid file format: Expected JSON object");
          }

          // Check if it's a valid recipes format
          const isValidFormat = Object.values(importedData).every(
            recipe =>
              recipe &&
              typeof recipe.name === "string" &&
              Array.isArray(recipe.ingredients) &&
              typeof recipe.servings === "number"
          );

          if (!isValidFormat) {
            throw new Error("Invalid recipes format: Missing required fields");
          }

          // Ask user if they want to merge or replace
          const shouldMerge = confirm(
            `Import ${Object.keys(importedData).length} recipes?\n\n` +
              "Click OK to MERGE with existing recipes\n" +
              "Click Cancel to REPLACE all existing recipes"
          );

          if (!shouldMerge && !confirm("Replace all saved recipes with the imported file?")) return;
          let existingRecipes = {};
          if (shouldMerge) {
            existingRecipes = this.getSavedRecipes();
          }

          // Merge or replace recipes
          const finalRecipes = { ...existingRecipes, ...importedData };

          // Save to localStorage
          localStorage.setItem(
            "foodCostingRecipes",
            JSON.stringify(finalRecipes)
          );

          if (this.currentRecipe && (!shouldMerge || Object.hasOwn(importedData, this.currentRecipe))) {
            this.currentRecipe = null;
            this.dirty = true;
            this.autoSave();
          }
          this.loadSavedRecipes();

          const importCount = Object.keys(importedData).length;
          const totalCount = Object.keys(finalRecipes).length;

          this.showMessage(
            `Successfully imported ${importCount} recipes! Total recipes: ${totalCount}`,
            "success"
          );
        } catch (error) {
          console.error("Import error:", error);
          this.showMessage(`Import failed: ${error.message}`, "danger");
        }
      };

      reader.readAsText(file);
    });

    // Trigger file selection
    document.body.appendChild(fileInput);
    fileInput.click();
    document.body.removeChild(fileInput);
  }

  clearAllData() {
    if (confirm("Clear all saved recipes? This action cannot be undone.")) {
      localStorage.removeItem("foodCostingRecipes");
      localStorage.removeItem("foodCostingCurrentState");
      this.loadSavedRecipes();
      this.clearForm();
      this.showMessage("Recipes cleared", "info");
    }
  }

  showMessage(message, type = "info") {
    document.querySelector(".notice")?.remove();
    const notice = document.createElement("div");
    notice.className = `notice ${type}`;
    notice.setAttribute("role", "status");
    notice.textContent = message;
    document.body.append(notice);
    setTimeout(() => notice.remove(), 3000);
  }
}

const calculator = new FoodCostingCalculator();
calculator.loadAutoSave();
const requestedRecipe = new URLSearchParams(location.search).get("recipe");
if (requestedRecipe && Object.hasOwn(calculator.getSavedRecipes(), requestedRecipe)) {
  calculator.selectRecipe(requestedRecipe);
  history.replaceState(null, "", location.pathname);
}
