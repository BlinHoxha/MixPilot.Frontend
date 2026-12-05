import { useId } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@mixpilot/api-client";
import type { DjSet, SetExportFormat } from "@mixpilot/api-client";
import { useSession } from "../../core/session";
import { downloadFile } from "../../core/download";
import { Failure } from "../../components/ui";

export function ExportControls({ set, version, changed, busy }: {
  set: DjSet;
  version?: number;
  changed: boolean;
  busy: boolean;
}) {
  const { api, identity } = useSession();
  const hintId = useId();
  const hint = changed ? "Save or discard changes to export"
    : busy ? "Wait for saving, regeneration or approval to finish before exporting"
    : "";
  const exported = useMutation({
    mutationKey: [identity, "export-set", set.id],
    mutationFn: async (format: SetExportFormat) => {
      const result = await api.exportSet(set.id!, format, version);
      if (result.content == null || !result.mediaType || !result.fileName)
        throw new ApiError(502, "The API returned an unexpected export response.");
      downloadFile(result.content, result.mediaType, result.fileName);
      return result;
    },
  });
  const result = exported.data;
  const error = exported.error instanceof ApiError && exported.error.status === 422
    && exported.error.code === "export_no_file_locations"
    ? new ApiError(422, "None of this set's tracks has a file location. Import your library from Rekordbox to export playlists.")
    : exported.error;
  return <section className="set-export" aria-label="Export set">
    <div className="export-actions">
      <strong>Export</strong>
      <button aria-label="Export M3U8" aria-describedby={hintId}
        disabled={changed || busy || exported.isPending} onClick={() => exported.mutate("m3u8")}>
        Export M3U8 <small>(any DJ software)</small>
      </button>
      <button aria-describedby={hintId} disabled={changed || busy || exported.isPending}
        onClick={() => exported.mutate("rekordbox")}>Export Rekordbox XML</button>
    </div>
    <p className="muted caption" id={hintId}>
      {version != null ? `Exports version ${version}` : set.approvedVersion != null
        ? `Exports approved version ${set.approvedVersion}` : `Exports latest version ${set.version}`}
      {hint && <span className="export-hint">{hint}</span>}
    </p>
    {exported.isPending && <p role="status">Preparing export…</p>}
    <Failure error={error} />
    {result && <div className="notice" role="status">
      <p>Exported {result.includedCount} tracks.</p>
      {!!result.skippedTracks?.length && <>
        <p>{result.skippedTracks.length} tracks were not included because they have no file location:</p>
        <ul>{result.skippedTracks.map((track) => <li key={`${track.position}:${track.trackId}`}>
          #{track.position} {track.artist} – {track.title}
        </li>)}</ul>
      </>}
    </div>}
  </section>;
}
