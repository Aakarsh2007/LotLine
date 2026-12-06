# LotLine 2.0 — Twilio Voice AI Hackathon workflow

**Track 1 · The Voice AI Agent**  
**Submission deadline · January 26, 2027 at 6:30 a.m. IST**

LotLine calls restaurant kitchens during an authorized ingredient recall. When a cook mentions an undocumented transfer, it confirms where the batch went, traces which dishes might contain it, blocks applicable orders in a demo checkout, and calls the receiving kitchen to verify what happened.

**The judge test.** A judge names a branch during a live Twilio call. They then try to buy the affected dish at that branch and see the server reject it while an unrelated order succeeds.

Public precedents cover automated recall calls, targeted holds, and voice-controlled menu removal. Our differentiation is the chain from an undocumented transfer discovered in conversation to a verified downstream checkout block. Our research found no public example combining that entire workflow. [US Foods recall process](https://www.usfoods.com/content/dam/usf/pdf/code-of-conduct/Recall-Process-Overview-V4.pdf) · [Trustwell](https://www.trustwell.com/products/foodlogiq/recall/) · [Burger King pilot](https://apnews.com/article/b7d5a4120dc669fe338a4da3eedb0016)

## 1. From an empty repo to a working entry

| Target | Build | Exit test |
| --- | --- | --- |
| Dec 7–10 | Register for Track 1. Create the app skeleton and run a real inbound Twilio call over Conversation Relay. | Call from a separate phone, interrupt the agent, and hear its reply. |
| Dec 11–20 | Create one central kitchen, two receiving branches, one recalled lot, one sauce batch, and a small checkout. Implement holds before adding model tools. | A server-side test blocks the correct branch and dish. The same dish at the unaffected branch and an unrelated dish at the affected branch are still orderable. |
| Dec 21–Jan 3 | Connect voice observations to the batch graph and hold policy. Stream updates to the incident view. Queue a follow-up call to an enrolled demo contact. | A caller chooses either listed branch without a preset target. The correct branch changes during the call and checkout confirms it. |
| Jan 4–12 | Handle dropped calls, unclear batch codes, duplicate callbacks and failed writes. Run benchmarks against frozen scenarios. | A retry cannot duplicate a hold or callback. Unclear evidence leaves the incident open. Report actual results and failures. |
| Jan 13–19 | Polish the call and dashboard. Run blind trials with people who did not build it. | Testers can dial, find the incident and verify the checkout result using the README alone. |
| Jan 20–23 | Record the demo, finish the public repository and submit on Devpost. | Verify the submission, dial-in and video from a signed-out browser and a separate phone. |
| Jan 24–25 | Use the buffer for fixes and repeat the judge walkthrough. | Hosted app, number and data reset work after a cold start. |

## 2. The end-to-end workflow

1. **Authorize the recall.** The incident owner selects a known lot from a synthetic inventory and approves the scope. The policy engine places initial holds for known affected branch–dish pairs.
2. **Call the kitchen.** The judge dials in as an enrolled demo kitchen lead. Conversation Relay handles speech and interruptions. The judge reveals that tubs from the sauce batch went to one of two possible branches.
3. **Confirm the missing transfer.** The agent asks a targeted question and reads back the batch and destination. A confirmed observation becomes a traceable fact linked to the call and incident. An unclear code creates a review task and preserves any existing holds.
4. **Recompute affected dishes.** Traverse supplier lot → prep batch → transfer → destination → active recipe or modifier. Record why each proposed hold applies. The agent can ask for missing facts, with writes routed through the policy engine.
5. **Enforce and verify.** Persist the hold with an idempotency key. The checkout server checks it when accepting an order, including an already open cart. Mark the hold verified after reading back enforcement state. Give the judge controls to submit both an affected and an unaffected order.
6. **Follow up.** Queue a call to the known receiving contact. Record reported stock counts and isolation status. Escalate unreadable labels, unreachable sites and conflicting reports. The incident view shows checkout enforcement and physical isolation as separate facts.
7. **Review and close.** A food-safety lead reviews outstanding locations and approves any releases. The audit timeline links the original observation, the graph change, the hold, the verification and the follow-up.

## 3. Implementation decisions

- **Voice.** Use Twilio Programmable Voice and Conversation Relay over a signed WebSocket. Store incident state server-side and associate sessions with `CallSid`. Stop obsolete speech on interruption. Use call status callbacks and resume from the last committed step on reconnect or redial. [Twilio WebSocket reference](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages)
- **State.** A relational database is sufficient. Store incidents, lots, prep batches, transfers, recipe dependencies, holds, and audit events. Use a durable queue or transactional outbox for follow-ups and integration retries.
- **Authority.** Verify caller identity separately from validating the Twilio request. Scope operations to the active incident and allowlisted locations. Treat spoken instructions as input. Expose specific model tools for reading records and proposing observations. Require human approval to release a hold.
- **Failure handling.** A write timeout remains pending until reconciled. Duplicate events reuse the same action key. Uncertainty keeps existing holds in place. The dashboard distinguishes proposed, pending, verified, failed and escalated actions.
- **Demo environment.** Use fictional data and a labeled demo checkout that enforces real server-side blocks. Give each judge session isolated state with a reset button. Outbound callbacks use enrolled test numbers only. Keep audio recording off by default and store the minimum evidence needed for the audit.

## 4. Benchmark before recording

Use 30 labeled synthetic incidents with expected affected branch–dish pairs. Include missing transfers, noisy audio, conflicting reports, disconnects, duplicate events and checkout failures. Compare to a manual call-and-spreadsheet drill using the same evidence and a blanket hold using the same menu.

| Measure | How to score it |
| --- | --- |
| Time to verified block | From incident authorization to confirmed enforcement. Report median, p95 and how many incidents never reached verification. |
| Affected dishes missed | Count ground-truth affected branch–dish pairs that remain orderable at a fixed deadline. |
| Unaffected dishes blocked | Count harmless branch–dish pairs blocked at the same deadline. |
| Call responsiveness | Measure p95 from the caller finishing a turn to the first audible agent reply on a sample of real calls. |
| Reliability | Count affected checkout attempts accepted after a reported verified hold, unauthorized releases, and duplicate follow-ups. |

**Release targets.** Zero accepted affected orders after verified holds, zero unauthorized releases, and p95 audible reply within two seconds on the measured live calls. Publish actual results with sample sizes, test conditions and failure cases.

## 5. Demo under three minutes

| Time | What judges see |
| --- | --- |
| 0:00–0:15 | Start inside a real Twilio call. The cook interrupts with the unexpected transfer. |
| 0:15–0:55 | Show the agent confirming the branch and the dashboard drawing the evidence path from lot to dish. |
| 0:55–1:25 | Submit the affected order and see the server reject it. Submit an unrelated order and see it succeed. |
| 1:25–1:55 | Show the follow-up call and an unreadable label. Checkout stays blocked and physical verification remains open. |
| 1:55–2:25 | Show the audit event and benchmark comparison. Explain which parts Twilio handles. |
| 2:25–2:45 | Show the judge number, brief test instructions and scenario reset. |

## 6. Submission checklist

- [ ] **Technical implementation.** Real phone call, working interruption, durable follow-up and enforcement verified through checkout.
- [ ] **Design.** Short prompts, clear confirmations and a dashboard that explains every hold in plain language.
- [ ] **Impact.** Show measured incident response and precision improvements. Identify the buyer as a restaurant group’s food-safety or operations lead.
- [ ] **Innovation.** Let the judge pick either receiving branch. The result follows the disclosed transfer.
- [ ] **Presentation.** Public YouTube demo under three minutes with the live call in the opening 15 seconds.
- [ ] Public GitHub, GitLab or Bitbucket repository with a visible open-source license, a setup guide, architecture, and reproducible benchmark instructions.
- [ ] Devpost description names the audience, the incident it handles, and where Twilio fits.
- [ ] Working judge dial-in or call trigger with testing instructions and any required credentials. Verify access from a separate phone and keep it available through judging.

[Official event](https://twilio.devpost.com/) · [Official rules and judging criteria](https://twilio.devpost.com/rules)
