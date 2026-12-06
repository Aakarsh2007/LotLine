const byId = id => document.getElementById(id);
const order = byId('order');
let code = new URLSearchParams(location.search).get('incident');
let renderedCode;
let timer;

async function api(path, data) {
  const response = await fetch(path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  if (!response.ok && response.status !== 409) throw new Error('Request failed');
  return response.json();
}

function fill(select, values) {
  select.replaceChildren(...values.map(value => new Option(value, value)));
}

function item(title, detail) {
  const entry = document.createElement('li');
  const heading = document.createElement('strong');
  heading.textContent = title;
  entry.append(heading, document.createTextNode(detail));
  return entry;
}

async function refresh() {
  clearTimeout(timer);
  if (!code) return;
  const current = code;
  try {
    const state = await api(`/api/incidents/${current}`);
    if (current !== code) return;
    if (renderedCode !== code) {
      fill(order.elements.branch, state.branches);
      fill(order.elements.dish, state.dishes.map(dish => dish.name));
      byId('code').textContent = code;
      const phone = byId('phone');
      phone.textContent = 'The live phone number is awaiting configuration.';
      if (state.phone) {
        const link = document.createElement('a');
        link.href = `tel:${state.phone}`;
        link.textContent = state.phone;
        phone.replaceChildren(link);
      }
      byId('incident').hidden = false;
      byId('start').textContent = 'Start a new drill';
      byId('result').textContent = '';
      renderedCode = code;
    }
    byId('batch').textContent = `Ingredient lot ${state.lot} → Green sauce batch ${state.batch}`;
    byId('locations').replaceChildren(...Object.entries(state.locations).map(([branch, status]) =>
      item(branch, `Checkout hold ${status.checkout}${status.heldDishes ? ' · ' + status.heldDishes.join(', ') : ''} · Stock ${status.stock}${status.followUp ? ' · Callback ' + status.followUp : ''}`)));
    byId('events').replaceChildren(...state.events.toReversed().map(event =>
      item(event.title, `${new Date(event.at).toLocaleTimeString()} · ${event.detail}`)));
    byId('message').textContent = '';
  } catch {
    if (current === code) byId('message').textContent = 'Incident unavailable. Start a new drill or try again.';
  } finally {
    if (current === code) timer = setTimeout(refresh, 1250);
  }
}

byId('start').onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const incident = await api('/api/incidents', {});
    code = incident.code;
    history.replaceState(null, '', `?incident=${code}`);
    await refresh();
  } catch {
    byId('message').textContent = 'Could not create a drill. Try again.';
  } finally {
    button.disabled = false;
  }
};

order.onsubmit = async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(order));
  const result = byId('result');
  const current = code;
  try {
    const outcome = await api(`/api/incidents/${current}/order`, data);
    if (current !== code) return;
    result.textContent = outcome.blocked ? 'Order rejected. This dish is on recall hold.' : 'Demo order accepted.';
    result.dataset.blocked = outcome.blocked;
    await refresh();
  } catch {
    if (current === code) result.textContent = 'Checkout is unavailable. Try again.';
  }
};

void refresh();
