import type {
  CadastroAbertoDto,
  ConclusaoDaPreAnaliseDto,
  ItemDeConferenciaDto,
} from '@uniplus/shared-data/selecao';

import type { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { CHAVE_DO_PARECER } from '../cadastro/partes-do-rascunho';
import { chaveDoItem, itemDoPonto, pontosDoCadastro } from '../cadastro/pontos-do-cadastro';
import { prazoDoFormulario } from './impedimentos-da-pre-analise';
import { faltaParaConcluir } from './regras-provisorias-da-pre-analise';

type PreparadoNoRascunho = Pick<
  GravacaoDoRascunho,
  'marcacoes' | 'pedidos' | 'parecer' | 'rotulos' | 'versaoDasMarcacoes'
>;

/** O que a pessoa precisa resolver antes de concluir. */
export interface ProblemasDaConclusao {
  readonly semMarcacao: readonly ItemDeConferenciaDto[];
  readonly parecerPorGravar: boolean;
  /** O que foi recusado ou está em conflito, pelo nome. */
  readonly naoGravados: readonly string[];
}

export const SEM_PROBLEMAS: ProblemasDaConclusao = {
  semMarcacao: [],
  parecerPorGravar: false,
  naoGravados: [],
};

export interface ResumoDaConclusao {
  readonly pedidos: number;
  readonly temParecer: boolean;
  /** Os pedidos de formulário com prazo encerrado, pelo nome do item. */
  readonly naoEntregues: readonly string[];
}

export function problemasDaConclusao(
  cadastro: CadastroAbertoDto,
  rascunho: PreparadoNoRascunho,
  parecerPorGravar: boolean,
): ProblemasDaConclusao {
  return {
    semMarcacao: faltaParaConcluir(cadastro.itensDeConferencia, rascunho.marcacoes.emTela()),
    parecerPorGravar,
    naoGravados: nomesDoQueExigeAcao(rascunho),
  };
}

export function temProblema(problemas: ProblemasDaConclusao): boolean {
  const { semMarcacao, parecerPorGravar, naoGravados } = problemas;
  return parecerPorGravar || semMarcacao.length + naoGravados.length > 0;
}

function nomesDoQueExigeAcao({
  marcacoes,
  pedidos,
  parecer,
  rotulos,
}: PreparadoNoRascunho): readonly string[] {
  const { itensDaLista, pontos } = rotulos();
  return [
    ...marcacoes.exigemAcao().map((chave) => `Lista de conferência: ${itensDaLista[chave] ?? ''}`),
    ...pedidos.exigemAcao().map((chave) => `Pedido de reenvio: ${pontos[chave] ?? ''}`),
    ...parecer.exigemAcao().map(() => 'Parecer preliminar'),
  ];
}

export function resumoDaConclusao(
  cadastro: CadastroAbertoDto,
  rascunho: PreparadoNoRascunho,
): ResumoDaConclusao {
  const pedidos = pedidosEmTela(rascunho).map(chaveDoItem);
  const vencidos = itensComPrazoEncerrado(cadastro);
  const { pontos } = rascunho.rotulos();
  return {
    pedidos: pedidos.length,
    temParecer: !!rascunho.parecer.emTela()[CHAVE_DO_PARECER],
    naoEntregues: pedidos.filter((chave) => vencidos.has(chave)).map((c) => pontos[c] ?? ''),
  };
}

function itensComPrazoEncerrado(cadastro: CadastroAbertoDto): ReadonlySet<string> {
  const pre = cadastro.preAnalise;
  const pontos = pontosDoCadastro(cadastro)
    .filter((ponto) => pre && prazoDoFormulario(pre, ponto.formularioCodigo)?.prazoEncerrado)
    .flatMap((ponto) => itemDoPonto(ponto) ?? []);
  const gravados = cadastro.rascunhoDaConferencia?.pedidos ?? [];
  const vencidos = [...pontos, ...gravados.filter((pedido) => pedido.prazoEncerrado)];
  return new Set(vencidos.map(chaveDoItem));
}

function pedidosEmTela({ pedidos }: PreparadoNoRascunho): ConclusaoDaPreAnaliseDto['pedidos'] {
  return Object.values(pedidos.emTela()).flatMap((pedido) => pedido ?? []);
}

function marcacoesEmTela(
  itens: readonly ItemDeConferenciaDto[],
  { marcacoes }: PreparadoNoRascunho,
): ConclusaoDaPreAnaliseDto['marcacoes'] {
  const respostas = marcacoes.emTela();
  return itens.flatMap(({ chave }) => {
    const resposta = respostas[chave];
    return resposta ? [{ chave, resposta }] : [];
  });
}

/** Tudo o que está em tela, inclusive o que ainda não foi gravado. */
export function corpoDaConclusao(
  { itensDeConferencia }: CadastroAbertoDto,
  rascunho: PreparadoNoRascunho,
): ConclusaoDaPreAnaliseDto {
  const versao = rascunho.versaoDasMarcacoes();
  const parecer = rascunho.parecer.emTela()[CHAVE_DO_PARECER];
  return {
    ...(versao ? { versaoDasMarcacoes: versao } : {}),
    marcacoes: marcacoesEmTela(itensDeConferencia, rascunho),
    pedidos: pedidosEmTela(rascunho),
    ...(parecer ? { parecerPreliminar: parecer } : {}),
  };
}
