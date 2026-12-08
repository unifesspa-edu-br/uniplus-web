import type {
  ConsequenciaDoDescumprimentoCodigo,
  TipoAbrangenciaCodigo,
  StatusBaseLegalCodigo,
} from '@uniplus/shared-data/selecao';
import type { AplicabilidadeCodigo } from '@uniplus/shared-data/selecao';
import type {
  FormaDeComprovacaoCodigo,
  RegraDeComprovacaoInformada,
  ItemDocumentoExigidoInput,
} from '@uniplus/shared-data/selecao';
import { type Browser, type Locator, type Page } from '@playwright/test';
import { chamarApi, entrarComoPersona, OPERADOR_DO_ROTEIRO } from '@uniplus/shared-e2e';

const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const BASES_LEGAIS = [
  {
    referencia: 'Edital nº XX/2026-CEPS/Unifesspa, itens 1.6 e 13',
    abrangencia:
      'INTERNA_EDITAL' satisfies `${TipoAbrangenciaCodigo}` as TipoAbrangenciaCodigo.INTERNA_EDITAL,
    situacao: 'RESOLVIDO' satisfies `${StatusBaseLegalCodigo}` as StatusBaseLegalCodigo.RESOLVIDO,
    observacao: null,
  },
];
type RegraNoTransporte = Omit<RegraDeComprovacaoInformada, 'forma' | 'documento'> & {
  forma: `${FormaDeComprovacaoCodigo}`;
  documento: Omit<ItemDocumentoExigidoInput, 'requisitos'> & {
    requisitos: NonNullable<ItemDocumentoExigidoInput['requisitos']>;
  };
};

function requisitosPendentes() {
  return {
    prazoDeEmissao: null,
    validade: null,
    formatosPermitidos: 'QUALQUER',
    formatosHerdados: false,
    tamanhoHerdado: false,
    tamanhoMaximoBytes: null,
  };
}

function indeferimentoPendente() {
  return {
    obrigatorio: true,
    consequenciaDoDescumprimento:
      'ELIMINA_DO_PROCESSO' satisfies `${ConsequenciaDoDescumprimentoCodigo}` as ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
    basesLegais: BASES_LEGAIS,
  };
}

function documentoPendente(tipoId: string, faseId: string, formularioCodigo: string) {
  return {
    tipoDocumento: { id: tipoId },
    momento: { faseId, etapaId: null, formularioCodigo },
    aplicabilidade: { tipo: 'GERAL' as AplicabilidadeCodigo.GERAL, condicoes: [] },
    indeferimento: indeferimentoPendente(),
    requisitos: requisitosPendentes(),
  };
}

function regraPendente(
  tipoId: string,
  faseId: string,
  formularioCodigo: string,
): RegraNoTransporte {
  return {
    forma: 'DOCUMENTO',
    documento: documentoPendente(tipoId, faseId, formularioCodigo),
    cardinalidade: null,
    indeferimento: null,
    itens: null,
  };
}

export async function exigirTipoPendente(
  processoId: string,
  tipoId: string,
  faseId: string,
  formularioCodigo: string,
): Promise<RespostaDaExigencia> {
  return chamarApi<{ code: string }>(
    OPERADOR_DO_ROTEIRO,
    'PUT',
    `/api/selecao/processos-seletivos/${processoId}/documentos-exigidos`,
    { corpo: [regraPendente(tipoId, faseId, formularioCodigo)] },
  );
}

export type RespostaDaExigencia = { status: number; corpo: { code: string } };

export const CODIGO_DA_RECUSA_POR_PROTECAO_PENDENTE =
  'uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente';

export async function abrirCronogramaDoProcesso(
  browser: Browser,
  processoId: string,
): Promise<Page> {
  const pagina = await entrarComoPersona(
    browser,
    APP,
    OPERADOR_DO_ROTEIRO,
    `/processo-seletivo/${processoId}`,
  );
  await pagina.getByRole('button', { name: /^Cronograma/ }).click();
  return pagina;
}

export async function abrirHabilitacaoEBuscarTipo(pagina: Page, nome: string): Promise<Locator> {
  await pagina.getByText('3. Habilitação', { exact: true }).click();
  const seletor = pagina.getByRole('combobox', { name: /Documento a exigir/ });
  await seletor.scrollIntoViewIfNeeded();
  await seletor.fill(nome);

  return pagina.getByRole('option', {
    name: new RegExp(`${nome}.*aguarda a aprovação da proteção de dados`),
  });
}
