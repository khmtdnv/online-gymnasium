#!/usr/bin/env bash
# Kafka ApiVersions v0 (non-flexible headers). Check the same local listener
# clients use, without a second JVM competing with the broker's cgroup.
set -euo pipefail
port=${1:-19092}
exec 3<>"/dev/tcp/127.0.0.1/$port"
# Frame length 10; API key 18; version 0; correlation 'OGV2'; empty client ID.
printf '\000\000\000\012\000\022\000\000OGV2\000\000' >&3
# Read the frame length, correlation, error code and API array length.
bytes=$(od -An -v -tu1 -N14 <&3)
read -r -a header <<< "$bytes"
(( ${#header[@]} == 14 ))
(( header[4] == 79 && header[5] == 71 && header[6] == 86 && header[7] == 50 ))
(( header[8] == 0 && header[9] == 0 ))
# A v0 entry is six bytes (API key, minimum version, maximum version).
(( header[0] == 0 && header[1] < 16 && header[10] == 0 ))
size=$(( (header[1] << 16) | (header[2] << 8) | header[3] ))
count=$(( (header[11] << 16) | (header[12] << 8) | header[13] ))
(( count > 0 && size == 10 + count * 6 ))
# Reject a truncated response even if its fixed header looks healthy.
body=$(od -An -v -t x1 -N "$((count * 6))" <&3)
body=${body//[[:space:]]/}
(( ${#body} == count * 12 ))
