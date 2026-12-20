export const getNow = (): Date => {
  return new Date();
};

export const getFaviconUrl = (url: string): string | undefined => {
  const hostUrl = (() => {
    try {
      const u = new URL(url);
      return u.origin;
    } catch {
      return null;
    }
  })();
  if (hostUrl) {
    return `https://www.google.com/s2/favicons?domain=${hostUrl}`;
  }

  return undefined;
};
