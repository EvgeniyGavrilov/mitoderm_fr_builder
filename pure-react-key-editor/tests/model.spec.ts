import { test, expect } from '@playwright/test';
import { normalize, parts, suggestionMap, replaceSelection, deleteSelection } from '../src/components/model';
const map = new Map([['agentName', 'Agent Name']]);
test('model: invalid or duplicate suggestion ids fail clearly', () => {
  for (const id of ['', 'a[b', 'a]b', 'a\nb', 'a\rb']) expect(() => suggestionMap([{id, label: 'bad'}])).toThrow('Invalid suggestion id');
  expect(() => suggestionMap([{id: 'a', label: 'A'}, {id: 'a', label: 'B'}])).toThrow('Duplicate suggestion id');
});
test('model: malformed brackets and unknown keys are literal', () => {
  for (const text of ['[', ']', '[unknown]', '[agentName', '[]', '<script>x</script>']) {
    expect(parts(text, map)).toEqual([{kind: 'text', text, start: 0, end: text.length}]);
  }
});
test('model: empty text, nested brackets and whitespace preserve positions', () => {
  expect(parts('', map)).toEqual([]);
  expect(parts('[[agentName]]', map)).toEqual([
    {kind: 'text', text: '[', start: 0, end: 1},
    {kind: 'key', id: 'agentName', label: 'Agent Name', start: 1, end: 12},
    {kind: 'text', text: ']', start: 12, end: 13},
  ]);
  expect(normalize(' \r\n\r\t ')).toBe(' \n\n\t ');
});
test('model: selection inside an atom expands to the whole atom', () => {
  expect(replaceSelection('a[agentName]b', {anchor: 3, focus: 6}, 'X', map).value).toBe('aXb');
});
test('model: deleting emoji removes one grapheme, not a surrogate or combining mark', () => {
  const value = 'A👩🏽‍💻';
  expect(deleteSelection(value, {anchor: value.length, focus: value.length}, true, map).value).toBe('A');
  expect(deleteSelection('e\u0301X', {anchor: 0, focus: 0}, false, map).value).toBe('X');
});
test('model: backward and forward atom deletion are symmetric', () => {
  expect(deleteSelection('[agentName]x', {anchor: 0, focus: 0}, false, map).value).toBe('x');
  expect(deleteSelection('x[agentName]', {anchor: 12, focus: 12}, true, map).value).toBe('x');
});
