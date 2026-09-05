// Atomic, collision-proof counters for human-readable codes (SM003, FS-0004, ...).
// UPDATE ... RETURNING on a single row is serialized by Postgres's row-level
// locking, so concurrent callers never observe or return the same value —
// unlike the previous "SELECT last row, parseInt, +1" approach.
async function nextSequence(queryable, name) {
  const { rows: [row] } = await queryable.query(
    `UPDATE id_sequences SET next_val = next_val + 1 WHERE name = $1 RETURNING next_val`,
    [name]
  );
  if (!row) throw new Error(`Unknown id sequence: ${name}`);
  return row.next_val;
}

module.exports = { nextSequence };
