import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import WebSocket from 'ws';

const origin = 'https://lotline.example';
const token = 'local-test-token';
const signature = url => createHmac('sha1', token).update(url).digest('base64');

test('confirmed voice transfer blocks only affected orders at the receiving branch', { timeout: 10_000 }, async t => {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: '0', DATABASE_PATH: ':memory:', PUBLIC_URL: origin,
      TWILIO_AUTH_TOKEN: token, OPENAI_API_KEY: '', TWILIO_NORTHSIDE_TO: '', TWILIO_RIVERSIDE_TO: '' },
  });
  t.after(() => child.kill());
  const [ready] = await once(child.stdout, 'data');
  const port = ready.toString().match(/listening on (\d+)/)[1];
  const base = `http://127.0.0.1:${port}`;
  const request = (path, options) => fetch(base + path, options);
  assert.equal((await request('/')).status, 200);
  assert.equal((await request('/twilio/voice', { method: 'POST' })).status, 403);
  const webhook = await request('/twilio/voice', {
    method: 'POST', headers: { 'x-twilio-signature': signature(origin + '/twilio/voice') },
  });
  assert.match(await webhook.text(), /ConversationRelay/);

  const { code } = await (await request('/api/incidents', { method: 'POST' })).json();
  const order = (branch, dish) => request(`/api/incidents/${code}/order`, {
    method: 'POST', body: JSON.stringify({ branch, dish }),
  });
  const bowl = 'Green Sauce Bowl';
  assert.equal((await order('Central', bowl)).status, 409);
  assert.equal((await order('Riverside', bowl)).status, 201);

  const ws = new WebSocket(`ws://127.0.0.1:${port}/relay`, {
    headers: { 'x-twilio-signature': signature('wss://lotline.example/relay') },
  });
  t.after(() => ws.terminate());
  await once(ws, 'open');
  const send = data => ws.send(JSON.stringify(data));
  async function hear(action) {
    const reply = once(ws, 'message');
    action();
    return JSON.parse((await reply)[0]).token;
  }
  const speak = voicePrompt => hear(() => send({ type: 'prompt', last: true, voicePrompt }));
  send({ type: 'setup', callSid: 'CA-test', customParameters: {} });
  assert.match(await hear(() => [...code].forEach(digit => send({ type: 'dtmf', digit }))), /Which branch/);
  assert.match(await speak('Maybe Riverside'), /could not confirm/);
  assert.equal((await order('Riverside', bowl)).status, 201);
  assert.match(await speak('Two tubs went to Riverside'), /Is that correct/);
  assert.equal((await order('Riverside', bowl)).status, 201);
  assert.match(await speak('Yes'), /blocking the bowl and wrap at Riverside/);
  assert.equal((await order('Riverside', bowl)).status, 409);
  assert.equal((await order('Riverside', 'Tomato Soup')).status, 201);
  assert.equal((await order('Northside', bowl)).status, 201);
  await speak('Riverside');
  await speak('Correct');
  const state = await (await request(`/api/incidents/${code}`)).json();
  assert.equal(state.events.filter(event => event.title.startsWith('Transfer confirmed')).length, 1);
  assert.equal(state.locations.Riverside.stock, 'awaiting confirmation');
});
