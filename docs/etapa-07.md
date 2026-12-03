# Etapa 07 — Persistência e CRUD com banco de dados

Na Etapa 06 a API guardava as campanhas em um arquivo JSON. Nesta etapa os dados passam a ser gravados em um **banco de dados relacional SQLite**, com três tabelas relacionadas: **anunciantes**, **estabelecimentos** e **campanhas**. A API oferece CRUD completo de anunciantes e de campanhas, e consulta de estabelecimentos. Os dados continuam gravados quando a aplicação é reiniciada.

## 1. Banco escolhido e justificativa

Foi escolhido o **SQLite**, um banco **relacional**, usado pelo módulo `node:sqlite`, que já vem embutido no Node.js (22.13 ou superior).

- **Os dados do IndoorView são relacionais.** Uma campanha pertence a um anunciante e é exibida em um estabelecimento. Um banco relacional garante esses vínculos com chaves estrangeiras: não é possível gravar uma campanha de um anunciante que não existe, nem excluir um anunciante que ainda tem campanhas. Em um banco NoSQL de documentos essas regras teriam de ser feitas só no código.
- **Regras também no banco.** `NOT NULL`, `UNIQUE`, `CHECK` e `FOREIGN KEY` são uma segunda proteção, além da validação da API. Mesmo que um erro no código deixe passar um dado inválido, o banco recusa a gravação.
- **Sem servidor e sem instalação extra.** O banco é um único arquivo (`api/dados/indoorview.db`). Não é preciso instalar nem configurar um servidor como PostgreSQL ou MySQL: basta `npm install` e `npm start`. Isso facilita a correção e a execução em qualquer computador.
- **Sem dependências novas.** O driver faz parte do Node.js, então o projeto continua dependendo apenas do Express.
- **Já estava previsto.** A proposta da Etapa 01 (`docs/proposta.md`, item 11) já indicava o SQLite.
- **Transações.** Operações com várias instruções (criação do esquema e carga inicial) são executadas em uma transação: ou tudo é gravado, ou nada.

Limitação conhecida: o SQLite é adequado para um único servidor com volume moderado de acessos. Se o sistema crescer para vários servidores simultâneos, a troca para PostgreSQL afetaria somente a pasta `src/banco/` e os repositórios (ver seção 7).

## 2. Como criar o banco e executar

Requer **Node.js 22.13 ou superior** (testado com Node.js 26).

```bash
cd api
npm install
npm run banco:criar   # cria dados/indoorview.db com as tabelas e os dados iniciais
npm start             # API em http://localhost:3000
```

- O passo `banco:criar` é opcional: na primeira vez que a API inicia, ela cria o banco automaticamente se o arquivo não existir.
- `npm run banco:resetar` apaga o banco e o cria de novo com os dados iniciais (os cadastros feitos são perdidos).
- Para usar outro arquivo, defina a variável `BANCO_ARQUIVO` (exemplo no PowerShell: `$env:BANCO_ARQUIVO="C:\temp\teste.db"; npm start`).
- O arquivo do banco não vai para o Git (`.gitignore`): cada computador tem o seu.

**Criação manual (alternativa).** O esquema completo está em [`api/src/banco/esquema.sql`](../api/src/banco/esquema.sql). Com o programa `sqlite3` instalado, o banco pode ser criado sem a API:

```bash
cd api
sqlite3 dados/indoorview.db < src/banco/esquema.sql
```

Nesse caso as tabelas ficam vazias, sem os dados iniciais. Ao usar o banco fora da API, execute `PRAGMA foreign_keys = ON;` em cada conexão, pois o SQLite deixa as chaves estrangeiras desligadas por padrão. A API faz isso sozinha ao abrir o banco.

**Como a API prepara o banco** (`api/src/banco/conexao.js`):

1. Abre ou cria o arquivo e ativa `foreign_keys`, `busy_timeout` (espera até 5 s se o arquivo estiver ocupado) e `journal_mode = WAL` (protege o arquivo contra queda no meio de uma gravação).
2. Lê `PRAGMA user_version`. Se for 0 (banco novo), executa `esquema.sql` e insere os dados de `api/dados/dados-iniciais.json` em uma única transação. O esquema termina gravando a versão 1.
3. Nas inicializações seguintes, a versão já é 1: nada é recriado nem inserido de novo.

## 3. Modelo do banco

```mermaid
erDiagram
    ANUNCIANTES ||--o{ CAMPANHAS : "contrata"
    ESTABELECIMENTOS ||--o{ CAMPANHAS : "exibe"

    ANUNCIANTES {
        INTEGER id PK
        TEXT nome "UNIQUE, 3 a 80"
        TEXT telefone
        TEXT email
        TEXT criado_em
        TEXT atualizado_em
    }
    ESTABELECIMENTOS {
        INTEGER id PK
        TEXT nome "UNIQUE"
        TEXT endereco
    }
    CAMPANHAS {
        INTEGER id PK
        TEXT nome "3 a 80"
        INTEGER anunciante_id FK
        TEXT descricao "até 500"
        TEXT inicio "AAAA-MM-DD"
        TEXT fim "AAAA-MM-DD, >= inicio"
        INTEGER estabelecimento_id FK
        TEXT criado_em
        TEXT atualizado_em
    }
```

### Tabela `anunciantes`

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | INTEGER | Chave primária, gerada pelo banco (`AUTOINCREMENT`) |
| `nome` | TEXT | Obrigatório, 3 a 80 caracteres, `UNIQUE COLLATE NOCASE` (não repete, sem diferenciar maiúsculas) |
| `telefone` | TEXT | Opcional (vazio por padrão) |
| `email` | TEXT | Opcional (vazio por padrão) |
| `criado_em`, `atualizado_em` | TEXT | Data e hora ISO 8601, preenchidas pela API |

### Tabela `estabelecimentos`

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | INTEGER | Chave primária |
| `nome` | TEXT | Obrigatório, 3 a 80 caracteres, `UNIQUE COLLATE NOCASE` |
| `endereco` | TEXT | Opcional |

### Tabela `campanhas`

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | INTEGER | Chave primária, gerada pelo banco |
| `nome` | TEXT | Obrigatório, 3 a 80 caracteres |
| `anunciante_id` | INTEGER | Obrigatório, chave estrangeira para `anunciantes(id)`, `ON DELETE RESTRICT` |
| `descricao` | TEXT | Até 500 caracteres |
| `inicio`, `fim` | TEXT | Datas reais `AAAA-MM-DD` (`CHECK (inicio IS date(inicio))`); `CHECK (fim >= inicio)` |
| `estabelecimento_id` | INTEGER | Obrigatório, chave estrangeira para `estabelecimentos(id)`, `ON DELETE RESTRICT` |
| `criado_em`, `atualizado_em` | TEXT | Data e hora ISO 8601 |

Índices: `idx_campanhas_anunciante` e `idx_campanhas_estabelecimento`, que aceleram as consultas de campanhas por anunciante e por estabelecimento.

O **status** da campanha (futura, ativa ou encerrada) **não é gravado**: ele depende da data de hoje e é calculado pela API a cada consulta, com a mesma regra do front-end. Gravar o status faria o banco ficar desatualizado a cada meia-noite.

## 4. Entidades

| Entidade | O que representa | Operações na API |
| --- | --- | --- |
| **Anunciante** | Empresa ou pessoa que contrata a divulgação. | CRUD completo e listagem das suas campanhas |
| **Estabelecimento** | Local onde as telas estão instaladas (academia, mercado, shopping). | Consulta (lista e individual). Os três estabelecimentos das etapas anteriores são cadastrados nos dados iniciais. |
| **Campanha** | Anúncio exibido em um estabelecimento durante um período. | CRUD completo, com filtros |

Os dados iniciais (`api/dados/dados-iniciais.json`) recriam as três campanhas de exemplo das etapas anteriores, agora ligadas a anunciantes e estabelecimentos cadastrados.

## 5. Relacionamentos

| Relacionamento | Cardinalidade | Como é garantido |
| --- | --- | --- |
| Anunciante → Campanhas | 1 : N. Um anunciante tem zero ou mais campanhas; cada campanha tem exatamente um anunciante. | `campanhas.anunciante_id` `NOT NULL REFERENCES anunciantes(id) ON DELETE RESTRICT` |
| Estabelecimento → Campanhas | 1 : N. Um estabelecimento exibe zero ou mais campanhas; cada campanha é exibida em um estabelecimento. | `campanhas.estabelecimento_id` `NOT NULL REFERENCES estabelecimentos(id) ON DELETE RESTRICT` |

Consequências na API:

- Criar ou alterar uma campanha com `anuncianteId` ou `estabelecimentoId` inexistente → **422**, com o campo indicado.
- Excluir um anunciante que ainda tem campanhas → **409 VINCULO**. É preciso excluir ou transferir as campanhas antes. Foi escolhido `RESTRICT`, e não `CASCADE`, para que excluir um anunciante nunca apague campanhas sem aviso.
- As respostas de campanha trazem `anuncianteNome` e `estabelecimentoNome`, obtidos com `JOIN` entre as três tabelas.
- `GET /api/anunciantes/:id/campanhas` lista as campanhas de um anunciante. Anunciantes e estabelecimentos informam `totalCampanhas`.

A proposta também prevê o cadastro de **telas** e a associação muitos-para-muitos entre campanhas e telas. Isso fica para uma etapa futura: o modelo atual já separa o estabelecimento em tabela própria, e as telas entrariam como uma tabela `telas` ligada a `estabelecimentos`, mais uma tabela de associação `campanha_telas`.

## 6. Organização do código

```text
api/
├── dados/
│   ├── dados-iniciais.json   # carga inicial do banco
│   └── indoorview.db         # banco SQLite (criado ao executar, fora do Git)
├── scripts/criar-banco.js    # npm run banco:criar / banco:resetar
├── src/
│   ├── app.js                # Express: rotas e tratamento centralizado de erros
│   ├── server.js             # abre o banco, cria os repositórios e inicia o servidor
│   ├── erros.js              # ErroApi (HTTP) e ErroPersistencia (banco)
│   ├── banco/
│   │   ├── esquema.sql       # tabelas, restrições e índices
│   │   ├── conexao.js        # abre o banco, cria o esquema e insere os dados iniciais
│   │   └── erros-banco.js    # traduz erros do SQLite e controla transações
│   ├── repositorio/          # único lugar com SQL (um arquivo por tabela)
│   ├── dominio/              # regras de negócio e validação (sem HTTP e sem SQL)
│   ├── controllers/          # lê a requisição, valida e chama os repositórios
│   └── routes/               # liga URLs e métodos HTTP aos controladores
└── test/api.test.js          # testes automatizados
```

### Como o acoplamento entre API e banco é evitado

- **Somente `src/banco/` e `src/repositorio/` conhecem o SQLite.** Rotas, controladores e `app.js` não importam `node:sqlite` nem escrevem SQL.
- **Os controladores recebem os repositórios prontos** (`criarApp(repositorios)`), que oferecem métodos como `listar`, `buscar`, `criar`, `atualizar` e `excluir`. Quem decide qual banco usar é o `server.js`. Os testes usam a mesma API com um banco em memória (`:memory:`).
- **Os métodos dos repositórios são assíncronos**, mesmo com o driver síncrono do SQLite. Assim, um banco acessado pela rede (por exemplo, PostgreSQL) poderia substituir os repositórios sem mudar os controladores.
- **Os nomes do banco ficam no banco.** As colunas usam `snake_case` (`anunciante_id`); a API expõe `camelCase` (`anuncianteId`). A conversão é feita no `SELECT ... AS` dos repositórios.
- **Os erros do banco não têm HTTP.** O repositório lança `ErroPersistencia` com um tipo (`conflito`, `vinculo`, `referencia`...), e só o `app.js` decide o código HTTP de cada tipo.
- **SQL parametrizado.** Todas as consultas usam *prepared statements* com parâmetros (`$id`, `$nome`), o que impede injeção de SQL.

## 7. Validações

A validação acontece em duas camadas.

**Na API** (`src/dominio/`), antes de acessar o banco, com mensagens por campo (422):

| Recurso | Regras |
| --- | --- |
| Anunciante | `nome` obrigatório, 3 a 80 caracteres; `telefone` opcional, com DDD (10 a 13 dígitos; aceita espaços, parênteses, `+` e `-`); `email` opcional, formato válido, até 120 caracteres |
| Campanha | `nome` obrigatório, 3 a 80; `anuncianteId` e `estabelecimentoId` obrigatórios, inteiros positivos e existentes no banco; `descricao` até 500; `inicio` e `fim` datas reais `AAAA-MM-DD`; término não anterior ao início |
| Todos | Corpo deve ser objeto JSON; campos desconhecidos são recusados; textos devem ser texto; `id` não pode ser enviado na criação e, na alteração, deve ser igual ao da URL; campos calculados (`status`, `totalCampanhas`, nomes relacionados, datas de criação) são ignorados |
| URL e filtros | `:id` deve ser inteiro positivo (400 `ID_INVALIDO`); `status`, `busca`, `anuncianteId` e `estabelecimentoId` são conferidos (400 `PARAMETRO_INVALIDO`) |

Os campos antigos da Etapa 06 (`anunciante` como texto e `estabelecimento` como chave) geram 422 com a orientação de usar `anuncianteId` e `estabelecimentoId`.

**No banco** (`esquema.sql`), como segunda proteção: `NOT NULL`, tamanhos com `CHECK`, datas válidas, `fim >= inicio`, nomes únicos e chaves estrangeiras. Um dos testes grava diretamente pelo repositório, sem a validação da API, e confirma que o banco recusa período invertido e anunciante inexistente.

## 8. Tratamento de erros de persistência

`src/banco/erros-banco.js` converte o código de erro do SQLite em um `ErroPersistencia`. O `app.js` responde no mesmo formato JSON das outras falhas:

| Situação no banco | Tipo | Resposta HTTP |
| --- | --- | --- |
| Nome de anunciante repetido (`UNIQUE`) | `conflito` | 409 `CONFLITO` |
| Excluir anunciante com campanhas (`FOREIGN KEY` + `RESTRICT`) | `vinculo` | 409 `VINCULO` |
| Campanha apontando para registro inexistente (`FOREIGN KEY`) | `referencia` | 422 `REFERENCIA_INVALIDA` |
| Outra regra do banco violada (`CHECK`, `NOT NULL`) | `restricao` | 422 `RESTRICAO_BANCO` |
| Banco ocupado por outro processo (`SQLITE_BUSY`/`LOCKED`, depois de 5 s) | `ocupado` | 503 `BANCO_OCUPADO` |
| Arquivo danificado ou que não é SQLite | `corrompido` | 500 `BANCO_CORROMPIDO` |
| Disco cheio, sem permissão de escrita, conexão fechada ou outra falha | `falha` | 500 `ERRO_BANCO` |

Outros cuidados:

- **Na inicialização**, se o banco não puder ser aberto (arquivo danificado, versão de esquema desconhecida, pasta sem permissão), a API mostra o motivo, sugere `npm run banco:resetar` e não inicia. O arquivo danificado **não é sobrescrito** (há teste para isso).
- **Transações:** a criação do esquema e a carga inicial são feitas em `BEGIN IMMEDIATE ... COMMIT`; em caso de erro é feito `ROLLBACK`, e o banco não fica pela metade.
- **Encerramento:** ao receber Ctrl+C, o servidor termina as requisições em andamento e fecha o banco.
- Os detalhes técnicos de erros 500 são registrados no console do servidor, e o cliente recebe uma mensagem sem informações internas.

Exemplo de erro de vínculo:

```json
{
  "erro": {
    "codigo": "VINCULO",
    "mensagem": "O anunciante possui campanhas vinculadas. Exclua ou altere essas campanhas antes de excluí-lo.",
    "detalhes": []
  }
}
```

## 9. Endpoints

Base: `http://localhost:3000`

| Método | Rota | Operação | Sucesso |
| --- | --- | --- | --- |
| GET | `/api/anunciantes` | Lista (filtro `?busca=` por nome ou e-mail) | 200 |
| GET | `/api/anunciantes/:id` | Consulta individual | 200 |
| GET | `/api/anunciantes/:id/campanhas` | Campanhas do anunciante | 200 |
| POST | `/api/anunciantes` | Criação | 201 + `Location` |
| PUT | `/api/anunciantes/:id` | Alteração completa | 200 |
| PATCH | `/api/anunciantes/:id` | Alteração parcial | 200 |
| DELETE | `/api/anunciantes/:id` | Exclusão (409 se tiver campanhas) | 204 |
| GET | `/api/estabelecimentos` | Lista | 200 |
| GET | `/api/estabelecimentos/:id` | Consulta individual | 200 |
| GET | `/api/campanhas` | Lista (filtros `?status=`, `?busca=`, `?anuncianteId=`, `?estabelecimentoId=`) | 200 |
| GET | `/api/campanhas/:id` | Consulta individual | 200 |
| POST | `/api/campanhas` | Criação | 201 + `Location` |
| PUT | `/api/campanhas/:id` | Alteração completa | 200 |
| PATCH | `/api/campanhas/:id` | Alteração parcial | 200 |
| DELETE | `/api/campanhas/:id` | Exclusão | 204 |

Os códigos de erro da Etapa 06 continuam valendo (400, 404, 405, 413, 415, 422 e 500), com os acréscimos da seção 8 (409 e 503).

## 10. Exemplos de operações CRUD

Os exemplos abaixo foram executados na API real em 03/12/2026. Para cada operação aparece a requisição HTTP, a resposta e o SQL que o repositório executa.

### Create — criar anunciante

```http
POST /api/anunciantes
Content-Type: application/json

{ "nome": "Sorveteria Gelato", "telefone": "(62) 98888-7777", "email": "contato@gelato.example" }
```

Resposta `201 Created`, `Location: /api/anunciantes/4`:

```json
{
  "id": 4,
  "nome": "Sorveteria Gelato",
  "telefone": "(62) 98888-7777",
  "email": "contato@gelato.example",
  "totalCampanhas": 0,
  "criadoEm": "2026-12-03T12:03:59.127Z",
  "atualizadoEm": "2026-12-03T12:03:59.127Z"
}
```

```sql
INSERT INTO anunciantes (nome, telefone, email, criado_em, atualizado_em)
VALUES ($nome, $telefone, $email, $agora, $agora);
```

### Create — criar campanha ligada ao anunciante

```http
POST /api/campanhas
Content-Type: application/json

{
  "nome": "Campanha Verão",
  "anuncianteId": 4,
  "descricao": "Promoção de sorvetes.",
  "inicio": "2026-12-01",
  "fim": "2027-01-31",
  "estabelecimentoId": 3
}
```

Resposta `201 Created`, `Location: /api/campanhas/4`:

```json
{
  "id": 4,
  "nome": "Campanha Verão",
  "anuncianteId": 4,
  "anuncianteNome": "Sorveteria Gelato",
  "descricao": "Promoção de sorvetes.",
  "inicio": "2026-12-01",
  "fim": "2027-01-31",
  "estabelecimentoId": 3,
  "estabelecimentoNome": "Shopping Centro",
  "criadoEm": "2026-12-03T12:03:59.224Z",
  "atualizadoEm": "2026-12-03T12:03:59.224Z",
  "status": "ativa"
}
```

### Read — consultar com os relacionamentos

`GET /api/campanhas/4` retorna o mesmo objeto acima. O repositório junta as três tabelas:

```sql
SELECT c.id, c.nome, c.anunciante_id AS anuncianteId, a.nome AS anuncianteNome,
       c.descricao, c.inicio, c.fim,
       c.estabelecimento_id AS estabelecimentoId, e.nome AS estabelecimentoNome,
       c.criado_em AS criadoEm, c.atualizado_em AS atualizadoEm
  FROM campanhas c
  JOIN anunciantes a      ON a.id = c.anunciante_id
  JOIN estabelecimentos e ON e.id = c.estabelecimento_id
 WHERE c.id = $id;
```

Outras consultas:

- `GET /api/anunciantes/4/campanhas`: campanhas do anunciante 4.
- `GET /api/campanhas?estabelecimentoId=3`: campanhas do Shopping Centro.
- `GET /api/campanhas?status=ativa&busca=verao`: campanhas ativas com "verao" no nome ou no anunciante (sem diferenciar acentos).
- `GET /api/estabelecimentos`:

```json
[
  { "id": 1, "nome": "Academia Power Fit", "endereco": "Rua das Palmeiras, 120 - Centro", "totalCampanhas": 1 },
  { "id": 2, "nome": "Mercado Central", "endereco": "Avenida Brasil, 455 - Setor Norte", "totalCampanhas": 1 },
  { "id": 3, "nome": "Shopping Centro", "endereco": "Praça da Matriz, 10 - Centro", "totalCampanhas": 2 }
]
```

### Update — alterar

`PATCH` altera somente os campos enviados:

```http
PATCH /api/campanhas/4
Content-Type: application/json

{ "fim": "2027-02-28" }
```

Resposta `200 OK`, com `"fim": "2027-02-28"` e `atualizadoEm` novo; os demais campos não mudam.

`PUT` substitui todos os campos editáveis:

```http
PUT /api/anunciantes/4
Content-Type: application/json

{ "nome": "Sorveteria Gelato", "telefone": "(62) 98888-7777", "email": "sac@gelato.example" }
```

```sql
UPDATE campanhas
   SET nome = $nome, anunciante_id = $anuncianteId, descricao = $descricao, inicio = $inicio,
       fim = $fim, estabelecimento_id = $estabelecimentoId, atualizado_em = $agora
 WHERE id = $id;
```

### Delete — excluir

Tentar excluir o anunciante 4 enquanto ele tem a campanha 4:

```http
DELETE /api/anunciantes/4
```

Resposta `409 Conflict`, com `"codigo": "VINCULO"` (exemplo na seção 8). Excluindo primeiro a campanha e depois o anunciante:

```http
DELETE /api/campanhas/4      → 204 No Content
DELETE /api/anunciantes/4    → 204 No Content
```

```sql
DELETE FROM campanhas WHERE id = $id;
DELETE FROM anunciantes WHERE id = $id;
```

### Exemplos de erro

Nome repetido (o banco não diferencia maiúsculas):

```http
POST /api/anunciantes
{ "nome": "sorveteria gelato" }
```

```json
{ "erro": { "codigo": "CONFLITO", "mensagem": "Já existe um anunciante com esse nome.", "detalhes": [] } }
```

Campanha com campos inválidos e anunciante inexistente:

```http
POST /api/campanhas
{ "nome": "X", "anuncianteId": 99, "inicio": "2026-12-10", "fim": "2026-12-01", "estabelecimentoId": 3 }
```

```json
{
  "erro": {
    "codigo": "VALIDACAO",
    "mensagem": "Existem campos inválidos.",
    "detalhes": [
      { "campo": "nome", "mensagem": "O nome deve ter entre 3 e 80 caracteres." },
      { "campo": "fim", "mensagem": "O término não pode ser anterior ao início." },
      { "campo": "anuncianteId", "mensagem": "Não existe anunciante com id 99." }
    ]
  }
}
```

### Com curl

```bash
curl http://localhost:3000/api/campanhas
curl -X POST http://localhost:3000/api/anunciantes -H "Content-Type: application/json" -d "{\"nome\":\"Padaria Pão Quente\"}"
curl -X PATCH http://localhost:3000/api/anunciantes/4 -H "Content-Type: application/json" -d "{\"telefone\":\"(62) 3333-4444\"}"
curl -X DELETE http://localhost:3000/api/anunciantes/4
```

## 11. Demonstrar que os dados persistem

1. `npm run banco:resetar` e `npm start`.
2. Crie um anunciante e uma campanha (Postman, pastas 2 e 3).
3. Pare a API com Ctrl+C e inicie de novo com `npm start`.
4. `GET /api/anunciantes/4/campanhas`: o anunciante e a campanha continuam lá.

Essa verificação foi feita manualmente na API real e também está no teste automatizado "os dados continuam gravados depois de reiniciar a aplicação", que grava em um arquivo, fecha o banco, abre de novo e confere os dados. O teste também confirma que os dados iniciais não são inseridos uma segunda vez.

## 12. Coleção do Postman

`api/postman/IndoorView-API.postman_collection.json` (versão Etapa 07). Também pode ser importada no Insomnia. Com a API iniciada, execute as pastas em ordem ou use o Collection Runner:

1. Estabelecimentos (consulta)
2. Anunciantes (CRUD); guarda o id criado em `anuncianteId`
3. Campanhas (CRUD com relacionamento); guarda o id em `campanhaId`
4. Regras do banco e exclusões (409 de vínculo, 409 de nome repetido, 422 de referência, exclusões 204, consulta 404)
5. Erros de requisição (422, 400, 405)

Cada requisição tem testes de status. As 27 requisições foram executadas em ordem contra a API real, todas com o status esperado.

## 13. Testes automatizados

```bash
cd api
npm test
```

Os testes (`api/test/api.test.js`, com `node:test`) usam um banco em memória novo em cada caso e não alteram `dados/indoorview.db`. Resultado em 03/12/2026, Node.js 26.14: **14 testes, 14 aprovados**. Cobrem:

- dados iniciais e nomes relacionados nas respostas;
- CRUD completo de anunciantes e de campanhas;
- validações de campo, de referência e de campos antigos;
- nome duplicado (409), exclusão bloqueada pelo vínculo (409) e campanhas do anunciante;
- filtros por status, busca, anunciante e estabelecimento;
- erros de requisição (JSON inválido, corpo ausente, tipo, tamanho, id inválido, 405, 404);
- persistência após fechar e reabrir o banco;
- restrições do próprio banco (`CHECK` e chave estrangeira);
- arquivo danificado, que não é sobrescrito;
- banco indisponível durante a requisição (500 no formato padrão).

## 14. Matriz de atendimento

| Requisito do enunciado | Como foi atendido | Onde verificar |
| --- | --- | --- |
| Utilizar um banco de dados | SQLite (`node:sqlite`), arquivo `dados/indoorview.db` | `src/banco/conexao.js`, `src/banco/esquema.sql` |
| Pelo menos duas entidades relacionadas | Anunciantes, estabelecimentos e campanhas; duas relações 1:N com chave estrangeira | Seções 3 a 5; `esquema.sql` |
| Criação, consulta, atualização e exclusão | POST, GET, PUT/PATCH e DELETE para anunciantes e campanhas | Seções 9 e 10; `src/repositorio/` |
| Persistir entre reinicializações | Dados gravados em arquivo; esquema e carga inicial só na primeira execução | Seção 11; teste de persistência |
| Implementar validações | Validação por campo na API e restrições no banco | Seção 7; `src/dominio/`, `esquema.sql` |
| Tratar erros de persistência | Tradução dos erros do SQLite para 409/422/503/500; falha ao abrir; transação com rollback | Seção 8; `src/banco/erros-banco.js`, `src/app.js` |
| Evitar acoplamento entre API e banco | SQL somente em `banco/` e `repositorio/`; controladores recebem repositórios; erros sem HTTP | Seção 6 |
| Explicar a escolha do banco | Banco relacional pelas relações e restrições; sem servidor; já previsto na proposta | Seção 1 |
| Modelo do banco | Diagrama ER e tabelas de colunas | Seção 3 |
| Descrição das entidades | Tabela de entidades | Seção 4 |
| Descrição dos relacionamentos | Cardinalidade e regras de exclusão | Seção 5 |
| Instruções para criação do banco | `npm run banco:criar`, criação automática ou `sqlite3` com o esquema | Seção 2 |
| Exemplos de operações CRUD | HTTP, respostas reais e SQL equivalente | Seção 10; coleção do Postman |

## 15. Mudanças em relação à Etapa 06 e limitações

- **Persistência:** o arquivo `dados/campanhas.json` não é mais usado. Os exemplos que estavam em `campanhas-iniciais.json` passaram para `dados-iniciais.json`.
- **Contrato da campanha:** `anunciante` (texto) virou `anuncianteId` e `estabelecimento` (chave como `"shopping"`) virou `estabelecimentoId`. As respostas trazem também `anuncianteNome` e `estabelecimentoNome`.
- **Ids:** passaram de texto (UUID) para números inteiros gerados pelo banco. Um id que não é número na URL retorna 400.
- A versão da Etapa 06 continua preservada na tag `etapa-06`.
- **Front-end:** a interface (`src/`) ainda usa o serviço simulado da Etapa 05, que grava no navegador. A ligação da interface com esta API fica para a próxima etapa.
- Estabelecimentos só podem ser consultados pela API; o cadastro de estabelecimentos e de telas fica para uma etapa futura (seção 5).
- Não há autenticação: qualquer cliente com acesso à porta pode alterar os dados.
