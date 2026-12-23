import {
  type FormularioDaConvocacaoDto,
  type ItemDoPedidoDeReenvioDto,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';

import {
  DADOS,
  campoColetado,
  comCampoColetado,
  comFormulario,
  item,
} from '../../formulario/inscricao-do-candidato.testing';
import { formularioAberto } from '../convocacao.testing';
import { type PaginaDeReenvio, textoDe } from './pagina-de-reenvio.testing';
import { umItem } from './pedidos-de-reenvio.testing';

export const EXPLICACAO_DO_DADO = 'O valor não confere com o documento enviado.';
export const NASCIMENTO = umDado({
  nome: 'Data de nascimento',
  dado: { codigo: 'DATA_NASCIMENTO' },
});
export const CONTATO = umDado({ nome: 'E-mail de contato', dado: { codigo: 'EMAIL_DE_CONTATO' } });
export const RENDA_DE_MARIA = rendaDe('membro-1', 'Maria Marli');
export const RENDA_DE_JOAO = rendaDe('membro-2', 'João Bento');

const OCORRENCIAS = { minimo: 0, maximo: null, incluiCandidato: false };
const FAMILIA_COLETADA = {
  codigo: 'FAMILIA',
  ordem: 0,
  paginaCodigo: DADOS,
  rotulo: 'Integrante',
  ocorrencias: OCORRENCIAS,
  subitens: [campoColetado('RENDA', 'Renda', TipoDeCampoCodigo.NUMERO)],
};
const REGRA_DA_FAMILIA = {
  codigo: 'FAMILIA',
  ocorrencias: OCORRENCIAS,
  regras: {
    exibicao: null,
    obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
  },
  subitens: [item('RENDA')],
};
const FORMULARIO = comAFamilia(
  comCampoColetado(formularioAberto().formulario, comConfirmacao('EMAIL_DE_CONTATO', 'E-mail')),
);

/** Um item que pede um dado do formulário de volta. */
export function umDado(ajustes: Partial<ItemDoPedidoDeReenvioDto>): ItemDoPedidoDeReenvioDto {
  return umItem({ documento: undefined, explicacao: EXPLICACAO_DO_DADO, ...ajustes });
}

/** O formulário aberto na revisão dada, com a família e um e-mail que se confirma. */
export function comDadosNaRevisao(
  revisao: number,
  { rendaDeMaria = 1000, ...ajustes }: AjustesDosDados = {},
): FormularioDaConvocacaoDto {
  return formularioAberto({
    formulario: FORMULARIO,
    respostas: { ...formularioAberto().respostas, EMAIL_DE_CONTATO: 'fulana@exemplo.br' },
    grupos: { FAMILIA: comRendas(rendaDeMaria, 2000) },
    eTag: `"revisao-${revisao}"`,
    ...ajustes,
  });
}

/** O formulário dos testes com o dado, próprio ou da família, que se pode deixar sem resposta. */
export function comDadoOpcional(codigo: string): FormularioDaConvocacaoDto['formulario'] {
  const { regras } = FORMULARIO.formulario;
  const obrigatoriedade = { tipo: TipoObrigatoriedadeCodigo.NUNCA, predicado: null };
  const semObrigar = (itens: readonly ReturnType<typeof item>[]) =>
    itens.map((i) =>
      i.dadoCodigo === codigo ? { ...i, regras: { ...i.regras, obrigatoriedade } } : i,
    );
  const paginas = regras.paginas.map((pagina) => ({
    ...pagina,
    itens: semObrigar(pagina.itens),
    grupos: pagina.grupos?.map((g) => ({ ...g, subitens: semObrigar(g.subitens) })),
  }));
  return comFormulario(FORMULARIO, { regras: { ...regras, paginas } });
}

/** O nome gravado no envio é diferente do que a conta traz hoje. */
export function comNomeDesatualizado(): FormularioDaConvocacaoDto {
  const { respostas } = comDadosNaRevisao(1);
  return comDadosNaRevisao(1, { respostas: { ...respostas, NOME: 'Fulana de Outrora' } });
}

function comRendas(...rendas: readonly number[]) {
  return rendas.map((renda, i) => ({ id: `membro-${i + 1}`, respostas: { RENDA: renda } }));
}

type AjustesDosDados = Partial<FormularioDaConvocacaoDto> & { readonly rendaDeMaria?: number };

/** O controle pelo nome que o leitor de tela diz. */
export function campo({ tela }: PaginaDeReenvio, rotulo: string): HTMLInputElement {
  const nome = [...tela.querySelectorAll('label')].find((label) => textoDe(label) === rotulo);
  const controle = nome && tela.querySelector<HTMLInputElement>(`#${nome.htmlFor}`);
  if (!controle) throw new Error(`O campo «${rotulo}» não está na tela`);
  return controle;
}

export async function responder(
  pagina: PaginaDeReenvio,
  rotulo: string,
  valor: string,
): Promise<void> {
  const controle = campo(pagina, rotulo);
  controle.value = valor;
  controle.dispatchEvent(new Event('input'));
  await pagina.assentar();
}

/** Os textos que descrevem o controle para o leitor de tela. */
export function descricoesDe(controle: Element): string[] {
  const ids = controle.getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids.map((id) => textoDe(document.getElementById(id)));
}

function rendaDe(ocorrenciaId: string, rotulo: string): ItemDoPedidoDeReenvioDto {
  return umDado({
    itemDoPedidoId: `renda-${ocorrenciaId}`,
    nome: 'Renda',
    dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' },
    pessoa: { ocorrenciaId, rotulo },
  });
}

function comConfirmacao(codigo: string, rotulo: string): ReturnType<typeof campoColetado> {
  const doCampo = campoColetado(codigo, rotulo, TipoDeCampoCodigo.TEXTO, { ordem: 4 });
  return { ...doCampo, apresentacao: { ...doCampo.apresentacao, pedirConfirmacao: true } };
}

function comAFamilia(
  base: FormularioDaConvocacaoDto['formulario'],
): FormularioDaConvocacaoDto['formulario'] {
  const { coleta, regras } = base.formulario;
  const [primeira, ...outras] = regras.paginas;
  return comFormulario(base, {
    coleta: { ...coleta, grupos: [FAMILIA_COLETADA] },
    regras: { ...regras, paginas: [{ ...primeira, grupos: [REGRA_DA_FAMILIA] }, ...outras] },
  });
}
