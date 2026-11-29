import { FaseCanonicaDto, OrigemDataFaseCodigo } from '@uniplus/shared-data/configuracao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problema } from './fases-canonicas.escritas.testing';
import {
  CenaDaPagina,
  faseAvaliacaoSeed,
  montarPagina,
  propagar,
  responderLista,
  verificarRequisicoesDaPagina,
} from './fases-canonicas.testing';

const HABILITACAO: FaseCanonicaDto = {
  ...faseAvaliacaoSeed,
  id: 'f-habilitacao',
  codigo: 'HABILITACAO',
  nome: 'Habilitação',
  agrupaEtapas: false,
  admiteAgruparEtapas: false,
  organizadaEmChamadas: true,
};
const URL_DA_HABILITACAO = `http://localhost:5000/api/configuracao/admin/fases-canonicas/${HABILITACAO.id}`;
const ROTULO = 'Permite pedir reenvio de documento';
const AJUDA = 'cfg-fase-ajuda-permitePedidoDeReenvio';

const recusaDaFalta = () =>
  problema(422, {
    code: 'uniplus.validacao',
    errors: [
      {
        field: 'permitePedidoDeReenvio',
        code: 'uniplus.validacao.obrigatorio',
        message: 'Informe se a fase permite pedir reenvio de documento.',
      },
    ],
  });

describe('FasesCanonicasPage — permite pedir reenvio de documento', () => {
  let cena: CenaDaPagina;

  beforeEach(async () => {
    cena = montarPagina();
    await responderLista(cena, [HABILITACAO]);
    cena.edicao.abrirEdicao(HABILITACAO);
    await renderizar();
  });
  afterEach(() => verificarRequisicoesDaPagina(cena));

  async function renderizar(): Promise<void> {
    await propagar(cena);
    cena.fixture.detectChanges();
  }
  const campo = (): HTMLSelectElement =>
    (cena.fixture.nativeElement as HTMLElement).querySelector(
      '[formcontrolname="permitePedidoDeReenvio"]',
    ) as HTMLSelectElement;
  function escolher(texto: string): void {
    const opcoes = [...campo().options];
    campo().selectedIndex = opcoes.findIndex((opcao) => opcao.textContent?.trim() === texto);
    campo().dispatchEvent(new Event('change'));
  }
  function salvar(): ReturnType<CenaDaPagina['controller']['expectOne']> {
    cena.edicao.salvar();
    cena.fixture.detectChanges();
    return cena.controller.expectOne(URL_DA_HABILITACAO);
  }

  it('mostra o campo na habilitação, sem esconder o grupo, rotulado pelo nome do campo', () => {
    const rotulo = campo().closest('label');
    expect(campo().closest('[hidden]')).toBeNull();
    expect(rotulo?.querySelector('.field__label')?.textContent?.trim()).toBe(ROTULO);
    expect(campo().closest('fieldset')?.querySelector('legend')?.textContent?.trim()).toBe(
      'Reenvio de documento',
    );
    expect(campo().getAttribute('aria-describedby')).toBe(AJUDA);
    expect(document.getElementById(AJUDA)?.textContent?.trim()).toBe(
      'Se, nas fases deste tipo, quem analisa um documento pode pedir que a pessoa candidata o reenvie.',
    );
  });

  it('a pessoa liga a indicação e salva; o comando leva permitePedidoDeReenvio: true', async () => {
    escolher('Sim');
    const put = salvar();

    expect(put.request.body).toEqual({
      id: HABILITACAO.id,
      nome: 'Habilitação',
      descricao: null,
      unidadeSugeridaId: null,
      baseLegal: null,
      agrupaEtapas: false,
      permitePedidoDeReenvio: true,
      coletaInscricao: false,
      coletaSolicitacaoIsencao: false,
      organizadaEmChamadas: true,
      origemData: OrigemDataFaseCodigo.NO_EDITAL,
    });
    put.flush(null, { status: 204, statusText: 'No Content' });
    await propagar(cena);
    await responderLista(cena, [{ ...HABILITACAO, permitePedidoDeReenvio: true }]);
  });

  it('a recusa da falta aparece junto do campo, ligada a ele', async () => {
    salvar().flush(...recusaDaFalta());
    await renderizar();

    const rotulo = campo().closest('label') as HTMLElement;
    const erro = rotulo.querySelector<HTMLElement>('#cfg-fase-erro-permitePedidoDeReenvio');
    expect(erro?.textContent?.trim()).toBe('Informe se a fase permite pedir reenvio de documento.');
    expect(erro?.closest('[aria-live="polite"]')).not.toBeNull();
    expect(campo().getAttribute('aria-invalid')).toBe('true');
    expect(campo().getAttribute('aria-describedby')).toBe(`${AJUDA} ${erro?.id}`);
  });
});
