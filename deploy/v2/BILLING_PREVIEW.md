# Local settlement in the Online Gymnasium V2 preview

Billing stays disabled by default on a fresh V2 preview, with both external shop credentials empty. Do not opt public deployments into the simulator or copy preview payment records into production.

The local provider is opt-in (`BILLING_LOCAL_PREVIEW=true`) and uses the existing billing database and outbox: an already-invoiced quarter can be settled, reconciled, and fully refunded without a card entry, bank redirect, charge, or HTTP call to a provider. The result is a test record, not a financial transaction. The checkout receives `local_preview: true` from the Gateway and labels the operation as a simulation.

On the isolated VPS, enable only after building the Billing, Gateway, and frontend images, and passing `run-preview.py verify`. In the private V2 billing settings, the origin must be `http://127.0.0.1:41821`, external shop credentials must remain empty, and `DATABASE_URL` must name `postgres:5432/billing` with the matching V2 `billing` role credentials. Run `bootstrap.py check` before recreating the affected V2 services without dependencies or running migrations. Do not enable over a database containing external test-shop data. Keep tuition enforcement separate from this exercise.

Validation: `test_preview.py` checks the Compose boundary and credential pairing; `test_preview_settlement.py` covers mode selection, validated snapshots, retries and the payment/refund outbox on disposable PostgreSQL; `ui-billing.spec.ts` covers the label, absence of an external redirect, and regular test-shop behavior against mocked HTTP. For VPS acceptance still verify the complete linked-parent payment and administrator refund through the tunnel, the resulting audit events and the stability of Kafka and its consumers.
