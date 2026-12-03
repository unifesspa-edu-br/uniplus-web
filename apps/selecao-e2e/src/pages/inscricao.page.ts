import { type Page, type Locator } from '@playwright/test';

export class InscricaoPage {
  readonly page: Page;
  readonly heading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
  }

  /** Abre a lista das inscrições do processo: a aba Inscrições do acompanhamento. */
  async goto(processoId: string): Promise<void> {
    await this.page.goto(`/acompanhamento/processos/${processoId}?aba=inscricoes`);
  }
}
