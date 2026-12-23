import {
  esquemasDoDocumentoJaCarregados as esquemas,
  type EsquemaDoDocumento,
} from '@uniplus/shared-data/selecao';

/** Um campo do documento que a pessoa pode mudar, com o caminho até ele e o outro valor. */
export interface CampoDoContrato {
  readonly caminho: readonly (string | number)[];
  readonly outroValor: unknown;
}
interface Exemplo {
  readonly valor: unknown;
  readonly campos: readonly CampoDoContrato[];
}

/** A regra de comprovação contém outras: dois níveis bastam para alcançar todos os campos. */
const NIVEIS_DO_MESMO_ESQUEMA = 2;
const EXEMPLOS: Readonly<Record<string, readonly [unknown, unknown]>> = {
  boolean: [true, false],
  integer: [1, 2],
  number: [1, 2],
  string: ['A', 'B'],
};
/** O local só vale na sessão presencial, e o endereço, na videoconferência. */
const FORMAS_DA_SESSAO = ['PRESENCIAL', 'VIDEOCONFERENCIA'] as const;
const INSTANTES = ['2027-01-10T12:00:00Z', '2027-01-11T12:00:00Z'] as const;

/** Um documento com todos os campos editáveis do contrato preenchidos, e a lista desses campos. */
export function documentoComTodosOsCampos(): Exemplo {
  return exemplo({ $ref: 'DocumentoDaConfiguracao' }, [], []);
}

function exemplo(
  esquema: EsquemaDoDocumento,
  caminho: CampoDoContrato['caminho'],
  passados: readonly string[],
): Exemplo {
  const nome = esquema.$ref?.split('/').pop();
  if (nome) return exemplo(esquemas[nome], caminho, [...passados, nome]);
  if (esquema.items) return lista(esquema.items, caminho, passados);
  const propriedades = propriedadesDe(esquema);
  if (Object.keys(propriedades).length) return objeto(propriedades, caminho, passados);
  const conteudo = conteudoDoEsquema(esquema);
  return conteudo ? exemplo(conteudo, caminho, passados) : simples(esquema, caminho);
}

/** O esquema que descreve o valor quando este só o reúne ou o oferece como alternativa a «nulo». */
function conteudoDoEsquema(esquema: EsquemaDoDocumento): EsquemaDoDocumento | undefined {
  const reunidos = [...(esquema.allOf ?? [])].filter(({ $ref }) => $ref);
  const alternativas = [...(esquema.anyOf ?? []), ...(esquema.oneOf ?? [])];
  return [
    ...reunidos,
    ...alternativas.filter(({ $ref, type }) => $ref ?? (type && type !== 'null')),
  ][0];
}

/** As propriedades do próprio esquema e as dos que ele reúne; a que é só de leitura em um, sai. */
function propriedadesDe(esquema: EsquemaDoDocumento): Record<string, EsquemaDoDocumento> {
  const nome = esquema.$ref?.split('/').pop();
  const reunidos = [...(nome ? [esquemas[nome]] : []), ...(esquema.allOf ?? [])];
  const herdadas = Object.assign({}, ...reunidos.map(propriedadesDe));
  const proprias = Object.entries(esquema.properties ?? {}).map(([campo, propria]) => [
    campo,
    herdadas[campo] ? { ...herdadas[campo], ...propria } : propria,
  ]);
  return { ...herdadas, ...Object.fromEntries(proprias) };
}

function lista(
  itens: EsquemaDoDocumento,
  caminho: CampoDoContrato['caminho'],
  passados: readonly string[],
): Exemplo {
  const nome = itens.$ref?.split('/').pop();
  if (nome && passados.filter((passado) => passado === nome).length >= NIVEIS_DO_MESMO_ESQUEMA)
    return { valor: [], campos: [] };
  const { valor, campos } = exemplo(itens, [...caminho, 0], passados);
  return { valor: [valor], campos: [...campos, { caminho, outroValor: [] }] };
}

function objeto(
  propriedades: Readonly<Record<string, EsquemaDoDocumento>>,
  caminho: CampoDoContrato['caminho'],
  passados: readonly string[],
): Exemplo {
  const filhos = Object.entries(propriedades)
    .filter(([, { readOnly }]) => !readOnly)
    .map(([nome, filho]) => [nome, exemplo(filho, [...caminho, nome], passados)] as const);
  return {
    valor: Object.fromEntries(filhos.map(([nome, { valor }]) => [nome, valor])),
    campos: filhos.flatMap(([, { campos }]) => campos),
  };
}

function simples(esquema: EsquemaDoDocumento, caminho: CampoDoContrato['caminho']): Exemplo {
  const tipo = [esquema.type ?? 'string'].flat().find((item) => item !== 'null') ?? 'string';
  const [valor, outroValor] = valoresDoTipo(tipo, caminho);
  return { valor, campos: [{ caminho, outroValor }] };
}

function valoresDoTipo(
  tipo: string,
  caminho: CampoDoContrato['caminho'],
): readonly [unknown, unknown] {
  if (/^(inicio|fim)/.test(String(caminho.at(-1)))) return INSTANTES;
  if (caminho.slice(-2).join('.') === 'formaDaSessao.forma') return FORMAS_DA_SESSAO;
  return tipo === 'object' ? [{ parametro: 'A' }, { parametro: 'B' }] : EXEMPLOS[tipo];
}

/** O mesmo documento com o outro valor em um dos campos. */
export function comOutroValor<T>(documento: T, { caminho, outroValor }: CampoDoContrato): T {
  const copia = structuredClone(documento);
  const pai = caminho
    .slice(0, -1)
    .reduce<unknown>((parte, nome) => (parte as Record<string, unknown>)[nome], copia);
  (pai as Record<string, unknown>)[String(caminho.at(-1))] = outroValor;
  return copia;
}

/** O valor que o documento traz no caminho do campo. */
export function valorDoCampoNoDocumento(documento: unknown, { caminho }: CampoDoContrato): unknown {
  return caminho.reduce<unknown>(
    (parte, nome) => (parte as Record<string, unknown> | undefined)?.[nome],
    documento,
  );
}

/** Os campos dos itens da lista que está no caminho, sem as listas que eles contêm. */
export function camposDoItem(
  campos: readonly CampoDoContrato[],
  lista: CampoDoContrato,
): readonly CampoDoContrato[] {
  const inicio = JSON.stringify([...lista.caminho, 0]).slice(0, -1);
  return campos.filter(
    ({ caminho, outroValor }) =>
      !Array.isArray(outroValor) && JSON.stringify(caminho).startsWith(inicio),
  );
}

/** O documento com um segundo item na lista, igual ao primeiro a não ser pelos campos dados, nas duas ordens. */
export function comDoisItens<T>(
  documento: T,
  lista: CampoDoContrato,
  diferentes: readonly CampoDoContrato[],
): readonly [T, T] {
  const [item] = valorDoCampoNoDocumento(documento, lista) as readonly unknown[];
  const outro = diferentes.reduce(comOutroValor, documento);
  const [segundo] = valorDoCampoNoDocumento(outro, lista) as readonly unknown[];
  const com = (itens: readonly unknown[]) =>
    comOutroValor(documento, { ...lista, outroValor: itens });
  return [com([item, segundo]), com([segundo, item])];
}

/** O caminho do campo no contrato, sem as posições nas listas. */
export function nomeDoCaminho({ caminho }: CampoDoContrato): string {
  return caminho.filter((parte) => typeof parte === 'string').join('.');
}
