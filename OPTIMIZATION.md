# Optimization

## Implemented choices

1. **Virtualized order list and stable rows:** `mobile/src/components/OrderList.tsx` uses FlatList, ID-based keyExtractor, a React.memo row and useCallback for item rendering/navigation. `useOrders.ts` retrieves 50 rows per page instead of the whole database. Duplicate IDs are removed when appending a new page. Admin orders also use FlatList.
2. **Movement threshold:** `mobile/src/tracking/distance.ts` computes Haversine distance and allows the first point, then only a change of at least eight metres from the last successfully sent point. `useTracking.ts` samples every four seconds, avoids overlapping GPS reads and updates lastPoint only if the socket accepted a send.
3. **Lifecycle cleanup:** the focused detail screen owns one socket and one timer. Leaving the route, logging out, losing network, backgrounding or delivery clears the timer and closes the socket. A generation counter discards results from permission/GPS promises that completed after cleanup. Foregrounding reopens an authenticated connection. `socket.ts` clears reconnect and handshake timers; retries cap at six with a 15-second maximum delay.
4. **Small data model:** indexes support customer/agent lists, queries bind IDs, and only the latest location is retained. The server caps rapid location writes at one per 2.5 seconds. There is no unused image pack, second navigator or background location service.

## Reproduced before/after result

Run `cd server` then `npm run measure`. The measurement imports the same production `shouldSend` function used by the agent hook. `docs/measurement.json` records environment, all 30 input coordinates and actual counters.

| Field                | Observed                                                 |
| -------------------- | -------------------------------------------------------- |
| Environment          | Windows, Node v22.17.0                                   |
| Input                | 30 synthetic stationary points with sub-metre GPS jitter |
| Logical sample times | t=0,4,...116 seconds (two-minute window)                 |
| Before               | 30 accepted sends when every sample is allowed           |
| After                | 1 accepted send with the eight-metre production filter   |
| Calculation          | `(30 - 1) / 30 * 100 = 96.6667%` fewer accepted sends    |

This is an executed deterministic code-level comparison, **not** a real two-minute recording, socket message count, battery result or measured device performance. The script runs without delays. Actual stationary-device GPS and WebSocket measurement remains pending because Android/ADB and local TCP are restricted. The trace is deliberately labelled synthetic rather than being presented as observed rider data.

For device follow-up: run a foreground agent for two minutes at a fixed point, record GPS samples and accepted sends with threshold disabled, replay exactly those samples with threshold enabled, and report raw counters/device/build. Do not infer battery savings from this small logical test.
