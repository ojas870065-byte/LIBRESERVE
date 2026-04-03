import React from 'react';

/**
 * SeatMatrix - renders the seat grid for a room.
 * Seat ID = RoomNo + Row + Col (e.g. Room1, Row2, Col3 → "123")
 * chargingAfterColumns: col numbers after which ⚡ aisle appears
 * isAdmin: if false, seats are view-only (no pointer cursor)
 */
export default function SeatMatrix({ room, seats, onSeatClick, isAdmin = false }) {
  const { rows, columns, chargingAfterColumns = [] } = room.matrixConfig;

  // Lookup map
  const seatMap = {};
  seats.forEach((s) => { seatMap[s.seatId] = s; });

  const seatId = (roomNo, r, c) => `${roomNo}${r}${c}`;

  // Build column sequence with charging gaps
  const colSeq = [];
  for (let c = 1; c <= columns; c++) {
    colSeq.push({ type: 'seat', col: c });
    if (chargingAfterColumns.includes(c)) colSeq.push({ type: 'gap' });
  }

  const templateCols = `26px ${colSeq.map(ci => ci.type === 'seat' ? '54px' : '28px').join(' ')}`;

  return (
    <div style={{ overflowX: 'auto' }}>
      {/* Column header row */}
      <div style={{ display: 'grid', gridTemplateColumns: templateCols, gap: '8px', marginBottom: '4px' }}>
        <div />
        {colSeq.map((ci, i) =>
          ci.type === 'seat' ? (
            <div key={i} className="col-label" style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text3)', textAlign: 'center' }}>
              C{ci.col}
            </div>
          ) : (
            <div key={i} />
          )
        )}
      </div>

      {/* Row grid */}
      {Array.from({ length: rows }, (_, rIdx) => {
        const row = rIdx + 1;
        return (
          <div
            key={row}
            style={{ display: 'grid', gridTemplateColumns: templateCols, gap: '8px', marginBottom: '8px' }}
          >
            <div className="row-label">R{row}</div>

            {colSeq.map((ci, i) => {
              if (ci.type === 'gap') {
                return (
                  <div key={i} className="aisle-col" title="⚡ Charging strip">⚡</div>
                );
              }

              const id = seatId(room.roomNo, row, ci.col);
              const seat = seatMap[id];
              if (!seat) return <div key={i} style={{ width: 54, height: 54 }} />;

              return (
                <div
                  key={i}
                  className={`seat-cell ${seat.status}`}
                  onClick={() => onSeatClick(seat)}
                  title={
                    seat.status === 'reserved'
                      ? `Reserved — ${seat.currentStudentId}`
                      : seat.status === 'maintenance'
                      ? 'Under maintenance'
                      : `Seat ${id} · Click to reserve`
                  }
                >
                  {seat.hasChargingPoint && <div className="charging-badge">⚡</div>}
                  {id}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
