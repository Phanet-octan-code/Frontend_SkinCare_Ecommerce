import React, { useState } from 'react';
import { getCustomerAvatar } from '../../utils/customerAvatar';

function getInitials(name, twoLetters = false) {
  if (!name || typeof name !== 'string') return twoLetters ? 'EB' : 'U';
  const trimmed = name.trim();
  if (!trimmed) return twoLetters ? 'EB' : 'U';
  if (!twoLetters) return trimmed.charAt(0).toUpperCase();
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renders customer profile photo (supports Google OAuth URLs with no-referrer)
 * and gracefully falls back to monogram initials if the image fails to load.
 */
export default function CustomerAvatar({
  customer,
  src,
  fallbackName,
  twoLetterInitials = false,
  className = 'w-full h-full object-cover',
}) {
  const resolvedSrc = src !== undefined ? src : getCustomerAvatar(customer);
  const [failedSrc, setFailedSrc] = useState(null);

  const showImage = Boolean(resolvedSrc) && failedSrc !== resolvedSrc;
  const displayName = fallbackName || customer?.name || 'User';

  if (showImage) {
    return (
      <img
        src={resolvedSrc}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(resolvedSrc)}
        className={className}
      />
    );
  }

  return <>{getInitials(displayName, twoLetterInitials)}</>;
}
