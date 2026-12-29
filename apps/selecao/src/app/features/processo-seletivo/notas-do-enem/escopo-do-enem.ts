/** A etapa cuja nota vem do ENEM: o domínio admite no máximo uma por processo. */
export interface EtapaDoEnem {
  readonly id: string;
  readonly nome: string;
}

/**
 * O que a tela de notas do ENEM faz com o processo: opera sobre a etapa e as edições dele, ou
 * explica por que ainda não pode.
 */
export type EscopoDoEnem =
  | { readonly situacao: 'rascunho' }
  | { readonly situacao: 'semEtapa' }
  /** A conta não pode consultar as edições; isso não informa se o processo declara edições. */
  | { readonly situacao: 'semAcessoAsEdicoes' }
  | { readonly situacao: 'semEdicoes' }
  | {
      readonly situacao: 'pronto';
      readonly etapa: EtapaDoEnem;
      readonly edicoes: readonly string[];
    };

/** O processo sem versão publicada: não há edital divulgado sobre o qual importar ou enviar. */
export const ESCOPO_DE_RASCUNHO: EscopoDoEnem = { situacao: 'rascunho' };

/** A configuração congelada chega como JSON sem tipo; só o que a tela lê é conferido aqui. */
type Objeto = Readonly<Record<string, unknown>>;

function ehObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function objetosDe(valor: unknown): readonly Objeto[] {
  return Array.isArray(valor) ? valor.filter(ehObjeto) : [];
}

function ehEtapaDoEnem(etapa: Objeto): boolean {
  const tipo = etapa['tipoEtapa'];
  return ehObjeto(tipo) && tipo['notaDeOrigemNoEnem'] === true;
}

function etapaDoEnemDe(configuracao: Objeto): EtapaDoEnem | null {
  const etapa = objetosDe(configuracao['etapas']).find(ehEtapaDoEnem);
  const { id, nome } = etapa ?? {};
  return typeof id === 'string' && typeof nome === 'string' ? { id, nome } : null;
}

/** Confere os campos necessários para distinguir ausência de etapa de configuração inválida. */
export function configuracaoDoEnemValida(configuracao: unknown): boolean {
  if (!ehObjeto(configuracao) || !Array.isArray(configuracao['etapas'])) return false;
  return configuracao['etapas'].every(etapaValida);
}

function etapaValida(etapa: unknown): boolean {
  if (!ehObjeto(etapa) || !ehObjeto(etapa['tipoEtapa'])) return false;
  if (typeof etapa['tipoEtapa']['notaDeOrigemNoEnem'] !== 'boolean') return false;
  return typeof etapa['id'] === 'string' && typeof etapa['nome'] === 'string';
}

/** A etapa vem da configuração publicada; as edições vêm da API da banca. */
export function etapaDoEnemPublicada(configuracao: unknown): EtapaDoEnem | null {
  return ehObjeto(configuracao) ? etapaDoEnemDe(configuracao) : null;
}

/** Reúne a etapa publicada e as edições disponíveis para a banca. */
export function escopoDoEnem(
  etapa: EtapaDoEnem | null,
  edicoes: readonly string[] | null,
): EscopoDoEnem {
  if (etapa === null) return { situacao: 'semEtapa' };
  if (edicoes === null) return { situacao: 'semAcessoAsEdicoes' };
  if (edicoes.length === 0) return { situacao: 'semEdicoes' };
  return { situacao: 'pronto', etapa, edicoes };
}
