import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useSession } from "../../core/session";

// A synchronous gate closes the interval before React renders disabled controls.
const locks = new WeakMap<QueryClient, Set<string>>();
export function useSetWrite() {
  const cache = useQueryClient();
  const { identity } = useSession();
  const key = [identity, "set-write"];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  return {
    key, busy,
    start: (submit: () => void) => {
      const held = locks.get(cache) ?? new Set<string>();
      if (held.has(identity) || cache.isMutating({ mutationKey: key })) return false;
      locks.set(cache, held); held.add(identity);
      try { submit(); } catch (error) { held.delete(identity); throw error; }
      return true;
    },
    finish: () => { locks.get(cache)?.delete(identity); },
  };
}
