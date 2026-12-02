const CHUNK_RELOAD_KEY = 'eb_chunk_reload';

export function isChunkLoadError(error) {
  const msg = String(error?.message || '');
  return (
    error?.name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS|error loading dynamically imported module/i.test(
      msg
    )
  );
}

/**
 * Reload once if a lazy chunk fails to fetch right after a new deployment.
 */
export function attemptChunkRecoveryReload(error) {
  if (!isChunkLoadError(error)) {
    return false;
  }

  try {
    if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
      window.location.reload();
      return true;
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  return false;
}

export function clearChunkRecoveryFlag() {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Ignore
  }
}
