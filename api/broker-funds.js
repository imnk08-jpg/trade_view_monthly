import { readCollection, writeCollection, newId } from './_lib/store.js';
import { requireAdmin } from './_lib/auth.js';
import { parseEntry } from '../shared/brokerFunds.js';

// Money added to / removed from each broker, one dated entry at a time (see
// shared/brokerFunds.js). Admin-only for reads too: this is the firm's own
// money movement, not something an investor page needs.
export default async function handler(req, res) {
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!(await requireAdmin(req, res))) return;

  if (req.method === 'GET') {
    res.status(200).json(await readCollection('brokerFunds'));
    return;
  }

  if (req.method === 'DELETE') {
    const { id } = req.query || {};
    if (!id) {
      res.status(400).json({ error: 'id is required' });
      return;
    }
    const entries = await readCollection('brokerFunds');
    if (!entries.some((e) => e.id === id)) {
      res.status(404).json({ error: 'That entry no longer exists' });
      return;
    }
    await writeCollection('brokerFunds', entries.filter((e) => e.id !== id));
    res.status(200).json({ ok: true });
    return;
  }

  const { value, error } = parseEntry(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  const entries = await readCollection('brokerFunds');

  if (req.method === 'POST') {
    const entry = { id: newId('bf'), ...value };
    await writeCollection('brokerFunds', [...entries, entry]);
    res.status(201).json(entry);
    return;
  }

  // PUT
  const { id } = req.body;
  if (!entries.some((e) => e.id === id)) {
    res.status(404).json({ error: 'That entry no longer exists' });
    return;
  }
  const entry = { id, ...value };
  await writeCollection('brokerFunds', entries.map((e) => (e.id === id ? entry : e)));
  res.status(200).json(entry);
}
