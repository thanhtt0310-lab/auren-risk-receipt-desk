const metricFields = ['score','level','normalized_weights','reasons','concentration','volatility','max_drawdown','sector_exposure','stress','disclaimer'];

// A published receipt retains derived metrics, not upstream historical price feeds.
export function publicReceipt(receipt) {
  const result = receipt.result;
  const retained = Object.fromEntries(metricFields.filter(key=>Object.hasOwn(result,key)).map(key=>[key,structuredClone(result[key])]));
  const dates = Array.isArray(result.dates) ? result.dates : [];
  return {
    schemaVersion: receipt.schemaVersion,
    mode: receipt.mode,
    startedAt: receipt.startedAt,
    completedAt: receipt.completedAt,
    durationMs: receipt.durationMs,
    upstream: receipt.upstream,
    httpStatus: receipt.httpStatus,
    responseSha256: receipt.responseSha256,
    request: structuredClone(receipt.request),
    result: retained,
    sourceReferenceCommit: receipt.sourceReferenceCommit || null,
    deployedCommit: receipt.deployedCommit || null,
    syntheticPortfolio: true,
    marketDataProvenance: receipt.marketDataProvenance,
    publicEvidenceScope: 'Derived-metric summary only. Historical series and other unselected API fields are omitted; responseSha256 refers to the original full response, not this summary.',
    omittedResultFields: Object.keys(result).filter(key=>!metricFields.includes(key)),
    historicalWindow: dates.length ? {first:dates[0],last:dates.at(-1),samples:dates.length} : null
  };
}
