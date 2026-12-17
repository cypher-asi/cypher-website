import { useId } from 'react';
import { FANG } from './drop';

/** Display the supplied artwork as a luminance mask without redrawing the mark. */
export function FangWordmark({ className }: { className?: string }) {
  const mask = useId();
  return <svg className={className} viewBox="155 121 1010 224" role="img" aria-label="FANG">
    <title>FANG</title>
    <defs><mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="427" style={{ maskType: 'luminance' }}>
      <image href={FANG.media + '/fang-reference.jpg'} x="0" y="0" width="1280" height="427"/>
    </mask></defs>
    <rect x="155" y="121" width="1010" height="224" fill="white" mask={`url(#${mask})`}/>
  </svg>;
}
