import { writeFileSync } from "node:fs";
import { shouldSend } from "../../mobile/src/tracking/distance.ts";
// Reproducible stationary synthetic trace: bounded GPS jitter, not a device recording.
const trace = Array.from({ length: 30 }, (_, i) => ({
  latitude: 28.6139 + ((i % 3) - 1) * 0.000005,
  longitude: 77.209 + (i % 2) * 0.000005,
}));
let last: (typeof trace)[number] | null = null;
let after = 0;
for (const point of trace)
  if (shouldSend(last, point)) {
    last = point;
    after++;
  }
const result = {
  method:
    "Execute production shouldSend on 30 synthetic stationary GPS samples at logical t=0,4,...116 seconds. Counts are function-accepted sends; no real-time delay, socket, device or battery claim.",
  environment: `${process.platform}, Node ${process.version}`,
  samples: trace.length,
  before: trace.length,
  after,
  reductionPercent: ((trace.length - after) / trace.length) * 100,
  trace,
};
writeFileSync("../docs/measurement.json", JSON.stringify(result, null, 2));
console.info(JSON.stringify(result, null, 2));
