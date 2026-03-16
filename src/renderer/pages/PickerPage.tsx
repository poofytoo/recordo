import React, { useEffect, useState } from 'react';
import './PickerPage.css';

interface PickerSource {
  id: string;
  name: string;
  thumbnailDataUrl: string;
  type: 'screen' | 'window';
}

export function PickerPage() {
  const [sources, setSources] = useState<PickerSource[]>([]);

  useEffect(() => {
    window.api?.capture?.getPickerSources?.()?.then((list: PickerSource[]) => {
      setSources(Array.isArray(list) ? list : []);
    }).catch(() => setSources([]));
  }, []);

  const handleSelect = (sourceId: string) => {
    window.api?.capture?.selectSource?.(sourceId);
  };

  return (
    <div className="picker-page">
      <h3>Choose what to record</h3>
      <div className="picker-page-grid">
        {sources.map((src) => (
          <button key={src.id} type="button" className="picker-page-source" onClick={() => handleSelect(src.id)}>
            <img src={src.thumbnailDataUrl} alt={src.name} />
            <div className="picker-page-source-name">{src.name}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
