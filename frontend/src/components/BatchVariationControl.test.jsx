import { act } from "react";
import { createRoot } from "react-dom/client";
import BatchVariationControl from "./BatchVariationControl";

jest.mock('react-router-dom', () => ({ Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a> }), { virtual: true });

jest.mock('@/lib/media', () => ({ mediaUrl: url => url }));

test('clicking a completed thumbnail opens a viewer without dismissing the desktop director', () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); document.body.appendChild(container); const root = createRoot(container);
  const shootRun = { label: 'Editorial', shots: [{ title: 'Hero' }], requests: [{ id: 'r', status: 'done', output_files: ['hero.png'] }], queuing: false };
  act(() => root.render(<BatchVariationControl {...props} compact shootRun={shootRun} />));
  act(() => container.querySelector('[aria-label="View photoshoot shot 1"]').click());
  const dialog = document.querySelector('[data-smart-shoot-viewer]'); expect(dialog).toBeTruthy();
  act(() => dialog.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  expect(container.querySelector('[data-testid="smart-photoshoot-options"]')).toBeTruthy();
  act(() => dialog.querySelector('button').click());
  expect(document.querySelector('[data-smart-shoot-viewer]')).toBeNull();
  expect(container.querySelector('[data-testid="smart-photoshoot-options"]')).toBeTruthy();
  act(() => root.unmount()); container.remove();
});

test.each([false, true])('director closes and reopens without changing the selected shoot (compact=%s)', compact => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); document.body.appendChild(container);
  const root = createRoot(container); const onChange = jest.fn(); const onSmartPresetChange = jest.fn();
  act(() => root.render(<BatchVariationControl {...props} compact={compact} onChange={onChange} onSmartPresetChange={onSmartPresetChange} />));
  act(() => container.querySelector('[aria-label="Close Smart Photoshoot director"]').click());
  expect(container.querySelector('[data-testid="smart-photoshoot-options"]')).toBeNull();
  expect(container.querySelector('[aria-label="Batch variety"]').value).toBe('smart');
  const reopen = [...container.querySelectorAll('button')].find(button => button.textContent.startsWith('Open director'));
  expect(document.activeElement).toBe(reopen);
  act(() => reopen.click());
  expect(container.querySelector('[aria-label="Smart photoshoot style"]').value).toBe('editorial');
  const panel = container.querySelector('[data-testid="smart-photoshoot-options"]');
  act(() => panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(container.querySelector('[data-testid="smart-photoshoot-options"]')).toBeNull();
  act(() => reopen.click());
  act(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  expect(!!container.querySelector('[data-testid="smart-photoshoot-options"]')).toBe(!compact);
  expect(onChange).not.toHaveBeenCalled(); expect(onSmartPresetChange).not.toHaveBeenCalled();
  act(() => root.unmount()); container.remove();
});

const props = {
  value: "smart",
  onChange: jest.fn(),
  smartOptions: { pose: true, camera: true, framing: true, expression: false },
  onSmartOptionsChange: jest.fn(),
  smartPreset: "editorial",
  onSmartPresetChange: jest.fn(),
  smartPlan: [
    { title: "Hero", framing: "full body", pose: { label: "Standing quarter turn" }, camera: { label: "3/4 · eye-level" } },
    { title: "Portrait", framing: "waist-up", pose: { label: "Relaxed lean" }, camera: { label: "front · eye-level" } },
  ],
  onRegeneratePlan: jest.fn(),
  smartStrength: "balanced",
  onSmartStrengthChange: jest.fn(),
  customPresets: [],
  onSavePreset: jest.fn(),
  onDeletePreset: jest.fn(),
};

test('selection summary reacts to controls, direct generate uses shared dispatch, and pending shoots cannot be repeated', () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); const root = createRoot(container);
  const onGenerate = jest.fn();
  act(() => root.render(<BatchVariationControl {...props} onGenerate={onGenerate} />));
  expect(container.querySelector('[data-testid="smart-shoot-ready"]').textContent).toContain('Selected: Editorial · 2 images · balanced');
  const generate = () => [...container.querySelectorAll('button')].find(button => button.textContent.includes('Generate photoshoot'));
  act(() => generate().click()); expect(onGenerate).toHaveBeenCalledTimes(1);
  act(() => root.render(<BatchVariationControl {...props} onGenerate={onGenerate} smartOptions={{ expression: true }} smartStrength="subtle" />));
  expect(container.querySelector('[data-testid="smart-shoot-ready"]').textContent).toContain('Vary: Pose, Camera, Framing, Expression.');
  expect(container.querySelector('[data-testid="smart-shoot-ready"]').textContent).toContain('subtle');
  act(() => root.render(<BatchVariationControl {...props} onGenerate={onGenerate} generateBlockedReason="Choose a workflow." />));
  expect(generate().disabled).toBe(true); expect(container.textContent).toContain('Choose a workflow.');
  const shootRun = { label: 'Earlier shoot', shots: [{ title: 'Original submitted shot' }], requests: [{ id: 'r', status: 'queued' }], queuing: false };
  act(() => root.render(<BatchVariationControl {...props} onGenerate={onGenerate} shootRun={shootRun} />));
  expect(container.textContent).toContain('Original submitted shot');
  const pending = [...container.querySelectorAll('button')].find(button => button.textContent === 'Photoshoot in progress…');
  expect(pending.disabled).toBe(true);
  act(() => root.unmount());
});

test("mobile Smart Photoshoot keeps primary controls and planned shots accessible", () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<BatchVariationControl {...props} />));

  expect(container.querySelector('[aria-label="Batch variety"]')).toBeTruthy();
  expect(container.querySelector('[aria-label="Smart photoshoot style"]')).toBeTruthy();
  expect(container.querySelector('[aria-label="Smart photoshoot variation strength"]')).toBeTruthy();
  expect(container.textContent).toContain("Customize");
  expect(container.textContent).toContain("New plan");
  expect(container.textContent).toContain("Hero");
  expect(container.textContent).toContain("Portrait");

  const toggle = [...container.querySelectorAll('button')].find(button => button.textContent.includes('planned shots'));
  expect(toggle).toBeTruthy();
  act(() => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");

  act(() => root.unmount());
});


test("adult editorial director exposes coordinated wardrobe, foot, scene and lighting controls", () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<BatchVariationControl {...props} smartPreset="heels_editorial" />));

  expect(container.textContent).toContain("Look direction: Black lace, seamed hosiery and pointed stilettos");
  expect(container.textContent).toContain("Your saved character and original wardrobe stay unchanged.");
  for (const label of ["Wardrobe look", "Foot styling", "Scene", "Lighting"]) {
    const choice = [...container.querySelectorAll("label")].find(node => node.textContent.includes(label));
    expect(choice).toBeTruthy();
    expect(choice.querySelector("input").checked).toBe(true);
  }
  act(() => root.unmount());
});

test("shot controls call the shared planner and kept shots cannot be redone", () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  const onToggleKeepShot = jest.fn();
  const onRegenerateShot = jest.fn();
  const nextProps = { ...props, onToggleKeepShot, onRegenerateShot };
  act(() => root.render(<BatchVariationControl {...nextProps} />));
  act(() => container.querySelector('[aria-label="Keep shot 1"]').click());
  expect(onToggleKeepShot).toHaveBeenCalledWith(0);
  act(() => container.querySelector('[aria-label="Redo shot 2"]').click());
  expect(onRegenerateShot).toHaveBeenCalledWith(1);
  act(() => root.render(<BatchVariationControl {...nextProps} smartPlan={[{ ...props.smartPlan[0], kept: true }]} />));
  expect(container.querySelector('[aria-label="Release shot 1"]').getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector('[aria-label="Redo shot 1"]').disabled).toBe(true);
  act(() => root.unmount());
});


test('save current plan opens an editable snapshot and saves the actual choices', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); const root = createRoot(container);
  const onSavePreset = jest.fn().mockResolvedValue();
  const smartPlan = [{ title: 'Hero', framing: 'full body', expression: 'smile',
    pose: { value: 'standing with arms folded', label: 'Folded arms' },
    camera: { poseAngle: 'profile', cameraAngle: 'low', label: 'profile · low' } }];
  act(() => root.render(<BatchVariationControl {...props} smartPlan={smartPlan} onSavePreset={onSavePreset} />));
  expect(container.querySelector('a').getAttribute('href')).toBe('/shoots#smart-photoshoot-library');
  act(() => [...container.querySelectorAll('button')].find(button => button.textContent === 'Save plan to Library').click());
  expect(container.querySelector('[aria-label="Exact pose prompt for shot 1"]').value).toBe('standing with arms folded');
  await act(async () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Save custom preset').click());
  expect(onSavePreset.mock.calls[0][0].sequence[0]).toMatchObject({ pose_prompt: 'standing with arms folded', camera_pose_angle: 'profile', camera_angle: 'low', framing: 'full body' });
  act(() => root.unmount());
});

test('restoring a built-in style keeps that style selected in the director', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div'); const root = createRoot(container);
  const onSmartPresetChange = jest.fn();
  const customPresets = [{ key: 'boudoir', label: 'Edited boudoir', category: 'Glamour', sequence: [{ title: 'Hero', framing: 'full body' }] }];
  act(() => root.render(<BatchVariationControl {...props} smartPreset="boudoir" customPresets={customPresets} onSmartPresetChange={onSmartPresetChange} />));
  act(() => [...container.querySelectorAll('button')].find(button => button.textContent === 'Edit').click());
  await act(async () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Restore built-in style').click());
  expect(onSmartPresetChange).toHaveBeenCalledWith('boudoir');
  act(() => root.unmount());
});
