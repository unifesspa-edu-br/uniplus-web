export type AmbienteRegressao = 'local' | 'hml';

export type EditalAlvo = 'PSR_2027' | 'MEDICINA_2027';

export type ModoExecucaoRegressao = 'isolado' | 'processo-existente';

export interface CredenciaisRegressao {
  readonly usuarioAdmin: string;
  readonly senhaAdmin: string;
  readonly usuarioCandidato: string;
  readonly senhaCandidato: string;
}

export interface ConfiguracaoAmbienteRegressao {
  readonly ambiente: AmbienteRegressao;
  readonly apiBaseUrl: string;
  readonly portalBaseUrl: string;
  readonly oidcIssuerUrl: string;
  readonly oidcClientId: string;
  readonly modo: ModoExecucaoRegressao;
  readonly processoIdPsr?: string;
  readonly processoIdMedicina?: string;
  readonly credenciais: CredenciaisRegressao;
}

export interface ExpectativaInscricao {
  readonly aceita: boolean;
  readonly statusHttp: number;
  readonly codigoErroEsperado?: string;
  readonly campoErroEsperado?: string;
  readonly modalidadesEsperadas?: readonly string[];
  readonly fadaEsperado?: boolean;
  readonly listaDeEsperaEsperada?: 'PRIMEIRA' | 'SEGUNDA' | 'NENHUMA';
  readonly termosEsperados?: readonly string[];
  readonly termosAusentes?: readonly string[];
}

export interface CenarioRegressao {
  readonly id: string;
  readonly titulo: string;
  readonly edital: EditalAlvo;
  readonly categoria:
    | 'MODALIDADES'
    | 'FADA'
    | 'CIN'
    | 'ENEM'
    | 'TERMOS'
    | 'OPCOES_LISTA_ESPERA'
    | 'TELA';
  readonly pessoaFicticia: string;
  readonly cpfMascarado: string;
  readonly dataNascimento: string;
  readonly opcoesDeCurso: {
    readonly primeira: string;
    readonly segunda?: string;
    readonly listaDeEspera?: 'PRIMEIRA' | 'SEGUNDA' | 'FORA_DAS_OPCOES' | 'NENHUMA';
  };
  readonly respostas: Readonly<Record<string, unknown>>;
  readonly aceitarTermosObrigatorios: boolean;
  readonly omitirTermoCodigo?: string;
  readonly expectativa: ExpectativaInscricao;
}

export interface ArquivoCenariosRegressao {
  readonly versao: number;
  readonly geradoEm: string;
  readonly fontes: {
    readonly esquemaApi: string;
    readonly psr: string;
    readonly medicina: string;
  };
  readonly editais: {
    readonly PSR_2027: {
      readonly numero: string;
      readonly numeroOpcoesDeCurso: number;
      readonly indicaCursoDaListaDeEspera: boolean;
      readonly edicoesEnem: readonly string[];
      readonly municipiosFadaTotal: number;
      readonly termosInscricao: readonly string[];
    };
    readonly MEDICINA_2027: {
      readonly numero: string;
      readonly numeroOpcoesDeCurso: number;
      readonly indicaCursoDaListaDeEspera: boolean;
      readonly edicoesEnem: readonly string[];
      readonly municipiosFadaTotal: number;
      readonly termosInscricao: readonly string[];
    };
  };
  readonly cenarios: readonly CenarioRegressao[];
}

export interface RegistroRelatorioCaso {
  readonly id: string;
  readonly titulo: string;
  readonly ambiente: string;
  readonly resultado: 'APROVADO' | 'REPROVADO' | 'IGNORADO';
  readonly mensagem: string;
  readonly modalidadesGravadas: readonly string[];
  readonly fadaGravado: boolean | null;
  readonly listaDeEsperaGravada: string | null;
  readonly termosAceitos: readonly string[];
}
