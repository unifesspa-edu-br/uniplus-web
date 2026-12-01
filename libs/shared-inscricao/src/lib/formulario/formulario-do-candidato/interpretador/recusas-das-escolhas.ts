import type {
  AvaliacaoDoFormulario,
  CampoAvaliado,
  ItemDasRegras,
  RegrasDoFormulario,
  GrupoDasRegras,
  GrupoAvaliado,
  OcorrenciaSimulada,
  SimulacaoDoFormulario,
  ValorJson,
} from './regras-do-formulario';

type Recusa = { readonly campo: string; readonly codigo: string };
type Respostas = Readonly<Record<string, ValorJson>>;

export function recusasDasEscolhas(
  regras: RegrasDoFormulario | null | undefined,
  simulacao: SimulacaoDoFormulario,
  avaliacao: AvaliacaoDoFormulario,
): Recusa[] {
  return (regras?.paginas ?? []).flatMap((pagina) => [
    ...conferirItens(pagina.itens ?? [], simulacao.respostas ?? {}, avaliacao.campos, simulacao),
    ...(pagina.grupos ?? []).flatMap((grupo) => conferirGrupo(grupo, simulacao, avaliacao)),
  ]);
}

function conferirGrupo(
  grupo: GrupoDasRegras,
  simulacao: SimulacaoDoFormulario,
  avaliacao: AvaliacaoDoFormulario,
): Recusa[] {
  const avaliado = avaliacao.grupos.find((g) => g.codigo === grupo.codigo);
  if (avaliado?.regras.visivel !== 'VERDADEIRO') return [];
  return (simulacao.grupos?.[grupo.codigo] ?? []).flatMap((ocorrencia) =>
    conferirOcorrencia(grupo, ocorrencia, avaliado, simulacao),
  );
}

function conferirOcorrencia(
  grupo: GrupoDasRegras,
  ocorrencia: OcorrenciaSimulada,
  avaliado: GrupoAvaliado,
  simulacao: SimulacaoDoFormulario,
): Recusa[] {
  const campos = avaliado.ocorrencias.lista.find((o) => o.id === ocorrencia.id)?.campos;
  if (!campos) return [];
  const respostas = ocorrencia.respostas ?? {};
  const recusas = conferirItens(grupo.subitens ?? [], respostas, campos, simulacao);
  return recusas.map((r) => ({ ...r, campo: `${grupo.codigo}.${ocorrencia.id}.${r.campo}` }));
}

function conferirItens(
  itens: readonly ItemDasRegras[],
  respostas: Respostas,
  avaliados: readonly CampoAvaliado[],
  simulacao: SimulacaoDoFormulario,
): Recusa[] {
  return itens.flatMap((item) => {
    const visivel = avaliados.some(
      (c) => c.dadoCodigo === item.dadoCodigo && c.regras.visivel === 'VERDADEIRO',
    );
    const resposta = respostas[item.dadoCodigo];
    return visivel && resposta != null ? conferirItem(item, resposta, simulacao.envio != null) : [];
  });
}

function conferirItem(item: ItemDasRegras, resposta: ValorJson, envio: boolean): Recusa[] {
  const lista = item.multivalorado ?? Array.isArray(resposta);
  const valores = Array.isArray(resposta) ? resposta : [resposta];
  if (tipoInvalido(item, resposta, lista, valores))
    return [{ campo: item.dadoCodigo, codigo: 'valor_fora_do_tipo' }];
  if (!valores.every(aceita) || (!lista && item.oferta == null)) return [];
  const escolhas = valores as readonly string[];
  return [
    ...foraDaOferta(item, escolhas, lista),
    ...repetidas(item, escolhas, lista),
    ...recusasDaQuantidade(item, escolhas.length, lista && envio, lista),
  ];
}

const aceita = (v: ValorJson): boolean => typeof v === 'string' && v.length > 0 && v.length <= 60;

function tipoInvalido(
  item: ItemDasRegras,
  resposta: ValorJson,
  lista: boolean,
  valores: readonly ValorJson[],
): boolean {
  return (
    (item.oferta != null || item.multivalorado != null) &&
    (lista !== Array.isArray(resposta) || !valores.every(aceita))
  );
}

function recusasDaQuantidade(
  item: ItemDasRegras,
  quantidade: number,
  minimo: boolean,
  maximo: boolean,
): Recusa[] {
  const abaixo = minimo && quantidade > 0 && quantidade < (item.quantidadeMinimaDeEscolhas ?? 0);
  const acima = maximo && quantidade > (item.quantidadeMaximaDeEscolhas ?? Infinity);
  return [
    ...(abaixo ? [{ campo: item.dadoCodigo, codigo: 'quantidade_abaixo_do_minimo' }] : []),
    ...(acima ? [{ campo: item.dadoCodigo, codigo: 'quantidade_acima_do_maximo' }] : []),
  ];
}

function foraDaOferta(item: ItemDasRegras, escolhas: readonly string[], lista: boolean): Recusa[] {
  if (item.oferta == null) return [];
  return escolhas.flatMap((valor, i) =>
    item.oferta?.includes(valor)
      ? []
      : [
          {
            campo: lista ? `${item.dadoCodigo}[${i}]` : item.dadoCodigo,
            codigo: 'opcao_nao_permitida',
          },
        ],
  );
}

function repetidas(item: ItemDasRegras, escolhas: readonly string[], lista: boolean): Recusa[] {
  if (!lista || item.oferta == null) return [];
  const vistas = new Set<string>();
  return escolhas.flatMap((valor, i) => {
    const repetida = vistas.has(valor);
    vistas.add(valor);
    return repetida ? [{ campo: `${item.dadoCodigo}[${i}]`, codigo: 'valor_repetido' }] : [];
  });
}
