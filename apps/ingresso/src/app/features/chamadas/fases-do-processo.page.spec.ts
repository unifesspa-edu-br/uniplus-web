import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PROCESSO_ID,
  ROTA_DA_VERSAO_PUBLICADA,
  faseDoCronograma,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { FasesDoProcessoPage } from './fases-do-processo.page';

function semChave() {
  return { cronogramaFases: { fases: [{ id: 'fase', organizadaEmChamadas: true }] } };
}

describe('FasesDoProcessoPage', () => {
  let tela: Tela<FasesDoProcessoPage>;

  afterEach(() => {
    tela.api.verify();
    vi.restoreAllMocks();
  });

  async function abrir(fases: ReturnType<typeof faseDoCronograma>[]) {
    tela = await montar(FasesDoProcessoPage, { processoId: PROCESSO_ID });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada(fases));
    return navegar;
  }

  it('vai direto à única fase em chamadas, sem deixar esta página no histórico', async () => {
    const navegar = await abrir([
      faseDoCronograma('INSCRICAO', false),
      faseDoCronograma('MATRICULA', true),
    ]);

    expect(navegar).toHaveBeenCalledWith(
      ['MATRICULA'],
      expect.objectContaining({ replaceUrl: true }),
    );
  });

  it('com mais de uma, deixa escolher e mostra o período em horário de Belém', async () => {
    const navegar = await abrir([
      faseDoCronograma('MATRICULA', true),
      faseDoCronograma('HABILITACAO', true, 'f2'),
    ]);

    expect(navegar).not.toHaveBeenCalled();
    expect(tela.host.querySelectorAll('li a')).toHaveLength(2);
    expect(tela.texto()).toContain('29/01/2027');
    expect(tela.texto()).toContain('horário de Belém');
  });

  it('diz que o processo não tem fase em chamadas', async () => {
    await abrir([faseDoCronograma('INSCRICAO', false)]);

    expect(tela.texto()).toContain('Este processo não tem fase organizada em chamadas');
  });

  async function recusar(status: number, code: string) {
    tela = await montar(FasesDoProcessoPage, { processoId: PROCESSO_ID });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, { status, code, title: 'recusa' }, status);
  }

  it.each([
    [404, 'uniplus.selecao.processo_seletivo.nao_encontrado'],
    [422, 'uniplus.selecao.snapshot.vigente_ausente'],
  ])(
    'sem versão publicada que a pessoa leia (%i), explica em vez de falhar',
    async (status, code) => {
      await recusar(status, code);

      expect(tela.texto()).toContain(
        'Não encontramos este processo, ou o edital dele ainda não foi publicado.',
      );
      expect(tela.texto()).toContain('As chamadas aparecem depois da publicação.');
      expect(tela.texto()).not.toContain('Não foi possível carregar');
    },
  );

  it('outra recusa continua sendo falha de leitura, com nova tentativa', async () => {
    await recusar(422, 'uniplus.outra_recusa');

    expect(tela.texto()).toContain('Não foi possível carregar');
    expect(tela.texto()).not.toContain('As chamadas aparecem depois da publicação.');
  });

  it.each([
    ['sem configuração', null],
    ['sem o cronograma', { nome: 'PSR 2027' }],
    ['com fase em chamadas sem chave', semChave()],
    ['com fase que não diz se tem chamadas', { cronogramaFases: { fases: [{ id: 'fase' }] } }],
  ])('resposta %s é falha de leitura, com nova tentativa', async (_caso, configuracao) => {
    tela = await montar(FasesDoProcessoPage, { processoId: PROCESSO_ID });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, { ...versaoPublicada(), configuracao });

    expect(tela.texto()).toContain('O sistema respondeu com dados que esta tela não consegue ler.');
    expect(tela.texto()).not.toContain('não tem fase organizada em chamadas');
  });
});
