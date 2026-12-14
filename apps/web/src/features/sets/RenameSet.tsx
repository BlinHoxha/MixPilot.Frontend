import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@mixpilot/api-client";
import type { DjSet, components } from "@mixpilot/api-client";
import { setNameError } from "@mixpilot/shared";
import { useSession } from "../../core/session";
import { useSetWrite } from "./useSetWrite";
import { patchSetName } from "./reconcileSet";

type SetList = components["schemas"]["SetSummaryResponsePageResponse"];

export function RenameSet({ set, disabled = false, reload, onMissing }: {
  set: Pick<DjSet, "id" | "name" | "revision">; disabled?: boolean; reload: () => void;
  onMissing?: () => void;
}) {
  const { api, identity } = useSession();
  const cache = useQueryClient();
  const write = useSetWrite();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [validation, setValidation] = useState("");
  const [success, setSuccess] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const label = useId();
  const close = () => { restoreFocus.current = true; setOpen(false); setValidation(""); };
  const rename = useMutation({
    mutationKey: [...write.key, "rename", set.id],
    mutationFn: (body: { name: string; expectedRevision: number }) => api.renameSet(set.id!, body),
    onSuccess: async (renamed, body) => {
      const key = [identity, "set", set.id];
      await cache.cancelQueries({ queryKey: key });
      const cached = cache.getQueryData<DjSet>(key);
      const patched = patchSetName(cached, body.expectedRevision, renamed);
      if (patched) cache.setQueryData(key, patched);
      else await cache.invalidateQueries({ queryKey: key });
      cache.setQueriesData<SetList>({ queryKey: [identity, "sets"] }, (list) => list && ({ ...list,
        items: list.items?.map((item) => item.id === set.id ? patchSetName(item, body.expectedRevision, renamed) ?? item : item),
      }));
      setSuccess(`Set renamed to ${renamed.name}.`); close();
      await Promise.all([cache.invalidateQueries({ queryKey: [identity, "sets"] }),
        cache.invalidateQueries({ queryKey: [identity, "jobs"] }),
        cache.invalidateQueries({ queryKey: [identity, "job"] })]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 404) {
        onMissing?.();
        void cache.invalidateQueries({ queryKey: [identity, "sets"] });
      }
    },
    onSettled: write.finish,
  });
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const busy = disabled || write.busy || rename.isPending;
  useEffect(() => {
    if (!open && !busy && restoreFocus.current) { restoreFocus.current = false; button.current?.focus(); }
  }, [open, busy]);
  const submit = () => {
    if (busy || set.revision == null) return;
    const error = setNameError(draft);
    setValidation(error);
    if (error) return;
    if (draft.trim() === set.name?.trim()) { close(); return; }
    write.start(() => rename.mutate({ name: draft.trim(), expectedRevision: set.revision! }));
  };
  const error = rename.error;
  return <div className="set-rename">
    <button ref={button} type="button" aria-label={`Rename ${set.name}`} disabled={busy || set.revision == null}
      onClick={() => { setDraft(set.name ?? ""); setValidation(""); setSuccess(""); rename.reset(); setOpen(true); }}>Rename</button>
    {open && <form aria-label="Rename set" onSubmit={(event) => { event.preventDefault(); submit(); }}
      onKeyDown={(event) => { if (event.key === "Escape" && !rename.isPending) { event.preventDefault(); close(); } }}>
      <label className="field" htmlFor={label}><span>New set name</span>
        <input ref={input} id={label} value={draft} maxLength={150} disabled={rename.isPending}
          onChange={(event) => { setDraft(event.target.value); setValidation(""); rename.reset(); }} /></label>
      <div className="toolbar compact">
        <button className="primary" disabled={busy}>{rename.isPending ? "Renaming…" : "Save name"}</button>
        <button type="button" disabled={rename.isPending} onClick={close}>Cancel rename</button>
      </div>
      {validation && <p className="error" role="alert">{validation}</p>}
      {error && <div className="error" role="alert">
        {error instanceof ApiError && error.status === 404 ? <>This set no longer exists. <Link to="/sets">Saved sets</Link></>
          : error instanceof ApiError && error.status === 400 ? Object.values(error.fields ?? {}).flat().join(" ") || error.message
          : errorMessage(error)}
        {error instanceof ApiError && error.status === 409 && <button type="button" disabled={busy} onClick={reload}>Reload latest data</button>}
      </div>}
    </form>}
    <p className={success ? "success" : undefined} role="status" aria-live="polite">{success}</p>
  </div>;
}
