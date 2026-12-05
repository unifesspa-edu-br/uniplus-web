import type { ComandoDeFormatacao } from './aplicar-comando';
import type { MotivoDaRecusa } from './motivo-da-recusa';

export type AcaoRecusada = ComandoDeFormatacao | 'continuar-lista';

const nomesDasAcoes: Record<AcaoRecusada, string> = {
  negrito: 'o negrito',
  italico: 'o itálico',
  titulo: 'o título',
  subtitulo: 'o subtítulo',
  lista: 'a lista',
  numerada: 'a lista numerada',
  tabela: 'a tabela',
  link: 'o link',
  informacao: 'o destaque',
  erro: 'o destaque',
  atencao: 'o destaque',
  sucesso: 'o destaque',
  'continuar-lista': 'a lista',
};

const mensagens: Record<MotivoDaRecusa, string> = {
  'sem-conteudo': 'Não foi possível aplicar {comando}: selecione um trecho com texto.',
  'corta-formatacao': 'Não foi possível aplicar {comando}: a seleção corta uma formatação.',
  'caractere-vizinho':
    'Não foi possível aplicar {comando}: um caractere vizinho à seleção mudaria o sentido do texto.',
  'mudaria-o-texto':
    'Não foi possível aplicar {comando}: a alteração mudaria o texto ou um endereço existente.',
  'trecho-reservado':
    'Não foi possível aplicar {comando}: o texto contém um trecho reservado do editor. Altere esse trecho e tente de novo.',
  'mudaria-as-palavras':
    'Não foi possível aplicar {comando}: a alteração mudaria as palavras do bloco.',
  'enter-com-selecao':
    'Não foi possível dividir o item: apague ou desmarque o trecho selecionado e tente de novo.',
  'rotulo-do-link':
    'Não foi possível criar o link: ele mudaria as palavras do texto. Selecione o trecho que deve virar link.',
  'link-em-varias-linhas': 'Selecione um trecho de uma linha para criar o link.',
  'selecao-perdida':
    'Não foi possível criar o link: a seleção foi perdida. Selecione o trecho de novo.',
};

const mensagensDeDivisao: Partial<Record<MotivoDaRecusa, string>> = {
  'mudaria-as-palavras':
    'Não foi possível dividir o item: a alteração mudaria as palavras do item.',
  'mudaria-o-texto': 'Não foi possível dividir o item: a alteração mudaria o texto do item.',
};

export function mensagemDaRecusa(motivo: MotivoDaRecusa, acao: AcaoRecusada): string {
  if (acao === 'continuar-lista' && mensagensDeDivisao[motivo]) return mensagensDeDivisao[motivo];
  return mensagens[motivo].replace('{comando}', nomesDasAcoes[acao]);
}
