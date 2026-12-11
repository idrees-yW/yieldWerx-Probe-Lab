import { type Locator, type Page } from '@playwright/test';

import { BaseComponent } from './BaseComponent';

/**
 * "Create GDBN Filters" dialog (#create-filter) on GDBN Filters. Recon ids:
 * fname (Filter Name), gross-value (Filter Type select: Gross / Repeater),
 * row-value / column-value, save-value1 ("Draw"), save ("Save"),
 * update-value ("Update", shown when editing). The drawn matrix renders as
 * inputs inside #matrix, row-major.
 */
export class FilterDialog extends BaseComponent {
  constructor(page: Page) {
    super(page, page.getByTestId('create-filter'));
  }

  async waitOpen(): Promise<void> {
    await this.byTestId('fname').waitFor({ state: 'visible', timeout: 20_000 });
  }

  get matrixCells(): Locator {
    return this.byTestId('matrix').getByTestId('mytextBox');
  }

  async setName(name: string): Promise<void> {
    await this.byTestId('fname').fill(name);
  }

  async selectType(type: string): Promise<void> {
    await this.byTestId('gross-value').selectOption({ label: type });
  }

  async draw(rows: number, cols: number): Promise<void> {
    await this.byTestId('row-value').fill(String(rows));
    await this.byTestId('row-value').dispatchEvent('change');
    await this.byTestId('column-value').fill(String(cols));
    await this.byTestId('column-value').dispatchEvent('change');
    await this.byTestId('save-value1').click();
    await this.matrixCells.first().waitFor({ state: 'visible', timeout: 10_000 });
  }

  async setEveryCell(value: string): Promise<void> {
    const n = await this.matrixCells.count();
    for (let i = 0; i < n; i++) await this.matrixCells.nth(i).fill(value);
  }

  async cellCount(): Promise<number> {
    return this.matrixCells.count();
  }

  async setCentreCell(value: string): Promise<void> {
    const rows = Number(await this.byTestId('row-value').inputValue());
    const cols = Number(await this.byTestId('column-value').inputValue());
    const idx = Math.floor(rows / 2) * cols + Math.floor(cols / 2);
    await this.matrixCells.nth(idx).fill(value);
  }

  async save(): Promise<void> {
    await this.byTestId('save').click();
  }

  async update(): Promise<void> {
    await this.byTestId('update-value').click();
  }

  async isOpen(): Promise<boolean> {
    return this.byTestId('fname').isVisible();
  }

  async errorText(): Promise<string> {
    return ((await this.byTestId('error-message').textContent().catch(() => '')) ?? '').trim();
  }
}
