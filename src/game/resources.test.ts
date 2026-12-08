import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildZoneResourceNodes,
  harvestResourceNode,
  tickResourceNodeRespawns,
} from './resources';

test('Resource nodes harvest finite charges, deplete, and respawn after timer', () => {
  const t0 = 1_700_000_000_000;
  const nodes = buildZoneResourceNodes('haven', {}, t0);
  const stone = nodes.find((n) => n.kind === 'stone');
  assert.ok(stone);
  let current = stone;

  for (let i = 0; i < stone.maxCharges; i++) {
    const res = harvestResourceNode(current, t0 + i * 1000);
    assert.equal(res.harvestedQty, stone.amountPerGather);
    current = res.updated;
  }

  assert.equal(current.remaining, 0);
  assert.ok(current.respawnAt > t0);

  // Harvesting while depleted gives 0
  const emptyAttempt = harvestResourceNode(current, t0 + 5000);
  assert.equal(emptyAttempt.harvestedQty, 0);
  assert.equal(emptyAttempt.depleted, true);

  // Tick before respawn -> still 0
  const list = [current];
  assert.equal(tickResourceNodeRespawns(list, t0 + 1000).length, 0);

  // Tick after respawnAt -> restored to maxCharges
  const respawned = tickResourceNodeRespawns(list, current.respawnAt + 10);
  assert.equal(respawned.length, 1);
  assert.equal(list[0].remaining, stone.maxCharges);
});
