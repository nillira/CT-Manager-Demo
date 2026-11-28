#!/bin/sh
cd "$(dirname "$0")"
echo "CT Manager - demonstracao em http://localhost:3000"
exec node --disable-warning=ExperimentalWarning iniciar-demo.js
