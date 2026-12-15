import Chip from "./Chip";

/**
 * A small status chip — the app's version of the web's status Tag. Since
 * 2026-12-12 (app redesign v2) it is the Chip: soft tone background, a dot,
 * strong tone text (theme/tones.js = the web's tokens). `tone`: neutral,
 * success, danger, warning, info, progress, accent, teal, orange.
 */
function StatusPill({ label, tone = "neutral", palette, style, testID }) {
  return <Chip label={label} tone={tone} palette={palette} style={style} testID={testID} />;
}

export default StatusPill;
