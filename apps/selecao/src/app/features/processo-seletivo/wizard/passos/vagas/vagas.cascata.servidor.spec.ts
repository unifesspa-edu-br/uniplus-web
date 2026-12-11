import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  montarPassoComCascata,
  PassoDeVagasComCascata,
  ROTA_CASCATA_TESTE,
  ROTA_DISTRIBUICAO_TESTE,
  ROTA_PROCESSO_LIDO_TESTE,
} from './vagas.cascata.testing';
import { comReleitura, distribuicaoComCascata, tick } from './vagas.testing';

const CAUSAS = [
  { code: 'codigo', message: 'Código recusado.', field: 'regraCodigo' },
  { code: 'versao', message: 'Versão recusada.', field: 'regraVersao' },
  { code: 'outro', message: 'Outra recusa.', field: 'destinos' },
  { code: 'geral', message: 'Recusa geral.' },
];
const REGRA_RECUSADA = { regraCodigo: 'REMANEJ-CASCATA-LEI-12711', regraVersao: 'v1' };
const OUTRA_REGRA = { regraCodigo: 'REMANEJ-CASCATA-SEM-MATRIZ', regraVersao: 'v1' };
const RECUSA = { type: 'about:blank', status: 422, code: 'uniplus.validacao', traceId: 'trace-1' };
const OPCAO_422 = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'content-type': 'application/problem+json' },
};

describe('Recusa da regra de remanejamento', () => {
  let passo: PassoDeVagasComCascata;
  beforeEach(async () => {
    passo = await montarPassoComCascata();
  });
  afterEach(() => passo.controller.verify());

  function preparar(): void {
    passo.store.patchObjectSection('vagas', { ofertas: [distribuicaoComCascata()] });
    passo.detectar();
    passo.simularEConferirDistribuicao();
    passo.escolherRegraCascataNaTela('REMANEJ-CASCATA-LEI-12711|v1');
  }

  async function recusar(): Promise<string[]> {
    preparar();
    const gravacao = passo.componente.persistir();
    passo.controller
      .expectOne(ROTA_DISTRIBUICAO_TESTE)
      .flush(null, { status: 204, statusText: 'No Content' });
    await tick();
    passo.controller
      .expectOne(ROTA_CASCATA_TESTE)
      .flush({ ...RECUSA, title: 'Título', errors: CAUSAS }, OPCAO_422);
    return (await comReleitura(passo.controller, gravacao)).messages ?? [];
  }

  it('mostra as causas da regra no seletor e as demais no resumo', async () => {
    const mensagens = (await recusar()).join(' ');
    const recusa = { texto: 'Código recusado. Versão recusada.', invalido: true };
    expect(passo.recusaDaRegraNaTela()).toEqual(recusa);
    expect(mensagens).toContain('Outra recusa. Recusa geral.');
    expect(mensagens).not.toContain('Título');
    expect(mensagens).not.toContain('Código recusado.');
    passo.escolherRegraCascataNaTela('|');
    expect(passo.recusaDaRegraNaTela()).toEqual({ texto: null, invalido: false });
  });

  it('a causa sem campo com o texto de uma causa da regra também vai ao resumo', async () => {
    preparar();
    const gravacao = passo.componente.persistir();
    passo.controller
      .expectOne(ROTA_DISTRIBUICAO_TESTE)
      .flush(null, { status: 204, statusText: 'No Content' });
    await tick();
    const errors = [CAUSAS[0], { code: 'codigo', message: 'Código recusado.' }];
    passo.controller
      .expectOne(ROTA_CASCATA_TESTE)
      .flush({ ...RECUSA, title: 'T', errors }, OPCAO_422);
    expect((await comReleitura(passo.controller, gravacao)).messages?.join(' ')).toContain(
      'Código recusado.',
    );
    expect(passo.recusaDaRegraNaTela().texto).toBe('Código recusado.');
  });

  it('limpa a recusa da cascata ao reenviar sem editar', async () => {
    await recusar();
    expect(passo.recusaDaRegraNaTela().invalido).toBe(true);
    const segunda = passo.componente.persistir();
    expect(passo.recusaDaRegraNaTela()).toEqual({ texto: null, invalido: false });
    passo.controller
      .expectOne(ROTA_PROCESSO_LIDO_TESTE)
      .flush({ ...RECUSA, title: 'Recusado.' }, OPCAO_422);
    await segunda;
  });

  it('tira a recusa da regra quando a regra muda, mesmo que volte à recusada', async () => {
    await recusar();
    expect(passo.recusaDaRegraNaTela().invalido).toBe(true);
    passo.store.patchObjectSection('vagas', { cascata: OUTRA_REGRA });
    passo.store.patchObjectSection('vagas', { cascata: { ...REGRA_RECUSADA } });
    expect(passo.recusaDaRegraNaTela()).toEqual({ texto: null, invalido: false });
  });

  it('tira a recusa da regra quando o editor passa a outro processo', async () => {
    await recusar();
    expect(passo.recusaDaRegraNaTela().invalido).toBe(true);
    passo.store.reset();
    passo.store.patchObjectSection('vagas', {
      ofertas: [distribuicaoComCascata()],
      cascata: { ...REGRA_RECUSADA },
    });
    expect(passo.recusaDaRegraNaTela()).toEqual({ texto: null, invalido: false });
  });
});
