import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type FormularioApresentadoDoProcessoDto,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';

import {
  campoColetado,
  comCampoColetado,
  comFormulario,
} from '../formulario/inscricao-do-candidato.testing';
import { recusaDaApi } from './convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
  corpoDe,
} from './formulario-da-convocacao.page.testing';

const DATA = 'DATA_DA_CONCLUSAO';
const LISTA = 'EDICOES_DO_ENEM';

const EDICOES = {
  ...campoColetado(LISTA, 'Edições do ENEM', TipoDeCampoCodigo.ESCOLHA_MULTIPLA, { ordem: 11 }),
  valoresSelecionaveis: [
    { codigo: '2024', descricao: 'Edição 2024', ordem: 0 },
    { codigo: '2025', descricao: 'Edição 2025', ordem: 1 },
  ],
};

/** Só o campo facultativo vai limpo no envio: com o obrigatório em branco, a tela não envia. */
function facultativos(
  base: FormularioApresentadoDoProcessoDto,
  dados: readonly string[],
): FormularioApresentadoDoProcessoDto {
  const { regras } = base.formulario;
  const obrigatoriedade = { tipo: TipoObrigatoriedadeCodigo.NUNCA, predicado: null };
  const paginas = regras.paginas.map((pagina) => ({
    ...pagina,
    itens: pagina.itens.map((item) =>
      dados.includes(item.dadoCodigo)
        ? { ...item, regras: { ...item.regras, obrigatoriedade } }
        : item,
    ),
  }));
  return comFormulario(base, { regras: { ...regras, paginas } });
}

const DATA_DA_TELA = campoColetado(DATA, 'Data da conclusão', TipoDeCampoCodigo.DATA, {
  ordem: 10,
});
const FORMULARIO = facultativos(
  comCampoColetado(comCampoColetado(COM_FAMILIA, DATA_DA_TELA), EDICOES),
  [DATA, LISTA],
);

const JA_SALVO = abertoComFamilia(1, {
  formulario: FORMULARIO,
  respostas: { [DATA]: '2024-12-20', [LISTA]: ['2024', '2025'] },
});

describe('campo limpo no formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
    pagina.abrir(JA_SALVO);
  });
  afterEach(() => pagina.encerrar());

  const marcadas = (): HTMLInputElement[] => [
    ...pagina.tela.querySelectorAll<HTMLInputElement>(`[data-campo="${LISTA}"] input:checked`),
  ];

  function limparAData(): void {
    expect(pagina.valorDe(DATA)).toBe('2024-12-20');
    pagina.digitar(DATA, '');
  }

  function desmarcarTudo(): void {
    const opcoes = marcadas();
    expect(opcoes).toHaveLength(2);
    for (const opcao of opcoes) {
      opcao.click();
      pagina.fixture.detectChanges();
    }
    expect(marcadas()).toEqual([]);
  }

  function recusar(pedido: TestRequest): void {
    pagina.responder(pedido, ...recusaDaApi(422, 'Recusado'));
  }

  it('a data já salva e depois limpa vai nula no salvamento', () => {
    limparAData();

    const pedido = pagina.salvar();

    expect(corpoDe(pedido).respostas).toHaveProperty(DATA, null);
    recusar(pedido);
  });

  it('a lista já salva e toda desmarcada vai nula no salvamento', () => {
    desmarcarTudo();

    const pedido = pagina.salvar();

    expect(corpoDe(pedido).respostas).toHaveProperty(LISTA, null);
    recusar(pedido);
  });

  it('o envio, sem salvar antes, também manda nulo nos campos limpos', () => {
    limparAData();
    desmarcarTudo();

    const pedido = pagina.enviar();

    expect(corpoDe(pedido).respostas).toMatchObject({ [DATA]: null, [LISTA]: null });
    recusar(pedido);
  });
});
