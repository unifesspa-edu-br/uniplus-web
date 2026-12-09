import { beforeEach, describe, expect, it } from 'vitest';
import { BlocoSistemaCodigo } from '@uniplus/shared-data/selecao';
import { observarAvisos } from '@uniplus/shared-testing';
import { RemocaoDoFormulario } from './servicos/remocao-do-formulario.service';
import {
  GRAVADO,
  HABILITACAO_GRAVADA,
  INSCRICAO_COPIADA,
  PROCESSO,
  PROCESSO_COM_DERIVACOES,
  PROBLEM_JSON,
  ROTA_HABILITACAO,
  ROTA_APLICACAO,
  relato,
  FASE_INSCRICAO,
  FASE_HABILITACAO,
  pagina,
  ROTA_PROCESSO,
  proximoPasso,
  usarPasso,
  type ContextoDoPasso,
} from './formulario-passo.testing';

const FASES = [
  { id: 'F-INSCRICAO', codigo: 'INSCRICAO', coletaInscricao: true },
  { id: 'F-HABILITACAO', codigo: 'HABILITACAO', coletaInscricao: false },
];
const RECUSA = { type: 'about:blank', title: 'Recusado.', status: 422 };
const ERRO = { status: 422, statusText: 'Unprocessable Entity', headers: PROBLEM_JSON };
const RECUSA_REMOCAO = {
  ...RECUSA,
  title: 'A remoção foi recusada.',
  code: 'uniplus.selecao.processo_seletivo.mutacao_fora_de_estado_editavel',
};
const COPIA = {
  ...HABILITACAO_GRAVADA,
  faseId: 'F-HABILITACAO',
  modeloOrigem: { id: 'hab', codigo: 'HAB' },
  paginas: [pagina('REVISAO_E_ACEITE', 0, BlocoSistemaCodigo.REVISAO_E_ACEITE)],
  coleta: { itens: [], grupos: [] },
};

describe('avisos repetidos do formulário', () => {
  let c: ContextoDoPasso;
  usarPasso((contexto) => {
    c = contexto;
  });
  beforeEach(() => c.comHabilitacao());

  async function recusarRemocao(): Promise<void> {
    c.fixture.debugElement.injector.get(RemocaoDoFormulario).pedir('HABILITACAO');
    const remocao = c.fixture.componentInstance.confirmarRemocao();
    c.controller
      .expectOne(ROTA_PROCESSO)
      .flush({ ...PROCESSO, formularios: [GRAVADO, HABILITACAO_GRAVADA] });
    await proximoPasso();
    c.controller
      .expectOne((r) => r.method === 'DELETE' && r.url === ROTA_HABILITACAO)
      .flush(RECUSA_REMOCAO, ERRO);
    await remocao;
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  it('anuncia cada recusa igual', async () => {
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await recusarRemocao();
    expect(avisos).toEqual(
      Array(3).fill('O formulário HABILITACAO não foi removido. A remoção foi recusada.'),
    );
  });

  it('não anuncia novamente sem ação', async () => {
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await recusarRemocao();
    c.fixture.detectChanges();
    c.store.patchObjectSection('formulario', { ...c.store.draft().formulario });
    c.fixture.detectChanges();
    await Promise.resolve();
    expect(avisos).toEqual(
      Array(3).fill('O formulário HABILITACAO não foi removido. A remoção foi recusada.'),
    );
  });
  async function concluirAplicacao(recusa: boolean): Promise<void> {
    const post = c.controller.expectOne(ROTA_APLICACAO);
    if (recusa) post.flush(RECUSA, ERRO);
    else post.flush(relato('INSCRICAO'));
    if (recusa) return;
    await proximoPasso();
    c.controller.expectOne(ROTA_PROCESSO).flush({
      ...PROCESSO_COM_DERIVACOES,
      formularios: [INSCRICAO_COPIADA],
    });
  }

  async function aplicarModelo(recusa: boolean): Promise<void> {
    const aplicacao = c.escolherEAplicar('INSCRICAO', 'insc');
    c.controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_DERIVACOES);
    await proximoPasso();
    await concluirAplicacao(recusa);
    await aplicacao;
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  for (const recusa of [false, true]) {
    it(recusa ? 'repete a recusa do modelo' : 'repete o resumo do modelo', async () => {
      c.comModelosCarregados();
      const avisos = observarAvisos(c.host);
      for (let i = 0; i < 3; i++) await aplicarModelo(recusa);
      const esperado = recusa
        ? 'O modelo não foi aplicado ao formulário INSCRICAO. O servidor não está respondendo no momento. Tente de novo em alguns minutos.'
        : 'O formulário passou a ser a cópia do modelo Inscrição de Medicina.';
      expect(avisos).toEqual(Array(3).fill(esperado));
    });
  }

  async function pedirModeloPeloBotao(): Promise<void> {
    c.host.querySelector<HTMLButtonElement>('#form-1-aplicar-modelo')?.click();
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  function prepararCopiaEmAberto(): void {
    c.store.aplicacoesDeModeloEmAberto.set(
      new Map([
        ['INSCRICAO', { modeloId: 'insc', modeloNome: 'Inscrição', copiaConfirmada: false }],
      ]),
    );
  }

  it('repete a recusa de cópia em andamento pelo botão', async () => {
    c.comModelosCarregados();
    c.servicoDeModelos().escolher('HABILITACAO', 'hab');
    prepararCopiaEmAberto();
    c.fixture.componentInstance.selecionarAba('HABILITACAO');
    c.fixture.detectChanges();
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) await pedirModeloPeloBotao();
    const esperado =
      'Não foi possível confirmar se o modelo “Inscrição” foi aplicado ao formulário INSCRICAO. Aplique o mesmo modelo de novo ou recarregue o processo antes de continuar, para não gravar por cima da cópia.';
    expect(avisos).toEqual(Array(3).fill(esperado));
  });

  async function acrescentarSemModelo(): Promise<void> {
    await c.fixture.componentInstance.acrescentar({
      faseCodigo: 'HABILITACAO',
      codigo: 'HABILITACAO',
      modelo: null,
    });
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  it('repete o anúncio de acréscimo do mesmo código', async () => {
    const inicial = c.store.draft().formulario.formularios.slice(0, 1);
    c.store.patchObjectSection('formulario', { formularios: inicial });
    c.fixture.detectChanges();
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      await acrescentarSemModelo();
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(
      Array(3).fill(
        'Formulário HABILITACAO acrescentado. Ele é criado no processo ao gravar o passo.',
      ),
    );
  });

  it('repete o anúncio de remoção do mesmo código', async () => {
    c.store.processoSeletivoId.set(null);
    const inicial = c.store.draft().formulario.formularios;
    const avisos = observarAvisos(c.host);
    for (let i = 0; i < 3; i++) {
      c.fixture.debugElement.injector.get(RemocaoDoFormulario).pedir('HABILITACAO');
      await c.fixture.componentInstance.confirmarRemocao();
      c.fixture.detectChanges();
      await Promise.resolve();
      c.store.patchObjectSection('formulario', { formularios: inicial });
    }
    expect(avisos).toEqual(Array(3).fill('Formulário HABILITACAO removido.'));
  });

  async function responderCopia(): Promise<void> {
    await proximoPasso();
    c.controller.expectOne(ROTA_PROCESSO).flush({
      ...PROCESSO_COM_DERIVACOES,
      cronogramaFases: FASES,
      formularios: [GRAVADO, COPIA],
    });
  }

  async function responderAcrescimo(recusa: boolean): Promise<void> {
    c.controller.expectOne(ROTA_PROCESSO).flush({
      ...PROCESSO_COM_DERIVACOES,
      cronogramaFases: FASES,
    });
    await proximoPasso();
    c.controller.expectOne(ROTA_HABILITACAO).flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    const post = c.controller.expectOne(ROTA_APLICACAO);
    if (recusa) post.flush(RECUSA, ERRO);
    else post.flush(relato('HABILITACAO'));
    if (!recusa) await responderCopia();
  }

  function modeloDeHabilitacao() {
    const modelo = c
      .servicoDeModelos()
      .modelos()
      .find((item) => item.id === 'hab');
    if (!modelo) throw new Error('Modelo não encontrado');
    return modelo;
  }

  async function acrescentarComModelo(recusa: boolean): Promise<void> {
    const modelo = modeloDeHabilitacao();
    const acrescimo = c.fixture.componentInstance.acrescentar({
      faseCodigo: 'HABILITACAO',
      codigo: 'HABILITACAO',
      modelo,
    });
    await responderAcrescimo(recusa);
    await acrescimo;
    c.fixture.detectChanges();
    await Promise.resolve();
  }

  function prepararAcrescimo(): void {
    c.comModelosCarregados();
    c.store.patchObjectSection('cronograma', { fases: [FASE_INSCRICAO, FASE_HABILITACAO] });
    c.store.patchObjectSection('formulario', {
      formularios: c.store.draft().formulario.formularios.slice(0, 1),
    });
    c.fixture.detectChanges();
  }

  for (const recusa of [false, true]) {
    it(
      recusa
        ? 'repete a recusa ao acrescentar com modelo'
        : 'repete o resumo ao acrescentar com modelo',
      async () => {
        prepararAcrescimo();
        const inicial = c.store.draft().formulario.formularios;
        const avisos = observarAvisos(c.host);
        for (let i = 0; i < 3; i++) {
          await acrescentarComModelo(recusa);
          c.store.patchObjectSection('formulario', { formularios: inicial });
        }
        const esperado = recusa
          ? 'O modelo não foi aplicado ao formulário HABILITACAO. O servidor não está respondendo no momento. Tente de novo em alguns minutos.'
          : 'O formulário passou a ser a cópia do modelo Habilitação padrão.';
        expect(avisos).toEqual(
          Array(3)
            .fill(['Formulário HABILITACAO acrescentado com o modelo escolhido.', esperado])
            .flat(),
        );
      },
    );
  }
});
