# Importação do banco de questões no KCRC

O repositório contém KCRC_importacao_questoes_194.json, com 194 questões das edições 2025/1, 2025/2, 2026/1 e 2026/2. O arquivo inclui enunciados, alternativas, gabaritos e os quatro campos de resolução comentada.

## Como importar no Supabase

1. Abra o KCRC: https://kcrc.kassiaeller.workers.dev
2. Entre com seu e-mail e senha.
3. Abra **Gerenciar questões**.
4. Na seção **Importar banco organizado em Word**, clique em **Importar 194 questões**.
5. Aguarde a mensagem de conclusão e confira a lista de questões.

A rotina do app.js lê o JSON publicado no mesmo repositório, valida os 194 registros, reconhece duplicatas pela edição e pelo número original e envia apenas as questões ainda ausentes, em lotes de 30. O user_id é preenchido com a conta autenticada; as políticas RLS do Supabase continuam aplicadas.

## Cloudflare Worker

O wrangler.jsonc define o Worker kcrc, a data de compatibilidade e a pasta raiz como diretório de assets. Para publicar manualmente, execute npx wrangler deploy na pasta local do projeto.

## Limites do esquema atual

A tabela kcrc_questions armazena disciplina, enunciado, alternativas, gabarito, explicação, origem, ano, tipo de origem e usuário. Edição e número original são preservados no campo source_name, pois o esquema atual não possui colunas próprias para esses dados.
