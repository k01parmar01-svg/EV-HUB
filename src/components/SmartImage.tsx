// src/components/SmartImage.tsx
import { useState } from 'react';
import { Car, Zap } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackKind?: 'vehicle' | 'charger';
  fallbackLabel?: string;
}

export function SmartImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackKind = 'vehicle',
  fallbackLabel,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EEF2F5] to-[#E2E8EE] text-[#475569] p-6 text-center ${className}`}
      >
        {fallbackKind === 'charger' ? (
          <Zap className="w-8 h-8 text-[#0B6E4F] mb-2" aria-hidden="true" />
        ) : (
          <Car className="w-8 h-8 text-[#0B6E4F] mb-2" aria-hidden="true" />
        )}
        <span className="text-xs font-medium text-[#334155]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
