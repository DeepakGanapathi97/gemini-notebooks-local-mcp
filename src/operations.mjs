// The only operations the bridge will pass to the browser.
const ID = /^[A-Za-z0-9_-]{10,128}$/;
export const WRITES = new Set(['create_notebook', 'rename_notebook', 'delete_notebook']);
const ARGUMENTS = {
  list_notebooks: ['limit'],
  create_notebook: ['title'],
  rename_notebook: ['id', 'title'],
  delete_notebook: ['id', 'confirmTitle'],
};
const text = (value, name, max) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) throw new Error(`${name} must be 1–${max} characters on one line`);
  return value.trim();
};

/** Returns clean parameters, or throws a message that is safe to show. */
export function validateOperation(method, params = {}, { readOnly = false } = {}) {
  const allowed = Object.hasOwn(ARGUMENTS, method) ? ARGUMENTS[method] : null;
  if (!allowed) throw new Error('Unknown or disallowed operation');
  if (!params || typeof params !== 'object' || Array.isArray(params) || Object.keys(params).some(key => !allowed.includes(key))) throw new Error('Invalid arguments');
  if (WRITES.has(method) && readOnly) throw new Error('This installation is set to read-only.');
  if (method === 'list_notebooks') {
    const limit = params.limit ?? 100;
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error('limit must be 1–500');
    return { limit };
  }
  if (method !== 'create_notebook' && !ID.test(params.id || '')) throw new Error('A valid notebook ID is required');
  if (method === 'create_notebook') return { title: text(params.title, 'title', 200) };
  if (method === 'rename_notebook') return { id: params.id, title: text(params.title, 'title', 200) };
  return { id: params.id, confirmTitle: text(params.confirmTitle, 'confirm_title', 240) };
}
