import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { live, tokens } from "@mixpilot/shared";
import type { LiveSession, TrackRef } from "@mixpilot/shared";
import { api, nativeIdentity } from "../../src/session";
import { NativeError, styles } from "../../src/ui";

function Metadata({ track }: { track: TrackRef }) {
  return <Text style={styles.badge}>{track.bpm ?? "—"} BPM · {track.musicalKey ?? "Unknown key"} · Energy {track.energy ?? "—"}</Text>;
}
export default function LiveScreen() {
  const capabilities = useQuery({ queryKey: [nativeIdentity, "capabilities"],
    queryFn: ({ signal }) => api.capabilities(signal) });
  if (capabilities.isPending) return <ActivityIndicator color={tokens.accent} />;
  if (capabilities.error) return <NativeError error={capabilities.error} retry={() => void capabilities.refetch()} />;
  if (!capabilities.data?.enabledFeatures?.includes("liveNextTrack"))
    return <View style={styles.screen}><Text style={styles.text}>Live next-track suggestions are not available.</Text></View>;
  return <LiveSessionScreen />;
}
function LiveSessionScreen() {
  const [state, setState] = useState<LiveSession>(live.reset);
  const [windowText, setWindowText] = useState("6");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const tracks = useQuery({
    queryKey: [nativeIdentity, "live-search", debounced],
    queryFn: ({ signal }) => api.tracks({ search: debounced, pageSize: 20 }, signal),
    enabled: !!debounced.trim() && search === debounced,
  });
  const request = live.toRequest(state);
  const validTerritory = /^[A-Z]{2}$/.test(state.territory);
  const suggestions = useQuery({
    queryKey: [nativeIdentity, "live-next", request],
    queryFn: ({ signal }) => api.liveNext(request!, signal),
    enabled: !!request && validTerritory,
    staleTime: 0,
  });
  const fallbackNotice = live.directionFallbackNotice(suggestions.data?.energyDirection, suggestions.data?.directionFallback);
  return <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
    <Text style={styles.title}>Now playing</Text>
    <TextInput accessibilityLabel="Search now playing" placeholder="Search tracks or artists" placeholderTextColor={tokens.muted}
      style={styles.input} value={search} maxLength={200} onChangeText={setSearch} />
    {!!search.trim() && <>
      {(search !== debounced || tracks.isFetching) && <ActivityIndicator color={tokens.accent} />}
      {tracks.error && <NativeError error={tracks.error} retry={() => void tracks.refetch()} />}
      {search === debounced && tracks.data?.items?.map((track) => <Pressable key={track.id} style={styles.card}
        accessibilityRole="button" accessibilityLabel={`Select ${track.title}`} onPress={() => {
          setState((previous) => live.start({ trackId: track.id!, title: track.title ?? "Untitled",
            artist: track.artist ?? "Unknown artist", bpm: track.bpm, musicalKey: track.musicalKey, energy: track.energy }, previous));
          setSearch("");
        }}><Text style={styles.text}>{track.title}</Text><Text style={styles.muted}>{track.artist}</Text></Pressable>)}
      {search === debounced && tracks.isSuccess && !tracks.data.items?.length && <Text style={styles.muted}>No matching tracks.</Text>}
    </>}
    {state.current && <View style={styles.card}>
      <Text style={styles.title}>{state.current.title}</Text><Text style={styles.text}>{state.current.artist}</Text>
      <Metadata track={state.current} />
    </View>}
    <Pressable style={styles.button} accessibilityRole="button" onPress={() => { setState(live.reset()); setWindowText("6"); setSearch(""); }}>
      <Text style={styles.text}>Start over</Text>
    </Pressable>
    <Text style={styles.title}>Energy direction</Text>
    {([["up", "Energy up"], ["hold", "Hold energy"], ["down", "Energy down"]] as const).map(([direction, label]) =>
      <Pressable key={direction} accessibilityRole="button" accessibilityState={{ selected: state.direction === direction }}
        style={[styles.button, state.direction === direction && { borderWidth: 2, borderColor: tokens.accent }]}
        onPress={() => setState((previous) => live.setDirection(previous, direction))}><Text style={styles.text}>{label}</Text></Pressable>)}
    <Text style={styles.text}>BPM window</Text>
    <TextInput accessibilityLabel="BPM window" style={styles.input} keyboardType="decimal-pad" value={windowText}
      onChangeText={(value) => {
        setWindowText(value);
        if (value.trim() && Number.isFinite(Number(value))) setState((previous) => live.setWindow(previous, Number(value)));
      }} onBlur={() => setWindowText(String(state.bpmWindow))} />
    <Text style={styles.text}>Genre</Text>
    <TextInput accessibilityLabel="Genre" style={styles.input} value={state.genre} maxLength={100}
      onChangeText={(genre) => setState((previous) => ({ ...previous, genre }))} />
    <Text style={styles.text}>Territory</Text>
    <TextInput accessibilityLabel="Territory" style={styles.input} value={state.territory} maxLength={2} autoCapitalize="characters"
      onChangeText={(territory) => setState((previous) => ({ ...previous, territory: territory.toUpperCase() }))} />
    {!validTerritory && <Text accessibilityRole="alert" style={styles.muted}>Territory must be two uppercase letters.</Text>}
    {state.current && <>
      <Text style={styles.title}>Next tracks</Text>
      {suggestions.isFetching && <ActivityIndicator color={tokens.accent} />}
      {suggestions.error && <NativeError error={suggestions.error} retry={() => void suggestions.refetch()} />}
      {validTerritory && !suggestions.error && suggestions.data && <>
        {fallbackNotice && <Text accessibilityLiveRegion="polite" style={styles.muted}>{fallbackNotice}</Text>}
        <Text style={styles.muted}>{suggestions.data.eligibleCount ?? 0} eligible tracks</Text>
        {!suggestions.data.items?.length && <Text style={styles.muted}>No tracks fit. Widen the BPM window or clear the genre.</Text>}
        {suggestions.data.items?.map((item) => <View key={item.trackId} style={styles.card}>
          <Text style={styles.title}>{item.title}</Text><Text style={styles.muted}>{item.artist}</Text>
          <Metadata track={{ ...item, trackId: item.trackId!, title: item.title ?? "Untitled", artist: item.artist ?? "Unknown artist" }} />
          {item.reasons?.map((reason, index) => <Text key={index} style={styles.muted}>{reason}</Text>)}
          <Pressable accessibilityRole="button" accessibilityLabel={`Play next ${item.title}`} style={styles.button}
            disabled={suggestions.isFetching} accessibilityState={{ disabled: suggestions.isFetching }}
            onPress={() => setState((previous) => live.playNext(previous, { ...item, trackId: item.trackId!,
              title: item.title ?? "Untitled", artist: item.artist ?? "Unknown artist" }))}><Text style={styles.text}>Play next</Text></Pressable>
        </View>)}
      </>}
    </>}
    <Text style={styles.title}>Played</Text>
    {state.played.map((track, index) => <Text key={`${track.trackId}-${index}`} style={styles.muted}>{index + 1}. {track.artist} — {track.title}</Text>)}
    <Pressable accessibilityRole="button" style={[styles.button, !state.played.length && { opacity: 0.45 }]}
      disabled={!state.played.length} accessibilityState={{ disabled: !state.played.length }} onPress={() => setState(live.undo)}>
      <Text style={styles.text}>Undo last</Text>
    </Pressable>
  </ScrollView>;
}
