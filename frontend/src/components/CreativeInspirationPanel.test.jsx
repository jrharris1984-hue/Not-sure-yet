import { act } from 'react';
import { createRoot } from 'react-dom/client';
import CreativeInspirationPanel from './CreativeInspirationPanel';
import { CREATIVE_DIRECTIONS, creativeDirectionText } from '@/lib/creativeDirections';

let container, root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = props => act(() => root.render(<CreativeInspirationPanel {...props} />));
const button = label => [...container.querySelectorAll('button')].find(item => item.textContent === label);

it('adds an editable creative direction without replacing the current idea', () => {
  const onChange = jest.fn();
  render({ value: 'Keep my selected character', onChange });
  act(() => button('Add to my idea').click());

  expect(onChange).toHaveBeenCalledWith(`Keep my selected character\n\n${CREATIVE_DIRECTIONS[0].brief}`);
});

it('offers replace and edit modes preserve identity and body shape', () => {
  const onChange = jest.fn();
  render({ mode: 'edit', value: 'Existing request', onChange });
  const select = container.querySelector('[aria-label="Creative direction"]');
  act(() => { select.value = 'art-deco'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  act(() => button('Replace idea').click());

  expect(onChange).toHaveBeenCalledWith(creativeDirectionText(CREATIVE_DIRECTIONS.find(item => item.key === 'art-deco'), 'edit'));
  expect(onChange.mock.calls[0][0]).toContain("Keep the adult subject's face, identity, and body shape consistent.");
});

it('shows the direction details and prevents edits while disabled', () => {
  const onChange = jest.fn();
  render({ disabled: true, onChange });

  expect(container.querySelector('#creative-inspiration-title').textContent).toBe('Creative Spark');
  expect(container.querySelector('details')).toBeNull();
  expect(container.querySelector('[aria-label="Direction details"]').textContent).toContain(CREATIVE_DIRECTIONS[0].setting);
  expect(container.querySelector('[aria-label="Creative direction"]').disabled).toBe(true);
  expect(button('Add to my idea').disabled).toBe(true);
  expect(button('Replace idea').disabled).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
});
