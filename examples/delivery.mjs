// SQLite (Node 24). Use one authenticated account's database per instance.
// Schema: SPEC §2 + §9. The caller supplies the clock and delivery adapters.
export function delivery(db) {
  const sql = query => db.prepare(query);
  return {
    schedule(id, at, mode, now = Date.now()) {
      if (!['message','call','alarm'].includes(mode) ||
          !Number.isSafeInteger(at) || at <= now) throw RangeError('Invalid reminder');
      return sql(`UPDATE checklist SET trigger_at=?, delivery=?, notified=?,
        revision=revision+1, updated_at=? WHERE id=? AND done=0 AND is_fixed=0
        RETURNING *`).get(at, mode, mode === 'alarm' ? 3 : 0, now, id);
    },
    feed(now = Date.now()) {
      return sql(`SELECT id,body,trigger_at,revision,notified FROM checklist
        WHERE done=0 AND notified IN (3,4) AND trigger_at>? ORDER BY trigger_at`).all(now);
    },
    acknowledge({id,trigger_at,revision}, now = Date.now()) {
      return sql(`UPDATE checklist SET notified=4 WHERE id=? AND trigger_at=?
        AND revision=? AND done=0 AND notified IN (3,4) AND trigger_at>?`)
        .run(id,trigger_at,revision,now).changes === 1;
    },
    async tick({message,call}, now = Date.now()) {
      const due = sql(`UPDATE checklist SET notified=1,updated_at=?
        WHERE done=0 AND trigger_at<=? AND notified IN (0,3) RETURNING *`).all(now,now);
      return Promise.allSettled(due.map(async row => {
        const key = [row.id,row.trigger_at,row.revision].join('/');
        const finish = state => sql(`UPDATE checklist SET notified=?
          WHERE id=? AND revision=? AND notified=1`).run(state,row.id,row.revision);
        try {
          // Unconfirmed system alarms fall back to messages.
          await (row.delivery === 'call' ? call : message)(row,key);
          finish(2);
        } catch (error) {
          finish(0);
          throw error;
        }
      }));
    }
  };
}
