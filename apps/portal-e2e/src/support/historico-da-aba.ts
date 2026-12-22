import { expect, type Page } from '@playwright/test';

/**
 * O endereço de cada entrada do histórico, lido antes de qualquer código da aplicação: o registro
 * é instalado antes dos scripts da página, então vê o que a entrada guardava, e não o que a
 * aplicação deixaria depois de retirar a referência.
 */
export interface HistoricoDaAba {
  /** Volta por todas as entradas anteriores e confere que nenhuma guardava a referência. */
  readonly conferirEntradasAnteriores: (referencia: string) => Promise<void>;
}

export async function registrarHistorico(page: Page): Promise<HistoricoDaAba> {
  const vistos: string[] = [];
  await page.exposeFunction('registrarEndereco', (endereco: string) => vistos.push(endereco));
  await page.addInitScript(instalarRegistro);
  return {
    conferirEntradasAnteriores: async (referencia) => {
      vistos.length = 0;
      await voltarTudo(page);
      // Sem nenhum endereço registrado na volta, a conferência não provaria nada.
      expect(vistos.length).toBeGreaterThan(0);
      expect(vistos.filter((endereco) => endereco.includes(referencia))).toHaveLength(0);
    },
  };
}

/** Roda no navegador, em cada documento novo, e também a cada volta dentro do mesmo documento. */
function instalarRegistro(): void {
  const teste = window as unknown as { registrarEndereco: (valor: string) => void };
  const registrar = (): void => teste.registrarEndereco(window.location.href);
  registrar();
  window.addEventListener('popstate', registrar, true);
}

async function voltarTudo(page: Page): Promise<void> {
  const entradas = await page.evaluate(() => window.history.length);
  for (let passo = 1; passo < entradas; passo += 1) {
    await page.goBack({ timeout: 10_000 }).catch(() => null);
  }
}
