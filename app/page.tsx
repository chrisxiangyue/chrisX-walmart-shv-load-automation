"use client";

import { useCallback, useState } from "react";
import { fallbackReviewMessage, FALLBACK_TMS_NOTE } from "@/lib/log-messages";
import { sanitizeLoads } from "@/lib/sanitize";
import type { LoadLogEntry, TmsLoad, WalmartLoad } from "@/lib/types";

const DEFAULT_EMAIL = "chris8xiangyue@gmail.com";

interface TmsPushResponse {
  status?: string;
  message?: string;
  accepted?: string[];
  rejected?: { load_number: string; errors: string[] }[];
  error?: string;
}

export default function Home() {
  const [email, setEmail] = useState(DEFAULT_EMAIL);
  const [rawLoads, setRawLoads] = useState<WalmartLoad[]>([]);
  const [logs, setLogs] = useState<LoadLogEntry[]>([]);
  const [fetching, setFetching] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [banner, setBanner] = useState<{ type: "error" | "info"; text: string } | null>(
    null
  );

  const handleFetch = useCallback(async () => {
    setFetching(true);
    setBanner(null);
    setLogs([]);

    try {
      const res = await fetch("/api/walmart/loads", {
        headers: { "x-account-email": email },
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || `HTTP ${res.status}`);
      }

      setRawLoads(data.loads ?? []);
      setBanner({
        type: "info",
        text: `Fetched ${data.count ?? data.loads?.length ?? 0} open tender(s) from ${data.source ?? "Walmart"}.`,
      });
    } catch (err) {
      setRawLoads([]);
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to fetch loads",
      });
    } finally {
      setFetching(false);
    }
  }, [email]);

  const handleSanitizeAndPush = useCallback(async () => {
    if (rawLoads.length === 0) {
      setBanner({ type: "error", text: "No loads to process — fetch loads first." });
      return;
    }

    setPushing(true);
    setBanner(null);

    const { sanitized, errors: sanitizeErrors } = sanitizeLoads(rawLoads);

    const initialLogs: LoadLogEntry[] = rawLoads.map((raw) => {
      const sanitizeErr = sanitizeErrors.find((e) => e.load_no === raw.load_no);
      if (sanitizeErr) {
        return {
          load_no: raw.load_no,
          status: "failure" as const,
          message: `Sanitize failed: ${sanitizeErr.message}`,
        };
      }
      const s = sanitized.find((l) => l.load_number === raw.load_no);
      const needsReview = s?.reviewed === false;
      return {
        load_no: raw.load_no,
        status: "pending" as const,
        reviewed: s?.reviewed,
        needsReview,
        raw_mode: raw.mode,
        equipment_type: s?.equipment_type,
        message: needsReview
          ? fallbackReviewMessage(raw.load_no, raw.mode)
          : undefined,
      };
    });

    setLogs(initialLogs);

    if (sanitized.length === 0) {
      setPushing(false);
      setBanner({ type: "error", text: "All records failed sanitization." });
      return;
    }

    try {
      const res = await fetch("/api/tms/loads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-account-email": email,
        },
        body: JSON.stringify({ loads: sanitized.map(toTmsPayload) }),
      });

      const data: TmsPushResponse = await res.json();

      if (!res.ok && res.status !== 422) {
        throw new Error(data.error || data.message || `HTTP ${res.status}`);
      }

      const accepted = new Set(data.accepted ?? []);
      const rejectedMap = new Map(
        (data.rejected ?? []).map((r) => [r.load_number, r.errors])
      );

      setLogs((prev) =>
        prev.map((entry) => {
          if (entry.status === "failure") return entry;

          if (accepted.has(entry.load_no)) {
            if (entry.needsReview) {
              return {
                ...entry,
                status: "review",
                tmsNote: FALLBACK_TMS_NOTE,
              };
            }
            return {
              ...entry,
              status: "success",
              message: "Accepted by TMS",
            };
          }

          const pushErrors = rejectedMap.get(entry.load_no);
          if (pushErrors) {
            return {
              ...entry,
              status: "failure",
              message: entry.needsReview
                ? entry.message
                : "Push rejected by TMS",
              errors: pushErrors,
            };
          }

          if (res.ok) {
            if (entry.needsReview) {
              return { ...entry, status: "review", tmsNote: FALLBACK_TMS_NOTE };
            }
            return { ...entry, status: "success", message: "Accepted by TMS" };
          }

          return {
            ...entry,
            status: "failure",
            message: data.message || "Unknown push result",
          };
        })
      );

      const okCount = (data.accepted ?? []).length;
      const failCount = (data.rejected ?? []).length + sanitizeErrors.length;

      setBanner({
        type: failCount > 0 && okCount === 0 ? "error" : "info",
        text: data.message
          ? `${data.message}${sanitizeErrors.length ? ` (${sanitizeErrors.length} sanitize failure(s) before push.)` : ""}`
          : `Push complete: ${okCount} accepted, ${failCount} failed.`,
      });
    } catch (err) {
      setLogs((prev) =>
        prev.map((entry) =>
          entry.status === "pending"
            ? {
                ...entry,
                status: "failure",
                message: err instanceof Error ? err.message : "Push request failed",
              }
            : entry
        )
      );
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Push failed",
      });
    } finally {
      setPushing(false);
    }
  }, [rawLoads, email]);

  const needsReviewLogs = logs.filter((l) => l.needsReview);
  const otherLogs = logs.filter((l) => !l.needsReview);

  return (
    <main>
      <h1>Load Builder</h1>
      <p className="subtitle">Walmart Freight Tender Portal → SHV TMS</p>

      {banner && (
        <div className={`banner banner-${banner.type}`}>{banner.text}</div>
      )}

      <div className="toolbar">
        <div className="field">
          <label htmlFor="email">Account email (TMS identification)</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="actions">
          <button type="button" onClick={handleFetch} disabled={fetching || pushing}>
            {fetching ? "Fetching…" : "Fetch Loads"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={handleSanitizeAndPush}
            disabled={fetching || pushing || rawLoads.length === 0}
          >
            {pushing ? "Processing…" : "Sanitize & Push"}
          </button>
        </div>
      </div>

      <section>
        <h2>Raw Tender Records</h2>
        <p className="section-meta">
          {rawLoads.length === 0
            ? "No records loaded."
            : `${rawLoads.length} record(s) from Walmart portal.`}
        </p>
        <div className="table-wrap">
          {rawLoads.length === 0 ? (
            <div className="empty">Click &quot;Fetch Loads&quot; to pull open tenders.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Load No</th>
                  <th>Tender ID</th>
                  <th>BOL</th>
                  <th>Shipper</th>
                  <th>Origin</th>
                  <th>Destination</th>
                  <th>Ship Date</th>
                  <th>Del Date</th>
                  <th>Weight</th>
                  <th>Mode</th>
                </tr>
              </thead>
              <tbody>
                {rawLoads.map((load) => (
                  <tr key={load.load_no}>
                    <td>{load.load_no}</td>
                    <td>{load.tender_id}</td>
                    <td>{load.frt_ord_no}</td>
                    <td>{load.shipper_nm}</td>
                    <td>
                      {load.orig_city}, {load.orig_st}
                    </td>
                    <td>
                      {load.dest_city}, {load.dest_st}
                    </td>
                    <td>{load.shp_dt}</td>
                    <td>{load.del_dt}</td>
                    <td>{load.wgt ?? "—"}</td>
                    <td>{load.mode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section>
        <h2>Sanitize &amp; Push Log</h2>
        <p className="section-meta">
          Per-record status after sanitization and TMS push.
        </p>

        {logs.length === 0 ? (
          <div className="log-wrap">
            <div className="empty">
              Run &quot;Sanitize &amp; Push&quot; to see results here.
            </div>
          </div>
        ) : (
          <>
            {needsReviewLogs.length > 0 && (
              <div className="log-subsection">
                <h3 className="log-subsection-title log-subsection-title-review">
                  ⚠️ Needs Review ({needsReviewLogs.length})
                </h3>
                <p className="section-meta">
                  Unmapped equipment mode — confirm temperature with Walmart before
                  ship date.
                </p>
                <LogTable entries={needsReviewLogs} variant="review" />
              </div>
            )}

            {otherLogs.length > 0 && (
              <div className="log-subsection">
                {needsReviewLogs.length > 0 && (
                  <h3 className="log-subsection-title">Other Results</h3>
                )}
                <LogTable entries={otherLogs} variant="default" />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function toTmsPayload(load: TmsLoad): TmsLoad {
  return {
    load_number: load.load_number,
    bol_number: load.bol_number,
    shipper_name: load.shipper_name,
    origin_city: load.origin_city,
    origin_state: load.origin_state,
    destination_city: load.destination_city,
    destination_state: load.destination_state,
    ship_date: load.ship_date,
    delivery_date: load.delivery_date,
    weight: load.weight,
    equipment_type: load.equipment_type,
  };
}

function statusLabel(entry: LoadLogEntry): string {
  if (entry.status === "review") return "needs review";
  return entry.status;
}

function LogTable({
  entries,
  variant,
}: {
  entries: LoadLogEntry[];
  variant: "review" | "default";
}) {
  return (
    <div className={`log-wrap${variant === "review" ? " log-wrap-review" : ""}`}>
      <table>
        <thead>
          <tr>
            <th>Load No</th>
            <th>Status</th>
            <th>Equipment</th>
            <th>Raw Mode</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr
              key={entry.load_no}
              className={variant === "review" ? "log-row-review" : undefined}
            >
              <td>{entry.load_no}</td>
              <td>
                <span className={`status status-${entry.status}`}>
                  {statusLabel(entry)}
                </span>
              </td>
              <td>{entry.equipment_type ?? "—"}</td>
              <td>{entry.raw_mode ?? "—"}</td>
              <td className="details-cell">
                {entry.message && (
                  <p className={variant === "review" ? "review-message" : undefined}>
                    {entry.message}
                  </p>
                )}
                {entry.tmsNote && <p className="tms-note">{entry.tmsNote}</p>}
                {entry.errors && entry.errors.length > 0 && (
                  <ul className="errors">
                    {entry.errors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
