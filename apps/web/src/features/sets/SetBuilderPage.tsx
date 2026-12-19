import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useBlocker } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  LockKeyhole,
  LockKeyholeOpen,
  Sparkles,
  X,
} from "lucide-react";
import { ApiError } from "@mixpilot/api-client";
import type { DjSet, SetHealth, components } from "@mixpilot/api-client";
import { duration, generationName, rediscovery, setInput, setNameError } from "@mixpilot/shared";
import { useSession } from "../../core/session";
import { SetExplanation } from "./SetExplanation";
import { PromptPreview } from "./PromptPreview";
import { useCapabilities } from "./useCapabilities";
import { useGenerationJob } from "./useGenerationJob";
import { ApprovalControls } from "./ApprovalControls";
import { ExportControls } from "./ExportControls";
import { AlternativesPanel } from "./AlternativesPanel";
import { EligibilityPanel } from "./EligibilityPanel";
import { DeleteSetButton } from "./DeleteSetButton";
import { SetHealthPanel } from "./SetHealthPanel";
import { energyCurveLabels } from "./health";
import { JourneyOptions } from "./JourneyOptions";
import { AnalysisTabs } from "./AnalysisTabs";
import type { AnalysisTab } from "./AnalysisTabs";
import { sameRequirements } from "./journeys";
import { Artwork, Empty, Failure, Field, Loading } from "../../components/ui";
import { CurveControls } from "./curve/CurveControls";
import { useCurveSource } from "./curve/useCurveSource";
import { RenameSet } from "./RenameSet";
import { RediscoveryControls } from "./RediscoveryControls";
import { RediscoveryBadge, RediscoveryNoExplanation, RediscoveryOutcome } from "./RediscoveryOutcome";
import { reconcileSet, requirementsChanged } from "./reconcileSet";
import type { SetSource } from "./reconcileSet";
import { useSetWrite } from "./useSetWrite";
type SetTrack = components["schemas"]["SetTrackResponse"];
type Requirements = components["schemas"]["SetRequirementsRequest"];
type BuilderForm = ReturnType<typeof setInput.parse> & { mood: string; hasVocals: boolean | null };
const initial = {
  name: "Evening flow",
  durationMinutes: 60,
  minBpm: 120,
  maxBpm: 126,
  genre: "",
  mood: "",
  hasVocals: null,
  territory: "HU",
  energyCurve: "gradualBuild" as const,
};

export function SetBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { api, identity } = useSession();
  const cache = useQueryClient();
  const [form, setForm] = useState<BuilderForm>(initial);
  const nameTyped = useRef(false);
  const nameHint = useId();
  const curve = useCurveSource();
  const [editorDirty, setEditorDirty] = useState(false);
  const [editorSet, setEditorSet] = useState<DjSet>();
  const [externalChange, setExternalChange] = useState(false);
  const editorView = useRef<{ set?: DjSet; unsaved: boolean; id?: string }>({ unsaved: false });
  const write = useSetWrite();
  const navigationTarget = useRef<string | undefined>(undefined);
  const generationDiscard = useRef(false);
  const generationStarting = useRef(false);
  const dirtyChanged = useCallback((dirty: boolean) => {
    setEditorDirty(dirty);
    generationDiscard.current = false;
  }, []);
  const [validation, setValidation] = useState("");
  const [submitted, setSubmitted] = useState<Requirements>();
  const [comparison, setComparison] = useState<{ requirements: Requirements; data: components["schemas"]["SetJourneysResponse"]; profileRevision?: number }>();
  const [submissionKind, setSubmissionKind] = useState<"job" | "generate" | "journeys">();
  const capabilities = useCapabilities();
  const jobsEnabled = !!capabilities.data?.enabledFeatures?.includes("setGenerationJobs");
  const promptEnabled = !!capabilities.data?.enabledFeatures?.includes("promptInterpretation");
  const eligibilityEnabled = !!capabilities.data?.enabledFeatures?.includes("setEligibility");
  const journeysEnabled = !!capabilities.data?.enabledFeatures?.includes("setJourneys");
  const customEnabled = !!capabilities.data?.enabledFeatures?.includes("customEnergyCurves");
  const profilesEnabled = !!capabilities.data?.enabledFeatures?.includes("energyProfiles");
  // Query data retains the last successful response even when a refetch fails.
  const namingEnabled = !!capabilities.data?.enabledFeatures?.includes("setNaming");
  // Rediscovery (MP-FE-017): off by default, shown and sent only when the API advertises it. The request member is omitted when off.
  const rediscoveryEnabled = !!capabilities.data?.enabledFeatures?.includes("rediscovery");
  const [rediscoveryPref, setRediscoveryPref] = useState<rediscovery.Preference>(rediscovery.defaultPreference());
  const rediscoveryInvalid = rediscoveryEnabled && rediscovery.hasErrors(rediscovery.validate(rediscoveryPref));
  const rediscoveryMember = rediscoveryEnabled ? rediscovery.toMember(rediscoveryPref) : undefined;
  // The router still holds the previous blocker when the job hook navigates, so the target goes in a ref first.
  const job = useGenerationJob((setId) => { navigationTarget.current = `/builder/${setId}`; });
  const result = useQuery({
    queryKey: [identity, "set", id],
    queryFn: ({ signal }) => api.set(id!, signal),
    enabled: !!id,
  });
  const adopt = (incoming: DjSet, source: SetSource = "external", confirmed = false) => {
    if (editorView.current.id !== incoming.id) return;
    const current = editorView.current.set?.id === incoming.id ? editorView.current.set : undefined;
    const next = reconcileSet(current, incoming, editorView.current.unsaved, source, confirmed);
    if (next.conflict) { setExternalChange(true); return; }
    setEditorSet(next.set);
    setExternalChange(false);
    if (next.clearTracks) setEditorDirty(false);
    if (next.acceptCurve) curve.acceptDraft();
    if (next.hydrate && next.set.requirements) {
      const r = next.set.requirements;
      curve.hydrate(r, `${next.set.id}:${next.set.version}`);
      navigationTarget.current = undefined;
      if (current?.id !== incoming.id) nameTyped.current = false;
      setForm((previous) => ({
        name: nameTyped.current ? previous.name : namingEnabled ? "" : next.set.name ?? "",
        durationMinutes: (r.durationSeconds ?? 3600) / 60,
        minBpm: r.minBpm ?? 110,
        maxBpm: r.maxBpm ?? 140,
        genre: r.genre ?? "",
        mood: r.mood ?? "",
        hasVocals: r.hasVocals ?? null,
        territory: r.territory,
        energyCurve: r.energyCurve ?? "gradualBuild",
      }));
      setRediscoveryPref(rediscovery.fromMember(r.rediscovery));
    }
  };
  const lastIncoming = useRef<DjSet | undefined>(undefined);
  useEffect(() => {
    if (result.data && result.data.id === id && lastIncoming.current !== result.data) {
      lastIncoming.current = result.data; adopt(result.data);
    }
  }, [result.data, id]);
  useEffect(() => {
    if (!nameTyped.current) setForm((previous) => ({ ...previous,
      name: namingEnabled ? "" : editorView.current.set?.name ?? result.data?.name ?? initial.name }));
  }, [namingEnabled]);
  const reload = async () => {
    const latest = await result.refetch();
    if (!latest.data || editorView.current.id !== latest.data.id) return;
    const decision = reconcileSet(editorView.current.set, latest.data, editorView.current.unsaved, "reload");
    if (decision.conflict && !window.confirm("Reload latest data and discard unsaved track, lock, curve and requirement changes?")) return;
    adopt(latest.data, "reload", true);
  };
  const generate = useMutation({
    mutationKey: [...write.key, "generate"],
    mutationFn: (request: components["schemas"]["GenerateSetRequest"]) => api.generateSet(request),
    onSuccess: async (data) => {
      if (data) {
        navigationTarget.current = `/builder/${data.id}`;
        curve.acceptDraft();
        nameTyped.current = false;
        if (namingEnabled) setForm((current) => ({ ...current, name: "" }));
        setComparison(undefined);
        cache.setQueryData([identity, "set", data.id], data);
        await cache.invalidateQueries({ queryKey: [identity, "sets"] });
        navigate(`/builder/${data.id}`);
      }
    },
    onSettled: write.finish,
  });
  const preview = useMutation({
    mutationKey: [...write.key, "compare-journeys"],
    mutationFn: (requirements: Requirements) => api.setJourneys(requirements),
    onSuccess: (data, requirements) => setComparison({ data, requirements, profileRevision: curve.profile?.revision }),
    onSettled: write.finish,
  });
  const requirements: Requirements = {
    durationSeconds: form.durationMinutes * 60,
    minBpm: form.minBpm,
    maxBpm: form.maxBpm,
    genre: form.genre.trim() || null,
    mood: form.mood || null,
    hasVocals: form.hasVocals,
    territory: form.territory,
    energyCurve: form.energyCurve,
    mode: "planning",
    excludedTrackIds: [],
    ...(rediscoveryMember ? { rediscovery: rediscoveryMember } : {}),
    ...curve.fields,
  };
  const validatedInput = (validateName = true) => {
    const nameError = namingEnabled && validateName ? setNameError(form.name, true) : "";
    if (nameError) { setValidation(nameError); return; }
    const parsed = setInput.safeParse(namingEnabled ? { ...form, name: "Automatic name" } : form);
    if (!parsed.success) {
      setValidation(parsed.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    if (curve.error) { setValidation(curve.error); return; }
    if (rediscoveryInvalid) { setValidation(rediscovery.text.invalid); return; }
    setValidation("");
    const v = parsed.data;
    const requirements: Requirements = {
      durationSeconds: v.durationMinutes * 60,
      minBpm: v.minBpm,
      maxBpm: v.maxBpm,
      genre: v.genre || null,
      mood: form.mood || null,
      hasVocals: form.hasVocals,
      territory: v.territory,
      energyCurve: v.energyCurve,
      mode: "planning",
      excludedTrackIds: [],
      ...(rediscoveryMember ? { rediscovery: rediscoveryMember } : {}),
      ...curve.fields,
    };
    return { ...(namingEnabled ? generationName(validateName ? form.name : "", true) : { name: v.name }), requirements };
  };
  // Without the capability the member is never sent, so a stored preference must not count as a change either.
  const savedRequirements = rediscoveryEnabled || !editorSet?.requirements ? editorSet?.requirements : rediscovery.withoutMember(editorSet.requirements);
  const unsaved = editorDirty || curve.dirty || requirementsChanged(curve.source === "profile"
    ? { ...requirements, energyProfileId: undefined, energyTargets: curve.points } : requirements, savedRequirements);
  editorView.current = { set: editorSet, unsaved, id };
  const busy = preview.isPending || generate.isPending || job.isActive || curve.pending || write.busy;
  useEffect(() => {
    if (!generate.isPending && !job.isActive) generationStarting.current = false;
  }, [generate.isPending, job.isActive]);
  const blocker = useBlocker(({ nextLocation }) => {
    const generatedPath = job.job?.resultSetId ? `/builder/${job.job.resultSetId}` : undefined;
    const generatedTarget = nextLocation.pathname === generatedPath || nextLocation.pathname === navigationTarget.current;
    return (editorDirty && !(generatedTarget && generationDiscard.current)) || (curve.dirty && !generatedTarget);
  });
  useEffect(() => {
    if (blocker.state === "blocked") {
      if (window.confirm("Leave this builder and discard unsaved changes?")) blocker.proceed();
      else blocker.reset();
    }
  }, [blocker]);
  useEffect(() => {
    if (!editorDirty && !curve.dirty) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [editorDirty, curve.dirty]);
  const confirmGeneration = () => {
    if (generationStarting.current) return false;
    if (editorDirty && !window.confirm("Generate a new set and discard unsaved track and lock changes?")) return false;
    generationStarting.current = true;
    generationDiscard.current = editorDirty;
    navigationTarget.current = undefined;
    return true;
  };
  const submit = () => {
    const request = validatedInput();
    if (!request || busy) return;
    if (!confirmGeneration()) return;
    setComparison(undefined);
    preview.reset();
    generate.reset();
    setSubmitted(request.requirements);
    setSubmissionKind(jobsEnabled ? "job" : "generate");
    const started = jobsEnabled ? job.submit(request) : write.start(() => generate.mutate(request));
    if (!started) generationStarting.current = false;
  };
  const compare = () => {
    const request = validatedInput(false);
    if (!request || busy) return;
    setComparison(undefined);
    generate.reset();
    setSubmitted(request.requirements);
    setSubmissionKind("journeys");
    write.start(() => preview.mutate(request.requirements));
  };
  const stale = !!comparison && (!sameRequirements(requirements, comparison.requirements)
    || JSON.stringify(requirements.energyTargets) !== JSON.stringify(comparison.requirements.energyTargets)
    || requirements.energyProfileId !== comparison.requirements.energyProfileId || !!curve.error
    || (requirements.energyProfileId != null && comparison.profileRevision !== curve.profile?.revision));
  const saveJourney = (variant: string) => {
    const request = validatedInput();
    if (!request || !comparison || stale || busy) return;
    if (!confirmGeneration()) return;
    setSubmitted(comparison.requirements);
    setSubmissionKind("generate");
    if (!write.start(() => generate.mutate({ ...(namingEnabled ? generationName(form.name, true) : { name: request.name }), requirements: comparison.requirements, variant })))
      generationStarting.current = false;
  };
  const submissionError = submissionKind === "journeys" ? preview.error : generate.error;
  const profileError = submissionKind === "job" ? job.error : submissionError;
  const handledProfileError = useRef<unknown>(null);
  useEffect(() => {
    if (handledProfileError.current === profileError) return;
    handledProfileError.current = profileError;
    if (curve.source === "profile" && curve.profile && profileError instanceof ApiError && profileError.status === 404) {
      curve.clearProfile();
      void cache.invalidateQueries({ queryKey: [identity, "energy-profiles"] });
    }
  }, [profileError, curve.source, curve.profile, curve.clearProfile, cache, identity]);
  const outcomeNow = rediscovery.outcomeOf(editorSet?.rediscovery);
  const announcement = outcomeNow ? `${outcomeNow.applied ? "Rediscovery applied" : "Rediscovery not applied"}. ${outcomeNow.message}` : "";
  const noEligibleTracks = submissionKind === "job" ? job.noEligibleTracks
    : submissionError instanceof ApiError && submissionError.status === 422 && submissionError.code === "no_eligible_tracks";
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">FROM INSPIRATION TO YOUR NEXT SET</p>
          <h1>
            <Sparkles size={28} /> AI Set Builder
          </h1>
          <p>Shape the journey. Find the flow. Make it yours.</p>
        </div>
        <span className="pill">Personal library</span>
      </div>
      {promptEnabled && <PromptPreview territory={form.territory} onPreview={(preview) => {
        const r = preview.requirements;
        if (!r) return;
        setForm((current) => ({ ...current,
          durationMinutes: Math.round((r.durationSeconds ?? current.durationMinutes * 60) / 60),
          minBpm: r.minBpm ?? current.minBpm,
          maxBpm: r.maxBpm ?? current.maxBpm,
          genre: r.genre ?? "",
          mood: r.mood ?? "",
          hasVocals: r.hasVocals ?? null,
          energyCurve: r.energyCurve ?? current.energyCurve,
          territory: r.territory,
        }));
      }} />}
      <form
        className="builder-controls"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="generation-name">
          <Field label="Set name">
            <input
              required={!namingEnabled}
              maxLength={150}
              aria-describedby={namingEnabled ? nameHint : undefined}
              value={form.name}
              onChange={(e) => { nameTyped.current = true; setForm({ ...form, name: e.target.value }); }}
            />
          </Field>
          {namingEnabled && <small id={nameHint} className="muted caption">Leave blank to name automatically</small>}
        </div>
        <Field label="Mood">
          <input placeholder="Any mood" maxLength={100} value={form.mood}
            onChange={(e) => setForm({ ...form, mood: e.target.value })} />
        </Field>
        <Field label="Vocals">
          <select value={form.hasVocals == null ? "" : String(form.hasVocals)}
            onChange={(e) => setForm({ ...form, hasVocals: e.target.value === "" ? null : e.target.value === "true" })}>
            <option value="">No preference</option>
            <option value="true">With vocals</option>
            <option value="false">Instrumental</option>
          </select>
        </Field>
        <Field label="Genre">
          <input
            placeholder="Any genre"
            maxLength={100}
            value={form.genre}
            onChange={(e) => setForm({ ...form, genre: e.target.value })}
          />
        </Field>
        <Field label="Duration (minutes)">
          <input
            type="number"
            min={1}
            max={480}
            required
            value={form.durationMinutes}
            onChange={(e) =>
              setForm({ ...form, durationMinutes: Number(e.target.value) })
            }
          />
        </Field>
        <Field label="Minimum BPM">
          <input
            type="number"
            min={20}
            max={300}
            step="any"
            required
            value={form.minBpm}
            onChange={(e) =>
              setForm({ ...form, minBpm: Number(e.target.value) })
            }
          />
        </Field>
        <Field label="Maximum BPM">
          <input
            type="number"
            min={20}
            max={300}
            step="any"
            required
            value={form.maxBpm}
            onChange={(e) =>
              setForm({ ...form, maxBpm: Number(e.target.value) })
            }
          />
        </Field>
        <Field label="Energy curve">
          <select
            value={form.energyCurve}
            onChange={(e) =>
              setForm({
                ...form,
                energyCurve: e.target.value as typeof form.energyCurve,
              })
            }
          >
            <option value="gradualBuild">Progressive build</option>
            <option value="wave">Wave</option>
            <option value="peakAndCooldown">Peak & cooldown</option>
            <option value="highEnergy">High energy</option>
            <option value="warmUp">Warm-up</option>
          </select>
        </Field>
        <Field label="Territory">
          <input
            value={form.territory}
            pattern="[A-Z]{2}"
            required
            maxLength={2}
            onChange={(e) =>
              setForm({ ...form, territory: e.target.value.toUpperCase() })
            }
          />
        </Field>
        <button className="primary" disabled={busy}>
          <Sparkles size={17} />
          {generate.isPending || job.isActive
            ? "Building your set…"
            : id
              ? "Generate new set"
              : "Generate set"}
        </button>
        {journeysEnabled && <button type="button" className="compare-journeys" disabled={busy} onClick={compare}>
          {preview.isPending ? "Comparing…" : "Compare 3 journeys"}
        </button>}
        {rediscoveryEnabled && <RediscoveryControls value={rediscoveryPref} onChange={setRediscoveryPref} disabled={busy} />}
      </form>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div>
      <CurveControls curve={curve} customEnabled={customEnabled} profilesEnabled={profilesEnabled} busy={busy}
        presetChanged={(energyCurve) => setForm((current) => ({ ...current, energyCurve }))} />
      <p className="muted caption">
        Track selection uses BPM, key, energy and your constraints. Generating a
        set saves its first version.
      </p>
      {validation && (
        <p className="error" role="alert">
          {validation}
        </p>
      )}
      <Failure error={generate.error} />
      <Failure error={preview.error} />
      <Failure error={job.error} />
      {eligibilityEnabled && noEligibleTracks && submitted && <EligibilityPanel requirements={rediscovery.withoutMember(submitted)}
        profileUnavailable={() => {
          if (curve.profile?.id === submitted.energyProfileId) {
            curve.clearProfile(); void cache.invalidateQueries({ queryKey: [identity, "energy-profiles"] });
          }
        }}
        clear={(filter) => setForm((current) => ({ ...current, [filter === "vocals" ? "hasVocals" : filter]: filter === "vocals" ? null : "" }))} />}
      {journeysEnabled && comparison && <JourneyOptions drafts={comparison.data.drafts ?? []} stale={stale}
        busy={busy} saving={generate.isPending ? generate.variables?.variant : undefined} save={saveJourney} />}
      {jobsEnabled && job.job && <section className="explanation" aria-live="polite">
        <h2>Generation job</h2>
        <p>Status: {job.job.status ?? "queued"} · Progress: {job.job.progress ?? 0}%</p>
        {job.failureMessage && <p className="error" role="alert">{job.failureMessage}</p>}
        {job.timedOut && <p role="status">Still running; check Recent jobs on the dashboard.</p>}
        {job.notice && <p role="status">{job.notice}</p>}
        {job.canCancel && !job.timedOut && <button onClick={() => job.cancel()}>Cancel job</button>}
      </section>}
      {result.error instanceof ApiError && result.error.status === 404
        ? <p className="error" role="alert">This set no longer exists. <Link to="/sets">Saved sets</Link></p>
        : <Failure error={result.error} retry={() => void reload()} />}
      {externalChange && <div className="notice" role="alert">This set changed elsewhere.
        <button disabled={busy} onClick={() => void reload()}>Reload latest data</button></div>}
      {id && result.isPending && <Loading />}
      {editorSet && editorSet.id === id ? <>
        <div className="section-heading set-title">
          <h2>{editorSet.name}</h2>
          {namingEnabled && <RenameSet key={editorSet.id} set={editorSet} disabled={busy} reload={() => void reload()} />}
        </div>
        <SetEditor
          key={`${editorSet.id}:${editorSet.version}`}
          value={editorSet}
          requirements={requirements}
          generating={busy}
          curveError={curve.error}
          rediscoveryInvalid={rediscoveryInvalid}
          dirtyChanged={dirtyChanged}
          curveSaved={curve.acceptDraft}
          acceptSet={adopt}
          profileUnavailable={() => { curve.clearProfile(); void cache.invalidateQueries({ queryKey: [identity, "energy-profiles"] }); }}
          reload={() => void reload()}
        />
      </> : (
        !id && (
          <Empty title="Every great set starts with a direction">
            Choose your constraints above. Tracks need BPM and energy metadata
            to be considered for a set.
          </Empty>
        )
      )}
    </>
  );
}

function SetEditor({
  value,
  requirements,
  generating,
  curveError,
  rediscoveryInvalid,
  dirtyChanged,
  curveSaved,
  acceptSet,
  profileUnavailable,
  reload,
}: {
  value: DjSet;
  requirements: Requirements;
  generating: boolean;
  curveError: string;
  rediscoveryInvalid: boolean;
  dirtyChanged: (dirty: boolean) => void;
  curveSaved: () => void;
  acceptSet: (set: DjSet, source?: SetSource) => void;
  profileUnavailable: () => void;
  reload: () => void;
}) {
  const { api, identity } = useSession();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const write = useSetWrite();
  const [tracks, setTracks] = useState(value.tracks ?? []);
  const [tab, setTab] = useState<AnalysisTab>("preview");
  const tabIdBase = useId();
  const [active, setActive] = useState(0);
  const [history, setHistory] = useState<number>();
  const [search, setSearch] = useState("");
  const [suggesting, setSuggesting] = useState<{ index: number; tracks: SetTrack[] }>();
  const capabilities = useCapabilities();
  const alternativesEnabled = !!capabilities.data?.enabledFeatures?.includes("setAlternatives");
  const exportEnabled = !!capabilities.data?.enabledFeatures?.includes("djSoftwareExport");
  const deletionEnabled = !!capabilities.data?.enabledFeatures?.includes("setDeletion");
  const healthEnabled = !!capabilities.data?.enabledFeatures?.includes("setHealth");
  const health = useQuery({
    queryKey: [identity, "set-health", value.id, value.revision, history],
    queryFn: ({ signal }) => api.setHealth(value.id!, history, signal),
    enabled: healthEnabled,
  });
  const exporting = useIsMutating({ mutationKey: [identity, "export-set", value.id] }) > 0;
  const versions = useQuery({
    queryKey: [identity, "versions", value.id],
    queryFn: ({ signal }) => api.versions(value.id!, signal),
  });
  const historical = useQuery({
    queryKey: [identity, "version", value.id, history],
    queryFn: ({ signal }) => api.version(value.id!, history!, signal),
    enabled: history != null,
  });
  const candidates = useQuery({
    queryKey: [identity, "tracks", "add-to-set", search],
    queryFn: ({ signal }) => api.tracks({ search, pageSize: 10 }, signal),
    enabled: search.length >= 2,
  });
  const changed = JSON.stringify(tracks) !== JSON.stringify(value.tracks ?? []);
  useEffect(() => {
    dirtyChanged(changed);
    return () => dirtyChanged(false);
  }, [changed, tracks, dirtyChanged]);
  const accept = async (updated: DjSet, source: SetSource = "external") => {
    const key = [identity, "set", value.id];
    await cache.cancelQueries({ queryKey: key });
    acceptSet(updated, source);
    if (source === "approve") {
      cache.setQueryData<DjSet>(key, (cached) => cached && reconcileSet(cached, updated, false, "approve").set);
    } else cache.setQueryData(key, updated);
    await Promise.all([
      cache.invalidateQueries({ queryKey: [identity, "sets"] }),
      cache.invalidateQueries({ queryKey: [identity, "versions", value.id] }),
      ...(source === "approve" ? [cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: [identity, "version", value.id] })] : []),
    ]);
  };
  const save = useMutation({
    mutationKey: [...write.key, "save", value.id],
    mutationFn: () =>
      api.editSet(value.id!, {
        expectedRevision: value.revision!,
        orderedTrackIds: tracks.map((t) => t.trackId!),
        lockedTrackIds: tracks.filter((t) => t.isLocked).map((t) => t.trackId!),
      }),
    onSuccess: async (updated) => { setTracks(updated.tracks ?? []); await accept(updated, "save"); },
    onSettled: write.finish,
  });
  const regenerate = useMutation({
    mutationKey: [...write.key, "regenerate", value.id],
    mutationFn: () =>
      api.regenerateSet(value.id!, {
        expectedRevision: value.revision!,
        requirements,
      }),
    onSuccess: async (updated) => { curveSaved(); setTracks(updated.tracks ?? []); await accept(updated, "regenerate"); },
    onSettled: write.finish,
    onError: (error) => {
      if (requirements.energyProfileId && error instanceof ApiError && error.status === 404) profileUnavailable();
    },
  });
  const busy = save.isPending || regenerate.isPending || exporting || generating || write.busy;
  const mutationError = save.error || regenerate.error;
  const displayed = history != null ? (historical.data?.tracks ?? []) : tracks;
  // The version on screen: its own outcome and stored preference only. A manually edited version has the preference but no outcome.
  const shown = history != null ? historical.data : value;
  const shownOutcome = rediscovery.outcomeOf(shown?.rediscovery);
  const selected = displayed[active] ?? displayed[0];
  const suggestionsHint = history != null ? "View the latest version to get suggestions"
    : changed ? "Save or discard changes to get suggestions"
    : busy ? "Wait for the set to finish saving or regenerating" : "";
  const healthData = healthEnabled && !health.error && health.data?.setId === value.id
    && health.data?.version === (history ?? value.version) ? health.data : undefined;
  const suggest = (index: number) => { setActive(index); setSuggesting({ index, tracks }); };
  const move = (index: number, step: number) =>
    setTracks((previous) => {
      const next = [...previous];
      const target = index + step;
      if (!next[index] || !next[target]) return previous;
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  return (
    <div className="builder-layout">
      <section className="set-main">
        <div className="section-heading">
          <div>
            <p>
              {displayed.length} tracks ·{" "}
              {duration(
                displayed.reduce((sum, t) => sum + (t.durationSeconds ?? 0), 0),
              )}{" "}
              · Version {history ?? value.version}
              {changed && history == null ? " · Unsaved changes" : ""}
              {" · "}{value.status ?? "draft"}{" · Approved version: "}{value.approvedVersion ?? "none"}
            </p>
          </div>
          <select
            aria-label="Set version"
            value={history ?? ""}
            disabled={changed || busy}
            onChange={(e) => {
              setHistory(e.target.value ? Number(e.target.value) : undefined);
              setActive(0);
              setSuggesting(undefined);
            }}
          >
            <option value="">Latest version</option>
            {versions.data?.map((v) => (
              <option key={v.version} value={v.version}>
                Version {v.version} · {v.status ?? "draft"}
              </option>
            ))}
          </select>
        </div>
        <Failure error={versions.error} />
        <ApprovalControls set={value}
          version={versions.data?.find((v) => v.version === (history ?? value.version))}
          disabled={changed || busy} onApproved={(updated) => accept(updated, "approve")} reload={reload} />
        {exportEnabled && <ExportControls key={history ?? "default"} set={value}
          version={history} changed={changed} busy={busy} />}
        {deletionEnabled && <DeleteSetButton set={value} disabled={changed || busy}
          onDeleted={() => navigate("/sets")} />}
        <Failure error={historical.error} />
        {history != null && historical.isPending && <Loading />}
        {healthEnabled && <SetHealthPanel data={healthData} error={health.error} pending={health.isPending}
          retry={() => void health.refetch()} changed={changed} tracks={displayed}
          suggestionsHint={suggestionsHint} alternativesEnabled={alternativesEnabled} suggest={suggest} />}
        {shownOutcome ? <RediscoveryOutcome outcome={shownOutcome} />
          : shown?.requirements?.rediscovery ? <RediscoveryNoExplanation /> : null}
        <AnalysisTabs tab={tab} select={setTab} idBase={tabIdBase} />
        {(history != null ? historical.data?.warnings : value.warnings)?.map(
          (w) => (
            <p key={w} className="notice">
              {w}
            </p>
          ),
        )}
        {history == null && (
          <div className="toolbar compact">
            <button
              className="primary"
              disabled={!changed || busy || tracks.length === 0}
              onClick={() => { if (!busy) write.start(() => save.mutate()); }}
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </button>
            <button
              disabled={
                changed ||
                !!curveError ||
                rediscoveryInvalid ||
                busy ||
                !setInput.safeParse({
                  name: value.name,
                  durationMinutes: (requirements.durationSeconds ?? 0) / 60,
                  ...requirements,
                  genre: requirements.genre ?? "",
                }).success
              }
              onClick={() => { if (!busy) write.start(() => regenerate.mutate()); }}
            >
              {regenerate.isPending ? "Regenerating…" : "Regenerate unlocked"}
            </button>
            {changed && (
              <button
                disabled={busy}
                onClick={() => { setTracks(value.tracks ?? []); setSuggesting(undefined); }}
              >
                Discard changes
              </button>
            )}
          </div>
        )}
        {mutationError instanceof ApiError && mutationError.status === 409
          ? <div className="error" role="alert">{mutationError.message}
            <button disabled={busy} onClick={reload}>Reload latest data</button></div>
          : <Failure error={mutationError} retry={reload} />}
        <div id={`${tabIdBase}-panel`} role="tabpanel" aria-labelledby={`${tabIdBase}-${tab}`}>
          {tab === "preview" ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Track</th>
                    <th>BPM</th>
                    <th>Key</th>
                    <th>Energy</th>
                    <th>Compatibility</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((t, i) => (
                    <tr
                      key={t.trackId}
                      className={
                        selected?.trackId === t.trackId ? "active-row" : ""
                      }
                    >
                      <td>{String(i + 1).padStart(2, "0")}</td>
                      <td>
                        <button
                          className="track-link"
                          onClick={() => { setActive(i); setSuggesting(undefined); }}
                        >
                          <Artwork title={t.title} />
                          <span>
                            <strong>{t.title}</strong>
                            <small>{t.artist}</small>
                            <RediscoveryBadge category={t.rediscovery} />
                          </span>
                        </button>
                      </td>
                      <td>{t.bpm ?? "—"}</td>
                      <td>
                        <span className="key-badge">{t.musicalKey ?? "—"}</span>
                      </td>
                      <td>{t.energy ?? "—"}</td>
                      <td>
                        {changed && history == null
                          ? "Pending save"
                          : t.compatibility == null
                            ? "—"
                            : `${Math.round(t.compatibility * 100)}%`}
                      </td>
                      <td>
                        <div className="row-actions">
                          {alternativesEnabled && <button
                            aria-label={`Suggest alternatives for ${t.title}`}
                            title={suggestionsHint || (t.isLocked ? "Unlock this track to get suggestions" : "Suggest alternatives")}
                            disabled={!!suggestionsHint || !!t.isLocked}
                            onClick={() => suggest(i)}
                          ><Sparkles size={14} /></button>}
                          {history == null && (
                            <>
                              <button
                                aria-label={`Move ${t.title} up`}
                                disabled={busy || i === 0}
                                onClick={() => move(i, -1)}
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                aria-label={`Move ${t.title} down`}
                                disabled={busy || i === tracks.length - 1}
                                onClick={() => move(i, 1)}
                              >
                                <ArrowDown size={14} />
                              </button>
                              <button
                                aria-label={`${t.isLocked ? "Unlock" : "Lock"} ${t.title}`}
                                disabled={busy}
                                onClick={() =>
                                  setTracks((previous) =>
                                    previous.map((v, index) =>
                                      index === i
                                        ? { ...v, isLocked: !v.isLocked }
                                        : v,
                                    ),
                                  )
                                }
                              >
                                {t.isLocked ? (
                                  <LockKeyhole size={14} />
                                ) : (
                                  <LockKeyholeOpen size={14} />
                                )}
                              </button>
                              <button
                                aria-label={`Remove ${t.title} from set`}
                                disabled={busy || tracks.length <= 1}
                                onClick={() =>
                                  setTracks((previous) =>
                                    previous.filter((_, index) => index !== i),
                                  )
                                }
                              >
                                <X size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <MetadataChart tracks={displayed} kind={tab} health={changed ? undefined : healthData}
              curve={(history != null ? historical.data?.requirements : value.requirements)?.energyCurve}
              energyTargets={(history != null ? historical.data?.requirements : value.requirements)?.energyTargets} />
          )}
        </div>
        {history == null && (
          <div className="add-track">
            <Field label="Add or replace a track">
              <input
                placeholder="Search your library (2+ characters)"
                value={search}
                maxLength={200}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
            <Failure error={candidates.error} />
            {search.length >= 2 &&
              candidates.data?.items
                ?.filter((t) => !tracks.some((v) => v.trackId === t.id))
                .map((t) => (
                  <button
                    key={t.id}
                    disabled={busy || tracks.length >= 200}
                    onClick={() => {
                      setTracks((previous) => [
                        ...previous,
                        {
                          trackId: t.id,
                          title: t.title,
                          artist: t.artist,
                          durationSeconds: t.durationSeconds,
                          bpm: t.bpm,
                          musicalKey: t.musicalKey,
                          energy: t.energy,
                          isLocked: false,
                          reasons: [],
                        },
                      ]);
                      setSearch("");
                    }}
                  >
                    {t.artist} — {t.title} · Add
                  </button>
                ))}
            <p className="muted caption">
              To replace a track, add its replacement and remove the original.
              Saving validates the updated order against your set requirements.
            </p>
          </div>
        )}
      </section>
      <aside className="track-panel">
        <p className="eyebrow">IN THE SPOTLIGHT</p>
        {alternativesEnabled && !suggestionsHint && suggesting?.tracks === tracks
          && suggesting.index === active && selected && !selected.isLocked && <AlternativesPanel
            id={value.id!} revision={value.revision} version={value.version}
            position={selected.position ?? active + 1} currentTrackId={selected.trackId}
            close={() => setSuggesting(undefined)}
            useTrack={(suggestion) => {
              setTracks((previous) => previous.map((track, index) => index === active ? {
                position: track.position,
                trackId: suggestion.trackId,
                title: suggestion.title,
                artist: suggestion.artist,
                version: suggestion.version,
                durationSeconds: suggestion.durationSeconds,
                bpm: suggestion.bpm,
                musicalKey: suggestion.musicalKey,
                energy: suggestion.energy,
                isLocked: false,
                reasons: [],
              } : track));
              setSuggesting(undefined);
            }}
          />}
        {selected ? (
          <>
            <Artwork large title={selected.title} />
            <h2>{selected.title}</h2>
            <p>{selected.artist}</p>
            <div className="stats">
              <div>
                <strong>{selected.bpm ?? "—"}</strong>
                <small>BPM</small>
              </div>
              <div>
                <strong>{selected.musicalKey ?? "—"}</strong>
                <small>KEY</small>
              </div>
              <div>
                <strong>{selected.energy ?? "—"}</strong>
                <small>ENERGY</small>
              </div>
            </div>
            <h3>Selection notes</h3>
            {changed ? (
              <p>Save your changes to refresh compatibility.</p>
            ) : (
              <ul className="reasons">
                {selected.reasons?.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
            <p className="muted caption">
              Compatibility is a planning score, not an audio transition
              measurement.
            </p>
            <span className="pill">
              Metadata only · {duration(selected.durationSeconds)}
            </span>
          </>
        ) : (
          <p>Select a track to explore its metadata.</p>
        )}
        <SetExplanation id={value.id!} disabled={changed || history != null} />
      </aside>
    </div>
  );
}
function MetadataChart({ tracks, kind, health, curve, energyTargets }: {
  tracks: SetTrack[]; kind: string; health?: SetHealth;
  curve?: components["schemas"]["SetRequirementsRequest"]["energyCurve"];
  energyTargets?: components["schemas"]["SetRequirementsRequest"]["energyTargets"];
}) {
  if (kind === "key")
    return (
      <div className="key-flow">
        {tracks.map((t, i) => (
          <div key={t.trackId}>
            <small>{i + 1}</small>
            <span className="key-badge">{t.musicalKey ?? "Unknown"}</span>
            <p>{t.title}</p>
          </div>
        ))}
      </div>
    );
  const values = tracks.map((t) => (kind === "energy" ? t.energy : t.bpm));
  const known = values.filter((v): v is number => v != null);
  const min = kind === "energy" ? 0 : Math.min(...known) - 2;
  const max = kind === "energy" ? 10 : Math.max(...known) + 2;
  const targets = kind === "energy" && health?.tracks?.length === tracks.length
    ? tracks.map((track) => health.tracks!.find((target) => target.trackId === track.trackId && target.position === track.position)?.targetEnergy)
    : [];
  const overlay = targets.length > 0 && targets.every((target) => target != null);
  return (
    <figure className="chart">
      <figcaption>
        {kind === "energy" ? "Energy" : "BPM"} across the set · metadata values
      </figcaption>
      {(overlay || (kind === "energy" && !!energyTargets?.length)) && <p className="target-legend">Target: {energyTargets?.length ? "Custom journey" : energyCurveLabels[curve ?? "gradualBuild"]}</p>}
      {known.length > 0 || overlay || (kind === "energy" && !!energyTargets?.length) ? (
        <svg
          viewBox="0 0 600 200"
          role="img"
          aria-label={`${kind} across the set; exact values${overlay ? " and target energies" : ""} are listed below`}
        >
          <line x1="20" y1="180" x2="580" y2="180" stroke="#334155" />
          {values.map((v, i) =>
            v == null ? null : (
              <g key={i}>
                <line
                  x1={20 + (i * 560) / Math.max(1, values.length - 1)}
                  x2={20 + (i * 560) / Math.max(1, values.length - 1)}
                  y1={180}
                  y2={180 - ((v - min) / Math.max(1, max - min)) * 150}
                  stroke="#9663ff"
                  strokeWidth="5"
                />
                <circle
                  cx={20 + (i * 560) / Math.max(1, values.length - 1)}
                  cy={180 - ((v - min) / Math.max(1, max - min)) * 150}
                  r="5"
                  fill="#c8acff"
                />
              </g>
            ),
          )}
          {kind === "energy" && !!energyTargets?.length ? <polyline className="target-energy" aria-label="Custom journey" fill="none" stroke="#4de0cc" strokeWidth="3" strokeDasharray="8 5"
            points={energyTargets.map((point) => `${20 + (point.at ?? 0) * 560},${180 - (point.energy ?? 0) / 10 * 150}`).join(" ")} /> : overlay && <polyline className="target-energy" fill="none" stroke="#4de0cc" strokeWidth="3" strokeDasharray="8 5"
            points={targets.map((target, i) => `${20 + (i * 560) / Math.max(1, values.length - 1)},${180 - (target! / 10) * 150}`).join(" ")} />}
        </svg>
      ) : (
        <p>No values recorded.</p>
      )}
      <ol className="chart-values">
        {tracks.map((t, i) => (
          <li key={t.trackId}>
            {t.title}: {values[i] ?? "Unknown"}
            {overlay && ` · Target energy ${targets[i]}`}
          </li>
        ))}
      </ol>
    </figure>
  );
}
