import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cenariosDeCinEnemETermos,
  cenariosDeFada,
  cenariosDeModalidades,
  cenariosDeOpcoesEListaDeEspera,
  TERMOS_INSCRICAO_PADRAO,
} from './definicoes-cenarios.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CAMINHO_SAIDA = path.resolve(__dirname, '../dados/cenarios-inscricao.json');
const DIRETORIO_FONTES_V1 = process.env['REGRESSAO_FONTE_V1_DIR']?.trim() || '';

function lerDocumentoV1Obrigatorio(diretorio, nomeArquivo) {
  const caminho = path.join(diretorio, nomeArquivo);
  if (!fs.existsSync(caminho)) {
    throw new Error(`Documento oficial v1 não encontrado em ${caminho}.`);
  }
  return JSON.parse(fs.readFileSync(caminho, 'utf-8'));
}

function extrairMetadadosEdital(docV1, padrao) {
  if (!docV1) {
    return padrao;
  }
  const opcoesEnem = docV1.coleta?.opcoesDosDados?.find((d) => d.dadoCodigo === 'EDICOES_DO_ENEM');
  const formInscricao = docV1.formularios?.find((f) => f.codigo === 'INSCRICAO');
  return {
    numero: padrao.numero,
    numeroOpcoesDeCurso: docV1.opcoesDeCurso?.numero ?? padrao.numeroOpcoesDeCurso,
    indicaCursoDaListaDeEspera: Boolean(docV1.opcoesDeCurso?.indicaCursoDaListaDeEspera),
    edicoesEnem: opcoesEnem?.opcoes?.map((o) => o.codigo) ?? padrao.edicoesEnem,
    municipiosFadaTotal: docV1.fada?.municipios?.length ?? padrao.municipiosFadaTotal,
    termosInscricao: formInscricao?.termos?.map((t) => t.codigo) ?? padrao.termosInscricao,
  };
}

function validarCenariosContraDocumento(docV1, cenarios, edital) {
  if (!docV1) {
    return;
  }
  const form = docV1.formularios?.find((f) => f.codigo === 'INSCRICAO');
  const dadosPermitidos = new Set((form?.itens ?? []).map((i) => i.codigoDoDado));
  for (const cenario of cenarios.filter((c) => c.edital === edital)) {
    for (const chave of Object.keys(cenario.respostas)) {
      if (!dadosPermitidos.has(chave)) {
        throw new Error(
          `Cenário ${cenario.id} cita dado "${chave}" ausente no documento ${edital}.`,
        );
      }
    }
  }
}

export function montarArquivoDeCenarios(diretorioFontes = DIRETORIO_FONTES_V1) {
  const docPsr = diretorioFontes
    ? lerDocumentoV1Obrigatorio(diretorioFontes, 'psr-2027-edital-50.v1.json')
    : null;
  const docMed = diretorioFontes
    ? lerDocumentoV1Obrigatorio(diretorioFontes, 'medicina-2027-edital-51.v1.json')
    : null;
  const cenarios = [
    ...cenariosDeModalidades(),
    ...cenariosDeFada(),
    ...cenariosDeCinEnemETermos(),
    ...cenariosDeOpcoesEListaDeEspera(),
  ];
  validarCenariosContraDocumento(docPsr, cenarios, 'PSR_2027');
  validarCenariosContraDocumento(docMed, cenarios, 'MEDICINA_2027');
  return {
    versao: 1,
    geradoEm: new Date().toISOString().slice(0, 10),
    fontes: {
      esquemaApi: 'contracts/selecao/configuracao/v1/documento.schema.json',
      psr: 'Edital 50/2026 — PSR 2027',
      medicina: 'Edital 51/2026 — Medicina 2027',
    },
    editais: {
      PSR_2027: extrairMetadadosEdital(docPsr, {
        numero: '50/2026',
        numeroOpcoesDeCurso: 2,
        indicaCursoDaListaDeEspera: true,
        edicoesEnem: ['2024', '2025', '2026'],
        municipiosFadaTotal: 38,
        termosInscricao: TERMOS_INSCRICAO_PADRAO,
      }),
      MEDICINA_2027: extrairMetadadosEdital(docMed, {
        numero: '51/2026',
        numeroOpcoesDeCurso: 1,
        indicaCursoDaListaDeEspera: false,
        edicoesEnem: ['2024', '2025', '2026'],
        municipiosFadaTotal: 38,
        termosInscricao: TERMOS_INSCRICAO_PADRAO,
      }),
    },
    cenarios,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arquivo = montarArquivoDeCenarios();
  fs.mkdirSync(path.dirname(CAMINHO_SAIDA), { recursive: true });
  fs.writeFileSync(CAMINHO_SAIDA, `${JSON.stringify(arquivo, null, 2)}\n`, 'utf-8');
  console.log(`Cenários gerados em ${CAMINHO_SAIDA} (${arquivo.cenarios.length} casos).`);
}
