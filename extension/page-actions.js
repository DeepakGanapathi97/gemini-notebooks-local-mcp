// Executed by chrome.scripting in the isolated world; must stay self-contained.
// It only uses the dashboard's own buttons. Class names and element structure
// are matched instead of labels, so it does not depend on the display language.
export async function runPageAction(action, params) {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const waitFor = async (probe, what, ms = 6000) => {
    const end = Date.now() + ms;
    for (;;) {
      const value = probe();
      if (value) return value;
      if (Date.now() > end) throw new Error(`Timed out waiting for ${what}.`);
      await sleep(100);
    }
  };
  const idOf = link => {
    try {
      const url = new URL(link.getAttribute('href'), location.href);
      return url.origin === location.origin ? url.pathname.match(/\/notebook\/([A-Za-z0-9_-]{10,128})(?:\/|$)/)?.[1] || null : null;
    } catch { return null; }
  };
  const links = root => [...root.querySelectorAll('a[href*="/notebook/"]')];
  const dialogs = () => [...document.querySelectorAll('mat-dialog-container,[role="dialog"]')].filter(visible);
  // `submitted` tells the caller whether Google may already have acted.
  let submitted = false, opened = null;

  async function openMenuItem(id, itemClass) {
    const link = links(document).find(el => visible(el) && idOf(el) === id);
    if (!link) throw new Error('That notebook is not visible on the dashboard.');
    let card = link.parentElement, button = null;
    while (card && card !== document.body) {
      if (links(card).some(el => idOf(el) && idOf(el) !== id)) break;
      button = card.querySelector('button[aria-haspopup="menu"]');
      if (button) break;
      card = card.parentElement;
    }
    if (!button) throw new Error('No actions menu was found for that notebook. Google may have changed the page.');
    button.click();
    // aria-controls ties the open menu to this card, never to a neighbour.
    const menu = await waitFor(() => {
      const panel = document.getElementById(button.getAttribute('aria-controls') || '');
      return visible(panel) ? panel : null;
    }, "the notebook's menu");
    const item = menu.querySelector(`.${itemClass}`);
    if (!item || item.disabled) {
      document.querySelector('.cdk-overlay-backdrop')?.click();
      throw new Error('This notebook does not offer that action. It may be shared with you rather than owned by you.');
    }
    item.click();
    opened = await waitFor(() => dialogs()[0], 'the notebook dialog');
    return opened;
  }

  try {
    if (dialogs().length) throw new Error('A dialog is already open on the dashboard. Close it and try again.');
    if (action === 'create') {
      const isNew = el => /^new notebook$/i.test(el.getAttribute('aria-label') || '')
        || [...el.querySelectorAll('mat-icon')].some(icon => /^(add|add_2)$/.test(icon.textContent.trim()));
      const buttons = [...document.querySelectorAll('button')].filter(el => visible(el) && !el.disabled && isNew(el));
      if (buttons.length !== 1) throw new Error('The New notebook button could not be identified.');
      submitted = true;
      buttons[0].click();
    } else if (action === 'rename') {
      const dialog = await openMenuItem(params.id, 'edit-button');
      const input = await waitFor(() => dialog.querySelector('input.title-input'), 'the title field');
      // The dialog's buttons are drawn a moment after its fields.
      const save = await waitFor(() => dialog.querySelector('button[type="submit"]'), 'the Save button');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, params.title);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await waitFor(() => !save.disabled, 'the Save button');
      submitted = true;
      save.click();
      await waitFor(() => !dialogs().length, 'the title to save', 10000);
    } else if (action === 'delete') {
      const dialog = await openMenuItem(params.id, 'delete-button');
      const shown = () => [...dialog.querySelectorAll('button')].filter(visible);
      await waitFor(() => shown().length >= 2, 'the delete confirmation');
      const buttons = shown();
      if (buttons.length !== 2 || dialog.querySelector('input,textarea')) throw new Error('The delete confirmation looks different than expected, so nothing was deleted.');
      submitted = true;
      buttons[1].click();
      await waitFor(() => !dialogs().length, 'the deletion to finish', 10000);
    } else throw new Error('Operation is not allowed.');
    return { ok: true };
  } catch (error) {
    if (!submitted) {
      // Leave the page as it was found: dismiss a dialog this call opened.
      if (opened && visible(opened)) {
        const cancel = await waitFor(() => [...opened.querySelectorAll('button')].find(visible), 'Cancel', 2000).catch(() => null);
        cancel?.click();
      }
    }
    return { ok: false, submitted, error: String(error?.message || error).slice(0, 200) };
  }
}
