// Food Costing Calculator JavaScript
class FoodCostingCalculator {
  constructor() {
    this.ingredients = [];
    this.currentRecipe = null;
    this.isCalculating = false; // Prevent recursion
    this.autoSaveTimer = null; // For debounced auto-save
    this.init();
  }

  init() {
    this.loadSavedRecipes();
    this.addIngredient(); // Add first ingredient row
    this.bindEvents();
  }

  bindEvents() {
    document.querySelector(".workspace").addEventListener("input", () => this.calculateCosts());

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
  addIngredient() {
    const table = document.getElementById("ingredientsTable");
    const row = table.insertRow();
    row.innerHTML = `
            <td>
                <input aria-label="Ingredient name" class="ingredient-name" placeholder="Ingredient name" list="ingredientsList">
            </td>
            <td data-label="Quantity">
                <input aria-label="Quantity" type="number" inputmode="decimal" class="ingredient-quantity" step="0.01" min="0" placeholder="0">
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
                <input aria-label="Unit cost in pesos" type="number" inputmode="decimal" class="ingredient-cost" step="0.01" min="0" placeholder="0.00">
            </td>
            <td class="ingredient-total">₱0.00</td>
            <td>
                <button class="delete" aria-label="Remove ingredient" onclick="calculator.removeIngredient(this)">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>
                </button>
            </td>
        `;
    return row.querySelector("input");
  }

  removeIngredient(button) {
    button.closest("tr").remove();
    this.calculateCosts();
  }

  // Cost Calculations
  calculateCosts() {
    // Prevent recursion by checking if already calculating
    if (this.isCalculating) return;
    this.isCalculating = true;

    const rows = document.querySelectorAll("#ingredientsTable tr");
    let totalIngredientCost = 0;

    rows.forEach(row => {
      const quantity = parseFloat(
        row.querySelector(".ingredient-quantity")?.value || 0
      );
      const cost = parseFloat(
        row.querySelector(".ingredient-cost")?.value || 0
      );
      const total = quantity * cost;

      const totalElement = row.querySelector(".ingredient-total");
      if (totalElement) {
        totalElement.textContent = `₱${total.toFixed(2)}`;
      }

      totalIngredientCost += total;
    });

    const laborCost = parseFloat(
      document.getElementById("laborCost").value || 0
    );
    const servings = Math.max(1, parseInt(document.getElementById("servings").value) || 1);

    const totalCost = totalIngredientCost + laborCost;
    const costPerServing = totalCost / servings;

    // Update display
    this.updateCostDisplay("totalCost", totalCost);
    this.updateCostDisplay("mobileCost", totalCost);
    this.updateCostDisplay("costPerServing", costPerServing);

    this.calculateProfitability();

    // Reset the calculating flag
    this.isCalculating = false;

    // Auto-save with debounce
    this.debouncedAutoSave();
  }

  calculateProfitability() {
    const sellingPrice = parseFloat(
      document.getElementById("sellingPrice").value || 0
    );
    const costPerServing = parseFloat(
      document.getElementById("costPerServing").textContent.replace("₱", "") ||
        0
    );

    if (sellingPrice > 0) {
      const profit = sellingPrice - costPerServing;
      const profitMargin = (profit / sellingPrice) * 100;
      const foodCostPercentage = (costPerServing / sellingPrice) * 100;

      document.getElementById(
        "profitMargin"
      ).textContent = `${profitMargin.toFixed(1)}%`;
      document.getElementById(
        "foodCostPercentage"
      ).textContent = `${foodCostPercentage.toFixed(1)}%`;

      // Color coding for profitability
      const marginElement = document.getElementById("profitMargin");
      const costElement = document.getElementById("foodCostPercentage");

      if (profitMargin >= 60) {
        marginElement.className = "text-success";
      } else if (profitMargin >= 30) {
        marginElement.className = "text-warning";
      } else {
        marginElement.className = "text-danger";
      }

      if (foodCostPercentage <= 30) {
        costElement.className = "text-success";
      } else if (foodCostPercentage <= 40) {
        costElement.className = "text-warning";
      } else {
        costElement.className = "text-danger";
      }
    } else {
      document.getElementById("profitMargin").textContent = "0%";
      document.getElementById("foodCostPercentage").textContent = "0%";
    }
  }

  updateCostDisplay(elementId, value) {
    const element = document.getElementById(elementId);
    element.textContent = `₱${value.toFixed(2)}`;
  }

  // Recipe Management
  newRecipe() {
    if (confirm("Start a new recipe? Unsaved changes will be lost.")) {
      this.clearForm();
      this.currentRecipe = null;
      this.showMessage("New recipe started", "success");
    }
  }

  // Debounced auto-save to prevent loops
  debouncedAutoSave() {
    clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = setTimeout(() => {
      this.autoSave();
    }, 500);
  }

  saveRecipe() {
    const recipeName = document.getElementById("recipeName").value.trim();

    if (!recipeName) {
      document.getElementById("recipeName").focus();
      this.showMessage("Please enter a recipe name", "danger");
      return;
    }

    const recipe = this.getRecipeData();
    const recipes = this.getSavedRecipes();

    recipes[recipeName] = recipe;
    localStorage.setItem("foodCostingRecipes", JSON.stringify(recipes));

    this.currentRecipe = recipeName;
    this.loadSavedRecipes();
    this.showMessage(`Recipe "${recipeName}" saved successfully!`, "success");
  }

  selectRecipe(recipeName) {
    const recipes = this.getSavedRecipes();
    const recipe = recipes[recipeName];

    if (recipe) {
      this.loadRecipeData(recipe);
      this.currentRecipe = recipeName;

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
      if (this.currentRecipe === recipeName) this.currentRecipe = null;
      localStorage.setItem("foodCostingRecipes", JSON.stringify(recipes));
      this.loadSavedRecipes();
      this.showMessage(`Recipe "${recipeName}" deleted`, "info");
    }
  }

  getRecipeData() {
    const rows = document.querySelectorAll("#ingredientsTable tr");
    const ingredients = [];

    rows.forEach(row => {
      const name = row.querySelector(".ingredient-name")?.value || "";
      const quantity = parseFloat(
        row.querySelector(".ingredient-quantity")?.value || 0
      );
      const unit = row.querySelector(".ingredient-unit")?.value || "";
      const cost = parseFloat(
        row.querySelector(".ingredient-cost")?.value || 0
      );

      if (name && quantity > 0) {
        ingredients.push({ name, quantity, unit, cost });
      }
    });

    return {
      name: document.getElementById("recipeName").value,
      servings: Math.max(1, parseInt(document.getElementById("servings").value) || 1),
      sellingPrice: parseFloat(
        document.getElementById("sellingPrice").value || 0
      ),
      laborCost: parseFloat(document.getElementById("laborCost").value || 0),
      ingredients: ingredients,
      totalCost: document
        .getElementById("totalCost")
        .textContent.replace("₱", ""),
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
    recipe.ingredients.forEach(ingredient => {
      this.addIngredient();
      const rows = document.querySelectorAll("#ingredientsTable tr");
      const lastRow = rows[rows.length - 1];

      lastRow.querySelector(".ingredient-name").value = ingredient.name;
      lastRow.querySelector(".ingredient-quantity").value = ingredient.quantity;
      lastRow.querySelector(".ingredient-unit").value = ingredient.unit;
      lastRow.querySelector(".ingredient-cost").value = ingredient.cost;
    });

    this.calculateCosts();
  }

  clearForm() {
    document.getElementById("recipeName").value = "";
    document.getElementById("servings").value = "1";
    document.getElementById("sellingPrice").value = "";
    document.getElementById("laborCost").value = "0";
    document.getElementById("ingredientsTable").innerHTML = "";
    this.addIngredient();
    this.calculateCosts();
  }

  // LocalStorage Management
  getSavedRecipes() {
    return JSON.parse(localStorage.getItem("foodCostingRecipes") || "{}");
  }

  loadSavedRecipes() {
    const recipes = this.getSavedRecipes();
    const container = document.getElementById("savedRecipes");

    container.replaceChildren();
    if (!Object.keys(recipes).length) {
      container.textContent = "Save a recipe to see it here.";
    }
    for (const name of Object.keys(recipes)) {
      const item = document.createElement("div");
      const open = document.createElement("button");
      open.textContent = name;
      open.onclick = () => this.selectRecipe(name);
      const remove = document.createElement("button");
      remove.textContent = "×";
      remove.className = "delete";
      remove.setAttribute("aria-label", `Delete ${name}`);
      remove.onclick = () => this.deleteRecipe(name);
      item.append(open, remove);
      container.append(item);
    }
  }

  autoSave() {
    const recipeName = document.getElementById("recipeName").value.trim();
    if (recipeName && this.currentRecipe === recipeName) {
      // Auto-save current recipe
      const recipe = this.getRecipeData();
      const recipes = this.getSavedRecipes();
      recipes[recipeName] = recipe;
      localStorage.setItem("foodCostingRecipes", JSON.stringify(recipes));
    }

    // Save current state
    const currentState = this.getRecipeData();
    localStorage.setItem(
      "foodCostingCurrentState",
      JSON.stringify(currentState)
    );
  }

  loadAutoSave() {
    const currentState = localStorage.getItem("foodCostingCurrentState");
    if (currentState) {
      const state = JSON.parse(currentState);
      this.loadRecipeData(state);
    }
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

          // Refresh the UI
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
      this.showMessage("All data cleared", "info");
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
const requestedRecipe = new URLSearchParams(location.search).get("recipe");
if (requestedRecipe && Object.hasOwn(calculator.getSavedRecipes(), requestedRecipe)) {
  calculator.selectRecipe(requestedRecipe);
  history.replaceState(null, "", location.pathname);
} else {
  calculator.loadAutoSave();
}

window.addEventListener("pagehide", () => calculator.autoSave());
