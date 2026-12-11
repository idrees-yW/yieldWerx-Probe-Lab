import { type Locator } from '@playwright/test';

import { BasePage } from './BasePage';

export interface BinColorRow {
  name: string;
  color: string;
  description: string;
}

/**
 * GDBN / GDBN-Z Bin Colors (/GDBN/UpdateBinColors). Recon r2: one row per
 * color with a disabled name input `Name N`, a jscolor input `Color N` (hex
 * without '#', background painted with the color) and a description span;
 * Save is input#edit.
 */
export class BinColorsPage extends BasePage {
  readonly path = '/GDBN/UpdateBinColors';

  get nameInputs(): Locator {
    return this.page.locator('input.inp-name');
  }

  colorInput(index: number): Locator {
    return this.page.getByTestId(`Color ${index + 1}`);
  }

  async rows(): Promise<BinColorRow[]> {
    await this.nameInputs.first().waitFor({ state: 'visible', timeout: 20_000 });
    return this.page.locator('input.inp-name').evaluateAll((inputs) =>
      inputs.map((n) => {
        const row = n.closest('[id="container-update-bin-color"]') ?? n.parentElement?.parentElement;
        const color = row?.querySelector('input.inp-clr') as HTMLInputElement | null;
        return {
          name: (n as HTMLInputElement).value.trim(),
          color: (color?.value ?? '').trim(),
          description: (row?.querySelector('.inp-description')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        };
      }),
    );
  }

  /** Types a hex color (with or without '#') into the jscolor field and commits it. */
  async setColor(index: number, hex: string): Promise<void> {
    const input = this.colorInput(index);
    await input.click();
    await input.fill(hex.replace(/^#/, ''));
    await input.press('Enter');
    await input.dispatchEvent('change');
    await this.page.getByRole('heading', { name: /Bin Colors/ }).click();
  }

  /** The swatch is the input's own painted background, as rgb(). */
  async swatchRgb(index: number): Promise<string> {
    return this.colorInput(index).evaluate((e) => getComputedStyle(e).backgroundColor);
  }

  async save(): Promise<void> {
    await this.page.getByRole('button', { name: 'Save', exact: true }).click();
  }
}
