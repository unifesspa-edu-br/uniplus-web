import { PASSOS, RotuloDePasso } from '../../processo-seletivo.data';
import { CODIGO_ESCALA_DA_NOTA_FINAL_NAO_DECLARADA } from '../../shared/escala-da-nota-final';

/**
 * Onde o item se resolve: o passo que o botão abre e, quando o botão não basta, o que fazer e
 * onde. Item sem passo tem sempre orientação — sem ela, a pendência apareceria sem saída.
 */
export type DestinoDoItem =
  | { readonly passo: RotuloDePasso; readonly orientacao?: string }
  | {
      readonly passo: null;
      readonly orientacao: string;
      /** Só o suporte resolve: o painel mostra o código do item para a pessoa informar a ele. */
      readonly paraOSuporte?: true;
    };

/**
 * O passo do wizard dono de cada dimensão estrutural, nomeado pelo RÓTULO do passo e não pelo
 * índice: retirar ou reordenar um passo ou o compilador recusa o mapa, ou ele continua certo
 * sozinho. `Map`, e não objeto literal, porque o código da dimensão vem do servidor.
 *
 * Há dimensões cujos itens não caem todos no mesmo passo (`coleta_de_dados`,
 * `contagem_de_prazos`, `classificacao`); o destino por item, mais abaixo, tem precedência.
 */
const PASSO_POR_DIMENSAO: ReadonlyMap<string, RotuloDePasso> = new Map<string, RotuloDePasso>([
  ['identificacao', 'Identificação'],
  ['taxa_inscricao', 'Pagamento'],
  ['distribuicao_vagas', 'Vagas'],
  ['preenchimento_das_vagas', 'Vagas'],
  ['cronograma', 'Cronograma'],
  ['exigencias_documentais', 'Cronograma'],
  ['contagem_de_prazos', 'Cronograma'],
  // A classificação inteira — regra de cálculo, precisão e eliminação — é gravada pelos passos Fórmula e precisão e Eliminação; a pendência abre a Eliminação.
  ['classificacao', 'Eliminação'],
  ['atendimento_especializado', 'Atend. especial'],
  ['prova_presencial', 'Prova presencial'],
  ['coleta_de_dados', 'Formulários'],
  ['fada', 'Fator de Atenuação'],
  ['desempate', 'Desempate'],
  ['etapas', 'Cronograma'],
]);

/** Cada passo pelo rótulo, com a posição dele e o nome que o painel mostra. */
const PASSO_POR_ROTULO: ReadonlyMap<
  RotuloDePasso,
  { readonly indice: number; readonly nome: string }
> = new Map(PASSOS.map((passo, indice) => [passo.rotulo, { indice, nome: passo.revisao }]));

/**
 * O passo dado pelo rótulo. O rótulo é tipado pela própria lista de passos, então um passo
 * inexistente é defeito de programação: falha alto em vez de devolver um valor que pareça válido.
 */
export function passoPeloRotulo(rotulo: RotuloDePasso): {
  readonly indice: number;
  readonly nome: string;
} {
  const passo = PASSO_POR_ROTULO.get(rotulo);
  if (passo === undefined) throw new Error(`O passo "${rotulo}" não existe no wizard.`);
  return passo;
}

/** O nome do passo, dado pelo rótulo, como o painel o mostra no botão e na orientação. */
export function nomeDoPasso(rotulo: RotuloDePasso): string {
  return passoPeloRotulo(rotulo).nome;
}

/** A mudança feita na fórmula não é gravada pela fórmula: ela vai junto com a classificação. */
const GRAVADA_COM_A_CLASSIFICACAO = `é gravada quando a classificação é gravada, ao avançar do passo ${nomeDoPasso('Fórmula e precisão')} ou do passo ${nomeDoPasso('Eliminação')}, ou na publicação do processo, e até lá esta pendência continua aqui`;

const REGRAVAR_VAGAS = `e depois regrave o passo ${nomeDoPasso('Vagas')}: o grupo é copiado para o processo quando a distribuição é gravada, e não se atualiza sozinho`;

/**
 * O destino de um item específico, quando o passo dono da dimensão não basta: o item vai para
 * outro passo, não tem passo nenhum, ou precisa dizer o resto da correção.
 *
 * - O calendário de dias úteis é cadastro de outro módulo, a localidade vem do cadastro inicial e
 *   o fuso não reconhecido é defeito de instalação: mandar esses itens para o cronograma seria
 *   oferecer uma saída que não resolve.
 * - A escolha feita na fórmula chega ao processo só quando a classificação é gravada, e
 *   "Atualizar checklist" não grava nada; por isso a orientação diz quando a pendência some.
 * - O grupo de área da oferta é campo do cadastro de cursos, e o servidor confere a cópia dele
 *   guardada em cada oferta, refeita só quando a distribuição de vagas é gravada.
 * - Os critérios de desempate são da dimensão da classificação, mas quem os grava é o passo
 *   Desempate.
 * - O divisor da média é a soma dos pesos das etapas, declarados no cronograma.
 */
const DESTINO_POR_ITEM: ReadonlyMap<string, DestinoDoItem> = new Map<string, DestinoDoItem>([
  ['referencia_temporal_extremo_da_fase_ausente', { passo: 'Cronograma' }],
  ['referencia_temporal_fim_inscricao_indisponivel', { passo: 'Cronograma' }],
  ['dado_coletavel_sem_valores_ofertados', { passo: 'Atend. especial' }],
  [
    'calendario_vigente_ausente',
    {
      passo: null,
      orientacao: 'Cadastre e marque como vigente um calendário de dias úteis, em Configuração.',
    },
  ],
  [
    'localidade_nao_declarada',
    {
      passo: null,
      orientacao:
        'A localidade que rege os prazos vem do cadastro inicial do processo, que esta jornada não reabre.',
    },
  ],
  [
    'fuso_institucional_nao_reconhecido',
    {
      passo: null,
      orientacao: 'O fuso institucional não foi reconhecido pelo servidor.',
      paraOSuporte: true,
    },
  ],
  [
    'classificacao_resolucao_peso_area_enem_ausente',
    {
      passo: 'Fórmula e precisão',
      orientacao: `Escolha a resolução de Peso por Área. A escolha ${GRAVADA_COM_A_CLASSIFICACAO}.`,
    },
  ],
  [
    CODIGO_ESCALA_DA_NOTA_FINAL_NAO_DECLARADA,
    {
      passo: 'Fórmula e precisão',
      orientacao: `Declare a escala da nota final. A escala ${GRAVADA_COM_A_CLASSIFICACAO}.`,
    },
  ],
  [
    'classificacao_edicao_enem_nao_declarada',
    {
      passo: 'Fórmula e precisão',
      orientacao: 'Acrescente as edições do ENEM aceitas e use “Gravar edições do ENEM”.',
    },
  ],
  [
    'fada_dado_de_elegibilidade',
    {
      passo: 'Fator de Atenuação',
      orientacao:
        'Escolha quem recebe o acréscimo: um campo de sim ou não do formulário de inscrição, fora de grupo, ou um dado que o processo deriva como sim ou não, conhecido até a inscrição e sem depender do que só o formulário de isenção coleta.',
    },
  ],
  [
    'formulario_inscricao_sem_edicao_enem',
    {
      passo: 'Formulários',
      orientacao:
        'Inclua no formulário de inscrição o campo da edição do ENEM, obrigatório para todo candidato e fora de seção ou campo condicional.',
    },
  ],
  [
    'formulario_chamadas_sem_obrigatorio',
    {
      passo: 'Formulários',
      orientacao:
        'Grave um formulário obrigatório ligado a cada fase organizada em chamadas. Em processo já publicado, o formulário se cria numa retificação.',
    },
  ],
  [
    'classificacao_grupo_area_enem_da_oferta_fora_do_quadro',
    {
      passo: 'Vagas',
      orientacao: `Corrija o grupo de área do ENEM no cadastro do curso, em Configuração, ${REGRAVAR_VAGAS}.`,
    },
  ],
  [
    'distribuicao_vagas_oferta_sem_grupo_area_enem',
    {
      passo: 'Vagas',
      orientacao: `Declare o grupo de área do ENEM no cadastro do curso, em Configuração, ${REGRAVAR_VAGAS}.`,
    },
  ],
  [
    'classificacao_divisor_media_invalido',
    {
      passo: 'Cronograma',
      orientacao:
        'Declare ao menos uma etapa classificatória (ou ambas) com peso maior que zero: a média da nota final divide pela soma desses pesos.',
    },
  ],
  ['desempate_area_enem_citada_por_dois_criterios', { passo: 'Desempate' }],
  [
    'desempate_area_enem_sem_quadro',
    {
      passo: 'Desempate',
      orientacao: `Retire o critério por área, ou declare no passo ${nomeDoPasso('Fórmula e precisão')} a classificação baseada em ENEM com média ponderada e escolha a resolução de Peso por Área. A mudança na fórmula ${GRAVADA_COM_A_CLASSIFICACAO}.`,
    },
  ],
  [
    'desempate_area_enem_fora_do_quadro',
    {
      passo: 'Desempate',
      orientacao: `Retire a área do critério, ou escolha no passo ${nomeDoPasso('Fórmula e precisão')} uma resolução de Peso por Área que tenha a área em todos os grupos. A mudança na fórmula ${GRAVADA_COM_A_CLASSIFICACAO}.`,
    },
  ],
]);

/** O passo que corrige as causas de publicação das edições. */
export function passoDaRecusaDasEdicoes(codigo: string, campo: string): RotuloDePasso | null {
  if (codigo === 'uniplus.selecao.processo_seletivo.inscricao_sem_edicoes_do_enem')
    return 'Formulários';
  if (
    codigo === 'uniplus.selecao.opcoes_do_dado.configuracao_incompleta' &&
    /(?:^|[./])opcoes$/i.test(campo)
  )
    return 'Fórmula e precisão';
  return null;
}

/** O destino do item, ou o do passo dono da dimensão; `null` quando nem a dimensão tem passo. */
export function destinoDoItem(codigo: string, dimensao: string): DestinoDoItem | null {
  const doItem = DESTINO_POR_ITEM.get(codigo);
  if (doItem !== undefined) return doItem;
  const passo = PASSO_POR_DIMENSAO.get(dimensao);
  return passo === undefined ? null : { passo };
}

const ORIENTACOES_DOS_PASSOS = new Set([
  'classificacao_resolucao_peso_area_enem_ausente',
  CODIGO_ESCALA_DA_NOTA_FINAL_NAO_DECLARADA,
  'classificacao_edicao_enem_nao_declarada',
  'formulario_chamadas_sem_obrigatorio',
  'classificacao_grupo_area_enem_da_oferta_fora_do_quadro',
  'distribuicao_vagas_oferta_sem_grupo_area_enem',
  'desempate_area_enem_sem_quadro',
  'desempate_area_enem_fora_do_quadro',
]);

export function orientacaoDependeDoPasso(codigo: string): boolean {
  return ORIENTACOES_DOS_PASSOS.has(codigo);
}
