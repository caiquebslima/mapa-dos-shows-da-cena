import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// Runs axe with WCAG 2.2 AA rules and fails on any violation.
export async function expectNoA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
