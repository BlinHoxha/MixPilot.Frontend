import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DjSet } from "@mixpilot/api-client";
import { useSession } from "../../core/session";
import { Failure } from "../../components/ui";

export function DeleteSetButton({ set, disabled, onDeleted }: {
  set: Pick<DjSet, "id" | "name" | "revision">;
  disabled?: boolean;
  onDeleted?: () => void;
}) {
  const { api, identity } = useSession();
  const cache = useQueryClient();
  const remove = useMutation({
    mutationKey: [identity, "delete-set", set.id],
    mutationFn: () => api.deleteSet(set.id!, set.revision!),
    onSuccess: async () => {
      onDeleted?.();
      cache.removeQueries({ queryKey: [identity, "set", set.id], type: "inactive" });
      await Promise.all([
        cache.invalidateQueries({ queryKey: [identity, "sets"] }),
        cache.invalidateQueries({ queryKey: [identity, "jobs"] }),
      ]);
    },
  });
  return <div className="set-deletion">
    <button className="danger" disabled={disabled || remove.isPending || set.revision == null}
      onClick={() => {
        if (window.confirm(`Delete “${set.name}” and all its saved versions?`)) remove.mutate();
      }}>{remove.isPending ? "Deleting…" : "Delete set"}</button>
    <Failure error={remove.error} retry={remove.error ? () => {
      void cache.invalidateQueries({ queryKey: [identity, "sets"] });
      void cache.invalidateQueries({ queryKey: [identity, "set", set.id] });
    } : undefined} />
  </div>;
}
