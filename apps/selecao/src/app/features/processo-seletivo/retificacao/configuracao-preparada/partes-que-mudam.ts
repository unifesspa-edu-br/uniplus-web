import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { diferencasComEfeito } from '../bancas/diferencas-com-efeito';
import { diferencasDasBancas, type DiferencaDasBancas } from '../bancas/diferencas-das-bancas';
import { datasAlteradas } from '../datas-da-retificacao';
import { blocosAusentes } from './blocos-da-configuracao';
import { mesmoConteudo } from './mesmo-conteudo';
import { mudancasDoArquivo } from './mudancas-do-arquivo';
import { OUTRAS_PARTES } from './outras-partes-no-resumo';
import { mudancasDoPreenchimento } from './preenchimento-no-resumo';
import type { NomesDosCadastros } from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Estado = DiferencaDasBancas['estado'];
type Dados = [publicado: Documento, arquivo: Documento, nomes: NomesDosCadastros];

const POR_TIPO = { fase: 'Fases', etapa: 'Etapas' } as const;
const DE_OUTRA_PARTE: Readonly<Partial<Record<Estado, string>>> = {
  recurso: 'Recurso',
  motivo: 'Motivos de decisão',
  formulario: 'Formulários',
};

/** Os nomes das partes que mudam, pelas mesmas comparações das listas que a tela mostra. */
export function partesQueMudam(...dados: Dados): string[] {
  const [publicado, arquivo] = dados;
  return [
    ...new Set([
      ...datasAlteradas(publicado, arquivo).map(({ parte }) => POR_TIPO[parte]),
      ...doResumo(dados),
      ...diferencasComEfeito(diferencasDasBancas(publicado, arquivo)).map(parteDaDiferenca),
      ...(mudaOPreenchimento(dados) ? ['Preenchimento das vagas'] : []),
      ...blocosAusentes(publicado, arquivo),
    ]),
  ];
}

function doResumo(dados: Dados): string[] {
  return mudancasDoArquivo(...dados).flatMap(({ nome, situacoes }) =>
    nome === OUTRAS_PARTES ? situacoes.flatMap(({ itens }) => itens) : [nome],
  );
}

function parteDaDiferenca({ estado, parte }: DiferencaDasBancas): string {
  if (estado === 'origem' || estado === 'vinculo') return POR_TIPO[parte.tipo];
  return DE_OUTRA_PARTE[estado] ?? 'Bancas';
}

function mudaOPreenchimento(dados: Dados): boolean {
  const [antes, depois] = dados
    .slice(0, 2)
    .map((documento) => (documento as Documento).preenchimentoDasVagas?.ordemDeOcupacao);
  return (
    mudancasDoPreenchimento(...dados).length > 0 ||
    !mesmoConteudo(antes, depois, 'preenchimentoDasVagas.ordemDeOcupacao')
  );
}
