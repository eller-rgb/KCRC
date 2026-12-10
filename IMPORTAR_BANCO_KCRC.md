# Importação do banco de questões no KCRC

## Arquivos

- `importar-banco.html`: tela administrativa de importação.
- `KCRC_importacao_questoes_194.json`: banco curado com 194 questões, na ordem sequencial do documento de questões.
- `wrangler.jsonc`: configuração do Worker Cloudflare `kcrc`, servindo os arquivos estáticos da raiz do repositório.

## Procedimento

1. Publique os arquivos no repositório `eller-rgb/KCRC`.
2. Aguarde o deploy do Worker Cloudflare `kcrc` ou execute `npx wrangler deploy` na pasta do projeto.
3. Abra `https://kcrc.kassiaeller.workers.dev/importar-banco.html`.
4. Entre com o mesmo e-mail e senha usados no KCRC.
5. Selecione `KCRC_importacao_questoes_194.json` e clique em **Validar arquivo**.
6. Confira a contagem e clique em **Importar questões**.
7. Ao terminar, volte ao KCRC e atualize a página do banco de questões.

## Segurança e comportamento

- A tela usa somente `SUPABASE_URL` e chave `publishable/anon` do `config.js`.
- A sessão autenticada define `user_id`; a operação respeita as políticas RLS da tabela `kcrc_questions`.
- A importação envia lotes de 25 registros.
- A ferramenta identifica duplicatas pela edição e número original extraídos de `source_name`.
- Questões existentes são ignoradas; não há exclusão nem atualização de questões existentes.
- A tela não contém nem solicita `service_role` ou `sb_secret_`.

## Limites atuais do esquema

A tabela atual `kcrc_questions` armazena disciplina, enunciado, alternativas, gabarito, explicação, origem, ano, tipo de origem e usuário. A edição e o número original ficam registrados no texto de `source_name`, pois o esquema atual não possui colunas próprias para esses dois campos.