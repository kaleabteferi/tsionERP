const EAT_OFFSET_MS = 3 * 60 * 60 * 1000; // Ethiopia is UTC+3, no DST

// "Today" in Ethiopia local time, as YYYY-MM-DD — avoids the UTC-based
// off-by-one-day bug that new Date().toISOString().slice(0,10) has for
// early-morning EAT times.
function todayEAT() {
  return new Date(Date.now() + EAT_OFFSET_MS).toISOString().slice(0, 10);
}

module.exports = { todayEAT };
