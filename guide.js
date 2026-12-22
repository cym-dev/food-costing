(() => {
  const button = document.getElementById("guideButton");
  const dialog = document.createElement("dialog");
  dialog.id = "guide";
  dialog.setAttribute("aria-labelledby", "guideTitle");
  dialog.innerHTML = `
    <div class="guide-top">
      <button type="button" id="guideHome">‹ Guide</button>
      <span id="guideStep"></span>
      <button type="button" id="guideClose" aria-label="Close guide">×</button>
    </div>
    <h2 id="guideTitle" tabindex="-1"></h2>
    <div id="guideContent"></div>
    <p id="guideError" role="alert"></p>
  `;
  document.body.append(dialog);
  const get = id => dialog.querySelector("#" + id);
  const content = get("guideContent");
  const title = get("guideTitle");
  let highlight;
  let imported = false;
  let originalScroll;
  let openedDetails;

  function clearHighlight() {
    highlight?.classList.remove("guide-focus");
    highlight = null;
    if (openedDetails) openedDetails.open = false;
    openedDetails = null;
    dialog.classList.remove("tour");
    if (originalScroll != null) window.scrollTo(0, originalScroll);
    originalScroll = null;
  }

  function show(heading, html, step = "") {
    clearHighlight();
    title.textContent = heading;
    content.innerHTML = html;
    get("guideError").textContent = "";
    get("guideHome").hidden = false;
    get("guideStep").textContent = step;
    if (!dialog.open) dialog.showModal();
    title.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function home() {
    show("How can we help?", `
      <button class="guide-choice" id="tourStart"><b>Take the app tour</b><span>Follow a recipe from costing to the dashboard.</span></button>
      <button class="guide-choice" id="moveOut"><b>Export a backup</b><span>Old device · Save all recipes and plans in one file.</span></button>
      <button class="guide-choice" id="moveIn"><b>Import a backup</b><span>New device · Preview your file and add your data.</span></button>
      <p>Data stays in this browser. Changes don’t sync between devices.</p>`);
    get("guideHome").hidden = true;
    get("tourStart").onclick = () => go(0);
    get("moveOut").onclick = exportGuide;
    get("moveIn").onclick = importGuide;
  }

  const steps = [
    ["index", "#editor section", "Start with one batch",
      "Name your recipe and enter how many servings it makes. Enter the selling price for one serving and the labor cost for the whole batch."],
    ["index", "#editor section + section", "Match the quantity and unit",
      "For 500 g of chicken priced at ₱200 per kg, enter 0.5, choose kg and enter 200. That adds ₱100. Use Add ingredient for each extra item."],
    ["index", "#summary", "Check your cost and save",
      "Review the cost and profit per serving. Choose Save recipe to keep it in Saved recipes, then Calculate monthly profit to plan sales. Drafts stay on this device."],
    ["index", "#library", "Find and export recipes",
      "Open a saved recipe here. Under Manage recipes, Export recipes downloads just your recipes. To move business plans and expenses too, open Guide and choose Export a backup."],
    ["business", "#products", "Build your menu",
      "Choose a recipe or type a cost, price and daily sales quantity. Open Packaging & selling fees for product costs. Add product lets you plan a full menu."],
    ["business", "#expensesPanel", "Enter shared bills once",
      "Set your open days and profit goal above. Add rent, wages and utilities with their frequency. Skip any labor or packaging already counted."],
    ["business", "#summary", "Save your monthly plan",
      "Check profit after expenses and your break-even target. Tap Save plan and give it a name. To try another scenario, change the numbers and save under a different name."],
    ["dashboard", "#planReport, #emptyPlan", "Review your forecast",
      "Choose a saved plan to see which products cover your bills. Print report makes a readable copy. Export report includes only the selected plan. Use Guide for a device backup."],
  ];

  function go(index) {
    const [page, selector, heading, text] = steps[index];
    if (!location.pathname.endsWith("/" + page + ".html") && !(page === "index" && location.pathname.endsWith("/"))) {
      location.replace(page + ".html#tour-" + index);
      return;
    }
    const last = index === steps.length - 1;
    show(heading, `
      <p>${text}</p>
      <div class="guide-actions">
        <button id="tourBack">${index ? "Back" : "Exit tour"}</button>
        ${last ? '<button id="tourFinish">Finish</button>' : ""}
        <button class="guide-primary" id="tourNext">${last ? "Move data" : "Next"}</button>
      </div>`, `Step ${index + 1} of ${steps.length}`);
    get("tourBack").onclick = () => index ? go(index - 1) : dialog.close();
    if (last) get("tourFinish").onclick = () => dialog.close();
    get("tourNext").onclick = () => last ? exportGuide() : go(index + 1);
    dialog.classList.add("tour");
    originalScroll = window.scrollY;
    highlight = [...document.querySelectorAll(selector)].find(el => !el.hidden);
    highlight.classList.add("guide-focus");
    openedDetails = highlight.querySelector("#library details:not([open])");
    if (openedDetails) openedDetails.open = true;
    const rect = highlight.getBoundingClientRect();
    const room = dialog.getBoundingClientRect().top;
    window.scrollBy(0, rect.top - Math.max(14, (room - rect.height) / 2));
  }

  function counts(recipes, plans) {
    return `${recipes} recipe${recipes === 1 ? "" : "s"} and ${plans} plan${plans === 1 ? "" : "s"}`;
  }

  function fail(error) {
    get("guideError").textContent = error instanceof SyntaxError
      ? "This isn’t valid JSON. Choose the original backup file."
      : error instanceof DOMException ? "Could not access the file or browser storage. Check permissions and available space."
      : error.message;
  }

  function exportGuide() {
    show("Move to another device", `
      <p class="guide-data" id="backupCount"></p>
      <p id="draftReminder" hidden></p>
      <ol>
        <li><b>Save your work first.</b> The backup includes all saved recipes and business plans, including expenses. Unfinished drafts stay here.</li>
        <li><b>Download the backup.</b> Find the .json file in Downloads or your phone’s Files app.</li>
        <li><b>Transfer the file privately.</b> Use AirDrop, a USB cable or your own cloud drive. The file contains your business costs.</li>
        <li><b>On the new device</b>, open Food Costing Pro and choose Guide → Import a backup.</li>
      </ol>
      <button class="guide-primary" id="downloadBackup" disabled>Download backup</button>
      <p id="downloadStatus" role="status"></p>
      <button class="guide-secondary" id="switchImport">Already on the new device? Import a backup</button>`);
    get("switchImport").onclick = importGuide;
    try {
      const data = transfer.backup();
      const unsaved = [];
      for (const [key, name] of [["foodCostingCurrentState", "recipe"], ["foodCostingBusinessDraft", "business plan"]]) {
        try {
          if (JSON.parse(localStorage.getItem(key))?.dirty) unsaved.push(name);
        } catch {
          unsaved.push(name);
        }
      }
      if (unsaved.length) {
        get("draftReminder").hidden = false;
        get("draftReminder").textContent = "You have unsaved changes to your " + unsaved.join(" and ") + ". Save them before moving.";
      }
      const recipes = Object.keys(data.recipes).length;
      const plans = data.plans.length;
      get("backupCount").textContent = recipes || plans ? counts(recipes, plans) + " saved here" : "Save a recipe or business plan to create a backup.";
      get("downloadBackup").disabled = !recipes && !plans;
      get("downloadBackup").onclick = () => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
        link.download = `food-costing-backup-${data.created.slice(0, 10)}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        get("downloadStatus").textContent = "Look for " + link.download + ". Keep your original data until you verify the copy.";
      };
    } catch (error) {
      fail(error);
    }
  }

  function importGuide() {
    show("Import a backup", `
      <p>On your new device, choose the .json file from the old device. You’ll review the contents before anything is added.</p>
      <label class="guide-file">Choose backup file<input id="backupFile" type="file" accept=".json,application/json"></label>
      <div id="preview" role="status"></div>
      <button class="guide-secondary" id="switchExport">Need a file? Export from the old device</button>`);
    get("switchExport").onclick = exportGuide;
    get("backupFile").onchange = async event => {
      const input = event.target;
      const file = input.files[0];
      if (!file) return;
      get("guideError").textContent = "";
      const preview = get("preview");
      preview.textContent = "Checking file…";
      try {
        const text = await file.text();
        if (!dialog.open || !input.isConnected || input.files[0] !== file) return;
        const incoming = transfer.parse(JSON.parse(text));
        const local = transfer.backup();
        const result = transfer.merge(local, incoming);
        const total = Object.keys(incoming.recipes).length + incoming.plans.length;
        const added = result.newRecipes + result.newPlans;
        preview.innerHTML = `
          <p class="guide-data">${incoming.type} · ${counts(Object.keys(incoming.recipes).length, incoming.plans.length)}</p>
          <p>${added ? "Ready to add " + counts(result.newRecipes, result.newPlans) + "." : "Everything in this file is already here."}
          ${total > added ? (total - added) + " identical copies skipped." : ""}
          ${result.renamed ? result.renamed + " name conflicts will be saved as numbered copies." : ""}</p>
          <p>Existing recipes, plans and drafts stay unchanged.</p>
          ${added ? '<button id="confirmImport" class="guide-primary">Import now</button>' : ""}`;
        if (added) get("confirmImport").onclick = () => {
          try {
            transfer.restore(local, result);
            imported = true;
            show("Import complete", `
              <p class="guide-data">Added ${counts(result.newRecipes, result.newPlans)}</p>
              <p>This device now has ${counts(Object.keys(result.recipes).length, result.plans.length)}.</p>
              <p>Check Saved recipes in Recipes and Saved plans in Business. Open a few entries and compare totals before clearing the old device.</p>
              <button id="finishImport" class="guide-primary">Done</button>`);
            get("guideHome").hidden = true;
            get("finishImport").onclick = () => dialog.close();
          } catch (error) {
            fail(error);
          }
        };
      } catch (error) {
        input.value = "";
        preview.replaceChildren();
        fail(error);
      }
    };
  }

  button.onclick = home;
  document.querySelectorAll("[data-transfer]").forEach(el => el.onclick = exportGuide);
  get("guideHome").onclick = home;
  get("guideClose").onclick = () => dialog.close();
  dialog.onclose = () => {
    clearHighlight();
    if (imported) location.reload();
  };
  const route = location.hash.match(/^#tour-(\d+)$/);
  if (route && steps[Number(route[1])]) {
    history.replaceState(null, "", location.pathname);
    go(Number(route[1]));
  }
})();
