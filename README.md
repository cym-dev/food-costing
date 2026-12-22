# Food Costing Calculator

Food Costing Pro helps food businesses cost a recipe, plan monthly sales and expenses across a menu, and compare projected profits. Open `index.html` in a modern browser or serve the folder as a static site.

## Start with one product

1. In **Recipes**, enter the name, servings, labor and ingredients. Enter the cost for one unit of the selected measurement.
2. Set the selling price per serving. Choose **Save recipe**, then **Calculate monthly profit**.
3. In **Business**, enter the expected servings per day and days open. The default is 26 days. You can also start directly in Business by entering a cost and price manually.
4. Include packaging and selling fees if applicable. Enter monthly expenses once, then choose **Save plan** and give it a name.

## Plan a menu or compare branches

- **Add product** adds one item. With two or more saved recipes, **Add from recipes** lets you search and enter daily quantities for several at once.
- **Shared expenses** apply to the entire plan. Enter only costs you have not already included in recipe labor, packaging or selling fees. Per-serving expenses apply to every serving. Daily bills follow open days. Weekly bills use 52/12 and annual bills use 1/12. “This month only” counts once in the saved scenario. Remove it when reusing the plan for another month.
- **Saved plans** reopens a scenario. Change the inputs and select a baseline in **Compare plans**. Saving with a different name keeps the original. For example, compare a branch with delivery fees against pickup only.
- The browser keeps an unfinished draft separately. Saved plans retain the original recipe cost and serving count even if a recipe is edited or deleted. **Update cost** picks up a changed recipe cost and keeps the plan’s selling price.

## Understand the estimate

Monthly profit before tax equals sales less recipe costs, packaging, fees and shared expenses. The amount left per serving covers shared bills first. Break-even divides those bills by the average amount left per serving, weighted by planned quantities. The daily profit target includes the monthly goal. Both assume a constant sales mix and round up to whole servings. Single-product plans also show the minimum price at the planned volume, rounded up to a centavo.

**Dashboard** ranks each product by its monthly contribution before shared bills. It flags losses even when the whole plan is profitable. Test changes to volume and season without changing a saved plan. The pricing simulator uses recipe costs only. All figures are estimates based on the inputs, with no live sales feed.

## Tour and device transfer

Choose **Guide → Take the app tour** on any page to walk through Recipes, Business and Dashboard. Use Back and Next to move between steps, or close the guide to return to the app.

1. **Old device** — Save your recipe and business plan edits. Select **Guide → Export a backup → Download backup**. The JSON file includes every saved recipe and plan, including product costs and expense lines. Unfinished drafts stay in the original browser.
2. **Transfer** — Find the file in Downloads or Files. Use AirDrop, a USB cable or a private drive to copy it to the new device. Keep it private because it contains business costs.
3. **New device** — Open Food Costing Pro in the browser you intend to keep using. Select **Guide → Import a backup → Choose backup file**. Review the counts and choose **Import now**. Matching copies are skipped and different records with the same name get numbered copies. Existing drafts stay in place.
4. **Verify** — Check **Saved recipes** and **Saved plans**, then compare totals in Dashboard before clearing any data on the original device. This is a one-time copy. Later edits do not sync.

## Save and share

Use **Print report** to print or save a PDF where supported. **Share summary** shares the plan name and totals. **Export report** downloads all saved recipes, the selected plan and its forecast as JSON. For a file you can import in Recipes, use **Manage recipes → Export recipes**. Guide can also import a recipe-only file or a dashboard report. A report only carries its selected plan. Use a device backup to move all plans.

Run `node --test business.test.js transfer.test.js` to verify calculations and backup handling.

### Recipe Management

- **Save Recipe**: Click "Save Recipe" to store in local storage
- **Load Recipe**: Open “Saved recipes” and choose a recipe
- **New Recipe**: Start fresh with "New Recipe" button
- **Auto-save**: Your draft stays in this browser. Use “Save changes” to update a saved recipe, or change its name to save a copy.

### Cost Analysis

The calculator provides several key metrics:

- **Total Cost**: Sum of all ingredient and labor costs
- **Cost Per Serving**: Total cost divided by number of servings
- **Profit Margin**: Percentage profit if selling price is entered
- **Cost share**: Percentage of the selling price spent on ingredients and labor

The yellow part of the bar shows cost and the green part shows margin. If cost exceeds the selling price, the profit per serving appears in red and the margin is negative.

## Technical Details

The app uses HTML, CSS and JavaScript without a build step. `script.js` handles recipes, `business.js` contains the shared calculations, `planner.js` manages the plan editor, and `dashboard.js` produces reports.

### Data Storage

Data stays in the current browser for this site. It does not sync between devices or accounts. Clearing site data deletes local recipes, drafts and plans.

- `foodCostingRecipes` and `foodCostingCurrentState` hold recipes and the working recipe.
- `foodCostingBusinessPlans` and `foodCostingBusinessDraft` hold saved plans and the working plan.

## Customization

### Adding New Ingredient Suggestions

Edit the `<datalist>` in `index.html` to add more ingredient suggestions:

```html
<datalist id="ingredientsList">
  <option value="Your Ingredient">
    <!-- Add more options here -->
  </option>
</datalist>
```

### Modifying Units

Edit the unit dropdown in the `addIngredient()` function in `script.js`:

```javascript
<option value="your-unit">your-unit</option>
```

### Styling Changes

Modify `styles.css` to change colors, fonts, or layout:

```css
:root {
  --green: #12634d;
  --forest: #104736;
}
```

## Keyboard Shortcuts

- **Ctrl + S**: Save current recipe
- **Ctrl + N**: Start new recipe
- **Tab**: Navigate between form fields

## Tips for Best Results

1. **Accurate Measurements**: Use consistent units for better calculations
2. **Include All Costs**: Don't forget labor, utilities, and overhead costs
3. **Regular Updates**: Update ingredient costs regularly for accuracy
4. **Test Portions**: Verify serving sizes match your actual portions
5. **Backup Data**: Export your recipes regularly as backup

## Troubleshooting

### Data Not Saving

- Ensure JavaScript is enabled in your browser
- Check if browser supports Local Storage
- Check whether the browser allows storage on this site

### Calculations Not Updating

- Verify all numeric fields have valid numbers
- Check for JavaScript console errors
- Ensure all required fields are filled

## Future Enhancements

- Ingredient database with average costs
- Recipe scaling (multiply/divide servings)
- Cost history tracking
- Multi-currency support
- Cloud storage integration
- Recipe sharing features
- Nutritional information
- Photo attachments for recipes

## License

This project is open source and available under the MIT License.

## Support

For questions or support, please refer to the documentation or create an issue in the project repository.
