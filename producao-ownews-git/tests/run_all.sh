#!/usr/bin/env bash
# Portão de deploy do portal: roda no build da Cloudflare (Workers Builds) ANTES do
# `wrangler deploy`. Se qualquer teste ou o production_guard falhar, o build para
# e nada é publicado. Também serve para rodar local: `bash tests/run_all.sh`.
# O guard roda em --pre-deploy (estático + lógica). Depois do deploy, rode o smoke contra
# produção: python3 tests/production_guard.py --smoke
set -u
cd "$(dirname "$0")/.."
falhas=0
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
