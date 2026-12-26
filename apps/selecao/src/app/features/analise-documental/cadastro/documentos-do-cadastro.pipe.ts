import { Pipe, type PipeTransform } from '@angular/core';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';

import { documentosDoCadastro, type DocumentoDoCadastro } from './documento-do-cadastro';

/**
 * Os documentos do cadastro em tela. Derivados no próprio template, deixam de existir junto com o
 * trecho que os mostra, e a página não os guarda depois de o cadastro sair.
 */
@Pipe({ name: 'selDocumentosDoCadastro' })
export class DocumentosDoCadastroPipe implements PipeTransform {
  transform(cadastro: CadastroAbertoDto): readonly DocumentoDoCadastro[] {
    return documentosDoCadastro(cadastro);
  }
}
