import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXECUCAO_COM_AJUSTES, rodarRoteiroComAjustes } from './roteiro-da-api';

interface Fase {
  tipoFaseId: string;
  inicio: string;
  fim: string;
}

const fases: Fase[] = [
  { tipoFaseId: 'inscricao', inicio: 'original', fim: 'original' },
  { tipoFaseId: 'classificacao', inicio: 'original', fim: 'original' },
  { tipoFaseId: 'outra', inicio: 'original', fim: 'original' },
];
let diretorio: string;

function executar(ajustes: object, id = 'classificacao') {
  return spawnSync('bash', ['-c', EXECUCAO_COM_AJUSTES, 'bash', join(diretorio, 'roteiro.sh')], {
    encoding: 'utf8',
    env: {
      ...process.env,
      AJUSTES_DO_ROTEIRO: JSON.stringify(ajustes),
      FASE_CLASSIFICACAO_ID: id,
      SAIDA: join(diretorio, 'saida'),
    },
  });
}

function fasesEnviadas(): Fase[] {
  return JSON.parse(readFileSync(join(diretorio, 'saida'), 'utf8')) as Fase[];
}

function executarComClassificacao(): Fase[] {
  const resultado = executar({
    fimDaInscricaoEmMinutos: 5,
    faseDeClassificacaoAbertaPorHoras: 2,
  });
  expect(resultado.status).toBe(0);
  return fasesEnviadas();
}

describe('ajustes do roteiro da API', () => {
  beforeEach(() => {
    diretorio = mkdtempSync(join(tmpdir(), 'roteiro-api-'));
    writeFileSync(
      join(diretorio, 'roteiro.sh'),
      `api_get() { echo 'Desvio para documentos exigidos' >&2; return 1; }
api() { printf '%s' "$3" > "$SAIDA"; }
main() { api PUT /cronograma-fases '${JSON.stringify(fases)}'; echo PROCESSO_ID=12345678-1234-1234-1234-123456789abc; }
`,
    );
  });
  afterEach(() => rmSync(diretorio, { recursive: true, force: true }));

  it('encerra a inscrição daqui a cinco minutos', () => {
    const antes = Date.now();
    const enviadas = executarComClassificacao();
    const depois = Date.now();
    const fim = Date.parse(enviadas[0].fim);
    expect(fim).toBeGreaterThanOrEqual(antes + 300_000 - 1000);
    expect(fim).toBeLessThanOrEqual(depois + 300_000);
  });

  it('inicia a classificação um segundo após o fim da inscrição', () => {
    const enviadas = executarComClassificacao();
    expect(Date.parse(enviadas[1].inicio) - Date.parse(enviadas[0].fim)).toBe(1000);
  });

  it('encerra a classificação duas horas após o fim da inscrição', () => {
    const enviadas = executarComClassificacao();
    expect(Date.parse(enviadas[1].fim) - Date.parse(enviadas[0].fim)).toBe(7_200_000);
  });

  it('preserva a fase restante', () => {
    expect(executarComClassificacao()[2]).toEqual(fases[2]);
  });

  it('envia as datas ajustadas com fuso -03:00', () => {
    const enviadas = executarComClassificacao();
    const dataIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/;
    expect(enviadas[0].fim).toMatch(dataIso);
    expect(enviadas[1].inicio).toMatch(dataIso);
    expect(enviadas[1].fim).toMatch(dataIso);
  });

  it('preserva o cronograma quando só documentos exigidos são ajustados', () => {
    const resultado = executar({
      documentosExigidos: [
        { codigoDoTipo: 'RG', formularioCodigo: 'INSCRICAO', faseCodigo: 'INSCRICAO' },
      ],
    });
    expect(resultado.status).toBe(0);
    expect(resultado.stderr).not.toContain('Desvio para documentos exigidos');
    expect(fasesEnviadas()).toEqual(fases);
  });

  it('preserva a classificação quando o ajuste não foi pedido', () => {
    expect(executar({ fimDaInscricaoEmMinutos: 5 }).status).toBe(0);
    expect(fasesEnviadas()[1]).toEqual(fases[1]);
  });

  it('informa quando a fase de classificação não existe', () => {
    const resultado = executar(
      { fimDaInscricaoEmMinutos: 5, faseDeClassificacaoAbertaPorHoras: 2 },
      'inexistente',
    );
    expect(resultado.status).not.toBe(0);
    expect(resultado.stderr).toContain('Fase de classificação não encontrada');
  });

  it('informa quando o ID da classificação está vazio', () => {
    const resultado = executar(
      { fimDaInscricaoEmMinutos: 5, faseDeClassificacaoAbertaPorHoras: 2 },
      '',
    );
    expect(resultado.status).not.toBe(0);
    expect(resultado.stderr).toContain('ID da fase de classificação não informado');
  });

  it('exige o fim da inscrição para ajustar a classificação', () => {
    expect(() =>
      rodarRoteiroComAjustes('roteiro', { faseDeClassificacaoAbertaPorHoras: 2 }, {}, 1000),
    ).toThrow('O ajuste da classificação exige o fim da inscrição em minutos.');
  });
});

describe('formulário acrescentado pelo ajuste do roteiro', () => {
  const PEDIDO = {
    codigo: 'FAMILIA',
    faseCodigo: 'INSCRICAO',
    formulario: { obrigatorio: true, paginas: [] },
    itens: { itens: [], grupos: [] },
  };
  const DOCUMENTO = {
    codigoDoTipo: 'RG',
    formularioCodigo: 'FAMILIA',
    faseCodigo: 'INSCRICAO',
    grupoDoFormularioParaRepeticao: 'PESSOAS',
  };

  beforeEach(() => {
    diretorio = mkdtempSync(join(tmpdir(), 'roteiro-api-'));
    writeFileSync(
      join(diretorio, 'roteiro.sh'),
      `api_get() {
  case "$1" in
    */tipos-documento*) echo '[{"codigo":"RG","id":"tipo-rg"},{"codigo":"CPF","id":"tipo-cpf"}]' ;;
    *) echo '{"cronogramaFases":[{"codigo":"INSCRICAO","id":"fase-1"}]}' ;;
  esac
}
api() { jq -nc --arg caminho "$2" --argjson corpo "$3" '{caminho: $caminho, corpo: $corpo}' >> "$SAIDA"; }
main() { PROCESSO_ID=p1; api PUT /p1/documentos-exigidos '[]'; echo PROCESSO_ID=12345678-1234-1234-1234-123456789abc; }
`,
    );
  });
  afterEach(() => rmSync(diretorio, { recursive: true, force: true }));

  function gravacoes(ajustes: object): { caminho: string; corpo: unknown }[] {
    const resultado = executar(ajustes);
    expect(resultado.status).toBe(0);
    return readFileSync(join(diretorio, 'saida'), 'utf8')
      .trim()
      .split('\n')
      .map((linha) => JSON.parse(linha) as { caminho: string; corpo: unknown });
  }

  const RAIZ = '/api/selecao/admin/processos-seletivos/p1/formularios/FAMILIA';

  it('declara o formulário na fase e grava os itens dele antes dos documentos', () => {
    const [formulario, itens, documentos] = gravacoes({
      formulariosAcrescentados: [PEDIDO],
      documentosExigidos: [DOCUMENTO],
    });

    expect(formulario).toEqual({
      caminho: RAIZ,
      corpo: { obrigatorio: true, paginas: [], faseId: 'fase-1' },
    });
    expect(itens).toEqual({ caminho: `${RAIZ}/itens`, corpo: PEDIDO.itens });
    expect(documentos.caminho).toBe('/p1/documentos-exigidos');
  });

  it('só a exigência pedida como facultativa deixa de ser obrigatória e de eliminar', () => {
    const [documentos] = gravacoes({
      documentosExigidos: [DOCUMENTO, { ...DOCUMENTO, facultativo: true }],
    });

    const exigencia = (obrigatorio: boolean, consequenciaDoDescumprimento: string | null) => ({
      documento: { indeferimento: { obrigatorio, consequenciaDoDescumprimento } },
    });
    expect(documentos.corpo).toMatchObject([
      exigencia(true, 'ELIMINA_DO_PROCESSO'),
      exigencia(false, null),
    ]);
  });

  it('leva à regra o grupo por que o documento se repete', () => {
    const [documentos] = gravacoes({ documentosExigidos: [DOCUMENTO] });

    expect(documentos.corpo).toMatchObject([
      { forma: 'DOCUMENTO', grupoDoFormularioParaRepeticao: 'PESSOAS' },
    ]);
  });

  it('junta numa só regra os documentos de um conjunto em que basta um', () => {
    const noConjunto = { ...DOCUMENTO, conjuntoEmQueBastaUm: 'identidade' };
    const [documentos] = gravacoes({
      documentosExigidos: [noConjunto, { ...noConjunto, codigoDoTipo: 'CPF' }, DOCUMENTO],
    });
    const semConsequencia = { indeferimento: { consequenciaDoDescumprimento: null } };

    expect(documentos.corpo).toHaveLength(2);
    expect(documentos.corpo).toMatchObject([
      { forma: 'DOCUMENTO', documento: { tipoDocumento: { id: 'tipo-rg' } } },
      {
        forma: 'QUANTIDADE_MINIMA_DE_ITENS',
        cardinalidade: { quantidadeMinima: 1 },
        indeferimento: { consequenciaDoDescumprimento: 'ELIMINA_DO_PROCESSO' },
        itens: [{ documento: semConsequencia }, { documento: semConsequencia }],
      },
    ]);
    expect(JSON.stringify(documentos.corpo)).not.toContain('"conjunto"');
  });
});
