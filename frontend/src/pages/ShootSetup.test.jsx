import { act } from 'react';
import { createRoot } from 'react-dom/client';
import ShootSetup from './ShootSetup';
import { endpoints } from '@/lib/api';

jest.mock('react-router-dom', () => ({
  useParams: () => ({ characterId: 'person' }),
  useNavigate: () => jest.fn(),
  Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
}), { virtual: true });
const mockWorkflows = [
  { id: 'chroma', name: 'Chroma1-HD', kind: 'image', prompt_style: 'chroma' },
  { id: 'krea', name: 'Krea 2 Turbo', kind: 'image', prompt_style: 'krea2' },
];
const mockDna = { identity: { age: 35, gender: 'female' }, wardrobe: { outfit_preset: 'streetwear' } };
let mockContext = { render_id: null, recipe: {} };
let mockMutation;
jest.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }) => ({ data: queryKey[0] === 'workflows' ? mockWorkflows
    : queryKey[0] === 'shoot-context' ? mockContext
      : queryKey[0] === 'settings' ? { default_workflow_id: 'chroma' }
        : { id: 'person', name: 'Test', dna: mockDna } }),
  useMutation: options => { mockMutation = options; return { mutate: jest.fn(), isPending: false }; },
}));

beforeEach(() => {
  window.sessionStorage.clear();
  mockContext = { render_id: null, recipe: {} };
  mockWorkflows.splice(2);
});

test('new shoot starts with a 10–50 photo slider and a custom outfit field', () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'), root = createRoot(container);
  try {
    act(() => root.render(<ShootSetup />));
    const count = container.querySelector('[data-testid="shoot-photo-count"]');
    expect(count.min).toBe('10');
    expect(count.max).toBe('50');
    expect(count.value).toBe('10');
    expect(container.querySelector('[data-testid="shoot-outfit"]')).not.toBeNull();
    expect(container.querySelectorAll('[role="tablist"] button')).toHaveLength(3);
    expect(container.querySelector('[data-testid="shoot-plan-method"]')).toBeNull();
  } finally { act(() => root.unmount()); }
});

test('queued shoot uses the selected count, custom outfit, and pose prompt assignments', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const create = jest.spyOn(endpoints, 'createShoot').mockImplementation(async body => body);
  const container = document.createElement('div'), root = createRoot(container);
  try {
    act(() => root.render(<ShootSetup />));
    const count = container.querySelector('[data-testid="shoot-photo-count"]');
    act(() => { count.value = '12'; count.dispatchEvent(new Event('input', { bubbles: true })); });
    const outfit = container.querySelector('[data-testid="shoot-outfit"]');
    act(() => { outfit.value = 'Satin robe over a fitted black dress'; outfit.dispatchEvent(new Event('input', { bubbles: true })); });
    let body;
    await act(async () => { body = await mockMutation.mutationFn(); });
    expect(body.count).toBe(12);
    expect(body.frames).toHaveLength(12);
    expect(body.pose_mode).toBe('random');
    expect(body.frames.every(frame => frame.pose_action)).toBe(true);
    expect(body.frames.every(frame => frame.outfit_overrides.outfit_preset === 'Satin robe over a fitted black dress')).toBe(true);
    expect(body.workflow_id).toBe('chroma');
  } finally { act(() => root.unmount()); create.mockRestore(); }
});

test('reference shoots retain the saved photo and identity-preserving instructions', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockContext = { render_id: 'source-photo', preview: 'photo.png', recipe: { workflow_id: 'chroma', seed: 42 } };
  mockWorkflows.push({ id: 'reference', kind: 'edit', prompt_style: 'qwen_edit', name: 'Qwen Edit' });
  const container = document.createElement('div'), root = createRoot(container);
  try {
    act(() => root.render(<ShootSetup />));
    expect(container.querySelector('[data-testid="select-shoot-workflow"]').value).toBe('reference');
    let body;
    await act(async () => { body = await mockMutation.mutationFn(); });
    expect(body.source_render_id).toBe('source-photo');
    expect(body.base_seed).toBe(42);
    expect(body.seed_mode).toBe('same');
    expect(body.lora_overrides).toEqual({});
    expect(body.frames.every(frame => frame.edit_instruction.includes('Preserve the same people'))).toBe(true);
  } finally { act(() => root.unmount()); mockWorkflows.splice(2); mockContext = { render_id: null, recipe: {} }; }
});
