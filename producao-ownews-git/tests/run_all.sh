#!/usr/bin/env bash
# Portão de deploy do portal: roda no build da Cloudflare (Workers Builds) ANTES do
# `wrangler deploy`. Se qualquer teste ou o production_guard falhar, o build para
# e nada é publicado. Também serve para rodar local: `bash tests/run_all.sh`.
# O guard roda em --pre-deploy (estático + lógica). Depois do deploy, rode o smoke contra
# produção: python3 tests/production_guard.py --smoke
set -u
cd "$(dirname "$0")/.."
falhas=0
# Do Convés: prepara os capítulos (lista de episódios + imagem de apresentação de cada um) ANTES dos testes.
# Publicar um capítulo = criar do-conves/episodios/<slug>.js; o resto acontece aqui, no build.
if node do-conves/publicacao/preparar.mjs >/tmp/ow_dc_prep.log 2>&1; then
  echo "ok   do-conves/publicacao/preparar.mjs ($(grep -c '^og ' /tmp/ow_dc_prep.log) imagens de capítulo)"
else
  echo "FAIL do-conves/publicacao/preparar.mjs"; tail -20 /tmp/ow_dc_prep.log; echo "deploy bloqueado"; exit 1
fi
for t in tests/*_test.js tests/*_test.mjs; do
  if node "$t" >/tmp/ow_teste.log 2>&1; then
    echo "ok   $t"
  else
    echo "FAIL $t"; tail -20 /tmp/ow_teste.log; falhas=$((falhas + 1))
  fi
done
if python3 tests/production_guard.py "${GUARD_MODO:---pre-deploy}" >/tmp/ow_guard.log 2>&1; then
  echo "ok   tests/production_guard.py $(grep -o 'TOTAL: [0-9/]*' /tmp/ow_guard.log)"
else
  echo "FAIL tests/production_guard.py"; tail -30 /tmp/ow_guard.log; falhas=$((falhas + 1))
fi
if [ "$falhas" -ne 0 ]; then echo "$falhas falha(s): deploy bloqueado"; exit 1; fi
echo "todos os testes e o guard passaram"
