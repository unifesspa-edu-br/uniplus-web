import {
  PAPEL_PRELIMINAR,
  type EtapaPontuada,
  type ProdutoDaFase,
  type RecursoDaEtapa,
} from '../../processo-seletivo.models';
import { faltasDosParametros } from '../../shared/configuracao-do-recurso/faltas-dos-parametros';
import { recursoResolvido } from './cronograma-para-comando';

function nomeParaMensagem(etapa: EtapaPontuada): string {
  return etapa.nome.trim() === '' ? 'sem nome' : `"${etapa.nome.trim()}"`;
}

/**
 * Os problemas dos recursos das etapas, na ordem em que quem preenche os resolve: a instância
 * superior ainda sem resposta, a publicação de que o prazo corre e, por fim, a regra que ainda
 * falta escolher. A combinação do prazo, do efeito suspensivo, de quem pode recorrer e da guarda da vaga é conferida pela API.
 */
export function problemasDosRecursosDasEtapas(etapas: readonly EtapaPontuada[]): readonly string[] {
  return [
    ...problemasDosParametrosEmAberto(etapas),
    ...problemasDaInstanciaSuperiorEmAberto(etapas),
    ...problemasDaPublicacao(etapas),
    ...problemasDeRegraPendente(etapas),
  ];
}

// O prazo, a unidade dele, o efeito suspensivo e quem pode recorrer são exigidos no pedido: sem eles a etapa não segue,
// e a pessoa precisa saber qual recurso e o que preencher.
function problemasDosParametrosEmAberto(etapas: readonly EtapaPontuada[]): readonly string[] {
  return etapas.flatMap((etapa) =>
    etapa.recursos
      .filter(recursoResolvido)
      .flatMap((recurso) => faltasDosParametros(recurso))
      .map(
        ({ mensagem }) =>
          `${mensagem.replace(/\.$/, '')}, no recurso da etapa ${nomeParaMensagem(etapa)}.`,
      ),
  );
}

// A pergunta em aberto não tem padrão na API: gravar com `Não` sem a pessoa ter dito seria decidir
// por ela.
function problemasDaInstanciaSuperiorEmAberto(etapas: readonly EtapaPontuada[]): readonly string[] {
  return etapas.flatMap((etapa) => {
    const emAberto = etapa.recursos.some(
      (recurso) => recursoResolvido(recurso) && recurso.admiteInstanciaSuperior === null,
    );
    return emAberto
      ? [
          `Responda, no recurso da etapa ${nomeParaMensagem(etapa)}, se ele admite instância superior.`,
        ]
      : [];
  });
}

const PUBLICACAO_EM_FALTA = 'Escolha contra qual publicação o recurso corre.';
const PUBLICACAO_ORFA =
  'A etapa não declara mais esta publicação como resultado preliminar. Escolha outra, ou remova o recurso.';

/**
 * O que falta na publicação de que o recurso corre, dito no campo antes de qualquer envio: a
 * publicação ainda não escolhida, ou a que deixou de estar entre os resultados preliminares da
 * etapa — os produtos mudam por outro caminho, e retirar o preliminar, ou trocar-lhe o ato ou o
 * papel, deixava o recurso apontando para o que não existe mais.
 */
export function faltaDaPublicacao(
  recurso: Pick<RecursoDaEtapa, 'atoAncoraCodigo'>,
  produtos: readonly ProdutoDaFase[],
): string | null {
  if (recurso.atoAncoraCodigo === '') return PUBLICACAO_EM_FALTA;
  const preliminar = produtos.some(
    (p) => p.papel === PAPEL_PRELIMINAR && p.atoCodigo === recurso.atoAncoraCodigo,
  );
  return preliminar ? null : PUBLICACAO_ORFA;
}

const MENSAGENS_DO_RESUMO: readonly (readonly [string, (nome: string) => string])[] = [
  [
    PUBLICACAO_EM_FALTA,
    (nome) => `Escolha contra qual publicação corre o recurso da etapa ${nome}.`,
  ],
  [
    PUBLICACAO_ORFA,
    (nome) =>
      `O recurso da etapa ${nome} corre da publicação de um resultado preliminar que a etapa não declara mais. Escolha outra publicação, ou remova o recurso.`,
  ],
];

// A mesma falta vai ao resumo, citando a etapa, e barra o envio: sem ela, o servidor recusava a
// etapa inteira sem dizer que o problema era a publicação, nem em qual etapa.
function problemasDaPublicacao(etapas: readonly EtapaPontuada[]): readonly string[] {
  return etapas.flatMap((etapa) => {
    const faltas = new Set(
      etapa.recursos
        .filter(recursoResolvido)
        .map((recurso) => faltaDaPublicacao(recurso, etapa.produtos)),
    );
    return MENSAGENS_DO_RESUMO.filter(([falta]) => faltas.has(falta)).map(([, mensagem]) =>
      mensagem(nomeParaMensagem(etapa)),
    );
  });
}

// O recurso sem regra resolvida é descartado pelo mapeador — o catálogo de regras ainda não
// respondeu, ou o código escolhido não está nele. Descartar é o certo (o servidor recusaria um
// campo que o operador não liga ao que fez); calar não é: sem este aviso, o recurso que a pessoa
// acabou de declarar some na gravação e nada explica.
function problemasDeRegraPendente(etapas: readonly EtapaPontuada[]): readonly string[] {
  return etapas.flatMap((etapa) => {
    const pendentes = etapa.recursos.filter((recurso) => !recursoResolvido(recurso)).length;
    if (pendentes === 0) return [];

    const nome = nomeParaMensagem(etapa);
    return [
      pendentes === 1
        ? `O recurso da etapa ${nome} está sem a regra de prazo. Escolha a regra, ou remova o recurso.`
        : `${pendentes} recursos da etapa ${nome} estão sem a regra de prazo. Escolha a regra de cada um, ou remova-os.`,
    ];
  });
}
