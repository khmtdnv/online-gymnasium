# Kafka readiness in the isolated V2 preview

Kafka shares its 576 MiB cgroup with its Docker health check. The previous probe spawned a second JVM every 35 seconds; the preview hit the cgroup limit and Docker restarted Kafka. This does not establish which process caused the last allocation, so retain the broker heap and container cap and remove the avoidable JVM.

`kafka-ready.sh` checks a complete Kafka `ApiVersions` v0 response on the same local listener used by other preview services. The health check has a hard timeout and a read-only mount. It does not create topics or publish messages. Use a separate Kafka client for topic or application-level acceptance; Docker readiness alone does not establish that workers are processing events.

For an existing, seeded preview, sync the V2 manifest after updating the integration checkout. After verifying project scope and host reserve, recreate **only** `schedule-kafka` with `--no-deps --no-build --pull never` and wait for readiness. Keep its three named volumes and compare the other container IDs (including one-shot jobs) before and after the operation. Do not retry migrations, recreate the stack or change public routing as part of this recovery. Run the V2 runtime verifier, then confirm the live topic inventory, restart count and memory events again after several healthy probes.
