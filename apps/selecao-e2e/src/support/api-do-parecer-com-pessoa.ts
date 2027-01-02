import { PERSONA } from '@uniplus/shared-e2e';
import { cadastroAberto, type CadastroAbertoSimulado } from '../fixtures/cadastro-da-banca';
import type { CadastroSimuladoNaLista } from '../fixtures/lista-da-banca';
import type { CadastroSimulado } from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer, type Resposta } from './api-do-parecer-dos-documentos';

/** Pessoas fictícias: a candidata é do portal de documentação; o CPF da mãe é de teste. */
export const CANDIDATA = {
  nome: PERSONA.nomeSocial,
  nomeCivil: PERSONA.nome,
  nomeSocial: PERSONA.nomeSocial,
  cpf: PERSONA.cpf,
};
export const MAE = { nome: PERSONA.mae, cpf: '11144477735' };

/** A banca de análise documental com o nome e o CPF das pessoas nas respostas. */
export class ServidorDoParecerComPessoa extends ServidorDoParecer {
  protected override lista(): Resposta {
    const resposta = super.lista();
    const cadastros = resposta.corpo as readonly CadastroSimuladoNaLista[];
    return { ...resposta, corpo: cadastros.map((item) => ({ ...item, nome: CANDIDATA.nome })) };
  }

  protected override leitura(cadastro: CadastroSimulado): Resposta {
    const resposta = super.leitura(cadastro);
    const aberto = resposta.corpo as CadastroAbertoSimulado;
    const itens = aberto.itens.map((item) =>
      item.pessoa ? { ...item, pessoa: { ...item.pessoa, ...MAE } } : item,
    );
    const { dadosDeclarados } = cadastroAberto();
    return { ...resposta, corpo: { ...aberto, ...CANDIDATA, itens, dadosDeclarados } };
  }
}
