import { useEffect, useState } from "react";
import { sound, onSound } from "../lib/sound";
import { isMuted, setMuted, onMute, muteStyle, muteLabel, MUTE_ICON } from "../lib/soundgate";

// One chart's mute (the header's Sound on/off, scoped to this chart; remembered per chart). Shown only while sound is on.
export function MuteButton({ id, name }: { id: string; name: string }) {
  const [on, setOn] = useState(sound.on), [m, setM] = useState(() => isMuted(id));
  useEffect(() => onSound(setOn) as unknown as () => void, []);
  useEffect(() => { setM(isMuted(id)); return onMute((i, v) => { if (i === id) setM(v); }); }, [id]);
  useEffect(muteStyle, []);
  if (!on) return null;
  return <button type="button" className="cr-snd" aria-pressed={m} aria-label={muteLabel(m, name)} title={muteLabel(m, name)} onClick={() => setMuted(id, !m)}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: m ? MUTE_ICON.off : MUTE_ICON.on }} /></button>;
}
