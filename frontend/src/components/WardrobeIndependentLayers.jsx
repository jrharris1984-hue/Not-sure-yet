import {GARMENT_LAYERS,layerVisible,setLayerVisible} from '@/lib/wardrobeLayerOverrides';
import {editWardrobeField,wardrobeMode} from '@/lib/wardrobeMode';

export default function WardrobeIndependentLayers({value={},onChange,disabled=false}){
 const full=wardrobeMode(value)==='full';
 const available=GARMENT_LAYERS.map(layer=>({...layer,chosen:layer.fields.filter(key=>value[key]&&value[key]!=='none'&&value[key]!=='barefoot').map(key=>String(value[key])).join(', ')}));
 return <section className="wardrobe-independent-layers" aria-label="Independent garment layers">
 <strong>Individual garment visibility</strong>
 <p>Turn individual layers on or off without deleting their saved clothing choices.</p>
 {full&&<div role="status" className="grid gap-2 rounded-lg border border-amber-300/30 bg-amber-300/5 p-3">
  <p className="m-0">Complete outfits stay together in this mode. Switch modes here to toggle individual clothing layers.</p>
  <button type="button" className="chip min-h-11 justify-self-start" disabled={disabled} aria-label="Switch to Build from garments mode" onClick={()=>onChange(editWardrobeField(value,'outfit_mode','custom'))}>Build from garments</button>
 </div>}
 {disabled&&!full&&<p role="status">Wardrobe editing is locked. Unlock the wardrobe section to change layer visibility.</p>}
 <div className="wardrobe-independent-grid">{available.map(layer=><label key={layer.key}>
 <input type="checkbox" checked={layerVisible(value,layer.key)} disabled={disabled||full} onChange={event=>onChange(setLayerVisible(value,layer.key,event.target.checked))}/>
 <span><strong>{layer.label}</strong><small>{full?'Available in Build from garments mode':layer.chosen||'No garment selected yet'}</small></span>
 </label>)}</div>
 <small>Turn a layer back on to restore its saved selection. Detailed clothing choices remain below.</small>
 </section>;
}
