import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@mixpilot/api-client";
import type { EnergyProfile } from "@mixpilot/api-client";
import { validateCurve } from "@mixpilot/shared";
import { useSession } from "../../../core/session";
import { Failure, Field, Modal, Pagination } from "../../../components/ui";
import type { CurveState } from "./useCurveSource";

type Action = "create" | "save" | "rename" | "duplicate" | "delete";
const titles: Record<Action, string> = { create: "Save curve as profile", save: "Save profile", rename: "Rename profile", duplicate: "Duplicate profile", delete: "Delete profile" };

export function ProfileManager({ curve, disabled }: { curve: CurveState; disabled: boolean }) {
  const { api, identity } = useSession();
  const cache = useQueryClient();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action>();
  const [name, setName] = useState("");
  const [validation, setValidation] = useState("");
  const idempotency = useRef({ fingerprint: "", key: "" });
  const listKey = [identity, "energy-profiles"];
  const list = useQuery({ queryKey: [...listKey, page], queryFn: ({ signal }) => api.energyProfiles(page, signal) });
  const selectedId = curve.profile?.id;
  const selected = useQuery({ queryKey: [identity, "energy-profile", selectedId],
    queryFn: ({ signal }) => api.energyProfile(selectedId!, signal), enabled: !!selectedId, retry: false });
  const refresh = () => cache.invalidateQueries({ queryKey: listKey });
  useEffect(() => {
    if (selected.error && selectedId) { curve.clearProfile(); void refresh(); }
  }, [selected.error, selectedId, curve.clearProfile]);
  const load = useMutation({
    mutationFn: (id: string) => api.energyProfile(id),
    onSuccess: (value) => { cache.setQueryData([identity, "energy-profile", value.id], value); curve.load(value); },
    onError: () => { curve.clearProfile(); void refresh(); },
  });
  const write = useMutation({
    mutationFn: async ({ kind, target, name, key, points }: {
      kind: Action; target?: EnergyProfile; name: string; key: string; points: CurveState["points"];
    }) => {
      if (kind === "create") return api.createEnergyProfile({ name, points, expectedRevision: 0 }, key);
      if (!target?.id || target.revision == null) throw new Error("Reload the selected profile before making changes.");
      if (kind === "delete") { await api.deleteEnergyProfile(target.id, target.revision); return undefined; }
      if (kind === "duplicate") return api.duplicateEnergyProfile(target.id, { name }, key);
      return api.updateEnergyProfile(target.id, { name, points: kind === "rename" ? target.points ?? [] : points, expectedRevision: target.revision });
    },
    onSuccess: (value) => {
      if (value) { cache.setQueryData([identity, "energy-profile", value.id], value); curve.load(value); }
      else { cache.removeQueries({ queryKey: [identity, "energy-profile", selectedId], exact: true }); curve.clearProfile(); }
      setAction(undefined); setPage(1); void refresh();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 404) { curve.clearProfile(); void refresh(); }
    },
  });
  const open = (kind: Action) => {
    if ((kind === "rename" || kind === "duplicate" || kind === "delete") && !curve.confirmDiscard()) return;
    write.reset(); setValidation(""); setName(kind === "create" || kind === "duplicate" ? "" : curve.profile?.name ?? ""); setAction(kind);
  };
  const submit = () => {
    if (!action || write.isPending) return;
    const trimmed = name.trim();
    if (action !== "delete" && (!trimmed || trimmed.length > 100 || [...trimmed].some((char) => {
      const code = char.charCodeAt(0); return code < 32 || (code >= 127 && code <= 159);
    }))) {
      setValidation("Name must contain 1 to 100 characters and no control characters."); return;
    }
    const errors = action === "create" || action === "save" ? validateCurve(curve.points, "Points") : [];
    if (errors.length) { setValidation(errors.join(" ")); return; }
    setValidation("");
    const fingerprint = JSON.stringify([action, selectedId, trimmed, curve.points]);
    if (idempotency.current.fingerprint !== fingerprint) idempotency.current = { fingerprint, key: crypto.randomUUID() };
    write.mutate({ kind: action, target: curve.profile, name: trimmed, points: curve.points, key: idempotency.current.key });
  };
  const conflict = write.error instanceof ApiError && write.error.status === 409 && write.error.code === "revision_conflict";
  const missing = write.error instanceof ApiError && write.error.status === 404;
  const unavailable = selected.error || load.error;
  const pending = disabled || write.isPending || load.isPending;
  const setPending = curve.setPending;
  useEffect(() => {
    setPending(write.isPending || load.isPending || selected.isFetching);
    return () => setPending(false);
  }, [write.isPending, load.isPending, selected.isFetching, setPending]);
  const reload = async () => {
    if (!selectedId || !curve.confirmDiscard()) return;
    try {
      const value = await selected.refetch({ throwOnError: true });
      if (value.data) { curve.load(value.data); setAction(undefined); write.reset(); }
      void refresh();
    } catch { curve.clearProfile(); void refresh(); }
  };
  return <section className="energy-profiles" aria-label="Saved energy profiles">
    <h2>Saved energy profiles</h2>
    {list.isPending && <p role="status">Loading energy profiles…</p>}
    <Failure error={list.error} retry={() => void list.refetch()} />
    {list.data && !list.data.items?.length && <p>No saved energy profiles yet. Shape a curve and save it as a profile.</p>}
    <ul className="profile-list">{list.data?.items?.map((profile) => <li key={profile.id}>
      <button type="button" aria-pressed={profile.id === selectedId} disabled={pending || !profile.id} onClick={() => {
        if (curve.confirmDiscard()) load.mutate(profile.id!);
      }}>{profile.name}</button>
    </li>)}</ul>
    {list.data && <Pagination page={page} pages={list.data.totalPages ?? 1} change={setPage} />}
    {load.isPending && <p role="status">Loading selected profile…</p>}
    <Failure error={unavailable} retry={() => { void list.refetch(); load.reset(); }} />
    {curve.profile && <p>Selected: {curve.profile.name} · Revision {curve.profile.revision}</p>}
    {curve.profile && selected.data?.revision !== undefined && selected.data.revision !== curve.profile.revision && <p role="status">This profile has a newer revision. <button type="button" onClick={() => void reload()}>Reload latest</button></p>}
    <div className="curve-toolbar">
      <button type="button" disabled={pending} onClick={() => open("create")}>Save as profile</button>
      <button type="button" disabled={pending || !curve.profile} onClick={() => open("save")}>Save profile</button>
      <button type="button" disabled={pending || !curve.profile} onClick={() => open("rename")}>Rename profile</button>
      <button type="button" disabled={pending || !curve.profile} onClick={() => open("duplicate")}>Duplicate profile</button>
      <button type="button" className="danger" disabled={pending || !curve.profile} onClick={() => open("delete")}>Delete profile</button>
    </div>
    {action && <Modal title={titles[action]} close={() => { if (!write.isPending) setAction(undefined); }}>
      <form onSubmit={(event) => { event.preventDefault(); submit(); }}>
        {action === "delete" ? <p>Delete “{curve.profile?.name}”? Saved sets keep their energy points. This cannot be undone.</p>
          : <Field label="Profile name"><input autoFocus value={name} maxLength={100} disabled={write.isPending || conflict}
            onChange={(event) => { setName(event.target.value); setValidation(""); write.reset(); }} /></Field>}
        {validation && <p role="alert" className="error">{validation}</p>}
        <Failure error={write.error} />
        {conflict && <button type="button" onClick={() => void reload()}>Reload latest</button>}
        {missing && <p role="status">The profile was deleted or is unavailable. Close this dialog and choose another.</p>}
        <div className="curve-toolbar"><button className={action === "delete" ? "danger" : "primary"} disabled={write.isPending || conflict || missing}>
          {write.isPending ? "Saving…" : action === "delete" ? "Confirm delete profile" : "Confirm profile"}</button>
          <button type="button" disabled={write.isPending} onClick={() => setAction(undefined)}>Cancel</button></div>
      </form>
    </Modal>}
  </section>;
}
