import { test, expect, type Page } from '@playwright/test';
const editor = (page: Page) => page.getByRole('textbox', { name: 'Opening Sentence' });
const result = (page: Page) => page.getByTestId('result');
const chips = (page: Page) => editor(page).locator('[data-template-key]');
async function clear(page: Page) { await page.getByRole('button', { name: 'Clear', exact: true }).click(); await editor(page).click(); }
async function setText(page: Page, text: string) {
  await clear(page);
  await editor(page).pressSequentially(text);
}
async function paste(page: Page, text: string, html?: string) {
  await editor(page).evaluate((element, data) => {
    const clipboardData = new DataTransfer(); clipboardData.setData('text/plain', data.text);
    if (data.html) clipboardData.setData('text/html', data.html);
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, { text, html });
}
async function insert(page: Page, label = 'Company Name') { await page.getByRole('button', { name: label, exact: true }).click(); }
test.beforeEach(async ({ page }) => { await page.goto('/'); await expect(editor(page)).toBeVisible(); });

test('initial controlled value and React key label', async ({ page }) => {
  await expect(result(page)).toHaveText('Hi, my name is [agentName]!');
  await expect(chips(page)).toHaveCount(1); await expect(chips(page)).toHaveText('Agent Name');
});
test('typing known keys recognizes them and keeps following text', async ({ page }) => {
  await setText(page, 'Hello [agentName]! tail');
  await expect(result(page)).toHaveText('Hello [agentName]! tail'); await expect(chips(page)).toHaveCount(1);
});
test('unknown and incomplete keys and brackets remain literal', async ({ page }) => {
  const text = '[unknown] [agentName [ ] end]'; await setText(page, text);
  await expect(result(page)).toHaveText(text); await expect(chips(page)).toHaveCount(0);
});
test('adjacent typed and inserted keys', async ({ page }) => {
  await setText(page, '[agentName][companyName]'); await insert(page); await insert(page, 'Agent Name');
  await expect(result(page)).toHaveText('[agentName][companyName][companyName][agentName]');
  await expect(chips(page)).toHaveCount(4);
});
test('original regression: Shift Enter, key, Backspace', async ({ page }) => {
  await setText(page, 'Hello'); await editor(page).press('Shift+Enter'); await insert(page);
  await expect(result(page)).toHaveText('Hello\n[companyName]');
  await editor(page).press('Backspace'); await expect(result(page)).toHaveText('Hello\n');
  await expect(chips(page)).toHaveCount(0);
});
test('original regression: remove trailing text then key', async ({ page }) => {
  await setText(page, 'Hello'); await editor(page).press('Shift+Enter'); await insert(page);
  await editor(page).pressSequentially('tail');
  for (let i = 0; i < 5; i++) await editor(page).press('Backspace');
  await expect(result(page)).toHaveText('Hello\n'); await expect(chips(page)).toHaveCount(0);
});
test('Enter line with text and atom deletes atom only', async ({ page }) => {
  await setText(page, 'First'); await editor(page).press('Enter'); await editor(page).pressSequentially('Second');
  await insert(page); await editor(page).press('Backspace');
  await expect(result(page)).toHaveText('First\nSecond');
});
test('consecutive empty lines are preserved', async ({ page }) => {
  await setText(page, 'A'); await editor(page).press('Shift+Enter'); await editor(page).press('Shift+Enter');
  await editor(page).press('Shift+Enter'); await editor(page).pressSequentially('B');
  await expect(result(page)).toHaveText('A\n\n\nB');
});
test('forward Delete removes a whole key', async ({ page }) => {
  await setText(page, '[agentName]end'); await editor(page).press('Control+Home'); await editor(page).press('Delete');
  await expect(result(page)).toHaveText('end'); await expect(chips(page)).toHaveCount(0);
});
test('repeated Backspace removes adjacent atoms', async ({ page }) => {
  await clear(page); await insert(page); await insert(page); await insert(page);
  for (let i = 0; i < 3; i++) await editor(page).press('Backspace');
  await expect(result(page)).toHaveText(''); await expect(chips(page)).toHaveCount(0);
});
test('insertion at middle retains suffix and caret', async ({ page }) => {
  await setText(page, 'abcd'); await editor(page).press('ArrowLeft'); await editor(page).press('ArrowLeft');
  await insert(page); await editor(page).pressSequentially('X');
  await expect(result(page)).toHaveText('ab[companyName]Xcd');
});
test('button replaces selected text', async ({ page }) => {
  await setText(page, 'abcd'); await editor(page).press('Shift+ArrowLeft'); await editor(page).press('Shift+ArrowLeft');
  await insert(page); await expect(result(page)).toHaveText('ab[companyName]');
});
test('select all replaces keys and newlines', async ({ page }) => {
  await setText(page, 'a[agentName]'); await editor(page).press('Enter'); await insert(page);
  await editor(page).press('Control+a'); await editor(page).pressSequentially('new');
  await expect(result(page)).toHaveText('new'); await expect(chips(page)).toHaveCount(0);
});
test('select all Backspace empties editor and typing works again', async ({ page }) => {
  await editor(page).click(); await editor(page).press('Control+a'); await editor(page).press('Backspace');
  await expect(result(page)).toHaveText(''); await insert(page); await expect(result(page)).toHaveText('[companyName]');
});
test('paste preserves whitespace, CRLF, brackets and recognizes keys', async ({ page }) => {
  await clear(page); await paste(page, '  A\r\n\r\n[agentName] [unknown]\t end  ');
  await expect(result(page)).toHaveText('  A\n\n[agentName] [unknown]\t end  ', { useInnerText: false });
  expect(await result(page).textContent()).toBe('  A\n\n[agentName] [unknown]\t end  ');
  await expect(chips(page)).toHaveCount(1);
});
test('paste treats HTML as literal text', async ({ page }) => {
  await clear(page); await paste(page, '<img src=x onerror=alert(1)>[agentName]', '<img src=x onerror=alert(1)>');
  expect(await result(page).textContent()).toBe('<img src=x onerror=alert(1)>[agentName]');
  await expect(editor(page).locator('img')).toHaveCount(0);
});
test('paste replaces selection in the middle', async ({ page }) => {
  await setText(page, 'abcd'); await editor(page).press('ArrowLeft'); await editor(page).press('Shift+ArrowLeft');
  await paste(page, '[agentName]\nX'); await expect(result(page)).toHaveText('ab[agentName]\nXd');
});
test('copy returns raw keys and newlines; cut is undoable', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await clear(page); await paste(page, 'A\n[agentName]B');
  await editor(page).press('Control+a'); await editor(page).press('Control+c');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('A\n[agentName]B');
  await editor(page).press('Control+x'); await expect(result(page)).toHaveText('');
  await editor(page).press('Control+z'); await expect(result(page)).toHaveText('A\n[agentName]B');
});
test('Undo and Redo inserted atom', async ({ page }) => {
  await clear(page); await insert(page); await editor(page).press('Control+z');
  await expect(result(page)).toHaveText(''); await editor(page).press('Control+Shift+z');
  await expect(result(page)).toHaveText('[companyName]'); await expect(chips(page)).toHaveCount(1);
});
test('Undo and Redo typed automatic key recognition', async ({ page }) => {
  await setText(page, '[agentName]'); await editor(page).press('Control+z');
  await expect(result(page)).toHaveText(''); await editor(page).press('Control+Shift+z');
  await expect(result(page)).toHaveText('[agentName]'); await expect(chips(page)).toHaveCount(1);
});
test('Undo deletion restores atom', async ({ page }) => {
  await clear(page); await insert(page); await editor(page).press('Backspace');
  await editor(page).press('Control+z'); await expect(result(page)).toHaveText('[companyName]');
});
test('external value replaces content without losing unknown keys', async ({ page }) => {
  await page.getByText('Integration controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Load external value' }).click();
  await expect(result(page)).toHaveText('External\n[companyName] [unknown]');
  await expect(chips(page)).toHaveCount(1);
});
test('changing suggestion label does not change raw value', async ({ page }) => {
  await page.getByText('Integration controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Rename label' }).click();
  await expect(chips(page)).toHaveText('Renamed Agent');
  await expect(result(page)).toHaveText('Hi, my name is [agentName]!');
});
test('removing suggestion converts atom to literal key', async ({ page }) => {
  await page.getByText('Integration controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Remove agent key' }).click();
  await expect(chips(page)).toHaveCount(0); await expect(result(page)).toHaveText('Hi, my name is [agentName]!');
});
test('disabled state blocks keyboard and buttons; re-enable works', async ({ page }) => {
  await page.getByRole('button', { name: 'Disable editor' }).click();
  await expect(editor(page)).toHaveAttribute('contenteditable', 'false');
  await expect(page.getByRole('button', { name: 'Company Name', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Enable editor' }).click(); await insert(page);
  await expect(result(page)).toContainText('[companyName]');
});
test('keyboard activation of insertion button uses saved caret', async ({ page }) => {
  await setText(page, 'ab'); await editor(page).press('ArrowLeft');
  await page.getByRole('button', { name: 'First Name', exact: true }).focus(); await page.keyboard.press('Enter');
  await expect(result(page)).toHaveText('a[firstName]b');
});
test('outside selection is not deleted by key insertion', async ({ page }) => {
  await page.locator('h1').evaluate(element => { const range = document.createRange(); range.selectNodeContents(element); const s = window.getSelection()!; s.removeAllRanges(); s.addRange(range); });
  await insert(page); await expect(page.locator('h1')).toHaveText('Words, with a little context.');
  await expect(result(page)).toContainText('[companyName]');
});
test('imperative ref inserts known key', async ({ page }) => {
  await page.getByText('Integration controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Insert via ref' }).click();
  await expect(result(page)).toContainText('[firstName]');
});
test('unicode, emoji, RTL text and literal HTML round trip', async ({ page }) => {
  await clear(page); const text = 'Привет 👩🏽‍💻 שלום مرحبا <b> [agentName]'; await paste(page, text);
  expect(await result(page).textContent()).toBe(text); await expect(chips(page)).toHaveCount(1);
});
test('click atom then arrows and typing do not alter its label', async ({ page }) => {
  await chips(page).click(); await page.keyboard.press('ArrowRight'); await page.keyboard.type('X');
  await expect(chips(page)).toHaveText('Agent Name'); await expect(result(page)).toContainText('[agentName]');
});
test('blur callback runs on leaving component', async ({ page }) => {
  await editor(page).click(); await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await page.getByText('Integration controls', { exact: true }).click();
  await expect(page.getByTestId('blur-count')).toHaveText('Blur: 1');
});
test('long repeated-key document remains editable', async ({ page }) => {
  await clear(page); const text = ('x[agentName][companyName]\n').repeat(120); await paste(page, text);
  expect(await result(page).textContent()).toBe(text); await expect(chips(page)).toHaveCount(240);
  await editor(page).press('Backspace'); await editor(page).press('Backspace');
  await expect(chips(page)).toHaveCount(239);
});
test('mobile viewport has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await clear(page);
  await paste(page, 'W'.repeat(300) + '[companyName]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(chips(page)).toHaveCount(1);
});

test('IME composition commits a key without interrupting composing text', async ({ page }) => {
  await clear(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: '[agentName]', selectionStart: 11, selectionEnd: 11 });
  await expect(chips(page)).toHaveCount(0);
  await cdp.send('Input.insertText', { text: '[agentName]' });
  await expect(result(page)).toHaveText('[agentName]');
  await expect(chips(page)).toHaveCount(1);
  await editor(page).pressSequentially(' tail');
  await expect(result(page)).toHaveText('[agentName] tail');
  await cdp.detach();
});

test('pasting across paragraphs replaces the complete selection', async ({ page }) => {
  await setText(page, 'abc'); await editor(page).press('Enter'); await editor(page).pressSequentially('def');
  await editor(page).press('Control+a'); await paste(page, '[agentName]\nnext');
  await expect(result(page)).toHaveText('[agentName]\nnext');
  await expect(chips(page)).toHaveCount(1);
});

test('Space activates a focused suggestion once without scrolling or extra spaces', async ({ page }) => {
  await clear(page); await page.getByRole('button', { name: 'First Name', exact: true }).focus();
  await page.keyboard.press('Space'); await expect(result(page)).toHaveText('[firstName]');
  await expect(chips(page)).toHaveCount(1);
});


test('mixed edit sequence keeps text, atoms, line breaks and caret consistent', async ({ page }) => {
  await clear(page); let expected = '';
  let seed = 37;
  for (let i = 0; i < 55; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const action = seed % 5;
    if (action === 0) { await insert(page); expected += '[companyName]'; }
    else if (action === 1) { await insert(page, 'Agent Name'); expected += '[agentName]'; }
    else if (action === 2) { await editor(page).press('Shift+Enter'); expected += '\n'; }
    else if (action === 3) {
      await editor(page).press('Backspace'); expected = expected.replace(/\[(?:companyName|agentName)\]$|.$/s, '');
    } else { await editor(page).pressSequentially('x'); expected += 'x'; }
    expect(await result(page).textContent(), `action ${i}, kind ${action}`).toBe(expected);
  }
});

test('external document replacement resets Undo history', async ({ page }) => {
  await setText(page, 'private old record');
  await page.getByText('Integration controls', { exact: true }).click();
  await page.getByRole('button', { name: 'Load external value' }).click();
  await editor(page).click(); await editor(page).press('Control+z');
  await expect(result(page)).toHaveText('External\n[companyName] [unknown]');
});

test('editor label focuses the editable field', async ({ page }) => {
  await page.locator('.key-editor__label').click();
  await expect(editor(page)).toBeFocused();
});


test('external value update does not steal focus from the parent button', async ({ page }) => {
  await editor(page).click();
  const clearButton = page.getByRole('button', { name: 'Clear', exact: true });
  await clearButton.click(); await expect(clearButton).toBeFocused();
  await expect(result(page)).toHaveText('');
});

test('native beforeinput handles mobile-style deletion and newlines', async ({ page }) => {
  await clear(page); await insert(page);
  await editor(page).evaluate(element => element.dispatchEvent(new InputEvent('beforeinput', {inputType: 'deleteContentBackward', bubbles: true, cancelable: true})));
  await expect(result(page)).toHaveText('');
  await editor(page).evaluate(element => element.dispatchEvent(new InputEvent('beforeinput', {inputType: 'insertLineBreak', bubbles: true, cancelable: true})));
  await expect(result(page)).toHaveText('\n');
});

test('native beforeinput Undo and Redo use component history', async ({ page }) => {
  await clear(page); await insert(page);
  await editor(page).evaluate(element => element.dispatchEvent(new InputEvent('beforeinput', {inputType: 'historyUndo', bubbles: true, cancelable: true})));
  await expect(result(page)).toHaveText('');
  await editor(page).evaluate(element => element.dispatchEvent(new InputEvent('beforeinput', {inputType: 'historyRedo', bubbles: true, cancelable: true})));
  await expect(result(page)).toHaveText('[companyName]');
});

test('Backspace deletes a complete emoji grapheme', async ({ page }) => {
  await clear(page); await paste(page, 'A👩🏽‍💻'); await editor(page).press('Backspace');
  expect(await result(page).textContent()).toBe('A');
});

test('selection including an atom is replaced without leaving its label', async ({ page }) => {
  await clear(page); await paste(page, 'A[agentName]B');
  await editor(page).press('Control+Home'); await editor(page).press('ArrowRight');
  await editor(page).press('Control+Shift+End'); await insert(page);
  await expect(result(page)).toHaveText('A[companyName]'); await expect(chips(page)).toHaveCount(1);
});

test('Undo restores cursor in the middle of a sentence', async ({ page }) => {
  await setText(page, 'abcd'); await editor(page).press('ArrowLeft'); await editor(page).press('ArrowLeft');
  await insert(page); await editor(page).press('Backspace'); await editor(page).press('Control+z');
  await editor(page).pressSequentially('X'); await expect(result(page)).toHaveText('ab[companyName]Xcd');
});

test('Ctrl Backspace next to a chip keeps the remaining document valid', async ({ page }) => {
  await setText(page, 'start [agentName] tail'); await editor(page).press('Control+Backspace');
  await editor(page).press('Control+Backspace'); await editor(page).pressSequentially('X');
  expect(await result(page).textContent()).not.toContain('Agent Name');
  await expect(editor(page)).toHaveAttribute('contenteditable', 'true');
});

test('image-only or empty clipboard does not erase the selected text', async ({ page }) => {
  await setText(page, 'keep me'); await editor(page).press('Control+a');
  await editor(page).evaluate(element => {
    const clipboardData = new DataTransfer(); clipboardData.setData('text/html', '<img src=x>');
    element.dispatchEvent(new ClipboardEvent('paste', {clipboardData, bubbles: true, cancelable: true}));
  });
  await expect(result(page)).toHaveText('keep me');
});

test('mouse-style selection inside a chip copies the raw complete key', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await clear(page); await paste(page, 'A[agentName]B');
  await chips(page).evaluate(chip => {
    const range = document.createRange(); range.setStart(chip.firstChild!, 2); range.setEnd(chip.firstChild!, 6);
    const selected = window.getSelection()!; selected.removeAllRanges(); selected.addRange(range);
  });
  await page.keyboard.press('Control+c');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('[agentName]');
});
