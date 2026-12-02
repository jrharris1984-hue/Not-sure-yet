import { useState } from 'react';
import { CREATIVE_DIRECTIONS, creativeDirectionText, mergeCreativeDirection } from '@/lib/creativeDirections';
import './CreativeInspirationPanel.css';

export default function CreativeInspirationPanel({ mode = 'image', value = '', onChange, disabled = false }) {
  const [selectedKey, setSelectedKey] = useState(CREATIVE_DIRECTIONS[0].key);
  const direction = CREATIVE_DIRECTIONS.find(item => item.key === selectedKey) || CREATIVE_DIRECTIONS[0];
  const apply = replace => onChange?.(replace ? creativeDirectionText(direction, mode) : mergeCreativeDirection(value, creativeDirectionText(direction, mode)));

  return <section className="creative-inspiration" aria-labelledby="creative-inspiration-title">
    <div className="creative-inspiration-heading">
      <div className="creative-inspiration-mark" aria-hidden="true">✦</div>
      <div><h2 id="creative-inspiration-title">Creative Spark</h2><p>Explore a complete visual direction for your image or photoshoot.</p></div>
    </div>
    <div className="creative-inspiration-body">
      <label htmlFor="creative-direction-select">Choose an idea
        <select id="creative-direction-select" aria-label="Creative direction" value={selectedKey} disabled={disabled} onChange={event => setSelectedKey(event.target.value)}>
          {CREATIVE_DIRECTIONS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </label>
      <div className="creative-inspiration-details" aria-label="Direction details">
        <p><strong>Setting</strong><span>{direction.setting}</span></p>
        <p><strong>Wardrobe</strong><span>{direction.wardrobe}</span></p>
        <p><strong>Pose &amp; camera</strong><span>{direction.pose} · {direction.camera}</span></p>
        <p><strong>Lighting</strong><span>{direction.light}</span></p>
      </div>
      <p className="creative-inspiration-note">This only adds words to your editable idea. It does not change your character or selected controls.</p>
      <div className="creative-inspiration-actions">
        <button type="button" disabled={disabled} onClick={() => apply(false)}>Add to my idea</button>
        <button type="button" disabled={disabled} onClick={() => apply(true)}>Replace idea</button>
      </div>
    </div>
  </section>;
}
