#!/usr/bin/env bash
# Usage: bash scripts/request.sh <regno> [base-url]
curl -i -H "x-correlation-id: exam-${1:?registration number needed}" "${2:-http://localhost:3000}/api/health"
