/**
 * `form.validateFields()` for a modal's OK button: the values, or `null` when
 * a field is invalid. AntD already shows the inline error under the field, so
 * the caller only has to stop — awaiting `validateFields()` bare left an
 * uncaught rejection behind on every incomplete submit (2026-12-03).
 *
 * Anything that is not a validation failure still throws.
 */
export async function validatedValues(form) {
  try {
    return await form.validateFields();
  } catch (error) {
    if (error && Array.isArray(error.errorFields)) {
      return null;
    }
    throw error;
  }
}
