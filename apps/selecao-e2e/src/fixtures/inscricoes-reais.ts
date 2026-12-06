import { json } from './resposta-da-api';
import { respostasDaPessoaComTiposDeDeficiencia, type Pessoa } from './respostas-da-persona';
import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { API_URL, PDF_MINIMO, enviarPelaUrlAssinada, tokenDaPersona } from '@uniplus/shared-e2e';

/**
 * Inscrições de personas fictícias do portal num processo publicado, pelo caminho do próprio
 * candidato: rascunho, respostas, envio do laudo ao armazenamento por URL assinada e envio da inscrição.
 * Os dados pessoais vêm de `fake-people.json` do portal (uniplus-developers); nada é inventado.
 */

export const ARQUIVO_DE_PESSOAS =
  process.env['E2E_FAKE_PEOPLE'] ??
  path.resolve(__dirname, '../../../../../uniplus-developers/src/data/fake-people.json');

export interface InscricaoCriada {
  readonly username: string;
  readonly inscricaoId: string;
  readonly cpf: string;
  readonly rg: string;
  readonly nome: string;
}

async function pessoa(username: string): Promise<Pessoa> {
  const todas = JSON.parse(await readFile(ARQUIVO_DE_PESSOAS, 'utf-8')) as Pessoa[];
  const achada = todas.find((p) => p.username === username);
  if (achada === undefined) {
    throw new Error(`Persona ${username} não está em fake-people.json`);
  }
  return achada;
}

type RascunhoComSituacao = Rascunho & { situacao: { codigo: string; rotulo: string } };

interface Rascunho {
  readonly id: string;
  readonly eTag: string;
  readonly formulario?: { readonly respostas?: Record<string, unknown> | null };
  readonly avaliacao: {
    readonly documentos: {
      readonly fases: readonly {
        readonly documentos: readonly {
          readonly exigenciaId: string;
          readonly ocorrenciaId: string | null;
          readonly tipoDocumentoCodigo: string;
          readonly obrigatorio: boolean;
          readonly arquivos?: readonly {
            readonly situacao: { readonly codigo: string; readonly rotulo: string };
          }[];
        }[];
      }[];
    };
  };
}

/**
 * A verificação do arquivo é assíncrona e a API só aceita o envio com os obrigatórios
 * verificados. Espera os `enviados` arquivos da persona aparecerem no rascunho, todos verificados.
 */
async function aguardarVerificacaoDosArquivos(
  base: string,
  cabecalho: () => Record<string, string>,
  enviados: number,
): Promise<RascunhoComSituacao> {
  const limite = Date.now() + 60_000;
  for (;;) {
    const rascunho = await lerRascunhoComLaudo(base, cabecalho);
    if (arquivosVerificados(rascunho, enviados)) return rascunho;
    if (Date.now() > limite) {
      throw new Error('Os arquivos enviados não terminaram a verificação em 60 s.');
    }
    await new Promise((resolver) => setTimeout(resolver, 1_000));
  }
}

async function lerRascunhoComLaudo(
  base: string,
  cabecalho: () => Record<string, string>,
): Promise<RascunhoComSituacao> {
  return json<RascunhoComSituacao>(
    await fetch(base, { headers: cabecalho() }),
    200,
    'rascunho com o laudo',
  );
}

function arquivosVerificados(rascunho: Rascunho, enviados: number): boolean {
  const arquivos = rascunho.avaliacao.documentos.fases
    .flatMap((fase) => fase.documentos)
    .flatMap((documento) => documento.arquivos ?? []);
  return (
    arquivos.length >= enviados &&
    arquivos.every((arquivo) => arquivo.situacao.codigo === 'VERIFICADO')
  );
}

/**
 * A oferta de Medicina do processo, lida do próprio certame: o id da oferta muda a cada base.
 * O critério é o nome do curso; mais de uma oferta de Medicina (turnos ou campi) fica com a
 * primeira na ordem da API, e nenhuma é erro.
 */
async function ofertaDeMedicina(processoId: string): Promise<string> {
  const certame = await json<{ ofertas: { ofertaCursoOrigemId: string; cursoNome: string }[] }>(
    await fetch(`${API_URL}/api/selecao/certames/${processoId}`),
    200,
    `certame ${processoId}`,
  );
  const oferta = certame.ofertas.find((o) => o.cursoNome.toLowerCase().includes('medicina'));
  if (oferta === undefined) {
    const nomes = certame.ofertas.map((o) => o.cursoNome).join(', ') || 'nenhuma oferta';
    throw new Error(`O processo ${processoId} não tem oferta de Medicina (ofertas: ${nomes}).`);
  }
  return oferta.ofertaCursoOrigemId;
}

interface TermoDoFormulario {
  readonly codigo: string;
  readonly versaoId: string;
  readonly conteudo: { readonly hashVersao: string };
}

function aceitesDosTermos(
  formularioCodigo: string,
  termos: TermoDoFormulario[],
): CorpoDaInscricao['aceites'] {
  return termos.map(({ codigo, versaoId, conteudo }) => ({
    formularioCodigo,
    codigo,
    versaoId,
    hashVersao: conteudo.hashVersao,
  }));
}

/**
 * Inscreve a persona no processo. Com `comLaudo`, ela declara deficiência e envia o laudo
 * médico que o processo exige; devolve a inscrição já enviada. Repetir a chamada para quem
 * já tem inscrição enviada devolve a existente se os tipos de deficiência forem os pedidos; senão falha.
 */
export async function inscreverPersona(
  processoId: string,
  username: string,
  comLaudo: boolean,
  tiposDeDeficiencia: readonly string[] = ['AUDITIVA'],
): Promise<InscricaoCriada> {
  const p = await pessoa(username);
  const token = await tokenDaPersona(username);
  const inscricao = new InscricaoDaPersona(processoId, username, token);
  const rascunho = await inscricao.inscrever(p, comLaudo, tiposDeDeficiencia);
  return { username, inscricaoId: rascunho.id, cpf: p.cpf, rg: p.rg, nome: p.nome };
}

interface FormularioDeInscricao {
  codigo: string;
  termos: TermoDoFormulario[];
  coleta: { itens: { dadoCodigo: string }[] };
}

function pedeCidadeDeProva(formulario: FormularioDeInscricao): boolean {
  return formulario.coleta.itens.some((item) => item.dadoCodigo === 'CIDADE_DE_PROVA');
}

type CorpoDaInscricao = {
  ofertaCursoId: string;
  ofertaCursoSegundaOpcaoId: null;
  respostas: Record<string, unknown>;
  grupos: Record<string, never>;
  aceites: { formularioCodigo: string; codigo: string; versaoId: string; hashVersao: string }[];
};

function corpoDaInscricao(
  formulario: FormularioDeInscricao,
  ofertaCursoId: string,
  respostas: Record<string, unknown>,
): CorpoDaInscricao {
  return {
    ofertaCursoId,
    ofertaCursoSegundaOpcaoId: null,
    respostas,
    grupos: {},
    aceites: aceitesDosTermos(formulario.codigo, formulario.termos),
  };
}

type ExigenciaDeLaudo = Rascunho['avaliacao']['documentos']['fases'][number]['documentos'][number];
type EnvioDoLaudo = { arquivoId: string; urlUpload: string; contentTypeExigido: string };

function mesmosTipos(gravados: unknown, esperados: readonly string[]): boolean {
  return (
    Array.isArray(gravados) &&
    gravados.length === esperados.length &&
    esperados.every((tipo) => gravados.includes(tipo))
  );
}

class InscricaoDaPersona {
  private readonly base: string;

  constructor(
    private readonly processoId: string,
    private readonly username: string,
    private readonly token: string,
  ) {
    this.base = `${API_URL}/api/selecao/processos-seletivos/${processoId}/inscricao`;
  }

  private cabecalho = (extra: Record<string, string> = {}): Record<string, string> => ({
    authorization: `Bearer ${this.token}`,
    'idempotency-key': crypto.randomUUID(),
    accept: 'application/vnd.uniplus.inscricao.v1+json',
    ...extra,
  });

  async inscrever(
    p: Pessoa,
    comLaudo: boolean,
    tiposDeDeficiencia: readonly string[],
  ): Promise<RascunhoComSituacao> {
    let rascunho = await this.obterRascunho();
    if (rascunho.situacao.codigo !== 'RASCUNHO')
      return this.conferirExistente(rascunho, comLaudo, tiposDeDeficiencia);
    const corpo = await this.montarRespostas(p, comLaudo, tiposDeDeficiencia);
    rascunho = await this.salvarRespostas(rascunho, corpo);
    if (comLaudo) rascunho = await this.enviarLaudos(rascunho);
    await this.submeter(rascunho, corpo);
    return rascunho;
  }

  private conferirExistente(
    rascunho: RascunhoComSituacao,
    comLaudo: boolean,
    tipos: readonly string[],
  ): RascunhoComSituacao {
    if (comLaudo) this.exigirTiposDaInscricaoExistente(rascunho, tipos);
    return rascunho;
  }

  /** Uma inscrição enviada não muda: com outros tipos, o teste partiria de um estado diferente do pedido. */
  private exigirTiposDaInscricaoExistente(rascunho: Rascunho, esperados: readonly string[]): void {
    const gravados = rascunho.formulario?.respostas?.['TIPO_DEFICIENCIA'];
    if (mesmosTipos(gravados, esperados)) return;
    throw new Error(
      `${this.username} já tem inscrição enviada no processo ${this.processoId} com os tipos de ` +
        `deficiência ${JSON.stringify(gravados ?? null)}, e o teste pede ${JSON.stringify(esperados)}. ` +
        'Use um processo em que essa pessoa ainda não se inscreveu.',
    );
  }

  async obterRascunho(): Promise<RascunhoComSituacao> {
    let resposta = await fetch(this.base, { headers: this.cabecalho() });
    if (resposta.status === 404) {
      resposta = await fetch(this.base, { method: 'POST', headers: this.cabecalho() });
    }
    return json(resposta, 200, `rascunho de ${this.username}`);
  }

  async montarRespostas(
    p: Pessoa,
    comLaudo: boolean,
    tiposDeDeficiencia: readonly string[],
  ): Promise<CorpoDaInscricao> {
    const formulario = await this.formulario();
    const respostas = await respostasDaPessoaComTiposDeDeficiencia(p, this.token, comLaudo, {
      pedeCidadeDeProva: pedeCidadeDeProva(formulario),
      tiposDeDeficiencia,
    });
    return corpoDaInscricao(formulario, await ofertaDeMedicina(this.processoId), respostas);
  }

  private async formulario(): Promise<FormularioDeInscricao> {
    const { codigo, formulario } = await json<{
      codigo: string;
      formulario: Omit<FormularioDeInscricao, 'codigo'>;
    }>(
      await fetch(
        `${API_URL}/api/selecao/processos-seletivos/${this.processoId}/formularios/INSCRICAO`,
      ),
      200,
      'formulário de inscrição',
    );
    return { codigo, ...formulario };
  }

  async salvarRespostas(
    rascunho: RascunhoComSituacao,
    corpo: CorpoDaInscricao,
  ): Promise<RascunhoComSituacao> {
    const resposta = await fetch(this.base, {
      method: 'PUT',
      headers: this.cabecalho({ 'if-match': rascunho.eTag, 'content-type': 'application/json' }),
      body: JSON.stringify(corpo),
    });
    return json(resposta, 200, `respostas de ${this.username}`);
  }

  async enviarLaudos(rascunho: RascunhoComSituacao): Promise<RascunhoComSituacao> {
    const exigencias = rascunho.avaliacao.documentos.fases
      .flatMap((fase) => fase.documentos)
      .filter((d) => d.tipoDocumentoCodigo.includes('LAUDO'));
    if (exigencias.length === 0) {
      throw new Error('O processo não pediu laudo a quem declarou deficiência.');
    }
    for (const exigencia of exigencias) await this.enviarLaudo(exigencia);
    return aguardarVerificacaoDosArquivos(this.base, this.cabecalho, exigencias.length);
  }

  private async enviarLaudo(exigencia: ExigenciaDeLaudo): Promise<void> {
    const envio = await this.iniciarEnvio(exigencia);
    const etag = await enviarPelaUrlAssinada(envio.urlUpload, envio.contentTypeExigido, PDF_MINIMO);
    await this.confirmarEnvio(envio.arquivoId, etag);
  }

  private async iniciarEnvio(exigencia: ExigenciaDeLaudo): Promise<EnvioDoLaudo> {
    const resposta = await fetch(`${this.base}/documentos/envios`, {
      method: 'POST',
      headers: this.cabecalho({ 'content-type': 'application/json' }),
      body: JSON.stringify({
        exigenciaId: exigencia.exigenciaId,
        ocorrenciaId: exigencia.ocorrenciaId,
        apresentacaoId: null,
        tipoDeMidia: 'application/pdf',
        tamanhoBytes: PDF_MINIMO.length,
      }),
    });
    return json(resposta, 201, 'iniciar o envio do laudo');
  }

  private async confirmarEnvio(arquivoId: string, etag: string): Promise<void> {
    await json(
      await fetch(`${this.base}/documentos/envios/${arquivoId}/confirmacao`, {
        method: 'POST',
        headers: this.cabecalho({ 'content-type': 'application/json' }),
        body: JSON.stringify({ etag }),
      }),
      200,
      'confirmar o envio do laudo',
    );
  }

  async submeter(rascunho: RascunhoComSituacao, corpo: CorpoDaInscricao): Promise<void> {
    await json(
      await fetch(`${this.base}/envio`, {
        method: 'POST',
        headers: this.cabecalho({
          'if-match': rascunho.eTag,
          'content-type': 'application/json',
          accept: 'application/vnd.uniplus.recibo-da-inscricao.v1+json',
        }),
        body: JSON.stringify(corpo),
      }),
      200,
      `envio de ${this.username}`,
    );
  }
}
