# LotLine

LotLine is a phone-first recall drill for restaurant groups. A live caller supplies a missing prep-batch transfer, and the demo checkout enforces a scoped hold. The same display shows checkout enforcement, reported physical isolation and the evidence behind each action.

## Run locally

Use Node.js 24+.

```sh
npm ci
npm test
npm start
```

Open http://localhost:3000. Start a drill and try the bowl at Central and the soup at the same location. The affected bowl is blocked by the checkout server.

## Connect live voice

Copy `.env.example` to `.env` or use your hosting provider’s secret settings. Run one app instance with a persistent writable SQLite volume. Set `PUBLIC_URL` to the external HTTPS origin and configure a Twilio number’s incoming voice webhook to POST to `PUBLIC_URL/twilio/voice`. Add the account auth token for signature verification and set `TWILIO_FROM` to the Twilio number in E.164 format. Enable Conversation Relay in the account. Use OpenAI credentials to enable model-assisted destination interpretation when the exact branch name is absent.

For a container host, use the included Dockerfile. Point its health check at `/health`, mount a volume writable by the container's `node` user at `/app/data`, and enable WebSocket upgrades through the HTTPS proxy.

Outbound follow-ups are optional. Set `TWILIO_ACCOUNT_SID` and configure the Northside and Riverside destination variables with consenting demo participants' numbers. Both the inbound and outbound call use the same Conversation Relay endpoint. Each configured destination is rate limited. The dashboard shows an uncertain dial outcome when the provider call cannot be reconciled.

Start a drill, dial, enter the eight-digit incident code, name Northside or Riverside, and confirm the branch read-back. Try the bowl at that branch, then the soup. End the call and redial with the same code to resume the drill. Refer to the [Conversation Relay onboarding guide](https://www.twilio.com/docs/voice/conversationrelay/onboarding).

## Scope

This prototype uses one synthetic incident type, three kitchens and three menu items. Its SQLite holds enforce checkout in this demo only. Reported stock isolation is a caller attestation. There is no production POS connector or release operation. The local integration test drives signed Conversation Relay protocol messages through the live app server. A real PSTN call, a public deployment and timed benchmarks require a configured environment.

See [workflow.md](workflow.md) for the hackathon schedule, benchmark design and demo plan.
