import Button from "./Button";

/**
 * The navy submit button. `loading` shows a small spinner beside the label
 * AND disables the button — that is the double-submit guard, the same one
 * the web's `auth-submit-button` carries (§7.59): a second tap during a
 * request does nothing. The label stays readable while the request runs, so
 * the button still says what it is doing.
 *
 * `icon` (2026-12-08): an Ionicons name drawn before the label, so the
 * button makes sense without reading it. Every main action carries one.
 *
 * 2026-12-11 (redesign B1): the primary look of the one shared Button —
 * 56dp, or 64dp with size="large" (the shift card's Check in / Check out).
 */
function PrimaryButton({ title, icon, onPress, loading = false, disabled = false, size, testID, style }) {
  return (
    <Button
      title={title}
      icon={icon}
      onPress={onPress}
      loading={loading}
      disabled={disabled}
      variant="primary"
      size={size === "large" ? "xl" : "lg"}
      testID={testID}
      style={style}
    />
  );
}

export default PrimaryButton;
