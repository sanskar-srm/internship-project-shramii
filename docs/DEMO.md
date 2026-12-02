# Demo recording plan - record only after Android verification

Target length: 3-5 minutes. No video has been recorded and no link exists yet.

| Time      | Show                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------- |
| 0:00-0:30 | Android app running, customer signup/login; briefly identify Track D and tabs                                              |
| 0:30-1:15 | Create order, saved price/address, Stripe test checkout and paid result                                                    |
| 1:15-1:45 | Admin login, choose the seeded agent explicitly, assign paid order                                                         |
| 1:45-2:45 | Agent opens assigned order, grants permission, starts foreground sharing; customer marker updates on second session        |
| 2:45-3:15 | Background/foreground the agent; show pause/resume and connection status                                                   |
| 3:15-3:45 | Agent marks delivered; customer status updates and sharing stops                                                           |
| 3:45-4:30 | Show a cancelled checkout or denied permission and the retry action; mention test results and honest remaining limitations |

Before recording: complete mobile tests/typechecks, install/build, supply test keys, test Maps, use two sessions, and verify that the device actually emits GPS. If any step fails, show the failure and disclose it. Never replace Stripe success with a database edit or label simulated GPS as a device trace.
