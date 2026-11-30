import {
  BlocoSistemaCodigo,
  FormatoTextoCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
  type FormularioApresentadoDoProcessoDto,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';

type Formulario = FormularioApresentadoDoProcessoDto['formulario'];
type PaginaDoFormulario = Formulario['paginas'][number];
type CampoColetado = Formulario['coleta']['itens'][number];
type ItemDasRegras = Formulario['regras']['paginas'][number]['itens'][number];

export const DADOS = 'Inscricao:DADOS_PESSOAIS';
const ENDERECO = 'Inscricao:ENDERECO';

interface OutrosDoCampo {
  readonly ordem?: number;
  readonly paginaCodigo?: string | null;
  readonly formato?: FormatoTextoCodigo | null;
}

/** O enum como a API o devolve: o código e o rótulo (nos testes, o próprio código). */
export function comoEnum<T extends string>(
  codigo: T,
): { readonly codigo: T; readonly rotulo: string } {
  return { codigo, rotulo: codigo };
}

/** Um campo coletado da seção dos dados pessoais, sem opções fixas, sem formato, sem ajuda e sem confirmação. */
export function campoColetado(
  fatoCodigo: string,
  rotulo: string,
  tipoDeCampo: TipoDeCampoCodigo,
  { ordem = 0, paginaCodigo = DADOS, formato = null }: OutrosDoCampo = {},
): CampoColetado {
  return {
    fatoCodigo,
    ordem,
    paginaCodigo,
    formato: formato === null ? null : comoEnum(formato),
    valoresSelecionaveis: null,
    apresentacao: apresentacaoDoCampo(rotulo, tipoDeCampo),
  };
}

function apresentacaoDoCampo(
  rotulo: string,
  tipoDeCampo: TipoDeCampoCodigo,
): CampoColetado['apresentacao'] {
  return { rotulo, tipoDeCampo: comoEnum(tipoDeCampo), ajuda: null, pedirConfirmacao: false };
}

/** Um formulário de inscrição no contrato atual, para os testes da tela. */
export const FORMULARIO_DE_INSCRICAO_MOCK: FormularioApresentadoDoProcessoDto = {
  codigo: 'INSCRICAO',
  obrigatorio: true,
  comprovacaoDocumental: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  faseId: 'fase-da-inscricao',
  formulario: {
    titulo: 'Inscrição',
    paginas: [
      secao('DADOS_PESSOAIS', 0, 'Dados pessoais'),
      secao('ENDERECO', 1, 'Endereço'),
      {
        codigo: 'REVISAO',
        codigoNasRegras: null,
        ordem: 2,
        tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
        bloco: comoEnum(BlocoSistemaCodigo.REVISAO_E_ACEITE),
        apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
      },
    ],
    termos: [
      {
        codigo: 'VERACIDADE',
        codigoNasRegras: 'Inscricao:VERACIDADE',
        ordem: 0,
        termoId: '0199e000-0000-7000-8000-0000000000a1',
        versaoId: '0199e000-0000-7000-8000-0000000000a2',
        conteudo: {
          nome: 'Declaração de veracidade',
          texto: 'Declaro que as informações prestadas são verdadeiras.',
          baseLegal: 'Edital do processo seletivo',
          formaAceite: {
            codigo:
              'A_DEFINIR' as FormularioApresentadoDoProcessoDto['formulario']['termos'][number]['conteudo']['formaAceite']['codigo'],
            rotulo: 'Aceite de teste',
          },
          hashVersao: 'sha256-veracidade-v1',
        },
      },
    ],
    coleta: {
      itens: [
        campoColetado('NOME', 'Nome completo', TipoDeCampoCodigo.TEXTO, {
          formato: FormatoTextoCodigo.NOME_PESSOA,
        }),
        campoColetado('CPF', 'CPF', TipoDeCampoCodigo.TEXTO, {
          ordem: 1,
          formato: FormatoTextoCodigo.CPF,
        }),
        campoColetado('DATA_NASCIMENTO', 'Data de nascimento', TipoDeCampoCodigo.DATA, {
          ordem: 2,
        }),
        campoColetado('ENDERECO_RESIDENCIAL', 'Endereço residencial', TipoDeCampoCodigo.ENDERECO, {
          ordem: 3,
          paginaCodigo: ENDERECO,
        }),
      ],
      grupos: [],
    },
    pressupostos: {
      datasDeReferenciaDosDados: [{ dado: 'FAIXA_ETARIA', data: '2026-12-10' }],
      fusoDoEnvio: 'America/Belem',
      fatos: [
        {
          fatoCodigo: 'FAIXA_ETARIA',
          rotulo: 'Idade na data de referência',
          tipoDeCampo: comoEnum(TipoDeCampoCodigo.NUMERO),
          formato: null,
          valoresSelecionaveis: null,
          calculadoDe: ['DATA_NASCIMENTO'],
        },
      ],
    },
    regras: {
      paginas: [
        {
          codigo: DADOS,
          exibicao: null,
          grupos: [],
          itens: [
            item('NOME', FormatoTextoCodigo.NOME_PESSOA),
            item('CPF', FormatoTextoCodigo.CPF),
            item('DATA_NASCIMENTO'),
          ],
        },
        { codigo: ENDERECO, exibicao: null, grupos: [], itens: [item('ENDERECO_RESIDENCIAL')] },
      ],
      termos: [
        {
          codigo: 'Inscricao:VERACIDADE',
          regras: {
            exibicao: null,
            obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
          },
        },
      ],
      derivacoes: [],
      agregados: [],
    },
  },
};

function secao(codigo: string, ordem: number, titulo: string): PaginaDoFormulario {
  return {
    codigo,
    codigoNasRegras: `Inscricao:${codigo}`,
    ordem,
    tipo: comoEnum(TipoPaginaFormularioCodigo.SECAO),
    bloco: null,
    apresentacao: { titulo, descricao: null, aviso: null },
  };
}

/** O item das regras: sempre obrigatório e sem restrição. */
export function item(fatoCodigo: string, formato: ItemDasRegras['formato'] = null): ItemDasRegras {
  return {
    fatoCodigo,
    regras: {
      exibicao: null,
      obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
      restricoes: [],
      impedimento: null,
    },
    oferta: null,
    formato,
  };
}

/** O mesmo envelope, com o formulário trocado nos blocos que `mudancas` dá. */
export function comFormulario(
  base: FormularioApresentadoDoProcessoDto,
  mudancas: Partial<Formulario>,
): FormularioApresentadoDoProcessoDto {
  return { ...base, formulario: { ...base.formulario, ...mudancas } };
}

/** O formulário que também coleta o campo, com a regra de sempre obrigatório na primeira seção. */
export function comCampoColetado(
  base: FormularioApresentadoDoProcessoDto,
  campo: CampoColetado,
): FormularioApresentadoDoProcessoDto {
  const { coleta, regras } = base.formulario;
  return comFormulario(base, {
    coleta: { ...coleta, itens: [...coleta.itens, campo] },
    regras: {
      ...regras,
      paginas: regras.paginas.map((pagina, posicao) =>
        posicao === 0 ? { ...pagina, itens: [...pagina.itens, item(campo.fatoCodigo)] } : pagina,
      ),
    },
  });
}
